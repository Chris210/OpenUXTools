# How to fix poor colour contrast in PowerPoint

Find pale or low-contrast text in PowerPoint, measure it, and fix it, including text over photographs.

Open UX Tools · Updated 1 January 2027

Pale grey text can look elegant on your own screen and vanish on a projector. Measure it. WCAG 2.2 level AA asks for a contrast ratio of at least 4.5:1 for normal text and 3:1 for large text, which means 18 pt, or 14 pt bold. Chart lines, icons and other graphics that carry meaning generally need 3:1 against the colours next to them.

Those sizes only decide which ratio applies. They are far too small to recommend for a lecture theatre.

## Fix a slide

1. Select the text, and find out what is behind it. It might be the theme background, a shape, something transparent or a photograph.
2. If both colours are solid, put their values into a contrast calculator. Do not trust the names: “dark grey” covers a lot of greys.
3. Change the text or the background. Over a photograph, put the text on a solid panel or move it off the picture.
4. Look at the slide from the back of the room, or on a small screen.

## Three greys measured

| Text | Background | Contrast (approx.) | Result |
| --- | --- | --- | --- |
| #595959 | #FFFFFF | 7:1 | Passes AA for normal text |
| #AAAAAA | #FFFFFF | 2.32:1 | Fails, even for large text |
| #000000 | #FFFFFF | 21:1 | The highest possible. Some people prefer something softer |

A single pair of colours only describes a solid background. Over a gradient, a pattern or a photograph, the contrast changes from one letter to the next. Measure the worst part.

## What EverySlide does

EverySlide corrects text and graphic colours where it can work out both of them. It measures text over pictures, gradients and styled tables. Where the result is uncertain, as over a video or a recoloured picture, it changes nothing and lists the text for you.

![Text contrast fix. It changes text colour to reach at least 4.5 to 1, or 3 to 1 for large text. Text on photos, gradients and table styles is left for you to check. It is on, and will change slide 62. Success criterion 1.4.3, level AA.](https://everyslide.co.uk/screenshots/case-study/fix-contrast.webp)

*The text contrast fix in EverySlide says what it changes and what it leaves for you to check.*

## Sources and further reading

- [W3C: Web Content Accessibility Guidelines (WCAG) 2.2](https://www.w3.org/TR/WCAG22/)
- [W3C: Applying WCAG 2 to non-web documents and software (WCAG2ICT)](https://www.w3.org/TR/wcag2ict-22/)
- [Microsoft: Make PowerPoint presentations accessible](https://support.microsoft.com/en-gb/accessibility/powerpoint/make-your-powerpoint-presentations-accessible-to-people-with-disabilities)
- [EverySlide: documented capabilities, source and limitations](https://github.com/Chris210/OpenUXTools/blob/main/tools/accessible-slides/README.md)

## Related guides

- [Accessible PowerPoint colour palettes: five starting combinations](accessible-powerpoint-colours.md)
- [How to design PowerPoint slides for colour blindness](colour-blind-presentations.md)
- [EverySlide WCAG 2.2 coverage matrix: checks, fixes and manual review](wcag-coverage-matrix.md)

[Download EverySlide for Mac](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=powerpoint-colour-contrast) · [Web version of this guide](https://chris210.github.io/OpenUXTools/everyslide/guides/powerpoint-colour-contrast/)
