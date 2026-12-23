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
import threading
import time
import uuid
from collections import OrderedDict, deque
from datetime import datetime, timezone
from typing import Any
from urllib.parse import urldefrag, urljoin, urlparse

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

MAX_CRAWL_PAGES = 60
MAX_SITEMAP_DEPTH = 2
MAX_CHILD_SITEMAPS = 8
MIN_IMAGE_DIMENSION_PX = 200

_jobs_lock = threading.Lock()
_jobs: "OrderedDict[str, dict[str, Any]]" = OrderedDict()
_cancelled_jobs: set[str] = set()

# Reject non-product / store-branding / blurry / tiny images
_BAD_IMAGE_EXT_RE = re.compile(r"\.(svg|gif|ico|bmp)(?:$|\?|#)", re.I)
_BAD_IMAGE_KEYWORDS_RE = re.compile(
    r"(?:^|[\/_\-.])("
    r"logo|logos|logotype|brand-logo|site-logo|header-logo|footer-logo|"
    r"favicon|apple-touch-icon|touch-icon|site-icon|icon|icons|ico|"
    r"sprite|sprites|spacer|blank|pixel|1x1|transparent|placeholder|no-?image|default-?image|missing|"
    r"avatar|gravatar|author|banner|hero-banner|promo-bar|topbar|announcement|"
    r"badge|badges|trust|seal|certif|award|warranty-badge|eco-badge|"
    r"payment|payments|visa|mastercard|paypal|amex|apple-?pay|google-?pay|stripe|mollie|klarna|maestro|cb-?logo|ideal|sepa|sofort|"
    r"social|facebook|instagram|twitter|tiktok|youtube|pinterest|linkedin|whatsapp|telegram|"
    r"flag|flags|lang|arrow|arrows|chevron|caret|loader|spinner|loading|ajax-loader|"
    r"popup|modal-bg|newsletter|footer|header|watermark|pattern|bg-pattern|texture|"
    r"thumbnail-small|swatch|color-swatch"
    r")(?:$|[\/_\-.?])",
    re.I,
)
_TINY_SIZE_TOKEN_RE = re.compile(
    r"(?:_|-)([1-9]\d?|1\d\d)x([1-9]\d?|1\d\d)?(?:\.|_|x|$)|"
    r"[?&](?:w|width|h|height)=([1-9]\d?|1[0-4]\d)(?:&|$)|"
    r"(?:_pico|_icon|_thumb|_small|_compact|_micro)(?:\.|_|$)",
    re.I,
)
_SHOPIFY_RESIZE_RE = re.compile(
    r"(_(?:pico|icon|thumb|small|compact|medium|[1-9]\d{1,2}x[0-9]*|x[1-9]\d{1,2}))(\.(?:jpe?g|png|webp))",
    re.I,
)
_SKIP_PAGE_PATH_RE = re.compile(
    r"\.(jpg|jpeg|png|webp|gif|svg|ico|pdf|zip|css|js|xml|json|woff2?|mp4|mp3)$|"
    r"/(cart|panier|warenkorb|checkout|caisse|kasse|account|compte|konto|login|signin|connexion|register|signup|inscription|"
    r"admin|wp-admin|wp-login|wishlist|favoris|compare|search|recherche|suche|"
    r"privacy|confidentialite|cgv|cgu|mentions-legales|legal|terms|cookies|rgpd|gdpr|"
    r"imprint|impressum|faq|contact|about|a-propos|ueber-uns|blog|news|presse|careers|jobs|sitemap|feed|rss)(?:/|$|\?)",
    re.I,
)
_PAGINATION_LINK_RE = re.compile(r"([?&]page=\d+|/page/\d+/?|/p/\d+/?)", re.I)
_PRODUCT_URL_RE = re.compile(
    r"/(products?|produits?|produkt|artikel|item|p|fiche)/[^/?#]+",
    re.I,
)
_CATALOG_PAGE_RE = re.compile(
    r"/(collections?|categories?|categorie|kategorie|shop|boutique|catalogue|catalog|store|nos-produits|all-products|produits|products)(?:/|$|\?)",
    re.I,
)


