from __future__ import annotations

import asyncio
import hmac
import os
import re
from pathlib import Path
from typing import Optional

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from scraper import ScrapeJobRequest, ScraperEngine

DATA_DIR = Path(os.getenv("SCRAPER_DATA_DIR", "/app/data/jobs")).resolve()
JOB_ID_PATTERN = re.compile(r"^[a-f0-9-]{8,64}$")

app = FastAPI(
    title="Liberty Sport — Service d'Extraction Catalogue",
    version="1.0.0",
    description="API FastAPI asynchrone (Playwright, BeautifulSoup, yt-dlp) pour l'importation de catalogues e-commerce.",
)

raw_origins = os.getenv("ALLOWED_ORIGINS", "*").strip()
allowed_origins = (
    ["*"]
    if raw_origins == "*"
    else [o.strip() for o in raw_origins.split(",") if o.strip()]
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "X-API-Key"],
)

engine = ScraperEngine(data_dir=DATA_DIR)


def verify_api_key(x_api_key: Optional[str] = Header(default=None, alias="X-API-Key")) -> None:
    expected = os.getenv("SCRAPER_API_KEY", "").strip()
    if not expected:
        raise HTTPException(
            status_code=503,
            detail="SCRAPER_API_KEY n'est pas configurée sur le serveur Python.",
        )
    if not x_api_key or not hmac.compare_digest(x_api_key.strip(), expected):
        raise HTTPException(status_code=401, detail="Clé API (X-API-Key) invalide.")


def _validate_job_id(job_id: str) -> str:
    if not JOB_ID_PATTERN.fullmatch(job_id):
        raise HTTPException(status_code=400, detail="Identifiant de job invalide.")
    return job_id


@app.get("/health")
async def public_health():
    return {"ok": True, "service": "liberty-catalog-scraper"}


@app.get("/api/health", dependencies=[Depends(verify_api_key)])
async def authenticated_health():
    return {"ok": True, "authenticated": True}


@app.post("/api/scrape", dependencies=[Depends(verify_api_key)])
async def start_scrape_job(payload: ScrapeJobRequest):
    try:
        job = engine.create_job(payload)
    except ValueError as err:
        raise HTTPException(status_code=400, detail=str(err)) from err

    asyncio.create_task(engine.run_job(job.job_id, payload))
    return {
        "ok": True,
        "job_id": job.job_id,
        "status": job.status,
    }


@app.get("/api/status/{job_id}", dependencies=[Depends(verify_api_key)])
async def get_scrape_status(job_id: str):
    clean_id = _validate_job_id(job_id)
    job = engine.get_job(clean_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job d'extraction introuvable.")

    return {
        "job_id": job.job_id,
        "status": job.status,
        "progress": job.progress,
        "stage": job.stage,
        "logs": job.logs,
        "products_count": len(job.products),
        "products": [p.model_dump() for p in job.products],
        "download_ready": bool(job.zip_path and job.zip_path.exists()),
        "error": job.error,
    }


@app.get("/api/download/{job_id}", dependencies=[Depends(verify_api_key)])
async def download_scrape_archive(job_id: str):
    clean_id = _validate_job_id(job_id)
    job = engine.get_job(clean_id)
    if not job or not job.zip_path or not job.zip_path.exists():
        raise HTTPException(status_code=404, detail="Archive ZIP non disponible.")

    resolved_zip = job.zip_path.resolve()
    if not resolved_zip.is_relative_to(DATA_DIR):
        raise HTTPException(status_code=403, detail="Chemin d'archive non autorisé.")

    return FileResponse(
        path=resolved_zip,
        media_type="application/zip",
        filename=f"catalogue_{clean_id[:8]}.zip",
    )


@app.get("/media/{job_id}/{filename}")
async def serve_scraped_media(job_id: str, filename: str):
    clean_id = _validate_job_id(job_id)
    safe_name = Path(filename).name
    if not safe_name or safe_name != filename:
        raise HTTPException(status_code=400, detail="Nom de fichier invalide.")

    media_base = (DATA_DIR / clean_id / "media").resolve()
    target = (media_base / safe_name).resolve()
    if not target.is_relative_to(media_base) or not target.is_file():
        raise HTTPException(status_code=404, detail="Média introuvable.")

    return FileResponse(path=target)
