# SPDX-License-Identifier: GPL-3.0-or-later
# Part of Accessible Slides (Open UX Tools). Copyright (C) 2026 Christopher J. Parker.
# Builds the teaching deck "Making accessible and inclusive slide decks" on the template's base.
import sys
from base import build_base, notes_master_fonts
from lib import layout, fill, by_idx, set_lang, notes, slide_number_text, alt, renumber_ids
import refs
import os
CHART = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'contrast-chart.png')

out = sys.argv[1]
prs = build_base()
notes_master_fonts(prs)
cp = prs.core_properties
cp.title = 'Making accessible and inclusive slide decks'
cp.author = 'Christopher J. Parker'
cp.subject = 'How to make slide decks that work for disabled and neurodivergent people'
cp.keywords = 'accessibility; WCAG 2.2; dyslexia; autism; ADHD; inclusive design; presentations; Open UX Tools'
cp.comments = 'Creator: Dr Christopher J. Parker. Licence: CC BY 4.0. Cite as shown on the slide before the references.'
cp.language = 'en-GB'
cp.last_modified_by = 'Christopher J. Parker'
cp.revision = 1

S = []   # (layout, title, body, note, extra)


def slide(lay, title, body=None, note='', extra=None):
    S.append((lay, title, body, note, extra))


def content(title, body, note):
    slide('Title and content', title, body, note)


def section(title, line, note=''):
    slide('Section header', title, line, note)


# --- Opening ---------------------------------------------------------------------------
slide('Title slide', 'Making accessible and inclusive slide decks',
      f'{refs.AUTHOR_FULL} · Open UX Tools · 2026',
      'This deck teaches the rules that the free Accessible Slides app checks and applies. '
      'It is built to those rules itself: real titles, layouts and reading order, Arial at 24 pt or larger, '
      '1.5 line spacing, left-aligned text, high contrast on an off-white background, alt text, and no motion.\n\n'
      'Licence: CC BY 4.0. Share and adapt it, with credit. How to cite it is on the slide before the references.')

slide('Two content', 'What this deck covers', {1: [
    'Why accessible slides matter',
    'Structure',
    'Text and type',
    'Colour and contrast',
], 2: [
    'Images, media and links',
    'Motion, time and language',
    'Checking and sharing',
]}, 'An overview at the start helps everyone, and particularly autistic people and people with ADHD, '
   'to know what is coming and how long it will take (W3C, 2021).')

content('Why accessible slides matter', [
    'An estimated 1.3 billion people experience significant disability (World Health Organization, 2026)',
    'Most barriers in slides are design choices, not technical limits',
    'Decks are read after the talk, often without the speaker',
], 'Most of the barriers covered in this deck cost nothing to avoid if you avoid them from the start. Fixing them afterwards is slower.\n\n'
   'Source: World Health Organization (2026) Disability fact sheet.')

content('The law in the UK', [
    'The Equality Act 2010 requires reasonable adjustments',
    'The Public Sector Bodies Accessibility Regulations 2018 cover documents on public sector websites',
    'Public sector websites must meet WCAG 2.2 AA (Government Digital Service and Central Digital and Data Office, 2024)',
], 'This is a summary, not legal advice. The 2018 Regulations (SI 2018/952) apply to public sector bodies\' websites and mobile apps, '
   'including documents published on them, with some exemptions such as most office files published before 23 September 2018. '
   'Government guidance names WCAG 2.2 level AA as the standard (Government Digital Service and Central Digital and Data Office, 2024).\n\n'
   'Check the current position with your own organisation\'s accessibility or legal team.')

content('The standards behind this deck', [
    'WCAG 2.2, level AA: the international benchmark (W3C, 2023)',
    'WCAG2ICT: how WCAG applies to documents such as slides (W3C, 2025)',
    'Dyslexia Style Guide (British Dyslexia Association, 2023)',
    'Cognitive accessibility guidance (W3C, 2021)',
], 'WCAG numbers such as 1.4.3 in this deck are WCAG 2.2 success criteria. Level AA is the level that UK public sector bodies are expected to meet.\n\n'
   'Where the British Dyslexia Association guide and referencing conventions disagree, this deck follows the BDA: for example, no italics in references.')

# --- Structure -------------------------------------------------------------------------
section('1. Structure', 'Give screen reader users a map of the deck')

content('Give every slide a unique title', [
    'Type titles into the title placeholder, not a text box',
    'Screen reader users find their way by slide titles',
    'Make repeated titles unique: “Results (1 of 2)”, “Results (2 of 2)”',
    'WCAG 2.4.2 and 1.3.1',
], 'A title in the title placeholder is announced as the slide\'s title and listed in the outline. '
   'Text typed into an ordinary text box is not, even if it looks like a title.\n\n'
   'Accessible Slides adds missing titles and makes duplicates unique, but always marks them “Needs your review”, because only you know what the slide is about.')

