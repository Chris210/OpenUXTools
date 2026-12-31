# EverySlide for the web

EverySlide for the web checks a PowerPoint deck against WCAG 2.2, fixes what it can, and gives you a new copy to download. It runs in the browser. The deck never leaves your device: there is no upload, account or tracking.

Use it at **[everyslide.co.uk/check](https://everyslide.co.uk/check/)**.

## What it does

1. **Say who the deck is for, then open it.** The answer picks a [preset](../accessible-slides/README.md#presets), such as Dyslexia. The page opens .pptx, .ppsx and .potx files, and the original is never changed.
2. **Choose fixes.** The page shows the fixes the deck needs. **Show all changes** lists the rest. Turn any of them on or off, choose the WCAG level, font, text size, limits and background colour, or change who the deck is for and where they will use it. **Skip to Download** goes straight to step 7.
3. **Describe images** that have no alternative text, or mark them as decorative. Charts and equations come with a draft made from their own data.
4. **Caption videos.** Type captions beside the video as it plays, or choose a .vtt or .srt file. They are saved with the video.
5. **Add missing slide titles.**
6. **Check the reading order**, and move items that are out of place.
7. **See each slide before and after**, starting with the one that changed most, or pick a slide. Choose a change from the list to outline it on the After slide, undo it, tick it as checked, or edit its speaking prompts. Some items offer more: a plain panel behind words on a picture, a label repeated in each row it covers, or a name for each table column that has none.
8. **Download** the fixed copy, an accessibility report (HTML) and a list of issues (CSV).

**Several profiles at once.** Before you download, tick anyone else the deck is for. Each profile gets its own copy, and they download together as one ZIP file.

- Every copy gets your image descriptions, speaking prompts, captions, titles, table headings, reading order, font, WCAG level, undone changes and any panels or repeated labels you chose.
- Fixes you turned on or off yourself, and items you ticked as checked, count only for the profile chosen in step 1 or 2. The before and after pictures show that profile too.
- Copies that come to 4 GB or more together are downloaded one at a time.

While you check images, titles and reading order, the page shows the slide in question. Select the picture to see it larger.

## What it does not do

- It does not find pictures of text, describe photos, draft table headings or write captions from speech. All four need Apple software in the Mac app. The report lists pictures of text as a check that was not made.
- Its slide pictures are drawn in the browser, so they are close to PowerPoint's but not the same. Look at the new copy in PowerPoint before you teach with it.
- It opens .pptx, .ppsx and .potx only, and always saves .pptx. The Mac app also opens Keynote, PDF and older PowerPoint files, some through extra software.
- It cannot confirm that a description is right or that a reading order makes sense. Those need a person.
- A clean result is not proof of conformance with WCAG.

## One engine for the Mac and the web

**Every time the desktop engine is enhanced, the web version gets the enhancement too.**

There is no second copy of the engine. The page imports the source in [`tools/accessible-slides/engine/src`](../accessible-slides/engine/src), which is also what the Mac app is built from. A new fix or check therefore reaches both.

Some changes also need a decision about the page. `OPTION_USE` in [`src/model.ts`](src/model.ts) lists every option the engine accepts and how the page uses it. When the engine gains an option, `npm run typecheck` fails until someone adds it there. New fixes and checks need no such step: the page builds its list from the engine's catalogue.

The engine runs in a Web Worker, so the page stays responsive during a large deck.

## Large decks

Decks can be up to 4 GB. Pictures, video and sound are nearly all of a large file, and the engine never needs them. So [`src/deck-file.ts`](src/deck-file.ts) gives the engine the deck with those parts empty, then puts them back from the original file. The Mac app does the same.

A deck over 100 MB is not copied into memory. The page reads it from the disk as it goes, and asks for it again if the file has changed since it was added.

## Slide pictures

[`src/slide.ts`](src/slide.ts) draws the slides in the browser with [`@aiden0z/pptx-renderer`](https://github.com/aiden0z/pptx-renderer) (Apache 2.0). Browsers can't draw a PowerPoint slide themselves, and sending the deck to a server to be drawn would break the promise that it never leaves the device.

The library is given a deck with only the one slide in it. It is larger than the rest of the page, so it is loaded only when a slide is about to be shown. The page's security policy stops it, like everything else here, from contacting another site.

The pictures are close, but they are not PowerPoint's own. Fonts missing from the device are replaced, and effects, charts and diagrams can look different. Videos show their still picture.

## Link preview

`public/share.png` (1200 × 630) is the picture that messages and social posts show with a link to the page. `index.html` names it by its full address. Make a new one if the Choose fixes screen changes much.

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

## How it is published

The page lives in the [EverySlide website repository](https://github.com/Chris210/everyslide-website), not on the Open UX Tools site. That is why `openuxtools.web` is `false` in [`package.json`](package.json).

Once a day, a workflow there builds this tool from `main`, runs its checks and publishes the result if it has changed. To publish sooner, run **Update the web version** from that repository's Actions tab. So anything merged to `main` here, including an engine change, goes live within a day.

## Design notes

- Interactions follow the [interaction patterns](../../docs/interaction-patterns.md). Search expand is left out: the longest list has fewer than 25 rows, and the browser's own find command searches it.
- Colours, type and timings come from [`packages/common`](../../packages/common).

## Sources

The checks and fixes are the engine's. Their published sources are cited in the [EverySlide README](../accessible-slides/README.md).

## Licence

Code: [GPL 3.0](LICENSE). Documentation and design assets: CC BY 4.0.

The icons in `src/icons.ts` are from [Lucide](https://lucide.dev), some of which derive from Feather. Their notices are in [LICENSE-ICONS](LICENSE-ICONS). The build puts every third-party notice in `licences.txt`, which the page links to.
