"""
Lightweight FastAPI catalog extractor tailored for Render Free Tier (512 MB RAM).
Uses curl_cffi (Chrome TLS impersonation) + BeautifulSoup + Supabase Python client.
Zero headless browsers, zero media disk downloads — extracts direct URLs only.
"""

from __future__ import annotations

import hmac
import ipaddress
import json
import logging
import os
import re
import socket
import time
import uuid
from collections import OrderedDict
from datetime import datetime, timezone
from typing import Any
from urllib.parse import urljoin, urlparse

from bs4 import BeautifulSoup
from curl_cffi import requests as cffi_requests
from fastapi import BackgroundTasks, FastAPI, Header, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from supabase import Client, create_client

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger("liberty_extractor")

MAX_RESPONSE_BYTES = 3 * 1024 * 1024  # 3 MB cap to keep RAM strictly low
MAX_JOBS_IN_MEMORY = 50
MAX_IMAGES_PER_PRODUCT = 10
MAX_VIDEOS_PER_PRODUCT = 5
REQUEST_TIMEOUT_SECONDS = 12
HARD_MAX_ITEMS = 100
HARD_MAX_ITEMS_ALL = 500

# Keywords (FR/DE/EN) covering all FREIHEITSSPORT / LIBERTY SPORT mobility families
CATALOG_MATCH_PATTERN = re.compile(
    r"\b("
    # Bikes & e-bikes
    r"v[eé]lo|vae|vtc|vtt|ebike|e-bike|pedelec|fahrrad|elektrofahrrad|cargo|gravel|pliant|folding|trekking|"
    # Kick scooters & EUC
    r"trottinette|edpm|kick[\s-]?scooter|e-?scooter|e-?tretroller|monocycle|gyroroue|euc|unicycle|einrad|onewheel|"
    # Electric scooters & motorcycles
    r"scooter|cyclomoteur|moped|e-?roller|moto[\s-]?(?:[eé]lectrique)?|e-?moto|enduro|motocross|trial|motorcycle|l1e|l3e|50cc|125cc|"
    # Quadricycles, utility, PMR, kids evolutive
    r"quadricycle|voiturette|l6e|l7e|quad|atv|ssv|tricycle|trike|draisienne|[eé]volutif|[eé]volutive|fauteuil[\s-]?roulant|pmr|mobilit[eé]|golf[\s-]?cart|"
    # Batteries, chargers, wallboxes
    r"batterie|battery|akku|lifepo4|lithium|bms|chargeur|charger|ladeger[aä]t|wallbox|borne|"
    # Spare parts
    r"pi[eè]ce|spare|ersatzteil|moteur|motor|contr[oô]leur|controller|frein|brake|disque|rotor|plaquette|"
    r"pneu|tire|tyre|reifen|tubeless|chambre[\s-]?[aà][\s-]?air|roue|wheel|jante|fourche|suspension|amortisseur|"
    r"guidon|selle|p[eé]dale|cha[iî]ne|courroie|belt|cran|afficheur|display|acc[eé]l[eé]rateur|throttle|"
    # Accessories & safety
    r"casque|helmet|helm|antivol|u-?lock|lock|schloss|[eé]clairage|phare|feu|light|stvzo|gps|compteur|"
    r"sacoche|porte-?bagages|rack|pannier|r[eé]troviseur|mirror|pompe|pump|gants|gloves|protection"
    r")\b",
    re.I,
)

API_SECRET_KEY = os.getenv("API_SECRET_KEY", "").strip()
SUPABASE_URL = os.getenv("SUPABASE_URL", "").strip()
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_KEY", "").strip()

raw_origins = os.getenv("ALLOWED_ORIGINS", "").strip()
if raw_origins:
    ALLOWED_ORIGINS = [o.strip().rstrip("/") for o in raw_origins.split(",") if o.strip()]
else:
    ALLOWED_ORIGINS = []

