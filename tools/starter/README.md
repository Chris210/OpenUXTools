# Starter (placeholder)

This is **not a real tool**. It exists to prove that the Open UX Tools foundation builds correctly, as a web app, an offline Progressive Web App and a desktop app, and to act as a template for new tools.

It shows:

- whether it is running in a browser or as the desktop app;
- whether offline support is ready;
- a button that sends a test message to screen readers.

## Start a new tool from this one

See [Starting a new tool](../../CONTRIBUTING.md#starting-a-new-tool).

## Commands

Run these from the repository root:

```sh
npm run dev --workspace tools/starter            # web version at http://localhost:5173
npm run build --workspace tools/starter          # web build in tools/starter/dist
npm run desktop:dev --workspace tools/starter    # desktop app (needs Rust)
npm run desktop:build --workspace tools/starter  # desktop installer
```

## Sources

This placeholder encodes no UX method. Shared design and accessibility sources are listed in the [root README](../../README.md#design-and-accessibility-foundations).

## Licence

Code: [GPL 3.0 or later](LICENSE). Documentation and design assets: [CC BY 4.0](../../LICENSE-DOCS).
