<!-- Keep this pull request to one bug or feature, opened against `dev` (or `hotfix` for a hotfix). -->

## What this changes

<!-- What someone will actually see, in plain language. One or two sentences is fine. -->

<!-- "Fixes #123" closes that issue when this is merged. For an issue in another repository:
     Fixes AstraRocket/engine-astra#123 -->
Fixes #

## Why

<!-- What caused the problem, or what the change adds. -->

## How

<!-- How you fixed or built it. -->

## Testing

<!-- What you ran, and what you tried by hand. For a changed number, what desktop OpenRocket gives. -->

## What isn't tested yet

<!-- What you didn't or couldn't test. "Nothing" is a fine answer. -->

---

- [ ] `npm run check` passes in `web/`
- [ ] I tried the change in the browser
- [ ] Logic I touched under `web/src/services` or `web/src/engine` has tests
- [ ] Text shown on screen is in `web/src/i18n/locales/`, with every new key in all ten locale files
- [ ] An engine change is released in its own repository, and `web/package.json` points at the release
- [ ] `CHANGELOG.md`, the Help site (with its Spanish copy) and any other document this affects are updated
