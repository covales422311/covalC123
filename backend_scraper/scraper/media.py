from __future__ import annotations

import asyncio
import hashlib
import io
import os
import re
from pathlib import Path
from typing import Callable, List, Optional, Tuple
from urllib.parse import parse_qsl, urlencode, urlparse, urlsplit, urlunsplit

import cloudinary
import cloudinary.uploader
import httpx
from PIL import Image
import yt_dlp

from .sitemap import validate_public_http_url

MAX_IMAGE_BYTES = 25 * 1024 * 1024  # 25 MB per HD image
MAX_VIDEO_BYTES = 150 * 1024 * 1024  # 150 MB per video
MIN_IMAGE_DIMENSION_PX = 300
CLOUDINARY_FOLDER = "coval_catalogue"

# Query params commonly used by Shopify & CDNs to downscale images
_SIZING_QUERY_KEYS = {"width", "w", "height", "h", "resize", "fit", "quality", "q", "crop", "dpr"}


def _configure_cloudinary() -> bool:
    cloud_name = os.getenv("CLOUDINARY_CLOUD_NAME", "").strip()
    api_key = os.getenv("CLOUDINARY_API_KEY", "").strip()
    api_secret = os.getenv("CLOUDINARY_API_SECRET", "").strip()
    if not (cloud_name and api_key and api_secret):
        return False
    cloudinary.config(
        cloud_name=cloud_name,
        api_key=api_key,
        api_secret=api_secret,
        secure=True,
    )
    return True


def _optimize_cloudinary_image_url(secure_url: str) -> str:
    """Insert f_auto,q_auto optimization after /upload/ when not already present."""
    if not secure_url or "/upload/" not in secure_url:
        return secure_url
    if "/upload/f_auto" in secure_url:
        return secure_url
    return secure_url.replace("/upload/", "/upload/f_auto,q_auto/", 1)


def upgrade_image_url_to_hd(raw_url: str) -> str:
    """Clean Shopify/CDN resizing query params and filename suffixes to obtain full-HD original images."""
    url = (raw_url or "").strip()
    if not url or url.startswith("data:"):
        return ""
    if url.startswith("//"):
        url = f"https:{url}"

    # 1. Clean sizing query parameters (?width=360, &width=120, &w=..., etc.)
    try:
        parts = urlsplit(url)
        filtered_qs = [
            (k, v)
            for k, v in parse_qsl(parts.query, keep_blank_values=True)
            if k.lower() not in _SIZING_QUERY_KEYS
        ]
        clean_path = parts.path
        # 2. Strip Shopify CDN filename suffixes (_120x, _360x, _480x480, _small, _medium, _large, _grande, _compact, _pico, _icon)
        clean_path = re.sub(
            r"_(?:\d{2,4}x\d{0,4}|x\d{2,4}|pico|icon|thumb|small|compact|medium|large|grande|master)(?=\.[a-zA-Z0-9]+$)",
            "",
            clean_path,
            flags=re.IGNORECASE,
        )
        # 3. Strip WordPress / WooCommerce thumbnail dimensions (-300x300, -150x150, -scaled)
        clean_path = re.sub(
            r"-\d{2,4}x\d{2,4}(?=\.[a-zA-Z0-9]+$)",
            "",
            clean_path,
            flags=re.IGNORECASE,
        )
        url = urlunsplit((parts.scheme, parts.netloc, clean_path, urlencode(filtered_qs), ""))
    except Exception:
        pass

    return url


def pick_best_srcset_url(srcset_value: str) -> Optional[str]:
    """Select the highest-resolution image candidate from an HTML srcset / data-srcset attribute."""
    if not srcset_value or not srcset_value.strip():
        return None
    best_url: Optional[str] = None
    best_score = -1.0

    for entry in srcset_value.split(","):
        tokens = entry.strip().split()
        if not tokens:
            continue
        candidate = tokens[0].strip()
        if not candidate or candidate.startswith("data:"):
            continue
        score = 1.0
        if len(tokens) > 1:
            desc = tokens[-1].strip().lower()
            m_w = re.match(r"^(\d+(?:\.\d+)?)w$", desc)
            m_x = re.match(r"^(\d+(?:\.\d+)?)x$", desc)
            if m_w:
                score = float(m_w.group(1))
            elif m_x:
                score = float(m_x.group(1)) * 1000.0
        if score >= best_score:
            best_score = score
            best_url = candidate

    return best_url


def _safe_ext_from_mime_or_url(content_type: str, url: str, default: str = ".jpg") -> str:
    ct = (content_type or "").lower()
    if "webp" in ct:
        return ".webp"
    if "png" in ct:
        return ".png"
    if "avif" in ct:
        return ".avif"
    if "jpeg" in ct or "jpg" in ct:
        return ".jpg"
    if "mp4" in ct:
        return ".mp4"
    if "webm" in ct:
        return ".webm"

    ext = Path(urlparse(url).path).suffix.lower()
    if ext in {".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif", ".mp4", ".webm"}:
        return ext
    return default


