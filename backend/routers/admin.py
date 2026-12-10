"""Admin Wordbook Studio, Hot-Mounting, Import & Export Router."""

from __future__ import annotations

import csv
import io
import json
from typing import Any

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Response, UploadFile
from fastapi.responses import JSONResponse, PlainTextResponse
from pydantic import BaseModel

from ..database import WORDBOOKS_DIR, db_session
from ..deps import require_user
from ..wordbook_loader import (
    make_slug,
    normalize_entry,
    parse_uploaded_file,
    scan_and_mount_wordbooks,
    upsert_wordbook,
)

router = APIRouter(tags=["admin"])


class WordUpsertReq(BaseModel):
    word: str
    syllables: str = ""
    phonetic_us: str = ""
    phonetic_uk: str = ""
    summary: str
    meanings: list[dict[str, str]] = []
    sentences: list[dict[str, str]] = []
    phrases: list[dict[str, str]] = []
    synonyms: list[str] = []
    unit_name: str = "Unit1"


class BookUpdateReq(BaseModel):
    name: str | None = None
    category: str | None = None
    description: str | None = None
    is_enabled: bool | None = None


@router.get("/api/admin/wordbooks-dir")
def get_wordbooks_dir_info(user: dict[str, Any] = Depends(require_user)) -> dict[str, Any]:
    files = []
    if WORDBOOKS_DIR.exists():
        for p in sorted(WORDBOOKS_DIR.iterdir()):
            if p.is_file() and p.name.lower() != "manifest.json" and p.suffix.lower() in (".json", ".csv", ".xlsx", ".txt"):
                files.append({"name": p.name, "size_kb": round(p.stat().st_size / 1024, 1)})
    return {"directory": str(WORDBOOKS_DIR), "files": files}


@router.post("/api/admin/scan-wordbooks")
def trigger_scan_wordbooks(force: bool = False, user: dict[str, Any] = Depends(require_user)) -> dict[str, Any]:
    with db_session() as conn:
        results = scan_and_mount_wordbooks(conn, force_reload=force)
    return {"status": "ok", "results": results}


@router.post("/api/admin/import")
async def import_wordbook(
    file: UploadFile = File(...),
    name: str = Form(default=""),
    category: str = Form(default="自定义词书"),
    level: str = Form(default="自定义"),
    description: str = Form(default=""),
    save_to_disk: bool = Form(default=True),
    replace_existing: bool = Form(default=False),
    user: dict[str, Any] = Depends(require_user),
) -> dict[str, Any]:
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="上传文件为空")
    try:
        meta, entries = parse_uploaded_file(file.filename or "custom.json", content)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"文件解析失败: {exc}")

    if not entries:
        raise HTTPException(status_code=400, detail="未在文件中解析到有效单词，请检查列名（word / meaning / summary）")

    if name.strip():
        meta["name"] = name.strip()
        meta["id"] = make_slug(name.strip())
    if category.strip():
        meta["category"] = category.strip()
    if level.strip():
        meta["level"] = level.strip()
    if description.strip():
        meta["description"] = description.strip()

    source_file = ""
    if save_to_disk:
        safe_fname = f"{meta['id']}.json"
        out_path = WORDBOOKS_DIR / safe_fname
        payload = {
            **meta,
            "totalWords": len(entries),
            "words": [
                {
                    "word": e["word"],
                    "syllables": e["syllables"],
                    "phonetic_us": e["phonetic_us"],
                    "phonetic_uk": e["phonetic_uk"],
                    "summary": e["summary"],
                    "meanings": e["meanings"],
                    "sentences": e["sentences"],
                    "phrases": e["phrases"],
                    "synonyms": e["synonyms"],
                    "tags": e["tags"],
                    "unit": e["unit"],
                }
                for e in entries
            ],
        }
        out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        source_file = safe_fname

    with db_session() as conn:
        res = upsert_wordbook(
            conn,
            meta,
            entries,
            source_file=source_file,
            is_builtin=False,
            replace_existing=replace_existing,
        )
    return {"status": "ok", "result": res}


@router.post("/api/admin/wordbooks/{book_id}/words")
def add_or_update_word(book_id: str, req: WordUpsertReq, user: dict[str, Any] = Depends(require_user)) -> dict[str, Any]:
    norm = normalize_entry(req.model_dump())
    if not norm:
        raise HTTPException(status_code=400, detail="请输入有效的英文单词")
    with db_session() as conn:
        book = conn.execute("SELECT id FROM wordbooks WHERE id = ?", (book_id,)).fetchone()
        if not book:
            raise HTTPException(status_code=404, detail="词书不存在")
        max_ord = conn.execute("SELECT COALESCE(MAX(order_index), -1) FROM words WHERE book_id = ?", (book_id,)).fetchone()[0]
        conn.execute(
            """
            INSERT INTO words (
                book_id, word, word_lower, syllables, phonetic_us, phonetic_uk,
                summary, meanings_json, sentences_json, phrases_json, synonyms_json,
                tags_json, unit_name, order_index
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?)
            ON CONFLICT(book_id, word_lower) DO UPDATE SET
                word = excluded.word,
                syllables = excluded.syllables,
                phonetic_us = excluded.phonetic_us,
                phonetic_uk = excluded.phonetic_uk,
                summary = excluded.summary,
                meanings_json = excluded.meanings_json,
                sentences_json = excluded.sentences_json,
                phrases_json = excluded.phrases_json,
                synonyms_json = excluded.synonyms_json,
                unit_name = excluded.unit_name
            """,
            (
                book_id,
                norm["word"],
                norm["word_lower"],
                norm["syllables"],
                norm["phonetic_us"],
                norm["phonetic_uk"],
                norm["summary"],
                json.dumps(norm["meanings"], ensure_ascii=False),
                json.dumps(norm["sentences"], ensure_ascii=False),
                json.dumps(norm["phrases"], ensure_ascii=False),
                json.dumps(norm["synonyms"], ensure_ascii=False),
                req.unit_name or "Unit1",
                max_ord + 1,
            ),
        )
        total = conn.execute("SELECT COUNT(*) FROM words WHERE book_id = ?", (book_id,)).fetchone()[0]
        conn.execute("UPDATE wordbooks SET total_words = ? WHERE id = ?", (total, book_id))
    return {"status": "ok", "total_words": total}


