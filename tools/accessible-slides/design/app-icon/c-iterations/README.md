# Direction C: five iterations

Status: options for review. Chris picked direction C on 11 December 2026 and asked for more premium, contemporary versions. Nothing is wired into the app.

Licence: designs and images CC BY 4.0; scripts in `../scripts` GPL 3.0 or later.

| Version | Idea | On a dark Dock |
|---|---|---|
| C1 · Diagonal | The split leans, so the icon feels like it is moving. | Dark side blends in; the light wedge carries the shape. |
| C2 · Paper and ink | Warm paper and deep navy. Each side's text uses the other side's colour. | Dark side blends in, and the paper side is dimmer in dark mode, so it is the weakest after C4. |
| C3 · Disc | A split disc on a blue field, like Apple's centred-symbol icons. | No weak point: the blue field is at least 3:1 against both halves. The dark-mode blue has to stay fairly bright to manage that. |
| C4 · Slab | A light panel slides in over a dark field; Liquid Glass gives it depth. | Weakest: most of the icon is dark, so only the panel stands out. |
| C5 · Two lines | Two larger lines with a yellow heading. Fewest shapes. | Dark side blends in; the yellow heading helps. |

Same Apple rules as the parent folder: 1024 px square, unmasked, numbered SVG layers, gradients only in background layers, no text, shadows or effects.

Files: `overview.png`, `sizes-true-pixels.png`, `dock-comparison.png`, `dock-<version>.png`, and `<version>/light|dark/*.svg` layers.

## Contrast (worst case across each gradient, WCAG 2.2 SC 1.4.11 as a proxy)

| Version | Mode | Pair | Worst ratio | 3:1 |
|---|---|---|---|---|
| C1 · Diagonal | light | dark side vs light side | 12.13:1 | pass |
| C1 · Diagonal | light | text on dark side | 14.38:1 | pass |
| C1 · Diagonal | light | text on light side | 5.99:1 | pass |
| C1 · Diagonal | dark | dark side vs light side | 11.21:1 | pass |
| C1 · Diagonal | dark | text on dark side | 14.02:1 | pass |
| C1 · Diagonal | dark | text on light side | 5.56:1 | pass |
| C2 · Paper and ink | light | dark side vs light side | 11.10:1 | pass |
| C2 · Paper and ink | light | text on dark side | 13.34:1 | pass |
| C2 · Paper and ink | light | text on light side | 12.66:1 | pass |
| C2 · Paper and ink | dark | dark side vs light side | 8.74:1 | pass |
| C2 · Paper and ink | dark | text on dark side | 11.04:1 | pass |
| C2 · Paper and ink | dark | text on light side | 9.30:1 | pass |
| C3 · Disc | light | dark side vs light side | 18.44:1 | pass |
| C3 · Disc | light | text on dark side | 18.44:1 | pass |
| C3 · Disc | light | text on light side | 7.11:1 | pass |
| C3 · Disc | light | blue field vs dark half | 3.17:1 | pass |
| C3 · Disc | light | blue field vs light half | 4.02:1 | pass |
| C3 · Disc | dark | dark side vs light side | 15.43:1 | pass |
| C3 · Disc | dark | text on dark side | 15.43:1 | pass |
| C3 · Disc | dark | text on light side | 5.50:1 | pass |
| C3 · Disc | dark | blue field vs dark half | 3.10:1 | pass |
| C3 · Disc | dark | blue field vs light half | 4.29:1 | pass |
| C4 · Slab | light | dark side vs light side | 11.73:1 | pass |
| C4 · Slab | light | text on dark side | 13.78:1 | pass |
| C4 · Slab | light | text on light side | 6.05:1 | pass |
| C4 · Slab | dark | dark side vs light side | 11.08:1 | pass |
| C4 · Slab | dark | text on dark side | 13.58:1 | pass |
| C4 · Slab | dark | text on light side | 5.67:1 | pass |
| C5 · Two lines | light | dark side vs light side | 13.05:1 | pass |
| C5 · Two lines | light | text on dark side | 15.33:1 | pass |
| C5 · Two lines | light | text on light side | 6.05:1 | pass |
| C5 · Two lines | light | yellow heading on dark side | 9.99:1 | pass |
| C5 · Two lines | dark | dark side vs light side | 11.57:1 | pass |
| C5 · Two lines | dark | text on dark side | 14.17:1 | pass |
| C5 · Two lines | dark | text on light side | 5.67:1 | pass |
| C5 · Two lines | dark | yellow heading on dark side | 9.44:1 | pass |
