"""Lexical Knowledge Graph Explorer, Search & Hub Router (v6.2)."""

from __future__ import annotations

import json
import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query

from ..database import db_session
from ..deps import is_lexeme_shared, require_user
from ..ebbinghaus import STAGE_LABELS

router = APIRouter(tags=["lexeme"])

REL_LABELS = {
    "derivative": "同根派生",
    "synonym": "近义辨析",
    "phrase": "固定搭配",
    "confusable": "易混淆词",
}

SHOWCASE_WORDS = [
    "reflect",
    "adapt",
    "abandon",
    "resilient",
    "contemplate",
    "sustain",
    "perceive",
    "compose",
]


def _safe_json(raw: Any, default: Any) -> Any:
    try:
        return json.loads(raw) if raw else default
    except Exception:
        return default


def _lookup_user_progress_map(
    conn: sqlite3.Connection,
    user_id: int,
    word_lowers: list[str],
    shared: bool,
) -> dict[str, dict[str, Any]]:
    uniq = list(dict.fromkeys([w for w in word_lowers if w]))
    if not uniq:
        return {}
    ph = ",".join("?" * len(uniq))
    table = "user_lexeme_progress" if shared else "user_word_progress"
    rows = conn.execute(
        f"""
        SELECT word_lower, status, stage, in_wrongbook, correct_count, wrong_count
        FROM {table}
        WHERE user_id = ? AND word_lower IN ({ph})
        """,
        (user_id, *uniq),
    ).fetchall()
    out: dict[str, dict[str, Any]] = {}
    rank = {"mastered": 3, "review": 2, "learning": 1, "new": 0}
    for r in rows:
        wl = r["word_lower"]
        prev = out.get(wl)
        if prev is None or rank.get(r["status"], 0) > rank.get(prev["status"], 0):
            out[wl] = {
                "status": r["status"],
                "stage": r["stage"],
                "stage_label": STAGE_LABELS.get(r["stage"], "未学习") if r["status"] != "new" else "未学习",
                "in_wrongbook": bool(r["in_wrongbook"]),
                "correct_count": r["correct_count"],
                "wrong_count": r["wrong_count"],
            }
    return out


def _resolve_best_word_meta(
    conn: sqlite3.Connection,
    word_lowers: list[str],
    preferred_book_id: str,
) -> tuple[dict[str, dict[str, Any]], dict[str, int]]:
    uniq = list(dict.fromkeys([w for w in word_lowers if w]))
    if not uniq:
        return {}, {}
    ph = ",".join("?" * len(uniq))
    rows = conn.execute(
        f"""
        SELECT w.id, w.book_id, w.word, w.word_lower, w.syllables, w.phonetic_us, w.phonetic_uk,
               w.summary, w.meanings_json, w.unit_name,
               CASE WHEN w.book_id = ? THEN 0 ELSE 1 END AS pref_active
        FROM words w
        LEFT JOIN wordbooks wb ON wb.id = w.book_id
        WHERE w.word_lower IN ({ph}) AND COALESCE(wb.is_enabled, 1) = 1
        ORDER BY pref_active ASC, w.id ASC
        """,
        (preferred_book_id, *uniq),
    ).fetchall()
    best: dict[str, dict[str, Any]] = {}
    counts: dict[str, int] = {}
    for r in rows:
        wl = r["word_lower"]
        counts[wl] = counts.get(wl, 0) + 1
        if wl not in best:
            meanings = _safe_json(r["meanings_json"], [])
            pos = meanings[0].get("pos", "") if (isinstance(meanings, list) and meanings and isinstance(meanings[0], dict)) else ""
            best[wl] = {
                "word_id": r["id"],
                "book_id": r["book_id"],
                "word": r["word"],
                "syllables": r["syllables"] or r["word"],
                "phonetic_us": r["phonetic_us"] or "",
                "phonetic_uk": r["phonetic_uk"] or "",
                "summary": r["summary"] or "",
                "pos": pos,
                "unit_name": r["unit_name"],
            }
    return best, counts