@router.patch("/api/admin/wordbooks/{book_id}")
def update_wordbook(book_id: str, req: BookUpdateReq, user: dict[str, Any] = Depends(require_user)) -> dict[str, Any]:
    updates = {}
    if req.name is not None and req.name.strip():
        updates["name"] = req.name.strip()
    if req.category is not None:
        updates["category"] = req.category.strip()
    if req.description is not None:
        updates["description"] = req.description.strip()
    if req.is_enabled is not None:
        updates["is_enabled"] = 1 if req.is_enabled else 0
    with db_session() as conn:
        if updates:
            set_clause = ", ".join(f"{k} = ?" for k in updates.keys())
            conn.execute(f"UPDATE wordbooks SET {set_clause} WHERE id = ?", (*updates.values(), book_id))
        row = conn.execute("SELECT * FROM wordbooks WHERE id = ?", (book_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="词书不存在")
    return {"wordbook": dict(row)}


@router.delete("/api/admin/wordbooks/{book_id}")
def delete_wordbook(book_id: str, user: dict[str, Any] = Depends(require_user)) -> dict[str, str]:
    with db_session() as conn:
        row = conn.execute("SELECT is_builtin FROM wordbooks WHERE id = ?", (book_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="词书不存在")
        if row["is_builtin"]:
            raise HTTPException(status_code=400, detail="内置核心词书不允许删除，可选择停用")
        conn.execute("DELETE FROM wordbooks WHERE id = ?", (book_id,))
    return {"status": "ok"}


@router.delete("/api/admin/words/{word_id}")
def delete_word(word_id: int, user: dict[str, Any] = Depends(require_user)) -> dict[str, str]:
    with db_session() as conn:
        row = conn.execute("SELECT book_id FROM words WHERE id = ?", (word_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="单词不存在")
        book_id = row["book_id"]
        conn.execute("DELETE FROM words WHERE id = ?", (word_id,))
        total = conn.execute("SELECT COUNT(*) FROM words WHERE book_id = ?", (book_id,)).fetchone()[0]
        conn.execute("UPDATE wordbooks SET total_words = ? WHERE id = ?", (total, book_id))
    return {"status": "ok"}


@router.get("/api/admin/wordbooks/{book_id}/export")
def export_wordbook(
    book_id: str,
    fmt: str = Query(default="json"),
    user: dict[str, Any] = Depends(require_user),
) -> Response:
    with db_session() as conn:
        book = conn.execute("SELECT * FROM wordbooks WHERE id = ?", (book_id,)).fetchone()
        if not book:
            raise HTTPException(status_code=404, detail="词书不存在")
        rows = conn.execute("SELECT * FROM words WHERE book_id = ? ORDER BY order_index ASC", (book_id,)).fetchall()

    if fmt == "csv":
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(["word", "syllables", "phonetic_us", "phonetic_uk", "summary", "sentence_en", "sentence_cn", "unit"])
        for r in rows:
            sents = json.loads(r["sentences_json"] or "[]")
            s0 = sents[0] if sents else {"en": "", "cn": ""}
            writer.writerow([r["word"], r["syllables"], r["phonetic_us"], r["phonetic_uk"], r["summary"], s0.get("en", ""), s0.get("cn", ""), r["unit_name"]])
        return PlainTextResponse(
            content="\ufeff" + buf.getvalue(),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{book_id}.csv"'},
        )

    payload = {
        "id": book["id"],
        "name": book["name"],
        "category": book["category"],
        "level": book["level"],
        "description": book["description"],
        "totalWords": len(rows),
        "words": [
            {
                "word": r["word"],
                "syllables": r["syllables"],
                "phonetic_us": r["phonetic_us"],
                "phonetic_uk": r["phonetic_uk"],
                "summary": r["summary"],
                "meanings": json.loads(r["meanings_json"] or "[]"),
                "sentences": json.loads(r["sentences_json"] or "[]"),
                "phrases": json.loads(r["phrases_json"] or "[]"),
                "synonyms": json.loads(r["synonyms_json"] or "[]"),
                "unit": r["unit_name"],
            }
            for r in rows
        ],
    }
    return JSONResponse(
        content=payload,
        headers={"Content-Disposition": f'attachment; filename="{book_id}.json"'},
    )
