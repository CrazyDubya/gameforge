"""
GameState module - Refactored for better maintainability.

This module is being refactored from a single monolithic file into
smaller, focused modules. During the refactoring process, the original
GameState class remains in the parent directory.

TODO: Gradually migrate GameState functionality to these modules:
- player_manager.py: Player state, inventory, items
- npc_manager.py: NPC tracking, spawning, interactions  
- event_manager.py: Event processing, observers, updates
- world_manager.py: World state, atmosphere, areas
- persistence.py: Database, caching, snapshots

See README.md for full refactoring plan.
"""

# For now, import from parent to maintain backward compatibility
# This will be replaced as we migrate functionality

__all__ = []

# Future exports will be added here as modules are created

# The monolithic module core/game_state.py is shadowed by this package, so
# `from core.game_state import GameState` fails. Load the module by path and
# re-export its public names until the migration finishes.
import importlib.util as _ilu
import sys as _sys
from pathlib import Path as _Path

_legacy_path = _Path(__file__).resolve().parent.parent / "game_state.py"
_spec = _ilu.spec_from_file_location("core._game_state_legacy", _legacy_path)
_legacy = _ilu.module_from_spec(_spec)
_sys.modules["core._game_state_legacy"] = _legacy
_spec.loader.exec_module(_legacy)
GameState = _legacy.GameState
__all__ = ["GameState"]
