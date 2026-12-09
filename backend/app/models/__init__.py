"""Table definitions. Each feature adds its own module here; all of them are loaded by load_tables()."""

import sys

from app.discovery import import_submodules


def load_tables() -> None:
    import_submodules(sys.modules[__name__])