app = FastAPI(
    title="FREIHEITSSPORT / LIBERTY SPORT — Lightweight Catalog Extractor",
    version="2.0.0",
    docs_url=None,
    redoc_url=None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS if ALLOWED_ORIGINS else ["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "x-api-key", "X-API-Key"],
)

_jobs: "OrderedDict[str, dict[str, Any]]" = OrderedDict()


class ExtractRequest(BaseModel):
    url: str = Field(..., min_length=8, max_length=2048)
    max_items: int = Field(default=50, ge=1, le=HARD_MAX_ITEMS_ALL)
    extract_all: bool = Field(default=False)
    match_store_categories: bool = Field(default=True)


def _matches_store_catalog(item: dict[str, Any]) -> bool:
    haystack = " ".join(
        [
            str(item.get("title") or ""),
            str(item.get("description") or "")[:500],
            str(item.get("source_url") or ""),
        ]
    )
    return bool(CATALOG_MATCH_PATTERN.search(haystack))


def _record_job(job_id: str, payload: dict[str, Any]) -> None:
    _jobs[job_id] = payload
    _jobs.move_to_end(job_id)
    while len(_jobs) > MAX_JOBS_IN_MEMORY:
        _jobs.popitem(last=False)


def _verify_api_key(x_api_key: str | None) -> None:
    expected = os.getenv("API_SECRET_KEY", API_SECRET_KEY).strip()
    if not expected:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="API_SECRET_KEY is not configured on the server.",
        )
    if not x_api_key or not hmac.compare_digest(x_api_key.strip().encode(), expected.encode()):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing x-api-key header.",
        )


def _is_public_http_url(raw_url: str) -> str | None:
    try:
        parsed = urlparse(raw_url.strip())
    except Exception:
        return None
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        return None
    host = parsed.hostname.lower().strip()
    if host in ("localhost", "localhost.localdomain") or host.endswith(".local"):
        return None

    try:
        addr_info = socket.getaddrinfo(host, parsed.port or (443 if parsed.scheme == "https" else 80))
    except socket.gaierror:
        return None

    if not addr_info:
        return None

    for info in addr_info:
        ip_str = info[4][0]
        try:
            ip_obj = ipaddress.ip_address(ip_str)
        except ValueError:
            return None
        if (
            ip_obj.is_private
            or ip_obj.is_loopback
            or ip_obj.is_link_local
            or ip_obj.is_multicast
            or ip_obj.is_reserved
            or ip_obj.is_unspecified
        ):
            return None

    return parsed.geturl()


def _safe_media_url(candidate: str, base_url: str) -> str | None:
    if not candidate or not isinstance(candidate, str):
        return None
    cleaned = candidate.strip()
    if not cleaned or cleaned.startswith("data:") or cleaned.startswith("javascript:"):
        return None
    if cleaned.startswith("//"):
        cleaned = f"https:{cleaned}"
    full = urljoin(base_url, cleaned)
    parsed = urlparse(full)
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        return None
    return parsed.geturl()


def _parse_price(raw_val: Any) -> float | None:
    if raw_val is None:
        return None
    if isinstance(raw_val, (int, float)):
        val = float(raw_val)
        return round(val, 2) if 0 < val < 1_000_000 else None
    text = str(raw_val).strip()
    if not text:
        return None
    text = re.sub(r"[^\d.,]", "", text)
    if not text:
        return None
    if "," in text and "." in text:
        if text.rfind(",") > text.rfind("."):
            text = text.replace(".", "").replace(",", ".")
        else:
            text = text.replace(",", "")
    elif "," in text:
        parts = text.split(",")
        if len(parts[-1]) in (1, 2):
            text = "".join(parts[:-1]) + "." + parts[-1]
        else:
            text = "".join(parts)
    try:
        val = float(text)
        return round(val, 2) if 0 < val < 1_000_000 else None
    except ValueError:
        return None


def _clean_text(raw: Any, max_len: int = 2000) -> str:
    if not raw:
        return ""
    text = re.sub(r"<[^>]+>", " ", str(raw))
    text = re.sub(r"\s+", " ", text).strip()
    return text[:max_len]


