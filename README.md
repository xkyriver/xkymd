# XkyMD

Read Markdown notes from Dropbox in the browser, with Obsidian links,
embeds, callouts, tags and front matter. Static site, no server: the
browser talks to Dropbox directly, with read-only permissions.

Live at https://xkymd.xkyriver.com, with a demo vault at
https://xkymd.xkyriver.com/app/?demo (no sign-in needed).

## Run it

```bash
npm install
cp .env.example .env.local   # then fill in VITE_DROPBOX_APP_KEY
npm run dev                  # http://localhost:5174
```

The landing page is at `/` and the app at `/app/`. Without an app key, open
<http://localhost:5174/app/?demo> to use the demo vault built into the app.

## Create the Dropbox app (once)

1. <https://www.dropbox.com/developers/apps> → **Create app**.
2. **Scoped access**, then **Full Dropbox** (an "App folder" app only sees
   `/Apps/<name>`, not an existing folder such as `/PKM`; which folder the
   app opens is chosen in the app, see below).
3. Name it, for example `XkyMD`.
4. **Permissions** tab: tick `account_info.read`, `files.metadata.read`,
   `files.content.read`, then **Submit**. Nothing else: the app is read-only
   by design.
5. **Settings** tab:
   - **Redirect URIs**: add `http://localhost:5174/app/` and, when it is
     deployed, `https://xkymd.xkyriver.com/app/` (the app's page, not the
     landing page).
   - **Allow public clients (Implicit Grant & PKCE)**: Allow.
   - Copy the **App key** into `.env.local` as `VITE_DROPBOX_APP_KEY`.
     The app key is not a secret; there is no app secret in this project.

The app stays in development status: fine for personal use, no review by
Dropbox needed.

## What the app may open

After the first sign-in, the user chooses what XkyMD opens: **one folder**
(for example `/PKM`) or **the whole Dropbox**. The choice is kept per
Dropbox account in the browser (`xkymd.root.<account id>`) and can be
changed in the account menu (**Change folder**).

Dropbox cannot limit a token to one folder (a "Full Dropbox" app can read
everything), so the folder limit is enforced by the app:

- the listing, the tree, search and link resolution only cover the folder;
- links that point outside it show as not found;
- every file download or link request is checked against the folder before
  it reaches Dropbox (`DropboxSource.inside()` in `src/lib/dropbox/api.ts`).

The only call not limited to the folder is the folder picker itself, which
lists folder names so the user can choose.

## Long notes

Notes fold by heading, like Obsidian: each heading with what follows it,
down to the next heading of the same or a higher level, is a section that
opens and closes, nested for deeper headings. A toolbar above the note
folds everything, unfolds everything, or shows a number of levels. Code
blocks longer than 25 lines show their first lines and a button for the rest.

- In the account menu, **Open notes folded** chooses when notes open
  folded: long notes only (more than 150 lines, the default), always or never.
- Once you fold or unfold something in a note, the app remembers its open
  sections in this browser (the last 300 notes).
- Opening a heading (from the outline, a `[[Note#Heading]]` link or the
  address) unfolds the sections that hold it. Ctrl+F also finds text in
  folded sections; Chrome unfolds the section with the match.

## Reading offline

`public/sw.js` keeps the app's own files, so `/app/` opens without a
connection. It is registered in production builds only and never sees notes.

Notes are kept only when the user turns on **Keep opened notes to read
offline** in the account menu (`src/lib/offline.ts`): the notes and images
they open from then on, plus their recent notes, go to IndexedDB. The least
recently opened are dropped above 500 files or 200 MB; files over 20 MB are
not kept. Everything is deleted when they turn it off, change folder or sign
out, and when Dropbox ends the session.

## Searching inside notes

Dropbox does the search by default, but with Dropbox Basic it only looks at
file names, and it knows nothing about tags. With **Search inside notes in
this browser** on (account menu, `src/lib/texts.svelte.ts`), the app downloads
the text of every note under the root, one request per note and eight at a time,
keeps it in IndexedDB and searches it there. Each sync downloads only the notes
that changed. It also works offline. The texts are deleted when the user turns
it off, changes folder or signs out, and when Dropbox ends the session.

## Versions and updates

The version is the one in `package.json`; the account menu and its **About** window
show it, with a link to `CHANGELOG.md`. For each release:

1. describe it in `CHANGELOG.md` and, for what people notice, in
   `src/lib/news.ts` in both languages (not for a patch version), and set the version with
   `npm version <x.y.z> --no-git-tag-version` (a test checks that they match);
2. commit and push to `main`;
3. `npm run deploy`. It refuses a version that is not higher than the one on
   the site, or work that is not on GitHub, and after publishing it tags the
   commit `v<x.y.z>` (signed);
4. `git push origin v<x.y.z>`.

The build writes `/version.json` with the version and the commit. An open app
reads it when it starts, when the user comes back to it and every hour
(`src/lib/update.svelte.ts`). If the site has a newer one, and its files
already answer, it shows a notice with **Update**, which reloads the page, and
**Not now**. It never reloads on its own.

