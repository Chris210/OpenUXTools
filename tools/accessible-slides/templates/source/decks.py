# SPDX-License-Identifier: GPL-3.0-or-later
# Part of EverySlide (Open UX Tools). Copyright (C) 2026 Christopher J. Parker.
# The five templates for occasions, and the parts that all nine share.
# Each uses one combination from Sanzo Wada's "A Dictionary of Color Combinations"
# and nothing else. Hex values: github.com/mattdesl/dictionary-of-colour-combinations (MIT).
from kit import LICENCE, SITE, block, col, one, ph, rule, wide

BACK = 'Back to what to expect'


# --- Parts that every template shares -------------------------------------------------

def number(c='ink'):
    return one('number', 838, 498, 74, '', bold=True, c=c, align='r', type='sldNum')


def where(prompt='Where we are', c='ink', w=500, x=48):
    return one('place', x, 498, w, prompt, c=c)


def back(x=48, w=400):
    return one('back', x, 498, w, 'Link back to the list of parts')


def heading(prompt='Say the main point in one short line', x=48, w=864):
    return ph('title', x, 36, w, 54, prompt, type='title')


def promo_layout(accent=True):
    """Uses the two colours that never swap, so the QR code is always dark on light."""
    c = 'light'
    return ('EverySlide', None, 'dark', [
        block(col(8) + 48, 0, 960 - col(8) - 48, 540, 'light'), rule(398, 48, wide(8), 2, c),
        *([block(48, 48, wide(1), 12, 'accent')] if accent else []),
        ph('title', 48, 76, wide(8), 124, 'Why this helps your audience', 54, c=c, type='title'),
        ph('text', 48, 214, wide(7), 172, 'EverySlide is a free app for Mac. It checks PowerPoint slides and helps you fix them.', c=c),
        *[ph(k, 48 + i * 197, 404, 188, 84, p, c=c) for i, (k, p) in enumerate(
            [('first step', 'Check'), ('second step', 'Fix'), ('third step', 'Save')])],
        ph('QR code', 696, 80, 256, 256, 'QR code for everyslide.co.uk', type='pic', c='dark'),
        one('web address', 726, 366, 196, 'everyslide.co.uk', bold=True, c='dark', align='ctr'),
        number('dark')])


def promo(title, first, **k):
    return dict(layout='EverySlide', hidden=True, title=title, text=[first, '**EverySlide** is a free app for Mac. It checks PowerPoint slides and helps you fix them.'],
                **{'first step': '**Check**\nFind barriers', 'second step': '**Fix**\nYou choose', 'third step': '**Save**\nKeep a copy',
                   'QR code': ('qr', 'QR code that opens the EverySlide website, everyslide.co.uk.'),
                   'web address': f'[everyslide.co.uk]({SITE})'},
                notes='EverySlide is a free Mac app by Christopher J. Parker. It checks slides for barriers and helps you fix them.\n\n'
                      'No automatic check can prove that a presentation is accessible. A person still needs to look.\n\n'
                      'This slide is hidden, so it does not appear when you present. To show it, right-click it in the list of slides and choose Hide Slide again. '
                      'You may also delete it.', **k)


def credit_layout():
    return ('Credit', None, 'paper', [
        rule(96, h=6), heading('Template credit and licence'),
        ph('text', 48, 102, wide(11), 396, 'Name of template, by Christopher J. Parker for EverySlide (everyslide.co.uk).\n'
           '© 2026 Christopher J. Parker. Use at work is also allowed. Licence: Creative Commons Attribution-NonCommercial 4.0\n'
           'Changes to the template: none, or say what changed.\n'
           'Provided as is, without warranties. The content of this presentation is the presenter’s own.'), number()])


def credit(name, full=''):
    return dict(layout='Credit', title='Template credit and licence', text=[
        f'**{name}** is a slide template {full}by Christopher J. Parker for **EverySlide** ([everyslide.co.uk]({SITE})).',
        f'© 2026 Christopher J. Parker. Use at work is also allowed. Licence:\n[Creative Commons Attribution-NonCommercial 4.0]({LICENCE})',
        'Changes to the template: [none, or say what changed]',
        'Provided as is, without warranties. The content of this presentation is the presenter’s own.'],
        notes='Please keep this as your final slide.\n\nYou may share and change this template for non-commercial purposes. You may also present with it '
              'at work, in paid teaching and at paid events. Keep the credit when you do. You may not sell the template.\n\n'
              'If you must remove this slide, put the same credit somewhere people will see it.')


def references(where_key=None, **k):
    return dict(layout='References', title='References', text=['[Author, A. (Year) Title of the work. Publisher or web address.]',
                                                               '[Author, B. and Author, C. (Year) Title of the work. Publisher or web address.]'],
                notes='List every source you used, in alphabetical order. Avoid italics, which are harder to read.\n\n'
                      'Use a second slide when the list no longer fits. Do not make the text smaller.', **k)


def common(x=48, w=864, deco=(), extra=(), tail=(), heavy=False, more=False):
    """The plain working layouts, for one content area. `more` adds two that the specialised templates already have."""
    line = [rule(96, h=6)] if heavy else []
    half = (w - 24) / 2
    head = lambda p='Say the main point in one short line': heading(p, x, w)
    d = [*deco, *line]
    return [
        ('Title and content', 'obj', 'paper', [*d, head(), *extra,
            ph('text', x, 114, w, 354, 'One idea per slide, in short full sentences', type='obj', bullets=True), *tail, number()]),
        ('Two columns', None, 'paper', [*d, head(), *extra,
            *(z for i, (a, b) in enumerate((('left', 'First'), ('right', 'Second'))) for z in (
                *([] if heavy else [rule(120, x + i * (half + 24), half, 4)]),
                one(f'{a} heading', x + i * (half + 24), 158, half, f'{b} heading', 36),
                ph(f'{a} text', x + i * (half + 24), 188, half, 280, f'{b} point, in short full sentences'))), *tail, number()]),
        ('Picture with caption', None, 'paper', [*d, head(), *extra,
            ph('picture', x, 114, w, 270, 'Add a picture, then describe it in its alt text', type='pic'),
            ph('caption', x, 392, w - 90, 84, 'Say what people should notice in the picture'), *tail, number()]),
        ('Title and table', None, 'paper', [*d, head(), *extra,
            ph('table', x, 102, w, 366, 'Add a table with a header row and no merged cells', type='tbl'), *tail, number()]),
        ('Title only', 'titleOnly', 'paper', [*d, head(), *extra, *tail, number()]),
        ('References', None, 'paper', [*d, head('References'), *extra,
            ph('text', x, 114, w, 354, 'List your sources in alphabetical order', hang=28), *tail, number()]),
        *([
            ('Pause and restart', None, 'paper', [*d, head('Say how long the pause is'), *extra, *([] if heavy else [rule(108, x, w)]),
                one('now', x, 165, w, 'Now: what people can do', 36), rule(222, x, w), one('next', x, 279, w, 'Next: what starts, and at what time', 36, bold=False),
                rule(336, x, w), *tail, number()]),
            ('New word', None, 'paper', [*d, head('The new word'), *extra, *([] if heavy else [rule(108, x, w)]),
                ph('text', x, 120, w, 126, 'What it means, in one short sentence'), rule(258, x, w), ph('example', x, 270, w, 126, 'One example that people will know'), *tail, number()]),
        ] if more else []),
    ]


