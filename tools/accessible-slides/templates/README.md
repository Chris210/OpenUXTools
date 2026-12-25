# EverySlide templates

Five accessible slide templates: Teaching, Meetings, Occasions, Company and Conference. Each has a light and a dark file, as `.pptx` and `.odp`. People download them from [everyslide.co.uk](https://everyslide.co.uk/resources/), so the finished files are kept in the [website repository](https://github.com/Chris210/everyslide-website), not here.

- `source/decks.py` holds the colours, layouts and starter slides.
- `source/kit.py` turns them into PowerPoint files.
- `source/odp.py` makes the `.odp` files with LibreOffice and repairs what it loses.
- `source/check.mjs` runs every EverySlide check at level AAA.
- `README.txt` and `LICENSE.txt` go into the download.

## Build

You need Python 3 with `python-pptx`, `segno` and `Pillow`, LibreOffice, and Node.js 22.

```sh
source/build.sh <path to everyslide-templates.zip>
```

## Licence

The templates are **not** under the licences used in the rest of this repository. They are © 2026 Christopher J. Parker, CC BY-NC 4.0, with an extra permission to present with them at work, in paid teaching and at paid events. See [LICENSE.txt](LICENSE.txt). That covers the slide designs and sample text in `source/decks.py` and the files built from them. The scripts are GPL 3.0 or later, like the rest of the code.

## Sources

- Wada, S. *A Dictionary of Color Combinations*. Seigensha. Combinations 151, 207, 84, 221 and 268. Screen values from [Matt DesLauriers' dataset](https://github.com/mattdesl/dictionary-of-colour-combinations) (MIT).
- W3C (2023) [Web Content Accessibility Guidelines 2.2](https://www.w3.org/TR/WCAG22/).
- British Dyslexia Association (2023) Dyslexia Style Guide.
