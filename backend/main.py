"""
Astra Vocabulary System - FastAPI Application Assembler (v6 Modular Architecture)
Mounts domain routers:
  - auth      (/api/health, /api/auth/*, /api/user/*)
  - wordbooks (/api/wordbooks*, /api/words/{id}/note)
  - study     (/api/plan/today, /api/study/*)
  - review    (/api/review/summary, /api/wrongbook*, /api/stats/report)
  - admin     (/api/admin/*)
  - tts       (/api/tts, /api/tts/prefetch)
And serves ./wordbooks/ + pre-built React SPA (frontend/dist).
"""

from __future__ import annotations

from fastapi import FastAPI, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .database import ROOT_DIR, WORDBOOKS_DIR, db_session, init_db
from .lexeme_graph import build_lexeme_graph
from .routers import admin, auth, game, lexeme, review, study, tts, wordbooks
from .tts_service import cleanup_broken_cache
from .wordbook_loader import scan_and_mount_wordbooks

app = FastAPI(title="Astra Vocabulary System", version="7.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    init_db()
    cleanup_broken_cache()
    with db_session() as conn:
        scan_and_mount_wordbooks(conn, force_reload=False)
        build_lexeme_graph(conn, force=False)


# Register modular API routers
app.include_router(auth.router)
app.include_router(wordbooks.router)
app.include_router(study.router)
app.include_router(review.router)
app.include_router(lexeme.router)
app.include_router(game.router)
app.include_router(admin.router)
app.include_router(tts.router)

# Static Wordbook JSON & Built React SPA Hosting
if WORDBOOKS_DIR.exists():
    app.mount("/wordbooks", StaticFiles(directory=str(WORDBOOKS_DIR)), name="wordbooks")

FRONTEND_DIST = ROOT_DIR / "frontend" / "dist"
if not FRONTEND_DIST.exists():
    _src_dist = ROOT_DIR / "src" / "frontend" / "dist"
    if _src_dist.exists():
        FRONTEND_DIST = _src_dist
if FRONTEND_DIST.exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str) -> Response:
        candidate = FRONTEND_DIST / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(FRONTEND_DIST / "index.html")