@router.get("/api/lexeme/graph")
def get_lexeme_graph(
    word: str = Query(..., min_length=1, max_length=80),
    user: dict[str, Any] = Depends(require_user),
) -> dict[str, Any]:
    wl = word.strip().lower()
    if not wl:
        raise HTTPException(status_code=400, detail="请提供查询词条")

    shared = is_lexeme_shared(user)
    pref_book = user["active_book_id"]

    with db_session() as conn:
        # Center word syllabus appearances across all enabled books
        book_rows = conn.execute(
            """
            SELECT w.id, w.book_id, wb.name AS book_name, wb.category, w.word, w.syllables,
                   w.phonetic_us, w.phonetic_uk, w.summary, w.meanings_json, w.phrases_json,
                   w.synonyms_json, w.unit_name,
                   CASE WHEN w.book_id = ? THEN 0 ELSE 1 END AS pref_active
            FROM words w
            JOIN wordbooks wb ON wb.id = w.book_id
            WHERE w.word_lower = ? AND wb.is_enabled = 1
            ORDER BY pref_active ASC, wb.is_builtin DESC, w.id ASC
            """,
            (pref_book, wl),
        ).fetchall()

        meta_row = conn.execute("SELECT etymology, root_hint FROM lexeme_meta WHERE word_lower = ?", (wl,)).fetchone()
        etymology = meta_row["etymology"] if meta_row else ""

        # Outgoing precomputed graph edges
        edge_rows = conn.execute(
            """
            SELECT dst_lower, rel_type, weight, meta_json
            FROM lexeme_edges
            WHERE src_lower = ?
            ORDER BY rel_type ASC, weight DESC
            """,
            (wl,),
        ).fetchall()

        # Group and cap cleanly per relation category so the radial graph stays balanced & scannable
        caps = {"derivative": 8, "synonym": 8, "phrase": 6, "confusable": 6}
        grouped: dict[str, list[dict[str, Any]]] = {k: [] for k in caps}
        seen_dst_per_rel: set[tuple[str, str]] = set()

        for er in edge_rows:
            rt = er["rel_type"]
            if rt not in caps or len(grouped[rt]) >= caps[rt]:
                continue
            dst = er["dst_lower"]
            if (rt, dst) in seen_dst_per_rel:
                continue
            seen_dst_per_rel.add((rt, dst))
            grouped[rt].append(
                {
                    "dst_lower": dst,
                    "rel_type": rt,
                    "weight": float(er["weight"]),
                    "meta": _safe_json(er["meta_json"], {}),
                }
            )

        # Fallback: if custom/newly imported word had no precomputed edges yet, harvest inline phrases/synonyms
        if not any(grouped.values()) and book_rows:
            first_w = book_rows[0]
            for p in _safe_json(first_w["phrases_json"], [])[:5]:
                if isinstance(p, dict) and p.get("en"):
                    grouped["phrase"].append(
                        {"dst_lower": str(p["en"]).strip().lower(), "rel_type": "phrase", "weight": 0.9, "meta": p}
                    )
            for s in _safe_json(first_w["synonyms_json"], [])[:6]:
                sw = str(s).strip().lower()
                if sw and sw != wl:
                    grouped["synonym"].append({"dst_lower": sw, "rel_type": "synonym", "weight": 0.9, "meta": {}})

        all_neighbors = [item["dst_lower"] for items in grouped.values() for item in items]
        all_targets = [wl, *all_neighbors]
        word_meta_map, book_count_map = _resolve_best_word_meta(conn, all_targets, pref_book)
        prog_map = _lookup_user_progress_map(conn, user["id"], all_targets, shared)

        # Check which neighbors themselves have outgoing edges (so UI knows they are richly pivotable!)
        pivotable: set[str] = set()
        if all_neighbors:
            ph = ",".join("?" * len(all_neighbors))
            p_rows = conn.execute(
                f"SELECT DISTINCT src_lower FROM lexeme_edges WHERE src_lower IN ({ph})",
                all_neighbors,
            ).fetchall()
            pivotable = {r["src_lower"] for r in p_rows}

    center_meta = word_meta_map.get(wl)
    center_primary = book_rows[0] if book_rows else None
    center_meanings = _safe_json(center_primary["meanings_json"], []) if center_primary else []
    center_prog = prog_map.get(
        wl,
        {"status": "new", "stage": 0, "stage_label": "未学习", "in_wrongbook": False, "correct_count": 0, "wrong_count": 0},
    )

    center = {
        "word": center_meta["word"] if center_meta else word.strip(),
        "word_lower": wl,
        "word_id": center_meta["word_id"] if center_meta else None,
        "syllables": center_meta["syllables"] if center_meta else word.strip(),
        "phonetic_us": center_meta["phonetic_us"] if center_meta else "",
        "phonetic_uk": center_meta["phonetic_uk"] if center_meta else "",
        "summary": center_meta["summary"] if center_meta else "词库外扩展关联词条",
        "meanings": center_meanings[:5],
        "etymology": etymology,
        "in_db": center_meta is not None,
        "book_count": len(book_rows),
        "books": [
            {
                "word_id": r["id"],
                "book_id": r["book_id"],
                "book_name": r["book_name"],
                "category": r["category"],
                "unit_name": r["unit_name"],
                "summary": r["summary"],
            }
            for r in book_rows
        ],
        "progress": center_prog,
    }

    nodes: list[dict[str, Any]] = []
    counts_by_type: dict[str, int] = {}
    for rt in ("derivative", "synonym", "phrase", "confusable"):
        items = grouped[rt]
        counts_by_type[rt] = len(items)
        for item in items:
            dst = item["dst_lower"]
            meta = item["meta"]
            wm = word_meta_map.get(dst)
            pg = prog_map.get(
                dst,
                {"status": "new", "stage": 0, "stage_label": "未学习", "in_wrongbook": False, "correct_count": 0, "wrong_count": 0},
            )
            display_word = (
                meta.get("en")
                if rt == "phrase" and meta.get("en")
                else (wm["word"] if wm else dst)
            )
            summary = (
                meta.get("cn")
                if rt == "phrase" and meta.get("cn")
                else (wm["summary"] if wm else (meta.get("tran") or meta.get("sense") or ""))
            )
            pos = meta.get("pos") or (wm["pos"] if wm else "")
            nodes.append(
                {
                    "word": display_word,
                    "word_lower": dst,
                    "word_id": wm["word_id"] if wm else None,
                    "rel_type": rt,
                    "rel_label": REL_LABELS[rt],
                    "weight": item["weight"],
                    "pos": pos,
                    "summary": summary,
                    "phonetic_us": wm["phonetic_us"] if wm else "",
                    "phonetic_uk": wm["phonetic_uk"] if wm else "",
                    "in_db": wm is not None,
                    "can_pivot": dst in pivotable or wm is not None,
                    "book_count": book_count_map.get(dst, 0),
                    "meta": meta,
                    "progress": pg,
                }
            )

    return {
        "center": center,
        "nodes": nodes,
        "counts": counts_by_type,
        "total_edges": len(nodes),
    }


