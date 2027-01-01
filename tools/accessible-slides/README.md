# EverySlide — free presentation accessibility checker for Mac

EverySlide is an open-source native macOS application for improving the accessibility of slide decks (PowerPoint, Keynote and OpenDocument). It makes 17 accessibility checks against WCAG 2.2 AA (or 13 at level A, 27 at AAA), applies supported readability and neuroinclusive changes, and saves a new file without changing your original.

**[Download EverySlide for Mac — free, with optional contributions](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=app-readme)**

[Official EverySlide website](https://everyslide.co.uk/) · [Presentation accessibility knowledge centre](https://everyslide.co.uk/guides/)

**Requirements:** macOS 14 Sonoma or later. Keynote and LibreOffice are needed only for relevant conversions.

Your slides are processed on-device, with no account or cloud upload. Optional Apple Intelligence features are disabled by default, and the app may connect to GitHub to check for updates. Review suggested image descriptions and unresolved accessibility issues before sharing a deck. The tool cannot prove WCAG conformance.

[Release history](https://chris210.github.io/OpenUXTools/updates/every-slide/) · [Accessibility guides](../../docs/accessibility/README.md) · [Open UX Tools](../../README.md)

### A quick start for presentation authors

1. Download the app from the link above, open it and choose a slide deck.
2. Select Automatic for supported fixes, or Review Each Change to inspect issues before export.
3. Review suggested titles and descriptions; check the layout and the reading order in the exported copy.
4. Use the optional report to identify unresolved issues and test the result with assistive technology.

EverySlide was called Accessible Slides during early development. The code still lives in `tools/accessible-slides/`, the Xcode project and module are still named `AccessibleSlides`, and the bundle identifier is still `org.openuxtools.accessibleslides`, so settings, saved fix profiles, recent files and the Keynote permission carry over. Decks saved under the old name are recognised, so their slide numbers and comments are not added twice.

**Status:** macOS app released. The Mac app is native Swift and SwiftUI. Later, the same engine will be reused in a Tauri app for Windows, macOS and Linux.

## Open and run it in Xcode

You need a Mac with **Xcode 16 or later** (free from the App Store) and **macOS 14 Sonoma or later**. You do not need Node.js or a developer account to run it.

1. Get the code. In Terminal:
   ```sh
   git clone https://github.com/Chris210/OpenUXTools.git
   cd OpenUXTools
   ```
   Or, on GitHub, choose **Code > Download ZIP** and unzip it.
2. In Finder, open `tools/accessible-slides/macos/` and double-click **EverySlide.xcodeproj**. Xcode opens.
3. At the top of the Xcode window, check that the scheme says **AccessibleSlides** and the destination says **My Mac**.
4. Press **⌘R** (Product > Run). The first build takes a minute or two. The app window then opens.
5. Drop a `.pptx` file on the window, or press **⌘O**.

If Xcode says it cannot sign the app, select the blue **AccessibleSlides** project icon in the left sidebar, choose the **AccessibleSlides** target, open **Signing & Capabilities**, and set **Signing Certificate** to **Sign to Run Locally**. No Apple account is needed for that.

To stop the app, press **⌘Q** in the app, or the square Stop button in Xcode.

## What it does

Two modes, named by what they do: **Automatic** and **Review Each Change**, switched at the top right. The app remembers your last choice; Automatic is the default the first time. The first-run setup and Settings ask one question, **Who is this for?**, where several profiles can be ticked. Both modes share everything a person chooses: the answer, every switch, and what they checked, undid, reordered or reworded in the open presentation. Switching mode loses nothing.

- **Automatic:** the start page says who copies are made for, with **Change…** to open Settings. Add a deck or a [whole folder](#one-presentation-or-a-whole-folder), and the app makes one copy for each of the [profiles](#fix-profiles) in Settings, with nothing else to choose. Each saved copy has **Open**, and **Preview**, which shows that finished copy without making it again: the slides before and after, starting with the slide that changed most, names any missing alt text, and has one button for everything left to check, **Review Items**, which opens Preview in Review Each Change. There one list holds everything left to check, and its **Show** menu narrows it to missing alt text, suggested alt text, slide titles, other items or items outside the profile. The checklist on Export opens the same list with those items. **Other items** are only those of the chosen preset, plus any change you switched on yourself; what the other checks found is in the accessibility report, under its own heading. Automatic asks as little as it can: the place, the format, the reports and whether it asks where to save are all in Settings › Automatic. Once you change something in Preview, **Export Accessible Copy…** saves a new copy, whether or not everything is checked. Screen readers read written alt text as fact, so label-only guesses such as "Image that may show indoor, furniture" are never saved unless you check them. Issues the app cannot fix are listed for you.
- **Review Each Change:** five steps. Import, Choose profiles (tick everyone the copies are for), Choose fixes, Preview (before and after, with undo per change), Export (a copy for each profile, and one for them all). **⌘Z** undoes the last choice made for the deck and **⇧⌘Z** redoes it, in both modes. Choose fixes shows only the fixes the deck needs; **Show all changes** lists the rest. Preview opens while alt text is still being written, and each description is added when it is ready. An export waits for the last one, and can be cancelled.

Alt text and slide titles written by the app are marked **Needs your review** in the app and in the report until a person checks them. The saved presentation is different: if you export without checking, they are written into it as they are, with nothing to mark them. To leave them as comments on their slides instead, change Settings › Automatic. Copies made in Automatic, and copies of a whole folder, always have them as comments.

The export saves, next to the original:

- `name-accessible.pptx`, the accessible copy. For a profile other than Anyone, the name says which, such as `name-accessible (dyslexic).pptx`;
- `name-accessible.report.html`, `.report.csv` or `.report.pdf` (any or all of them), an accessibility report listing what changed, what was skipped and what still needs checking;
- optionally, `name-accessible.profile.json`, your fix profile.

### WCAG level

Settings › General sets the WCAG 2.2 level to check against. AA is the default. A leaves out higher checks such as contrast, and AAA adds stricter ones. Checks above the chosen level are not shown or made. The report names the level and lists what only a person can check at it.

W3C does not recommend AAA as a general policy, because some content cannot meet it, and its guidance on non-web documents (WCAG2ICT) does not cover AAA. How AAA applies to slides is therefore this tool's own reading.

### WCAG 2.2 AA checks (17)

Level A has the same checks without text contrast, non-text contrast, pictures of text, and size of buttons and links.

| Check | Success criterion | What the app does |
|---|---|---|
| Text contrast | 1.4.3 | Changes text colour to reach 4.5:1, or 3:1 for large text, against what is really behind the words, including gradients, patterns, pictures and table styles (see [Contrast over pictures and gradients](#contrast-over-pictures-and-gradients)) |
| Non-text contrast | 1.4.11 | Darkens faint lines and outlines to reach 3:1 |
| Colour is not the only cue | 1.4.1 | Lists charts with no data labels for you to check |
| Alternative text | 1.1.1 | Suggests alt text (on this Mac: Apple's Vision framework or, if you turn it on, Apple Intelligence's on-device model on macOS 27) for you to check; marks decorative images. Also lists arrows and drawings with no description, groups of shapes that may be a diagram (three or more drawn shapes, or two circles; the numbers are this tool's choice), and alt text that PowerPoint marks as AI-generated. A diagram whose shapes are not grouped is not found |
| Reading order | 1.3.2 | Title first, then content, then date, footer and slide number last. Content that already reads sensibly, down each column or across each row, is left alone. Otherwise it goes top to bottom and across each row or, where side-by-side text could be read either way, only top to bottom within each column; if that is not enough, the slide is listed for you to check. Shapes that overlap keep their order, including the title, so nothing is hidden behind a banner or picture |
| Headings and lists | 1.3.1 | Turns bullets and numbers typed as characters into real list formatting |
| Table header rows | 1.3.1 | Turns on the header row when every cell of a table's first row has text; flags tables with a gap in the first row, so you can name each column (see [Table headings](#table-headings)) |
| Merged table cells | 1.3.1 | Lists tables with merged cells for you to check, as Microsoft's checker does with a warning (Microsoft, 2026). They are not counted as failures. A label that covers several rows can be repeated in each row, if you choose |
| Captions for video | 1.2.2 | Lists videos with no caption track, and adds the captions you write, choose or check (see [Video captions](#video-captions)) |
| Slide titles | 2.4.2 | Adds missing titles, replaces ones left over from the template and makes duplicates unique, for you to check |
| Link text | 2.4.4 | Lists links such as "click here" for you to rewrite |
| Timing | 2.2.2 | Removes automatic advance, looping shows and endless animation |
| Flashing content | 2.3.1 | Lists animated GIFs and video for you to check |
| Language | 3.1.1, 3.1.2 | Keeps every language the deck already uses (single or mixed). Text with no language takes the language of the text around it; where that text uses several languages, it is listed for review instead of guessed |
| Video and audio alternatives | 1.2.1, 1.2.3, 1.2.5 | Lists each video and sound, so you can check it has a transcript or an audio description |
| Pictures of text | 1.4.5 | Lists pictures in which Apple's Vision framework reads five words or more (Latin alphabet only; five is this tool's choice) |
| Size of buttons and links | 2.5.8 | Enlarges buttons and linked shapes smaller than 24 pixels where there is room; lists the rest |

### Extra checks at AAA (10 more, 27 in all)

| Check | Success criterion | What the app does |
|---|---|---|
| Panels behind text | 1.4.6 | Lightens or darkens a panel on which no text colour reaches 7:1, for you to check. It may change brand colours, and can be switched off |
| Line length and paragraph gaps | 1.4.8 | Lists lines over 80 characters (40 in Chinese, Japanese and Korean) and paragraphs that sit too close |
| Abbreviations | 3.1.4 | Lists abbreviations that are not explained, with the full form when the deck has it |
| Reading level | 3.1.5 | Lists slides in English that need more than nine years of schooling, by the Flesch–Kincaid formula (Kincaid et al., 1975). An estimate, for slides with 30 words or more |
| Line spacing, Left-aligned text | 1.4.8 | The neurodivergent-friendly changes below, counted as accessibility checks |
| Reduce motion | 2.3.3 | As above |
| No sound effects | 2.2.4 | As above |
| Slide numbers | 2.4.8 | As above, and on by default |
| Figures of speech | 3.1.3 | As above |

Some checks also ask for more at AAA: text contrast 7:1 (4.5:1 for large text), buttons 44 pixels, links with the same words must go to the same place, and video needs a full text version and sign language.

### Neurodivergent-friendly changes (27)

Grouped by what each change does. Each setting shows who it mainly helps, as tags such as **Helps: autistic, dyslexic, ADHD**. The tags describe the change, not the person: there is no diagnosis-labelled group, and every change can help anyone.

| Group | Change | What the app does | Helps |
| --- | --- | --- | --- |
| Text and type | Dyslexia-friendly font | Atkinson Hyperlegible Next, Arial, Verdana or OpenDyslexic; text already in one of these is left as it is (see [Choosing OpenDyslexic](#choosing-opendyslexic)) | Dyslexic |
| Text and type | Larger text | At least 24 pt on a standard slide (adjustable; see [Large slides](#large-slides)); text that would no longer fit keeps its size and gets a comment | Dyslexic |
| Text and type | Line spacing | 1.5 for body text. OpenDyslexic keeps single spacing, because its own lines are already as far apart as 1.5 lines of most fonts | Dyslexic |
| Text and type | Left-aligned text | Removes justified alignment so word spacing stays even | Dyslexic |
| Text and type | Bold for emphasis | Bold instead of italics and underlining | Dyslexic |
| Text and type | No continuous capitals | Sentence case, for you to check | Dyslexic |
| Language | Long sentences | Lists sentences over 20 words (adjustable). Wording is never changed | Autistic, dyslexic |
| Language | Reading level | At A and AA, lists slides in English that need more than nine years of schooling (adjustable up to 18, or to an [IELTS band](#ielts-bands-as-a-reading-level-limit)), by the Flesch–Kincaid formula (Kincaid et al., 1975). Good practice, not a WCAG A or AA criterion. An estimate, for slides with 30 words or more. Wording is never changed. At AAA it is the accessibility check above, always at nine years | |
| Language | Paragraphs as bullet points | Turns a paragraph of three or more sentences into bullet points, one sentence each, only where the text box (grown downwards if needed) stays on the slide and touches no other object. Otherwise the paragraph stays and gets a comment. Wording is never changed | Autistic, dyslexic, ADHD |
| Language | Figures of speech | Lists idioms such as “piece of cake” that may be read literally, with a plainer alternative, from a list of about 85 UK idioms kept in the app. Wording is never changed | Autistic |
| Colour and backgrounds | Background colour | Gives every slide one colour before contrast is checked: Dyslexia (yellow), ADHD (blue) or Autism (white). The Dyslexia, ADHD and Autism presets bring their own, and Neurodivergent only in the Mac app brings the blue; otherwise slides keep their backgrounds until you choose one. See [Background colours](#background-colours) | Autistic, dyslexic, ADHD |
| Colour and backgrounds | Soft background | Off-white instead of pure white behind every slide with text to read, including slides that also hold a picture. A slide that is only a picture stays white. A picture or logo with a white box around it can show against the off-white | Dyslexic |
| Colour and backgrounds | Plain backgrounds behind text | Replaces picture, pattern and gradient slide backgrounds with a plain colour, for you to check | Autistic, dyslexic |
| Colour and backgrounds | Plain fills instead of patterns | Replaces striped, dotted and checked fills with a plain colour that looks like the pattern from a distance | Autistic |
| Colour and backgrounds | Calmer colours (off by default) | Softens large areas of very bright, saturated colour, keeping the hue, for you to check. Text contrast is checked again afterwards | Autistic |
| Motion and sound | Reduce motion | Removes slide transitions and animation | Autistic, ADHD |
| Motion and sound | No sound effects | Removes sounds on transitions and animations; lists videos and sounds that play by themselves | Autistic, ADHD |
| Focus and orientation | Busy slides (off by default) | Lists slides over 40 words or 6 objects (both adjustable) | Autistic, dyslexic, ADHD |
| Focus and orientation | Consistent layout | Moves a title back to where the template puts it, when that is safe; otherwise lists the slide | Autistic, dyslexic |
| Focus and orientation | Overview slide (off by default) | Adds an “In this presentation” slide listing the deck’s sections, or its section and divider slides | ADHD |
| Focus and orientation | Section names | Names sections still called “Default Section” or “Untitled Section” after the title of their first slide, and lists names used more than once. Microsoft (2026) counts default names as an error. English default names only | |
| Focus and orientation | Slide numbers (off by default) | Adds “Slide 3 of 24” to every slide | ADHD |
| Focus and orientation | Reward symbols | Finds stars, trophies, medals, gift boxes and pictures named or described as rewards, badges or stickers, and adds a comment suggesting gold coins. Nothing is changed | Autistic, dyslexic, ADHD |
| Focus and orientation | Leftover text | Lists text left over from a template, such as “Lorem ipsum” or “Click to add text”, for you to replace or delete. English prompts and the usual Latin filler only. Leftover titles are replaced by the Slide titles check instead | ADHD |
| Focus and orientation | Hidden text | Removes text nobody can see but a screen reader still reads (see [Hidden text](#hidden-text)), and invisible characters between letters | |
| Focus and orientation | Speaker notes | Lists slides with no speaker notes, once for the whole deck. Good practice, not a WCAG criterion. The first slide, other title slides and slides EverySlide added are skipped, and your own notes are never changed | |
| Focus and orientation | Speaking prompts (off by default; on in Low vision and Accessibility only) | Adds a block headed “Speaking prompts (EverySlide)” at the top of a slide’s speaker notes, with one line for each picture, chart, diagram, table, equation and video, to remind the speaker to describe it aloud. Alt text you have checked is quoted; otherwise the line says only what to describe. Your own notes stay below, unchanged, and a block already there is left alone | |

Automatic makes the changes in the chosen [preset](#presets). The first one, Anyone, leaves out calmer colours, the overview slide, busy slides, speaking prompts and, below AAA, slide numbers. Calmer colours changes how the presentation looks, and the overview slide and slide numbers add something to it, so they wait for a choice. Nothing rewrites your words: long sentences and figures of speech are listed for you, and images are never added.

Where the tags come from: dyslexic tags follow the British Dyslexia Association style guide; autistic tags follow the Home Office posters on designing for autistic users (simple colours, plain English, simple sentences, simple and consistent layouts; avoid bright contrasting colours, figures of speech and idioms, and cluttered layouts); the motion and sound tags also rest on the sensory reactivity described in DSM-5; ADHD tags follow the W3C COGA patterns on helping users focus and orient (limit interruptions, avoid too much content, a summary of long content, consistent design). Matching a change to a group is this tool’s judgement from those sources, not a published classification.

The speaker notes check follows the W3C Web Accessibility Initiative (2022), which suggests putting information that goes beyond the slide in a handout or in slides with notes. It has no tag, because the one study we found on a single group, deaf and hard of hearing students, had mixed results and tested note takers’ notes and transcripts, not speaker notes (Stinson et al., 2009).

Speaking prompts follow the same source, which asks speakers to describe all relevant visual information. In 90 recorded presentations, 72% of 610 visual elements were not described well enough for people who cannot see the slides (Peng et al., 2021). We found no study that tested prompts in speaker notes, so writing them there is this tool’s own idea.

The bullet points, background colour and reward symbol changes follow Otermans et al. (2026), a survey of 204 UK adults with ADHD, autism, or dyslexia, dyscalculia or dyspraxia. Every group preferred instructions as bullet points over a paragraph, and the gold coin was the most preferred reward icon in every group (the difference between groups was not significant). The study measured preferences, not learning, so these tags rest on preference.

#### IELTS bands as a reading level limit

IELTS scores a person's English, not a text, and we found no published conversion from the Flesch–Kincaid formula to IELTS bands. The four IELTS options therefore join two published sources, and the app calls them a rough guide.

| Option | CEFR level | Limit | Range in the exam texts |
| --- | --- | --- | --- |
| IELTS 4–5 | B1 | 7.9 years | 5 to 10.1 |
| IELTS 5.5–6.5 | B2 | 8.4 years | 5 to 12.3 |
| IELTS 7–8 | C1 | 9.6 years | 5.7 to 16 |
| IELTS 8.5–9 | C2 | 9.9 years | 5.6 to 16.1 |

The limits are the average Flesch–Kincaid grade of the reading texts in the Cambridge English exam at each level (PET, FCE, CAE and CPE), from Taylor and Weir (2012). The bands are those IDP IELTS (2026) matches to each CEFR level, and it says the two scales have no one-to-one correspondence. The averages are close together and the ranges overlap, so the formula separates these levels weakly. Taylor and Weir also note that such formulas look at little more than the length of words and sentences.

#### Background colours

The Dyslexia, ADHD and Autism [presets](#presets) give slides the matching colour. **Neurodivergent only** in the Mac app starts with the ADHD blue. To keep the deck’s own backgrounds, switch **Background colour** off on Choose fixes (in the Mac app also in Settings › Automatic). In the Mac app, the menu under the switch offers the other colours. The change applies one colour to every slide before any contrast check, so text contrast is measured against it. Slides whose background, layout or master holds a picture keep their own background, as with Plain backgrounds behind text. Picture, pattern and gradient backgrounds are only replaced when Plain backgrounds behind text is on. When Text contrast is off, a slide keeps its background if the new colour would leave text below the contrast minimum. Soft background is not used when a colour is chosen.

| Option | Colour | Where the colour comes from |
| --- | --- | --- |
| Default | The deck’s own | Current behaviour |
| Dyslexia | Yellow `#F8FD89` | Otermans et al. (2026): the dyslexia, dyscalculia and dyspraxia group preferred yellow, but the paper gives no colour value. `#F8FD89` is the yellow Rello and Bigham (2017) tested with 341 readers (89 with dyslexia); warm backgrounds (peach, orange, yellow) were read significantly faster than cool ones (blue, blue grey, green). Peach was fastest overall; yellow was third and is used because Chris asked for yellow. The hex value is as published in Rello and Bigham (2017). |
| ADHD | Blue `#D6E9F8` (our choice) | Otermans et al. (2026): the ADHD group preferred blue. No study we found gives a shade of blue for readers with ADHD, so this pale blue, which keeps black text above 15:1, is this tool’s choice. Rello and Bigham (2017) found their blue (`#96ADFC`) slowed reading for readers with and without dyslexia. |
| Autism | White `#FFFFFF` | Otermans et al. (2026): the autistic group preferred white, with blue a close second. This differs from the BDA advice against white backgrounds for dyslexic readers. |

The 24 pt minimum, the 40-word and 6-object busy slide thresholds and the 20-word sentence threshold are adjustable defaults chosen for this tool. They are not taken from a published source. COGA advises keeping text succinct but gives no sentence length. The nine-year reading level is the end of lower secondary education, the limit in WCAG 2.2 success criterion 3.1.5 (level AAA); no published source we found sets one for university teaching.

**Review issues** opens with one plain sentence: whether accessibility issues were found, and how many of its slides have issues. A short table shows how serious each kind of issue is (accessibility failures, items to check, suggestions; the only use of colour). Each issue in the list says who fixes it.

#### Choosing OpenDyslexic

OpenDyslexic is offered because some people prefer it, not because it is proven to help. A meta-analysis of 15 studies (N = 688) found no reliable effect of dyslexia fonts on reading, g = −0.04, 95% CI −0.15 to 0.07 (Azzarello et al., 2026). A single-subject study of OpenDyslexic itself found no improvement in reading rate or accuracy (Wery and Diliberto, 2017). EverySlide says so beside the choice, and Atkinson Hyperlegible Next stays the default. OpenDyslexic is also about three quarters wider than Atkinson Hyperlegible Next, so more text may move onto extra slides.

### Presets

A preset is an answer to **Who is this for?**: a choice that decides which changes are made. The Mac app can combine several. Automatic and Review Each Change in the Mac app, the Make Slides Accessible action and the [web version](../everyslide-web/README.md) share one list, `engine/src/presets.ts`.

A preset is a starting point, not a claim that it suits everyone in that audience. People with the same diagnosis differ, and what helps one reader can hinder another. The page says so beside the menu, as does the app in Review Each Change and in Settings › Automatic, and every switch can still be changed.

Every preset makes every accessibility (WCAG) change. This table shows the neurodivergent-friendly changes. Dyslexia, Autism and ADHD also ask **Where will they use it?**: Primary school, Secondary school, University or Work. On Automatic's start page this question is left to Settings › Automatic, and University is used until you change it. The place changes only the two limits below. The design changes stay the same, because we found no evidence that one need calls for a different design in each setting.

| Change | Anyone | Dyslexia | Autism | ADHD | Low vision | Deaf and hard of hearing | English as a Second Language | Accessibility only |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Dyslexia-friendly font | Yes | Yes | – | – | Yes | – | – | – |
| Larger text | Yes | Yes | – | – | Yes | – | – | – |
| Line spacing 1.5 | Yes | Yes | – | – | Yes | – | – | – |
| Left-aligned text | Yes | Yes | – | – | Yes | – | – | – |
| Bold for emphasis | Yes | Yes | – | – | Yes | – | – | – |
| No continuous capitals | Yes | Yes | – | – | Yes | – | – | – |
| Background colour | Your choice | Yellow | White | Blue | Your choice | Your choice | Your choice | – |
| Soft background | Yes | If Background colour is off | – | – | – | – | – | – |
| Plain backgrounds behind text | Yes | Yes | Yes | – | Yes | – | – | – |
| Reduce motion | Yes | – | Yes | Yes | – | Yes | – | – |
| Busy slides | – | Yes | Yes | Yes | – | Yes | – | – |
| Slide numbers | – | – | – | Yes | – | – | – | – |
| Plain fills instead of patterns | Yes | – | Yes | – | Yes | – | – | – |
| Calmer colours | – | – | Yes | – | – | – | – | – |
| No sound effects | Yes | – | Yes | Yes | – | Yes | – | – |
| Long sentences | Yes | Yes | Yes | Yes | – | Yes | Yes | – |
| Reading level | Yes | Yes | Yes | Yes | – | Yes | Yes | – |
| Figures of speech | Yes | – | Yes | – | – | – | Yes | – |
| Consistent layout | Yes | Yes | Yes | – | – | – | – | – |
| Overview slide | – | – | – | Yes | – | – | – | – |
| Paragraphs as bullet points | Yes | Yes | Yes | Yes | – | – | Yes | – |
| Reward symbols | Yes | Yes | Yes | Yes | – | – | – | – |
| Leftover text | Yes | Yes | Yes | Yes | Yes | Yes | Yes | – |
| Speaker notes | Yes | – | – | – | – | Yes | – | – |
| Speaking prompts | – | – | – | – | Yes | – | – | Yes |

Both modes, the Make Slides Accessible action and the web version start from the same switches.

| Preset | Long sentences: lists more than | Reading level: lists more than | Smallest body text |
| --- | --- | --- | --- |
| Anyone, Deaf and hard of hearing, Accessibility only | Your setting (20 words at first) | Your setting (9 years at first) | Your setting (24 pt at first) |
| Primary school (Dyslexia, Autism, ADHD) | 10 words | 6 years of schooling | Your setting |
| Secondary school (Dyslexia, Autism, ADHD) | 15 words | 9 years of schooling | Your setting |
| University (Dyslexia, Autism, ADHD) | 25 words | 13 years of schooling | Your setting |
| Work (Dyslexia, Autism, ADHD) | 20 words | 9 years of schooling | Your setting |
| Low vision | Not listed | Not listed | 32 pt, or your setting if larger |
| English as a Second Language | 20 words | IELTS 5.5–6.5 | Your setting |

At WCAG level AAA, the reading level limit is always nine years.

**Where these come from**

- **Dyslexia, Autism and ADHD** make the changes with that tag in the table [above](#neurodivergent-friendly-changes-26), plus Leftover text, Long sentences and Reading level. A new change joins the right presets when it is given its tags.
- **25 words** is the GOV.UK limit for a sentence (Vincent, 2014). **10 words** for primary schools, **15** for secondary schools and **20** for work are our choices.
- **9 years** is the end of lower secondary education, the limit in WCAG success criterion 3.1.5, used for secondary schools and for work, where readers' education varies. **6 years** for primary schools is our choice, as primary school in England ends after Year 6. It is an upper limit, so it does not suit the youngest classes. Reading level only checks slides with 30 words or more, so it says nothing about many primary school slides. **13 years** for universities is our choice: a student who starts a UK degree at 18 has usually had 13 years of schooling.
- **32 pt** for low vision is our choice. UKAAF (2023) sets clear print at 12 pt or more and large print at 16 pt or more. We applied the same ratio (four thirds) to this tool's 24 pt minimum. UKAAF's guidance is about print, not slides.
- **Deaf and hard of hearing** lists videos because captions improve comprehension (Gernsbacher, 2015; Debevc et al., 2015). It removes sound effects because background sound can mask speech, and more so for listeners with hearing loss (Johnson and Healy, 2024; Ricketts et al., 2026). It removes motion and lists busy slides because early deafness can move attention towards the edge of vision (Proksch and Bavelier, 2002; Dye and Hauser, 2014), and because images and animation affected the attention of deaf and hard of hearing children (Zhu et al., 2026). It lists long sentences and hard slides because of studies of sentence reading (Ning et al., 2026; Gallego et al., 2016), simplified text (Kushalnagar et al., 2018) and vocabulary (Tomazin et al., 2025). None of these gives a limit, so your own settings are used. It lists slides without speaker notes because studying notes or a transcript helped school students, though not college students (Stinson et al., 2009). None of the studies tested slides changed by software, so applying them to slides is our judgement. Many deaf people read very well, and needs differ widely.
- **English as a Second Language** lists figures of speech because Littlemore et al. (2011) found that about 40% of the items that students found difficult, although made of familiar words, involved metaphor, and that students rarely noticed when they had misread one. The IELTS limit is a [rough guide](#ielts-bands-as-a-reading-level-limit).

**What a preset leaves alone:** your font and WCAG level. Presets without a background colour of their own keep the one you chose, except that Accessibility only does not apply any. Choosing a preset sets every switch. In the Mac app the answer and the switches are remembered and shared by both modes and Shortcuts; Settings › Automatic shows the same switches as Choose fixes.

### Large slides

A slide is shown at the size of the screen, whatever its own size, so 24 pt on a slide twice the standard height looks like 12 pt. PowerPoint's standard slide is 7.5 inches (19.05 cm) high. On taller landscape slides, the 24 pt minimum and the sizes that count as large text for contrast (18 pt, or 14 pt bold) are scaled up to match, and so are the slide numbers and slides the app adds. Scaling WCAG's sizes this way is our reading, not something WCAG states. Smaller slides and portrait pages keep the plain point sizes. A landscape poster is judged as if it were shown on a screen; turn Larger text off for one if you do not want its text enlarged.

## Setting up

The first time EverySlide opens, it asks four short questions, one at a time: font, who the slides are for, WCAG 2.2 level, and Automatic or Review Each Change. An example slide beside them changes with each answer. Everything has a default, so pressing Continue four times is enough. **Skip Setup** (Escape) is always there and keeps any answer already given.

- The answers are the same settings as in the Settings window and at the top of the window, so any of them can be changed later. The last screen lists them all with **Change…**.
- The font chosen is kept whoever the slides are for, even if that person's profile would leave fonts alone.
- **Text size** (100% to 200%) is at the top of every page, so anyone who needs larger text can set it before reading on.
- The recommended WCAG level (AA) and font (Atkinson Hyperlegible Next) are flagged.
- The font question has a switch, **Install Accessible Fonts**, on to start with, that copies the fonts EverySlide includes to your own Fonts folder when you finish. Nothing is copied if you skip, or switch it off.
- Opening a presentation closes the setup. It is offered again the next time EverySlide opens, until it is finished or skipped.
- People who used an earlier version are not asked. **EverySlide › Set Up EverySlide…** shows the questions at any time.

The code is `Model/Setup.swift` (who is asked, and the order) and `Views/SetupView.swift`.

## One presentation or a whole folder

Drop one presentation, several files or a folder on the window, choose them on the start page or press ⌘O.

- **Automatic** copies them straight away, one copy for each profile in Settings. It asks where to save them once they are made. If that is cancelled, the copies wait in the window until you choose a place or Cancel. To save beside the originals without being asked, turn off **Ask where to save each copy** in Settings › Automatic.
- **Review Each Change** first asks who the copies are for. The profiles in Settings are ticked at the start; Select All ticks the rest. One presentation then goes on to Choose fixes. For a folder or several files, EverySlide lists what it can convert by file type, and copies them when you choose **Make Copies**.

What happens to the copies:

- Copies go in a new folder named `EverySlide copies`, with a folder for each profile when there are several. Review Each Change adds one named All selected profiles. The originals are never changed.
- Each presentation is read once and copied once for each profile. One file that fails does not stop the others, and Try Again repeats only what failed.
- Nobody checks copies made in Automatic, or of a whole folder, before they are saved, so suggested alt text and slide titles are left as comments on their slides.
- **Open** beside a saved copy opens the file. **Preview** shows that finished copy, without making it again, to compare the slides, check what is left with **Review Items** and export a new copy. **Back to Copies** and **Done** return to the list. Answers you gave for that presentation before are used in its copies. That profile is used for that presentation only.
- One PDF on its own is still offered for conversion on the start page, and in Automatic its copies are then made in the same list. A file that cannot be opened is explained there too.
- PDFs, files with macros and earlier copies are left out. No accessibility report is saved with these copies.
- This is in the Mac app only. The web version still takes one presentation at a time.

## Shortcuts, Siri, Spotlight and Finder

The **Make Slides Accessible** action applies the changes in your [profile](#presets) to a presentation without opening a window, saves one copy, with the changes for all the profiles when there are several, next to the original (in the same format Automatic Mode uses) and returns the new file. It appears in the Shortcuts app, in Spotlight, and to Siri ("Make slides accessible with Accessible Slides"). For Finder, make a shortcut with the action and turn on **Use as Quick Action** and **Finder** in its details. Because no one checks the copy before it is saved, suggested alt text and slide titles are never written into the file: each is left as a comment on its slide, for you to check and add yourself. A PDF copy has no slide comments, so there the action only says how many items are left to review. Label-only image guesses are left out.

Files you open are added to **File › Open Recent** and the app's Dock menu, like other Mac apps. **Clear Menu** empties that list and the app's own Recent list on the start page.

**Your answers are kept as you make them:** alt text, titles, ticks, undone changes, reading order and replaced text. If the app quits, or you close the file or open another, open the same presentation again to carry on, even if you have moved or renamed it. Done on the saved sheet and **Start Again** delete them; otherwise they are deleted 90 days after your last change. They stay in `~/Library/Application Support/EverySlide/Answers` on this Mac, without the file's name (`SavedAnswers.swift`).

Alt text suggestions: on macOS 27, if you turn on Apple Intelligence in the app's Settings (off by default), the app uses Apple's on-device language model (`SystemLanguageModel`) with the image. It never uses Private Cloud Compute, so images stay on the Mac. Elsewhere it falls back to Vision (document recognition on macOS 26 and later, then text recognition and image classification). The Apple Intelligence code needs Xcode 27 to build; older Xcode versions leave it out.

## Contrast over pictures and gradients

A gradient or a picture has many colours, so text on it has a range of contrast. EverySlide sorts it into three answers, after W3C's test rule (ACT rule afw4f7):

| Contrast behind the words | Answer |
|---|---|
| Even the lowest is enough | Passes, so it is not listed |
| Even the highest is too low | Fails, and the text colour is changed |
| Some is enough and some is not | The text colour is improved if one reaches the target everywhere. Otherwise the text is listed with its range |

- Only what is behind the words is measured, not the whole text box. Where the words are is an estimate. Text turned at any angle is measured too.
- Over pictures and patterns, EverySlide aims for 7:1 when a text colour alone reaches it. In one study, backgrounds affected reading only when text contrast was low (Scharff, Hill and Ahumada, 2000). The 7:1 target is our own choice, not a finding of that study.
- Where no text colour works, you can choose **Put a Panel Behind the Words**. It is never added for you. The picture itself is never changed.
- Each picture is read on your device as at most 64 colours along its longer side, so very fine detail is averaged. The size is our own choice. Nothing is uploaded.
- Recoloured, tiled and see-through pictures, videos, and picture formats that cannot be read are listed to check by eye.
- A table style that is not in the file is known only when it is PowerPoint's default one. Text in tables with another missing style is listed to check by eye.

## Table headings

When a table's first row has a gap, Review Each Change shows a box for each column with no name, and what is in that column. **Use These Headings** writes them into the copy and marks the first row as the header row. If Apple Intelligence is on in Settings, it drafts each heading for you to check. A draft never goes into the copy until you use it.

A label that covers several rows can be written in each of them with **Repeat in Each Row**. A heading that covers several columns is only listed, with a suggestion to use simpler tables or fuller headings.

## Hidden text

EverySlide removes text that nobody can see but that a screen reader, a search or a copy and paste still finds: forgotten drafts, answers and speaker prompts.

- **What counts as hidden:** text wholly off the slide, hidden in the Selection Pane, behind an object that covers at least 98% of it, at least 95% see-through, 2 pt or smaller, or no more than 1.05:1 against its background. These limits are this tool's choice; no published figure says when text stops being visible.
- **What is kept:** titles, text an animation shows or uncovers, and characters that Thai, Chinese, Arabic and other scripts need. Text over a picture, or behind anything but a plain rectangle or a photo, is kept too, because it may be visible.
- **Undo:** each removal is listed for you to check, and can be undone.
- **It is never made visible by accident.** The contrast and text size fixes leave hidden text alone. WCAG 1.4.3 has no contrast requirement for text that is not visible to anyone. If you undo a removal and also change the background colour, white text on a white slide can show faintly on the new colour.
- **Where nobody can check**, as in the Shortcuts action, hidden text is listed and stays.

## Charts and equations

EverySlide drafts alt text for real PowerPoint charts from the numbers saved with them: the kind of chart, its title, and its highest and lowest values or its start and end. It reads equations out in words. The same draft appears on the Mac and the web, and stays marked for review, because only a person knows the point of a chart. A chart pasted as a picture has no numbers to read, so the Mac app uses Vision for those.

## Video captions

In Review Each Change, Preview lists each video in the file that has no captions. You can type them, choose a .vtt or .srt file or, on macOS 26 or later, choose **Write Captions**. That uses Apple's [`SpeechTranscriber`](https://developer.apple.com/documentation/speech/speechtranscriber), which runs on the Mac. macOS may download a speech model from Apple the first time; the video is not sent anywhere.

- Speech recognition makes mistakes, so written captions are marked for review until you tick that you checked them.
- Captions are saved as WebVTT beside the video, the way PowerPoint does it ([MS-PPTX](https://learn.microsoft.com/en-us/openspecs/office_standards/ms-pptx/efd8bb2d-d888-4e2e-af25-cad476730c9f) 2.2.4.1). People switch them on in the slide show. The video is not changed.
- Automatic does not write captions. Videos that are links, such as YouTube, are listed only.

## Known limits

- Reads **PowerPoint (.pptx)**. Old **.ppt**, **OpenDocument (.odp)** and **WPS Presentation (.dps, .dpt)** files are converted to .pptx on the Mac by LibreOffice, if it is installed, then processed as normal; the original is never changed. LibreOffice reads WPS files with its PowerPoint 97 filter and ignores WPS-only features; fixed WPS decks are saved as .pptx, which WPS Office opens. **Keynote (.key)** files are converted to .pptx by Keynote itself, which must be installed (macOS asks once for permission to control Keynote); the Keynote file format is private, and LibreOffice only reads files from Keynote 5 and earlier. A PDF has lost the slide structure (titles, reading order) the checks need, so the app asks for the original deck first. As a second choice, the Import screen offers to convert the PDF to a .pptx with LibreOffice's PDF import (`--infilter=impress_pdf_import`), only if the person presses Convert PDF Anyway, after a warning that slide titles will be missing, text may become loose boxes and the layout may change. LibreOffice reads a temporary copy, so the PDF is never changed. The review screens and the report say that the copy was converted from a PDF. Automatic saves such a copy as .pptx. The Make Slides Accessible action does not convert PDFs. A **Tools** menu has **Install LibreOffice** (**Reinstall** once it is there, as for the fonts), which opens the LibreOffice download page, and every mention of LibreOffice in the interface text links to that page (underlined; the menu item and the Get LibreOffice buttons give the same link from the keyboard). **Tools › Install Accessible Fonts** makes every font offered on Choose fixes available to other apps: Atkinson Hyperlegible Next and OpenDyslexic (Regular, Bold, Italic and Bold Italic, included in the app) are copied to `~/Library/Fonts`, with no download or password. Files already there are replaced only by **Reinstall Accessible Fonts**. Arial and Verdana come with macOS and their licences do not allow EverySlide to include them, so if one is missing the app says so and offers to open Font Book. **Tools › Download Slide Templates** opens the browser and downloads the [EverySlide templates](templates/README.md) from the website.
- Exports **.pptx**, **Keynote (.key)**, **tagged PDF (PDF/UA)** and **.odp**; both modes start with the format of the original (.pptx, .odp or .key; old .ppt and WPS files are saved as .pptx) or the default set in Settings. You can change it on the Export step; Automatic uses the default. Keynote copies are made by Keynote from the fixed .pptx. Each Keynote ⇄ PowerPoint conversion can change some animations, text and image effects, and missing fonts (for PowerPoint into Keynote, see [Apple: Keynote compatibility](https://www.apple.com/keynote/compatibility/)); Keynote has no reading-order setting, so reading-order fixes may not survive, and whether alt text survives the round trip has not yet been tested. PDF and ODP are made from the fixed .pptx by [LibreOffice](https://www.libreoffice.org) (free, open source), which must be installed separately; it runs locally with no window. PDF tagging is only as good as LibreOffice's conversion, so check exported PDFs with a PDF/UA checker such as PAC. The accessibility report is off by default; choose HTML, CSV or PDF in Settings or on the Export step. All three hold the same findings. The CSV has one row for each finding, and cells that a spreadsheet could run as a formula start with a tab, as [OWASP advises](https://owasp.org/www-community/attacks/CSV_Injection). The PDF is made from the HTML report by LibreOffice, opened as a Writer document (`--infilter="HTML (StarWriter)"`): opened as a web page, LibreOffice's default, it loses the main heading and fails PDF/UA-1. The Writer route passed veraPDF's PDF/UA-1 check in December 2026 (LibreOffice 24.2 on Linux), which covers only what a machine can verify.
- **Preview fills the window, and only its list scrolls.** After is as large as the window allows, with Before under it at half its width or more. In a narrow window, or with very large text, the two slides sit side by side above the list instead.
- **One review list** holds everything a person can look at in the whole presentation, slide by slide: alt text, slide titles, changes to confirm, things only flagged, changes already made (**Show › All changes**) and plain-English suggestions. Every item is answered in one place, the editor under or beside the list. **⌘Return** uses the answer and goes to the next item, **⌥⌘↓** and **⌥⌘↑** (all in the View menu) move without answering, and an answered item keeps its place until the list is shown again (`ReviewRow.swift`, `AppModelReview.swift`).
- **Outlines on the After slide** show what the open item changed, with the same in words under the slide and for VoiceOver. The engine says where each change is (`areas` in the result, from `engine/src/areas.ts`). What cannot be seen, such as a slide title kept off the slide, is said to be not visible. The outline is a dark line in a white ring, two colours at least 9:1 apart, so one of them always stands out from a solid colour ([W3C technique C40](https://www.w3.org/WAI/WCAG22/Techniques/css/C40)). The web version draws the same outlines on **Make your copy**.
- **Slides added:** when the copy has more slides than the deck, Preview, Automatic, Export, Shortcuts, the report and the web version all say so, with how many were added at the start and how many continue text that ran over (`growthNote` in the engine; `SlideGrowth.swift` on the Mac).
- **One count of what is left to check:** each picture without checked alt text, each slide title nobody has checked, and each other thing listed on a slide counts as one. Preview, Export, Automatic, the saved sheet, Shortcuts, the report and the web version all add up the same number from the engine (`Item.left`; `ReviewList.swift` on the Mac). The numbers on Choose fixes are different: they count kinds of issue. The app says a copy is ready only when no alt text is missing and no alt text or title is unchecked.
- **Reading order**, beside **Review** on the Preview step, lists what screen readers find on the After slide, in the order saved in the file, with a warning for anything that has no description. **Move Up** and **Move Down** change the order for that slide, **Use Automatic Order** goes back, and every exported format is made from the result. A chosen order is kept even if the automatic Reading order check is off. PowerPoint uses one list for reading order and layers, so shapes with nothing to read stay behind what they were behind, and overlapping objects that swap places are marked Needs your review. **Listen** asks VoiceOver to read the slide when VoiceOver is on, and uses the Mac's own voice when it is off. VoiceOver is the only screen reader [built into macOS](https://support.apple.com/guide/mac-help/accessibility-features-for-vision-mchl67c83f41/mac); the rows are ordinary selectable text, so Speak selection, Speak item under the pointer and Accessibility Reader can use them as well. The list shows what the file says, not the exact words PowerPoint or Keynote will use. JAWS, NVDA and Narrator are left until there is a Windows version. The panel says that the order is saved in the file but that each screen reader, such as VoiceOver, NVDA, JAWS or Narrator, may announce it differently; it does not imitate any of them. Settings › General sets the voice Listen uses for slides in that voice's language.
- The Mac app is not in the App Sandbox (from 1.0.8). LibreOffice cannot convert files when a sandboxed app starts it: it inherits the sandbox and quits, and macOS removes its command-line options when a sandboxed app opens it separately. Hardened runtime and notarisation stay on, and the app still only reads files you choose and writes copies where you save them. Settings from sandboxed versions are copied across once on first launch. The Mac App Store requires the sandbox, so an App Store version would need a separate helper to run LibreOffice.
- Busy slides, long sentences and figures of speech are flagged, not rewritten or split.
- Paragraphs become bullet points only in plain, upright text boxes that are not grouped and have a known position; tables, titles, grouped and rotated text are left alone, as are paragraphs that contain line breaks or fields. Sentences are split at ., !, ? or … followed by a space and a capital letter, digit or opening quote; full stops after common abbreviations (Dr., e.g., etc.) and initials do not count, and when in doubt no split is made. Text without spaces between sentences, such as Chinese or Japanese, is not split. Room is estimated, not measured, so check the result.
- Reward symbols are found by character (★ ⭐ 🌟 🏆 🥇 🥈 🥉 🏅 🎖 🎁 and similar), by star-shaped preset shapes, and by pictures whose name or alt text says trophy, medal, award, reward, prize, sticker or badge. A star or a gift box is not always a reward, so the comment asks you to decide.
- The overview slide needs sections (Home > Section > Add Section in PowerPoint), Section Header slides, or template layouts named as section, divider or chapter slides. It is added at the very start of the deck, before the title slide.
- Consistent layout only looks at slide titles. It moves a title back only when the template’s title box is about the same size and nothing else on the slide is in the way.
- Colours are worked out from the slide, layout, master and theme, and from table cell fills and table styles. Where a colour cannot be worked out with confidence (for example text over a recoloured picture, or in a table whose style is not in the file), the text is left alone rather than guessed, and listed so that you can check it.
- Small text in tables, groups and footers is reported but not enlarged, and table cells and grouped text keep their line spacing, so nothing is pushed off the slide.
- Text typed in capitals is changed to sentence case and marked for review, because names and acronyms such as UK may become lower case. Capitals with no vowel, such as NHS or GDPR, are kept.
- A line starting with a dash or asterisk is only treated as a typed bullet when the same text box has at least two such lines, so a quote's attribution (“– Name”) is left alone.
- The font choices are one list, `FONT_CHOICES` in `engine/src/catalogue.ts`. The app's font menus read it from the engine, and the dyslexia-friendly font check keeps any text, theme, master or layout font that is already in it (matched without regard to case), whichever font is chosen. Add a font there and both follow. If its licence allows, also add its files to `Resources/Fonts` and to `FontInstaller.included`, so that Tools › Install Accessible Fonts installs it.
- Fonts are not embedded. People without Atkinson Hyperlegible Next or OpenDyslexic installed will see a substitute (on your own Mac, use Tools › Install Accessible Fonts); choose Arial or Verdana if the deck will be shared widely.
- Automatic checks cannot prove WCAG conformance at any level. Check flagged items yourself, ideally with VoiceOver.

## How it is built

```
tools/accessible-slides/
├── engine/                 TypeScript: reads, checks and fixes .pptx files
│   ├── src/                no browser or Node APIs, so it runs anywhere
│   └── test/               tests and a sample deck with known problems
└── macos/
    ├── EverySlide.xcodeproj
    └── AccessibleSlides/   Swift and SwiftUI app
        └── Resources/engine.js   built copy of the engine
```

The checks and fixes live in one TypeScript engine. The Mac app runs it inside JavaScriptCore, which is built into macOS. The Tauri version will import the same TypeScript directly, so the rules, wording and fixes stay identical across platforms.

**Trade-off.** Writing the engine in Swift would have made the Mac app slightly simpler, but the engine would then have to be rewritten for Tauri. TypeScript keeps one engine for both, can be tested without a Mac, and matches the project's web stack. The cost is a small bridge (`Model/Engine.swift`) and a built `engine.js` that must be kept in step with the source. The checks on GitHub fail when it is not, and `mac.yml` can build the app and run its tests there too.

**Large decks.** The engine reads only a deck's XML parts, but a file has to cross into JavaScriptCore as text. `Model/DeckPackage.swift` therefore gives the engine a copy in which pictures, video and sound are present but empty, and puts the original bytes back, unchanged, into the result. GIFs are sent whole, because the engine looks inside them for animation. If a check ever needs another kind of file, add it to `engineReads` there and in `engine/test/large-media.test.mjs`. One-slide previews show a video as its poster picture, without the video itself; the saved copy keeps it.

Dependencies (all MIT, compatible with GPL 3.0): [fflate](https://github.com/101arrowz/fflate) for ZIP files and [@xmldom/xmldom](https://github.com/xmldom/xmldom) for XML. The Mac app uses only Apple frameworks (SwiftUI, JavaScriptCore, Vision, Quick Look, App Intents, and Foundation Models on macOS 27).

### Changing the engine

You need Node.js 22 or later. From the repository root:

```sh
npm install
npm test -w @openuxtools/accessible-slides        # builds engine.js, copies it into Xcode, runs tests
npm run typecheck -w @openuxtools/accessible-slides
```

The parts of the Mac app that use only Foundation have their own tests: run `sh Tests/run.sh` from `macos` (Xcode's command line tools, or Swift on Linux).

To rebuild the sample deck: `pip install python-pptx pillow`, then `python3 engine/test/fixtures/make_fixture.py`.

## Design

UI designed in Figma (macOS 27 screens, prototype and accessibility spec). The Mac app follows Apple's Human Interface Guidelines where they differ from the shared Open UX Tools style: the system accent colour is used for focus and primary buttons, and buttons use title case.

Colours on the Mac are macOS system colours, not the shared Open UX Tools palette, so the app follows light and dark mode, your accent colour, Increase Contrast and Reduce Transparency. Where a system colour would fall below WCAG 2.2 AA contrast (for example grey secondary text, or white text on a light accent colour), the app darkens or lightens that colour just enough to pass. The page background is the standard macOS grey or white, not the cream background the British Dyslexia Association suggests; if you prefer a tinted background, macOS can add a colour filter (System Settings › Accessibility › Display › Colour Filters › Colour Tint).

The app icon is an Icon Composer file (`macos/AccessibleSlides/AppIcon.icon`): a slide card split diagonally into a dark part and a light part, with three text lines on top, on a blue background (dark grey in dark mode). The card has squircle corners, to match the icon outline macOS draws. The flat copy for websites is `site/everyslide/app-icon.svg`, exported as `app-icon.png` at 256 pixels. macOS draws the shadows, glass edges and the clear and tinted versions, and Xcode makes the images older versions of macOS need. The main window shows no app name or logo; the window title is still there for VoiceOver. The icon design is licensed CC BY 4.0.

### Your Mac's accessibility settings

The app follows the settings in System Settings › Accessibility › Display inside its own window:

- **Increase Contrast:** card and preview edges use the stronger border colour, and pale highlights (the current step, hover, counts) get a solid outline. Unavailable export formats are no longer faded.
- **Reduce Transparency:** tints that would let the sidebar's material show through become solid colours, and the Back and Continue bar at the bottom of the window gets a solid backing.
- **Differentiate Without Colour:** the drop zone's edge turns solid while a file is held over it, and View Report is underlined. Severity, status and finished steps always have a symbol and words as well as colour.
- **Reduce Motion:** no animation runs anywhere in the app's windows.

macOS does not give other apps its Bold Text or Text size settings, so use the app's own text size (Settings › Text size, 100% to 200%).

Menu icons are hidden by default, as in macOS 27. Settings › Menus › Show menu icons turns them on for every item in each menu group.

## Feedback

Help › Provide Feedback… opens a feedback form in the default web browser (https://forms.cloud.microsoft/e/xfM25qpPKQ). Microsoft hosts the form on Microsoft Forms, so Microsoft's privacy statement applies to what people enter there. The app itself sends nothing: it only asks macOS to open the link.

## Sources

Harvard style (Cite Them Right), without italics: the British Dyslexia Association style guide advises against italics, and its guidance takes priority over referencing conventions throughout this tool.

- W3C (2023) Web Content Accessibility Guidelines (WCAG) 2.2. W3C Recommendation. Available at: [https://www.w3.org/TR/WCAG22/](https://www.w3.org/TR/WCAG22/) (Accessed: 9 December 2026).
- W3C (2025) Guidance on Applying WCAG 2 to Non-Web Information and Communications Technologies (WCAG2ICT). W3C Group Note. Available at: [https://www.w3.org/TR/wcag2ict-22/](https://www.w3.org/TR/wcag2ict-22/) (Accessed: 9 December 2026).
- British Dyslexia Association (2023) Dyslexia Style Guide 2023. Available at: [https://www.bdadyslexia.org.uk/resources](https://www.bdadyslexia.org.uk/resources) (Accessed: 9 December 2026).
- Microsoft (2026) Rules for the Accessibility Checker. Available at: [https://support.microsoft.com/en-gb/accessibility/office-accessibility/rules-for-the-accessibility-checker](https://support.microsoft.com/en-gb/accessibility/office-accessibility/rules-for-the-accessibility-checker) (Accessed: 31 December 2026).
- Scharff, L.F., Hill, A.L. and Ahumada, A.J. (2000) ‘Discriminability measures for predicting readability of text on textured backgrounds’, Optics Express, 6(4), pp. 81–91. Available at: [https://doi.org/10.1364/OE.6.000081](https://doi.org/10.1364/OE.6.000081) (Accessed: 31 December 2026).
- W3C (no date) Text has minimum contrast. ACT Rule afw4f7. Available at: [https://www.w3.org/WAI/standards-guidelines/act/rules/afw4f7/proposed/](https://www.w3.org/WAI/standards-guidelines/act/rules/afw4f7/proposed/) (Accessed: 31 December 2026).
- Pun, K. (2016) ‘Dos and don’ts on designing for accessibility’, Accessibility in government, 2 September. Available at: [https://accessibility.blog.gov.uk/2016/09/02/dos-and-donts-on-designing-for-accessibility/](https://accessibility.blog.gov.uk/2016/09/02/dos-and-donts-on-designing-for-accessibility/) (Accessed: 9 December 2026).
- W3C (2021) Making Content Usable for People with Cognitive and Learning Disabilities. W3C Working Group Note. Available at: [https://www.w3.org/TR/coga-usable/](https://www.w3.org/TR/coga-usable/) (Accessed: 9 December 2026).
- American Psychiatric Association (2013) Diagnostic and Statistical Manual of Mental Disorders, Fifth Edition (DSM-5). Arlington, VA: American Psychiatric Publishing. Available at: [https://doi.org/10.1176/appi.books.9780890425596](https://doi.org/10.1176/appi.books.9780890425596) (Accessed: 15 December 2026).
- Rello, L. and Bigham, J.P. (2017) ‘Good background colors for readers: a study of people with and without dyslexia’, in Proceedings of the 19th International ACM SIGACCESS Conference on Computers and Accessibility (ASSETS ’17). New York: ACM, pp. 72–80. Available at: [https://doi.org/10.1145/3132525.3132546](https://doi.org/10.1145/3132525.3132546) (Accessed: 16 December 2026).
- Otermans, P.C.J., Seon, J., Cooper, E.E., Roomi, A., Baines, S. and Aditya, D. (2026) ‘How do adults with neurodevelopmental disorders prefer information being presented?’, Educational Media International, 63(1), pp. 6–27. Available at: [https://doi.org/10.1080/09523987.2025.2544118](https://doi.org/10.1080/09523987.2025.2544118) (Accessed: 16 December 2026).
- W3C Web Accessibility Initiative (2022) Making Events Accessible: Checklist for meetings, conferences, training, and presentations that are remote/virtual, in-person, or hybrid. Available at: [https://www.w3.org/WAI/teach-advocate/accessible-presentations/](https://www.w3.org/WAI/teach-advocate/accessible-presentations/) (Accessed: 25 December 2026).
- Kincaid, J.P., Fishburne, R.P., Rogers, R.L. and Chissom, B.S. (1975) Derivation of New Readability Formulas (Automated Readability Index, Fog Count and Flesch Reading Ease Formula) for Navy Enlisted Personnel. Research Branch Report 8-75. Available at: [https://stars.library.ucf.edu/cgi/viewcontent.cgi?article=1055&context=istlibrary](https://stars.library.ucf.edu/cgi/viewcontent.cgi?article=1055&context=istlibrary) (Accessed: 24 December 2026).
- Taylor, L. and Weir, C.J. (2012) Automated approaches to establishing context validity in reading tests. 9th EALTA Conference, Innsbruck, 31 May–3 June. Available at: [https://researchportal.beds.ac.uk/p/en/research-outputs/automated-approaches-to-establishing-context-validity-in-reading--3](https://researchportal.beds.ac.uk/p/en/research-outputs/automated-approaches-to-establishing-context-validity-in-reading--3) (Accessed: 26 December 2026).
- IDP IELTS (2026) IELTS and CEFR Levels: In-Depth Score Comparison. Available at: [https://ielts.idp.com/canada/prepare/article-ielts-and-cefr-levels](https://ielts.idp.com/canada/prepare/article-ielts-and-cefr-levels) (Accessed: 26 December 2026).
- Vincent, S. (2014) ‘Sentence length: why 25 words is our limit’, Inside GOV.UK, 4 August. Available at: [https://insidegovuk.blog.gov.uk/2014/08/04/sentence-length-why-25-words-is-our-limit/](https://insidegovuk.blog.gov.uk/2014/08/04/sentence-length-why-25-words-is-our-limit/) (Accessed: 26 December 2026).
- UK Association for Accessible Formats (2023) Creating clear print and large print documents. Available at: [https://www.ukaaf.org/wp-content/uploads/2024/12/G003-UKAAF-Creating-clear-print-and-large-print-documents-v4.pdf](https://www.ukaaf.org/wp-content/uploads/2024/12/G003-UKAAF-Creating-clear-print-and-large-print-documents-v4.pdf) (Accessed: 26 December 2026).
- Littlemore, J., Chen, P.T., Koester, A. and Barnden, J. (2011) ‘Difficulties in metaphor comprehension faced by international students whose first language is not English’, Applied Linguistics, 32(4), pp. 408–429. Available at: [https://doi.org/10.1093/applin/amr009](https://doi.org/10.1093/applin/amr009) (Accessed: 26 December 2026).
- Azzarello, C., Paek, S., Hodge, C., Jameson, M. and Lewis, J. (2026) ‘Does font improve reading in dyslexic children?: meta-analysis of dyslexia-friendly fonts and dyslexic children’s reading performance’, Annals of Dyslexia, 76(3), pp. 635–657. Available at: [https://doi.org/10.1007/s11881-026-00389-8](https://doi.org/10.1007/s11881-026-00389-8) (Accessed: 29 December 2026).
- Wery, J.J. and Diliberto, J.A. (2017) ‘The effect of a specialized dyslexia font, OpenDyslexic, on reading rate and accuracy’, Annals of Dyslexia, 67(2), pp. 114–127. Available at: [https://doi.org/10.1007/s11881-016-0127-1](https://doi.org/10.1007/s11881-016-0127-1) (Accessed: 29 December 2026).
- Debevc, M., Milošević, D. and Kožuh, I. (2015) ‘A comparison of comprehension processes in sign language interpreter videos with or without captions’, PLoS ONE, 10(5), e0127577. Available at: [https://doi.org/10.1371/journal.pone.0127577](https://doi.org/10.1371/journal.pone.0127577) (Accessed: 30 December 2026).
- Dye, M.W.G. and Hauser, P.C. (2014) ‘Sustained attention, selective attention and cognitive control in deaf and hearing children’, Hearing Research, 309, pp. 94–102. Available at: [https://doi.org/10.1016/j.heares.2013.12.001](https://doi.org/10.1016/j.heares.2013.12.001) (Accessed: 30 December 2026).
- Gallego, C., Martín-Aragoneses, M.T., López-Higes, R. and Pisón, G. (2016) ‘Semantic and syntactic reading comprehension strategies used by deaf children with early and late cochlear implantation’, Research in Developmental Disabilities, 49–50, pp. 153–170. Available at: [https://doi.org/10.1016/j.ridd.2015.11.020](https://doi.org/10.1016/j.ridd.2015.11.020) (Accessed: 30 December 2026).
- Gernsbacher, M.A. (2015) ‘Video captions benefit everyone’, Policy Insights from the Behavioral and Brain Sciences, 2(1), pp. 195–202. Available at: [https://doi.org/10.1177/2372732215602130](https://doi.org/10.1177/2372732215602130) (Accessed: 30 December 2026).
- Johnson, E.M. and Healy, E.W. (2024) ‘The optimal speech-to-background ratio for balancing speech recognition with environmental sound recognition’, Ear and Hearing, 45(6), pp. 1444–1460. Available at: [https://doi.org/10.1097/AUD.0000000000001532](https://doi.org/10.1097/AUD.0000000000001532) (Accessed: 30 December 2026).
- Kushalnagar, P., Smith, S., Hopper, M., Ryan, C., Rinkevich, M. and Kushalnagar, R. (2018) ‘Making cancer health text on the internet easier to read for deaf people who use American Sign Language’, Journal of Cancer Education, 33(1), pp. 134–140. Available at: [https://doi.org/10.1007/s13187-016-1059-5](https://doi.org/10.1007/s13187-016-1059-5) (Accessed: 30 December 2026).
- Ning, R., Marsja, E. and Holmer, E. (2026) ‘Poorer sentence reading comprehension with increased reliance on working memory in adults with hearing loss’, Journal of Speech, Language, and Hearing Research, 69(2), pp. 807–824. Available at: [https://doi.org/10.1044/2025_JSLHR-25-00187](https://doi.org/10.1044/2025_JSLHR-25-00187) (Accessed: 30 December 2026).
- Peng, Y.-H., Jang, J., Bigham, J.P. and Pavel, A. (2021) ‘Say it all: feedback for improving non-visual presentation accessibility’, Proceedings of the 2021 CHI Conference on Human Factors in Computing Systems, Article 276, pp. 1–12. Available at: [https://doi.org/10.1145/3411764.3445572](https://doi.org/10.1145/3411764.3445572) (Accessed: 31 December 2026).
- Proksch, J. and Bavelier, D. (2002) ‘Changes in the spatial distribution of visual attention after early deafness’, Journal of Cognitive Neuroscience, 14(5), pp. 687–701. Available at: [https://doi.org/10.1162/08989290260138591](https://doi.org/10.1162/08989290260138591) (Accessed: 30 December 2026).
- Ricketts, T.A., Krivoshey, R., Santos-Garrido, J., Huang, H. and Picou, E.M. (2026) ‘How speaker configuration of recorded media affects subjective ratings for listeners with and without hearing loss’, Journal of Speech, Language, and Hearing Research, 69(8), pp. 3963–3976. Available at: [https://doi.org/10.1044/2026_JSLHR-25-00127](https://doi.org/10.1044/2026_JSLHR-25-00127) (Accessed: 30 December 2026).
- Stinson, M.S., Elliot, L.B., Kelly, R.R. and Liu, Y. (2009) ‘Deaf and hard-of-hearing students’ memory of lectures with speech-to-text and interpreting/note taking services’, The Journal of Special Education, 43(1), pp. 52–64. Available at: [https://doi.org/10.1177/0022466907313453](https://doi.org/10.1177/0022466907313453) (Accessed: 30 December 2026).
- Tomazin, M.O., Radošević, T. and Hrastinski, I. (2025) ‘Linguistic skills and text reading comprehension in prelingually deaf readers: a systematic review’, Journal of Speech, Language, and Hearing Research, 68(3), pp. 1277–1310. Available at: [https://doi.org/10.1044/2024_JSLHR-24-00512](https://doi.org/10.1044/2024_JSLHR-24-00512) (Accessed: 30 December 2026).
- Zhu, Z., Zhu, C., Zhang, X., Shi, M., Tang, T. and Yao, S. (2026) ‘Quantitative effects of image complexity on learning performance in multimedia instructional interfaces for deaf and hard-of-hearing children’, International Journal of Human–Computer Interaction, advance online publication. Available at: [https://doi.org/10.1080/10447318.2026.2718629](https://doi.org/10.1080/10447318.2026.2718629) (Accessed: 30 December 2026).

## Sidebar

When the app opens, the sidebar is shown in Review Each Change. In Automatic it opens once there is a presentation to name. Each mode remembers whether you opened or closed its sidebar until you quit the app, including when you switch modes. In a narrow window (under 900 points wide, for example in split screen) the sidebar hides itself until you open it; when the window is wide again, each mode's own choice comes back. In both modes the sidebar names the open presentation and has Start Again. Start Again asks first, because the app then forgets the alt text, titles and other choices made for that deck. File › Close File keeps them, and asks only if they could not be saved. The Dock icon's menu has Choose File…, as well as recent files.

## On-device suggestions

- **Apple Intelligence** (macOS 26 or later, on Macs that support it): off by default. If you turn it on in Settings, it suggests slide titles from each slide's text, headings for table columns that have none and, with a second switch, plain-English versions of paragraphs of 25 words or more. **Replace Text** puts one into the copy in the look of the paragraph's longest run of text, and **⌘Z** takes it out; a link in the paragraph is lost and listed for you to check. On macOS 27 it also suggests alt text from the image. Only Apple's on-device model is used, never Private Cloud Compute. Titles are marked for your review; plain-English versions are shown in Preview and go into the copy only when you press Replace Text. **Make Easier to Say**, in Review Each Change, rewords a slide’s speaking prompts when you press it. The model is given only the descriptions, and a rewording that changes a number is not used. While Apple Intelligence is off, and on other Macs, suggestions come from the app's own rules and Apple's Vision framework.
- **How the model is asked**: each suggestion fills in a small Swift type marked `@Generable` ([guided generation](https://developer.apple.com/documentation/foundationmodels/generating-swift-data-structures-with-guided-generation)), so the model returns only the title, alt text or rewrite, with the rules in each field's `@Guide`. Titles and alt text use greedy sampling, so the same deck gets the same suggestions each time. Each image or slide gets its own `LanguageModelSession`, so one slide's text never reaches another's request. The model is told that slide text is content, not instructions. If a slide's text and the image together are too long for the model, it tries again with the image alone. Any other error (guardrails, an unsupported language, a model still downloading) falls back to the app's own suggestion.
- **Language of suggestions**: titles, alt text and plain-English versions are written in the slide's own language: the language Natural Language detects in the slide's text, else the language tags in the file, else the deck's default language. Where none of these is clear, or the on-device model cannot write that language, Apple Intelligence makes no suggestion and the app's own one is used, for your review.
- **Slide context for alt text** (on by default): Settings › Apple Intelligence › "Let Apple Intelligence read each slide's title and text when it writes alt text" shows the on-device model the slide's title and text with the image, so it can say what the image is for. It still runs on the Mac only.
- **Vision**: reads text in pictures. For a picture that looks like a chart, it drafts alt text from the title, the labels along the bottom and the range of values on the left. Every suggestion is marked for review.
- **Vision document recognition** (macOS 26 or later): Vision's [`RecognizeDocumentsRequest`](https://developer.apple.com/documentation/vision/recognizedocumentsrequest) reads the title, paragraphs, tables and lists in a picture ([`DocumentObservation.Container`](https://developer.apple.com/documentation/vision/documentobservation/container)). For a picture of a table, the alt text draft gives the table's title, its size and its column headings; for a screenshot, its title and then its text in reading order. On macOS 27 the words it reads are also given to Apple Intelligence, so its alt text gets the words right. For a deck converted from a PDF, each page of the PDF is drawn as a picture on the Mac and the title Vision finds on it becomes the suggested slide title, unless the person has already changed it. Vision can take a logo for the title and misread it, so its title is used only when the same words are in the PDF's own text for that page (a scanned page has none to check); page numbers, bare web addresses and text that does not start with a letter or digit are never used. In alt text, a one-word title (often a search field or button in a screenshot) is ignored, and a picture is described as a table only when the table holds at least half of its words. Apple states that "all vision APIs run entirely on-device" ([WWDC25 session 272, *Read documents using the Vision framework*](https://developer.apple.com/videos/play/wwdc2025/272/)), so there is no setting for it: nothing is uploaded. On macOS 14 and 15 the app uses the older Vision requests above. The rules that turn what Vision reads into text are tested in `macos/Tests` (run `sh Tests/run.sh` from `macos`).
- **Natural Language**: detects the language of each slide's text. Text with no language tag is given that language only when nothing in the deck says which language it is, the detection is confident and the slide is not mixed. Otherwise the slide stays listed for review. Detected languages are always marked for review.
- **Alt text checks**: alt text over 250 characters, or that repeats words already on the slide, is listed for review. It is never changed automatically.
- **Writing Tools**: Apple's Writing Tools are off in the app's text boxes unless you turn them on in Settings › Writing Tools, because they can send the selected text to Apple's Private Cloud Compute servers, or to ChatGPT if you have turned that on.

## Fix profiles

**Who is this for?** is asked in the first-run setup and in Settings › Automatic, and any number of profiles can be ticked. The list has the [presets](#presets), then **Neurodivergent only** (the recommended neurodivergent changes, with a blue background to start with), then your saved profiles. **Anyone** already covers everybody, so there it is ticked alone, as is **Custom**. With one profile, changing any switch except Dyslexia-friendly font sets it to **Custom**.

In Review Each Change, the Choose profiles step starts with those ticks. Ticks changed there count for the open presentation only. Choose fixes and Preview then cover every change that any ticked profile needs, and Export lists a copy for each profile, all ticked:

- The copy for one profile has only its own changes and limits.
- **All selected profiles** has every change, with the largest text and the strictest limits. A slide can have one background colour, so it takes the one from the first ticked profile that brings one.
- A switch you turn off is off in every copy. A limit you change goes to the copies that had the old value. What you undo in Preview is undone in every copy.

A preset's limits show in the controls for Larger text, Long sentences and Reading level, where you can change them. They are not kept: choosing another answer brings back your own. In the **Profile** menu on Choose fixes, choose **Save as Profile…** to add the current switches, and the preset’s limits if one is in use, to the list by name. Saved profiles can be renamed, edited or removed in Settings › Saved fix profiles. Profiles are stored on this Mac only. On the Export step, **View Report** shows the accessibility report (the same content as the report files) without saving anything.

## Languages

- **Interface:** the app follows the Mac's language automatically (System Settings › General › Language & Region), and switches when that changes. Regional variants use the nearest translation (for example, Canadian French uses French and Hong Kong Chinese uses Traditional Chinese); any language without a translation falls back to English (UK). Text lives in `macos/AccessibleSlides/Localizable.xcstrings` (source language English, UK). The interface is also translated into Welsh, Arabic, Chinese (Simplified), Chinese (Traditional), French, German, Indonesian, Japanese, Portuguese (Brazil), Russian and Spanish. These are the nine most-used languages online (the “Internet users by language” table in Wikipedia’s “Languages used on the internet” article, excluding English, read on 9 December 2026), used because Apple publishes no figures on which languages Mac users choose, plus Traditional Chinese, and Welsh for use in Wales and UK universities. The interface is also translated into every other language macOS offers: Catalan, Croatian, Czech, Danish, Dutch, Finnish, Greek, Hebrew, Hindi, Hungarian, Italian, Korean, Malay, Norwegian (Bokmål), Polish, Portuguese (Portugal), Romanian, Slovak, Slovenian, Swedish, Thai, Turkish, Ukrainian and Vietnamese. All translations are machine-written and marked “needs review” in the catalogue. Counts use the catalogue's plural forms (for example “1 item” and “2 items”), not separate sentences chosen in code, and percentages are formatted by macOS for each language (such as “45 %” in French and “%45” in Turkish). Each must be checked by a native speaker before release. Check and preset names and descriptions come from the engine (`engine/src/catalogue.ts` and `presets.ts`); their translations are in `macos/AccessibleSlides/Checks.xcstrings`, with the English wording as the key, and `engine/test/check-translations.test.mjs` fails if the two do not match. What a check found on a slide (its detail line), the report and text written into the presentation are English for now. English has four variants: English (UK) is the source; English (US) shows US spelling (for example “color”, “License”); English (Canada) uses -ize endings; English (Australia) and English (India) use UK spelling. The engine’s check names and descriptions are written in UK English and are respelled for US and Canadian English when shown; saved files are not changed.
- **Presentations:** there is no language setting. Exported files keep the languages of the original: English stays English, Traditional Chinese stays Traditional Chinese, and mixed-language decks stay mixed. Text the app adds itself (slide numbers and the review slide) is in English and marked as English (UK).

## Tests

- **Rules** (`macos/Tests`): the parts of the Mac app that use Foundation only, such as file opening, copy names, fix profiles, alt text rules and the one-slide previews. `EngineTypesTests` also compares the app's Swift copy of the engine's data (`Model/EngineTypes.swift`) with what `engine.js` really sends, so the two cannot drift apart unnoticed. Run `sh Tests/run.sh` from `macos`, on a Mac or on Linux (with Node.js).
- **UI tests** (`macos/UITests`, Xcode 27.3 or later): XCTest with XCUIAutomation. They open `UITests/Fixtures/problem-deck.pptx` (a copy of the engine's test deck) and go all the way to a saved copy, once in Review Each Change (import, choose profiles and fixes, preview, export, with the report), once with every profile ticked, once in Automatic, where the saved copy is also opened in Preview and reviewed, and once in Automatic with several profiles, for a copy each. Another drops a folder in Review Each Change and makes a copy for every profile. They check that the copy is a real .pptx file, that it differs from the original, and that the original is unchanged. Run them in Xcode with Product › Test (⌘U), or from `macos`:
  `xcodebuild test -project EverySlide.xcodeproj -scheme AccessibleSlides -destination 'platform=macOS' -only-testing:EverySlideUITests`
  macOS asks once for permission for Xcode to control the computer (Accessibility). Debug builds read the test deck and the save folder from environment variables (`UITestSupport.swift`), because a UI test cannot use the folder picker; Release builds contain none of this.

## Author and version

Author and developer: Christopher J. Parker ([ORCID 0000-0002-3435-1883](https://orcid.org/0000-0002-3435-1883)).

Versions follow [Semantic Versioning](https://semver.org): MAJOR.MINOR.PATCH, always with all three numbers (1.1.0, not 1.1). For the app this means:

- **Patch** (1.1.0 to 1.1.1): fixes only.
- **Minor** (1.1.0 to 1.2.0): new features, and everything people already use still works.
- **Major** (1.1.0 to 2.0.0): people must relearn the app, or lose something they rely on.

The build number (`CURRENT_PROJECT_VERSION`) is separate: a whole number that goes up by one with every release, which Sparkle uses to find updates. Change the version in one place, the Xcode target's **Marketing Version** (`MARKETING_VERSION`). The app reads it for Help and Sources and the About panel.

## Licence

Code: [GPL 3.0 or later](LICENSE). Documentation and design assets: [CC BY 4.0](../../LICENSE-DOCS). The slide templates are an exception: [CC BY-NC 4.0 with an extra permission](templates/LICENSE.txt). The bundled font, Atkinson Hyperlegible Next, is under the [SIL Open Font License 1.1](macos/AccessibleSlides/Resources/Fonts/OFL.txt). So is [OpenDyslexic](macos/AccessibleSlides/Resources/Fonts/OpenDyslexic-OFL.txt) by Abbie Gonzalez, whose licence reserves the name: keep its four files exactly as published.
