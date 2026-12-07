from __future__ import annotations

import gc
import ipaddress
import re
import socket
from typing import Any, Callable, Iterable, List, Optional, Set, Tuple
from urllib.parse import urljoin, urlparse

import httpx
from bs4 import BeautifulSoup
from playwright.async_api import async_playwright


BLOCKED_HOSTNAMES = {
    "localhost",
    "localhost.localdomain",
    "ip6-localhost",
    "ip6-loopback",
    "metadata.google.internal",
}

NON_PRODUCT_EXTENSIONS = (
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
    ".gif",
    ".svg",
    ".pdf",
    ".css",
    ".js",
    ".xml",
    ".zip",
    ".mp4",
    ".mp3",
    ".webm",
)

NON_PRODUCT_PATH_SEGMENTS = (
    "/cart",
    "/panier",
    "/checkout",
    "/commande",
    "/login",
    "/connexion",
    "/signin",
    "/register",
    "/inscription",
    "/account",
    "/mon-compte",
    "/my-account",
    "/wishlist",
    "/favoris",
    "/contact",
    "/blog",
    "/actualite",
    "/news",
    "/faq",
    "/cgv",
    "/cgu",
    "/mentions",
    "/legal",
    "/privacy",
    "/politique",
    "/about",
    "/qui-sommes-nous",
    "/search",
    "/recherche",
    "/wp-content/",
    "/wp-admin/",
)

PRICE_TEXT_RE = re.compile(r"\d[\d\s\.,]*\s*(?:€|\$|£|CHF|EUR|USD)", re.IGNORECASE)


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
        return bool(target) and (target == base or target.endswith(f".{base}"))
    except Exception:
        return False


def _is_non_product_url(url: str) -> bool:
    parsed = urlparse(url)
    if parsed.scheme.lower() not in {"http", "https"}:
        return True
    path = parsed.path.lower()
    if not path or path == "/":
        return True
    if any(path.endswith(ext) for ext in NON_PRODUCT_EXTENSIONS):
        return True
    if any(seg in path for seg in NON_PRODUCT_PATH_SEGMENTS):
        return True
    if "add-to-cart=" in (parsed.query or "").lower():
        return True
    return False


def _looks_like_product_url(url: str, profile: str) -> bool:
    if _is_non_product_url(url):
        return False
    parsed = urlparse(url)
    path = parsed.path.lower()
    query = (parsed.query or "").lower()

    if profile == "shopify":
        return "/products/" in path
    if profile == "woocommerce":
        return any(seg in path for seg in ("/product/", "/produit/", "/produkt/", "/shop/")) and path.count("/") >= 2

    # Universal / auto heuristics (Shopify, WooCommerce, PrestaShop, Magento, custom)
    if any(
        seg in path
        for seg in (
            "/product/",
            "/products/",
            "/produit/",
            "/produits/",
            "/produkt/",
            "/item/",
            "/items/",
            "/article/",
            "/fiche/",
            "/p/",
        )
    ):
        return True
    if "id_product=" in query:
        return True
    # PrestaShop pattern: /123-nom-du-produit.html or /categorie/123-nom-du-produit.html
    if re.search(r"/\d+-[a-z0-9-]+\.html$", path):
        return True
    # Common trailing -p-123 or .html on deep paths
    if re.search(r"-p-\d+(?:\.html)?$", path):
        return True
    return False


def _has_top_level_json_ld_product(soup: BeautifulSoup) -> bool:
    import json

    for script in soup.select('script[type="application/ld+json"]'):
        raw = script.string or script.get_text()
        if not raw:
            continue
        try:
            data = json.loads(raw)
        except Exception:
            continue

        top_nodes: List[Any] = data if isinstance(data, list) else [data]
        expanded: List[Any] = []
        for node in top_nodes:
            if isinstance(node, dict):
                if isinstance(node.get("@graph"), list):
                    expanded.extend(node["@graph"])
                expanded.append(node)

        for node in expanded:
            if not isinstance(node, dict):
                continue
            raw_type = node.get("@type", "")
            type_text = (
                " ".join(str(t) for t in raw_type)
                if isinstance(raw_type, list)
                else str(raw_type)
            ).lower()
            if "product" in type_text and "collection" not in type_text and "itemlist" not in type_text:
                return True
    return False