def _fetch_html(session: cffi_requests.Session, raw_url: str) -> tuple[str, str] | None:
    current_url = _is_public_http_url(raw_url)
    if not current_url:
        return None

    for _ in range(4):
        try:
            resp = session.get(
                current_url,
                timeout=REQUEST_TIMEOUT_SECONDS,
                allow_redirects=False,
                headers={
                    "Accept": "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
                    "Accept-Language": "fr-FR,fr;q=0.9,de;q=0.8,en;q=0.7",
                },
            )
        except Exception as exc:
            logger.warning("Fetch error for %s: %s", current_url, exc)
            return None

        if resp.status_code in (301, 302, 303, 307, 308):
            location = resp.headers.get("location") or resp.headers.get("Location")
            if not location:
                return None
            next_url = urljoin(current_url, location)
            safe_next = _is_public_http_url(next_url)
            if not safe_next:
                return None
            current_url = safe_next
            continue

        if resp.status_code >= 400:
            logger.warning("HTTP %s for %s", resp.status_code, current_url)
            return None

        content = resp.content[:MAX_RESPONSE_BYTES]
        text = content.decode(resp.encoding or "utf-8", errors="replace")
        return current_url, text

    return None


def _iter_json_ld_nodes(data: Any) -> list[dict[str, Any]]:
    nodes: list[dict[str, Any]] = []
    if isinstance(data, dict):
        nodes.append(data)
        if isinstance(data.get("@graph"), list):
            for child in data["@graph"]:
                nodes.extend(_iter_json_ld_nodes(child))
    elif isinstance(data, list):
        for item in data:
            nodes.extend(_iter_json_ld_nodes(item))
    return nodes


def _normalize_json_ld_type(node: dict[str, Any]) -> set[str]:
    raw_type = node.get("@type")
    if isinstance(raw_type, str):
        return {raw_type.lower()}
    if isinstance(raw_type, list):
        return {str(t).lower() for t in raw_type if t}
    return set()


def _extract_images_from_ld(raw_images: Any, base_url: str) -> list[str]:
    urls: list[str] = []
    candidates: list[Any] = []
    if isinstance(raw_images, str):
        candidates = [raw_images]
    elif isinstance(raw_images, dict):
        candidates = [raw_images.get("url") or raw_images.get("contentUrl")]
    elif isinstance(raw_images, list):
        for entry in raw_images:
            if isinstance(entry, dict):
                candidates.append(entry.get("url") or entry.get("contentUrl"))
            else:
                candidates.append(entry)

    for c in candidates:
        safe = _safe_media_url(str(c), base_url) if c else None
        if safe and safe not in urls:
            urls.append(safe)
        if len(urls) >= MAX_IMAGES_PER_PRODUCT:
            break
    return urls


def _extract_videos_from_soup(soup: BeautifulSoup, base_url: str) -> list[str]:
    videos: list[str] = []
    for tag in soup.select("video[src], video source[src]"):
        safe = _safe_media_url(tag.get("src", ""), base_url)
        if safe and safe not in videos:
            videos.append(safe)
        if len(videos) >= MAX_VIDEOS_PER_PRODUCT:
            return videos
    for iframe in soup.select("iframe[src]"):
        src = iframe.get("src", "")
        if any(host in src.lower() for host in ("youtube.com", "youtu.be", "vimeo.com")):
            safe = _safe_media_url(src, base_url)
            if safe and safe not in videos:
                videos.append(safe)
        if len(videos) >= MAX_VIDEOS_PER_PRODUCT:
            return videos
    return videos


def _extract_product_from_ld_node(
    node: dict[str, Any], page_url: str, fallback_videos: list[str]
) -> dict[str, Any] | None:
    title = _clean_text(node.get("name"), 300)
    if not title:
        return None

    offers = node.get("offers")
    offer_obj: dict[str, Any] = {}
    if isinstance(offers, dict):
        offer_obj = offers
    elif isinstance(offers, list) and offers and isinstance(offers[0], dict):
        offer_obj = offers[0]

    price = _parse_price(
        offer_obj.get("price") or offer_obj.get("lowPrice") or offer_obj.get("highPrice")
    )
    currency = _clean_text(offer_obj.get("priceCurrency") or "EUR", 10).upper() or "EUR"
    source_url = _safe_media_url(str(offer_obj.get("url") or node.get("url") or page_url), page_url) or page_url
    description = _clean_text(node.get("description"), 2000)
    images = _extract_images_from_ld(node.get("image"), page_url)

    videos: list[str] = []
    raw_video = node.get("video")
    if isinstance(raw_video, dict):
        v_url = raw_video.get("contentUrl") or raw_video.get("embedUrl") or raw_video.get("url")
        safe_v = _safe_media_url(str(v_url), page_url) if v_url else None
        if safe_v:
            videos.append(safe_v)
    for v in fallback_videos:
        if v not in videos:
            videos.append(v)
        if len(videos) >= MAX_VIDEOS_PER_PRODUCT:
            break

    return {
        "source_url": source_url,
        "title": title,
        "price": price,
        "currency": currency,
        "description": description,
        "images": images,
        "videos": videos[:MAX_VIDEOS_PER_PRODUCT],
    }