@router.get("/api/lexeme/search")
def search_lexemes(
    q: str = Query(default="", max_length=60),
    limit: int = Query(default=12, ge=1, le=30),
    user: dict[str, Any] = Depends(require_user),
) -> dict[str, Any]:
    term = q.strip().lower()
    if not term:
        return {"items": []}
    shared = is_lexeme_shared(user)
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT w.word_lower,
                   MIN(w.word) AS word,
                   MIN(w.summary) AS summary,
                   COUNT(DISTINCT w.book_id) AS book_count,
                   (SELECT COUNT(*) FROM lexeme_edges e WHERE e.src_lower = w.word_lower) AS edge_count,
                   CASE WHEN w.word_lower = ? THEN 0 WHEN w.word_lower LIKE ? THEN 1 ELSE 2 END AS match_rank
            FROM words w
            WHERE w.word_lower LIKE ? OR w.summary LIKE ?
            GROUP BY w.word_lower
            ORDER BY match_rank ASC, book_count DESC, edge_count DESC
            LIMIT ?
            """,
            (term, f"{term}%", f"%{term}%", f"%{term}%", limit),
        ).fetchall()
        prog_map = _lookup_user_progress_map(conn, user["id"], [r["word_lower"] for r in rows], shared)

    return {
        "items": [
            {
                "word": r["word"],
                "word_lower": r["word_lower"],
                "summary": r["summary"],
                "book_count": r["book_count"],
                "edge_count": r["edge_count"],
                "status": prog_map.get(r["word_lower"], {}).get("status", "new"),
                "in_wrongbook": prog_map.get(r["word_lower"], {}).get("in_wrongbook", False),
            }
            for r in rows
        ]
    }


@router.get("/api/lexeme/hub")
def get_lexeme_hub(user: dict[str, Any] = Depends(require_user)) -> dict[str, Any]:
    shared = is_lexeme_shared(user)
    table = "user_lexeme_progress" if shared else "user_word_progress"
    with db_session() as conn:
        user_rows = conn.execute(
            f"""
            SELECT p.word_lower, p.status, p.in_wrongbook, p.wrong_count,
                   (SELECT COUNT(*) FROM lexeme_edges e WHERE e.src_lower = p.word_lower) AS edge_count,
                   (SELECT MIN(w.summary) FROM words w WHERE w.word_lower = p.word_lower) AS summary
            FROM {table} p
            WHERE p.user_id = ? AND p.status != 'new'
            GROUP BY p.word_lower
            ORDER BY p.in_wrongbook DESC, p.wrong_count DESC, edge_count DESC
            LIMIT 10
            """,
            (user["id"],),
        ).fetchall()

        ph = ",".join("?" * len(SHOWCASE_WORDS))
        showcase_rows = conn.execute(
            f"""
            SELECT w.word_lower, MIN(w.word) AS word, MIN(w.summary) AS summary,
                   COUNT(DISTINCT w.book_id) AS book_count,
                   (SELECT COUNT(*) FROM lexeme_edges e WHERE e.src_lower = w.word_lower) AS edge_count
            FROM words w
            WHERE w.word_lower IN ({ph})
            GROUP BY w.word_lower
            """,
            SHOWCASE_WORDS,
        ).fetchall()
        showcase_map = {r["word_lower"]: dict(r) for r in showcase_rows}

        total_edges = conn.execute("SELECT COUNT(*) FROM lexeme_edges").fetchone()[0]
        total_etymologies = conn.execute("SELECT COUNT(*) FROM lexeme_meta").fetchone()[0]

    return {
        "stats": {
            "total_edges": total_edges,
            "total_etymologies": total_etymologies,
        },
        "recent_focus": [
            {
                "word": r["word_lower"],
                "word_lower": r["word_lower"],
                "summary": r["summary"] or "",
                "status": r["status"],
                "in_wrongbook": bool(r["in_wrongbook"]),
                "edge_count": r["edge_count"],
            }
            for r in user_rows
            if r["edge_count"] > 0
        ][:8],
        "showcase": [
            showcase_map[w]
            for w in SHOWCASE_WORDS
            if w in showcase_map
        ],
    }
