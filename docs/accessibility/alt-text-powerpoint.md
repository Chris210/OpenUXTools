# How to write effective alt text for PowerPoint images

Decide which images need descriptions, write contextual alternatives and review automated suggestions.

Open UX Tools · Updated 27 December 2026

Alternative text gives someone who cannot perceive an image access to the information the author intended it to communicate. Write for the purpose of the image on this slide, not just what appears in it.

## Decide what the image does
| Image type | Suitable approach |
| --- | --- |
| Informative photograph | Concise description highlighting the relevant detail |
| Decorative image | Mark as decorative in the authoring tool |
| Chart or complex diagram | Short description of the takeaway plus equivalent values or explanation in text |
| Image of words | Provide the words as real text or an equivalent description |

## Before and after examples
- Weak: “Chart.” Better: “Monthly attendance rose from 60 in January to 90 in March.” This example uses invented illustrative data; in a real slide, confirm the values.
- Weak: “Photo of people.” Better: “Two participants testing a paper prototype while the observer records their actions,” if that is the purpose and accurately describes the photo.
- Redundant: “Blue decorative border.” Mark decoration appropriately if it adds no information.

In PowerPoint, select an object and use its alt-text editing action (the available menu wording depends on version). Review the resulting text, ensure complex data has an accessible equivalent, and run the checker again.

EverySlide flags supported images lacking descriptions and may suggest alt text using on-device facilities. It also lists drawings with no description, grouped shapes that look like a diagram, and descriptions that PowerPoint marks as AI-generated. It does not find a diagram whose shapes are not grouped. Suggested descriptions can be incomplete or wrong. Correct them against the original image and mark review complete only after checking. If an image communicates something essential, never treat the mere presence of text as a pass.

## Example: a suggestion that needs editing

This is a real suggestion from EverySlide for a photograph on a lecture’s title slide. It names things in the picture, but it reads badly and does not say why the picture is there.

![Alt text window for a hot air balloon photograph on slide 1. The suggestion reads: Image that may show aircraft, balloon hotair and machine. It can be edited, or the image can be marked as decorative.](https://everyslide.co.uk/screenshots/case-study/review-suggestions.webp)

*A suggested description, waiting for someone to check it.*

If the photograph matters to the talk, a better description is: “Hot air balloons flying above rock formations at sunset.” If it only decorates the slide, mark it as decorative instead.

## Sources and further reading

- [W3C WAI: Images tutorial](https://www.w3.org/WAI/tutorials/images/)
- [Microsoft: Make PowerPoint presentations accessible](https://support.microsoft.com/en-gb/accessibility/powerpoint/make-your-powerpoint-presentations-accessible-to-people-with-disabilities)
- [EverySlide: documented capabilities, source and limitations](https://github.com/Chris210/OpenUXTools/blob/main/tools/accessible-slides/README.md)

## Related guides

- [How to make PowerPoint charts and tables accessible](accessible-charts-tables.md)
- [How to test PowerPoint slides with VoiceOver on Mac](voiceover-powerpoint.md)
- [What automated presentation accessibility checkers can and cannot fix](automatic-checker-limitations.md)

[Download EverySlide for Mac](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=alt-text-powerpoint) · [Web version of this guide](https://chris210.github.io/OpenUXTools/everyslide/guides/alt-text-powerpoint/)
