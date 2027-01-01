# Decisions

XkyMD follows the XKYRIVER conventions (`docs/CONVENTIONS.md` in the
`xkyriver.com` project). This file has what differs, and why.

| Date | Decision | Why |
| --- | --- | --- |
| 31/12/2026 | `Referrer-Policy: no-referrer`, stricter than the conventions | Notes show images from other websites, which should not learn where they are shown |
| 31/12/2026 | `form-action 'none'`, stricter than the conventions | No page submits a form |
| 31/12/2026 | The CSP allows `img-src https: blob:` and `connect-src` to the two Dropbox API hosts | Images in notes, from the web or from Dropbox; the notes themselves |
| 31/12/2026 | The landing page shows the app as a drawing in HTML, with made-up notes, not as screenshots | It stays sharp and small, and has nothing to redo when the app changes |
| 31/12/2026 | Settings are in the account menu, grouped by subject, without a page of their own. What needs more room opens in its own screen or window | There are few of them, and the note stays open behind |
| 01/01/2027 | **About** has two more links than the conventions: how it works, on the landing page, and the changelog. Before signing in it also has **Report a problem** | They were in the account menu, or there is no menu yet |
| 31/12/2026 | Signing out asks first; turning off offline reading or search, or changing folder, does not | They only delete copies, which come back from Dropbox. The menu says how long they are kept |
| 31/12/2026 | Built files stay in `/assets/`, with `r2` in their names | Up to 0.6.0 browsers kept them for a year; the service worker and older open apps look for `/assets/` |
| 31/12/2026 | Problem reports go by email | XkyMD has no server |
