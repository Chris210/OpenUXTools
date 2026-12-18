# EverySlide user testing: how responses are saved

Help › User Testing… in EverySlide sends one anonymous System Usability Scale (SUS) response. This folder holds everything that receives it.

```
EverySlide (no token)
   │  POST JSON: answers, comment, appVersion, build
   ▼
relay/            Cloudflare Worker: checks, rate-limits, holds the only token
   │  repository_dispatch "sus-response"
   ▼
Chris210/everyslide-feedback (private)
   repo-template/ is its content: a workflow that checks the response again,
   saves it, rebuilds the spreadsheet and emails the feedback address
```

## Why this design

The app must never contain a GitHub token, because anyone can read it out of the app. So something between the app and GitHub has to hold one. Options considered:

| Option | Secrets in app | Setup | Verdict |
| --- | --- | --- | --- |
| App writes to GitHub directly | A token, readable by anyone | None | Unsafe |
| Google Form + Google Sheet | None | Small | Simplest, but the data would live with Google, not on GitHub |
| **Cloudflare Worker relay → GitHub Actions** | None | Moderate, once | **Chosen**: free, data stays on GitHub, token limited to one private repository |
| Own server | None | Large | Too much to maintain |

## What is stored, and what is not

- Stored: the date (UTC, no time), the ten answers, the comment, the app version and build.
- Not stored anywhere by this design: IP address, device, macOS version, language, time of day, name or email. The Worker never reads the sender's address or headers and has logs turned off. Cloudflare and GitHub, like any network service, see the connection itself; neither is asked to keep it.
- The comment is free text. The app asks people not to type anything that identifies them, but someone could. That is why the responses live in a **private** repository. If a comment does contain personal data, delete that response's file in `responses/` and the next response rebuilds the spreadsheet without it (or run the workflow's script yourself).

## Abuse protection

- Worker: POST to `/sus` only, JSON only, 4 KB maximum, exactly four fields with strict checks (ten whole numbers 1 to 5; version like `1.0.9`; build digits only; comment 2,000 characters at most, control characters removed), and five responses a minute from everyone together (Cloudflare's rate-limit binding, keyed on nothing personal).
- Workflow: checks everything again, refuses more than 100 responses a day, never lets a comment become a spreadsheet formula, and passes the payload through environment variables, never into a shell command.
- Token: a fine-grained token that can reach only `Chris210/everyslide-feedback`, with only Contents: read and write (the permission repository_dispatch needs).

## One-time setup (Chris)

1. **Merge the pull request in `Chris210/everyslide-feedback`.** It adds the workflow, the script and an empty spreadsheet. The workflow only runs from the default branch.
2. **Make a fine-grained GitHub token.** GitHub › Settings › Developer settings › Personal access tokens › Fine-grained tokens › Generate new token. Name: `everyslide-sus-relay`. Expiration: your choice (one year is the longest GitHub suggests; renew it before then). Repository access: Only select repositories › `everyslide-feedback`. Repository permissions: **Contents: Read and write** (Metadata: read is added automatically). Copy the token.
3. **Deploy the relay** (free Cloudflare account; no domain needed). On your Mac, in Terminal:
   ```sh
   cd tools/accessible-slides/feedback/relay
   npx wrangler@4 login                 # opens the browser once
   npx wrangler@4 deploy                # prints https://everyslide-sus.<name>.workers.dev
   npx wrangler@4 secret put GITHUB_TOKEN   # paste the token from step 2
   ```
4. **Set up the email notice.** In `everyslide-feedback` › Settings › Secrets and variables › Actions:
   - Variables tab: `FEEDBACK_EMAIL_TO` = the feedback address (the one in Help › Provide Feedback…).
   - Secrets tab, for Gmail: `SMTP_HOST` = `smtp.gmail.com`, `SMTP_PORT` = `465`, `SMTP_USERNAME` = your Gmail address, `SMTP_PASSWORD` = a Google **app password** (Google Account › Security › 2-Step Verification › App passwords; needs 2-Step Verification on). Optional `SMTP_FROM`. Any other SMTP service works the same way.
   - Without these, responses are still saved; the run just shows a warning instead of emailing.
5. **Put the relay address in the app.** Set `AppInfo.susEndpoint` in `macos/AccessibleSlides/Model/AppInfo.swift` to the address from step 3 with `/sus` on the end (or tell Claude the address).
6. **Test.**
   ```sh
   curl -i -X POST https://everyslide-sus.<name>.workers.dev/sus \
     -H 'content-type: application/json' \
     -d '{"answers":[3,3,3,3,3,3,3,3,3,3],"appVersion":"0.0.1","build":"0","comment":"Test"}'
   ```
   Expect `204`. Within a minute the Actions tab shows a run, the spreadsheet gains a row with a score of 50, and the email arrives. Delete the test file in `responses/` afterwards.

Costs: Cloudflare Workers' free plan and GitHub Actions' free minutes for private repositories are far above what this uses (each response is one short run).

## Files

- `relay/src/index.js`: the Worker. Tests: `node --test tools/accessible-slides/feedback/relay/test/relay.test.mjs` (from the repository root).
- `relay/wrangler.toml`: Worker settings: target repository, no logs, rate limit.
- `repo-template/`: the content of the private repository. `scripts/record_sus.py` saves a response and rebuilds `sus-responses.csv`, `sus-responses.xlsx` (with formulas) and `SUMMARY.md`; tests: `python3 -m unittest discover -s scripts` from `repo-template` (needs `openpyxl`).

## Source

Brooke, J. (1996) ‘SUS: a “quick and dirty” usability scale’, in Jordan, P.W., Thomas, B., Weerdmeester, B.A. and McClelland, I.L. (eds) Usability Evaluation in Industry. London: Taylor & Francis, pp. 189–194.
