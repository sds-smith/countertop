---
name: spec-orchestrate
description: Run the spec lifecycle stages in order for a feature branch by starting each stage's agent and relaying questions and findings to the user.
triggers: ["user"]
---

# Orchestrate

Input: the feature branch and the confirmed intent brief. When invoked without a brief (resuming), read the branch with `git branch --show-current` and start at the first stage whose output is missing; see Resuming.

Delegate every stage to its agent. Do not do a stage's work yourself, and do not summarize or editorialize in a stage prompt.

## Stages

| Stage     | Agent              | Prompt lines (and nothing else)                  |
| :-------- | :----------------- | :----------------------------------------------- |
| specify   | `spec-author`      | `Branch:`, `Intent brief:`                       |
| clarify   | `spec-clarifier`   | `Branch:`, `Spec:`                               |
| plan      | `spec-planner`     | `Branch:`, `Spec:`                               |
| analyze   | `spec-analyzer`    | `Branch:`, `Spec:`                               |
| tests     | `spec-test-writer` | `Branch:`, `Spec:`                               |
| implement | `spec-implementer` | `Branch:`, `Spec:`                               |
| review    | `spec-reviewer`    | `Branch:`, `Spec:`, `Base:`, `Tests checkpoint:` |

`Spec:` is `specs/<branch>/spec.md`. Run the stages in this order.

## For each stage

1. Start the agent with exactly the prompt lines above.
2. Read its final message: `STATUS`, `BRANCH`, `OUTPUT`, `QUESTIONS`, `SUMMARY`, `REPORT`. If `BRANCH` is not the feature branch, or the message is malformed, retry once, then treat it as `BLOCKED`.
   - `NEEDS_INPUT`: show the questions verbatim, collect the user's answers, and send them to the same agent as `ANSWERS:` (numbered to match). Repeat, at most five rounds, then ask the user how to proceed.
   - `BLOCKED`: show the reason, stop, and ask the user how to proceed.
   - `DONE`: check that every path in `OUTPUT` exists, then continue.
3. Analyze and review end `DONE` with a `Result:` line in `REPORT`; act on that line, not on `STATUS`. On `FAIL`, show the Blockers and route each by its fix owner:
   - analysis: `plan`, `tasks` or `contract` to `spec-planner`; `spec` to the user;
   - review: `implementation` to `spec-implementer`; `tests` to `spec-test-writer`, then to `spec-implementer` to re-verify; `plan` or `spec` to the user.
     Send the findings as `FINDINGS:`. Then start a fresh analyzer or reviewer (a new agent, not the old one). At most two loops, then ask the user. When the user changes the spec or plan, restart from the earliest stage that change affects.
4. After tests: show the user what was written and how the tests fail, and ask whether to proceed to implementation (it is user-triggered). If the user wants test changes, send them to `spec-test-writer` as `ANSWERS:`. When the user confirms, make one commit containing only the files listed in the test writer's `OUTPUT`, with the message `tests: <branch>`, and keep its hash.
5. After a review that passes: show any Warnings and ask the user which, if any, to send to `spec-implementer` as `FINDINGS:` (then re-review). Do not loop on Warnings without the user's say.
6. At the end, summarize what each stage produced, the review result and the state of the branch.

## Resuming

Start at the first stage whose output is missing in `specs/<branch>/`:

- no `spec.md`: specify; a `[NEEDS CLARIFICATION]` marker left: clarify;
- no `plan.md` or `tasks.md`: plan; otherwise analyze (analysis leaves no file, so always run it before tests);
- some `TT-nn` ID from `tasks.md` has no test (search for the ID): tests; all tests present and tasks unchecked: confirm, then implement;
- all tasks checked: review.
  Find the tests checkpoint with `git log --grep "^tests: <branch>" -1 --format=%H`; if none exists, omit the `Tests checkpoint:` line.
