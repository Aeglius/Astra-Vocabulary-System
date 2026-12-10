"""
Astra Vocabulary System - Dual-Track Ebbinghaus Spaced Repetition Engine

Rules confirmed with user:
1. First encounter WRONG / TIMEOUT / SHOW_ANSWER:
   - Immediately enters the user's personal Wrongbook (in_wrongbook = 1).
   - Scheduled for rapid short-term recurrence (in-session requeue on client +
     short-term 30-min / same-day follow-up in DB), stage reset to 0.
   - Once subsequently mastered in short-term follow-up, enters standard
     reinforcement curve: 1d -> 3d -> 7d -> 15d -> 30d -> 60d.

2. First encounter DIRECT CORRECT (no timeout, no peek):
   - Recognized as a familiar word ("熟词直通车").
   - Jumps directly into the Ebbinghaus 3~5 day review window
     (spread deterministically across 3, 4, or 5 days to smooth daily load).
   - Subsequent correct reviews advance: 3~5d -> 10d -> 21d -> 45d -> 90d (mastered).

3. Explicit "斩词 / 标熟" (mark_mastered):
   - Marks word mastered (stage 6, interval 180d, removed from active wrongbook).

4. Wrongbook graduation:
   - Answering an active wrongbook word correctly 2 times consecutively removes it
     from active wrongbook (in_wrongbook = 0) while preserving its Ebbinghaus schedule.
"""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any

# Standard reinforcement curve after an error/learning phase (days)
STANDARD_CURVE = [0.02, 1.0, 3.0, 7.0, 15.0, 30.0, 60.0]

# Familiar-word fast-track curve (stage 2 starts at 3~5 days)
FAMILIAR_CURVE = [0.02, 1.0, 4.0, 10.0, 21.0, 45.0, 90.0]

STAGE_LABELS = {
    0: "错词回炉",
    1: "短期巩固 (1天)",
    2: "熟词巩固 (3~5天)",
    3: "中期记忆 (7~10天)",
    4: "长期记忆 (15~21天)",
    5: "深度固化 (30~45天)",
    6: "完全掌握",
}


def compute_next_schedule(
    current: dict[str, Any] | None,
    word_id: int,
    outcome: str,
    reason: str = "",
) -> dict[str, Any]:
    """
    outcome:
      - 'correct'   : answered right cleanly
      - 'wrong'     : selected wrong option / wrong spelling
      - 'timeout'   : 5s timer expired
      - 'peek'      : clicked '看答案'
      - 'mastered'  : clicked '太简单 / 斩词'
    """
    now = datetime.utcnow().replace(microsecond=0)
    now_iso = now.isoformat() + "Z"

    if current is None:
        stage = 0
        ease = 2.5
        correct_count = 0
        wrong_count = 0
        consecutive_correct = 0
        in_wrongbook = 0
        last_wrong_at = None
        wrong_reason = ""
        is_first_encounter = True
    else:
        stage = int(current.get("stage", 0))
        ease = float(current.get("ease_factor", 2.5))
        correct_count = int(current.get("correct_count", 0))
        wrong_count = int(current.get("wrong_count", 0))
        consecutive_correct = int(current.get("consecutive_correct", 0))
        in_wrongbook = int(current.get("in_wrongbook", 0))
        last_wrong_at = current.get("last_wrong_at")
        wrong_reason = current.get("wrong_reason") or ""
        is_first_encounter = (correct_count == 0 and wrong_count == 0)

    # Case 1: Explicit Banish / Mark Mastered ("斩词 / 标熟")
    if outcome == "mastered":
        next_at = (now + timedelta(days=180)).isoformat() + "Z"
        return {
            "status": "mastered",
            "stage": 6,
            "ease_factor": min(3.0, ease + 0.15),
            "interval_days": 180.0,
            "next_review_at": next_at,
            "last_reviewed_at": now_iso,
            "correct_count": correct_count + 1,
            "wrong_count": wrong_count,
            "consecutive_correct": consecutive_correct + 1,
            "in_wrongbook": 0,
            "last_wrong_at": last_wrong_at,
            "wrong_reason": wrong_reason,
            "is_new_word": is_first_encounter,
            "schedule_hint": "已标熟斩词 · 180天后轻量抽查",
            "should_requeue_in_session": False,
        }

    # Case 2: Wrong / Timeout / Peek Answer -> Immediate short-term recurrence + Wrongbook
    if outcome in ("wrong", "timeout", "peek"):
        next_at = (now + timedelta(minutes=30)).isoformat() + "Z"
        eff_reason = reason or outcome
        return {
            "status": "learning",
            "stage": 0,
            "ease_factor": max(1.3, round(ease - 0.2, 2)),
            "interval_days": 0.02,
            "next_review_at": next_at,
            "last_reviewed_at": now_iso,
            "correct_count": correct_count,
            "wrong_count": wrong_count + 1,
            "consecutive_correct": 0,
            "in_wrongbook": 1,
            "last_wrong_at": now_iso,
            "wrong_reason": eff_reason,
            "is_new_word": is_first_encounter,
            "schedule_hint": "已收入错词本 · 本轮即时回炉 & 短期高频复现",
            "should_requeue_in_session": True,
        }

    # Case 3: Correct Answer!
    new_correct = correct_count + 1
    new_consec = consecutive_correct + 1
    new_ease = min(2.9, round(ease + 0.08, 2))

    if is_first_encounter:
        # First sight & directly right -> Ebbinghaus familiar word fast-track: 3~5 days!
        spread_days = float((word_id % 3) + 3)  # 3, 4, or 5 days evenly spread
        new_stage = 2
        interval_days = spread_days
        status = "review"
        hint = f"首次答对（熟词）· 已排入艾宾浩斯曲线 {int(spread_days)} 天后复习"
    else:
        # Progress along curve based on whether the word has error history
        new_stage = min(6, stage + 1)
        curve = STANDARD_CURVE if wrong_count > 0 else FAMILIAR_CURVE
        interval_days = curve[new_stage]
        if new_stage == 2 and wrong_count == 0:
            interval_days = float((word_id % 3) + 3)
        status = "mastered" if new_stage >= 6 else "review"
        if interval_days < 1:
            hint = "短期巩固中 · 1 天后复习"
            interval_days = 1.0
            new_stage = 1
        else:
            hint = f"记忆巩固升级 · 下次复习：{int(round(interval_days))} 天后"

    # Graduate out of active wrongbook after 2 consecutive correct recalls
    new_in_wrongbook = in_wrongbook
    if in_wrongbook == 1 and new_consec >= 2:
        new_in_wrongbook = 0
        hint += "（已移出待攻克错词本）"

    next_at = (now + timedelta(days=interval_days)).isoformat() + "Z"
    return {
        "status": status,
        "stage": new_stage,
        "ease_factor": new_ease,
        "interval_days": interval_days,
        "next_review_at": next_at,
        "last_reviewed_at": now_iso,
        "correct_count": new_correct,
        "wrong_count": wrong_count,
        "consecutive_correct": new_consec,
        "in_wrongbook": new_in_wrongbook,
        "last_wrong_at": last_wrong_at,
        "wrong_reason": wrong_reason,
        "is_new_word": is_first_encounter,
        "schedule_hint": hint,
        "should_requeue_in_session": False,
    }
