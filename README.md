# Open UX Tools

Free, open source tools for UX designers, researchers and educators. Every tool is free to use, inspect and change.

- **Runs anywhere.** Each tool works in any modern browser and installs as a Progressive Web App (PWA). Desktop versions for Windows, macOS and Linux are built from the same code with [Tauri](https://tauri.app).
- **Works offline.** Once opened, a tool keeps working without a connection.
- **Private by default.** Your data is processed on your device. There is no tracking, no analytics and no account.
- **Accessible.** Tools aim to meet WCAG 2.2 AA as a minimum, with dyslexia-friendly typography.

**Use the tools:** <https://chris210.github.io/OpenUXTools/>

## Tools

| Tool | Status | What it does |
| --- | --- | --- |
| [Accessible Slides](tools/accessible-slides/) | macOS app, beta | Checks a PowerPoint deck against WCAG 2.2 AA, applies neurodivergent-friendly changes and saves an accessible copy. |
| [Starter](tools/starter/) | Placeholder | Proves the shared foundation builds. Copy it to start a new tool. |

## How the repository is organised

```
OpenUXTools/
├── packages/common/     Shared design tokens, base styles, offline support, build settings
├── tools/<tool-name>/   One folder per tool (web app + desktop wrapper in src-tauri/)
├── site/                Landing page that lists every tool on GitHub Pages
├── scripts/             Build and quality-check scripts
└── .github/workflows/   Automatic checks, web deployment and desktop builds
```

Each tool has its own `README.md`, `LICENSE` and `CONTRIBUTING.md`.

## Running it on your own computer

You need [Node.js](https://nodejs.org) 22 or later.

```sh
npm install                                   # once, to download the build tools
npm run dev --workspace tools/starter         # open a tool at http://localhost:5173
npm run build:pages                           # build the whole website into dist/
npm run check                                 # type checks and colour contrast checks
```

Desktop builds also need [Rust and the Tauri prerequisites](https://tauri.app/start/prerequisites/):

```sh
npm run desktop:dev --workspace tools/starter     # run the desktop app
npm run desktop:build --workspace tools/starter   # build an installer
```

## Design and accessibility foundations

All tools share one token file, [`packages/common/src/tokens.css`](packages/common/src/tokens.css), so they look and behave like one family. Its choices draw on these published sources:

- **WCAG 2.2.** World Wide Web Consortium (2023) *Web Content Accessibility Guidelines (WCAG) 2.2*. W3C Recommendation. <https://www.w3.org/TR/WCAG22/>. Colour pairs are tested against SC 1.4.3 (contrast, minimum) and SC 1.4.11 (non-text contrast) by `npm run check:contrast`. Focus is always visible (SC 2.4.7), and controls are at least 44 px, well above the 24 px of SC 2.5.8 (target size, minimum).
- **Dyslexia-friendly text.** British Dyslexia Association (2023) *Dyslexia friendly style guide*. <https://www.bdadyslexia.org.uk/advice/employers/creating-a-dyslexia-friendly-workplace/dyslexia-friendly-style-guide>. The guide's advice is followed for sans-serif type, body text at 12 to 14 pt, about 16 to 19 px (18 px here), line spacing of at least 1.5 (1.6 here), left-aligned rather than justified text, off-white backgrounds, bold rather than italic emphasis, and line lengths of 60 to 70 characters.
- **Typeface.** Atkinson Hyperlegible Next, designed by the Braille Institute of America to maximise character recognition, released under the SIL Open Font License 1.1. See <https://fonts.adobe.com/fonts/atkinson-hyperlegible-next> and, for the original family, <https://github.com/googlefonts/atkinson-hyperlegible>.
- **User preferences.** Tools follow the system light or dark setting, reduced motion and Windows high contrast (forced colours), and let users choose a colour scheme. That choice is stored on the device only.

## Licences

- **Code** is licensed under the [GNU General Public License v3.0 or later](LICENSE).
- **Documentation and design assets** (including the design tokens, styles and icons) are licensed under [Creative Commons Attribution 4.0 International](LICENSE-DOCS).
- Third-party components keep their own licences: Vite, TypeScript and Tauri (MIT or Apache 2.0) and Atkinson Hyperlegible Next (SIL OFL 1.1).

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md).
