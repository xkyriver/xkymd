# XkyMD

Browser-only, read-only viewer for Markdown and Obsidian notes in Dropbox.
Setup and architecture: `README.md`. Personal notes for this checkout, if
any, are in `CLAUDE.local.md` (not in git).

XkyMD follows the conventions of all XKYRIVER apps: `docs/CONVENTIONS.md` in
the `xkyriver.com` project, next to this one. What differs here, and why, is in
`docs/DECISIONS.md`.

## Principles

- Read-only. The Dropbox scopes are `account_info.read`,
  `files.metadata.read`, `files.content.read`; do not add write scopes
  without the owner's decision (editing is a planned later phase, and must
  upload with `mode: update` and the file's `rev` to avoid overwriting).
- No server. Static site; only the browser and Dropbox see notes.
- The user chooses the root (one folder or the whole Dropbox) after
  signing in. Dropbox cannot scope a token to a folder, so the app
  enforces it: every file request goes through `DropboxSource.inside()`.
  Keep that check central; never bypass it for convenience.
- The page holds a Dropbox token: every rendered note goes through
  `sanitize()` (`src/lib/markdown/dom.ts`), and the CSP in `public/_headers`
  stays strict (no third-party scripts, CDNs or analytics).

## Stack

TypeScript, Vite, Svelte 5, Vitest. Notes come from a `Source`
(`src/lib/source.ts`): `DropboxSource` or the built-in `DemoSource`
(open `/app/?demo`). Tests use the demo vault, never real Dropbox.

The landing page is `/` (English) and `/pt/` (Portuguese); the app is `/app/`. The app's UI
is English or European Portuguese ("tu"): write UI text in English inside
`t()`/`plural()` and add it to `src/lib/i18n/pt.ts` (a test checks).

## Development

`npm run dev` must stay on port 5174 (registered redirect URI
`http://localhost:5174/app/`). Needs
`.env.local` with `VITE_DROPBOX_APP_KEY` for real sign-in.

## Conventions

- Code, comments, commit messages, docs: English. UI text and the landing
  page: English and pt-PT ("tu").
- Keep dependencies few and small.
- Landing, privacy and terms pages exist in both languages; change both, and
  the privacy pages whenever the app changes what it keeps or sends.
- Errors go through `noteProblem()` (`src/lib/report.ts`); a problem report
  never has names, content or the text of errors.
- Each release raises the version in `package.json` and has an entry in
  `CHANGELOG.md` and, unless it is a patch, in `src/lib/news.ts` (README, "Versions and updates").
- The owner deploys (`npm run deploy`); ask before any push or deploy.
