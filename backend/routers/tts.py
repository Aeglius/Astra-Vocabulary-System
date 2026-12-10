"""Multi-Tier Local Cached Audio & Concurrent Prefetch Router."""

from __future__ import annotations

from fastapi import APIRouter, BackgroundTasks, Query, Response
from fastapi.responses import FileResponse
from pydantic import BaseModel

from ..tts_service import get_cached_tts, get_or_generate_tts, prefetch_tts_batch

router = APIRouter(tags=["tts"])


class PrefetchTtsReq(BaseModel):
    texts: list[str] = []
    accent: str = "us"


@router.get("/api/tts")
async def tts_audio(
    text: str = Query(..., min_length=1, max_length=300),
    accent: str = Query(default="us"),
    cache_only: bool = Query(default=False),
) -> Response:
    if cache_only:
        path = get_cached_tts(text, accent)
        if path and path.exists():
            return FileResponse(path, media_type="audio/mpeg", headers={"Cache-Control": "public, max-age=31536000"})
        return Response(status_code=204)

    path = await get_or_generate_tts(text, accent, cache_only=False)
    if path and path.exists():
        return FileResponse(path, media_type="audio/mpeg", headers={"Cache-Control": "public, max-age=31536000"})
    return Response(status_code=204)


@router.post("/api/tts/prefetch")
async def tts_prefetch(req: PrefetchTtsReq, background_tasks: BackgroundTasks) -> dict[str, str]:
    if req.texts:
        background_tasks.add_task(prefetch_tts_batch, req.texts[:25], req.accent)
    return {"status": "queued"}