def expect_rows(x, w, name_w=236, size=24):
    """Three numbered parts, each with what it holds and how long it takes."""
    out = []
    for i in range(3):
        top, mid = 108 + i * 108, 162 + i * 108
        n = ('first', 'second', 'third')[i]
        out += [rule(top, x, w), one(f'{n} part', x, mid, name_w, 'Part name', 36, num=('arabicPlain', i + 1)),
                one(f'{n} detail', x + name_w + 14, mid, w - name_w - 184, 'What it holds', size, bold=False),
                one(f'{n} time', x + w - 164, mid, 164, 'How long', size, bold=False, align='r')]
    return [*out, rule(432, x, w)]


def expect(parts, **k):
    out = {}
    for n, (name, target, detail, time) in zip(('first', 'second', 'third'), parts):
        out |= {f'{n} part': f'[{name}](#{target})', f'{n} detail': detail, f'{n} time': time}
    return dict(layout='What to expect', key='expect', title='What to expect', **out,
                notes='Tell people what will happen and how long each part takes. Knowing what comes next lowers stress for many people.\n\n'
                      'Select a part to go straight to it. Each part has a link back to this slide.\n\n'
                      'If you change the parts, change the links too: right-click the words, then choose Edit Link.', **k)


def bars(items):
    """Outlined bars: (x, y, w, h, accent?)."""
    return [(x, y, w, h, 'accent' if a else 'ink', 'rect', ('ink', 4)) for x, y, w, h, a in items]


COVER_NOTE = ('This template is by Christopher J. Parker for EverySlide (everyslide.co.uk), CC BY-NC 4.0.\n\n'
              'Write a title that says what the session is for. Break a long title where you would pause when you say it.\n\n'
              'Say every important point aloud, in your own words. Read the exact words only for tasks, questions and quotations.\n\n'
              'Leave out the basics when people already know the topic.\n\n')


# --- 1. Teaching: the working margin ----------------------------------------------------

