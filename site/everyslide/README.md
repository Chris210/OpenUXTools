# EverySlide marketing site

Static, indexable HTML pages styled after EverySlide’s native macOS design system. No upload, presentation processing or browser version of the app is included. The existing Sparkle update feed is maintained separately under `site/public/updates/every-slide/`.

The guide HTML mirrors the Markdown in `docs/accessibility/`. When updating an article, update both its Markdown and HTML. Add new pages to `site/vite.config.ts` and `site/public/sitemap.xml`.

The social image is an illustration, not a screenshot. Search Console and Bing Webmaster Tools can be set up with the URL-prefix property https://chris210.github.io/OpenUXTools/ and submitted sitemap https://chris210.github.io/OpenUXTools/sitemap.xml. Gumroad CTAs use distinct UTM content tags for attribution. No analytics cookies or third-party scripts are added.

## macOS visual identity

The CSS follows the app's `Design/Tokens.swift` and `Design/Glass.swift`: Atkinson Hyperlegible Next, neutral opaque panels, blue accent, round controls and a translucent floating navigation bar with an opaque fallback. The web icon uses the four existing artwork layers and light blue gradient from `macos/AccessibleSlides/AppIcon.icon`; it is a web rendering, not Apple's compiled Icon Composer output. The hero preview is a non-interactive illustration of the real Preview Changes workflow, not a screenshot. The app, release archives and appcast are unchanged.

## Knowledge centre

The guide directory at `everyslide/guides/` is a static HTML collection with topic-level navigation and cross-links. Articles have canonical URLs, per-page descriptions, Article metadata, visible Open UX Tools attribution and publication/update dates. Maintain the Markdown mirrors and sitemap/build inputs together. The optional project-level `llms.txt` is a compact link list for discovery, not an indexing or recommendation guarantee. Tool comparisons are documented-feature comparisons, not independent test results.
