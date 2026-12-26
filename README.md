# Study planner

A mobile web app (PWA) for subjects, tasks and deadlines. Author: Nurlan Askarli.

## Run it on a computer

The app must be opened through a local server, not by double-clicking `index.html`.

    cd study-planner
    python -m http.server 8000

Open http://localhost:8000 in a browser.

## Install it on a phone

Installing and offline mode need HTTPS. GitHub Pages is a free way to get it:

1. Upload the contents of this folder to a public GitHub repository.
2. Open Settings > Pages and publish from the `main` branch.
3. Open the new address on the phone.
4. Choose "Install app" or "Add to Home screen" in the browser menu.

## Files

| File | Purpose |
|---|---|
| `index.html`, `style.css` | Page and look |
| `app.js` | Screen: drawing and user actions |
| `logic.js` | Rules: dates, groups, filters, backup check |
| `db.js` | Storage in IndexedDB |
| `sw.js`, `manifest.webmanifest` | Offline mode and installation |
| `logic.test.js` | Tests, run with `npm test` (Node.js 20 or newer) |

The Figtree font is used under the SIL Open Font License, see `LICENSE.txt`.