def teaching():
    x, w = col(3) + 24, wide(9) - 24
    band = [block(0, 0, 246, 540)]
    side = [ph('cue', 48, 36, 186, 84, 'Part name', bold=True, c='paper'), one('place', 48, 498, 190, 'Part 1 of 3', c='paper')]
    base = common(x, w, band, side, more=True)
    n3 = ('first', 'second', 'third')

    def part(n):   # no description: the words "Part 1 of 3" say the same
        return ('Part marker', [(48 + i * 46, 430, 34, 34, 'accent' if i + 1 == n else None, 'rect', ('paper', 3)) for i in range(3)])
    start = dict(cue='Start', place='Before part 1', marker=part(0))
    learn = dict(cue='Learn', place='Part 1 of 3', marker=part(1))
    try_ = dict(cue='Try', place='Part 2 of 3', marker=part(2))
    check = dict(cue='Check', place='Part 3 of 3', marker=part(3))

    rows = [z for i in range(3) for z in (
        rule(108 + i * 114, x, w), one(f'{n3[i]} verb', x, 165 + i * 114, 196, 'Verb', 54), one(f'{n3[i]} detail', x + 204, 167 + i * 114, w - 204, 'What they will be able to do'))]
    letters, ow = ('A', 'B', 'C', 'D'), w - 254   # the picture that the question is about sits beside its answers
    options = [z for i, a in enumerate(letters) for z in (
        rule(180 + i * 72, x + 254, ow), one(f'answer {a}', x + 254, 216 + i * 72, ow, f'Answer {a}', num=('alphaUcPeriod', i + 1), gap=0))] + [rule(468, x + 254, ow)]
    shown = ph('drawing', x, 208, 230, 230, 'Show what the question is about', type='obj')
    question = ph('title', x, 36, w, 124, 'Ask one clear question', 54, type='title')
    third, half = (w - 48) / 3, (w - 24) / 2

    layouts = [
        ('Cover', 'title', 'ink', [
            block(48, 48, wide(1), 12, 'accent'), rule(396, c='paper'),
            ph('title', 48, 132, 864, 250, 'Say what the session is about', 81, c='paper', type='ctrTitle'),
            one('module', 48, 92, 864, 'Week and module name', bold=True, c='paper'),
            ph('name', 48, 410, wide(4), 84, 'Your name', bold=True, c='paper'),
            ph('material', col(4), 410, wide(8), 84, 'Where to find the slides, recording and captions', c='paper')]),
        ('What to expect', None, 'paper', [*band, heading('What to expect', x, w), side[0], *expect_rows(x, w, 210), number()]),
        ('Section', 'secHead', 'paper', [*band, ph('title', x, 108, w, 192, 'Part name', 81, type='title', anchor='b'), *side,
            ph('text', x, 312, w, 126, 'Say what this part is for'), back(x), number()]),
        *base,
        ('Learning outcomes or recap', None, 'paper', [*band, heading('You will be able to do three things', x, w), *side, *rows, rule(450, x, w), one('ask', x, 482, w - 90, 'Say how people will check each one'), number()]),
        ('Concept', None, 'paper', [*band, heading(x=x, w=w), *side,
            ph('diagram', x, 114, w, 270, 'Add a picture or diagram, then describe it in its alt text', type='obj'),
            ph('text', x, 392, w - 90, 84, 'Say what the diagram shows'), number()]),
        ('Before and after', None, 'paper', [*band, heading(x=x, w=w), *side, *[z for i, (n, p) in enumerate((('before', 'Before'), ('after', 'After'))) for z in (
            rule(108, x + i * (half + 24), half, 4), one(f'{n} label', x + i * (half + 24), 140, half, p, bold=True),
            ph(f'{n} drawing', x + i * (half + 24), 168, half, 212, 'Change one thing only', type='obj'))],
            ph('text', x, 392, w - 90, 84, 'Say what changed and what people should see'), number()]),
        ('Worked example', None, 'paper', [*band, heading(x=x, w=w), *side, *[z for i in range(3) for z in (
            rule(108, x + i * (third + 24), third, 4),
            one(f'{n3[i]} step', x + i * (third + 24), 147, third, str(i + 1), 54, spc=0),
            ph(f'{n3[i]} drawing', x + i * (third + 24), 184, third, 144, 'Drawing', type='pic'),
            ph(f'{n3[i]} text', x + i * (third + 24), 336, third, 126, 'What to do'))], number()]),
        ('Activity', None, 'paper', [*band, heading('Say what people will do', x, w), side[0],
            one('minutes', 42, 148, 200, '15', 122, c='paper', spc=0), one('unit', 48, 228, 190, 'minutes', bold=True, c='paper'), side[1],
            *[z for i in range(3) for z in (rule(108 + i * 66, x, w), one(f'{n3[i]} step', x, 141 + i * 66, w, 'One step', num=('arabicPeriod', i + 1)))],
            rule(306, x, w), ph('ways', x, 318, w, 150, 'Say how people can work and share'), number()]),
        ('Activity with a picture', None, 'paper', [*band, heading('Say what people will do', x, w), side[0],
            one('minutes', 42, 148, 200, '15', 122, c='paper', spc=0), one('unit', 48, 228, 190, 'minutes', bold=True, c='paper'), side[1],
            ph('picture', x, 108, 200, 200, 'Show what people work on', type='pic'),
            *[z for i in range(3) for z in (rule(108 + i * 66, x + 224, w - 224), one(f'{n3[i]} step', x + 224, 141 + i * 66, w - 224, 'One step', num=('arabicPeriod', i + 1)))],
            rule(306, x + 224, w - 224), ph('ways', x, 318, w, 150, 'Say how people can work and share'), number()]),
        ('Pause', None, 'ink', [block(48, 48, wide(1), 12, 'accent'),
            ph('title', 48, 132, wide(11) + 40, 262, 'Ask one question to think about', 81, c='paper', type='title'),
            one('label', 48, 92, 864, 'Pause: two quiet minutes', bold=True, c='paper'),
            one('text', 48, 436, 864, 'Say that nobody has to share', c='paper'), where('Part 3 of 3', 'paper'), number('paper')]),
        ('Question', None, 'paper', [*band, question, *side, shown, *options, number()]),
        ('Answer', None, 'paper', [*band, ph('title', x, 36, w, 124, 'Say the right answer', 54, type='title'), *side, shown, *options, number()]),
        promo_layout(), credit_layout()]

    def dots(left, top, size=44, pitch=56, split=0, border=False):
        """Sixteen dots. `split` widens the middle gap. `border` surrounds the left eight without moving any dot."""
        out = [(left + c * pitch + (split if c > 1 else 0), top + r * pitch, size, size, 'ink', 'oval', None) for r in range(4) for c in range(4)]
        edge = (pitch - size) / 2 + 2
        return out + ([(left - edge, top - edge, 2 * pitch - (pitch - size) + 2 * edge, 4 * pitch - (pitch - size) + 2 * edge, None, 'rect', ('ink', 4))] if border else [])
    right = x + half + 24
    quiz = dict(left=x + 8, top=222, size=40, pitch=48)

    def form(gaps):
        """Six lines of a form, with a wider gap after some of them."""
        def f(d, s, w, h, paper, ink):
            y = (h - 90 - 14 * len(gaps)) / 2
            for i in range(6):
                d.rectangle(s(24, y, w - 24, y + 10), fill=paper)
                y += 10 + (20 if i in gaps else 6)
        return f

    def crowded(d, s, w, h, paper, ink):
        """Buttons, pictures and lines of text, all the same distance apart."""
        for i in range(3):
            d.rectangle(s(20 + i * 56, 16, 68 + i * 56, 54), fill=paper)
            d.ellipse(s(20 + i * 56, 62, 68 + i * 56, 110), fill=paper)
        for i in range(4):
            d.rectangle(s(20, 118 + i * 18, 180, 128 + i * 18), fill=paper)

    gap_dots = ('drawing', dots(left=x, top=242, size=36, pitch=42, split=40), 'Sixteen dots of the same size and colour. A wide gap splits them into two groups of eight.')
    border_dots = ('drawing', dots(**quiz, border=True), 'Sixteen dots with equal gaps, all the same size and colour. A border surrounds the eight dots on the left.')
    first_answers = {'answer A': 'Their colour', 'answer B': 'The wide gap', 'answer C': 'Their shape', 'answer D': 'A border'}
    second_answers = {'answer A': 'A wide gap', 'answer B': 'Their colour', 'answer C': 'The border', 'answer D': 'Their shape'}
    slides = [
        dict(layout='Cover', title='How people group what they see', module='Week 3: Module name', name='Lecturer name',
             material='Slides, recording and captions: [web address]',
             notes=COVER_NOTE + 'Share the slides before the session. Many students, and disabled students most of all, use them to prepare.'),
        expect([('Learn', 'learn', 'Two ideas', '20 minutes'), ('Try', 'try', 'One activity', '15 minutes'), ('Check', 'check', 'Two questions', '10 minutes')], cue='Today'),
        dict(layout='Activity', title='Recall two ideas from week 2', minutes='3', unit='minutes', **start,
             **{'first step': 'Close your notes.', 'second step': 'Write two ideas from last week.', 'third step': 'Open your notes and correct them.'},
             ways=['**This is practice.** It has no marks, and you keep it.'],
             notes='Recalling an idea, then checking it, helps people remember it. Coming back to it a week later helps too.\n\nIn week 1, ask what people already know about the topic instead.'),
        dict(layout='Learning outcomes or recap', title='You will be able to do three things', ask='We check all three before the end.', **start,
             **{'first verb': 'Name', 'first detail': 'two ways people group shapes', 'second verb': 'Find', 'second detail': 'each one on a real screen',
                'third verb': 'Use', 'third detail': 'both of them in your own design'},
             notes='Start each outcome with one verb. Choose things you can see people do.\n\nSay all three in your own words, because some people will not see them.'),
        dict(layout='Section', key='learn', title='Learn', text='We look at two ideas, then at one example.', back=f'[{BACK}](#expect)', **learn,
             notes='Pause here. Say that a new part is starting and how long it lasts.\n\nThe link at the foot goes back to the list of parts.'),
        dict(layout='Before and after', title='Things that sit close look related', **learn, **{
            'before label': 'Equal gaps', 'before drawing': ('drawing', dots(x, 168), 'Sixteen dots in four rows, with equal gaps.'),
            'after label': 'One wide gap', 'after drawing': ('drawing', dots(right, 168, split=60), 'The same sixteen dots. A wide gap down the middle splits them into two groups of eight.')},
             text='One set of sixteen becomes two groups of eight. Only the gap has changed.',
             notes='Let people look before you explain. Then say what the drawings show, in words.\n\nThis idea is called proximity. It is one of the Gestalt principles.\n\nChange one thing at a time between two drawings, so that people can see what caused the difference.'),
        dict(layout='Before and after', title='One border can join many things', **learn, **{
            'before label': 'No border', 'before drawing': ('drawing', dots(x + 8, 168), 'Sixteen dots in four rows, with equal gaps.'),
            'after label': 'One border', 'after drawing': ('drawing', dots(right + 8, 168, border=True), 'The same sixteen dots with the same gaps. A border surrounds the eight dots on the left.')},
             text='The eight dots inside the border now look like one set. No gap has changed.',
             notes='This idea is called common region.\n\nThe alt text describes each drawing for people who cannot see it. To edit it, right-click the drawing and choose View Alt Text.'),
        dict(layout='Worked example', title='Gaps show what goes together', **learn,
             **{'first step': '1', 'second step': '2', 'third step': '3', 'first drawing': ('pic', form(()), 'Six lines with small, equal gaps.'),
                'second drawing': ('pic', form((2,)), 'The same six lines, with one wide gap after the third.'),
                'third drawing': ('pic', form((1, 3)), 'The same six lines in three pairs, with a wide gap between pairs.'),
                'first text': 'Equal gaps: one long list.', 'second text': 'One wide gap: two groups.', 'third text': 'Two wide gaps: three pairs.'},
             notes='Explain one step at a time. Say what changed between each drawing, and why: a wide gap tells people that a new group starts.\n\nPeople who can already do this may skip to the activity.\n\nKeep the drawings the same size, so that only the change stands out.'),
        dict(layout='Activity with a picture', key='try', title='Redraw this screen in clear groups', minutes='15', unit='minutes', **try_,
             **{'first step': 'Mark the groups you find.', 'second step': 'Draw it with clearer gaps.', 'third step': 'Explain one change.'},
             picture=('pic', crowded, 'Drawing of a crowded screen: three square buttons, three round pictures and four lines of text. All the gaps are equal.'),
             ways=['**Work alone or in a pair.**\n**Share it your way:** speak, write in the shared document, or send it later.'],
             notes='Read the steps aloud. Leave this slide up for the whole activity.\n\nSay when five minutes are left, and again when one minute is left. Do not use a sound.\n\n'
                   'Offer the same choices to everyone. Then nobody has to ask for a different one.\n\nReplace the picture with a real screen. This activity checks the outcomes “Find” and “Use”, so tell people what they did well and what to change.'),
        dict(layout='Section', key='check', title='Check', text='Two short questions, then time to think.', back=f'[{BACK}](#expect)', **check,
             notes='Say that these questions are for practice and carry no marks, if that is true.'),
        dict(layout='Question', title='What splits these dots into two groups?', drawing=gap_dots, **check, **first_answers,
             notes='Read the question and every answer aloud. Give at least one quiet minute.\n\nLet people answer without giving their name, for example in an online poll.\n\n'
                   'Write wrong answers that are false but believable. An answer that is also true makes the question unfair.'),
        dict(layout='Answer', title='The answer is B:\nthe wide gap', drawing=gap_dots, **check, **first_answers | {'answer B': ('filled', '**Correct:** the wide gap')},
             notes='Say why B is right: the dots share one colour and one shape, so only the gap can split them. No border is drawn.\n\nThe word “Correct” carries the meaning, so nobody has to rely on colour.'),
        dict(layout='Question', title='What joins the eight dots on the left?', drawing=border_dots, **check, **second_answers,
             notes='Read the question and every answer aloud. Give at least one quiet minute.'),
        dict(layout='Answer', title='The answer is C:\nthe border', drawing=border_dots, **check, **second_answers | {'answer C': ('filled', '**Correct:** the border')},
             notes='Say why C is right: every gap is equal, and every dot has the same colour and shape.\n\nIf many people chose another answer, go back to the drawings in part 1.'),
        dict(layout='Pause', title='What is one thing\nyou would explain\nto a friend?', label='Pause: two quiet minutes',
             text='You can think, write or draw. You do not have to share.', place='Part 3 of 3: Check',
             notes='Stop talking for the full two minutes. The quiet helps people sort out what they heard.'),
        dict(layout='Learning outcomes or recap', title='Which of these can you do now?', ask='Rate each one: yes, nearly or not yet.', **check,
             **{'first verb': 'Name', 'first detail': 'two ways people group shapes', 'second verb': 'Find', 'second detail': 'each one on a real screen',
                'third verb': 'Use', 'third detail': 'both of them in your own design'},
             notes='Let people rate themselves in private. Then ask which outcome needs more practice.\n\nUse the ratings to plan the start of next week.'),
        references(cue='Sources', place='After class'),
        promo('Make your own slides easier to read', 'Check your work before you hand it in.'),
        credit('EverySlide Teaching')]
    return dict(key='teaching', name='EverySlide Teaching', combination=151, colours=dict(light='F5ECC2', dark='064F6E', accent='F99D1B'), layouts=layouts, slides=slides)


