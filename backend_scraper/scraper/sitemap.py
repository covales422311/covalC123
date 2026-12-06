from __future__ import annotations

import ipaddress
import socket
from typing import Callable, Iterable, List, Optional, Set
from urllib.parse import urljoin, urlparse

import httpx
from bs4 import BeautifulSoup


BLOCKED_HOSTNAMES = {
    "localhost",
    "localhost.localdomain",
    "ip6-localhost",
    "ip6-loopback",
    "metadata.google.internal",
}


def validate_public_http_url(raw_url: str) -> str:
    """Validate that URL uses http(s) and does not point to private/loopback/link-local addresses."""
    cleaned = (raw_url or "").strip()
    if not cleaned:
        raise ValueError("URL vide.")
    parsed = urlparse(cleaned)
    if parsed.scheme.lower() not in {"http", "https"}:
        raise ValueError("Seuls les protocoles http:// et https:// sont autorisés.")
    hostname = (parsed.hostname or "").strip().lower()
    if not hostname:
        raise ValueError("Nom d'hôte invalide dans l'URL.")
    if hostname in BLOCKED_HOSTNAMES or hostname.endswith(".local") or hostname.endswith(".internal"):
        raise ValueError("Les adresses locales ou internes ne sont pas autorisées.")

    def _check_ip(ip_obj: ipaddress.IPv4Address | ipaddress.IPv6Address) -> None:
        if (
            ip_obj.is_private
            or ip_obj.is_loopback
            or ip_obj.is_link_local
            or ip_obj.is_multicast
            or ip_obj.is_reserved
            or ip_obj.is_unspecified
        ):
            raise ValueError("Accès refusé vers une adresse réseau privée ou réservée.")

    try:
        direct_ip = ipaddress.ip_address(hostname)
        _check_ip(direct_ip)
    except ValueError as err:
        # Either not an IP literal (domain name) or explicitly blocked IP error
        if "Accès refusé" in str(err):
            raise
        try:
            addr_info = socket.getaddrinfo(hostname, None, proto=socket.IPPROTO_TCP)
            for info in addr_info:
                ip_str = info[4][0].split("%")[0]
                _check_ip(ipaddress.ip_address(ip_str))
        except socket.gaierror as dns_err:
            raise ValueError(f"Impossible de résoudre le domaine '{hostname}'.") from dns_err

    return cleaned


def _same_domain(url: str, base_netloc: str) -> bool:
    try:
        netloc = urlparse(url).netloc.lower()
        base = base_netloc.lower().lstrip("www.")
        target = netloc.lstrip("www.")
        return target == base or target.endswith(f".{base}")
    except Exception:
        return False


def _looks_like_product_url(url: str, profile: str) -> bool:
    path = urlparse(url).path.lower()
    if any(ext in path for ext in (".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg", ".pdf", ".css", ".js")):
        return False
    if profile == "shopify":
        return "/products/" in path
    if profile == "woocommerce":
        return any(seg in path for seg in ("/product/", "/produit/", "/produkt/", "/shop/")) and path.count("/") >= 2
    # Generic / custom heuristics
    return any(
        seg in path
        for seg in ("/product", "/products/", "/produit", "/produits/", "/produkt", "/item/", "/p/", "/shop/")
    )


async def _fetch_text(client: httpx.AsyncClient, url: str) -> Optional[str]:
    try:
        validate_public_http_url(url)
        resp = await client.get(url, follow_redirects=True, timeout=15.0)
        if resp.status_code == 200:
            return resp.text
    except Exception:
        return None
    return None


async def _parse_sitemap_urls(
    client: httpx.AsyncClient,
    sitemap_url: str,
    base_netloc: str,
    profile: str,
    visited: Set[str],
    depth: int = 0,
) -> List[str]:
    if depth > 2 or sitemap_url in visited:
        return []
    visited.add(sitemap_url)

    xml_text = await _fetch_text(client, sitemap_url)
    if not xml_text or "<" not in xml_text:
        return []

    soup = BeautifulSoup(xml_text, "xml")
    found: List[str] = []

    # Nested sitemap index
    sub_sitemaps = [loc.get_text(strip=True) for loc in soup.select("sitemap > loc")]
    prioritized = [
        sm
        for sm in sub_sitemaps
        if any(k in sm.lower() for k in ("product", "produit", "produkt", "shop"))
    ] or sub_sitemaps[:5]

    for sub in prioritized[:8]:
        if _same_domain(sub, base_netloc):
            found.extend(
                await _parse_sitemap_urls(client, sub, base_netloc, profile, visited, depth + 1)
            )

    # Direct <url><loc>
    for loc in soup.select("url > loc"):
        candidate = loc.get_text(strip=True)
        if candidate and _same_domain(candidate, base_netloc):
            if _looks_like_product_url(candidate, profile):
                found.append(candidate)

    return found


