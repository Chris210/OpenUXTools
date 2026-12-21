# EverySlide website migration

The production marketing site and 37 accessibility guides now live at [everyslide.co.uk](https://everyslide.co.uk/) in [Chris210/everyslide-website](https://github.com/Chris210/everyslide-website). The legacy paths in this directory are permanent page-level HTML redirects with corresponding canonical URLs and accessible fallback links. Retain them so existing inbound links continue to work. GitHub Pages is static, so these are immediate meta-refresh redirects rather than server-side HTTP 301 responses.

Maintain the production website in its dedicated repository and keep the source-backed Markdown in `docs/accessibility/` consistent for future changes. Add future guides and their sitemap entries in the dedicated website repository. Archive/history of the original HTML remains in Git. The release page and Sparkle feed under `site/public/updates/every-slide/` remain separate and must not be redirected or changed by this migration.

The homepage and other Open UX Tools pages stay here. Submit the standalone site's sitemap at https://everyslide.co.uk/sitemap.xml to Google Search Console and Bing Webmaster Tools. Maintain the original site's sitemap only for its own indexable pages.