content('Build slides from layouts, not text boxes', [
    'Layout placeholders carry structure: title, body, caption',
    'Text boxes you draw have no role and are easily read out of order',
    'Need a different arrangement? Choose another layout',
], 'The accessible template that comes with this deck has a layout for each common slide type, and deliberately no Blank layout.')

content('Check the reading order', [
    'Screen readers follow the object order, not what you see',
    'Aim for: title, then content top to bottom and left to right, then footer',
    'PowerPoint: Review › Check Accessibility › Reading Order',
    'WCAG 1.3.2',
], 'In PowerPoint, the Reading Order pane lists objects in the order a screen reader reads them, and you can drag them into a logical order (Microsoft, no date).\n\n'
   'Keynote has no reading-order setting, so keep Keynote layouts simple and build slides from placeholders. '
   'Accessible Slides sets title first, then content top to bottom and across each row, then date, footer and slide number. It leaves overlapping shapes in their order, so nothing is hidden.')

content('Use real lists and real tables', [
    'Make bullets with the list button, never by typing “-” or “•”',
    'Give each table a header row',
    'Avoid merged, split or empty cells',
    'Never use a table to position text',
    'WCAG 1.3.1',
], 'Real list formatting tells a screen reader how many items there are and where the list ends. Typed characters are read out as “hyphen” or “bullet”.\n\n'
   'A header row lets the screen reader announce each cell with its column heading.')

# --- Text and type -----------------------------------------------------------------------
section('2. Text and type', 'Make reading as easy as possible')

content('Choose a plain sans-serif font', [
    'Use a common sans-serif such as Arial or Verdana (British Dyslexia Association, 2023)',
    'Common fonts look the same on other people’s computers',
    'Keep text at 24 pt or larger',
], 'Fonts are not embedded in most decks. If someone opens your file without your font installed, their app substitutes another, '
   'which can change line breaks and push text off the slide. Arial and Verdana are installed almost everywhere.\n\n'
   'The 24 pt minimum is the working default in Accessible Slides. It is not taken from a published source; '
   'set a larger minimum for large rooms.')

content('Specialist dyslexia fonts do not help', [
    'OpenDyslexic gave no gain in reading rate or accuracy (Wery and Diliberto, 2017)',
    'Dyslexie was no better than Arial, and most children preferred Arial (Kuster et al., 2018)',
    'Spacing matters more: wider letter spacing helped (Zorzi et al., 2012)',
], 'Wery and Diliberto (2017) compared OpenDyslexic with Arial and Times New Roman in a single-subject design with children with dyslexia. '
   'Kuster et al. (2018) tested 170 children with dyslexia in their first experiment, and 147 children with and without dyslexia in their second.\n\n'
   'Zorzi et al. (2012) found that extra-large letter spacing improved text reading in Italian and French children with dyslexia, without training. '
   'Evidence for other scripts is thin; do not swap fonts in Arabic, Chinese or other non-Latin text on the strength of Latin-script studies.')

content('Space and align text for easy tracking', [
    'Line spacing of 1.5',
    'Align left; never justify',
    'Keep lines to about 60 to 70 characters',
    'Turn off AutoFit: split a crowded slide instead of shrinking text',
], 'All three typographic points come from the British Dyslexia Association (2023) style guide. '
   'Justified text creates uneven gaps between words, which can form distracting “rivers” of white space.\n\n'
   'PowerPoint\'s AutoFit shrinks text silently, sometimes well below 24 pt. The template switches it off.')

content('Emphasise with bold, not italics or capitals', [
    'Use **bold** for emphasis',
    'Avoid italics and underlining; keep underlining for links',
    'Write in sentence case, not capitals (British Dyslexia Association, 2023)',
], 'The British Dyslexia Association advises bold for emphasis, and advises against italics, underlining and continuous capitals, '
   'because they make words harder to recognise.')

content('Keep each slide short and plain', [
    'One idea and about 40 words per slide',
    'Put detail in the speaker notes and handout',
    'Use plain words and short sentences (W3C, 2021)',
    'Explain abbreviations at first use',
], 'The 40-word figure is the default busy-slide threshold in Accessible Slides, not a published limit.\n\n'
   'Making Content Usable for People with Cognitive and Learning Disabilities (W3C, 2021) recommends clear words, short sentences '
   'and succinct text. Explaining abbreviations is WCAG 3.1.4, a level AAA criterion: not required, but cheap to do.')

# --- Colour and contrast -----------------------------------------------------------------
section('3. Colour and contrast', 'Make every element visible to everyone')

