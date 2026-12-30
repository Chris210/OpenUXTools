# What automated presentation accessibility checkers can and cannot fix

What a checker can measure, what it can only guess, and the five checks you still have to do yourself.

Open UX Tools · Updated 30 December 2026

A checker can measure contrast on a plain background. It can see that a picture has no description. It cannot tell whether a description is true, or whether a student will understand the slide. So a report with no findings means the software found nothing. It does not mean the deck is accessible.

## Three kinds of finding

| Kind | Example | What to do |
| --- | --- | --- |
| Measured | Text is too faint on a solid background | Correct the colour, then look at the slide |
| Guessed | A slide has no title, so the software suggests one | Rewrite it until it says what the slide is for |
| Beyond software | Whether a diagram’s order or a video’s captions make sense | Test it with people and a screen reader |

## Slides that pass and still fail

A description can be present and wrong. A text box can sit at the top of the slide and be read last. Large text on a crowded slide can still be unreadable. A tagged PDF can have its tags in the wrong order. A checker may pass all four.

EverySlide has the same limits. At level AA, its default, it makes 16 WCAG checks and offers 23 neuroinclusive adjustments. Some of these only flag a problem. When it cannot measure something reliably, such as the contrast of text over a picture, it leaves it alone and lists it for you.

## Five checks to do yourself

- Listen to the slides in the program your audience will use.
- Read each title and picture description without looking at the slide. Do they still make sense?
- Follow each table, colour key and link without guessing from its position or colour.
- Watch the videos with captions on, and test any PDF or converted copy.
- Ask people with access needs to try the deck, and act on what they say.

Do not turn the number of findings into a compliance percentage. Ten trivial findings can matter less than one unreadable chart. For procurement or a formal audit, find out which requirements apply and use a qualified reviewer.

## Sources and further reading

- [EverySlide: documented capabilities, source and limitations](https://github.com/Chris210/OpenUXTools/blob/main/tools/accessible-slides/README.md)
- [W3C: Applying WCAG 2 to non-web documents and software (WCAG2ICT)](https://www.w3.org/TR/wcag2ict-22/)
- [WebAIM: PowerPoint accessibility](https://webaim.org/techniques/powerpoint/)

## Related guides

- [EverySlide WCAG 2.2 coverage matrix: checks, fixes and manual review](wcag-coverage-matrix.md)
- [A reproducible presentation accessibility checker benchmark](accessibility-checker-benchmark.md)
- [How to test PowerPoint slides with VoiceOver on Mac](voiceover-powerpoint.md)

[Download EverySlide for Mac](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=automatic-checker-limitations) · [Web version of this guide](https://chris210.github.io/OpenUXTools/everyslide/guides/automatic-checker-limitations/)
