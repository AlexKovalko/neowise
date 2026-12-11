# TEST REPORT

| Field | Value |
|-------|-------|
| Command | `node --test` |
| When | 2026-12-11 |
| Pass | 15 |
| Fail | 0 |
| Suites | 5 |
| Duration | ~2489 ms |

## Result

**All green.** Harness can stop — no fail→fix cycle needed.

## Failing tests

None.

## Coverage vs TASK

| Zone | Cases exercised |
|------|-----------------|
| Backend | Invalid input → 400 `invalid_input` (empty / missing / non-string / whitespace / malformed JSON); success → 200 `ready` with allowed topic + non-empty draft; model failure markers → 200 `manual_review` (`[error]`, `[timeout]` ≤300ms, `[bad-json]`, `[bad-topic]`, `[empty-draft]`) |
| Frontend | Page has input + live result region; `ready` shows topic + draft; `manual_review` shows manager message and clears previous draft |

## Ownership hints

N/A — no failures.