content('Meet the contrast ratios', [
    'Text: at least 4.5:1 against its background (WCAG 1.4.3)',
    'Large text, 18 pt or 14 pt bold: at least 3:1',
    'Lines, icons and chart parts that carry meaning: at least 3:1 (WCAG 1.4.11)',
], 'Use a contrast checker, such as the Colour Contrast Analyser from TPGi, to measure the ratio between text and its background.\n\n'
   'Text over a photograph or gradient has no single contrast ratio. That is why the next slide says never to put text there.')

content('Use plain, off-white backgrounds', [
    'Dark text on an off-white or cream background, not pure white (British Dyslexia Association, 2023)',
    'Never put text over photographs, patterns or gradients',
    'This deck: #1D1F23 on #FAF8F3, about 15.5:1',
], 'The BDA advises against white backgrounds and recommends cream or a soft pastel colour instead.\n\n'
   'Contrast between #1D1F23 and #FAF8F3 is about 15.5:1, far above the 4.5:1 minimum.')

content('Never rely on colour alone', [
    'Label chart lines and bars directly, instead of a colour key',
    'Add patterns, shapes or words to anything colour-coded',
    'Avoid pairing red with green (British Dyslexia Association, 2023)',
    'WCAG 1.4.1',
], 'Colour is fine as an extra cue. The rule is that it must never be the only cue.')


def chart(s):
    pic = by_idx(s, 1).insert_picture(CHART)
    pic.name = 'Chart: minimum contrast ratios'
    alt(pic, 'Bar chart of minimum contrast ratios in WCAG 2.2 level AA: body text 4.5 to 1; '
             'large text 3 to 1; graphics and interface parts 3 to 1.')


slide('Picture with caption', 'Example: a chart that works without colour',
      {2: 'Each bar shows its value and name, and has its own pattern. Colour adds nothing essential.'},
      'The alt text for this chart reads: “Bar chart of minimum contrast ratios in WCAG 2.2 level AA: body text 4.5 to 1; '
      'large text 3 to 1; graphics and interface parts 3 to 1.”\n\n'
      'The chart uses the template\'s accent colours, all at least 4.5:1 against the background.', chart)

# --- Images, media and links ---------------------------------------------------------------
section('4. Images, media and links', 'Give every element a text equivalent')

content('Write alt text that says why the image is there', [
    'Describe the purpose: what should people learn?',
    'Keep it short; put chart data in the notes',
    'Mark purely decorative images as decorative',
    'Treat automatic alt text as a draft',
    'WCAG 1.1.1',
], 'Ask: if I described this image over the phone, what would I say? That is usually the alt text.\n\n'
   'PowerPoint and Accessible Slides can suggest alt text. Both can be wrong. Accessible Slides marks its suggestions “Needs your review” until a person checks them.')

content('Caption video and avoid flashing', [
    'Caption every video with sound (WCAG 1.2.2)',
    'Nothing may flash more than three times a second (WCAG 2.3.1)',
    'Do not autoplay sound; let people start it (WCAG 1.4.2)',
], 'Flashing content can trigger seizures. Animated GIFs and video are the usual sources in slide decks; check them before you present.')

content('Make link text meaningful', [
    'Name the destination: “WCAG 2.2 quick reference”, not “click here”',
    'Keep links visibly different from other text',
    'WCAG 2.4.4',
], 'Screen reader users often list all the links on a page or slide. A list of “click here” links tells them nothing.\n\n'
   'If the slides will be printed or projected, add a short, readable web address next to the link text.')

# --- Motion, time and language ---------------------------------------------------------------
section('5. Motion, time and language', 'Let people go at their own pace')

content('Remove automatic timing and motion', [
    'No automatic slide advance or looping (WCAG 2.2.2)',
    'Use no transitions, or instant ones',
    'Reveal points by moving to the next slide, not by animation',
    'Remove transition and animation sounds',
], 'Automatic timing takes control away from people who read more slowly, use a screen reader, or need a pause. '
   'Movement can distract; the W3C explanation of WCAG 2.3.3, a level AAA criterion, describes how motion can cause dizziness and nausea for people with vestibular disorders.\n\n'
   'This deck and the template use instant slide changes and no animation.')

content('Make the deck predictable', [
    'Start with an overview and mark each section',
    'Keep titles and layout in the same place on every slide',
    'Number slides: “Slide 3 of 40”',
    'Say in advance when breaks and activities will happen',
], 'Predictable structure lowers the effort of following a talk, which matters for autistic people, people with ADHD and many others (W3C, 2021). '
   'Consistent placement also reflects WCAG 3.2.3 and 3.2.4.')

