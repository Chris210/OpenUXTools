# Interaction patterns

Standing rules for how controls behave in every Open UX Tools app. Chris set
them on 17 December 2026. Apply each one wherever it fits, in new tools and in
new screens of existing tools. Where a pattern does not fit, leave it out
rather than force it.

The Mac app's shared code is in
`tools/accessible-slides/macos/AccessibleSlides/Design/Interactions.swift`.
Web and Tauri tools should follow the same rules in CSS and TypeScript, and
share the timings in `packages/common/src/tokens.css`. The first web tool to use
them is `tools/everyslide-web`.

## The patterns

| Pattern | What it does | Where it applies | Mac code |
| --- | --- | --- | --- |
| Toggle squash | A switch's knob, or a checkbox's box, flattens and widens while pressed, then springs back. | Every switch and checkbox. Toggles drawn as buttons squash briefly when they change. Menu-bar toggles are system menus and are left alone. | `.toggleStyle(.squashSwitch())`, `.squashCheckbox`, `.squashOnChange(of:)` |
| Hold to confirm | Press and hold (1.2 s) to delete; a fill runs across the button while held. A click, or letting go early, opens a confirmation dialogue instead. | Every delete or remove action for something the person made, such as saved profiles. Not for things that can be undone. | `HoldToConfirmButton` |
| Pill glide | The selected pill of a segmented control glides to the choice clicked. | Every segmented control (two to four short choices). | `PillPicker` |
| Skeleton handoff | A placeholder shaped like the content shows while it loads, then the content fades in over it. | Anything that takes noticeable time to appear: slide previews, lists built in the background. | `SkeletonHandoff`, `SkeletonRow`, `SlideSkeleton` |
| Button to progress | A button that starts slow work shows a spinner and "…ing" words inside itself, keeping its size, until the work ends. | Buttons whose work runs for more than a moment: export, save, convert. | `WorkingLabel` |
| Origin-aware | Anything that opens grows out of the control that opened it, not from the centre of the window. | Custom popovers, menus and panels. System menus, pop-up buttons and popovers already do this, so keep using them. | `.transition(.originAware(anchor))` |
| Search expand | A search button widens into a search field from where it sits. ⌘F opens it; Esc clears and closes it. | Long lists people need to find things in, such as fixes and issues. Not on short lists. | `ExpandingSearchField` |
| Liquid heart | A heart that fills with a liquid motion when something is liked. | Only where a tool has likes or favourites. No tool has them yet. | None yet |

## Rules every pattern keeps

- **Reduce Motion.** Nothing squashes, glides, pulses or spins. Changes happen
  at once. The hold-to-confirm fill still runs, because it is a progress
  indicator, not movement, and it is the only sign of how long is left.
  The spinner becomes a still hourglass.
- **Increase Contrast.** Control edges use the 3:1 border colour (WCAG 2.2
  SC 1.4.11).
- **Reduce Transparency.** No pattern uses see-through materials.
- **Keyboard.** Every control works with Tab, Space and Return, and shows a
  focus ring. Segmented controls also move with the arrow keys. Hold to
  confirm opens a confirmation dialogue from the keyboard, as it does for a
  click, because holding is hard for some people (WCAG 2.2 SC 2.1.1).
- **VoiceOver.** Each control reads as what it is: a switch or checkbox with
  its state, a button, or a selected choice. Placeholders read as "Preparing
  the preview…" or similar; hold-to-confirm buttons ask for confirmation.
- **Motion budget.** Use only the timings in `OUXMotion`: press feedback
  (spring, 0.22 s), glide (spring, 0.32 s) and handoff (ease, 0.25 s).
- **Typography.** Labels use the shared text styles (Atkinson Hyperlegible
  Next, left aligned, never justified) and grow with the app's text size.

## Licence

This document is licensed under CC BY 4.0.
