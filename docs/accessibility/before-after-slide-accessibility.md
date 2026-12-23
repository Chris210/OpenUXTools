# Before-and-after PowerPoint accessibility examples

Original illustrative slide transformations for contrast, chart labels, alt text, reading order and instructions.

Open UX Tools · Published 21 December 2026

The best way to understand accessibility improvements is to compare the same information before and after a specific change. These examples are illustrative design scenarios, not screenshots of EverySlide or verified automatic application output.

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
