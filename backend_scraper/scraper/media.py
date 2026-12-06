from __future__ import annotations

import asyncio
import hashlib
import re
from pathlib import Path
from typing import Callable, List, Optional, Tuple
from urllib.parse import urlparse

import httpx
import yt_dlp

from .sitemap import validate_public_http_url

MAX_IMAGE_BYTES = 20 * 1024 * 1024  # 20 MB per HD image
MAX_VIDEO_BYTES = 150 * 1024 * 1024  # 150 MB per video


def upgrade_image_url_to_hd(raw_url: str) -> str:
    """Strip common CDN thumbnail size suffixes (Shopify / WooCommerce) to retrieve full-HD originals."""
    url = (raw_url or "").strip()
    if not url:
        return ""
    if url.startswith("//"):
        url = f"https:{url}"

    # Shopify: image_800x.jpg or image_300x300.webp -> image.jpg
    url = re.sub(r"_(\d{2,4}x\d{0,4}|small|medium|large|grande|compact|pico|icon)(?=\.[a-zA-Z0-9]+(\?|$))", "", url)
    # WordPress / WooCommerce: photo-300x300.jpg -> photo.jpg
    url = re.sub(r"-\d{2,4}x\d{2,4}(?=\.[a-zA-Z0-9]+(\?|$))", "", url)
    return url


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


async def download_image_file(
    client: httpx.AsyncClient,
    url: str,
    dest_dir: Path,
    public_prefix: str,
) -> Optional[str]:
    """Download an HD image into dest_dir and return its served relative URL, or None if invalid."""
    hd_url = upgrade_image_url_to_hd(url)
    if not hd_url:
        return None
    try:
        validate_public_http_url(hd_url)
    except ValueError:
        return None

    try:
        resp = await client.get(hd_url, follow_redirects=True, timeout=20.0)
        if resp.status_code != 200:
            # Retry original URL if stripping suffix broke a rigid CDN rule
            if hd_url != url:
                validate_public_http_url(url)
                resp = await client.get(url, follow_redirects=True, timeout=20.0)
            if resp.status_code != 200:
                return None

        ct = resp.headers.get("content-type", "")
        if not ct.lower().startswith("image/"):
            return None
        content = resp.content
        if len(content) == 0 or len(content) > MAX_IMAGE_BYTES:
            return None

        digest = hashlib.sha256(hd_url.encode("utf-8")).hexdigest()[:16]
        ext = _safe_ext_from_mime_or_url(ct, hd_url, ".jpg")
        filename = f"img_{digest}{ext}"
        target = (dest_dir / filename).resolve()
        if not target.is_relative_to(dest_dir.resolve()):
            return None
        target.write_bytes(content)
        return f"{public_prefix}/{filename}"
    except Exception:
        return None


def _run_yt_dlp_sync(video_url: str, dest_dir: Path, stem: str) -> Optional[str]:
    outtmpl = str((dest_dir / f"{stem}.%(ext)s").resolve())
    ydl_opts = {
        "outtmpl": outtmpl,
        "format": "mp4/best[ext=mp4]/best",
        "noplaylist": True,
        "quiet": True,
        "no_warnings": True,
        "max_filesize": MAX_VIDEO_BYTES,
        "socket_timeout": 20,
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
            # Fallback glob in case ffmpeg remuxed to .mp4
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
    log: Optional[Callable[[str], None]] = None,
) -> Optional[str]:
    """Download direct MP4/WebM or YouTube/Vimeo video via yt-dlp into dest_dir."""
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

    # Fast path for direct MP4/WebM files
    if not is_youtube_or_vimeo and any(ext in lower for ext in (".mp4", ".webm", ".mov")):
        try:
            resp = await client.get(clean_url, follow_redirects=True, timeout=40.0)
            ct = resp.headers.get("content-type", "").lower()
            if resp.status_code == 200 and ("video/" in ct or "octet-stream" in ct) and 0 < len(resp.content) <= MAX_VIDEO_BYTES:
                ext = _safe_ext_from_mime_or_url(ct, clean_url, ".mp4")
                filename = f"{stem}{ext}"
                target = (dest_dir / filename).resolve()
                if target.is_relative_to(dest_dir.resolve()):
                    target.write_bytes(resp.content)
                    return f"{public_prefix}/{filename}"
        except Exception:
            pass

    # Fallback / YouTube / Vimeo / HLS via yt-dlp
    if log:
        log(f"Téléchargement vidéo (yt-dlp) : {clean_url[:80]}...")
    downloaded_name = await asyncio.to_thread(_run_yt_dlp_sync, clean_url, dest_dir, stem)
    if downloaded_name:
        return f"{public_prefix}/{downloaded_name}"
    return None


async def download_product_media(
    images: List[str],
    video_url: Optional[str],
    dest_dir: Path,
    public_prefix: str,
    download_media: bool = True,
    log: Optional[Callable[[str], None]] = None,
) -> Tuple[List[str], Optional[str]]:
    """Return (resolved_hd_images, resolved_video_url), downloading assets locally when enabled."""
    hd_sources: List[str] = []
    seen = set()
    for img in images:
        upgraded = upgrade_image_url_to_hd(img)
        if upgraded and upgraded not in seen:
            seen.add(upgraded)
            hd_sources.append(upgraded)

    if not download_media:
        return hd_sources[:12], video_url

    dest_dir.mkdir(parents=True, exist_ok=True)
    headers = {
        "User-Agent": "Mozilla/5.0 (compatible; LibertyCatalogImporter/1.0)",
    }
    local_images: List[str] = []
    local_video: Optional[str] = video_url

    async with httpx.AsyncClient(headers=headers, timeout=30.0) as client:
        tasks = [
            download_image_file(client, src, dest_dir, public_prefix)
            for src in hd_sources[:10]
        ]
        results = await asyncio.gather(*tasks, return_exceptions=True)
        for idx, res in enumerate(results):
            if isinstance(res, str) and res:
                local_images.append(res)
            elif idx < len(hd_sources):
                local_images.append(hd_sources[idx])

        if video_url:
            downloaded_vid = await download_video_file(
                client, video_url, dest_dir, public_prefix, log=log
            )
            if downloaded_vid:
                local_video = downloaded_vid

    return local_images or hd_sources[:10], local_video
