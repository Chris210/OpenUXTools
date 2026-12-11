# C1 for macOS 27

Status: for review. Chris chose C1 (Diagonal) on 11 December 2026 and asked for a stronger macOS 27 look and feel. Nothing is wired into the app.

Licence: designs and images CC BY 4.0; scripts in `../scripts` GPL 3.0 or later.

## What changed from C1

- A **slide plate** now sits across the split, with corners that follow the icon's own curve. It gives Liquid Glass a surface to work on, and the icon reads as a slide again.
- There are three depths: background, glass plate, text. Apple suggests "filled, overlapping shapes" and varying opacity "to increase the sense of depth".
- The blue is brighter but still passes contrast on the tinted plate.
- The layer files stay flat and opaque. Apple asks for opacity, highlights and shadows to be set in Icon Composer, not drawn in.

## Layers (back to front)

| File | Icon Composer setting (suggested) |
|---|---|
| `0-background-dark.svg`, `0-background-light.svg` | Background group, Liquid Glass off |
| `1-slide-plate.svg` | Own group, opacity about 15%, translucency on, specular automatic |
| `2-text-on-dark.svg`, `3-text-on-light.svg` | One group in Combined mode, so each bar gets one highlight across the split |

These settings are a starting point to try out in Icon Composer. They haven't been tested.

## Previews

- `preview-flat-*.svg`: what the layers add up to without system effects.
- `preview-glass-*.svg`: a **rough simulation** of Liquid Glass (soft shadow, rim highlight, sheen). Icon Composer will render it differently.
- `overview.png`: before, flat, simulated glass, and a rough mono guide, in light and dark.
- `sizes-true-pixels.png` and `dock-c1-macos27.png`.

## Contrast (worst case, plate tint blended in; WCAG 2.2 SC 1.4.11 as a proxy)

| Mode | Pair | Worst ratio | 3:1 |
|---|---|---|---|
| light | dark side vs light side | 11.58:1 | pass |
| light | text on dark side (on plate) | 11.04:1 | pass |
| light | text on light side (on plate) | 4.44:1 | pass |
| dark | dark side vs light side | 9.97:1 | pass |
| dark | text on dark side (on plate) | 11.92:1 | pass |
| dark | text on light side (on plate) | 4.09:1 | pass |

On a dark Dock the dark side still blends in. The light side and the plate rim carry the shape.