content('Set the language of your text', [
    'Set the proofing language, for example English (UK)',
    'Screen readers use it to choose the right voice and pronunciation',
    'Mark passages in other languages with their own language',
    'WCAG 3.1.1 and 3.1.2',
], 'In PowerPoint, select the text and set its language with Review › Language (Windows) or Tools › Language (Mac).\n\n'
   'Accessible Slides keeps every language a deck already uses. Text with no language takes the language of the text around it.')

# --- Checking and sharing ---------------------------------------------------------------------
section('6. Checking and sharing', 'Test before you send')

content('Check with tools, then with people', [
    'Run your app’s accessibility checker',
    'Run Accessible Slides for WCAG 2.2 and neurodivergent-friendly checks',
    'Listen to some slides with a screen reader, such as VoiceOver',
    'Automated checks cannot prove conformance',
], 'On a Mac, Command-F5 turns VoiceOver on and off. In PowerPoint the checker is Review › Check Accessibility. Accessible Slides is free and open source; it never changes your original file, and it works offline.\n\n'
   'No automated tool can judge whether alt text is accurate, or whether a title describes its slide. Ask a disabled colleague to review important decks, and pay them for their time.')

content('Share in ways that work for everyone', [
    'Send the slides before the session',
    'Share the editable file; offer a tagged PDF too',
    'Describe each slide aloud; never say “as you can see”',
    'Repeat audience questions into the microphone',
], 'Sending slides in advance lets people prepare, change fonts or colours, or read them with their own tools.\n\n'
   'Check exported PDFs with a PDF/UA checker such as PAC.')

content('Start from the accessible template', [
    'Available as PowerPoint (.pptx, .ppt), Keynote (.key) and OpenDocument (.odp)',
    'Fonts, sizes, spacing, colours and layouts are already set',
    'Placeholder prompts say what goes where',
    'Free under CC BY 4.0',
], 'Download it from the Open UX Tools repository or from inside Accessible Slides. Older .ppt files cannot store some newer features, such as the decorative-image flag; prefer .pptx.')

slide('Two content', 'Checklist (1 of 2): structure and text', {1: [
    'A unique title on every slide',
    'Slides built from layouts',
    'Reading order checked',
    'Real lists and table header rows',
], 2: [
    'Sans-serif, 24 pt or larger',
    '1.5 line spacing, left-aligned',
    'Bold for emphasis; no capitals',
]}, 'Use this checklist before every presentation. Accessible Slides checks most of these automatically.')

slide('Two content', 'Checklist (2 of 2): colour, media and sharing', {1: [
    'Contrast 4.5:1, or 3:1 for large text and graphics',
    'Colour never the only cue',
    'Alt text checked by a person',
], 2: [
    'Captions, no flashing',
    'No autoplay, timing or motion',
    'Language set',
    'Tested with a screen reader',
]}, 'Then send the slides to your audience in advance.')

slide('References', 'How to cite this deck and Accessible Slides', [refs.DECK, refs.SOFTWARE],
      f'Creator: {refs.AUTHOR_FULL} (ORCID 0000-0002-3435-1883). {refs.LICENCE}\n\n'
      'References use Harvard (Cite Them Right) style, without italics, because the British Dyslexia Association advises against italics.')

R = refs.REFERENCES
chunks, cur = [], []
for r in R:   # pack by length so nothing runs into the footer
    if cur and sum(len(x) for x in cur) + len(r) > 430:
        chunks.append(cur); cur = []
    cur.append(r)
chunks.append(cur)
for i, chunk in enumerate(chunks, 1):
    slide('References', f'References ({i} of {len(chunks)})', chunk,
          'References are listed in alphabetical order, in Harvard (Cite Them Right) style, without italics.')

# --- Build -----------------------------------------------------------------------------------
total = len(S)
for n, (lay_name, title, body, note, extra) in enumerate(S, 1):
    lay = layout(prs, lay_name)
    s = prs.slides.add_slide(lay)
    s.shapes.title.text = title
    if body is not None:
        for idx, items in (body.items() if isinstance(body, dict) else [(1, body)]):
            fill(by_idx(s, idx).text_frame, items)
    if extra:
        extra(s)
    if isinstance(body, (list, dict)):
        cols = body.values() if isinstance(body, dict) else [body]
        half = isinstance(body, dict)
        per_line = (27 if half else 57) if lay_name != 'References' else 75
        size = 24 if lay_name == 'References' else 28
        for col in cols:
            col = [col] if isinstance(col, str) else col
            lines = sum(-(-len(t if isinstance(t, str) else t[1]) // per_line) for t in col)
            h = lines * size * 1.5 + len(col) * 12
            if h > 324:
                print(f'  overflow risk: slide {n} “{title}” ~{h:.0f} pt of 324')
    slide_number_text(s, n, total)
    renumber_ids(s)
    set_lang(s)
    notes(s, note)

prs.save(out)
print('saved', out, total, 'slides')
