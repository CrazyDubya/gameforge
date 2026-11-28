"""Regression: `core.game_state` must export GameState.

core/game_state/ (a package) used to shadow core/game_state.py, so `import core`
raised ImportError. The check runs in a fresh interpreter from games/taverna,
the working directory game_state.py's relative parser path requires.
"""
import subprocess
import sys
from pathlib import Path

import pytest

pytest.importorskip("sqlmodel")
pytest.importorskip("requests")

TAVERNA_DIR = Path(__file__).resolve().parents[2]


def test_core_exports_game_state_from_taverna_dir():
    code = (
        "import sys; sys.path.insert(0, 'living_rusted_tankard');"
        "import core; from core.game_state import GameState;"
        "g = GameState(); print(type(g).__name__)"
    )
    result = subprocess.run(
        [sys.executable, "-c", code],
        cwd=TAVERNA_DIR, capture_output=True, text=True, timeout=60,
    )
    assert result.returncode == 0, result.stderr[-800:]
    assert result.stdout.strip().endswith("GameState")