def is_single_product_page(html: str, page_url: str) -> bool:
    """Detect whether an HTML document represents a single product detail page."""
    if not html or len(html) < 200:
        return False

    soup = BeautifulSoup(html, "lxml")

    # 1. Schema.org JSON-LD @type: Product
    if _has_top_level_json_ld_product(soup):
        return True

    # 2. OpenGraph / Product meta tags
    og_type = soup.select_one('meta[property="og:type"]')
    if og_type and "product" in (og_type.get("content") or "").lower():
        return True

    for meta_prop in ("product:price:amount", "og:price:amount"):
        meta_el = soup.select_one(f'meta[property="{meta_prop}"]')
        if meta_el and (meta_el.get("content") or "").strip():
            return True

    # 3. Microdata / Add-to-Cart button + single price
    has_add_to_cart = False
    if soup.select_one(
        'form[action*="/cart/add"], form.cart, button[name="add"], .single_add_to_cart_button, [data-add-to-cart], [id*="add-to-cart"]'
    ):
        has_add_to_cart = True
    else:
        for btn in soup.select("button, input[type='submit'], a[role='button']"):
            txt = (btn.get_text(" ", strip=True) or btn.get("value") or "").lower()
            if any(
                kw in txt
                for kw in (
                    "ajouter au panier",
                    "add to cart",
                    "in den warenkorb",
                    "acheter maintenant",
                    "buy now",
                )
            ):
                has_add_to_cart = True
                break

    if not has_add_to_cart:
        return False

    # Avoid false positives on category pages that put an "Add to cart" button on every grid card
    add_cart_buttons = soup.select(
        'button[name="add"], .add_to_cart_button, [data-add-to-cart], button[class*="add-to-cart"]'
    )
    if len(add_cart_buttons) > 4:
        return False

    has_price = bool(
        soup.select_one('[itemprop="price"], .product__price, .price, [class*="price"], [class*="prix"]')
    )
    has_h1 = bool(soup.select_one("h1"))
    if has_price and has_h1:
        return True

    return _looks_like_product_url(page_url, "auto")


def _anchor_inside_product_card(anchor: Any) -> bool:
    """Heuristic for unknown CMS/custom sites: check if anchor lives in a product card containing image + price."""
    parent = anchor.parent
    for _ in range(4):
        if parent is None or getattr(parent, "name", None) in {"body", "main", "section", "html", "[document]"}:
            break
        links_in_box = parent.find_all("a", href=True)
        if len(links_in_box) <= 6:
            has_img = bool(parent.find("img"))
            if has_img:
                if parent.select_one('[class*="price"], [class*="prix"], [itemprop="price"]'):
                    return True
                text = parent.get_text(" ", strip=True)
                if PRICE_TEXT_RE.search(text):
                    return True
        if len(links_in_box) > 12:
            break
        parent = parent.parent
    return False


def _extract_next_page_url(soup: BeautifulSoup, current_url: str, base_netloc: str) -> Optional[str]:
    selectors = (
        'link[rel="next"]',
        'a[rel="next"]',
        "a.next",
        "a.next-page",
        ".pagination a.next",
        ".pagination-next a",
        'nav[aria-label*="pagination" i] a[rel="next"]',
    )
    for sel in selectors:
        el = soup.select_one(sel)
        if el and el.get("href"):
            candidate = urljoin(current_url, el["href"].strip()).split("#")[0]
            if candidate != current_url and _same_domain(candidate, base_netloc):
                return candidate

    for a in soup.select(".pagination a[href], nav[class*='pagin'] a[href], a[class*='pagin'][href]"):
        text = (a.get_text(" ", strip=True) or "").lower()
        aria = (a.get("aria-label") or "").lower()
        if any(tok in text for tok in ("suivant", "next", "›", "»", "→")) or any(
            tok in aria for tok in ("suivant", "next")
        ):
            candidate = urljoin(current_url, a["href"].strip()).split("#")[0]
            if candidate != current_url and _same_domain(candidate, base_netloc):
                return candidate
    return None


