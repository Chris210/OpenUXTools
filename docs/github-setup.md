# One-off GitHub set-up

These steps are done once, on the GitHub website, by the repository owner. No code is needed.

## 1. Turn on GitHub Pages (the website)

1. Open the repository on GitHub and click **Settings** (top right of the repository, not your account).
2. In the left-hand menu, click **Pages**.
3. Under **Build and deployment**, set **Source** to **GitHub Actions**.

After the next change reaches `main`, the site appears at <https://chris210.github.io/OpenUXTools/>. The **Actions** tab shows progress; a green tick means it is live.

## 2. Allow workflows to create releases

1. **Settings → Actions → General**.
2. Under **Workflow permissions**, choose **Read and write permissions** and click **Save**.

This lets the desktop build attach installers to a draft release.

## 3. Making a desktop release

1. Open the **Actions** tab and click **Desktop release** in the left-hand list.
2. Click **Run workflow**, type a version such as `v0.1.0`, and click the green **Run workflow** button.
3. Wait for every build to show a green tick (about 15 to 30 minutes). Installers for Windows, macOS (Apple silicon and Intel) and Linux are attached to a **draft** release. Nobody else can see it yet.
4. Click **Releases** on the repository front page, open the draft, check the files, and click **Publish release**.

Each finished run also offers the installers as downloadable files on its run page, which is handy for testing before you publish anything.

## About unsigned installers

The installers are not code-signed yet. This means:

- **macOS** will say the app "cannot be opened because the developer cannot be verified". Users right-click the app, choose **Open**, then **Open** again. Removing this warning needs an Apple Developer account (paid, annually).
- **Windows** may show a SmartScreen warning. Users click **More info → Run anyway**. Removing it needs a code-signing certificate.

The web versions have no such warnings.