# --- 2. Meetings: the ledger ---------------------------------------------------------------

def meetings():
    n3 = ('first', 'second', 'third')
    foot = lambda w=500: where('Item 1 of 3: Name', w=w)
    top = rule(96, h=6)
    split = [(48, 184), (240, 376), (624, 288)]   # 10, 20 and 15 of 45 minutes
    layouts = [
        ('Cover', 'title', 'paper', [
            block(48, 48, wide(1), 12, 'accent'), rule(324, h=6),
            ph('title', 48, 128, 864, 180, 'Say what the meeting must achieve', 81, type='ctrTitle'), one('team', 48, 92, 864, 'Team name', bold=True),
            *[ph(k, col(i * 4), 338, wide(4), 130, p) for i, (k, p) in enumerate([('when', 'Date and length'), ('need', 'What you need today'), ('papers', 'Link to papers and notes')])]]),
        ('What to expect', None, 'paper', [top, heading('Say how many items and minutes'),
            ph('time bar', 48, 126, 864, 108, 'Draw a bar for each item, as wide as its minutes', type='obj'),
            *[z for n, (x, w) in zip(n3, split) for z in (
                one(f'{n} minutes', x, 274, w - 8, '10', 54, spc=0), ph(f'{n} item', x, 308, w - 8, 126, 'Item name and what it needs'))],
            where('Say what the colour marks and how the links work', w=770), number()]),
        ('Section', 'secHead', 'paper', [top, ph('title', 46, 120, 868, 192, 'Item name', 81, type='title', anchor='b'),
            ph('text', 48, 324, 864, 126, 'Say what this item needs'), back(), number()]),
        *common(tail=[foot(600)], heavy=True, more=True),
        ('Items in a table', None, 'paper', [top, heading(), ph('table', 48, 102, 864, 336, 'Three columns: the item, its state in words, and the next step', type='tbl'),
            foot(), one('back', 580, 498, 240, 'Link back to the items'), number()]),
        ('Ways to give your view', None, 'paper', [top, heading('Three ways to give your view'), one('first', 48, 160, 864, 'Give time to think first', 54),
            *[z for i, n in enumerate(n3) for z in (rule(226, col(i * 4), wide(4), 4), one(f'{n} way', col(i * 4), 262, wide(4), 'One way', 36),
                                                    ph(f'{n} text', col(i * 4), 290, wide(4), 98, 'How to do it'))],
            one('equal', 48, 426, 864, 'Say that all ways count the same'), foot(), number()]),
        ('Decision and actions', None, 'paper', [block(0, 0, 960, 222), block(48, 48, wide(1), 12, 'accent'),
            ph('title', 48, 72, 864, 48, 'We decided', c='paper', type='title'), one('decision', 48, 166, 864, 'Write the decision here', 54, c='paper'),
            ph('actions', 48, 232, 864, 228, 'Three columns: action, owner and date', type='tbl'), foot(), one('back', 580, 498, 240, 'Link back to the items'), number()]),
        promo_layout(), credit_layout()]
    home = '[Back to the items](#expect)'
    item = lambda n, name, b=True: dict(place=f'Item {n} of 3: {name}', **({'back': home} if b else {}))
    slides = [
        dict(layout='Cover', title='Agree the plan\nfor spring', team='Team name', when='**When**\n5 March\n45 minutes', need='**We need today**\nOne decision\nThree owners',
             papers='**Papers and notes**\n[web address]', notes=COVER_NOTE + 'Send the slides and papers at least two days before. Some people need time to read before they can take part.'),
        dict(layout='What to expect', key='expect', title='Three items, 45 minutes', **{
            'time bar': ('drawing', bars([(48, 126, 184, 108, 0), (240, 126, 376, 108, 1), (624, 126, 288, 108, 0)]),
                         'A bar in three parts, as wide as their minutes: progress 10, two options 20, next steps 15.'),
            'first minutes': '10', 'second minutes': '20', 'third minutes': '15', 'first item': 'minutes\n**[Progress](#progress)**\nTo know',
            'second item': 'minutes\n**[Two options](#options)**\nTo decide', 'third item': 'minutes\n**[Next steps](#decision)**\nTo agree'},
            place='The brown bar needs a decision. Select an item to go to it.',
            notes='Say what each item needs from people: to know, to decide or to agree.\n\nThe bars show the minutes to scale. If the times change, change the width of each bar. The full width is the whole meeting.'),
        dict(layout='Items in a table', key='progress', title='Two of three jobs are going to plan', **item(1, 'Progress'), table=('table', [222, 296, 346], 84, [
            ['Job', 'Status', 'Next step'], ['Research', '✓ Going to plan', 'Report on 12 March'], ['Design', '✓ Going to plan', 'Test with six people'],
            ['Writing', '▲ Needs help', 'Find a reviewer']], 'Three jobs, with the status and next step of each. Writing needs help.', (), None, (3,)),
             notes='Talk only about the row that needs help. People can read the others.\n\nEach status has words as well as a symbol, so nobody has to rely on the symbol.'),
        dict(layout='Two columns', title='People finish faster with fewer steps', place='Item 2 of 3: Two options', **{
            'left heading': 'What we saw', 'left text': 'In our test, people filled in the short form faster.',
            'right heading': 'What it means', 'right text': 'Both options should remove two steps from the form.'},
             notes='Keep what you saw apart from what you think it means. People can then question each one.\n\nThis is sample text. Replace it with your own evidence and say where it comes from.'),
        dict(layout='Items in a table', key='options', title='B costs more but starts sooner than A', **item(2, 'Two options'), table=('table', [170, 346, 348], 84, [
            ['Question', 'Option A', 'Option B'], ['Start', 'June', 'April'], ['People', 'The team we have', 'One more person'], ['Cost', 'Lower', 'Higher']],
            'Two options compared by start, people and cost.'),
             notes='Go across each row, so that people can compare like with like.\n\nDo not say yet which option you suggest. People think more freely before they hear it.'),
        dict(layout='Items in a table', title='Two risks need a plan', **item(2, 'Two options'), table=('table', [296, 222, 346], 84, [
            ['Risk', 'How likely', 'What we would do'], ['The room is not free', 'Likely', 'Book a second room'], ['A tester drops out', 'Possible', 'Invite two more people'],
            ['The budget changes', 'Unlikely', 'Go back to option A']], 'Three risks, how likely each one is, and what the team would do.'),
             notes='Use words for how likely each risk is. Colours or scores alone leave some people out.'),
        dict(layout='Ways to give your view', title='Three ways to give your view', first='First, think for two minutes.', equal='All three ways count the same.', **item(2, 'Two options', False), **{
            'first way': 'Speak', 'first text': 'Raise a hand, or unmute.', 'second way': 'Write', 'second text': 'Use the chat or the shared notes.',
            'third way': 'Reply later', 'third text': 'Send your view by [date].'},
             notes='Keep the two minutes quiet. Then read out what people wrote, and invite people to speak.\n\nDo not decide until the date for late replies has passed, unless you must.'),
        dict(layout='Items in a table', title='The team suggests option B', **item(2, 'Two options'), table=('table', [170, 346, 348], 84, [
            ['Question', 'Option A', 'Option B: suggested'], ['Start', 'June', 'April'], ['People', 'The team we have', 'One more person'], ['Cost', 'Lower', 'Higher']],
            'The same two options. Option B is the suggested one.', (), 2),
             notes='Show this only after people have given their views.\n\nSay why you suggest one option. Then say what would change your mind.'),
        dict(layout='Decision and actions', key='decision', title='We decided', decision='[write the decision here]', **item(3, 'Next steps'), actions=('table', [444, 222, 198], 74, [
            ['Action', 'Owner', 'By'], ['Book the test room', 'Name', '5 March'], ['Send the new plan', 'Name', '8 March']], 'Two actions, each with one owner and a date.'),
             notes='Write the decision while everyone can see it. Read it aloud and ask if it is right.\n\nGive each action one owner and one date. Send this slide to people who could not come.'),
        references(place='After the meeting'),
        promo('Make meetings easier to follow', 'Check your slides before you send them.'),
        credit('EverySlide Meetings')]
    return dict(key='meetings', name='EverySlide Meetings', combination=207, colours=dict(light='B4CDC2', dark='111314', accent='A36752'), layouts=layouts, slides=slides)


