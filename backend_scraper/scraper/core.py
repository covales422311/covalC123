from __future__ import annotations

import asyncio
import csv
import gc
import json
import os
import re
import uuid
import zipfile
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional
from urllib.parse import urljoin

from bs4 import BeautifulSoup
from playwright.async_api import async_playwright
from pydantic import BaseModel, Field

from .media import (
    download_product_media,
    pick_best_srcset_url,
    upgrade_image_url_to_hd,
)
from .sitemap import discover_product_urls, validate_public_http_url


class CustomSelectors(BaseModel):
    product_link: Optional[str] = None
    title: Optional[str] = None
    price: Optional[str] = None
    description: Optional[str] = None
    images: Optional[str] = None
    video: Optional[str] = None


class ScrapeJobRequest(BaseModel):
    url: str = Field(..., min_length=4, max_length=1000)
    profile: Literal["auto", "shopify", "woocommerce", "custom"] = "auto"
    max_products: int = Field(default=5, ge=1, le=200)
    download_media: bool = True
    custom_selectors: Optional[CustomSelectors] = None


class ScrapedProduct(BaseModel):
    id: str
    source_url: str
    title: str
    price_eur: float
    currency: str = "EUR"
    sku: str = ""
    description: str = ""
    images: List[str] = Field(default_factory=list)
    video_url: Optional[str] = None
    specs: Dict[str, str] = Field(default_factory=dict)
    # Canonical FREIHEITSSPORT / LIBERTY SPORT storefront mapping
    category: str = "ebikes"
    editorial_category: str = "ebike_urban"
    brand: str = ""
    ean: str = ""
    homologation: str = ""
    compatibility_tags: List[str] = Field(default_factory=list)
    private_property_only: bool = False
    is_flagship_candidate: bool = False
    reserve_stock: bool = False


@dataclass
class JobState:
    job_id: str
    target_url: str
    profile: str
    status: Literal["queued", "running", "completed", "failed"] = "queued"
    progress: int = 0
    stage: str = "En file d'attente"
    logs: List[str] = field(default_factory=list)
    products: List[ScrapedProduct] = field(default_factory=list)
    zip_path: Optional[Path] = None
    error: Optional[str] = None
    created_at: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

    def add_log(self, msg: str) -> None:
        stamp = datetime.now(timezone.utc).strftime("%H:%M:%S")
        self.logs.append(f"[{stamp}] {msg}")
        if len(self.logs) > 250:
            self.logs = self.logs[-250:]

    def to_status_dict(self) -> Dict[str, Any]:
        return {
            "job_id": self.job_id,
            "target_url": self.target_url,
            "profile": self.profile,
            "status": self.status,
            "progress": self.progress,
            "stage": self.stage,
            "logs": self.logs,
            "products_count": len(self.products),
            "products": [p.model_dump() for p in self.products],
            "download_ready": bool(self.zip_path and self.zip_path.exists()),
            "zip_filename": self.zip_path.name if (self.zip_path and self.zip_path.exists()) else None,
            "error": self.error,
            "created_at": self.created_at,
        }


def _parse_price(raw_text: str) -> float:
    cleaned = re.sub(r"[^\d,\.]", "", raw_text or "")
    if not cleaned:
        return 0.0
    # Handle European format "1.290,50" vs US "1,290.50"
    if "," in cleaned and "." in cleaned:
        if cleaned.rfind(",") > cleaned.rfind("."):
            cleaned = cleaned.replace(".", "").replace(",", ".")
        else:
            cleaned = cleaned.replace(",", "")
    elif "," in cleaned:
        parts = cleaned.split(",")
        if len(parts[-1]) in (1, 2):
            cleaned = cleaned.replace(",", ".")
        else:
            cleaned = cleaned.replace(",", "")
    try:
        return round(float(cleaned), 2)
    except ValueError:
        return 0.0