async def discover_product_urls(
    store_url: str,
    profile: str,
    max_products: int = 30,
    custom_link_selector: Optional[str] = None,
    log: Optional[Callable[[str], None]] = None,
) -> List[str]:
    """Discover candidate product URLs using Shopify JSON, sitemaps, WooCommerce Store API, or HTML links."""
    validated_base = validate_public_http_url(store_url)
    parsed_base = urlparse(validated_base)
    origin = f"{parsed_base.scheme}://{parsed_base.netloc}"
    base_netloc = parsed_base.netloc

    urls: List[str] = []
    seen: Set[str] = set()

    def _add(candidates: Iterable[str]) -> None:
        for item in candidates:
            clean = item.split("#")[0].strip()
            if not clean:
                continue
            if clean not in seen and _same_domain(clean, base_netloc):
                seen.add(clean)
                urls.append(clean)

    headers = {
        "User-Agent": "Mozilla/5.0 (compatible; LibertyCatalogImporter/1.0; +https://libertysport-veloce.com)",
        "Accept": "text/html,application/xhtml+xml,application/xml,application/json;q=0.9,*/*;q=0.8",
    }

    async with httpx.AsyncClient(headers=headers, timeout=15.0) as client:
        # 1. If user passed a direct product page, include it immediately
        if _looks_like_product_url(validated_base, profile):
            _add([validated_base])

        # 2. Shopify fast JSON endpoint discovery
        if profile == "shopify" and len(urls) < max_products:
            if log:
                log("Interrogation de l'index Shopify (/products.json)...")
            try:
                json_url = f"{origin}/products.json?limit={min(250, max_products * 2)}"
                validate_public_http_url(json_url)
                resp = await client.get(json_url, follow_redirects=True)
                if resp.status_code == 200:
                    payload = resp.json()
                    for p in payload.get("products", []):
                        handle = p.get("handle")
                        if handle:
                            _add([f"{origin}/products/{handle}"])
            except Exception:
                pass

        # 3. WooCommerce Store API fast discovery
        if profile == "woocommerce" and len(urls) < max_products:
            if log:
                log("Interrogation de l'API WooCommerce (/wp-json/wc/store/v1/products)...")
            try:
                wc_url = f"{origin}/wp-json/wc/store/v1/products?per_page={min(100, max_products)}"
                validate_public_http_url(wc_url)
                resp = await client.get(wc_url, follow_redirects=True)
                if resp.status_code == 200 and isinstance(resp.json(), list):
                    for item in resp.json():
                        permalink = item.get("permalink")
                        if permalink:
                            _add([permalink])
            except Exception:
                pass

        # 4. Sitemaps discovery
        if len(urls) < max_products:
            if log:
                log("Analyse des sitemaps XML du site cible...")
            sitemap_candidates = [
                f"{origin}/sitemap_products_1.xml",
                f"{origin}/product-sitemap.xml",
                f"{origin}/sitemap.xml",
            ]
            visited_sm: Set[str] = set()
            for sm_url in sitemap_candidates:
                discovered = await _parse_sitemap_urls(
                    client, sm_url, base_netloc, profile, visited_sm
                )
                _add(discovered)
                if len(urls) >= max_products:
                    break

        # 5. HTML page crawl fallback (or custom link selector)
        if len(urls) < max_products:
            if log:
                log("Exploration des liens produits sur la page fournie...")
            html = await _fetch_text(client, validated_base)
            if html:
                soup = BeautifulSoup(html, "lxml")
                selector = (custom_link_selector or "").strip()
                if selector:
                    anchors = soup.select(selector)
                else:
                    anchors = soup.select("a[href]")
                candidate_links: List[str] = []
                for a in anchors:
                    href = a.get("href")
                    if not href:
                        continue
                    abs_url = urljoin(validated_base, href)
                    if selector or _looks_like_product_url(abs_url, profile):
                        candidate_links.append(abs_url)
                _add(candidate_links)

    return urls[:max_products]
