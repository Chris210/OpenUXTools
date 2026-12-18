#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Records anonymous System Usability Scale (SUS) responses from EverySlide.

Run by .github/workflows/sus-feedback.yml when the relay sends a
repository_dispatch event. Three commands:

  record   check the payload in $SUS_PAYLOAD and save it as one JSON file
  rebuild  rebuild sus-responses.csv, sus-responses.xlsx and SUMMARY.md
  notify   email the feedback address that a new response has arrived

Nothing personal is stored: the ten answers, an optional comment, the app
version and build, and the date (UTC, no time). The relay drops everything
else before this script sees it, and this script checks it all again.

SUS scoring (Brooke, 1996): odd items score (answer − 1), even items score
(5 − answer); the sum of the ten item scores × 2.5 gives 0 to 100.
"""

from __future__ import annotations

import csv
import datetime as dt
import json
import os
import re
import smtplib
import sys
from email.message import EmailMessage
from pathlib import Path
from statistics import mean, median, stdev

ROOT = Path(os.environ.get("SUS_DATA_DIR", ".")).resolve()
RESPONSES = ROOT / "responses"
CSV_PATH = ROOT / "sus-responses.csv"
XLSX_PATH = ROOT / "sus-responses.xlsx"
SUMMARY_PATH = ROOT / "SUMMARY.md"
LAST_PATH = ROOT / ".last-response.json"  # for notify; not committed

ITEMS = [
    "I think that I would like to use this system frequently.",
    "I found the system unnecessarily complex.",
    "I thought the system was easy to use.",
    "I think that I would need the support of a technical person to be able to use this system.",
    "I found the various functions in this system were well integrated.",
    "I thought there was too much inconsistency in this system.",
    "I would imagine that most people would learn to use this system very quickly.",
    "I found the system very cumbersome to use.",
    "I felt very confident using the system.",
    "I needed to learn a lot of things before I could get going with this system.",
]

KEYS = {"answers", "appVersion", "build", "comment"}
VERSION = re.compile(r"^\d{1,3}\.\d{1,3}(\.\d{1,3})?$")
BUILD = re.compile(r"^\d{1,6}$")
MAX_COMMENT = 2000
# A ceiling on how many responses one day can add, so a flood of fake
# submissions cannot fill the repository. Real use is far below this.
DAILY_CAP = int(os.environ.get("SUS_DAILY_CAP", "100"))
# Control characters (other than tab and new line) are removed: they have no
# place in a comment and some break spreadsheet files.
CONTROL = re.compile(r"[\x00-\x08\x0b-\x1f\x7f]")


class InvalidPayload(ValueError):
    pass


def validate(payload: object) -> dict:
    """Returns a clean copy of the payload, or raises InvalidPayload."""
    if not isinstance(payload, dict) or set(payload) != KEYS:
        raise InvalidPayload("payload must have exactly: " + ", ".join(sorted(KEYS)))
    answers = payload["answers"]
    if (
        not isinstance(answers, list)
        or len(answers) != 10
        or any(type(a) is not int or not 1 <= a <= 5 for a in answers)
    ):
        raise InvalidPayload("answers must be ten whole numbers from 1 to 5")
    version, build, comment = payload["appVersion"], payload["build"], payload["comment"]
    if not isinstance(version, str) or not VERSION.match(version):
        raise InvalidPayload("appVersion must look like 1.0.9")
    if not isinstance(build, str) or not BUILD.match(build):
        raise InvalidPayload("build must be a whole number")
    if not isinstance(comment, str):
        raise InvalidPayload("comment must be text")
    comment = CONTROL.sub("", comment).replace("\r\n", "\n").replace("\r", "\n").strip()
    if len(comment) > MAX_COMMENT:
        raise InvalidPayload(f"comment must be {MAX_COMMENT} characters or fewer")
    return {"answers": answers, "appVersion": version, "build": build, "comment": comment}


def sus_score(answers: list[int]) -> float:
    odd = sum(answers[i] - 1 for i in range(0, 10, 2))
    even = sum(5 - answers[i] for i in range(1, 10, 2))
    return (odd + even) * 2.5


def record(payload_text: str, run_id: str, today: dt.date | None = None) -> Path | None:
    """Saves one response. Returns its path, or None if today's cap is reached."""
    today = today or dt.datetime.now(dt.timezone.utc).date()
    if not re.fullmatch(r"\d{1,20}", run_id):
        raise InvalidPayload("run id must be a number")
    try:
        payload = json.loads(payload_text)
    except json.JSONDecodeError as error:
        raise InvalidPayload("payload is not JSON") from error
    clean = validate(payload)
    RESPONSES.mkdir(parents=True, exist_ok=True)
    path = RESPONSES / f"{today.isoformat()}-{run_id}.json"
    if path.exists():  # a retried run: already saved
        return path
    if len(list(RESPONSES.glob(f"{today.isoformat()}-*.json"))) >= DAILY_CAP:
        return None
    record_ = {"date": today.isoformat(), **clean}
    path.write_text(json.dumps(record_, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return path


def load() -> list[dict]:
    rows = []
    files = sorted(
        RESPONSES.glob("*.json"),
        key=lambda p: (p.name[:10], int(p.stem[11:]) if p.stem[11:].isdigit() else 0),
    )
    for number, path in enumerate(files, start=1):
        data = json.loads(path.read_text(encoding="utf-8"))
        clean = validate({k: data.get(k) for k in KEYS})
        rows.append({"response": number, "date": data["date"], "file": path.name, **clean,
                     "score": sus_score(clean["answers"])})
    return rows


def version_key(version: str) -> tuple[int, ...]:
    return tuple(int(part) for part in version.split("."))


def safe_cell(text: str) -> str:
    """Stops a comment being read as a formula by Excel, Numbers or LibreOffice."""
    return "'" + text if text[:1] in ("=", "+", "-", "@", "\t") else text


def write_csv(rows: list[dict]) -> None:
    with CSV_PATH.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle)
        writer.writerow(["Response", "Date", "App version", "Build",
                         *[f"Q{i}" for i in range(1, 11)], "SUS score", "Comment"])
        for row in rows:
            writer.writerow([row["response"], row["date"], row["appVersion"], row["build"],
                             *row["answers"], f"{row['score']:g}", safe_cell(row["comment"])])


def write_xlsx(rows: list[dict]) -> None:
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font
    from openpyxl.utils import get_column_letter

    bold = Font(bold=True)
    book = Workbook()

    sheet = book.active
    sheet.title = "Responses"
    headers = ["Response", "Date", "App version", "Build",
               *[f"Q{i}" for i in range(1, 11)], "SUS score", "Comment"]
    sheet.append(headers)
    for cell in sheet[1]:
        cell.font = bold
    for r, row in enumerate(rows, start=2):
        sheet.cell(r, 1, row["response"])
        sheet.cell(r, 2, dt.date.fromisoformat(row["date"])).number_format = "yyyy-mm-dd"
        for c, value in ((3, row["appVersion"]), (4, row["build"])):
            sheet.cell(r, c).value = value
            sheet.cell(r, c).data_type = "s"
        for i, answer in enumerate(row["answers"]):
            sheet.cell(r, 5 + i, answer)
        # Brooke (1996): odd items (E, G, I, K, M) score answer − 1; even
        # items (F, H, J, L, N) score 5 − answer; the total × 2.5.
        sheet.cell(r, 15, f"=IF(COUNT(E{r}:N{r})=10,2.5*((SUM(E{r},G{r},I{r},K{r},M{r})-5)"
                          f"+(25-SUM(F{r},H{r},J{r},L{r},N{r}))),\"\")")
        comment = sheet.cell(r, 16)
        comment.value = row["comment"]
        comment.data_type = "s"  # never a formula, whatever it starts with
        comment.alignment = Alignment(wrap_text=True, vertical="top")
    for c, width in enumerate([10, 12, 12, 8, *[5] * 10, 10, 60], start=1):
        sheet.column_dimensions[get_column_letter(c)].width = width
    sheet.freeze_panes = "E2"

    last = max(len(rows) + 1, 2)
    scores = f"Responses!$O$2:$O${last}"
    versions = f"Responses!$C$2:$C${last}"

    summary = book.create_sheet("Summary", 0)
    summary.column_dimensions["A"].width = 34
    summary.column_dimensions["B"].width = 14
    summary.column_dimensions["C"].width = 14
    summary.append(["EverySlide: System Usability Scale (SUS)"])
    summary["A1"].font = Font(bold=True, size=14)
    summary.append(["SUS score = 2.5 × ((sum of odd items − 5) + (25 − sum of even items)), "
                    "Brooke (1996). Scores run from 0 to 100 and are not percentages."])
    summary.append([])
    summary.append(["All versions"])
    summary["A4"].font = bold
    stats = [
        ("Responses (n)", f"=COUNT({scores})"),
        ("Mean SUS score", f"=IFERROR(AVERAGE({scores}),\"\")"),
        ("Standard deviation", f"=IF(COUNT({scores})>1,STDEV({scores}),\"\")"),
        ("Median", f"=IFERROR(MEDIAN({scores}),\"\")"),
        ("Lowest", f"=IFERROR(MIN({scores}),\"\")"),
        ("Highest", f"=IFERROR(MAX({scores}),\"\")"),
        ("95% confidence interval, lower (t)",
         f"=IF(COUNT({scores})>1,B6-TINV(0.05,B5-1)*B7/SQRT(B5),\"\")"),
        ("95% confidence interval, upper (t)",
         f"=IF(COUNT({scores})>1,B6+TINV(0.05,B5-1)*B7/SQRT(B5),\"\")"),
    ]
    for label, formula in stats:
        summary.append([label, formula])
    for r in range(6, 13):
        summary.cell(r, 2).number_format = "0.0"

    row = len(stats) + 6
    summary.cell(row, 1, "By app version").font = bold
    summary.cell(row + 1, 1, "App version").font = bold
    summary.cell(row + 1, 2, "Responses (n)").font = bold
    summary.cell(row + 1, 3, "Mean SUS score").font = bold
    row += 2
    for version in sorted({r["appVersion"] for r in rows}, key=version_key):
        cell = summary.cell(row, 1, version)
        cell.data_type = "s"
        summary.cell(row, 2, f"=COUNTIF({versions},A{row})")
        summary.cell(row, 3, f"=IFERROR(AVERAGEIF({versions},A{row},{scores}),\"\")").number_format = "0.0"
        row += 1

    row += 1
    summary.cell(row, 1, "Mean answer per item (1–5)").font = bold
    row += 1
    for i, item in enumerate(ITEMS):
        column = get_column_letter(5 + i)
        summary.cell(row, 1, f"Q{i + 1}. {item}").alignment = Alignment(wrap_text=True)
        summary.cell(row, 2, f"=IFERROR(AVERAGE(Responses!{column}2:{column}{last}),\"\")").number_format = "0.00"
        row += 1

    book.save(XLSX_PATH)


def summarise(rows: list[dict]) -> dict:
    scores = [r["score"] for r in rows]
    by_version: dict[str, list[float]] = {}
    for r in rows:
        by_version.setdefault(r["appVersion"], []).append(r["score"])
    return {
        "n": len(scores),
        "mean": mean(scores) if scores else None,
        "sd": stdev(scores) if len(scores) > 1 else None,
        "median": median(scores) if scores else None,
        "by_version": {v: (len(s), mean(s)) for v, s in sorted(by_version.items(), key=lambda kv: version_key(kv[0]))},
    }


def fmt(value: float | None) -> str:
    return "–" if value is None else f"{value:.1f}"


def write_summary(rows: list[dict]) -> dict:
    s = summarise(rows)
    lines = [
        "# EverySlide: System Usability Scale (SUS) responses",
        "",
        "Updated automatically when a response arrives. Open `sus-responses.xlsx` for the",
        "spreadsheet with formulas, or `sus-responses.csv` for the raw data.",
        "",
        f"- Responses: **{s['n']}**",
        f"- Mean SUS score: **{fmt(s['mean'])}**",
        f"- Standard deviation: {fmt(s['sd'])}",
        f"- Median: {fmt(s['median'])}",
        "",
        "| App version | Responses | Mean SUS score |",
        "| --- | ---: | ---: |",
        *[f"| {v} | {n} | {m:.1f} |" for v, (n, m) in s["by_version"].items()],
        "",
        "SUS score = 2.5 × ((sum of odd items − 5) + (25 − sum of even items)) (Brooke, 1996).",
        "Scores run from 0 to 100 and are not percentages.",
        "",
    ]
    SUMMARY_PATH.write_text("\n".join(lines), encoding="utf-8")
    return s


def rebuild() -> tuple[list[dict], dict]:
    rows = load()
    write_csv(rows)
    write_xlsx(rows)
    return rows, write_summary(rows)


def notify(new_file: str) -> None:
    """Emails the feedback address. Skips quietly if SMTP is not set up."""
    host, to = os.environ.get("SMTP_HOST"), os.environ.get("FEEDBACK_EMAIL_TO")
    user, password = os.environ.get("SMTP_USERNAME"), os.environ.get("SMTP_PASSWORD")
    if not (host and to and user and password):
        print("::warning::Email not sent: add the SMTP_* secrets and FEEDBACK_EMAIL_TO (see README).")
        return
    rows = load()
    s = summarise(rows)
    new = next((r for r in rows if r["file"] == new_file), None)
    if new is None:
        print("::warning::New response not found; no email sent.")
        return
    repo = os.environ.get("GITHUB_REPOSITORY", "")
    branch = os.environ.get("DATA_BRANCH", "main")
    body = [
        "A new anonymous SUS response has arrived from EverySlide.",
        "",
        f"This response: SUS score {new['score']:g} (app version {new['appVersion']}, build {new['build']}).",
        f"All responses: n = {s['n']}, mean SUS score {fmt(s['mean'])}"
        + (f", SD {fmt(s['sd'])}" if s["sd"] is not None else "") + ".",
    ]
    if new["appVersion"] in s["by_version"]:
        n, m = s["by_version"][new["appVersion"]]
        body.append(f"Version {new['appVersion']}: n = {n}, mean SUS score {m:.1f}.")
    if new["comment"]:
        body += ["", "Further comments:", new["comment"]]
    if repo:
        body += ["", f"Spreadsheet: https://github.com/{repo}/blob/{branch}/sus-responses.xlsx",
                 f"Summary: https://github.com/{repo}/blob/{branch}/SUMMARY.md"]
    message = EmailMessage()
    message["Subject"] = f"New EverySlide SUS response (score {new['score']:g})"
    message["From"] = os.environ.get("SMTP_FROM") or user
    message["To"] = to
    message.set_content("\n".join(body))
    port = int(os.environ.get("SMTP_PORT") or "465")
    if port == 465:
        with smtplib.SMTP_SSL(host, port, timeout=30) as smtp:
            smtp.login(user, password)
            smtp.send_message(message)
    else:
        with smtplib.SMTP(host, port, timeout=30) as smtp:
            smtp.starttls()
            smtp.login(user, password)
            smtp.send_message(message)
    print("Email sent.")


def main(argv: list[str]) -> int:
    command = argv[1] if len(argv) > 1 else ""
    if command == "record":
        try:
            path = record(os.environ.get("SUS_PAYLOAD", ""), os.environ.get("RUN_ID", ""))
        except InvalidPayload as error:
            print(f"::error::Response rejected: {error}")
            return 1
        if path is None:
            print("::warning::Daily cap reached; response not saved.")
            return 0
        print(f"saved={path.name}")
        if "GITHUB_OUTPUT" in os.environ:
            with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as out:
                out.write(f"file={path.name}\n")
        return 0
    if command == "rebuild":
        rows, s = rebuild()
        print(f"Rebuilt {len(rows)} responses; mean SUS {fmt(s['mean'])}.")
        return 0
    if command == "notify":
        notify(argv[2] if len(argv) > 2 else "")
        return 0
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv))