def _is_job_cancelled(job_id: str) -> bool:
    with _jobs_lock:
        return job_id in _cancelled_jobs


def _mark_job_cancelled(job_id: str) -> bool:
    with _jobs_lock:
        if job_id not in _jobs:
            return False
        _cancelled_jobs.add(job_id)
        job = _jobs[job_id]
        if job.get("status") in ("queued", "running"):
            job["status"] = "cancelled"
            job["finished_at"] = datetime.now(timezone.utc).isoformat()
            job["error"] = "Extraction annulée par l'administrateur."
        return True


def _clear_job_cancelled(job_id: str) -> None:
    with _jobs_lock:
        _cancelled_jobs.discard(job_id)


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
    with _jobs_lock:
        _jobs[job_id] = payload
        _jobs.move_to_end(job_id)
        while len(_jobs) > MAX_JOBS_IN_MEMORY:
            old_id, _ = _jobs.popitem(last=False)
            _cancelled_jobs.discard(old_id)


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


def _upgrade_image_resolution(url: str) -> str:
    """Safely upgrade low-res Shopify/CDN resize tokens to sharp product photos."""
    if "cdn.shopify.com" in url.lower() or "/cdn/shop/" in url.lower():
        return _SHOPIFY_RESIZE_RE.sub(r"\2", url)
    return _SHOPIFY_RESIZE_RE.sub(r"_1000x\2", url)