After an update the app says that there is something new (`src/lib/news.ts`,
`src/ui/WhatsNew.svelte`), until the user opens or closes the notice. It opens
only the news of the versions after the last one seen, kept as
`xkymd.newsSeen`; the account menu has the whole list. Someone who opens the
app for the first time sees no notice, and someone with no version kept sees
the news of the current one. A patch version says nothing.

A deploy takes about a minute to reach every Cloudflare server. Until then the
app may fail to open, and reloading solves it: missing files answer 404 and
`public/_headers` makes the browser check the built files on every visit.

## Problem reports

**Report a problem** (`src/ui/Report.svelte`, `src/lib/report.ts`) prepares an
email to `support@xkymd.xkyriver.com` that the user sends. The technical
details have the kind and time of recent errors, never their text, which could
name a note or a folder.

## Language

The app speaks English or European Portuguese (informal "tu"). It follows
the browser at first; the choice is in the account menu and on the sign-in
card, kept as `xkymd.lang`. Text is written in English in the code, inside
`t()` or `plural()` (`src/lib/i18n/index.svelte.ts`), and translated in
`src/lib/i18n/pt.ts`, keyed by the English text. A test fails when a string
has no translation, a translation is left over, or the `{placeholders}`
differ.

## Landing page, privacy, terms and share card

The landing page is in English at `/` (`index.html`) and in Portuguese at
`/pt/` (`pt/index.html`), with `src/landing/landing.css`. Someone signed in
still sees it; **Open app** takes them in. `public/landing-redirect.js`
sends a device in Portuguese from `/` to `/pt/`, unless it chose English;
the EN/PT links store the choice as `xkymd.lang`, the same key as the app,
so the landing page and the app keep one language per device. `/pt/` never
redirects, so a shared `/pt/` link stays in Portuguese. Change both pages
together.

The share cards (`public/og.png` and `public/og-pt.png`, 1200x630, used by
the `og:` and `twitter:` tags) are drawn in `scripts/og/og-en.html` and
`og-pt.html` and rendered with `scripts/og/render.sh` (headless Chrome or
Chromium). Render them again after changing the title or colours.

The privacy policy and the terms are in `privacy/`, `terms/` and the same
folders under `pt/`. Update them, with their date, in the same version that
changes what the app keeps or sends.

## Settings

| Variable | Meaning |
| --- | --- |
| `VITE_DROPBOX_APP_KEY` | Dropbox app key (required for real sign-in) |
| `XKYMD_CONTROLLER` | Full name of who answers for the data, shown on the privacy pages (required to publish) |

## How it works

- Sign-in: OAuth 2 code flow with PKCE, refresh token kept in
  `localStorage` (`src/lib/dropbox/auth.ts`).
- Listing: one recursive `files/list_folder` of the chosen folder, cached in
  IndexedDB; later visits fetch only the changes with the saved cursor
  (`src/lib/app.svelte.ts`, `src/lib/cache.ts`).
- Links: `[[wikilinks]]` resolve like Obsidian (same vault, same folder
  first, then shortest path); Markdown links try relative to the note, then
  to the vault, then by name (`src/lib/vault/index.ts`).
- Rendering: markdown-it plus small rules for wikilinks, embeds and tags,
  highlight.js for code, DOMPurify before anything reaches the page
  (`src/lib/markdown/`).
- Images in notes are downloaded when they come near the screen, kept in memory
  up to 64 MB (`src/lib/images.ts`) and shown as `blob:` URLs, so the CSP in
  `public/_headers` only allows the two Dropbox API hosts.

## Commands

GitHub Actions runs the type check, the tests and the build on every push and
pull request (`.github/workflows/ci.yml`). It has no secrets and does not deploy.

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on port 5174 (the registered redirect URI is `/app/`) |
| `npm test` | Unit tests (Vitest, jsdom) |
| `npm run check` | Type check (svelte-check, tsc) |
| `npm run build` | Static build in `dist/` |
| `npm run deploy` | Check, test, build, deploy to Cloudflare (`wrangler.jsonc`) and tag the version |

## Host your own copy

The site is static, so any static host works; `npm run build` writes it to
`dist/`.

1. Create your own Dropbox app (see above), with your site's
   `https://<your domain>/app/` as a redirect URI, and put its key in
   `.env.local` before building.
2. Serve the headers in `public/_headers` (Cloudflare reads that file; on
   other hosts, set the same `Content-Security-Policy` and other headers).
   The CSP matters: the page holds a Dropbox token. The app uses hash
   routes, so no server rewrites are needed.
3. Replace the addresses `support@` and `privacy@xkymd.xkyriver.com`, and
   check that the privacy and terms pages are true for your copy.
4. On Cloudflare Workers, change `name` and the domain under `routes` in
   `wrangler.jsonc`, then run `npm run deploy`.

## License

XkyMD is free software under the [GNU Affero General Public License,
version 3](LICENSE) (AGPL-3.0-only). If you run a modified version for other
people, for example on your own website, you must offer them its source
code under the same license.

The picture of xkyriver (`src/ui/xkyriver.webp`) is not covered by that license:
it may not be reused without permission. Replace it in your own version.