# --- 3. Occasions: the album -----------------------------------------------------------------

def sea(d, s, w, h, paper, ink):
    r = h * .22
    cx, cy = w * .72, h * .34
    d.ellipse(s(cx - r, cy - r, cx + r, cy + r), fill=paper)
    for i in range(4):
        y = h * (.7 + i * .085)
        d.rectangle(s(0, y, w, y + h * .018), fill=paper)


def house(d, s, w, h, paper, ink):
    a, b, m = w * .29, w * .71, w * .5
    d.polygon([tuple(s(*q)) for q in ((a, h), (a, h * .5), (m, h * .25), (b, h * .5), (b, h))], fill=paper)
    d.rectangle(s(m - w * .05, h * .69, m + w * .05, h), fill=ink)


def flat(d, s, w, h, paper, ink):
    a, b = w * .33, w * .67
    d.rectangle(s(a, h * .1, b, h), fill=paper)
    for r in range(3):
        for c in range(2):
            x, y = a + (b - a) * (.16 + c * .42), h * (.2 + r * .25)
            d.rectangle(s(x, y, x + (b - a) * .26, y + h * .15), fill=ink)


def trees(d, s, w, h, paper, ink):
    for cx, cy, r in ((w * .37, h * .42, min(h * .25, w * .17)), (w * .65, h * .52, min(h * .19, w * .12))):
        d.ellipse(s(cx - r, cy - r, cx + r, cy + r), fill=paper)
        d.rectangle(s(cx - 5, cy, cx + 5, h), fill=paper)


def lamp(d, s, w, h, paper, ink):
    for i, y in enumerate((.3, .42, .3, .42)):
        cx, r = w * (.14 + i * .24), h * .09
        d.line(s(w * (.02 + i * .24), h * .1, cx, h * y), fill=paper, width=8)
        d.line(s(cx, h * y, w * (.26 + i * .24), h * .1), fill=paper, width=8)
        d.ellipse(s(cx - r * .7, h * y - r * .7, cx + r * .7, h * y + r * .7), fill=paper)
    d.rectangle(s(w * .16, h * .72, w * .84, h * .76), fill=paper)
    for x in (.24, .72):
        d.rectangle(s(w * x, h * .76, w * (x + .04), h), fill=paper)


