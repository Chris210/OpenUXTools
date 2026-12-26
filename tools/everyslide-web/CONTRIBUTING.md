# Contributing to EverySlide for the web

- **Checks and fixes** belong in the shared engine, [`tools/accessible-slides/engine`](../accessible-slides/engine). Change them there, never here, so that the Mac app and the web version stay the same.
- **After any engine change**, run `npm run check` and `npm test --workspace tools/everyslide-web` from the repository root. If the type check reports a missing option in `OPTION_USE`, decide how the page should use it, then add it.
- **Screens and wording** belong in `src/`.
- Test each change with the keyboard alone, at 320 pixels wide, in light and dark, and with reduced motion on.

Please follow the project-wide [contributing guide](../../CONTRIBUTING.md).
