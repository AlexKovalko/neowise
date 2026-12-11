# TASK

Source: `README.md`. Criteria derived only from README — no scope expansion.

## Acceptance criteria

### Backend — `POST /api/triage`

- [ ] Accept JSON body with field `text` that is a non-empty string.
- [ ] On empty `text`, missing `text`, non-string `text`, or malformed JSON: respond HTTP **400** with body `{"status":"invalid_input"}`.
- [ ] On successful model response: respond HTTP **200** with `{"status":"ready","topic":"…","draft":"…"}`.
  - `topic` must be one of: `delivery`, `pricing`, `other`.
  - `draft` must be a non-empty string.
- [ ] On model timeout, model error, or unsuitable model response: respond HTTP **200** with `{"status":"manual_review","topic":null,"draft":null}`.
- [ ] Model wait must be limited to **300 ms**.
- [ ] Keep the provided mock AI simulator behavior unchanged (markers `[timeout]`, `[error]`, `[bad-json]`, `[bad-topic]`, `[empty-draft]` for failure scenarios; ordinary text for success).

### Frontend — triage UI

- [ ] On success (`ready`): show the topic and the draft on the page.
- [ ] On `manual_review`: show a clear message for the manager and clear any previous draft.

### Tests / process

- [ ] At least one executable automated test covering failure-path behavior (model failure / timeout / bad response → `manual_review`).
- [ ] Document how to run the test(s) (suite runnable via project test command).

## Notes

- Criteria must stay faithful to README — no silent scope expansion.
- When this file changes, tester must adapt the suite to these criteria (rewrite/delete obsolete cases), not to the current code.
- Local check: simulator accepts any ordinary text; failure markers listed above trigger failure paths.
