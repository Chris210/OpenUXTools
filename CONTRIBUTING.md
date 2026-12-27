# Contributing to Open UX Tools

Thank you for helping. These tools are for UX designers, researchers and educators, and contributions of every kind are welcome: code, design, writing, testing and ideas.

## Ground rules

1. **Open a pull request for every change.** Nothing goes straight into `main`.
2. **Write in UK English** in interface text, code comments and documentation (colour, organise, behaviour).
3. **Accessibility is not optional.** Every change must meet WCAG 2.2 AA: full keyboard operation, screen reader support, visible focus, and respect for reduced motion and the system colour scheme.
4. **Keep data on the device.** No tracking, analytics, remote fonts or accounts unless the user explicitly opts in.
5. **Cite your sources.** If a tool encodes a UX method or heuristic, cite the published source in its README. Never invent a citation.
6. **Keep dependencies few** and compatible with GPL 3.0. Explain any new dependency in your pull request.

## Starting a new tool

1. Copy `tools/starter` to `tools/<your-tool-name>` (lowercase, hyphenated, e.g. `card-sort`).
2. In the new folder, update:
   - `package.json`: `name`, `description`, and the `openuxtools` block (remove `"placeholder": true`).
   - `vite.config.ts`: the `id`, `name`, `shortName` and `description`.
   - `index.html`: the title, description and content.
   - `src-tauri/tauri.conf.json`: `productName`, `identifier` (e.g. `io.github.chris210.openuxtools.card-sort`) and the window title.
   - `src-tauri/Cargo.toml`: the package `name` and `[lib] name`, and the same name in `src-tauri/src/main.rs`.
   - `README.md`: what the tool does, who it is for, and the published sources it draws on.
3. Add the tool to the `tools` matrix in `.github/workflows/release.yml` and to the table in the root `README.md`.
4. Run `npm install` at the repository root. The landing page picks the new tool up automatically.

## Design rules

- Use the shared tokens (`var(--oux-…)`) from `packages/common/src/tokens.css`. Do not hard-code colours, sizes or fonts in a tool.
- If you need a new token, add it to the shared file so every tool can use it, and run `npm run check:contrast`.
- Apply Gestalt principles: group related controls (proximity, common region), keep similar things looking similar, and keep layouts calm and predictable.
- Never justify text, and use bold rather than italics for emphasis.
- Follow the shared [interaction patterns](docs/interaction-patterns.md): toggle squash, hold to confirm for deletes, pill glide, skeleton handoff, button to progress, origin-aware menus and search expand, each with its Reduce Motion, keyboard and VoiceOver rules.
- Check every interface change against the 17 [polish rules](docs/ui-polish-rules.md).

## Before you open a pull request

```sh
npm run check         # TypeScript and colour contrast checks
npm run build:pages   # the full website builds
```

Then test by hand:

- Use the tool with the keyboard alone (Tab, Shift+Tab, Enter, Space, Escape, arrow keys).
- Try it with a screen reader (VoiceOver on macOS: Cmd+F5; NVDA on Windows).
- Switch the system between light and dark mode, and turn on reduced motion.
- Zoom the browser to 200% and check nothing is cut off.

## Licences of contributions

By contributing, you agree that your code is licensed under GPL 3.0 or later, and your documentation and design assets under CC BY 4.0, as described in the [README](README.md#licences).
