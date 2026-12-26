# What automated presentation accessibility checkers can and cannot fix

Understand the limits of automated PowerPoint accessibility checks and which issues need a person to assess.

Open UX Tools · Updated 26 December 2026

An automated accessibility checker can inspect properties of a presentation, identify common patterns and sometimes change those properties. It cannot decide whether every learner can understand the presentation or whether every criterion is met. A report with no findings is not proof of accessibility.

## Three kinds of finding
| Type | Example | How to respond |
| --- | --- | --- |
| Rule-based | Text is too faint against a known solid background | Correct the colours and verify rendering |
| Suggested correction | A slide has a missing title | Supply or review a title that expresses the slide’s actual purpose |
| Human judgement required | A diagram’s sequence or a video’s captions are meaningful | Test the content with its intended audience and assistive technology |

## Common false reassurance
A populated alt text field can contain the wrong description. A text box can be visually first but read last. A large font on a crowded slide can still be unreadable. A tagged PDF can still have incorrect reading order. A checklist measures parts of the task, not the total experience.

At level AA, its default, EverySlide makes 16 selected WCAG checks and offers 22 neuroinclusive adjustments; some findings are flags rather than automatic fixes. When it cannot measure something reliably, such as the contrast of text over a picture, it leaves it alone and lists it for you to check. Check the documentation for limitations.

## Manual checks to retain
- Listen to the slide sequence in the program your audience will use.
- Read the title and text alternative without looking at the visual. Does the meaning still make sense?
- Confirm that tables, colour keys and links can be understood without visual guessing.
- Verify captions and other appropriate alternatives, and test any converted presentation or PDF.
- Ask people with relevant access needs to review where possible; act on their feedback.

Avoid converting the number of findings into a percentage of compliance. For procurement or formal audits, determine the applicable requirements and use qualified review rather than relying on tool output alone.

## Sources and further reading

- [EverySlide: documented capabilities, source and limitations](https://github.com/Chris210/OpenUXTools/blob/main/tools/accessible-slides/README.md)
- [W3C: Applying WCAG 2 to non-web documents and software (WCAG2ICT)](https://www.w3.org/TR/wcag2ict-22/)
- [WebAIM: PowerPoint accessibility](https://webaim.org/techniques/powerpoint/)

## Related guides

- [EverySlide WCAG 2.2 coverage matrix: checks, fixes and manual review](wcag-coverage-matrix.md)
- [A reproducible presentation accessibility checker benchmark](accessibility-checker-benchmark.md)
- [How to test PowerPoint slides with VoiceOver on Mac](voiceover-powerpoint.md)

[Download EverySlide for Mac](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=automatic-checker-limitations) · [Web version of this guide](https://chris210.github.io/OpenUXTools/everyslide/guides/automatic-checker-limitations/)
