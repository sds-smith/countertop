.PHONY: test lint format-check check

test:
	python -m pytest

lint:
	python -m ruff check app tests

format-check:
	python -m ruff format --check app tests

check: test lint format-check
