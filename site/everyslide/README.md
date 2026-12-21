# EverySlide marketing site

Static, indexable HTML pages based on the EverySlide Figma design. No upload, presentation processing or browser version of the app is included. The existing Sparkle update feed is maintained separately under `site/public/updates/every-slide/`.

The guide HTML mirrors the Markdown in `docs/accessibility/`. When updating an article, update both its Markdown and HTML. Add new pages to `site/vite.config.ts` and `site/public/sitemap.xml`.

The social image is an illustration, not a screenshot. Search Console and Bing Webmaster Tools can be set up with the URL-prefix property https://chris210.github.io/OpenUXTools/ and submitted sitemap https://chris210.github.io/OpenUXTools/sitemap.xml. Gumroad CTAs use distinct UTM content tags for attribution. No analytics cookies or third-party scripts are added.