def _is_valid_product_image_url(
    url: str, img_tag: Any = None, source_host: str = ""
) -> bool:
    if not url or len(url) < 12:
        return False
    lower = url.lower()
    if _BAD_IMAGE_EXT_RE.search(lower):
        return False
    if _BAD_IMAGE_KEYWORDS_RE.search(lower):
        return False
    # Reject explicit tiny query/filename sizes if not upgradeable Shopify CDN
    if "cdn.shopify.com" not in lower and "/cdn/shop/" not in lower:
        if _TINY_SIZE_TOKEN_RE.search(lower):
            return False

    # Inspect HTML <img> attributes when available to filter icons, logos, blurry thumbs & branding
    if img_tag is not None:
        alt_text = str(img_tag.get("alt") or "").lower()
        cls_text = " ".join(img_tag.get("class") or []).lower() if isinstance(img_tag.get("class"), list) else str(img_tag.get("class") or "").lower()
        id_text = str(img_tag.get("id") or "").lower()
        combined_meta = f"{alt_text} {cls_text} {id_text}"
        if any(
            bad in combined_meta
            for bad in (
                "logo",
                "favicon",
                "payment",
                "visa",
                "mastercard",
                "paypal",
                "badge",
                "trustpilot",
                "icon",
                "avatar",
                "banner",
                "swatch",
                "flag",
                "spinner",
                "placeholder",
                "social",
            )
        ):
            return False
        if source_host:
            host_root = source_host.lower().replace("www.", "").split(".")[0]
            if len(host_root) >= 4 and f"logo {host_root}" in alt_text:
                return False
        # Skip images inside header/footer/nav containers (store branding, not products)
        for parent in img_tag.parents:
            p_name = getattr(parent, "name", "")
            if p_name in ("header", "footer", "nav"):
                return False
        # Reject tiny declared HTML width/height
        for dim_attr in ("width", "height"):
            raw_dim = img_tag.get(dim_attr)
            if raw_dim is not None:
                m = re.match(r"^\s*(\d+)", str(raw_dim))
                if m and 0 < int(m.group(1)) < MIN_IMAGE_DIMENSION_PX:
                    return False

    return True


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

    source_host = urlparse(base_url).hostname or ""
    for c in candidates:
        safe = _safe_media_url(str(c), base_url) if c else None
        if not safe:
            continue
        if not _is_valid_product_image_url(safe, source_host=source_host):
            continue
        upgraded = _upgrade_image_resolution(safe)
        if upgraded not in urls:
            urls.append(upgraded)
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
                source_host = urlparse(page_url).hostname or ""
                og_img = soup.find("meta", attrs={"property": "og:image"})
                if og_img and og_img.get("content"):
                    safe = _safe_media_url(str(og_img["content"]), page_url)
                    if safe and _is_valid_product_image_url(safe, source_host=source_host):
                        images.append(_upgrade_image_resolution(safe))
                for img in soup.select(
                    '.product-gallery img, .woocommerce-product-gallery img, [itemprop="image"], .product-media img, .product-images img, main img'
                ):
                    src = (
                        img.get("data-zoom-image")
                        or img.get("data-large_image")
                        or img.get("data-original")
                        or img.get("data-src")
                        or img.get("src")
                    )
                    safe = _safe_media_url(str(src), page_url) if src else None
                    if not safe:
                        continue
                    if not _is_valid_product_image_url(safe, img_tag=img, source_host=source_host):
                        continue
                    upgraded = _upgrade_image_resolution(safe)
                    if upgraded not in images:
                        images.append(upgraded)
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

    # Discover same-origin public links: pagination, collection/catalog pages & product pages
    base_host = (urlparse(page_url).hostname or "").lower()

    def _add_link(raw_href: str, keep_query: bool = False) -> None:
        href = _safe_media_url(raw_href, page_url)
        if not href:
            return
        href, _ = urldefrag(href)
        parsed_href = urlparse(href)
        if (parsed_href.hostname or "").lower() != base_host:
            return
        if _SKIP_PAGE_PATH_RE.search(parsed_href.path):
            return
        canonical = (
            f"{parsed_href.scheme}://{parsed_href.netloc}{parsed_href.path}"
            + (f"?{parsed_href.query}" if keep_query and parsed_href.query else "")
        )
        if canonical != page_url and canonical not in discovered_links:
            discovered_links.append(canonical)

    # HTML pagination: <link rel="next">
    for lnk in soup.find_all("link", rel=lambda r: r and "next" in str(r).lower(), href=True):
        _add_link(str(lnk["href"]), keep_query=True)

    # HTML pagination controls & public catalog/product links
    for a in soup.find_all("a", href=True):
        if len(discovered_links) >= HARD_MAX_ITEMS_ALL:
            break
        raw_href = str(a["href"])
        rel_val = " ".join(a.get("rel") or []).lower() if isinstance(a.get("rel"), list) else str(a.get("rel") or "").lower()
        cls_val = " ".join(a.get("class") or []).lower() if isinstance(a.get("class"), list) else str(a.get("class") or "").lower()
        is_pagination = (
            "next" in rel_val
            or "next" in cls_val
            or "pagination" in cls_val
            or bool(_PAGINATION_LINK_RE.search(raw_href))
        )
        if is_pagination:
            _add_link(raw_href, keep_query=True)
            continue
        parsed_try = urlparse(urljoin(page_url, raw_href))
        if (parsed_try.hostname or "").lower() != base_host:
            continue
        if _SKIP_PAGE_PATH_RE.search(parsed_try.path):
            continue
        if _PRODUCT_URL_RE.search(parsed_try.path) or _CATALOG_PAGE_RE.search(parsed_try.path):
            _add_link(raw_href, keep_query=False)

    return products, discovered_links


