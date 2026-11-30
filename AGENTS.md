# Publishing

- Deploy to Netlify only when the user explicitly requests a release.
- Never deploy for a UI change, screenshot, preview, or routine verification.
- Commits and pushes are authorized during normal work. This authorization does not include creating releases or deploying.
- Create a release only when the user explicitly requests one.
- Verify UI changes using a local development or preview server.

## UI screenshots

- Use an isolated headless browser for local screenshots; do not attach to the user's interactive browser unless the task needs that session.
- Give navigation and capture explicit timeouts. After a failure, inspect the error before retrying; do not repeat a failing capture path indefinitely.
- Save each successful screenshot immediately and verify the image before replacing README assets.
- Screenshot updates do not require rerunning the full test suite or deploying the site.

## Language

- Write documentation, code comments, and developer-facing messages in English.
- Keep localized UI copy in the i18n resources; Chinese text is appropriate only for localization data and tests that verify it.
