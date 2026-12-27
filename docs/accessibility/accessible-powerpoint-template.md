# How to build a reusable accessible PowerPoint template

A slide-master specification for readable titles, content, comparison and chart layouts, with a repeatable template acceptance test.

Open UX Tools · Updated 27 December 2026

A good reusable PowerPoint template helps authors begin with sound structure rather than repairing every new deck. It cannot guarantee accessibility once content is added. Create the following starter layouts in PowerPoint's Slide Master, using real placeholders rather than pre-rendered images.

## Template layout specification
| Layout | Required placeholders |
| --- | --- |
| Title | Presentation title and subtitle, with distinct text hierarchy |
| Content | Unique title and main body placeholder with real list formatting |
| Comparison | Title, two labelled content regions with an intentional reading sequence |
| Chart or diagram | Title, visual, source and summary or accessible data link |
| Section divider | Meaningful section title and optional short orientation statement |
| Summary | Title, key findings and next steps |

Choose a legible font, strong foreground/background contrast, generous spacing and a theme with defined text and accent roles. Try body text at 24 pt or larger as a starting point, adapting for room size; do not treat this as a required standard. Label colour-coded information and avoid excessive decorative imagery.

## Acceptance test
1. Add sample content with varied title length, a chart, a table and an image that needs alternative text.
2. Check for clipping, actual reading order, title placeholders, descriptions and accessible links.
3. Use the built-in checker and review the sample with VoiceOver or another relevant screen reader.
4. Save it as a reusable PowerPoint template and document the authoring rules.
5. Re-test new presentations made with the template. Content can introduce barriers that the template itself did not have.
6. Look for prompts that nobody replaced, such as “Click to add text”. EverySlide lists leftover text in the slides and replaces leftover titles.

EverySlide can support checking completed decks using the template. It is not a template certification tool. This page is a build specification. If you want a ready-made template, [download the free EverySlide templates](https://everyslide.co.uk/resources/).

## Sources and further reading

- [Microsoft: Make PowerPoint presentations accessible](https://support.microsoft.com/en-gb/accessibility/powerpoint/make-your-powerpoint-presentations-accessible-to-people-with-disabilities)
- [W3C: Applying WCAG 2 to non-web documents and software (WCAG2ICT)](https://www.w3.org/TR/wcag2ict-22/)
- [British Dyslexia Association: Dyslexia Style Guide 2023 (PDF)](https://cdn.bdadyslexia.org.uk/uploads/documents/Advice/style-guide/BDA-Style-Guide-2023.pdf)
- [EverySlide: documented capabilities, source and limitations](https://github.com/Chris210/OpenUXTools/blob/main/tools/accessible-slides/README.md)

## Related guides

- [Accessible PowerPoint colour palettes: five starting combinations](accessible-powerpoint-colours.md)
- [Best accessible fonts for PowerPoint presentations](accessible-presentation-fonts.md)
- [WCAG 2.2 presentation accessibility checklist](wcag-presentation-checklist.md)

[Download EverySlide for Mac](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=accessible-powerpoint-template) · [Web version of this guide](https://chris210.github.io/OpenUXTools/everyslide/guides/accessible-powerpoint-template/)
