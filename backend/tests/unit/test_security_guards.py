"""Guard tests for constitution Principle VI (secrets & security).

These are cheap source scans so the rules are enforced by CI rather than
by AGENTS.md text alone.
"""

import re
from pathlib import Path

APP_DIR = Path(__file__).resolve().parents[2] / "app"
PY_FILES = list(APP_DIR.rglob("*.py"))


def test_no_wildcard_bind_in_app_code() -> None:
    """Internal control surfaces bind 127.0.0.1, never 0.0.0.0."""
    offenders = [
        str(path.relative_to(APP_DIR))
        for path in PY_FILES
        if "0.0.0.0" in path.read_text()
    ]
    assert not offenders, f"wildcard bind found in: {offenders}"


def test_secret_files_only_read_by_config() -> None:
    """`.env` / `.spotify-cache` may be referenced only by config.py."""
    pattern = re.compile(r"\.env\b|spotify-cache")
    offenders = [
        str(path.relative_to(APP_DIR))
        for path in PY_FILES
        if path.name != "config.py" and pattern.search(path.read_text())
    ]
    assert not offenders, f"secret-file reference outside config.py: {offenders}"
