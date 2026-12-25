# EverySlide templates

Nine accessible slide templates. Five are for an occasion: Teaching, Meetings, Occasions, Company and Conference. Four put the needs of one group first: Colour Blind Friendly, Dyslexia Friendly, Autism Friendly and ADHD Friendly. Each has a light and a dark file, as `.pptx` and `.odp`. People download them from [everyslide.co.uk](https://everyslide.co.uk/resources/), so the finished files are kept in the [website repository](https://github.com/Chris210/everyslide-website), not here.

- `source/decks.py` holds the colours, layouts and starter slides of the first five, and the parts all nine share.
- `source/specialised.py` holds the same for the other four.
- `source/kit.py` turns them into PowerPoint files.
- `source/odp.py` makes the `.odp` files with LibreOffice and repairs what it loses.
- `source/check.mjs` runs every EverySlide check at level AAA.
- `README.txt` and `LICENSE.txt` go into the download.

## Build

You need Python 3 with `python-pptx`, `segno` and `Pillow`, LibreOffice, and Node.js 22.

```sh
source/build.sh <path to everyslide-templates.zip>
```

## The four specialised templates

| Template | Design choice | Why |
| --- | --- | --- |
| Colour Blind Friendly | A shape, pattern or name with every colour. Orange, blue and near-black, which stay apart in a simulation of three types of colour blindness (contrast between any two is at least 2.6 to 1). | Crameri et al. (2020); WCAG 2.2, 1.4.1 |
| Dyslexia Friendly | 28-point reading text, new words split into beats with their real spelling, short lines from one strong left edge, plain sans serif, no italics, a warm page. | Rello and Baeza-Yates (2013); Rello and Bigham (2017); Burt and Long (2011) |
| Autism Friendly | Muted colours, literal words, exact times, a strip with "Now" and "Next" in one place, few pictures. | Raymaker et al. (2019); Kalandadze et al. (2018); Hanley et al. (2017) |
| ADHD Friendly | One task on a slide with its length and the clock time when it stops, no decorative pictures, a pause, and one accent colour that always means "now". | Forster et al. (2014); Sundararajan and Adesope (2020); Metcalfe et al. (2023) |

## How the templates support learning

Version 1.2 follows a review from an educational psychology viewpoint.

| Design choice | Where | Why |
| --- | --- | --- |
| People recall the points before they see them, then check. | Teaching, Conference, Colour Blind Friendly, Dyslexia Friendly | Yang et al. (2021) |
| Last week's ideas come back this week. | Teaching | Ruitenburg et al. (2026) |
| Two drawings side by side, with one change between them. | Teaching | Design judgement |
| Speaker notes ask for key points in the presenter's own words, not a reading of the slide. | All | Adesope and Nesbit (2012) |
| Labels sit beside what they describe, and extras are left out. | All | Noetel et al. (2021) |
| Views are asked for before a suggestion is shown. | Meetings | Design judgement |
| The slide about EverySlide is hidden while presenting. | All | Design judgement |

## Limits

The studies support the principles, not these exact layouts. The "Now" and "Next" strip, the pause, the progress bar, the text sizes and the choice of colours are design judgements. Nobody has yet tested the templates with people from these groups. We read the abstracts of the studies, not always the full papers.

## Licence

The templates are **not** under the licences used in the rest of this repository. They are © 2026 Christopher J. Parker, CC BY-NC 4.0, with an extra permission to present with them at work, in paid teaching and at paid events. See [LICENSE.txt](LICENSE.txt). That covers the slide designs and sample text in `source/decks.py` and `source/specialised.py` and the files built from them. The scripts are GPL 3.0 or later, like the rest of the code.

## Sources

- Adesope, O. and Nesbit, J. (2012) Verbal redundancy in multimedia learning environments: a meta-analysis. *Journal of Educational Psychology*.
- Burt, J. S. and Long, J. (2011) Are word representations abstract or instance-based? Effects of spelling inconsistency in orthographic learning. *Canadian Journal of Experimental Psychology*, 65(3), 214–228. [doi:10.1037/a0023708](https://doi.org/10.1037/a0023708). The people in this study were not chosen for dyslexia.
- Metcalfe et al. (2023) Time-perception deficits in attention-deficit/hyperactivity disorder. *Developmental Neuropsychology*.
- Noetel, M. et al. (2021) Multimedia design for learning: an overview of reviews. *Review of Educational Research*.
- Ruitenburg et al. (2026) A meta-analysis of retrieval, distributed and interleaved practice in authentic school classrooms. *Educational Psychology Review*.
- Yang, C. et al. (2021) Testing (quizzing) boosts classroom learning. *Psychological Bulletin*.

- Wada, S. *A Dictionary of Color Combinations*. Seigensha. Combinations 151, 207, 84, 221, 268, 295, 50, 139 and 341. Screen values from [Matt DesLauriers' dataset](https://github.com/mattdesl/dictionary-of-colour-combinations) (MIT).
- W3C (2023) [Web Content Accessibility Guidelines 2.2](https://www.w3.org/TR/WCAG22/).
- British Dyslexia Association (2023) Dyslexia Style Guide.
- Crameri, F., Shephard, G. E. and Heron, P. J. (2020) The misuse of colour in science communication. *Nature Communications*, 11, 5444. [doi:10.1038/s41467-020-19160-7](https://doi.org/10.1038/s41467-020-19160-7)
- Forster, S., Robertson, D. J., Jennings, A., Asherson, P. and Lavie, N. (2014) Plugging the attention deficit: perceptual load counters increased distraction in ADHD. *Neuropsychology*, 28(1), 91–97. [doi:10.1037/neu0000020](https://doi.org/10.1037/neu0000020)
- Hanley, M. et al. (2017) Classroom displays: attraction or distraction? Evidence of impact on attention and learning from children with and without autism. *Developmental Psychology*, 53(7), 1265–1275. [doi:10.1037/dev0000271](https://doi.org/10.1037/dev0000271)
- Kalandadze, T., Norbury, C., Nærland, T. and Næss, K.-A. B. (2018) Figurative language comprehension in individuals with autism spectrum disorder: a meta-analytic review. *Autism*, 22(2), 99–117. [doi:10.1177/1362361316668652](https://doi.org/10.1177/1362361316668652). The difference between groups was small when their language ability matched, so literal wording helps some people more than others.
- Raymaker, D. M. et al. (2019) Development of the AASPIRE web accessibility guidelines for autistic web users. *Autism in Adulthood*, 1(2), 146–157. [doi:10.1089/aut.2018.0020](https://doi.org/10.1089/aut.2018.0020)
- Rello, L. and Baeza-Yates, R. (2013) Good fonts for dyslexia. *ASSETS 2013*.
- Rello, L. and Bigham, J. P. (2017) Good background colors for readers: a study of people with and without dyslexia. *ASSETS 2017*.
- Sundararajan, N. and Adesope, O. (2020) Keep it coherent: a meta-analysis of the seductive details effect. *Educational Psychology Review*, 32.
