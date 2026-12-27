# Interface polish rules

Check every interface change against these 17 rules, on the Mac and on the web. They sit beside the [interaction patterns](interaction-patterns.md).

The rule names come from a [reel by Brian Whitfield](https://www.instagram.com/reel/DhVjfqToN_j/), which does not explain them. The meanings are our own reading.

| | Rule | What to check |
|---|---|---|
| 1 | Fewer alignment lines | Things that sit in one column start on one line. |
| 2 | Meta tags and preview image | Web only. The page has a title, description and picture for shared links. |
| 3 | 24 fps or more | Animation is smooth, and stops with Reduce Motion. |
| 4 | All shades the same hue | Greys are tinted with the accent's hue. The Mac uses the system's own colours. |
| 5 | Buttons on one line | A button's words stay on one line at the normal text size. Long translations and enlarged text may still wrap (WCAG 2.2 SC 1.4.4). |
| 6 | Eased gradients | A gradient has no hard edge. |
| 7 | Slashed zeros in code | Code shows 0 and O differently. |
| 8 | Fade overlaps as a group | Parts that overlap fade as one picture. |
| 9 | Highlights stick out | Words line up with the text around them, and the highlight goes past them. |
| 10 | Use the design system | Colours, sizes and corners come from the shared tokens. |
| 11 | Keep the focus ring | Every control shows a clear focus ring. |
| 12 | Nothing scrolls sideways | The page fits at 320 px wide. |
| 13 | No thin small text | Small text is regular weight or heavier. |
| 14 | Urgency in words | Words say what is wrong or urgent, not colour alone. |
| 15 | Full screens in `svh` | Web only. Full-height screens use `svh`, with `vh` as the fallback. |
| 16 | Tint shadows on colour | A shadow on a colour is a deep shade of that colour, not black. |
| 17 | Hang the quote marks | Opening quote marks sit outside the text edge, where the platform can do it. |

Where a rule and accessibility disagree, accessibility wins.