def _extract_json_ld_product(soup: BeautifulSoup) -> Dict[str, Any]:
    for script in soup.select('script[type="application/ld+json"]'):
        raw = script.string or script.get_text()
        if not raw:
            continue
        try:
            data = json.loads(raw)
        except Exception:
            continue
        candidates = data if isinstance(data, list) else [data]
        for node in candidates:
            if not isinstance(node, dict):
                continue
            if node.get("@graph") and isinstance(node["@graph"], list):
                candidates.extend(node["@graph"])
                continue
            raw_type = node.get("@type", "")
            type_text = (
                " ".join(str(t) for t in raw_type)
                if isinstance(raw_type, list)
                else str(raw_type)
            ).lower()
            if "product" in type_text and "collection" not in type_text and "itemlist" not in type_text:
                return node
    return {}


def _extract_price_from_json_ld(ld: Dict[str, Any]) -> float:
    offers = ld.get("offers")
    if not offers:
        return 0.0
    offer_list = offers if isinstance(offers, list) else [offers]
    for offer in offer_list:
        if not isinstance(offer, dict):
            continue
        for key in ("price", "lowPrice", "highPrice"):
            val = offer.get(key)
            if val is not None and str(val).strip():
                parsed = _parse_price(str(val))
                if parsed > 0:
                    return parsed
        spec = offer.get("priceSpecification")
        if isinstance(spec, dict) and spec.get("price") is not None:
            parsed = _parse_price(str(spec.get("price")))
            if parsed > 0:
                return parsed
        elif isinstance(spec, list):
            for s in spec:
                if isinstance(s, dict) and s.get("price") is not None:
                    parsed = _parse_price(str(s.get("price")))
                    if parsed > 0:
                        return parsed
    return 0.0


def _strip_html_text(raw_text: str) -> str:
    txt = (raw_text or "").strip()
    if not txt:
        return ""
    if "<" in txt and ">" in txt:
        return BeautifulSoup(txt, "lxml").get_text(" ", strip=True)
    return txt


def _normalize_ascii(text: str) -> str:
    import unicodedata
    return (
        unicodedata.normalize("NFD", (text or "").lower())
        .encode("ascii", "ignore")
        .decode("ascii")
    )


