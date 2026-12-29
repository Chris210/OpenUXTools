# Open UX Tools

Free, open-source accessibility and inclusive-design tools for UX designers, researchers, educators and anyone creating digital content.

## EverySlide — free slide deck accessibility checker for Mac

EverySlide is a native macOS application that checks slide decks (PowerPoint, Keynote and OpenDocument) against WCAG 2.2 (level A, AA or AAA) and offers 23 neurodivergent-friendly changes. It helps improve contrast, reading order, slide structure and readability, then saves an improved copy alongside your original presentation.

**[Download EverySlide for Mac — free, with optional contributions](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=repo-readme)**

**[EverySlide website](https://everyslide.co.uk/)** · [EverySlide documentation](tools/accessible-slides/README.md) · [Accessibility guides](docs/accessibility/README.md) · [Release history](https://chris210.github.io/OpenUXTools/updates/every-slide/)

### What EverySlide can help with

- Improve contrast for text and slide elements.
- Repair supported reading-order, list, table-header and slide-title issues.
- Suggest image descriptions for human review using on-device Apple frameworks.
- Make changes that support dyslexic, autistic and ADHD readers, including more readable type, spacing and reduced motion.
- Automatically apply supported fixes, or review each change and preview the result.
- Save a separate improved copy and optionally export a report of unresolved issues.

EverySlide runs locally on your Mac. It does not require an account and does not upload your slides. Optional Apple Intelligence features are disabled by default; the app can connect to GitHub to check for software updates.

### Example: improving a slide

| Original slide | Improved slide |
| --- | --- |
| Small, pale text on a busy background | More readable text and improved contrast |
| Instructions packed together | Clear hierarchy and spacing, using real list formatting where appropriate |
| No useful description of a diagram | Proposed description marked for human review |
| Unclear object reading order | Supported reading-order fixes, followed by manual verification |

This is an illustrative comparison. EverySlide does not rewrite your wording, and the exact changes depend on the original file.

### Requirements and limitations

- macOS 14 Sonoma or later.
- PowerPoint (.pptx) is the principal format. Keynote support requires Apple's Keynote app; LibreOffice enables additional supported formats.
- Review the [format and conversion limitations](tools/accessible-slides/README.md) before using Keynote, PDF or OpenDocument files.
- Automated checks do not establish WCAG conformance. Review flagged issues, check the exported deck and test with assistive technology.
- Windows and Linux versions are planned, not currently available.

### Practical accessibility guides

- [How to make PowerPoint presentations accessible](docs/accessibility/powerpoint-accessibility.md)
- [Accessible Keynote presentations on Mac](docs/accessibility/keynote-accessibility.md)
- [WCAG presentation accessibility checklist](docs/accessibility/wcag-presentation-checklist.md)
- [Dyslexia-friendly and neuroinclusive presentation design](docs/accessibility/neuroinclusive-presentations.md)
- [Creating accessible lecture slides](docs/accessibility/accessible-lecture-slides.md)
- [Choosing a presentation accessibility checker](docs/accessibility/choosing-an-accessibility-checker.md)

### Research and citation

EverySlide draws on WCAG 2.2, the British Dyslexia Association style guide, W3C cognitive accessibility guidance and published research on inclusive design. The [detailed product documentation](tools/accessible-slides/README.md) distinguishes standards, research evidence and adjustable design defaults.

If you use EverySlide in research or teaching, cite:

Parker, C.J. (2026) *EverySlide: an open source macOS tool for making presentations accessible*. Open UX Tools.

See the [Loughborough University publications record](https://publications.lboro.ac.uk/publications/all/collated/dscp3.html) and [citation metadata](CITATION.cff).

## Other Open UX Tools

| Tool | Status | Purpose |
| --- | --- | --- |
| [EverySlide](tools/accessible-slides/) | Native macOS app | Presentation accessibility checks and supported fixes |
| [EverySlide for the web](tools/everyslide-web/) | Live at [everyslide.co.uk/check](https://everyslide.co.uk/check/) | The same checks and fixes in a browser |
| [Starter](tools/starter/) | Developer placeholder | Shared foundation for future tools; not an end-user product |

The reusable foundation supports browser-based and future desktop tools, with offline operation, local processing and accessibility as design goals. EverySlide is a native Mac app, with a web version that shares its engine.

**[Open UX Tools website](https://chris210.github.io/OpenUXTools/)**

## How the repository is organised

```
OpenUXTools/
├── packages/common/     Shared design tokens, base styles, offline support, build settings
├── tools/<tool-name>/   One folder per tool (native macOS or shared web/desktop foundation)
├── site/                Landing page that lists every tool on GitHub Pages
├── scripts/             Build and quality-check scripts
└── .github/workflows/   Automatic checks, web deployment and desktop builds
```

Each tool has its own `README.md`, `LICENSE` and `CONTRIBUTING.md`.

## Development: shared tool foundation

For building EverySlide from source, see its [macOS Xcode instructions](tools/accessible-slides/README.md#open-and-run-it-in-xcode).

For developing the shared foundation, you need [Node.js](https://nodejs.org) 22 or later.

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

The shared web foundation uses one token file, [`packages/common/src/tokens.css`](packages/common/src/tokens.css), so they look and behave like one family. Its choices draw on these published sources:

- **WCAG 2.2.** World Wide Web Consortium (2023) *Web Content Accessibility Guidelines (WCAG) 2.2*. W3C Recommendation. <https://www.w3.org/TR/WCAG22/>. Colour pairs are tested against SC 1.4.3 (contrast, minimum) and SC 1.4.11 (non-text contrast) by `npm run check:contrast`. Focus is always visible (SC 2.4.7), and controls are at least 44 px, well above the 24 px of SC 2.5.8 (target size, minimum).
- **Dyslexia-friendly text.** British Dyslexia Association (2023) *Dyslexia friendly style guide*. <https://www.bdadyslexia.org.uk/advice/employers/creating-a-dyslexia-friendly-workplace/dyslexia-friendly-style-guide>. The guide's advice is followed for sans-serif type, body text at 12 to 14 pt, about 16 to 19 px (18 px here), line spacing of at least 1.5 (1.6 here), left-aligned rather than justified text, off-white backgrounds, bold rather than italic emphasis, and line lengths of 60 to 70 characters.
- **Typeface.** Atkinson Hyperlegible Next, designed by the Braille Institute of America to maximise character recognition, released under the SIL Open Font License 1.1. See <https://fonts.adobe.com/fonts/atkinson-hyperlegible-next> and, for the original family, <https://github.com/googlefonts/atkinson-hyperlegible>.
- **User preferences.** The shared web foundation follows the system light or dark setting, reduced motion and Windows high contrast (forced colours), and lets users choose a colour scheme. That choice is stored on the device only.

## Licences

- **Code** is licensed under the [GNU General Public License v3.0 or later](LICENSE).
- **Documentation and design assets** (including the design tokens, styles and icons) are licensed under [Creative Commons Attribution 4.0 International](LICENSE-DOCS).
- Third-party components keep their own licences: Vite, TypeScript and Tauri (MIT or Apache 2.0) , Atkinson Hyperlegible Next and OpenDyslexic (SIL OFL 1.1).

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md).