def _check_image_min_dimensions(content: bytes) -> Tuple[bool, int, int]:
    """Decode raster image dimensions and verify both width and height meet MIN_IMAGE_DIMENSION_PX."""
    try:
        with Image.open(io.BytesIO(content)) as img:
            width, height = img.size
            if width < MIN_IMAGE_DIMENSION_PX or height < MIN_IMAGE_DIMENSION_PX:
                return False, width, height
            return True, width, height
    except Exception:
        return False, 0, 0


def _upload_image_to_cloudinary_sync(file_path: Path) -> Optional[str]:
    res = cloudinary.uploader.upload(
        str(file_path),
        folder=f"{CLOUDINARY_FOLDER}/images",
        resource_type="image",
        use_filename=True,
        unique_filename=True,
        overwrite=False,
    )
    secure_url = str(res.get("secure_url") or "").strip()
    return _optimize_cloudinary_image_url(secure_url) if secure_url else None


def _upload_video_to_cloudinary_sync(file_path: Path) -> Optional[str]:
    file_size = file_path.stat().st_size if file_path.exists() else 0
    if file_size > 20 * 1024 * 1024:
        res = cloudinary.uploader.upload_large(
            str(file_path),
            folder=f"{CLOUDINARY_FOLDER}/videos",
            resource_type="video",
            chunk_size=6 * 1024 * 1024,
            use_filename=True,
            unique_filename=True,
        )
    else:
        res = cloudinary.uploader.upload(
            str(file_path),
            folder=f"{CLOUDINARY_FOLDER}/videos",
            resource_type="video",
            use_filename=True,
            unique_filename=True,
        )
    secure_url = str(res.get("secure_url") or "").strip()
    return secure_url or None


async def download_image_file(
    client: httpx.AsyncClient,
    url: str,
    dest_dir: Path,
    public_prefix: str,
    cloudinary_enabled: bool,
    log: Optional[Callable[[str], None]] = None,
) -> Optional[str]:
    """Download an HD image, verify >=300px, upload to Cloudinary if configured, and delete temp file."""
    hd_url = upgrade_image_url_to_hd(url)
    if not hd_url:
        return None
    try:
        validate_public_http_url(hd_url)
    except ValueError:
        return None

    target: Optional[Path] = None
    try:
        resp = await client.get(hd_url, follow_redirects=True, timeout=20.0)
        if resp.status_code != 200 and hd_url != url:
            validate_public_http_url(url)
            resp = await client.get(url, follow_redirects=True, timeout=20.0)
        if resp.status_code != 200:
            return None

        ct = resp.headers.get("content-type", "").lower()
        if not ct.startswith("image/") or "svg" in ct:
            return None
        content = resp.content
        if len(content) == 0 or len(content) > MAX_IMAGE_BYTES:
            return None

        is_hd, width, height = _check_image_min_dimensions(content)
        if not is_hd:
            if log and width > 0:
                log(f"Image ignorée (< {MIN_IMAGE_DIMENSION_PX}px : {width}x{height})")
            return None

        digest = hashlib.sha256(hd_url.encode("utf-8")).hexdigest()[:16]
        ext = _safe_ext_from_mime_or_url(ct, hd_url, ".jpg")
        filename = f"img_{digest}{ext}"
        target = (dest_dir / filename).resolve()
        if not target.is_relative_to(dest_dir.resolve()):
            return None
        target.write_bytes(content)

        if cloudinary_enabled:
            try:
                cloud_url = await asyncio.to_thread(_upload_image_to_cloudinary_sync, target)
                if cloud_url:
                    return cloud_url
            except Exception as cloud_err:
                if log:
                    log(f"Avertissement upload image Cloudinary : {cloud_err}")
            finally:
                target.unlink(missing_ok=True)
            return hd_url

        return f"{public_prefix}/{filename}"
    except Exception:
        if target is not None and cloudinary_enabled:
            target.unlink(missing_ok=True)
        return None


def _run_yt_dlp_sync(video_url: str, dest_dir: Path, stem: str) -> Optional[str]:
    outtmpl = str((dest_dir / f"{stem}.%(ext)s").resolve())
    ydl_opts = {
        "outtmpl": outtmpl,
        "format": "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best",
        "merge_output_format": "mp4",
        "noplaylist": True,
        "quiet": True,
        "no_warnings": True,
        "max_filesize": MAX_VIDEO_BYTES,
        "socket_timeout": 25,
        "retries": 2,
    }
    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(video_url, download=True)
            if not info:
                return None
            downloaded = ydl.prepare_filename(info)
            path = Path(downloaded).resolve()
            if path.exists() and path.is_relative_to(dest_dir.resolve()):
                return path.name
            for candidate in dest_dir.glob(f"{stem}.*"):
                if candidate.is_file() and candidate.resolve().is_relative_to(dest_dir.resolve()):
                    return candidate.name
    except Exception:
        return None
    return None