def _classify_for_storefront(
    title: str,
    description: str,
    source_url: str,
    specs: Dict[str, str],
) -> Dict[str, Any]:
    """Map an extracted product to the exact FREIHEITSSPORT / LIBERTY SPORT canonical taxonomy."""
    hay = _normalize_ascii(f"{title} {source_url} {description} {' '.join(f'{k} {v}' for k, v in specs.items())}")

    # Default
    parent = "ebikes"
    editorial = "ebike_urban"
    homologation = "EN 15194 · 25 km/h"
    compat_tags: List[str] = []

    if any(k in hay for k in ("l7e", "schwermobil", "quadricycle lourd", "heavy quadricycle")):
        parent, editorial, homologation = "quadricycles", "quad_l7e", "CE L7e · 80 km/h"
    elif any(k in hay for k in ("l6e", "vsp", "sans permis", "leichtmobil", "quadricycle", "voiturette", "buggy", "quad electrique")):
        parent, editorial, homologation = "quadricycles", "quad_l6e", "CE L6e-BP · 45 km/h"
    elif any(k in hay for k in ("monocycle", "gyroroue", "unicycle", "einrad")) or re.search(r"\beuc\b", hay):
        parent, editorial, homologation = "scooters", "e_monocycle", "EDPM · Gyroroue EUC"
    elif any(k in hay for k in ("moto", "emoto", "e-moto", "motorrad", "enduro", "motocross", "trial")):
        parent, editorial, homologation = "electric_scooters", "emoto", "CE L3e · A1/A2"
    elif any(k in hay for k in ("125cc", "125 cm", "l3e", "maxi-scooter")):
        parent, editorial, homologation = "electric_scooters", "escooter_125", "CE L3e · 125 cm³ équiv."
    elif any(k in hay for k in ("50cc", "50 cm", "l1e", "scooter electrique", "e-roller", "cyclomoteur", "mobylette", "moped")) and not any(t in hay for t in ("trottinette", "kick", "tretroller")):
        parent, editorial, homologation = "electric_scooters", "escooter_50", "CE L1e-B · 45 km/h"
    elif any(k in hay for k in ("trottinette", "kick scooter", "tretroller", "en 17128", "ekfv", "edpm")):
        parent, editorial, homologation = "scooters", "kick_scooter", "EN 17128 · 25 km/h"
    elif any(k in hay for k in ("cargo", "biporteur", "triporteur", "longtail")):
        parent, editorial, homologation = "ebikes", "ebike_cargo", "EN 15194 · Cargo"
    elif any(k in hay for k in ("vtt", "vtc", "tout-terrain", "tout-chemin", "allroad", "trekking", "fatbike", "gravel", "mountain")):
        parent, editorial, homologation = "ebikes", "ebike_allroad", "EN 15194 · 25 km/h"
    elif any(k in hay for k in ("velo", "ebike", "e-bike", "vae", "pedelec", "fahrrad", "pliant")):
        parent, editorial, homologation = "ebikes", "ebike_urban", "EN 15194 · 25 km/h"
    elif any(k in hay for k in ("wallbox", "chargeur", "charger", "ladegerat", "borne de recharge")):
        parent, editorial, homologation = "accessories", "fast_charger", "IEC 61851-1 · CE"
    elif any(k in hay for k in ("batterie", "battery", "akku", "bms", "powerpack")):
        parent, editorial, homologation = "accessories", "battery_pack", "UN38.3 · UE 2023/1542"
    elif any(k in hay for k in ("casque", "helmet", "antivol", "u-lock", "alarme", "phare", "eclairage", "clignotant", "gant", "genouillere", "protection")):
        parent, editorial, homologation = "accessories", "safety_gear", "EN 1078 · SRA · CE"
    elif any(k in hay for k in ("piece", "rechange", "detachee", "spare", "ersatzteil", "moteur", "controleur", "controller", "display", "ecran", "lcd", "frein", "plaquette", "disque", "pneu", "chambre a air", "roue", "jante", "chaine", "courroie", "amortisseur", "fourche", "suspension", "garde-boue", "carrosserie", "faisceau")):
        parent, editorial, homologation = "accessories", "spare_parts", "Pièce OEM / compatible · CE"
    elif any(k in hay for k in ("accessoire", "sacoche", "panier", "gps", "support", "retroviseur", "outil", "pompe", "entretien", "draisienne", "tricycle", "trike", "evolutif")):
        parent, editorial, homologation = "accessories", "accessories_parts", "CE · Accessoire certifié"

    # Extract compatibility tags
    for tag in ("48v", "36v", "52v", "60v", "72v", "250w", "500w", "1000w", "l6e", "l7e", "l1e", "l3e", "en 15194", "en 17128", "universel"):
        if tag in hay:
            compat_tags.append(tag.upper())

    # Detect >25 km/h non-homologated speed warning for kick scooters / EUCs / e-bikes
    private_property_only = False
    speed_match = re.search(r"(\d{2,3})\s*km\s*/?\s*h", hay)
    if speed_match:
        speed_val = int(speed_match.group(1))
        if editorial in ("kick_scooter", "e_monocycle") and speed_val > 25:
            private_property_only = True
            homologation = f"Non homologué route ({speed_val} km/h) · Terrain privé uniquement"
        elif parent == "ebikes" and speed_val > 25 and "l1e" not in hay:
            private_property_only = True
            homologation = f"Hors EN 15194 ({speed_val} km/h) · Terrain privé ou L1e-B"

    return {
        "category": parent,
        "editorial_category": editorial,
        "homologation": homologation,
        "compatibility_tags": compat_tags[:8],
        "private_property_only": private_property_only,
    }


def _extract_video_from_soup(
    soup: BeautifulSoup,
    base_url: str,
    ld: Dict[str, Any],
    custom_selector: Optional[str],
) -> Optional[str]:
    if custom_selector:
        for el in soup.select(custom_selector):
            for attr in ("src", "data-src", "href"):
                val = el.get(attr)
                if val:
                    return urljoin(base_url, val.strip())

    # 1. Schema.org JSON-LD video / subjectOf
    for key in ("video", "subjectOf"):
        v_node = ld.get(key)
        candidates = v_node if isinstance(v_node, list) else ([v_node] if v_node else [])
        for item in candidates:
            if isinstance(item, str) and item.strip():
                return urljoin(base_url, item.strip())
            if isinstance(item, dict):
                for v_field in ("contentUrl", "embedUrl", "url"):
                    v_val = item.get(v_field)
                    if isinstance(v_val, str) and v_val.strip():
                        return urljoin(base_url, v_val.strip())

    # 2. OpenGraph og:video
    og_video = soup.select_one('meta[property="og:video:secure_url"], meta[property="og:video"]')
    if og_video and og_video.get("content"):
        return urljoin(base_url, og_video["content"].strip())

    # 3. Direct <video> / <source>
    for source in soup.select("video source[src], video[src]"):
        src = source.get("src") or source.get("data-src")
        if src:
            return urljoin(base_url, src.strip())

    # 4. YouTube / Vimeo iframes
    for iframe in soup.select("iframe[src], iframe[data-src]"):
        src = (iframe.get("src") or iframe.get("data-src") or "").strip()
        if any(host in src.lower() for host in ("youtube.com", "youtu.be", "vimeo.com")):
            return urljoin(base_url, src)

    return None


