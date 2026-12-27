# Presentation accessibility research and evidence library

A reading list that separates accessibility standards, design guidance, empirical studies and EverySlide's configurable heuristics.

Open UX Tools · Updated 27 December 2026

The design of EverySlide is informed by published standards, guidance and research. Evidence of preferences, laboratory reading performance and formal accessibility criteria is not interchangeable. Use sources to inform choices, test the actual slide and ask your audience.

## Standards and guidance
| Source | Why it matters |
| --- | --- |
| W3C WCAG 2.2 | Defines success criteria such as contrast and non-text alternatives for web content |
| W3C WCAG2ICT | Informative adaptation guidance for non-web documents and software |
| W3C COGA Content Usable | Additional cognitive accessibility patterns for clarity, focus and orientation |
| British Dyslexia Association style guide | Practical typography, spacing and presentation-of-text guidance |
| UK government accessibility design posters | Practical ways to reduce common design barriers |
| Microsoft and WebAIM | Presentation-specific authoring and manual checking guidance |

## Empirical evidence
Rello and Bigham (2017) studied screen reading using different background colours with 341 participants, including 89 people with dyslexia. Their findings on reading performance in the study context do not establish a universal tint for slides or all learners.

Otermans and colleagues (2026) investigated preferences for presenting information among adults with neurodevelopmental disorders. The study reports preferences; it does not establish that those preferences improve learning outcomes. Do not assume that a person with a particular diagnosis will prefer a specific colour or layout.

Littlemore and colleagues (2011) asked international students at a British university about extracts from four lectures. About 40% of the items that were difficult, although made of familiar words, involved metaphor. When students misread a metaphor, they seemed aware of a difficulty in only about 4% of cases. The study was about lectures, not slides.

## Design decisions versus research findings
EverySlide’s adjustable 24 pt text-size minimum, 40-word or six-object busy-slide flag and sentence-length threshold are product design defaults rather than published universal requirements. Its documentation identifies the evidence underlying the choices and the limitations of their implementation.

| Limit in EverySlide | Where it comes from |
| --- | --- |
| 25 words in a sentence, for universities | GOV.UK’s limit for its own writing (Vincent, 2014) |
| 10, 15 and 20 words in a sentence, for primary school, secondary school and work | Our choices |
| Reading level | The Flesch–Kincaid formula (Kincaid and colleagues, 1975). It was developed with US Navy personnel and looks at the length of words and sentences |
| 9 years of schooling, for secondary school and work | The lower secondary level named in WCAG 2.2 criterion 3.1.5 |
| 6 years for primary school and 13 years for universities | Our choices |
| IELTS reading levels | A rough guide. It joins average scores for exam texts (Taylor and Weir, 2012) to a published comparison of IELTS and CEFR levels. The levels overlap |
| 32 pt text for low vision | Our choice, adapted from UKAAF’s print guidance (2023) |

Use the research as a basis for informed choices, not as a justification for stereotypes. Offer adaptable materials and assess real usability with people in your audience.

## Sources and further reading

- [W3C: Web Content Accessibility Guidelines (WCAG) 2.2](https://www.w3.org/TR/WCAG22/)
- [W3C: Applying WCAG 2 to non-web documents and software (WCAG2ICT)](https://www.w3.org/TR/wcag2ict-22/)
- [W3C: Making Content Usable for People with Cognitive and Learning Disabilities](https://www.w3.org/TR/coga-usable/)
- [British Dyslexia Association: Dyslexia Style Guide 2023 (PDF)](https://cdn.bdadyslexia.org.uk/uploads/documents/Advice/style-guide/BDA-Style-Guide-2023.pdf)
- [UK government: Dos and don’ts on designing for accessibility](https://accessibility.blog.gov.uk/2016/09/02/dos-and-donts-on-designing-for-accessibility/)
- [Microsoft: Make PowerPoint presentations accessible](https://support.microsoft.com/en-gb/accessibility/powerpoint/make-your-powerpoint-presentations-accessible-to-people-with-disabilities)
- [WebAIM: PowerPoint accessibility](https://webaim.org/techniques/powerpoint/)
- [Rello and Bigham (2017): Good Background Colors for Readers](https://doi.org/10.1145/3132525.3132546)
- [Otermans et al. (2026): How do adults with neurodevelopmental disorders prefer information being presented?](https://doi.org/10.1080/09523987.2025.2544118)
- [EverySlide: documented capabilities, source and limitations](https://github.com/Chris210/OpenUXTools/blob/main/tools/accessible-slides/README.md)
- [Littlemore et al. (2011): Difficulties in metaphor comprehension faced by international students](https://doi.org/10.1093/applin/amr009)
- [Taylor and Weir (2012): Automated approaches to establishing context validity in reading tests](https://researchportal.beds.ac.uk/p/en/research-outputs/automated-approaches-to-establishing-context-validity-in-reading--3)
- [Kincaid et al. (1975): Derivation of new readability formulas for Navy enlisted personnel](https://stars.library.ucf.edu/cgi/viewcontent.cgi?article=1055&context=istlibrary)
- [Vincent (2014): Sentence length: why 25 words is our limit](https://insidegovuk.blog.gov.uk/2014/08/04/sentence-length-why-25-words-is-our-limit/)
- [UKAAF (2023): Creating clear print and large print documents (PDF)](https://www.ukaaf.org/wp-content/uploads/2024/12/G003-UKAAF-Creating-clear-print-and-large-print-documents-v4.pdf)

## Related guides

- [Dyslexia-friendly and neuroinclusive presentation design](neuroinclusive-presentations.md)
- [How to make PowerPoint slides dyslexia-friendly](dyslexia-friendly-powerpoint.md)
- [EverySlide WCAG 2.2 coverage matrix: checks, fixes and manual review](wcag-coverage-matrix.md)

[Download EverySlide for Mac](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=presentation-accessibility-research) · [Web version of this guide](https://chris210.github.io/OpenUXTools/everyslide/guides/presentation-accessibility-research/)
