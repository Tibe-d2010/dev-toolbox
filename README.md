# Dev Toolbox

A small, private toolbox for developers. It converts and cleans up text in your browser:
JSON to CSV, CSV to JSON, JSON format, Base64, URL, JWT and Unix timestamps.

Everything runs in the page. Nothing you paste leaves your browser. There is no backend, no
account, no tracking, no ads and no external request of any kind.

New to these tools? Open the plain-language guide in [`guide.html`](guide.html). It explains
the private-by-design promise, how to use any tool, each tool with a small real example, and
common questions. On the live site it is at
<https://tibe-d2010.github.io/dev-toolbox/guide.html>.

## The tools

| # | Tool | What it does |
|---|------|--------------|
| 1 | JSON to CSV | Turns one object or an array of objects into CSV. Nested objects use dot keys (`contact.email`). Arrays are written as JSON text in one cell. Pick the delimiter (comma, semicolon, pipe, tab) and turn the header row on or off. |
| 2 | CSV to JSON | Uses the first row as the header. Handles quoted fields, commas and line breaks inside quotes, and doubled quotes (`""`). Every value becomes a string. |
| 3 | JSON format / minify | Checks the JSON and prints it pretty (2 or 4 spaces) or on one line. Bad input gets an error with the line and column. |
| 4 | Base64 | Encode and decode UTF-8 text. Accents, CJK text and emoji round trip safely. Decode accepts standard and URL-safe base64. |
| 5 | URL | Percent-encode and decode text. A `+` stays a `+`. |
| 6 | JWT decode | Shows the header, payload and raw signature. It is marked "decoded, not verified" because the signature is never checked. |
| 7 | Timestamp | Unix timestamp to UTC and local date, and date back to a Unix timestamp. Small numbers are seconds, 13-digit numbers are milliseconds. |

Every tool has live output, a **Run** button, a **Copy** button with a short "Copied"
confirmation, an **Example** button and a **Clear** button. Errors are written in plain words.
The **How it works** guide (`guide.html`) is linked from the header and footer of the tools
page, and links back to the tools. It has one short section per tool with a real example,
plus a small FAQ.

Keyboard shortcuts:

- `Ctrl`/`Cmd` + `Enter`: run the open tool now.
- `Ctrl`/`Cmd` + `Shift` + `C`: copy the output.
- `1` to `7`: switch tools. This works when focus is not in a text box. Hold `Alt` to use it anywhere.
- `Esc`: clear the open tool.
- Arrow keys, `Home` and `End` move between tabs when a tab has focus.

The page remembers the open tool and the dark/light theme in `localStorage`. It stores nothing
else. Dark mode is the default. It works on desktop and on phone widths.

## The privacy promise

**Nothing you paste leaves this browser.** This is not only a policy, it is enforced by the page:

- `index.html` has a `Content-Security-Policy` meta tag:
  `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'none'; connect-src 'none'; base-uri 'none'; form-action 'none'`.
  The browser itself refuses every network connection, including `fetch`, `XMLHttpRequest`,
  WebSocket, beacons and external scripts, fonts, styles or images.
- There are no external scripts, fonts, images or analytics. The only files loaded are in this repo.
- The only stored data is the theme and the open tool, kept in `localStorage` on your own device.

If a future change adds an external request, the browser will block it and the console will show
a CSP error. Keep it that way.

## Search engine setup

- `index.html` and `guide.html` each have a descriptive `<title>`, a meta description, a
  canonical link, and Open Graph and Twitter card tags for shared links.
- `index.html` has JSON-LD structured data (`WebApplication`, free, runs in the browser) and a
  static list of the seven tools with real headings and descriptions. Each tool tab also has
  its own heading and short description in the page.
- `og-image.png` is a 1200 x 630 preview image for shared links. Search engines and chat apps
  fetch it from its own URL; the pages themselves never load it.
- `robots.txt` allows all crawlers and points to `sitemap.xml`, which lists both live URLs.
- `tests/seo.test.js` checks the titles, descriptions, canonical links, preview tags, JSON-LD,
  tool list, `robots.txt` and `sitemap.xml`.

The live sitemap is <https://tibe-d2010.github.io/dev-toolbox/sitemap.xml>. If the site ever
moves to a new address, update the canonical and Open Graph URLs, `robots.txt` and `sitemap.xml`.

## Run it locally

There is no build step. Pick one of these:

1. **Open the file:** download or clone the repo and double-click `index.html`. It works offline.
2. **Use a local server** (nice for phone testing on the same Wi-Fi):

   ```sh
   python3 -m http.server 8080
   ```

   Then open <http://localhost:8080>.

Any static file server works. `npm start` runs the Python command above if you have `npm`.

## Run the tests

Tests use Node's built-in test runner. You need Node 18 or newer. There are no dependencies.

```sh
node --test
```

or

```sh
npm test
```

Each tool has its own test file in `tests/` and its own pure function in `src/core.js`.
`src/core.js` has no DOM code, so the same file runs in the browser and in Node.

## Deploy to GitHub Pages (free)

1. Create a new repository on GitHub, for example `dev-toolbox`, and push this project to it:

   ```sh
   git init
   git add .
   git commit -m "Initial version of Dev Toolbox"
   git branch -M main
   git remote add origin https://github.com/YOUR_GITHUB_USERNAME/dev-toolbox.git
   git push -u origin main
   ```

2. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. That is all. The workflow in `.github/workflows/pages.yml` runs the tests on every push to
   `main`, then publishes the site. The first run takes a minute or two.
4. Your site is at `https://YOUR_GITHUB_USERNAME.github.io/dev-toolbox/`.

Before or after the first deploy, replace `YOUR_GITHUB_USERNAME` in `index.html` (the footer link)
with your GitHub name.

Prefer no Actions? You can delete `.github/` and use **Settings → Pages → Deploy from a branch**
with the `main` branch and the `/ (root)` folder. The site is just static files.

## Project layout

```
index.html                  The tools page: header, privacy line, tabs, tool list, about, footer, CSP meta tag
guide.html                  Plain-language guide: what it is, how to use any tool, each tool, FAQ
styles.css                  Dark default theme, light theme, responsive layout (tools + guide)
favicon.svg                 Small local icon (no external image)
og-image.png                1200 x 630 preview image for shared links (Open Graph, Twitter)
robots.txt                  Allows all crawlers and points to the sitemap
sitemap.xml                 Lists the live tools page and guide page
src/core.js                 Pure functions for every tool (browser + Node, no dependencies)
src/app.js                  Tabs, panels, buttons, copy, theme and keyboard shortcuts
src/guide.js                Theme memory and theme button for the guide page (about 60 lines)
tests/*.test.js             One test file per tool, run with `node --test`
.github/workflows/pages.yml Test and deploy to GitHub Pages
LICENSE                     MIT
```

## Add a tool later

1. Write a pure function in `src/core.js` that returns `{ ok: true, output }` or `{ ok: false, error }`.
2. Add a test file in `tests/`.
3. Add one entry to the `TOOLS` list in `src/app.js`: id, tab label, title, hint, options, example
   and run. The tab, panel, buttons and shortcuts are created for you. Update the `1`–`7` hint text
   and `guide.html` if you go past seven tools.

## License

MIT. See [LICENSE](LICENSE).