def _discover_sitemap_product_links(
    session: cffi_requests.Session,
    target_url: str,
    max_links: int,
    job_id: str | None = None,
) -> list[str]:
    """Recursively follow sitemap indexes (<sitemap><loc>) up to depth 2 to collect public product URLs."""
    parsed = urlparse(target_url)
    base = f"{parsed.scheme}://{parsed.netloc}"
    base_host = (parsed.hostname or "").lower()
    queue: deque[tuple[str, int]] = deque(
        [
            (f"{base}/sitemap_index.xml", 0),
            (f"{base}/sitemap.xml", 0),
            (f"{base}/sitemap_products_1.xml", 0),
            (f"{base}/product-sitemap.xml", 0),
        ]
    )
    visited_sitemaps: set[str] = set()
    child_sitemaps_fetched = 0
    links: list[str] = []
    seen_links: set[str] = set()

    while queue and len(links) < max_links:
        if job_id and _is_job_cancelled(job_id):
            break
        sm_url, depth = queue.popleft()
        if sm_url in visited_sitemaps or depth > MAX_SITEMAP_DEPTH:
            continue
        visited_sitemaps.add(sm_url)
        fetched = _fetch_html(session, sm_url)
        if not fetched:
            continue
        _, xml_body = fetched

        # Follow child sitemap entries from <sitemapindex>
        is_index = "<sitemapindex" in xml_body.lower()
        if is_index and depth < MAX_SITEMAP_DEPTH:
            for child_loc in re.findall(
                r"<sitemap[^>]*>[\s\S]*?<loc>\s*(https?://[^<\s]+)\s*</loc>",
                xml_body,
                re.I,
            ):
                if child_sitemaps_fetched >= MAX_CHILD_SITEMAPS:
                    break
                clean_child = child_loc.strip()
                if (urlparse(clean_child).hostname or "").lower() != base_host:
                    continue
                if clean_child not in visited_sitemaps:
                    child_sitemaps_fetched += 1
                    queue.append((clean_child, depth + 1))
            continue

        for loc in re.findall(r"<loc>\s*(https?://[^<\s]+)\s*</loc>", xml_body, re.I):
            clean = loc.strip()
            if clean in seen_links:
                continue
            parsed_loc = urlparse(clean)
            if (parsed_loc.hostname or "").lower() != base_host:
                continue
            if _SKIP_PAGE_PATH_RE.search(parsed_loc.path):
                continue
            if (
                _PRODUCT_URL_RE.search(parsed_loc.path)
                or _CATALOG_PAGE_RE.search(parsed_loc.path)
                or CATALOG_MATCH_PATTERN.search(clean)
            ):
                seen_links.add(clean)
                links.append(clean)
            if len(links) >= max_links:
                break
    return links


