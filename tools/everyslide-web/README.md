# EverySlide for the web

EverySlide for the web checks a PowerPoint deck against WCAG 2.2, fixes what it can, and gives you a new copy to download. It runs in the browser. The deck never leaves your device: there is no upload, account or tracking.

> **Not published yet.** `openuxtools.web` is `false` in `package.json`, so merging to `main` does not put this tool on GitHub Pages. See [Publish it](#publish-it).

## What it does

1. **Open a .pptx deck.** The original file is never changed.
2. **Choose fixes.** Turn the visual and neurodivergent fixes on or off.
3. **Describe images** that have no alternative text, or mark them as decorative.
4. **Add missing slide titles.**
5. **Check the reading order**, and move items that are out of place.
6. **Download** the fixed copy, an accessibility report (HTML) and a list of issues (CSV).

## What it does not do

- It does not find pictures of text or draft image descriptions. Both need Apple software in the Mac app. The report lists pictures of text as a check that was not made.
- It does not draw the slides, so look at the layout of the new copy in PowerPoint before you teach with it.
- It opens .pptx only. The Mac app also opens Keynote, PDF and older PowerPoint files, some through extra software.
- It cannot confirm that a description is right or that a reading order makes sense. Those need a person.
- A clean result is not proof of conformance with WCAG.

## One engine for the Mac and the web

**Every time the desktop engine is enhanced, the web version gets the enhancement too.**

There is no second copy of the engine. The page imports the source in [`tools/accessible-slides/engine/src`](../accessible-slides/engine/src), which is also what the Mac app is built from. A new fix or check therefore reaches both.

Some changes also need a decision about the page. `OPTION_USE` in [`src/model.ts`](src/model.ts) lists every option the engine accepts and how the page uses it. When the engine gains an option, `npm run typecheck` fails until someone adds it there. New fixes and checks need no such step: the page builds its list from the engine's catalogue.

The engine runs in a Web Worker, so the page stays responsive during a large deck.

## Run and test it

From the repository root:

```bash
npm ci
npm run dev --workspace tools/everyslide-web
npm test --workspace tools/everyslide-web
npm run typecheck --workspace tools/everyslide-web
```

Tested on 26 December 2026 with a 13-slide sample deck, from opening the deck to downloading the copy:

| Browser | Result |
| --- | --- |
| Chromium, at desktop, tablet and phone sizes | Passed |
| Firefox 162, desktop size | Passed |
| WebKitGTK 2.52.6, desktop size | Passed |

WebKitGTK uses Safari's engine, but it is not Safari. Safari on a Mac, a real iPhone and a screen reader have not been tested.

## Publish it

Remove `"web": false` from `openuxtools` in [`package.json`](package.json). The next merge to `main` then publishes it to GitHub Pages. Before doing so, update the EverySlide privacy notice and FAQ, which describe a Mac app only.

## Design notes

- Interactions follow the [interaction patterns](../../docs/interaction-patterns.md). Search expand is left out: the longest list has fewer than 25 rows, and the browser's own find command searches it.
- Colours, type and timings come from [`packages/common`](../../packages/common).

## Sources

The checks and fixes are the engine's. Their published sources are cited in the [EverySlide README](../accessible-slides/README.md).

## Licence

Code: [GPL 3.0](LICENSE). Documentation and design assets: CC BY 4.0.

The icons in `src/icons.ts` are from [Lucide](https://lucide.dev), some of which derive from Feather. Their notices follow.

<details>
<summary>Lucide and Feather licences</summary>

```text
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

</details>
