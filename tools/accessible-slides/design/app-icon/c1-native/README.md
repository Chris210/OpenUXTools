# C1 in native macOS 27 style

Status: for review. Chris asked on 11 December 2026 for C1 to draw more on Apple's own macOS 27 icons, not just Liquid Glass. Nothing is wired into the app.

Licence: designs and images CC BY 4.0; scripts in `../scripts` GPL 3.0 or later.

## What Apple's macOS 27 icons do, and how this follows them

Sources: Apple WWDC 2026 session 8012 (accessed 11 Dec 2026); TidBITS, "macOS 27 Golden Gate Sharpens Tahoe's Blurry Icons", 22 June 2026; Daring Fireball, 21 June 2026, linking Basic Apple Guy's beta 1 comparison.

| Apple, 2026 | This design |
|---|---|
| "Reduced the use of translucency" so icons "feel sharper and more legible" (WWDC 8012) | The card is solid; no see-through plate. |
| Bolder colours (Basic Apple Guy, via TidBITS) | A bold brand-blue gradient background, like Apple's own single-colour icons. |
| "Powerful but simple vector shapes… simple and elegant geometries" (WWDC 8012) | One slide card and three bars. |
| Slice artwork into layers and use "solid shapes so that it felt like it was layering" (WWDC 8012) | The card is cut into a dark part and a light part, with text on top: 4 layers. |
| "Stick your brand color in there and it will create a beautiful gradient" (WWDC 8012) | The background is left to Icon Composer's automatic gradient from #2B68E0. |
| Sharper specular edges, with dark parts that "help define the shape", and more defined shadows (WWDC 8012) | System-drawn. The preview only roughly fakes this. |

The diagonal contrast idea now lives on the card. The blue field keeps the outline clear on a dark Dock, which fixes C1's weak point.

Dark appearance: a dark neutral background with a coloured foreground, as Apple's dark icons have. The card's dark part turns brand blue so it stays visible.

## Update, 11 December 2026 (evening)

Chris asked for equal line heights and more drop shadow.

- All three text lines are now 76 px tall at 1024 px, evenly spaced.
- **Shadow is not drawn into the layer files.** Apple says to "let the system handle blurring and other visual effects… there's no need to include… drop shadows between layers", and in 2026 Apple gave its shadows "a bit more definition around the edges" (WWDC 8012). In Icon Composer, turn Shadow on for the card group and the text group, and raise it until it matches \`overview.png\`. The previews fake roughly the look we want.

## Layers (back to front)

Background: Icon Composer gradient (light #4D8FF5 to #2B68E0; dark #1F2228 to #0E1013).
`1-card-dark-part`, `2-card-light-part`, `3-text-on-dark`, `4-text-on-light`. One group for the card and one for the text is a sensible start; this is untested.

## Contrast (WCAG 2.2 SC 1.4.11 as a proxy)

| Mode | Pair | Worst ratio | 3:1 |
|---|---|---|---|
| light | card dark part vs background | 3.65:1 | pass |
| light | card light part vs background | 3.20:1 | pass |
| light | card dark part vs light part | 18.42:1 | pass |
| light | text on dark part | 18.42:1 | pass |
| light | text on light part | 6.44:1 | pass |
| dark | card dark part vs background | 3.38:1 | pass |
| dark | card light part vs background | 12.95:1 | pass |
| dark | card dark part vs light part | 3.83:1 | pass |
| dark | text on dark part | 4.71:1 | pass |
| dark | text on light part | 10.20:1 | pass |
