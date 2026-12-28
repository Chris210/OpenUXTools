# Presentation accessibility software for universities

Choose and pilot presentation accessibility software for your university, with questions for teaching, IT and procurement.

Open UX Tools · Updated 27 December 2026

Choose software around the whole teaching job: writing slides, repairing older ones, delivering them and supporting staff. No single tool covers all four.

PowerPoint’s built-in checker helps staff as they write. EverySlide is a free option for improving existing decks. There is a Mac app, which is signed and notarised, and a [web version](https://everyslide.co.uk/check/) for .pptx, .ppsx and .potx files that needs no installation and also works on Windows. The code is public and there is no service agreement. For Word documents, a task pane inside PowerPoint or contracted support, look at a commercial tool such as Grackle Office. See [the three compared](https://everyslide.co.uk/compare/).

## Choose against real teaching needs
| Requirement | What to examine |
| --- | --- |
| Device coverage | Which devices staff use. EverySlide for Mac needs macOS 14 or later. Its web version runs in a browser and opens .pptx, .ppsx and .potx files |
| File retention | Whether source files stay intact and where outputs and reports are stored |
| Correction workflow | Whether findings are actionable; whether suggested changes are reviewable |
| Evidence | Supported WCAG criteria, limitations, accessible exports and independent testing |
| Procurement | License, approved software, support, accessibility of the checker itself and data handling |

## Run a fair local pilot
Choose five non-sensitive decks from different disciplines (text-heavy, diagrams, data charts, tables, media). Prepare a baseline assessment against your institution's requirements. Let staff try the tools on copies and record missed findings, accepted and rejected fixes, review time and usability. Ask learners with different access needs to evaluate the actual files, with appropriate consent.

Compare the results in a documented pilot rather than assuming a particular product or one number is sufficient. Avoid asking staff to remove disciplinary detail; provide accessible equivalents while retaining the original learning outcomes.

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

## Recommended rollout
Train authors in the built-in accessibility checker and presentation design. Offer optional tools for repairing existing decks and a shared review checklist. Assign ownership for unresolved issues and arrange specialist help when necessary. Follow local policies about document accessibility, approved software and alternatives.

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