def _parse_product_html(
    html: str,
    page_url: str,
    profile: str,
    custom: Optional[CustomSelectors],
) -> Dict[str, Any]:
    soup = BeautifulSoup(html, "lxml")
    ld = _extract_json_ld_product(soup)

    # 1. Title: Custom -> Schema.org JSON-LD -> OpenGraph -> Microdata -> Generic H1
    title = ""
    if profile == "custom" and custom and custom.title:
        el = soup.select_one(custom.title)
        if el:
            title = el.get_text(" ", strip=True)
    if not title:
        title = _strip_html_text(str(ld.get("name") or ""))
    if not title:
        og_title = soup.select_one('meta[property="og:title"]')
        if og_title and og_title.get("content"):
            title = og_title["content"].strip()
    if not title:
        micro_name = soup.select_one('[itemprop="name"]')
        if micro_name:
            title = (micro_name.get("content") or micro_name.get_text(" ", strip=True) or "").strip()
    if not title:
        for sel in ("h1.product_title", "h1.product__title", "h1.product-single__title", "h1"):
            el = soup.select_one(sel)
            if el and el.get_text(strip=True):
                title = el.get_text(" ", strip=True)
                break
    if not title and soup.title:
        title = soup.title.get_text(" ", strip=True)

    # 2. Price: Custom -> Schema.org JSON-LD -> OpenGraph -> Microdata -> Generic HTML
    price_eur = 0.0
    if profile == "custom" and custom and custom.price:
        el = soup.select_one(custom.price)
        if el:
            price_eur = _parse_price(el.get_text(" ", strip=True))
    if price_eur <= 0:
        price_eur = _extract_price_from_json_ld(ld)
    if price_eur <= 0:
        for meta_sel in (
            'meta[property="product:price:amount"]',
            'meta[property="og:price:amount"]',
            'meta[name="twitter:data1"]',
        ):
            m_el = soup.select_one(meta_sel)
            if m_el and m_el.get("content"):
                parsed_m = _parse_price(str(m_el["content"]))
                if parsed_m > 0:
                    price_eur = parsed_m
                    break
    if price_eur <= 0:
        for sel in (
            '[itemprop="price"]',
            ".price ins .amount",
            ".price .amount",
            ".current-price [itemprop='price']",
            ".current-price",
            ".product__price",
            ".price-item--sale",
            ".price-item--regular",
            "[data-product-price]",
            "[data-price-amount]",
            '[class*="price"]',
            '[class*="prix"]',
        ):
            for el in soup.select(sel)[:6]:
                raw_p = el.get("content") or el.get("data-price-amount") or el.get_text(" ", strip=True)
                parsed = _parse_price(str(raw_p or ""))
                if parsed > 0:
                    price_eur = parsed
                    break
            if price_eur > 0:
                break

    # 3. Description: Custom -> Schema.org JSON-LD -> OpenGraph -> Microdata -> Generic HTML
    description = ""
    if profile == "custom" and custom and custom.description:
        el = soup.select_one(custom.description)
        if el:
            description = el.get_text(" ", strip=True)
    if not description:
        description = _strip_html_text(str(ld.get("description") or ""))
    if not description:
        for meta_sel in ('meta[property="og:description"]', 'meta[name="description"]'):
            m_desc = soup.select_one(meta_sel)
            if m_desc and m_desc.get("content") and len(m_desc["content"].strip()) > 10:
                description = m_desc["content"].strip()
                break
    if not description:
        for sel in (
            '[itemprop="description"]',
            ".product__description",
            ".product-description",
            ".woocommerce-product-details__short-description",
            "#tab-description",
            "#description",
            ".product-single__description",
            '[class*="product-description"]',
            '[class*="description"]',
        ):
            el = soup.select_one(sel)
            if el:
                txt = el.get("content") if el.name == "meta" else el.get_text(" ", strip=True)
                if txt and len(txt.strip()) > 10:
                    description = txt.strip()
                    break

    # 4. SKU
    sku = str(ld.get("sku") or ld.get("mpn") or "").strip()
    if not sku:
        sku_el = soup.select_one('[itemprop="sku"], .sku, [data-product-sku]')
        if sku_el:
            sku = (sku_el.get("content") or sku_el.get_text(" ", strip=True) or "").strip()

    # 5. HD Images: Custom -> Schema.org JSON-LD -> OpenGraph -> Microdata -> Generic Galleries
    def _is_obviously_small_img(tag: Any) -> bool:
        for attr in ("width", "height"):
            raw_dim = tag.get(attr)
            if raw_dim is not None:
                m_dim = re.match(r"^\s*(\d+)", str(raw_dim))
                if m_dim and int(m_dim.group(1)) < 300:
                    return True
        return False

    def _extract_best_node_image(node: Any) -> Optional[str]:
        if node.name == "img" and _is_obviously_small_img(node):
            return None
        for srcset_attr in ("data-srcset", "srcset"):
            raw_srcset = node.get(srcset_attr)
            if isinstance(raw_srcset, str) and raw_srcset.strip():
                best = pick_best_srcset_url(raw_srcset)
                if best:
                    return urljoin(page_url, best)
        candidate = (
            node.get("content")
            or node.get("data-large_image")
            or node.get("data-zoom-image")
            or node.get("data-src")
            or node.get("data-lazy-src")
            or node.get("href")
            or node.get("src")
        )
        if candidate and isinstance(candidate, str) and not candidate.strip().startswith("data:image/"):
            return urljoin(page_url, candidate.strip())
        return None

    raw_images: List[str] = []
    if profile == "custom" and custom and custom.images:
        for img in soup.select(custom.images):
            best_img = _extract_best_node_image(img)
            if best_img:
                raw_images.append(best_img)

    # Schema.org JSON-LD images
    ld_imgs = ld.get("image")
    if isinstance(ld_imgs, str):
        raw_images.append(urljoin(page_url, ld_imgs))
    elif isinstance(ld_imgs, dict):
        u = ld_imgs.get("url") or ld_imgs.get("contentUrl")
        if u:
            raw_images.append(urljoin(page_url, str(u)))
    elif isinstance(ld_imgs, list):
        for item in ld_imgs:
            if isinstance(item, str):
                raw_images.append(urljoin(page_url, item))
            elif isinstance(item, dict):
                u = item.get("url") or item.get("contentUrl")
                if u:
                    raw_images.append(urljoin(page_url, str(u)))

    # OpenGraph images
    for og_sel in ('meta[property="og:image:secure_url"]', 'meta[property="og:image"]'):
        for og_img in soup.select(og_sel):
            if og_img.get("content"):
                raw_images.append(urljoin(page_url, og_img["content"].strip()))

    # Microdata & generic HTML product galleries
    gallery_selectors = (
        '[itemprop="image"]',
        ".woocommerce-product-gallery__image a",
        ".woocommerce-product-gallery__image img",
        ".product__media img",
        ".product-gallery img",
        ".product-single__photo img",
        '[class*="product"] [class*="gallery"] img',
        '[class*="product"] [class*="image"] img',
        '[class*="gallery"] img',
        "main img",
    )
    for sel in gallery_selectors:
        for node in soup.select(sel):
            best_img = _extract_best_node_image(node)
            if best_img:
                raw_images.append(best_img)

    # Deduplicate + clean CDN resize params/suffixes to HD
    clean_images: List[str] = []
    seen_imgs = set()
    for im in raw_images:
        hd = upgrade_image_url_to_hd(im)
        if hd and not any(skip in hd.lower() for skip in ("logo", "favicon", "sprite", "placeholder", ".svg")):
            if hd not in seen_imgs:
                seen_imgs.add(hd)
                clean_images.append(hd)

    # 6. Video (JSON-LD / OpenGraph / <video> / iframes)
    video_url = _extract_video_from_soup(
        soup, page_url, ld, custom.video if (profile == "custom" and custom) else None
    )

    # 7. Basic technical specs table
    specs: Dict[str, str] = {}
    brand_node = ld.get("brand")
    if isinstance(brand_node, dict) and brand_node.get("name"):
        specs["Marque"] = str(brand_node["name"]).strip()
    elif isinstance(brand_node, str) and brand_node.strip():
        specs["Marque"] = brand_node.strip()

    for row in soup.select("table tr, .woocommerce-product-attributes tr, dl.data-sheet dt, .product-features dt")[:15]:
        if row.name == "dt":
            dd = row.find_next_sibling("dd")
            if dd:
                k = row.get_text(" ", strip=True)
                v = dd.get_text(" ", strip=True)
                if k and v and len(k) <= 60:
                    specs[k] = v
            continue
        cells = row.select("th, td")
        if len(cells) >= 2:
            k = cells[0].get_text(" ", strip=True)
            v = cells[1].get_text(" ", strip=True)
            if k and v and len(k) <= 60:
                specs[k] = v

    brand = ""
    if isinstance(brand_node, dict) and brand_node.get("name"):
        brand = str(brand_node["name"]).strip()
    elif isinstance(brand_node, str) and brand_node.strip():
        brand = brand_node.strip()

    ean = str(ld.get("gtin13") or ld.get("gtin") or ld.get("ean") or "").strip()
    if not ean:
        for k, v in specs.items():
            if any(token in k.lower() for token in ("ean", "gtin")):
                ean = v.strip()
                break

    classified = _classify_for_storefront(
        title or "",
        description or "",
        page_url,
        specs,
    )

    return {
        "title": title or "Produit sans titre",
        "price_eur": price_eur,
        "sku": sku,
        "description": description[:1600],
        "images": clean_images[:12],
        "video_url": video_url,
        "specs": specs,
        "category": classified["category"],
        "editorial_category": classified["editorial_category"],
        "brand": brand,
        "ean": ean,
        "homologation": classified["homologation"],
        "compatibility_tags": classified["compatibility_tags"],
        "private_property_only": classified["private_property_only"],
    }


