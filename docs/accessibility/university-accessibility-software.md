# Presentation accessibility software for universities

Choose and pilot presentation accessibility software for your university, with questions for teaching, IT and procurement.

Open UX Tools · Updated 30 December 2026

Universities have four jobs here: writing new slides, repairing old ones, publishing them and supporting staff. No single tool covers all four.

PowerPoint’s built-in checker helps staff as they write. EverySlide is a free option for improving existing decks. There is a Mac app, which is signed and notarised, and a [web version](https://everyslide.co.uk/check/) for .pptx, .ppsx and .potx files that needs no installation and also works on Windows. The code is public and there is no service agreement. For Word documents, a task pane inside PowerPoint or contracted support, look at a commercial tool such as Grackle Office. See [the three compared](https://everyslide.co.uk/compare/).

## Questions to ask of any tool

| Area | Ask |
| --- | --- |
| Devices | Does it run on what staff use? EverySlide for Mac needs macOS 14 or later. Its web version runs in a browser and opens .pptx, .ppsx and .potx files |
| Files | Does the original stay intact? Where do the copies and reports go? |
| Fixes | Can staff act on the findings, and review a change before accepting it? |
| Evidence | Which WCAG criteria does it cover, what are its limits, and has anyone independent tested it? |
| Procurement | What are the licence, support and data-handling terms? Is the tool itself accessible? |

## Run a pilot

Take five decks from different subjects, with nothing sensitive in them: one mostly text, one with diagrams, one with charts, one with tables and one with media. Assess each by hand first, so that you know what is wrong with it. Then let staff use the tools on copies.

Record what each tool missed, which fixes staff accepted or rejected, and how long they spent. Ask students with different access needs to try the finished files, with their consent. Do not reduce the result to one score, and do not let anyone cut subject content to improve it.

## EverySlide facts for IT and procurement

| Question | Answer |
| --- | --- |
| Supplier | Open UX Tools, an independent open source project led by Dr Christopher J. Parker. It is not a Loughborough University product. |
| Version described | EverySlide 1.1.0, for macOS 14 or later |
| Web version | [Runs in the browser](https://everyslide.co.uk/check/) with nothing to install. Slides are processed on the device and are not uploaded. It opens .pptx, .ppsx and .potx files and makes 15 of the 16 checks at WCAG level AA. It cannot look for pictures of text. Tested in Chromium, Firefox and WebKitGTK, but not yet in Safari on a Mac, on an iPhone or with a screen reader. |
| Signing | Signed with an Apple Developer ID and notarised by Apple. The hardened runtime is on. EverySlide does not use Apple’s App Sandbox, because it needs to start LibreOffice for some conversions. |
| Accounts and tracking | No account, analytics or tracking |
| WCAG level | Checks against WCAG 2.2 level AA by default. EverySlide for Mac can be set to A, AA or AAA. The web version uses AA. |
| Reports | HTML, CSV or PDF from EverySlide for Mac (PDF needs LibreOffice). HTML and CSV from the web version. A report is not a certificate of conformance. |
| Network use | Contacts GitHub to look for updates. Help, download and feedback links open online pages. Slides are not sent. |
| Optional features that need a decision | Apple Intelligence is off by default and uses only the on-device model. Apple’s Writing Tools are off by default and may send selected text to Apple or ChatGPT if someone turns them on. |
| Licence | GPL-3.0-or-later, with public source code |
| Support | Public issue list. No service agreement or guaranteed response time. |
| Not available | No independent accessibility or security audit, conformance report (VPAT) or managed deployment guide has been published. |

## Roll it out

Teach staff to use the built-in checker first, because it prevents problems. Offer a repair tool for old decks, with a shared checklist. Decide who owns the problems nobody has fixed, and who to call when a deck needs a specialist.

## Sources and further reading

- [EverySlide: documented capabilities, source and limitations](https://github.com/Chris210/OpenUXTools/blob/main/tools/accessible-slides/README.md)
- [Microsoft: Make PowerPoint presentations accessible](https://support.microsoft.com/en-gb/accessibility/powerpoint/make-your-powerpoint-presentations-accessible-to-people-with-disabilities)
- [W3C: Applying WCAG 2 to non-web documents and software (WCAG2ICT)](https://www.w3.org/TR/wcag2ict-22/)
- [WebAIM: PowerPoint accessibility](https://webaim.org/techniques/powerpoint/)

## Related guides

- [Presentation accessibility workflow for learning technologists](learning-technologist-workflow.md)
- [How to make existing lecture slides accessible](accessible-lecture-slides.md)
- [A reproducible presentation accessibility checker benchmark](accessibility-checker-benchmark.md)

[Download EverySlide for Mac](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=university-accessibility-software) · [Web version of this guide](https://chris210.github.io/OpenUXTools/everyslide/guides/university-accessibility-software/)