def _extract_from_html_page(page_url: str, html: str) -> tuple[list[dict[str, Any]], list[str]]:
    soup = BeautifulSoup(html, "html.parser")
    fallback_videos = _extract_videos_from_soup(soup, page_url)
    products: list[dict[str, Any]] = []
    discovered_links: list[str] = []
    seen_urls: set[str] = set()

    # Priority 1: JSON-LD structured data
    for script in soup.find_all("script", attrs={"type": re.compile(r"ld\+json", re.I)}):
        raw_json = (script.string or script.get_text() or "").strip()
        if not raw_json:
            continue
        try:
            parsed = json.loads(raw_json)
        except Exception:
            continue

        for node in _iter_json_ld_nodes(parsed):
            types = _normalize_json_ld_type(node)
            if "product" in types:
                prod = _extract_product_from_ld_node(node, page_url, fallback_videos)
                if prod and prod["source_url"] not in seen_urls:
                    seen_urls.add(prod["source_url"])
                    products.append(prod)
            elif "itemlist" in types and isinstance(node.get("itemListElement"), list):
                for entry in node["itemListElement"]:
                    if not isinstance(entry, dict):
                        continue
                    item = entry.get("item")
                    if isinstance(item, dict) and "product" in _normalize_json_ld_type(item):
                        prod = _extract_product_from_ld_node(item, page_url, [])
                        if prod and prod["source_url"] not in seen_urls:
                            seen_urls.add(prod["source_url"])
                            products.append(prod)
                    else:
                        href = (
                            entry.get("url")
                            or (item.get("@id") if isinstance(item, dict) else None)
                            or (item if isinstance(item, str) else None)
                        )
                        if href:
                            safe_href = _safe_media_url(str(href), page_url)
                            if safe_href and safe_href not in discovered_links:
                                discovered_links.append(safe_href)

    # Priority 2: HTML product fallback (if page looks like a single product page)
    if not products:
        og_type = soup.find("meta", attrs={"property": "og:type"})
        og_price = soup.find("meta", attrs={"property": "product:price:amount"}) or soup.find(
            "meta", attrs={"property": "og:price:amount"}
        )
        price_el = soup.select_one(
            '[itemprop="price"], .price ins .amount, .product-price, .price-current, .price, [data-price]'
        )
        raw_price = None
        if og_price and og_price.get("content"):
            raw_price = og_price.get("content")
        elif price_el:
            raw_price = (
                price_el.get("content")
                or price_el.get("data-price")
                or price_el.get_text(" ", strip=True)
            )
        parsed_price = _parse_price(raw_price)

        is_product_page = bool(
            (og_type and "product" in str(og_type.get("content", "")).lower())
            or og_price
            or (price_el and soup.find("h1"))
        )

        if is_product_page and parsed_price is not None:
            h1 = soup.find("h1")
            og_title = soup.find("meta", attrs={"property": "og:title"})
            title = _clean_text(
                h1.get_text(" ", strip=True) if h1 else (og_title.get("content") if og_title else ""),
                300,
            )
            if title:
                og_desc = soup.find("meta", attrs={"property": "og:description"}) or soup.find(
                    "meta", attrs={"name": "description"}
                )
                desc_el = soup.select_one(
                    '[itemprop="description"], .product-description, .woocommerce-product-details__short-description, #description'
                )
                description = _clean_text(
                    desc_el.get_text(" ", strip=True)
                    if desc_el
                    else (og_desc.get("content") if og_desc else ""),
                    2000,
                )
                curr_meta = soup.find("meta", attrs={"property": "product:price:currency"}) or soup.find(
                    "meta", attrs={"itemprop": "priceCurrency"}
                )
                currency = _clean_text(
                    curr_meta.get("content") if curr_meta else "EUR", 10
                ).upper() or "EUR"

                images: list[str] = []
                og_img = soup.find("meta", attrs={"property": "og:image"})
                if og_img and og_img.get("content"):
                    safe = _safe_media_url(str(og_img["content"]), page_url)
                    if safe:
                        images.append(safe)
                for img in soup.select(
                    '.product-gallery img, .woocommerce-product-gallery img, [itemprop="image"], main img'
                ):
                    src = img.get("data-zoom-image") or img.get("data-large_image") or img.get("data-src") or img.get("src")
                    safe = _safe_media_url(str(src), page_url) if src else None
                    if safe and safe not in images:
                        images.append(safe)
                    if len(images) >= MAX_IMAGES_PER_PRODUCT:
                        break

                products.append(
                    {
                        "source_url": page_url,
                        "title": title,
                        "price": parsed_price,
                        "currency": currency,
                        "description": description,
                        "images": images,
                        "videos": fallback_videos[:MAX_VIDEOS_PER_PRODUCT],
                    }
                )

    # Discover same-origin product links for collection/catalog pages
    base_host = urlparse(page_url).hostname or ""
    product_url_pattern = re.compile(
        r"/(products?|produits?|produkt|artikel|item|shop|boutique|p)/[^/?#]+",
        re.I,
    )
    skip_pattern = re.compile(
        r"\.(jpg|jpeg|png|webp|gif|svg|pdf|css|js)$|/cart|/panier|/checkout|/account|/login",
        re.I,
    )
    for a in soup.find_all("a", href=True):
        href = _safe_media_url(str(a["href"]), page_url)
        if not href:
            continue
        parsed_href = urlparse(href)
        if (parsed_href.hostname or "") != base_host:
            continue
        if skip_pattern.search(parsed_href.path):
            continue
        if product_url_pattern.search(parsed_href.path):
            canonical = f"{parsed_href.scheme}://{parsed_href.netloc}{parsed_href.path}"
            if canonical not in discovered_links and canonical != page_url:
                discovered_links.append(canonical)
        if len(discovered_links) >= HARD_MAX_ITEMS * 2:
            break

    return products, discovered_links