def _extract_collection_links_from_html(
    html: str,
    page_url: str,
    base_netloc: str,
    profile: str,
    custom_link_selector: Optional[str] = None,
) -> Tuple[List[str], Optional[str]]:
    soup = BeautifulSoup(html, "lxml")
    next_page = _extract_next_page_url(soup, page_url, base_netloc)

    selector = (custom_link_selector or "").strip()
    anchors = soup.select(selector) if selector else soup.select("a[href]")

    found: List[str] = []
    seen: Set[str] = set()
    clean_current = page_url.split("#")[0].rstrip("/")

    for a in anchors:
        if not selector and a.find_parent(["header", "nav", "footer"]):
            continue
        href = (a.get("href") or "").strip()
        if not href or href.startswith(("#", "mailto:", "tel:", "javascript:")):
            continue

        abs_url = urljoin(page_url, href).split("#")[0].strip()
        if not abs_url or abs_url.rstrip("/") == clean_current:
            continue
        if not _same_domain(abs_url, base_netloc):
            continue
        if _is_non_product_url(abs_url):
            continue

        is_candidate = False
        if selector:
            is_candidate = True
        elif _looks_like_product_url(abs_url, profile):
            is_candidate = True
        elif _anchor_inside_product_card(a):
            is_candidate = True

        if is_candidate and abs_url not in seen:
            seen.add(abs_url)
            found.append(abs_url)

    return found, next_page


async def _discover_via_playwright(
    start_url: str,
    base_netloc: str,
    profile: str,
    max_products: int,
    custom_link_selector: Optional[str],
    log: Optional[Callable[[str], None]],
) -> List[str]:
    """Use Playwright to inspect JS-rendered pages (single product detection or collection + pagination)."""
    collected: List[str] = []
    seen_urls: Set[str] = set()
    visited_pages: Set[str] = set()

    current_url: Optional[str] = start_url
    max_pages = 5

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
        context = await browser.new_context(
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
            viewport={"width": 1280, "height": 800},
        )
        page = await context.new_page()

        try:
            for page_idx in range(1, max_pages + 1):
                if not current_url or current_url in visited_pages or len(collected) >= max_products:
                    break
                visited_pages.add(current_url)

                try:
                    validate_public_http_url(current_url)
                    await page.goto(current_url, wait_until="domcontentloaded", timeout=30000)
                    await page.evaluate(
                        """async () => {
                            window.scrollTo(0, document.body.scrollHeight * 0.5);
                            await new Promise(r => setTimeout(r, 450));
                            window.scrollTo(0, document.body.scrollHeight * 0.9);
                            await new Promise(r => setTimeout(r, 450));
                        }"""
                    )
                    html = await page.content()
                except Exception as nav_err:
                    if log:
                        log(f"Exploration Playwright interrompue ({current_url}) : {nav_err}")
                    break

                # On the initial URL, check if JS rendering revealed a single product detail page
                if page_idx == 1 and profile == "auto" and is_single_product_page(html, current_url):
                    if log:
                        log("Fiche produit unique détectée après rendu Playwright.")
                    return [current_url]

                links, next_url = _extract_collection_links_from_html(
                    html,
                    current_url,
                    base_netloc,
                    profile,
                    custom_link_selector=custom_link_selector,
                )
                del html

                added_here = 0
                for link in links:
                    if link not in seen_urls:
                        seen_urls.add(link)
                        collected.append(link)
                        added_here += 1
                        if len(collected) >= max_products:
                            break

                if log and added_here > 0:
                    log(f"Page {page_idx} : {added_here} lien(s) produit(s) détecté(s).")

                if not next_url or added_here == 0:
                    break
                current_url = next_url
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

    return collected[:max_products]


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

    for loc in soup.select("url > loc"):
        candidate = loc.get_text(strip=True)
        if candidate and _same_domain(candidate, base_netloc):
            if _looks_like_product_url(candidate, profile):
                found.append(candidate)

    return found


