# How to design PowerPoint slides for colour blindness

Make charts, maps and status information understandable without relying on colour alone.

Open UX Tools · Updated 27 December 2026

People must not need to distinguish a particular colour to understand essential information. WCAG 2.2 criterion 1.4.1 addresses this principle; contrast also matters. Apply both to the actual visual, including labels and chart lines.

## Replace colour-only meaning
| Avoid using colour alone for | Add a redundant cue |
| --- | --- |
| Red and green status dots | Words such as Complete and Remaining, plus distinct symbols |
| Two chart lines | Direct series labels and different line styles |
| A shaded map | A labelled legend, categories and accessible data |
| Correct vs incorrect answer | Text explanation, not just a colour change |
| A highlighted table cell | Bold label or explicit value and status |

## Review a graph
Imagine a slide showing two monthly series. If you print it in greyscale, can you tell which belongs to each group? Directly label the final points, add one solid and one dashed line and ensure each has sufficient contrast against the background. Do not use patterns so dense that they obscure the data. Provide the underlying values in accessible text or a separate table.

Use a colour-vision simulation as an additional design check, not a substitute for contrast measurement or feedback from people with colour-vision differences.

For a worked example, open the free [Colour Blind Friendly template](https://everyslide.co.uk/resources/#colour-blind-friendly). It uses shape, pattern and labels as well as colour.

EverySlide flags charts without data labels for review and can improve supported non-text contrast. It cannot infer whether a colour actually carries meaning or whether a chart's legend is sufficient. A person should inspect every colour-coded chart, diagram and callout.

## Sources and further reading

- [W3C: Web Content Accessibility Guidelines (WCAG) 2.2](https://www.w3.org/TR/WCAG22/)
- [Apple: Inclusive colour design guidance](https://developer.apple.com/design/human-interface-guidelines/color)
- [Microsoft: Make PowerPoint presentations accessible](https://support.microsoft.com/en-gb/accessibility/powerpoint/make-your-powerpoint-presentations-accessible-to-people-with-disabilities)
- [EverySlide: documented capabilities, source and limitations](https://github.com/Chris210/OpenUXTools/blob/main/tools/accessible-slides/README.md)

## Related guides

- [Accessible PowerPoint colour palettes: five starting combinations](accessible-powerpoint-colours.md)
- [How to make PowerPoint charts and tables accessible](accessible-charts-tables.md)
- [How to fix poor colour contrast in PowerPoint](powerpoint-colour-contrast.md)

[Download EverySlide for Mac](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=colour-blind-presentations) · [Web version of this guide](https://chris210.github.io/OpenUXTools/everyslide/guides/colour-blind-presentations/)