async def download_video_file(
    client: httpx.AsyncClient,
    video_url: str,
    dest_dir: Path,
    public_prefix: str,
    cloudinary_enabled: bool,
    log: Optional[Callable[[str], None]] = None,
) -> Optional[str]:
    """Download highest-quality MP4 or YouTube/Vimeo video via yt-dlp, upload to Cloudinary, and clean temp file."""
    clean_url = (video_url or "").strip()
    if not clean_url:
        return None
    if clean_url.startswith("//"):
        clean_url = f"https:{clean_url}"

    try:
        validate_public_http_url(clean_url)
    except ValueError:
        return None

    digest = hashlib.sha256(clean_url.encode("utf-8")).hexdigest()[:16]
    stem = f"vid_{digest}"
    lower = clean_url.lower()
    is_youtube_or_vimeo = any(host in lower for host in ("youtube.com", "youtu.be", "vimeo.com"))

    local_target: Optional[Path] = None

    # Fast path for direct MP4/WebM/MOV files
    if not is_youtube_or_vimeo and any(ext in lower for ext in (".mp4", ".webm", ".mov")):
        try:
            resp = await client.get(clean_url, follow_redirects=True, timeout=45.0)
            ct = resp.headers.get("content-type", "").lower()
            if resp.status_code == 200 and ("video/" in ct or "octet-stream" in ct) and 0 < len(resp.content) <= MAX_VIDEO_BYTES:
                ext = _safe_ext_from_mime_or_url(ct, clean_url, ".mp4")
                filename = f"{stem}{ext}"
                candidate = (dest_dir / filename).resolve()
                if candidate.is_relative_to(dest_dir.resolve()):
                    candidate.write_bytes(resp.content)
                    local_target = candidate
        except Exception:
            local_target = None

    # Fallback / YouTube / Vimeo / HLS via yt-dlp (best MP4 quality)
    if local_target is None:
        if log:
            log(f"Téléchargement vidéo HD (yt-dlp) : {clean_url[:80]}...")
        downloaded_name = await asyncio.to_thread(_run_yt_dlp_sync, clean_url, dest_dir, stem)
        if downloaded_name:
            candidate = (dest_dir / downloaded_name).resolve()
            if candidate.exists() and candidate.is_relative_to(dest_dir.resolve()):
                local_target = candidate

    if local_target is None:
        return None

    if cloudinary_enabled:
        try:
            if log:
                log(f"Upload vidéo vers Cloudinary ({CLOUDINARY_FOLDER})...")
            cloud_url = await asyncio.to_thread(_upload_video_to_cloudinary_sync, local_target)
            if cloud_url:
                return cloud_url
        except Exception as cloud_err:
            if log:
                log(f"Avertissement upload vidéo Cloudinary : {cloud_err}")
        finally:
            local_target.unlink(missing_ok=True)
        return clean_url

    return f"{public_prefix}/{local_target.name}"


async def download_product_media(
    images: List[str],
    video_url: Optional[str],
    dest_dir: Path,
    public_prefix: str,
    download_media: bool = True,
    log: Optional[Callable[[str], None]] = None,
) -> Tuple[List[str], Optional[str]]:
    """Resolve HD images & video, download and permanently host on Cloudinary when configured."""
    hd_sources: List[str] = []
    seen = set()
    for img in images:
        upgraded = upgrade_image_url_to_hd(img)
        if upgraded and upgraded not in seen:
            seen.add(upgraded)
            hd_sources.append(upgraded)

    if not download_media:
        return hd_sources[:12], video_url

    cloudinary_enabled = _configure_cloudinary()
    dest_dir.mkdir(parents=True, exist_ok=True)
    headers = {
        "User-Agent": "Mozilla/5.0 (compatible; LibertyCatalogImporter/1.0)",
    }

    resolved_images: List[str] = []
    resolved_video: Optional[str] = video_url

    async with httpx.AsyncClient(headers=headers, timeout=30.0) as client:
        tasks = [
            download_image_file(
                client,
                src,
                dest_dir,
                public_prefix,
                cloudinary_enabled=cloudinary_enabled,
                log=log,
            )
            for src in hd_sources[:12]
        ]
        results = await asyncio.gather(*tasks, return_exceptions=True)
        for res in results:
            if isinstance(res, str) and res and res not in resolved_images:
                resolved_images.append(res)

        if cloudinary_enabled and resolved_images and log:
            cloud_count = sum(1 for u in resolved_images if "res.cloudinary.com" in u)
            if cloud_count > 0:
                log(f"{cloud_count} photo(s) HD hébergée(s) sur Cloudinary ({CLOUDINARY_FOLDER}/)")

        if video_url:
            uploaded_vid = await download_video_file(
                client,
                video_url,
                dest_dir,
                public_prefix,
                cloudinary_enabled=cloudinary_enabled,
                log=log,
            )
            if uploaded_vid:
                resolved_video = uploaded_vid

    return (resolved_images or hd_sources[:10]), resolved_video