def _discover_sitemap_product_links(
    session: cffi_requests.Session, target_url: str, max_links: int
) -> list[str]:
    parsed = urlparse(target_url)
    base = f"{parsed.scheme}://{parsed.netloc}"
    candidates = [
        f"{base}/sitemap_products_1.xml",
        f"{base}/product-sitemap.xml",
        f"{base}/sitemap.xml",
    ]
    links: list[str] = []
    seen: set[str] = set()
    product_hint = re.compile(
        r"/(products?|produits?|produkt|artikel|item|shop|boutique|p)/[^/?#]+",
        re.I,
    )
    for sm_url in candidates:
        if len(links) >= max_links:
            break
        fetched = _fetch_html(session, sm_url)
        if not fetched:
            continue
        _, xml_body = fetched
        for loc in re.findall(r"<loc>\s*(https?://[^<\s]+)\s*</loc>", xml_body, re.I):
            clean = loc.strip()
            if clean in seen:
                continue
            if product_hint.search(urlparse(clean).path) or CATALOG_MATCH_PATTERN.search(clean):
                seen.add(clean)
                links.append(clean)
            if len(links) >= max_links:
                break
    return links


def _try_shopify_json(
    session: cffi_requests.Session,
    target_url: str,
    max_items: int,
    extract_all: bool = False,
) -> list[dict[str, Any]]:
    parsed = urlparse(target_url)
    base = f"{parsed.scheme}://{parsed.netloc}"
    path = parsed.path.rstrip("/")
    page_limit = 250 if extract_all else min(max_items, HARD_MAX_ITEMS)
    max_pages = 3 if extract_all else 1

    results: list[dict[str, Any]] = []
    seen_handles: set[str] = set()
    for page in range(1, max_pages + 1):
        if len(results) >= max_items:
            break
        if "/collections/" in path:
            endpoint = f"{base}{path}/products.json?limit={page_limit}&page={page}"
        else:
            endpoint = f"{base}/products.json?limit={page_limit}&page={page}"

        fetched = _fetch_html(session, endpoint)
        if not fetched:
            break
        _, body = fetched
        try:
            payload = json.loads(body)
        except Exception:
            break
        raw_products = payload.get("products")
        if not isinstance(raw_products, list) or not raw_products:
            break

        for p in raw_products:
            if len(results) >= max_items:
                break
            if not isinstance(p, dict):
                continue
            handle = str(p.get("handle") or "").strip()
            title = _clean_text(p.get("title"), 300)
            if not title or not handle or handle in seen_handles:
                continue
            seen_handles.add(handle)
            variants = p.get("variants") if isinstance(p.get("variants"), list) else []
            first_price = (
                _parse_price(variants[0].get("price"))
                if variants and isinstance(variants[0], dict)
                else None
            )
            raw_imgs = p.get("images") if isinstance(p.get("images"), list) else []
            images = []
            for img in raw_imgs:
                src = img.get("src") if isinstance(img, dict) else None
                safe = _safe_media_url(str(src), base) if src else None
                if safe and safe not in images:
                    images.append(safe)
                if len(images) >= MAX_IMAGES_PER_PRODUCT:
                    break
            results.append(
                {
                    "source_url": f"{base}/products/{handle}",
                    "title": title,
                    "price": first_price,
                    "currency": "EUR",
                    "description": _clean_text(
                        f"{p.get('product_type') or ''} {p.get('body_html') or ''}",
                        2000,
                    ),
                    "images": images,
                    "videos": [],
                }
            )
        if len(raw_products) < page_limit:
            break
        time.sleep(0.12)
    return results


