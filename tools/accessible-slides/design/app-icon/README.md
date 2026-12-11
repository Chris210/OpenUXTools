# Accessible Slides app icon: three directions

Status: options for review. Nothing here is wired into the app yet.

Licence: designs and images CC BY 4.0 ([LICENSE-DOCS](../../../../LICENSE-DOCS)); scripts GPL 3.0 or later ([LICENSE](../../LICENSE)).

## The directions

| | Idea | Layers (back to front) |
|---|---|---|
| **A · Remade** | The original slide behind, the remade, readable slide in front. | 1 original slide, 2 remade slide, 3 text |
| **B · Focus** | A slide wearing a keyboard focus ring: built for people who use a keyboard, a switch or a screen reader. | 1 focus ring, 2 slide, 3 text |
| **C · Contrast** | One set of text lines that stays readable on dark and on light. | 0 dark half, 0 light half, 1 text on dark, 2 text on light |

- `overview.png`: each direction large, light and dark.
- `sizes-true-pixels.png`: 128, 64, 32 and 16 px at real pixel size, light and dark.
- `dock-*.png`: each option in a mock macOS desktop and Dock, light and dark. The other Dock apps are neutral placeholders, not real apps.
- `<direction>/light` and `<direction>/dark`: one SVG per layer, 1024 x 1024, unmasked, for Icon Composer.
- `<direction>/preview-*.svg`: flattened previews with the background gradient. Not for import.

## How these follow Apple's guidance

Source: Apple, *Human Interface Guidelines: App icons* (change log entry 28 October 2026) and *Creating your app icon using Icon Composer* (Xcode documentation). Both accessed 11 December 2026.

- 1024 x 1024 square canvas; no rounded mask drawn, because "the system masks all layer edges".
- Background left to Icon Composer as a solid colour or gradient, which "supports solid colors and gradients for background layers". Direction C imports a full-bleed, opaque background, which the guidelines allow.
- Few, filled, overlapping shapes with clear edges; no outlines, text, photos, shadows, blurs or highlights ("Let the system handle blurring and other visual effects").
- Layers named with numbers, back to front, as the Xcode guide asks.
- Same shapes in light and dark; dark uses a coloured background, since "color backgrounds generally offer the greatest contrast in dark icons".
- Clear and tinted versions are left for the system to generate, as the guidelines allow.

The previews are flat. Liquid Glass highlights and refraction only appear in Icon Composer or on a Mac.

## Contrast

App icons have no WCAG requirement. As a proxy, each main shape is checked against what sits behind it using WCAG 2.2 SC 1.4.11 (3:1 for graphical objects).

| Direction | Mode | Pair | Colours | Ratio | 3:1 |
|---|---|---|---|---|---|
| A Remade | light | remade slide | #FFFFFF on #2C6BD0 | 5.10:1 | pass |
| A Remade | light | remade slide | #FFFFFF on #1A4A99 | 8.46:1 | pass |
| A Remade | light | original slide | #FFC940 on #2C6BD0 | 3.32:1 | pass |
| A Remade | light | original slide | #FFC940 on #1A4A99 | 5.51:1 | pass |
| A Remade | light | text bars | #1F56A8 on #FFFFFF | 7.11:1 | pass |
| A Remade | dark | remade slide | #DCE3EE on #1D3A6B | 8.70:1 | pass |
| A Remade | dark | remade slide | #DCE3EE on #0E1D38 | 13.00:1 | pass |
| A Remade | dark | original slide | #E0952B on #1D3A6B | 4.55:1 | pass |
| A Remade | dark | original slide | #E0952B on #0E1D38 | 6.79:1 | pass |
| A Remade | dark | text bars | #1F56A8 on #DCE3EE | 5.50:1 | pass |
| B Focus | light | focus ring | #FFC940 on #2C6BD0 | 3.32:1 | pass |
| B Focus | light | focus ring | #FFC940 on #1A4A99 | 5.51:1 | pass |
| B Focus | light | slide | #FFFFFF on #2C6BD0 | 5.10:1 | pass |
| B Focus | light | slide | #FFFFFF on #1A4A99 | 8.46:1 | pass |
| B Focus | light | text bars | #1F56A8 on #FFFFFF | 7.11:1 | pass |
| B Focus | dark | focus ring | #F0B429 on #1D3A6B | 6.03:1 | pass |
| B Focus | dark | focus ring | #F0B429 on #0E1D38 | 9.00:1 | pass |
| B Focus | dark | slide | #DCE3EE on #1D3A6B | 8.70:1 | pass |
| B Focus | dark | slide | #DCE3EE on #0E1D38 | 13.00:1 | pass |
| B Focus | dark | text bars | #1F56A8 on #DCE3EE | 5.50:1 | pass |
| C Contrast | light | halves | #FFFFFF on #14181F | 17.79:1 | pass |
| C Contrast | light | text on dark half | #FFFFFF on #14181F | 17.79:1 | pass |
| C Contrast | light | text on light half | #1F56A8 on #FFFFFF | 7.11:1 | pass |
| C Contrast | dark | halves | #DCE3EE on #0B0D11 | 15.06:1 | pass |
| C Contrast | dark | text on dark half | #DCE3EE on #0B0D11 | 15.06:1 | pass |
| C Contrast | dark | text on light half | #1F56A8 on #DCE3EE | 5.50:1 | pass |

## Rebuild

```sh
python3 scripts/generate.py .          # writes the layer SVGs and previews
node scripts/render-previews.js . .     # writes the PNG previews (needs Playwright)
python3 scripts/contrast.py palette.json
```
