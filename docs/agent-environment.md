# Agent environment

## Skills CLI and Node

The `skills` package (`npx skills@latest`) currently requires Node `>=22.20.0`.
This repo's CI and documented development runtime are Node 20, where the CLI
prints `Installation complete` and then fails with `Map.groupBy is not a
function`. Do not treat that message as a successful installation.

Install skills with Node 22.20 or newer, pin the CLI version, and verify that the
installed skill loads before relying on it. The `spec-driven-agent-dlc-devin`
kit itself supports Node 20 and is installed separately; it does not need the
`skills` package.

## Spec kit source of truth

The global spec skills and agents are generated from
`/opt/spec-driven-agent-dlc-devin` into `~/.agents` and
`~/.config/devin/agents`. That mounted kit is read-only in this environment, so
local skill improvements must be made at its canonical source and installed
there, or carried as a documented local patch to the installed kit. Verify with
the kit's `install.mjs --check`; do not edit generated files directly without
recording that they differ from the release.