def _get_supabase_client() -> Client:
    url = os.getenv("SUPABASE_URL", SUPABASE_URL).strip()
    key = os.getenv("SUPABASE_SERVICE_KEY", SUPABASE_SERVICE_KEY).strip()
    if not url or not key:
        raise RuntimeError("SUPABASE_URL or SUPABASE_SERVICE_KEY is missing.")
    return create_client(url, key)


def run_extraction_job(
    job_id: str,
    target_url: str,
    max_items: int,
    extract_all: bool = False,
    match_store_categories: bool = True,
) -> None:
    started_at = datetime.now(timezone.utc).isoformat()
    _record_job(
        job_id,
        {
            "job_id": job_id,
            "status": "running",
            "url": target_url,
            "max_items": max_items,
            "extract_all": extract_all,
            "match_store_categories": match_store_categories,
            "extracted_count": 0,
            "saved_count": 0,
            "skipped_count": 0,
            "error": None,
            "started_at": started_at,
            "finished_at": None,
        },
    )

    extracted: list[dict[str, Any]] = []
    skipped_count = 0
    seen_source_urls: set[str] = set()

    def accept_item(item: dict[str, Any]) -> None:
        nonlocal skipped_count
        url_key = item["source_url"]
        if url_key in seen_source_urls or len(extracted) >= max_items:
            return
        seen_source_urls.add(url_key)
        if match_store_categories and not _matches_store_catalog(item):
            skipped_count += 1
            return
        extracted.append(item)

    try:
        with cffi_requests.Session(impersonate="chrome120") as session:
            # 1) Fast lightweight Shopify JSON shortcut (with pagination when extract_all=True)
            shopify_items = _try_shopify_json(
                session, target_url, max_items, extract_all=extract_all
            )
            for item in shopify_items:
                accept_item(item)

            discovered_pool: list[str] = []

            # 2) Fetch target page HTML (JSON-LD priority, HTML fallback)
            if len(extracted) < max_items:
                fetched = _fetch_html(session, target_url)
                if fetched:
                    resolved_url, html = fetched
                    page_products, discovered_links = _extract_from_html_page(resolved_url, html)
                    for item in page_products:
                        accept_item(item)
                    discovered_pool.extend(discovered_links)

            # 3) If extract_all=True and still below cap, pull sitemap product URLs too
            if extract_all and len(extracted) < max_items and len(shopify_items) == 0:
                sitemap_links = _discover_sitemap_product_links(
                    session, target_url, max_links=min(max_items * 2, HARD_MAX_ITEMS_ALL)
                )
                for sm_link in sitemap_links:
                    if sm_link not in discovered_pool:
                        discovered_pool.append(sm_link)

            # 4) Crawl discovered product links gently until max_items
            for link in discovered_pool:
                if len(extracted) >= max_items:
                    break
                if link in seen_source_urls:
                    continue
                time.sleep(0.12)
                sub_fetched = _fetch_html(session, link)
                if not sub_fetched:
                    continue
                sub_url, sub_html = sub_fetched
                sub_products, _ = _extract_from_html_page(sub_url, sub_html)
                for item in sub_products:
                    accept_item(item)

        saved_count = 0
        if extracted:
            sb = _get_supabase_client()
            rows = [
                {
                    "source_url": item["source_url"],
                    "title": item["title"],
                    "price": item["price"],
                    "currency": item["currency"] or "EUR",
                    "description": item["description"] or "",
                    "images": item["images"] or [],
                    "videos": item["videos"] or [],
                }
                for item in extracted[:max_items]
            ]
            # Upsert in small batches to keep memory flat
            batch_size = 25
            for idx in range(0, len(rows), batch_size):
                chunk = rows[idx : idx + batch_size]
                sb.table("extracted_products").upsert(chunk, on_conflict="source_url").execute()
                saved_count += len(chunk)

        _record_job(
            job_id,
            {
                "job_id": job_id,
                "status": "completed",
                "url": target_url,
                "max_items": max_items,
                "extract_all": extract_all,
                "match_store_categories": match_store_categories,
                "extracted_count": len(extracted),
                "saved_count": saved_count,
                "skipped_count": skipped_count,
                "error": None,
                "started_at": started_at,
                "finished_at": datetime.now(timezone.utc).isoformat(),
            },
        )
        logger.info(
            "Job %s completed (extract_all=%s): %d matched & saved, %d skipped.",
            job_id,
            extract_all,
            saved_count,
            skipped_count,
        )

    except Exception as exc:
        logger.exception("Job %s failed: %s", job_id, exc)
        _record_job(
            job_id,
            {
                "job_id": job_id,
                "status": "failed",
                "url": target_url,
                "max_items": max_items,
                "extract_all": extract_all,
                "match_store_categories": match_store_categories,
                "extracted_count": len(extracted),
                "saved_count": 0,
                "skipped_count": skipped_count,
                "error": "Extraction failed on server. Check Render logs and Supabase credentials.",
                "started_at": started_at,
                "finished_at": datetime.now(timezone.utc).isoformat(),
            },
        )


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "online"}


