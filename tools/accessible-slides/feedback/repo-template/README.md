# EverySlide user testing responses (private)

Anonymous System Usability Scale (SUS) responses sent from EverySlide's Help › User Testing… window.

- [`SUMMARY.md`](SUMMARY.md): number of responses, mean SUS score, and the mean for each app version.
- [`sus-responses.xlsx`](sus-responses.xlsx): the spreadsheet. The Summary sheet works out the mean, standard deviation, median, range, 95% confidence interval and the mean for each version with formulas; the Responses sheet scores each response.
- [`sus-responses.csv`](sus-responses.csv): the same data as plain text.
- `responses/`: one file per response (the source; the three files above are rebuilt from it).

Each response holds only the date (no time), the ten answers, an optional comment, and the app version and build. No IP address, device details, language or names.

**If a comment contains personal data**, delete that response's file in `responses/`. The next response rebuilds the spreadsheet without it. To rebuild at once: `pip install openpyxl==3.1.5 && python3 scripts/record_sus.py rebuild`, then commit.

SUS score = 2.5 × ((sum of odd items − 5) + (25 − sum of even items)) (Brooke, 1996). Scores run from 0 to 100 and are not percentages.

How it works and how to set it up: `tools/accessible-slides/feedback/README.md` in [Chris210/OpenUXTools](https://github.com/Chris210/OpenUXTools). Code: GPL 3.0 or later.

Brooke, J. (1996) ‘SUS: a “quick and dirty” usability scale’, in Jordan, P.W., Thomas, B., Weerdmeester, B.A. and McClelland, I.L. (eds) Usability Evaluation in Industry. London: Taylor & Francis, pp. 189–194.
