# Every Slide updates for macOS

[Release history](https://chris210.github.io/OpenUXTools/updates/every-slide/) reads the [Sparkle feed](https://chris210.github.io/OpenUXTools/updates/every-slide/appcast.xml) directly. The page lists a release as soon as its entry reaches the live feed.

## Configure the app

Set `SUFeedURL` in the Every Slide target's Info tab to the following String.

```text
https://chris210.github.io/OpenUXTools/updates/every-slide/appcast.xml
```

Set `SUPublicEDKey` to the public key from Sparkle's `generate_keys`. Keep the signing key in the release Mac's Keychain. Add the updater to the app and follow the [sandbox instructions](https://sparkle-project.org/documentation/sandboxing/) if App Sandbox is enabled.

## Publish an update

1. Increase the Xcode build number, keep the bundle identifier and app filename stable, and export a Developer ID signed, notarised app. Test the exported build.
2. Put the current [appcast.xml](../site/public/updates/every-slide/appcast.xml) in a local release folder. Keep past feed entries. From the directory containing the exported app, create a ZIP with a unique name. The example below uses version 1.0.1 and build 2.
3. Create a public GitHub release in this repository tagged `every-slide-1.0.1-2` and attach the ZIP. This tag avoids triggering the separate `v*` desktop build workflow. Users can download the ZIP without signing in.
4. Run Sparkle's [generate_appcast](https://sparkle-project.org/documentation/publishing/) on the release Mac. Adapt the tag, filename and tool path for the release.

```sh
# Step 2. Put the current appcast.xml in ./releases first.
ditto -c -k --sequesterRsrc --keepParent "Every Slide.app" releases/EverySlide-1.0.1-2.zip

# Step 4. Use the same ZIP that you attached to the release.
/path/to/Sparkle/bin/generate_appcast \
  --download-url-prefix "https://github.com/Chris210/OpenUXTools/releases/download/every-slide-1.0.1-2/" \
  --maximum-deltas 0 --embed-release-notes ./releases
```

5. Check the new entry's build, download URL and `sparkle:edSignature`. Confirm the URL delivers the same ZIP without logging in. Keep older release assets available.
6. Write the release notes in a plain text file, then run `python3 scripts/every-slide-release.py releases/appcast.xml notes.txt` from the root of the repository. It checks the entry and adds it to `site/public/updates/every-slide/appcast.xml`. Open a pull request. Leave the archives, signing keys and local release folder out of the commit. Releases up to 1.0.15 keep their ZIP files beside the feed, because the feed links to them there.
7. After deployment, check that the new entry is in the live XML, then test an update from the previous build on a Mac. Refresh the Gumroad download separately.
