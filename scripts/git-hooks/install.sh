#!/bin/sh
set -eu

repo_root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
cd "$repo_root"
chmod +x scripts/git-hooks/pre-commit
git config core.hooksPath scripts/git-hooks
echo "Installed the countertop pre-commit hook (core.hooksPath=scripts/git-hooks)."