def occasions():
    n3 = ('first', 'second', 'third')
    layouts = [
        ('Cover', 'title', 'paper', [ph('title', 46, 354, 868, 96, 'Name of the day or person', 81, type='ctrTitle'),
            ph('picture', 0, 0, 960, 336, 'Add a wide picture, then describe it in its alt text', type='pic'), one('when', 48, 482, 864, 'Date and time')]),
        ('What to expect', None, 'paper', [heading('What happens today'), *[z for i, n in enumerate(n3) for z in (
            rule(108 + i * 108), one(f'{n} time', 48, 162 + i * 108, 280, '14:00', 54, spc=0),
            one(f'{n} event', col(4), 164 + i * 108, wide(5), 'What happens', bold=True), one(f'{n} room', col(9), 164 + i * 108, wide(3), 'Where'))],
            rule(432), where('Where people can take a break, and when it gets loud', w=770), number()]),
        ('Section', 'secHead', 'ink', [ph('title', 46, 138, 868, 192, 'Part name', 81, c='paper', type='title', anchor='b'),
            ph('text', 48, 342, 864, 126, 'Say what comes next', c='paper'), number('paper')]),
        *common(more=True),
        ('One picture', None, 'paper', [ph('title', col(8), 36, wide(4), 140, 'What the picture is about', type='title'),
            ph('picture', 0, 0, col(7) + 26, 540, 'Add a picture, then describe it in its alt text', type='pic'),
            one('year', col(8), 336, wide(4), 'Year', 54, spc=0), ph('caption', col(8), 370, wide(4), 98, 'One short sentence'), number()]),
        ('Three pictures', None, 'paper', [ph('title', 48, 432, wide(10), 54, 'What joins the pictures', type='title'),
            ph('large picture', 0, 0, col(7) - 24, 360, 'Main picture', type='pic'), one('large caption', 48, 388, wide(6), 'What it shows'),
            ph('top picture', col(7), 0, 960 - col(7), 148, 'Second picture', type='pic'), one('top caption', col(7), 176, wide(5), 'What it shows'),
            ph('lower picture', col(7), 206, 960 - col(7), 154, 'Third picture', type='pic'), one('lower caption', col(7), 388, wide(5), 'What it shows'), number()]),
        ('Timeline', None, 'paper', [rule(276, 0, 960, 4), *[block(col(i * 4), 264, 28, 28, shape='ellipse') for i in range(3)], heading(),
            *[z for i, n in enumerate(n3) for z in (one(f'{n} year', col(i * 4) - 2, 214, wide(4), 'Year', 81, spc=0), ph(f'{n} moment', col(i * 4), 304, wide(4) - 8, 130, 'What happened'))],
            number()]),
        ('Words', None, 'ink', [ph('title', 12, 112, 900, 276, '“Write the words here, broken where you would pause.”', 81, c='paper', type='title', hang=36),
            one('label', 48, 66, 864, 'Who the words are from', bold=True, c='paper'), one('name', 48, 436, 780, 'Name and how they know the person', c='paper'), number('paper')]),
        ('Thank you', None, 'paper', [ph('title', 48, 48, wide(5), 250, 'Thank people in one short line', 54, type='title'),
            ph('text', 48, 330, wide(5), 138, 'Say what happens next'), ph('picture', col(6) - 24, 0, 960 - col(6) + 24, 540, 'Add a picture, then describe it in its alt text', type='pic')]),
        promo_layout(False), credit_layout()]
    people = '\n\nAsk people before you show a photograph of them. Say who is in the picture, for guests who cannot see it.'
    slides = [
        dict(layout='Cover', title='Celebrating Amina', picture=('pic', sea, 'Drawing of a pale sun above a calm sea.'), when='Saturday 14 June, 14:00',
             notes=COVER_NOTE + 'Amina is an invented person. Replace the name, the date and every picture.' + people),
        dict(layout='What to expect', title='What happens today', **{'first time': '14:00', 'first event': 'Welcome', 'first room': 'Garden room',
             'second time': '14:30', 'second event': 'Stories and pictures', 'second room': 'Garden room', 'third time': '15:30', 'third event': 'Food and music', 'third room': 'Terrace'},
             place='Quiet room all day: [where]. Loud music starts at 15:30.',
             notes='Leave this slide up while people arrive.\n\nSay where the quiet room is, and that anyone may use it or leave at any time.\n\nIf a picture or story may upset people, say so just before you show it.'),
        dict(layout='One picture', title='Growing up by the sea', picture=('pic', sea, 'Drawing of a pale sun above a calm sea, seen from a harbour.'), year='1962', caption='Amina at the harbour, aged six.',
             notes='The caption is for everyone. For example: “Amina at the harbour, aged six.”\n\nThe alt text is for people who cannot see the picture. For example: “A girl in a striped jumper holds a fishing net.”' + people),
        dict(layout='Timeline', title='Moments along the way', **{'first year': '1974', 'first moment': 'Trained as a nurse in Leeds.', 'second year': '1981', 'second moment': 'Married Tom in the village hall.',
             'third year': '2003', 'third moment': 'Opened the community garden.'}, notes='Three moments are enough for one slide. Tell the story of each one in your own words.'),
        dict(layout='Three pictures', title='Three homes, one family', **{'large picture': ('pic', house, 'Drawing of a small house with one door.'),
             'top picture': ('pic', flat, 'Drawing of a block of flats with six windows.'), 'lower picture': ('pic', trees, 'Drawing of two round trees.'),
             'large caption': 'The harbour house', 'top caption': 'The flat in the city', 'lower caption': 'The farm'},
             notes='Choose the picture that matters most for the large space. Leave time for people to look.\n\nEach caption sits under its own picture. Keep it there.' + people),
        dict(layout='Words', title='“She makes\nevery visitor\nfeel at home.”', label='Words from the family', name='Name, granddaughter',
             notes='Ask the person before you share their words. Read them aloud slowly.\n\nBreak the lines where the speaker would pause.\n\nThe sample suits a birthday or a wedding. For a memorial, write in the past: “She made every visitor feel at home.”'),
        dict(layout='One picture', title='The garden she started', picture=('pic', trees, 'Drawing of two round trees in a garden.'), year='2012', caption='The garden in its ninth summer.',
             notes='Say one thing that the picture does not show, such as a sound or a smell.' + people),
        dict(layout='Words', title='“You always\nfind the\nkettle first.”', label='Words from friends', name='Name, neighbour',
             notes='A short, true line often says more than a long one. Keep the words as the person said them.'),
        dict(layout='Thank you', title='Thank you for being here', text='Food and music are on the terrace now.', picture=('pic', lamp, 'Drawing of a string of lights above a long table.'),
             notes='Say where to go next, and that people may leave when they wish.' + people),
        promo('Help every guest follow along', 'Check your slides before the day.'),
        credit('EverySlide Occasions')]
    return dict(key='occasions', name='EverySlide Occasions', combination=84, colours=dict(light='FDD4BD', dark='112F2C'), layouts=layouts, slides=slides)


# --- 4. Company: the poster ------------------------------------------------------------------

