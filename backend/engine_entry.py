"""
Astra Vocabulary System - Portable Desktop Sidecar Engine Entrypoint (v7.0)
Frozen by PyInstaller into `engine/astra-engine.exe` and managed by `AstraVocabulary.exe` (Rust + Tauri v2).
"""

from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path


def _configure_stdio(root_dir: Path) -> None:
    """Prevent Uvicorn/FastAPI crashes when launched with --noconsole (where stdout/stderr may be None)."""
    log_dir = root_dir / "data"
    log_dir.mkdir(parents=True, exist_ok=True)
    log_file = log_dir / "engine.log"
    try:
        if log_file.exists() and log_file.stat().st_size > 1_000_000:
            log_file.write_text("", encoding="utf-8")
        stream = open(log_file, "a", encoding="utf-8", buffering=1)
        if sys.stdout is None:
            sys.stdout = stream  # type: ignore[assignment]
        if sys.stderr is None:
            sys.stderr = stream  # type: ignore[assignment]
    except Exception:
        pass


def main() -> None:
    parser = argparse.ArgumentParser(description="Astra Vocabulary Desktop Local Engine")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=18765)
    parser.add_argument("--root", default="")
    args = parser.parse_args()

    if args.root:
        root_dir = Path(args.root).resolve()
    elif getattr(sys, "frozen", False):
        # engine/astra-engine.exe -> parent is engine/, parent.parent is app root
        root_dir = Path(sys.executable).resolve().parent.parent
    else:
        cand = Path(__file__).resolve().parent.parent
        root_dir = cand if (cand / "wordbooks").exists() else cand.parent

    os.environ["ASTRA_ROOT_DIR"] = str(root_dir)
    _configure_stdio(root_dir)

    # Ensure `backend` package resolves cleanly both unfrozen and frozen
    src_parent = Path(__file__).resolve().parent.parent
    if str(src_parent) not in sys.path:
        sys.path.insert(0, str(src_parent))

    import uvicorn
    from backend.main import app

    uvicorn.run(
        app,
        host=args.host,
        port=args.port,
        log_config=None,
        access_log=False,
    )


if __name__ == "__main__":
    main()
