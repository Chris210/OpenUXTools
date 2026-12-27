# Before-and-after PowerPoint accessibility examples

Two real lecture slides before and after EverySlide, plus illustrative examples for contrast, chart labels, alt text, reading order and instructions.

Open UX Tools · Updated 27 December 2026

The best way to understand accessibility improvements is to compare the same information before and after a specific change. The first two examples are real slides from a 63-slide lecture, captured in the EverySlide preview. The examples after them are illustrative design scenarios, not EverySlide output.

## Real example: easier text

EverySlide changed the font, widened the line spacing and softened the background. It did not change the words.

**Before**

![Original slide titled 4. Design Trends, with four bullet points in a thin grey font on a white background.](https://everyslide.co.uk/screenshots/case-study/slide-55-before.webp)

**After**

![The same slide after EverySlide. The words are unchanged. The letters are heavier, the lines are further apart and the background is soft off-white.](https://everyslide.co.uk/screenshots/case-study/slide-55-after.webp)

*One lecture slide in the EverySlide preview, before and after.*

## Real example: one crowded slide becomes two

With wider line spacing, the text no longer fitted. EverySlide moved the second topic to a new slide with its own title. The italic quotation became bold.

**Before**

![Original slide titled Plugins. Two topics, Adobe Flash and HTML 5, fill the slide in a thin font, with a quotation in italics.](https://everyslide.co.uk/screenshots/case-study/slide-42-before.webp)

**After, part 1**

![New slide titled Plugins, with only the Adobe Flash topic. The quotation is now bold, not italic.](https://everyslide.co.uk/screenshots/case-study/slide-42-after-part-1.webp)

**After, part 2**

![New slide titled Plugins (continued), with only the HTML 5 topic.](https://everyslide.co.uk/screenshots/case-study/slide-42-after-part-2.webp)

*One lecture slide in the EverySlide preview. Check that a split still suits how you teach the topic.*

These pictures come from the version 1.1.0 Mac app with its default settings. Another version or preset may give a different result. The [web version](https://everyslide.co.uk/check/) also shows each slide before and after, so you can try this on a .pptx deck of your own.

## Contrast
| Before | After |
| --- | --- |
| Pale grey text (#AAAAAA) on white | Dark grey text (#595959) on white |
| Approximate contrast 2.32:1 | Approximate contrast 7:1 |
The message and type hierarchy remain the same; verify the actual rendered background, especially for photographs.

## Chart meaning
Before: two green and red series on a white graph with no series labels. After: the same values with direct text labels, different line styles and a companion accessible table. The chart’s interpretation should remain unchanged. Confirm that the labels do not obscure data.

## Reading order and alt text
Before: a slide titled “Prototype study” reads an unexplained photo before its title and context. After: title, summary, photo description and findings, in the intended order. If the photo illustrates a specific prototype feature, the author describes that feature rather than the image's generic appearance.

## Instructions
Before: “Get the ball rolling and brainstorm the best ideas, then get your heads together.” After: “List two ideas. Discuss them with a partner. Agree which one to share.” Rewritten wording is an example of a deliberate author decision, not an automatic EverySlide rewrite.

EverySlide can improve supported contrast, suggest descriptions, propose reading order and flag some language problems. Use Review Each Change to judge real results for your own slide, and always verify the exported output.

## Sources and further reading

- [EverySlide: documented capabilities, source and limitations](https://github.com/Chris210/OpenUXTools/blob/main/tools/accessible-slides/README.md)
- [W3C: Web Content Accessibility Guidelines (WCAG) 2.2](https://www.w3.org/TR/WCAG22/)
- [W3C WAI: Images tutorial](https://www.w3.org/WAI/tutorials/images/)
- [W3C: Making Content Usable for People with Cognitive and Learning Disabilities](https://www.w3.org/TR/coga-usable/)

## Related guides

- [How to fix poor colour contrast in PowerPoint](powerpoint-colour-contrast.md)
- [How to fix PowerPoint reading order](powerpoint-reading-order.md)
- [How to write effective alt text for PowerPoint images](alt-text-powerpoint.md)

[Download EverySlide for Mac](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=before-after-slide-accessibility) · [Web version of this guide](https://chris210.github.io/OpenUXTools/everyslide/guides/before-after-slide-accessibility/)