@app.post("/extract", status_code=status.HTTP_202_ACCEPTED)
def extract_catalog(
    payload: ExtractRequest,
    background_tasks: BackgroundTasks,
    x_api_key: str | None = Header(default=None, alias="x-api-key"),
) -> dict[str, Any]:
    _verify_api_key(x_api_key)

    safe_url = _is_public_http_url(payload.url)
    if not safe_url:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or restricted URL. Use a public http:// or https:// website URL.",
        )

    job_id = str(uuid.uuid4())
    effective_cap = HARD_MAX_ITEMS_ALL if payload.extract_all else HARD_MAX_ITEMS
    max_items = HARD_MAX_ITEMS_ALL if payload.extract_all else min(max(1, payload.max_items), effective_cap)
    _record_job(
        job_id,
        {
            "job_id": job_id,
            "status": "queued",
            "url": safe_url,
            "max_items": max_items,
            "extract_all": payload.extract_all,
            "match_store_categories": payload.match_store_categories,
            "extracted_count": 0,
            "saved_count": 0,
            "skipped_count": 0,
            "error": None,
            "started_at": datetime.now(timezone.utc).isoformat(),
            "finished_at": None,
        },
    )
    background_tasks.add_task(
        run_extraction_job,
        job_id,
        safe_url,
        max_items,
        payload.extract_all,
        payload.match_store_categories,
    )

    return {
        "ok": True,
        "status": "accepted",
        "job_id": job_id,
        "max_items": max_items,
        "extract_all": payload.extract_all,
        "match_store_categories": payload.match_store_categories,
        "message": "Extraction started in background; matching catalog items will appear in Supabase extracted_products.",
    }


@app.get("/extract/status/{job_id}")
def extract_status(
    job_id: str,
    x_api_key: str | None = Header(default=None, alias="x-api-key"),
) -> dict[str, Any]:
    _verify_api_key(x_api_key)
    job = _jobs.get(job_id)
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found.")
    return job
