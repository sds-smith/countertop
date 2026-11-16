# Context Snapshot: Kiosk Refresh and Local Label

**Status**: Phase 7 automated implementation and verification complete
(2026-11-15, GPT-5.6 Sol). T001-T028 are complete and all automated gates
pass. T029 remains pending because it requires the physical Pi kiosk and
keyboard. Phase 6 post-remediation confidence was 96%.

## Active feature

- **Branch**: `012-kiosk-refresh-local`
- **Specification**: `specs/012-kiosk-refresh-local/spec.md`
- **Plan**: `specs/012-kiosk-refresh-local/plan.md`
- **Tasks**: `specs/012-kiosk-refresh-local/tasks.md`
- **Design artifacts**: `research.md`, `data-model.md`, `contracts/frontend-refresh-and-kiosk.md`, and `quickstart.md` in the same feature directory.
- `AGENTS.md` now points only to this feature's Phase 5 artifacts. Feature 011 is historical and must not be used as active implementation guidance.

## Locked behavior

1. Hide the browser cursor with document-wide CSS. Hardware acceptance proved
   Chromium reload recreates Cage's compositor cursor, so the user approved a
   per-user transparent Xcursor theme for confirmed Cage 0.3.1. Do not
   overwrite system cursor files or add a runtime daemon.
2. The production builder deterministically creates a SHA-256 release identity using Node built-in `crypto`. It covers generated `app.js`, `app.css`, and `index.html` through placeholder-normalized canonical HTML, avoiding an embedded-hash self-reference. Generated HTML and manifest must expose the same identity; unchanged builds must be byte-identical.
3. Production manifest schema advances to version 2 with the fixed asset list and lowercase 64-hex `release_id`. Production FastAPI validation must reject disagreement between the manifest, generated HTML, canonical hash, and physical asset set. Source maps remain absent.
4. The browser sends one typed release handshake on every existing `/ws` open/reconnect. The backend validates the loaded identity and the generic source-agnostic Hub sends a typed refresh instruction only when a valid loaded identity differs from the validated current identity. Equality, not order, defines currentness; rollback differences are stale.
5. Missing/malformed/unknown client release input is invalid, not stale. It never triggers automatic refresh but still receives normal state behavior. Refresh delivery is independent from the normal state snapshot; a signal failure must not stop Now Playing, transport, source availability, or reconnect UI.
6. The frontend allows one automatic reload per target identity per browser session with `sessionStorage`. A changed target or new browser session is eligible again. The persistent `Reload display` control directly reloads without that deduplication and must work with no automatic signal.
7. Preserve all internal `mpd` IDs, source arbitration, APIs, browse/replay decisions, backend health, source adapters, search endpoints, and playback behavior. Render its listener-facing label as `Local`, including Now Playing and shared recent-source labels.
8. Document only physical-keyboard VT switching: `Ctrl`+`Alt`+`F2` to terminal and `Ctrl`+`Alt`+`F1` back to the Cage/Chromium kiosk on tty1. State clearly that touchscreen-only access is not available.

## Scope boundaries and quality gates

- No deployment tooling, polling loop, file watcher, new runtime dependency, second transport, or source-specific refresh logic.
- Keep the existing esbuild production gate and limits: JavaScript <= 41,100 raw / 14,100 deterministic gzip; CSS <= 17,600 raw / 4,500 deterministic gzip.
- Use test-first development: tests must be written and observed failing before corresponding code. External I/O is mocked in pytest, Node tests, and Playwright.
- Browser verification must exercise generated `dist` assets. Final verification includes frontend unit/E2E/lint/format/release gates, targeted backend Hub/WebSocket/static-asset tests, and Pi acceptance evidence.

## Task execution map

- **T001-T002**: baseline/contract setup.
- **T003-T007**: deterministic build identity and production validation foundation.
- **T008-T014 (US1)**: automatic stale-client refresh; MVP.
- **T015-T017 (US2)**: shared manual reload affordance.
- **T018-T022 (US3)**: cursor hiding and Local presentation only.
- **T023-T024 (US4)**: documentation-only keyboard procedure.
- **T025-T029**: final generated-asset, quality, scope, and Pi checks.

## Phase 6 analysis and remediation (complete)

`speckit-analyze` cross-referenced `spec.md`, `plan.md`, `tasks.md`, `research.md`, `data-model.md`, the contract, and the constitution, plus the current `backend/app/hub.py`, `main.py`, and `backend/web/*` source. Result: 100% requirement-to-task coverage (21/21 FR+PAR+SC keys), zero duplicate/conflicting requirements, zero unresolved placeholders, zero CRITICAL/HIGH findings. Three findings were remediated directly (this phase's own edit authority, independent of the sub-skill's read-only report):