async def _try_shopify_products_json(
    client: httpx.AsyncClient,
    origin: str,
    validated_base: str,
    max_products: int,
) -> List[str]:
    parsed = urlparse(validated_base)
    endpoints: List[str] = []
    if "/collections/" in parsed.path.lower():
        clean_col = f"{origin}{parsed.path.rstrip('/')}"
        endpoints.append(f"{clean_col}/products.json?limit={min(250, max_products * 2)}")
    endpoints.append(f"{origin}/products.json?limit={min(250, max_products * 2)}")

    found: List[str] = []
    seen: Set[str] = set()
    for endpoint in endpoints:
        try:
            validate_public_http_url(endpoint)
            resp = await client.get(endpoint, follow_redirects=True, timeout=12.0)
            if resp.status_code == 200:
                payload = resp.json()
                products = payload.get("products") if isinstance(payload, dict) else None
                if isinstance(products, list) and len(products) > 0:
                    for p in products:
                        handle = p.get("handle") if isinstance(p, dict) else None
                        if handle:
                            prod_url = f"{origin}/products/{handle}"
                            if prod_url not in seen:
                                seen.add(prod_url)
                                found.append(prod_url)
                                if len(found) >= max_products:
                                    return found
                    if found:
                        return found
        except Exception:
            continue
    return found


async def discover_product_urls(
    store_url: str,
    profile: str,
    max_products: int = 5,
    custom_link_selector: Optional[str] = None,
    log: Optional[Callable[[str], None]] = None,
) -> List[str]:
    """
    Discover candidate product URLs.
    In 'auto' mode, executes strategies sequentially until products are found:
      1. Shopify /products.json
      2. Direct product page check (JSON-LD Product / OpenGraph / price + Add-to-Cart)
      3. Collection/category page + pagination extraction via Playwright
      4. Domain sitemap.xml fallback
    """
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
        # ------------------------------------------------------------------
        # UNIVERSAL SMART AUTO-DETECTION CHAIN
        # ------------------------------------------------------------------
        if profile == "auto":
            # Strategy 1: Test /products.json (Shopify)
            if log:
                log("Auto-détection [1/4] : test de l'index Shopify (/products.json)...")
            shopify_urls = await _try_shopify_products_json(client, origin, validated_base, max_products)
            if shopify_urls:
                _add(shopify_urls)
                if log:
                    log(f"Boutique Shopify détectée : {len(urls)} produit(s) trouvé(s) via /products.json.")
                return urls[:max_products]

            # Strategy 2: Check if the provided URL is already a single product page
            if log:
                log("Auto-détection [2/4] : vérification si l'URL est une fiche produit directe...")
            initial_html = await _fetch_text(client, validated_base)
            if initial_html and is_single_product_page(initial_html, validated_base):
                if log:
                    log("Fiche produit directe détectée (JSON-LD / OpenGraph / Panier). Extraction directe sans sitemap.")
                return [validated_base]

            # Strategy 3: Collection / Category page + pagination via Playwright
            if log:
                log("Auto-détection [3/4] : exploration de la page catégorie & pagination via Playwright...")
            pw_urls = await _discover_via_playwright(
                validated_base,
                base_netloc,
                profile="auto",
                max_products=max_products,
                custom_link_selector=None,
                log=log,
            )
            if pw_urls:
                _add(pw_urls)
                return urls[:max_products]

            # Strategy 4: Fallback to domain sitemap.xml
            if log:
                log("Auto-détection [4/4] : dernier recours via sitemap.xml du domaine...")
            sitemap_candidates = [
                f"{origin}/sitemap_products_1.xml",
                f"{origin}/product-sitemap.xml",
                f"{origin}/sitemap.xml",
            ]
            visited_sm: Set[str] = set()
            for sm_url in sitemap_candidates:
                discovered = await _parse_sitemap_urls(
                    client, sm_url, base_netloc, "auto", visited_sm
                )
                _add(discovered)
                if len(urls) >= max_products:
                    break

            return urls[:max_products]

        # ------------------------------------------------------------------
        # EXPLICIT PROFILES (shopify / woocommerce / custom)
        # ------------------------------------------------------------------
        if _looks_like_product_url(validated_base, profile):
            _add([validated_base])

        if profile == "shopify" and len(urls) < max_products:
            if log:
                log("Interrogation de l'index Shopify (/products.json)...")
            _add(await _try_shopify_products_json(client, origin, validated_base, max_products))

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

        if len(urls) < max_products:
            if log:
                log("Exploration des liens produits sur la page fournie...")
            pw_urls = await _discover_via_playwright(
                validated_base,
                base_netloc,
                profile=profile,
                max_products=max_products,
                custom_link_selector=custom_link_selector if profile == "custom" else None,
                log=log,
            )
            _add(pw_urls)

    return urls[:max_products]