def _try_shopify_json(
    session: cffi_requests.Session,
    target_url: str,
    max_items: int,
    extract_all: bool = False,
    job_id: str | None = None,
) -> list[dict[str, Any]]:
    parsed = urlparse(target_url)
    base = f"{parsed.scheme}://{parsed.netloc}"
    base_host = (parsed.hostname or "").lower()
    path = parsed.path.rstrip("/")
    page_limit = 250 if extract_all else min(max_items, HARD_MAX_ITEMS)
    max_pages = 5 if extract_all else 1

    results: list[dict[str, Any]] = []
    seen_handles: set[str] = set()
    for page in range(1, max_pages + 1):
        if len(results) >= max_items:
            break
        if job_id and _is_job_cancelled(job_id):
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
                if not safe:
                    continue
                # Reject tiny Shopify images if dimensions are explicitly provided
                if isinstance(img, dict):
                    w = img.get("width")
                    h = img.get("height")
                    if isinstance(w, (int, float)) and 0 < w < MIN_IMAGE_DIMENSION_PX:
                        continue
                    if isinstance(h, (int, float)) and 0 < h < MIN_IMAGE_DIMENSION_PX:
                        continue
                if not _is_valid_product_image_url(safe, source_host=base_host):
                    continue
                upgraded = _upgrade_image_resolution(safe)
                if upgraded not in images:
                    images.append(upgraded)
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

    def _update_progress(status_text: str, saved: int = 0, error: str | None = None) -> None:
        _record_job(
            job_id,
            {
                "job_id": job_id,
                "status": status_text,
                "url": target_url,
                "max_items": max_items,
                "extract_all": extract_all,
                "match_store_categories": match_store_categories,
                "extracted_count": len(extracted),
                "saved_count": saved,
                "skipped_count": skipped_count,
                "error": error,
                "started_at": started_at,
                "finished_at": (
                    datetime.now(timezone.utc).isoformat()
                    if status_text in ("completed", "failed", "cancelled")
                    else None
                ),
            },
        )

    try:
        with cffi_requests.Session(impersonate="chrome120") as session:
            # 1) Fast lightweight Shopify JSON shortcut (with pagination when extract_all=True)
            if _is_job_cancelled(job_id):
                _update_progress("cancelled", error="Extraction annulée par l'administrateur.")
                return
            shopify_items = _try_shopify_json(
                session, target_url, max_items, extract_all=extract_all, job_id=job_id
            )
            for item in shopify_items:
                accept_item(item)

            if _is_job_cancelled(job_id):
                _update_progress("cancelled", error="Extraction annulée par l'administrateur.")
                return

            # BFS queue across ALL same-origin public catalog/pagination/product pages
            crawl_queue: deque[str] = deque()
            visited_pages: set[str] = set()
            queued_pages: set[str] = set()

            def enqueue_url(u: str, front: bool = False) -> None:
                clean_u, _ = urldefrag(u)
                if clean_u in visited_pages or clean_u in queued_pages:
                    return
                if _SKIP_PAGE_PATH_RE.search(urlparse(clean_u).path):
                    return
                queued_pages.add(clean_u)
                if front:
                    crawl_queue.appendleft(clean_u)
                else:
                    crawl_queue.append(clean_u)

            # 2) Seed target URL first
            if len(extracted) < max_items:
                enqueue_url(target_url, front=True)

            # 3) Recursive sitemap discovery to catch every public page/product URL
            if len(extracted) < max_items and (extract_all or len(shopify_items) == 0):
                sitemap_links = _discover_sitemap_product_links(
                    session,
                    target_url,
                    max_links=min(max_items * 2, HARD_MAX_ITEMS_ALL),
                    job_id=job_id,
                )
                for sm_link in sitemap_links:
                    enqueue_url(sm_link)

            # 4) BFS crawl across all discovered public pages (respecting RAM/page cap & cancel signal)
            page_cap = MAX_CRAWL_PAGES if extract_all else min(30, MAX_CRAWL_PAGES)
            while crawl_queue and len(visited_pages) < page_cap and len(extracted) < max_items:
                if _is_job_cancelled(job_id):
                    _update_progress("cancelled", error="Extraction annulée par l'administrateur.")
                    return
                current = crawl_queue.popleft()
                if current in visited_pages:
                    continue
                visited_pages.add(current)
                if len(visited_pages) > 1:
                    time.sleep(0.12)
                fetched = _fetch_html(session, current)
                if not fetched:
                    continue
                resolved_url, html = fetched
                visited_pages.add(urldefrag(resolved_url)[0])
                page_products, discovered_links = _extract_from_html_page(resolved_url, html)
                for item in page_products:
                    accept_item(item)
                for next_link in discovered_links:
                    is_pag = bool(_PAGINATION_LINK_RE.search(next_link))
                    enqueue_url(next_link, front=is_pag)
                if len(visited_pages) % 3 == 0:
                    _update_progress("running")

        if _is_job_cancelled(job_id):
            _update_progress("cancelled", error="Extraction annulée par l'administrateur.")
            return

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
            # Upsert in small batches to keep memory flat & check cancel between batches
            batch_size = 25
            for idx in range(0, len(rows), batch_size):
                if _is_job_cancelled(job_id):
                    _update_progress(
                        "cancelled",
                        saved=saved_count,
                        error=f"Extraction annulée ({saved_count} article(s) déjà enregistrés).",
                    )
                    return
                chunk = rows[idx : idx + batch_size]
                sb.table("extracted_products").upsert(chunk, on_conflict="source_url").execute()
                saved_count += len(chunk)
                _update_progress("running", saved=saved_count)

        _update_progress("completed", saved=saved_count)
        logger.info(
            "Job %s completed (extract_all=%s): %d matched & saved, %d skipped, %d pages visited.",
            job_id,
            extract_all,
            saved_count,
            skipped_count,
            len(visited_pages),
        )

    except Exception as exc:
        logger.exception("Job %s failed: %s", job_id, exc)
        _update_progress(
            "failed",
            saved=0,
            error="Extraction failed on server. Check Render logs and Supabase credentials.",
        )
    finally:
        _clear_job_cancelled(job_id)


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
    with _jobs_lock:
        job = _jobs.get(job_id)
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found.")
    return job


@app.post("/extract/cancel/{job_id}")
def cancel_extract_job(
    job_id: str,
    x_api_key: str | None = Header(default=None, alias="x-api-key"),
) -> dict[str, Any]:
    _verify_api_key(x_api_key)
    found = _mark_job_cancelled(job_id)
    if not found:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found.")
    with _jobs_lock:
        job = _jobs.get(job_id)
    return {
        "ok": True,
        "job_id": job_id,
        "status": job.get("status") if job else "cancelled",
        "message": "Cancellation requested.",
    }