def company():
    n3 = ('first', 'second', 'third')
    # The accent colour has one meaning in this template: look here.
    red, plain = (block(0, 0, col(2) + 26, 540, c) for c in ('accent', 'ink'))
    means = [rule(408, h=6), one('meaning', 48, 440, 864, 'What this means: one short sentence')]
    x3, w9 = col(3), wide(9)
    team = [('first', 0), ('second', 3), ('third', 6), ('fourth', 9)]
    layouts = [
        ('Cover', 'title', 'paper', [plain, rule(396, x3, w9, 6), ph('title', x3 - 4, 150, w9 + 8, 230, 'Say what the deck is about', 81, type='ctrTitle'),
            ph('logo', x3, 48, wide(3), 60, 'Your logo', bold=True, type='pic', dash=True, align='ctr', gap=0), ph('details', x3, 408, w9, 90, 'Company name, presenter, role and date')]),
        ('What to expect', None, 'paper', [heading('What to expect'), *expect_rows(48, 864, 320), number()]),
        ('Section', 'secHead', 'paper', [plain, ph('title', x3 - 4, 118, w9 + 8, 192, 'Part name', 81, type='title', anchor='b'), rule(324, x3, w9, 6),
            ph('text', x3, 336, w9, 126, 'Say what this part is for'), back(x3), number()]),
        *common(more=True),
        ('Year at a glance', None, 'paper', [block(48, 336, wide(7), 8, 'accent'), heading(), one('figure', 34, 210, 640, '00%', 273),
            one('label', 48, 370, wide(7), 'What the figure counts', bold=True), *[z for i, n in enumerate(('second', 'third')) for z in (
                one(f'{n} label', col(8), 138 + i * 122, wide(4), 'What it counts', bold=True), one(f'{n} figure', col(8), 182 + i * 122, wide(4), '000', 54, spc=0))], *means, number()]),
        ('Chart', None, 'paper', [heading(), ph('chart', 48, 102, 864, 294, 'Add a chart, then describe it in its alt text', type='chart'), *means, number()]),
        ('Figures table', None, 'paper', [rule(96, h=6), heading(), ph('table', 48, 102, 864, 290, 'Numbers align right, and the last row is the total', type='tbl'), *means, number()]),
        ('Steps', None, 'paper', [heading(), ph('bars', 48, 114, 864, 178, 'Draw one bar for each step', type='obj'), *[ph(f'{n} step', col(i * 4), 276 - i * 56, wide(4), 126, 'Name, dates and state') for i, n in enumerate(n3)],
            rule(430, h=6), one('meaning', 48, 462, 780, 'What this means: one short sentence'), number()]),
        ('Team', None, 'paper', [heading('Say what the team does'), *[z for n, c in team for z in (
            ph(f'{n} picture', col(c), 114, wide(3), 216, 'Picture', type='pic'), ph(f'{n} person', col(c), 338, wide(3), 126, 'Name and role'))], number()]),
        ('Our request', None, 'paper', [red, rule(384, x3, w9, 6), ph('title', x3 - 3, 94, w9 + 6, 276, 'Say what you ask for', 81, type='title'),
            one('label', x3, 66, w9, 'Our request', bold=True), *[ph(k, col(3 + i * 3), 392, wide(3), 84, p) for i, (k, p) in enumerate([('cost', 'Cost'), ('date', 'Date'), ('owner', 'Owner')])], number()]),
        promo_layout(False), credit_layout()]
    say = lambda t: f'Sample figures. **What this means:** {t}'
    chart_note = ('To change the figures, right-click the chart and choose Edit Data.\n\nThen rewrite the title, the last line and the alt text, so that they still match.')

    def head(k):
        def f(d, s, w, h, paper, ink):
            cx = w / 2
            d.ellipse(s(cx - 40, h * .22, cx + 40, h * .22 + 80), fill=paper)
            if k % 2:
                d.pieslice(s(cx - 74, h * .66, cx + 74, h * .66 + 148), 180, 360, fill=paper)
            else:
                d.rectangle(s(cx - 66, h * .7, cx + 66, h), fill=paper)
        return f
    steps = [(col(i * 4), 226 - i * 56, wide(4), 42, i == 1) for i in range(3)]
    half = ['Winter', 'Spring', 'Summer', 'Autumn']
    slides = [
        dict(layout='Cover', title='Our year and what comes next', details='**Company name**\nPresenter, role and date',
             notes=COVER_NOTE + 'Select the dashed box to add your logo. Then describe it in the alt text, for example “Company name logo”.\n\n'
                   'You can use your own brand colours: choose Design, Variants, then Colours. Check that text still reaches a contrast of at least 7 to 1.\n\nThe accent colour has one meaning: look here. Use it for the one thing you talk about.'),
        expect([('Results', 'results', 'Orders, costs and staff', '10 minutes'), ('Plans', 'plans', 'Steps and people', '10 minutes'), ('Request', 'request', 'Approve one more test', '5 minutes')]),
        dict(layout='Year at a glance', key='results', title='Orders grew while costs stayed level', figure='24%', label='more orders than last year', meaning=say('we sold more without spending more.'),
             **{'second label': 'Costs (no change)', 'second figure': '£1.7m', 'third label': 'Staff (4 more)', 'third figure': '148'},
             notes='These figures are invented. Choose one figure to lead. The other two support it.\n\nThe last line says what the figures mean, not what they are. Give a comparison, such as last year, so that people can judge the size.\n\nSay the figure and what it counts, because some people will not see it.'),
        dict(layout='Chart', title='North brings in the most orders', meaning=say('we should test in the North first.'), chart=('chart', 'bars', ['North', 'South', 'East', 'West'], [('Share of orders', [.38, .28, .20, .14])],
             'Bar chart of the share of orders by area. North 38%, South 28%, East 20%, West 14%.', 0, '0%', .44), notes='Sort the bars by size. Colour only the bar you talk about.\n\n' + chart_note),
        dict(layout='Chart', title='Online orders passed shop orders in spring', meaning=say('new work should go into the website.'), chart=('chart', 'lines', half, [('Online', [30, 45, 58, 72]), ('Shop', [42, 40, 37, 35]), ('Phone', [18, 16, 13, 10])],
             'Line chart of orders in thousands over four seasons. Online rises from 30 to 72. Shop falls from 42 to 35. Phone falls from 18 to 10.', 0, '0', 80),
             notes='Use three lines at most. Each line has its name at the end and its own dash pattern, so it still works without colour.\n\nTo move or rename a label, select the last point on its line.\n\n' + chart_note),
        dict(layout='Figures table', title='What we spent, in thousands of pounds', meaning=say('about three quarters goes on people.'), table=('table', [222, 230, 256, 156], 70, [
             ['Area', 'January to June', 'July to December', 'Year'], ['People', '620', '640', '1,260'], ['Equipment', '210', '190', '400'], ['Total', '830', '830', '1,660']],
             'Spending on people and equipment for each half of the year, with totals.', (1, 2, 3), None, (3,)),
             notes='Say the unit once, in the title. Give every number the same number of decimal places.\n\nShow only the rows you will talk about. Put the full table in a document.'),
        dict(layout='Section', key='plans', title='Plans', text='What we will do next, and who will do it.', back=f'[{BACK}](#expect)', notes='Pause here. Say that a new part is starting and how long it lasts.'),
        dict(layout='Steps', title='Three steps to launch', bars=('drawing', bars(steps), 'Three bars that step up from left to right, one for each step. The second, where we are now, is a different colour.'),
             **{'first step': '**1. Prepare**\nJanuary to March\n**Done**', 'second step': '**2. Test**\nApril to June\n**We are here**', 'third step': '**3. Launch**\nJuly to September\n**Not started**'},
             meaning='**What this means:** we can launch in July if the test works.', notes='Say where you are now, and what must happen before the next step.\n\nWhen a step changes, change its words and the colour of its bar.'),
        dict(layout='Team', title='Four people lead this work', **{f'{n} picture': ('pic', head(i), 'Drawing of a person, as a stand-in for a photograph.') for i, (n, _) in enumerate(team)},
             **{f'{n} person': f'**Name**\n{r}' for (n, _), r in zip(team, ('Lead', 'Design', 'Testing', 'Support'))},
             notes='Delete this slide if people already know the team.\n\nKeep the pictures the same size, which gives people equal standing.\n\nReplace each drawing and write new alt text, such as “Portrait of” and the name. Ask people first.'),
        dict(layout='Our request', key='request', title='Approve one\nmore test in\nthe North', label='Our request', cost='**Cost**\n[amount]', date='**Date**\n[date]', owner='**Owner**\n[name]',
             notes='Ask for one thing. Name it on the second slide too, so that people can weigh the results as they see them.\n\nSay what happens if the answer is yes, and what happens if it is no.\n\nLet people reply after the meeting if they need time.'),
        references(),
        promo('Make company slides everyone can read', 'Check your slides before you send them.'),
        credit('EverySlide Company')]
    return dict(key='company', name='EverySlide Company', combination=221, colours=dict(light='B6BFC1', dark='111314', accent='A62C37'), layouts=layouts, slides=slides)


# --- 5. Conference: the finding, drawn --------------------------------------------------------

def squares(x, y, gap, size=42, c='ink', n=4):
    return [(x + i * (size + gap), y, size, size, c, 'rect', None) for i in range(n)]


