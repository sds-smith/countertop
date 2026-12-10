"""Enforce the adapter isolation rules from the constitution (Principles II-III):
source adapters never import each other or the hub.
"""

import ast
from pathlib import Path

SOURCES_DIR = Path(__file__).resolve().parents[3] / "app" / "sources"
ADAPTER_MODULES = {p.stem for p in SOURCES_DIR.glob("*.py")} - {"__init__", "base"}


def _imported_modules(path: Path) -> set[str]:
    tree = ast.parse(path.read_text())
    modules = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            modules.update(alias.name for alias in node.names)
        elif isinstance(node, ast.ImportFrom) and node.module:
            modules.add(node.module)
    return modules


def test_adapters_do_not_import_hub() -> None:
    for adapter in sorted(ADAPTER_MODULES):
        modules = _imported_modules(SOURCES_DIR / f"{adapter}.py")
        assert not any(m == "app.hub" or m.startswith("app.hub.") for m in modules), (
            f"{adapter}.py imports the hub"
        )


def test_adapters_do_not_import_each_other() -> None:
    for adapter in sorted(ADAPTER_MODULES):
        modules = _imported_modules(SOURCES_DIR / f"{adapter}.py")
        siblings = {
            m
            for m in modules
            if m.startswith("app.sources.")
            and m.removeprefix("app.sources.") not in {"base", adapter}
        }
        assert not siblings, f"{adapter}.py imports sibling adapters: {siblings}"


def test_every_adapter_implements_source() -> None:
    from app.sources import airplay, base, mpd, soloist

    for module in (airplay, mpd, soloist):
        source_classes = [
            obj
            for obj in vars(module).values()
            if (
                isinstance(obj, type)
                and issubclass(obj, base.Source)
                and obj is not base.Source
            )
        ]
        assert source_classes, f"{module.__name__} defines no Source subclass"