class ScraperEngine:
    def __init__(self, data_dir: Path) -> None:
        self.data_dir = data_dir.resolve()
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.jobs: Dict[str, JobState] = {}

    def _status_file(self, job_id: str) -> Path:
        job_dir = (self.data_dir / job_id).resolve()
        if not job_dir.is_relative_to(self.data_dir):
            raise ValueError("Chemin de job invalide.")
        return (job_dir / "status.json").resolve()

    def save_job_status(self, job: JobState) -> None:
        """Atomically persist job status and extracted products to exports/{job_id}/status.json."""
        try:
            status_path = self._status_file(job.job_id)
            status_path.parent.mkdir(parents=True, exist_ok=True)
            tmp_path = status_path.with_suffix(".json.tmp")
            tmp_path.write_text(
                json.dumps(job.to_status_dict(), ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            os.replace(tmp_path, status_path)
        except Exception:
            pass

    def load_job_status_from_disk(self, job_id: str) -> Optional[Dict[str, Any]]:
        """Reload persisted job state from exports/{job_id}/status.json after a server restart."""
        try:
            status_path = self._status_file(job_id)
            if not status_path.is_file():
                return None
            raw = json.loads(status_path.read_text(encoding="utf-8"))
            if not isinstance(raw, dict):
                return None
            # If the server restarted while the job was still running, surface already-extracted products cleanly
            if raw.get("status") in ("queued", "running"):
                products_list = raw.get("products") or []
                if len(products_list) > 0:
                    raw["status"] = "completed"
                    raw["progress"] = 100
                    raw["stage"] = (
                        f"Serveur redémarré — {len(products_list)} produit(s) déjà extrait(s) récupéré(s)"
                    )
                else:
                    raw["status"] = "failed"
                    raw["stage"] = "Extraction interrompue (redémarrage serveur)"
                    raw["error"] = (
                        raw.get("error")
                        or "Le serveur a redémarré avant la fin de l'extraction (limite RAM 512 Mo). Relancez avec une limite de produits réduite."
                    )
            return raw
        except Exception:
            return None

    def get_zip_path_for_job(self, job_id: str) -> Optional[Path]:
        mem_job = self.jobs.get(job_id)
        if mem_job and mem_job.zip_path and mem_job.zip_path.is_file():
            return mem_job.zip_path.resolve()
        candidate = (self.data_dir / job_id / f"catalogue_{job_id[:8]}.zip").resolve()
        if candidate.is_relative_to(self.data_dir) and candidate.is_file():
            return candidate
        return None

    def get_job(self, job_id: str) -> Optional[JobState]:
        return self.jobs.get(job_id)

    def create_job(self, req: ScrapeJobRequest) -> JobState:
        validate_public_http_url(req.url)
        job_id = str(uuid.uuid4())
        state = JobState(
            job_id=job_id,
            target_url=req.url.strip(),
            profile=req.profile,
        )
        state.add_log(f"Job créé ({req.profile}) pour {state.target_url}")
        self.jobs[job_id] = state
        self.save_job_status(state)
        return state

    async def run_job(self, job_id: str, req: ScrapeJobRequest) -> None:
        job = self.jobs[job_id]
        job.status = "running"
        job.progress = 5
        job.stage = "Découverte des fiches produits..."
        self.save_job_status(job)

        job_dir = (self.data_dir / job_id).resolve()
        media_dir = (job_dir / "media").resolve()
        job_dir.mkdir(parents=True, exist_ok=True)
        media_dir.mkdir(parents=True, exist_ok=True)

        try:
            product_urls = await discover_product_urls(
                req.url,
                req.profile,
                max_products=req.max_products,
                custom_link_selector=req.custom_selectors.product_link if req.custom_selectors else None,
                log=job.add_log,
            )
            gc.collect()

            if not product_urls:
                raise RuntimeError(
                    "Aucune fiche produit détectée. Essayez d'indiquer directement l'URL d'une fiche produit, d'une collection ou utilisez le mode CSS personnalisé."
                )

            job.add_log(f"{len(product_urls)} fiche(s) produit(s) trouvée(s). Lancement de Playwright (mode économie RAM)...")
            job.progress = 15
            job.stage = f"Extraction de {len(product_urls)} fiches via Playwright..."
            self.save_job_status(job)

            async with async_playwright() as p:
                browser = await p.chromium.launch(
                    headless=True,
                    args=[
                        "--disable-dev-shm-usage",
                        "--no-sandbox",
                        "--disable-gpu",
                        "--disable-extensions",
                        "--disable-background-networking",
                        "--mute-audio",
                        "--renderer-process-limit=1",
                    ],
                )

                async def _open_fresh_context():
                    ctx = await browser.new_context(
                        user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
                        viewport={"width": 1280, "height": 800},
                    )
                    pg = await ctx.new_page()
                    return ctx, pg

                context, page = await _open_fresh_context()
                try:
                    total = len(product_urls)
                    # Concurrency = 1 (sequential) + periodic context restart + gc.collect() for 512MB RAM cap
                    for index, prod_url in enumerate(product_urls, start=1):
                        html = ""
                        parsed: Optional[Dict[str, Any]] = None
                        try:
                            validate_public_http_url(prod_url)
                            job.stage = f"Analyse produit {index}/{total}..."
                            await page.goto(prod_url, wait_until="domcontentloaded", timeout=30000)
                            # Trigger lazy-loaded images & video iframes
                            await page.evaluate(
                                """async () => {
                                    window.scrollTo(0, document.body.scrollHeight * 0.45);
                                    await new Promise(r => setTimeout(r, 350));
                                    window.scrollTo(0, document.body.scrollHeight * 0.85);
                                    await new Promise(r => setTimeout(r, 350));
                                }"""
                            )
                            html = await page.content()
                            parsed = _parse_product_html(html, prod_url, req.profile, req.custom_selectors)

                            resolved_images, resolved_video = await download_product_media(
                                parsed["images"],
                                parsed["video_url"],
                                dest_dir=media_dir,
                                public_prefix=f"/media/{job_id}",
                                download_media=req.download_media,
                                log=job.add_log,
                            )

                            sku = parsed["sku"] or f"IMP-{job_id[:6].upper()}-{index:03d}"
                            item = ScrapedProduct(
                                id=f"imp-{job_id[:8]}-{index}",
                                source_url=prod_url,
                                title=parsed["title"],
                                price_eur=parsed["price_eur"],
                                sku=sku,
                                description=parsed["description"],
                                images=resolved_images,
                                video_url=resolved_video,
                                specs=parsed["specs"],
                                category=parsed.get("category", "ebikes"),
                                editorial_category=parsed.get("editorial_category", "ebike_urban"),
                                brand=parsed.get("brand", ""),
                                ean=parsed.get("ean", ""),
                                homologation=parsed.get("homologation", ""),
                                compatibility_tags=parsed.get("compatibility_tags", []),
                                private_property_only=bool(parsed.get("private_property_only", False)),
                                is_flagship_candidate=bool(index <= 5 and len(resolved_images) > 0),
                                reserve_stock=bool(index > 28),
                            )
                            job.products.append(item)
                            job.add_log(
                                f"[{index}/{total}] [{item.editorial_category}] {item.title[:40]} · {item.price_eur:.2f} € · {len(item.images)} photo(s)"
                                + (" · Vidéo OK" if item.video_url else "")
                                + (" · Terrain privé" if item.private_property_only else "")
                            )
                        except Exception as item_err:
                            job.add_log(f"[{index}/{total}] Ignoré ({prod_url}) : {item_err}")
                        finally:
                            del html
                            del parsed
                            job.progress = min(92, 15 + int((index / total) * 77))
                            self.save_job_status(job)
                            gc.collect()

                        # Close and relaunch Playwright page context every 3 products to reclaim Chromium RAM
                        if index % 3 == 0 and index < total:
                            job.add_log(f"Libération mémoire Playwright ({index}/{total})...")
                            try:
                                await page.close()
                            except Exception:
                                pass
                            try:
                                await context.close()
                            except Exception:
                                pass
                            gc.collect()
                            context, page = await _open_fresh_context()
                finally:
                    try:
                        await page.close()
                    except Exception:
                        pass
                    try:
                        await context.close()
                    except Exception:
                        pass
                    try:
                        await browser.close()
                    except Exception:
                        pass
                    gc.collect()

            # Build export archive (JSON + CSV + any remaining local media)
            job.stage = "Génération de l'archive ZIP & JSON..."
            json_path = job_dir / "products.json"
            csv_path = job_dir / "products.csv"
            zip_path = job_dir / f"catalogue_{job_id[:8]}.zip"

            json_path.write_text(
                json.dumps([p.model_dump() for p in job.products], ensure_ascii=False, indent=2),
                encoding="utf-8",
            )

            with csv_path.open("w", newline="", encoding="utf-8") as fh:
                writer = csv.writer(fh)
                writer.writerow([
                    "sku",
                    "title",
                    "price_eur",
                    "category",
                    "editorial_category",
                    "brand",
                    "ean",
                    "homologation",
                    "reserve_stock",
                    "source_url",
                    "images",
                    "video_url",
                    "description",
                ])
                for p in job.products:
                    writer.writerow([
                        p.sku,
                        p.title,
                        p.price_eur,
                        p.category,
                        p.editorial_category,
                        p.brand,
                        p.ean,
                        p.homologation,
                        "1" if p.reserve_stock else "0",
                        p.source_url,
                        " | ".join(p.images),
                        p.video_url or "",
                        p.description,
                    ])

            with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
                zf.write(json_path, arcname="products.json")
                zf.write(csv_path, arcname="products.csv")
                for file in media_dir.rglob("*"):
                    if file.is_file():
                        zf.write(file, arcname=f"media/{file.name}")

            job.zip_path = zip_path
            job.progress = 100
            job.status = "completed"
            job.stage = f"Extraction terminée ({len(job.products)} produits)"
            job.add_log(f"Terminé : {len(job.products)} produit(s) extrait(s) et archive prête.")
            self.save_job_status(job)

        except Exception as err:
            job.status = "failed"
            job.error = str(err)
            job.stage = "Erreur lors de l'extraction"
            job.add_log(f"ÉCHEC : {err}")
            self.save_job_status(job)
