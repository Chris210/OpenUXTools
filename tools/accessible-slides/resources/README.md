# Accessible slide template and teaching deck

These are free resources from Accessible Slides. You can download, share and adapt them.

- **Template:** `template/accessible-slides-template`. Start a new deck from it and most accessibility choices are already made for you.
- **Teaching deck:** `teaching-deck/making-accessible-slide-decks`. A 44-slide talk on how to make slide decks accessible and inclusive. It follows its own rules, and every slide has speaker notes.

Creator: Dr Christopher J. Parker ([ORCID 0000-0002-3435-1883](https://orcid.org/0000-0002-3435-1883)).

## Formats

| Format | Template | Teaching deck | Made by |
|---|---|---|---|
| PowerPoint (.pptx) | Yes | Yes | Build script (the master copy) |
| OpenDocument (.odp) | Yes | Yes | LibreOffice, from the .pptx |
| Keynote (.key) | Not included yet | Not included yet | Needs Keynote on a Mac |
| PowerPoint 97–2003 (.ppt) | Not included yet | Not included yet | Needs PowerPoint |

Keynote opens the .pptx files directly (File › Open), and PowerPoint opens .pptx in every version since 2007. Use .pptx if you can. The .ppt format is older and cannot store some newer features, such as the flag that marks an image as decorative.

There are no .key or .ppt copies yet:

- **.key:** a reliable Keynote file can only be made by Keynote itself.
- **.ppt:** LibreOffice cannot be used here, because LibreOffice 24.2 drops all alt text when it saves .ppt (tested on 10 December 2026). That would fail WCAG 1.1.1.

## What the template does for you

- **Font:** Arial for every text style. Arial is installed almost everywhere, so the deck looks the same on other computers. The Accessible Slides app defaults to Atkinson Hyperlegible Next, which most computers do not have installed.
- **Text size:** 24 pt minimum everywhere, including footers and slide numbers. Body text is 28 pt and titles are 40 pt bold.
- **Spacing and alignment:** line spacing of 1.5 for body text and left-aligned text throughout.
- **No AutoFit:** text never shrinks to fit. Split a slide instead.
- **Colours:** text #1D1F23 on an off-white background (#FAF8F3), a contrast ratio of 15.5:1. All six accent colours reach at least 4.5:1 against the background:

  | Accent | Colour |
  |---|---|
  | Blue | #1F5F99 |
  | Orange | #B35900 |
  | Purple | #5B3F8C |
  | Teal | #2F6F6F |
  | Brown | #6B4E16 |
  | Grey | #4D525A |

- **Layouts:** real title and body placeholders, in reading order, with prompts that say what goes where. The eight layouts are:
  - Title slide
  - Title and content
  - Section header
  - Two content
  - Picture with caption
  - Title and table
  - Title only
  - References
- **Missing layouts:** there is no Blank layout, because every slide needs a real title. There is no headed-columns Comparison layout, because screen readers and the Accessible Slides reading-order rule read it row by row (heading, heading, then the content). Use Two content, with a bold first line in each column instead.
- **Motion:** instant slide changes, with no animation, sound or timing.
- **Language:** English (UK) on all text. Theme fonts only set the Latin slot, so Arabic, Chinese and other scripts use the system's own fonts. There is no evidence that swapping fonts helps dyslexic readers of those scripts.
- **Example slides:** pictures with alt text, a table with a real header row, and two slides on how to cite the template and the app.

## Checks run on 10 December 2026

The Accessible Slides engine (version 0.1.0) was run on both .pptx files with every check switched on and the font set to Arial. Run it yourself with `source/check.mjs`.

| | Template (10 slides) | Teaching deck (44 slides) |
|---|---|---|
| WCAG 2.2 AA failures | None | None |
| Busy slide (over 40 words, off by default) | 1 (citation slide) | 4 (reference slides) |
| Slide numbers (off by default) | Would add “Slide n of 10” to each slide; see the second engine issue below | None. Every slide already has “Slide n of 44” |
| Alt text | 1 image, with alt text | 1 image, with alt text |

- **Default settings (Automatic Mode, font Atkinson Hyperlegible Next):** the only change the engine makes is the theme font, from Arial to Atkinson Hyperlegible Next.
- **Reference slides:** these are over the 40-word busy-slide threshold on purpose. They are for reading, not presenting.

Automated checks cannot prove WCAG conformance. The teaching deck has not yet been tested with VoiceOver or NVDA.

### Engine issues found while building these

1. **Table cell colours are ignored by the text-contrast check.** The check compares table text with the slide background, not the cell fill. White header text on a dark header cell is reported as 1.1:1. The automatic fix would then turn it dark, giving dark text on a dark cell. The template avoids this by using a light header row (#E3E9F1) with dark bold text.
2. **The slide-numbers check does not recognise existing slide-number placeholders.** On a deck that already uses PowerPoint's slide-number field, as this template does, turning the check on adds a second number to each slide.

## Round-trip tests

| Format | Layouts | Alt text | Language | Line spacing | Placeholder prompts |
|---|---|---|---|---|---|
| .odp (LibreOffice 24.2) | Kept as 8 named master slides | Kept | Kept (en-GB) | Kept (150%) | Not kept: LibreOffice shows its own “Click to add Text” |
| .ppt (LibreOffice 24.2) | Lost | Lost | | | |

## How to cite

Harvard style (Cite Them Right). Titles are not in italics, because the British Dyslexia Association style guide advises against italics.

- Parker, C.J. (2026) Accessible Slides (Version 0.1.0) [Computer program]. Available at: https://github.com/Chris210/OpenUXTools (Accessed: date).
- Parker, C.J. (2026) Accessible and inclusive slide template (Version 0.1.0) [Presentation template]. Open UX Tools. Available at: https://github.com/Chris210/OpenUXTools/tree/main/tools/accessible-slides/resources (Accessed: date).
- Parker, C.J. (2026) Making accessible and inclusive slide decks [Presentation]. Open UX Tools. Available at: https://github.com/Chris210/OpenUXTools/tree/main/tools/accessible-slides/resources (Accessed: date).

## Sources used in the teaching deck

These are all listed in full on the deck's reference slides.

- The sources in the main [Accessible Slides README](../README.md#sources): WCAG 2.2, WCAG2ICT, the BDA Dyslexia Style Guide 2023 and W3C cognitive accessibility guidance.
- Kuster, S.M., van Weerdenburg, M., Gompel, M. and Bosman, A.M.T. (2018) ‘Dyslexie font does not benefit reading in children with or without dyslexia’, Annals of Dyslexia, 68(1), pp. 25–42. Available at: https://doi.org/10.1007/s11881-017-0154-6.
- Wery, J.J. and Diliberto, J.A. (2017) ‘The effect of a specialized dyslexia font, OpenDyslexic, on reading rate and accuracy’, Annals of Dyslexia, 67(2), pp. 114–127. Available at: https://doi.org/10.1007/s11881-016-0127-1.
- Zorzi, M. et al. (2012) ‘Extra-large letter spacing improves reading in dyslexia’, Proceedings of the National Academy of Sciences, 109(28), pp. 11455–11459. Available at: https://doi.org/10.1073/pnas.1205566109.
- World Health Organization (2026) Disability. Fact sheet, 1 December.
- Government Digital Service and Central Digital and Data Office (2024) Understanding accessibility requirements for public sector bodies.
- Equality Act 2010.
- The Public Sector Bodies (Websites and Mobile Applications) (No. 2) Accessibility Regulations 2018.
- Microsoft (no date) Make slides easier to read by using the Reading Order pane.

The 24 pt minimum and the 40-word busy-slide threshold are working defaults chosen for Accessible Slides. They are not taken from a published source.

## Rebuilding

`source/build.sh` rebuilds both .pptx files, converts them to .odp and runs the engine checks. It needs:

- Python 3 with python-pptx and matplotlib
- LibreOffice
- Node.js 22 or later

To change the text, edit `source/template.py`, `source/deck.py` or `source/refs.py`. To change the theme or layouts, edit `source/base.py`.

## Licence

- **Slides, template and chart:** [CC BY 4.0](../../../LICENSE-DOCS). You may share and adapt them, as long as you give credit.
- **Build scripts in `source/`:** [GPL 3.0 or later](../LICENSE).