1. **C1 (MEDIUM, constitution)**: `plan.md`'s Principle V Constitution Check only covered the bundler/byte-budget clause, not the memory/CPU-impact documentation clause. **Fix applied**: added an explicit statement to `plan.md` that the change's memory/CPU impact is negligible (one handshake per connect/reconnect, one `sessionStorage` check, no polling/watcher/background task), so no `free -m`/`pw-top` validation is triggered.
2. **U1 (LOW, underspecification)**: Neither the contract nor `tasks.md` stated which file owns the release-ID placeholder/meta element in generated HTML. **Fix applied**: added an explicit line to `contracts/frontend-refresh-and-kiosk.md` and reworded T005 in `tasks.md` to state the placeholder is injected and replaced entirely inside `backend/web/scripts/build-production.mjs` during staging; the checked-in source `index.html` is never edited.
3. **L1 (LOW, documentation gap)**: T001 captured the pre-change `verify:release` baseline in `quickstart.md`, but no task closed the loop with a post-change recording, leaving Constitution Principle V's "before/after" requirement only half-satisfied. **Fix applied**: T027 in `tasks.md` now explicitly directs recording the post-change raw/gzip output in `quickstart.md` alongside the T001 baseline.

**Post-remediation confidence: 96%** (≥90% threshold met). All three fixes are now reflected on disk in `plan.md`, `tasks.md`, and `contracts/frontend-refresh-and-kiosk.md` as of this snapshot — Phase 7 does not need prior chat history to pick them up.

## Phase 7 handoff

Start a new session, switch to **GPT-5.6 (Sol)**, and run `/speckit.implement`. Use `plan.md` as the strict file-edit manifest (per the Project Structure section) and `tasks.md` as the dependency-ordered execution list, starting at T001. Update `tasks.md`'s checkboxes and this snapshot after each major block to keep disk memory synchronized with code reality.

## Phase 7 implementation progress

- T001-T007 complete. The pre-change production sizes/inventory are recorded.
- Production builds now inject a release meta element during staging, derive a
  deterministic SHA-256 identity from length-delimited canonical assets, emit
  manifest schema v2, and reject manifest/HTML/hash/file-set disagreement.
- FastAPI validates the same canonical identity and stores it as
  `app.state.current_release_id`.
- Focused build/verification tests pass (14 Node tests); production static
  contract tests pass (16 pytest tests). Playwright remains pending because the
  implementation environment initially lacked its ARM64 Chromium binary.
- T008-T014 complete. The generic Hub sends refresh independently before state
  only for valid unequal identities; `/ws` validates the first handshake; the
  generated client handshakes on every open and deduplicates automatic reloads
  per target in `sessionStorage`. Focused US1 checks pass (20 backend tests,
  8 build tests, and the production Playwright refresh scenario). Playwright's
  ARM64 Chromium binary is now installed for the remaining gates.
- T015-T024 complete. A persistent touch-safe manual reload control works from
  all normal views; the complete app shell suppresses the cursor; Now Playing
  uses the existing shared `mpd` -> `Local` label without changing internal
  source data; and the guide documents physical-keyboard tty2/tty1 switching.
- T025-T028 complete. All frontend and backend automated gates pass, production
  output remains a four-file no-source-map release, and post-change sizes are
  recorded in `quickstart.md`. T029 remains pending because this environment
  has no physical Pi kiosk or keyboard; the required hardware sequence is
  explicitly recorded as pending rather than falsely claimed as complete.
- The first physical Pi acceptance run partially failed: manual reload passed,
  while the cursor remained visible and Cage blocked `Ctrl`+`Alt`+`F2`.
  Follow-up T030-T031 are complete: CSS now suppresses the cursor over the
  entire document, and the guide launches Cage with its required `-s` VT-switch
  option plus `Fn`, `chvt`, and tty2 diagnostics. T029 remains open pending a
  post-remediation hardware retest.
- A second hardware check proved the VT round-trip hides the pointer but
  `Reload display` recreates it. Cage 0.3.1 was confirmed. T032 documents a
  generated `CountertopBlank` per-user Xcursor theme and exports its Cage
  environment. Adding a per-user `default` symlink to that theme made the
  pointer remain hidden across boot, browser reload, and a VT round-trip.
  T029 remains open for the rest of the physical acceptance sequence.