def conference():
    n3 = ('first', 'second', 'third')
    layouts = [
        ('Cover', 'title', 'ink', [ph('title', 46, 90, 872, 262, 'Say your main finding', 81, c='paper', type='ctrTitle'), one('event', 48, 60, 864, 'Conference name and year', bold=True, c='paper'),
            ph('drawing', 48, 374, 864, 24, 'Draw what you tested', type='obj', c='paper'), ph('authors', 48, 410, 864, 90, 'Authors, and a link to the slides', c='paper')]),
        ('What to expect', None, 'paper', [heading('What to expect'), *expect_rows(48, 864, 320), number()]),
        ('Section', 'secHead', 'ink', [ph('title', 46, 138, 868, 192, 'Part name', 81, c='paper', type='title', anchor='b'), ph('text', 48, 342, 864, 126, 'Say what this part is for', c='paper'), number('paper')]),
        *common(more=True),
        ('Question', None, 'paper', [ph('title', 46, 104, 872, 276, 'Ask the question your study answers', 81, type='title'), one('label', 48, 66, 864, 'Our question', bold=True),
            ph('drawing', 48, 408, 760, 42, 'Draw what the question is about', type='obj'), number()]),
        ('Method', None, 'paper', [*[rule(108, col(i * 4), wide(4), 4) for i in range(3)], rule(276), heading('Say what you did in one line'),
            ph('drawing', 48, 138, 864, 42, 'Draw each condition', type='obj'), *[one(f'{n} condition', col(i * 4), 218, wide(4), 'Condition', bold=True) for i, n in enumerate(n3)],
            *[z for i, (k, p) in enumerate((('people', 'How many people'), ('task', 'The task'), ('measures', 'What you measured'))) for z in (
                one(k, col(i * 4), 318, wide(4), p, 36), ph(f'{k} detail', col(i * 4), 346, wide(4), 122, 'One short line'))], number()]),
        ('Result', None, 'paper', [heading(), ph('chart', 48, 102, 864, 330, 'Add a chart, then describe it in its alt text', type='chart'), where('Unit, and who was measured', w=740), number()]),
        ('Quotation', None, 'paper', [rule(120, h=6), ph('title', 21, 144, 891, 250, '“Write the words here, as the person said them.”', 54, type='title', hang=27), one('label', 48, 82, 864, 'What people told us', bold=True),
            one('person', 48, 436, 780, 'An anonymous label'), number()]),
        ('Takeaways', None, 'paper', [heading('Three things to remember'), *[z for i, n in enumerate(n3) for z in (
            rule(108 + i * 114), one(f'{n} line', 48, 165 + i * 114, 864, 'One short line', 54, num=('arabicPlain', i + 1), spc=-50))], rule(450), number()]),
        ('Read, reuse or ask', None, 'paper', [heading('Read, reuse or ask'), *[z for i, n in enumerate(n3) for z in (
            rule(156, col(i * 4), wide(4), 6), one(f'{n} way', col(i * 4), 212, wide(4), 'Verb', 54), ph(f'{n} text', col(i * 4), 252, wide(4), 140, 'Where to go'))], number()]),
        promo_layout(), credit_layout()]
    ranges = lambda *r: [f'{n}: {v}' for n, v in zip(('Narrow', 'Medium', 'Wide'), r)]
    result = ('Say the result first, then how you measured it. An average alone hides how much people varied, so the range is under each column.\n\nThese are sample figures. To change them, right-click the chart and choose Edit Data. Then rewrite the title and the alt text to match.\n\n'
              'Leave the lowest part of the slide clear, so that live captions have room.')
    slides = [
        dict(layout='Cover', title='Wider gaps\nhelped people find\ncontrols faster', event='Conference name, 2026', authors='**Author One**, Author Two and Author Three\nSlides to follow along: [web address]',
             drawing=('drawing', squares(48, 374, 8, 24, 'accent') + squares(col(4), 374, 24, 24, 'accent') + squares(col(8), 374, 48, 24, 'accent'),
                      'Three rows of four squares, with narrow, medium and wide gaps.'),
             notes=COVER_NOTE + 'This study is invented. Replace the finding, and replace the squares with a simple drawing of what you tested.\n\nSay your main finding in the first minute.'),
        dict(layout='Question', title='Does the gap between controls change how fast people find one?', label='Our question',
             drawing=('drawing', squares(48, 408, 8, 42, 'accent') + squares(col(4), 408, 48, 42, 'accent'), 'Two rows of four squares. The first has narrow gaps and the second has wide gaps.'),
             notes='Ask one question. Let people guess the answer before you go on.\n\nExplain any word that people outside your field may not know. Here, a control is a button, a menu or a switch.'),
        dict(layout='Two columns', title='Slow searches cost people effort', **{'left heading': 'Who is affected', 'left text': 'People who use crowded screens every day, such as nurses.',
             'right heading': 'What we did not know', 'right text': 'Whether space alone helps, without lines or boxes.'},
             notes='Say why the question matters to people, not only to researchers.\n\nThis is sample text. Support your own claims with sources, and list them on the references slide.'),
        dict(layout='Method', title='We tested three gaps with one task', people='48 adults', task='One task', measures='Two measures',
             drawing=('drawing', squares(48, 138, 6) + squares(col(4), 138, 18) + squares(col(8), 138, 34), 'Three rows of four squares. The gaps are narrow, medium and wide.'),
             **{'people detail': 'Of mixed ages.', 'task detail': 'Find a named control.', 'measures detail': 'Time in seconds, and number of mistakes.', 'first condition': 'Narrow', 'second condition': 'Medium', 'third condition': 'Wide'},
             notes='Say how you found people and who is missing from the sample.\n\nChange only what differed between the conditions, so that the drawing explains the study.'),
        dict(layout='Result', title='Wide gaps gave the shortest times', place='Average and range in seconds, 48 people (sample figures)', chart=('chart', 'columns', ranges('6 to 13', '5 to 10', '3 to 6'), [('Average time in seconds', [9, 7, 4])],
             'Column chart of average time to find a control. Narrow gaps 9 seconds, with a range of 6 to 13. Medium 7 seconds, range 5 to 10. Wide 4 seconds, range 3 to 6.', 2, '0', 10), notes=result),
        dict(layout='Result', title='Wide gaps also led to fewer mistakes', place='Average and range of mistakes, 48 people (sample figures)', chart=('chart', 'columns', ranges('3 to 9', '2 to 8', '0 to 4'), [('Average mistakes per person', [6, 5, 2])],
             'Column chart of average mistakes per person. Narrow gaps 6, with a range of 3 to 9. Medium 5, range 2 to 8. Wide 2, range 0 to 4.', 2, '0', 6.8), notes=result),
        dict(layout='Quotation', title='“I stopped searching for the button. I saw it at once.”', label='What people told us', person='Participant 7 (sample quotation)',
             notes='Use the person’s own words, with their permission. Do not say who they are.\n\nRead the words aloud.'),
        dict(layout='Two columns', title='What the study can and cannot say', **{'left heading': 'What we can say', 'left text': 'Wider gaps helped people in this test find a control sooner.',
             'right heading': 'What we cannot say', 'right text': 'Whether the same is true on phones, or after weeks of use.'},
             notes='Give the limits as much space as the claims. People trust a study more when its limits are clear.'),
        dict(layout='Question', title='What three things\nwill you remember?', label='Think first: one quiet minute',
             drawing=('drawing', squares(48, 408, 8, 42, 'accent') + squares(col(4), 408, 48, 42, 'accent'), 'Two rows of four squares, with narrow gaps and with wide gaps.'),
             notes='Stay quiet for one minute. Recalling the points first helps people keep them. The next slide lets them check.\n\nIn a very short talk, delete this slide.'),
        dict(layout='Takeaways', title='Three things to remember', **{'first line': 'Space groups controls', 'second line': 'Wider gaps cut search time', 'third line': 'Phones still need testing'},
             notes='Say each point in your own words, then stop. Give people time to write it down or take a photograph.'),
        dict(layout='Read, reuse or ask', title='Read, reuse or ask', **{'first way': 'Read', 'first text': 'The full paper:\n[web address]', 'second way': 'Reuse', 'second text': 'Data and materials:\n[web address]',
             'third way': 'Ask', 'third text': 'Speak to us now, or write to [email].'},
             notes='Some people prefer to write. Say that written questions are just as welcome, and when you will answer.'),
        references(),
        promo('Make your next talk easier to follow', 'Check your slides before you speak.'),
        credit('EverySlide Conference')]
    return dict(key='conference', name='EverySlide Conference', combination=268, colours=dict(light='BCE4E5', dark='253122', accent='BB7125', drab='B59392'), layouts=layouts, slides=slides)


ALL = (teaching, meetings, occasions, company, conference)
