# SPDX-License-Identifier: GPL-3.0-or-later
# Part of EverySlide (Open UX Tools). Copyright (C) 2026 Christopher J. Parker.
# Four templates that put the needs of one group first: colour blindness, dyslexia,
# autism and ADHD. The evidence is listed in ../README.md. Same rules as decks.py.
from decks import (BACK, COVER_NOTE, back, common, credit, credit_layout, expect, expect_rows, heading, number,
                   promo, promo_layout, references, where)
from kit import block, col, one, ph, rule, wide

N3 = ('first', 'second', 'third')
HOME = f'[{BACK}](#expect)'


def three_lines(x, w, title='Three things to remember', prompt='One short line'):
    return [heading(title, x, w), *[z for i, n in enumerate(N3) for z in (
        rule(108 + i * 114, x, w), one(f'{n} line', x, 165 + i * 114, w, prompt, 36, num=('arabicPlain', i + 1)))], rule(450, x, w)]


# --- Colour blindness: a shape and a name for every colour --------------------------------

def colour():
    s = 198
    layouts = [
        ('Cover', 'title', 'paper', [
            block(48, 48, s, s, shape='ellipse'), block(270 + 4, 52, s - 8, s - 8, 'paper', line=('ink', 8)),
            block(492, 48, s, s, 'accent', 'triangle'), block(714, 48, s, s, shape='diamond'),
            ph('title', 46, 276, 868, 160, 'Say what the talk is about', 81, type='ctrTitle'), one('details', 48, 480, 864, 'Your name and the date')]),
        ('What to expect', None, 'paper', [heading('What to expect'), *expect_rows(48, 864, 290), number()]),
        ('Section', 'secHead', 'ink', [block(col(8), 114, 272, 272, 'accent', 'ellipse', ('paper', 8)),
            ph('title', 46, 114, wide(8), 192, 'Part name', 81, c='paper', type='title', anchor='b'),
            ph('text', 48, 318, wide(7), 126, 'Say what this part is for', c='paper'), one('back', 48, 498, 500, 'Link back to the list of parts', c='paper'), number('paper')]),
        *common(more=True),
        ('Three marks', None, 'paper', [heading('Say what each mark means'), rule(276),
            *[z for i, n in enumerate(N3) for z in (ph(f'{n} mark', col(i * 4), 120, 126, 126, 'Draw one simple shape', type='obj'),
                one(f'{n} name', col(i * 4), 320, wide(4), 'Name', 54), ph(f'{n} text', col(i * 4), 358, wide(4), 110, 'What it means'))], number()]),
        ('Chart', None, 'paper', [heading(), ph('chart', 48, 102, 864, 330, 'Add a chart, then describe it in its alt text', type='chart'), where('Unit, and who was counted', w=740), number()]),
        ('Status', None, 'paper', [heading(), *[z for i, n in enumerate(N3) for z in (
            rule(108 + i * 114), ph(f'{n} mark', 48, 135 + i * 114, 60, 60, 'Mark', type='obj'),
            one(f'{n} state', col(2) - 24, 165 + i * 114, 280, 'State in words', 36), one(f'{n} job', col(6) - 24, 165 + i * 114, 444, 'What it is about'))],
            rule(450), number()]),
        ('Picture with labels', None, 'paper', [heading(),
            *[rule(166 + i * 108, col(7) - 24, 74, 4) for i in range(3)],
            ph('picture', 48, 114, wide(7), 324, 'Add a picture with a different pattern in each area', type='pic'),
            *[ph(f'{n} label', col(8), 139 + i * 108, wide(4), 88, 'Name this area') for i, n in enumerate(N3)], where('Say what the patterns stand for', w=740), number()]),
        ('Things to remember', None, 'paper', [*three_lines(48, 864), number()]),
        promo_layout(), credit_layout()]

    def mark(kind, x, y, w):
        """Full, half or empty square; or a circle, square or diamond to match the marks on a chart."""
        line = ('ink', 6)
        return {'full': [(x, y, w, w, 'ink', 'rect', None)], 'half': [(x, y, w, w, None, 'rect', line), (x, y, w / 2, w, 'ink', 'rect', None)],
                'empty': [(x, y, w, w, None, 'rect', line)], 'disc': [(x, y, w, w, 'ink', 'oval', None)],
                'box': [(x, y, w, w, 'accent', 'rect', line)], 'diamond': [(x, y, w, w, 'ink', 'diamond', None)]}[kind]
    m3 = lambda kinds, words: {f'{n} mark': ('drawing', mark(k, col(i * 4), 120, 126), a) for i, (n, k, a) in enumerate(zip(N3, kinds, words))}

    def town(d, s, w, h, paper, ink):
        d.rectangle(s(0, 0, w, h), fill=paper)
        top, mid = h / 3, h * 2 / 3
        for x in range(12, int(w), 48):   # shops: upright stripes, wide apart so that they do not shimmer
            d.rectangle(s(x, 0, x + 14, top - 6), fill=ink)
        for y in range(0, 5):            # homes: dots
            for x in range(0, int(w / 24)):
                cx, cy = x * 24 + 12 + (y % 2) * 12, top + 14 + y * 20
                d.ellipse(s(cx - 5, cy - 5, cx + 5, cy + 5), fill=ink)
        d.rectangle(s(0, mid + 6, w, h), fill=ink)   # park: solid
        d.rectangle(s(0, top - 6, w, top), fill=ink)
        d.rectangle(s(0, mid, w, mid + 6), fill=ink)
        d.rectangle(s(0, 0, w, 4), fill=ink)
        d.rectangle(s(0, 0, 4, h), fill=ink)
        d.rectangle(s(w - 4, 0, w, h), fill=ink)

    edit = '\n\nThese are sample figures. To change them, right-click the chart and choose Edit Data. Then rewrite the title and the alt text to match.'
    slides = [
        dict(layout='Cover', title='How people travel\nin our town', details='Presenter name, 14 May',
             notes=COVER_NOTE + 'This template never uses colour alone. Every meaning also has a shape, a pattern or a name.\n\nThe town and all its figures are invented.\n\nThe page is bright. For a long session, or a large screen in a dark room, use the dark file.'),
        expect([('Travel', 'travel', 'What people do now', '5 minutes'), ('Change', 'marks', 'What is different', '10 minutes'), ('Plans', 'plans', 'What happens next', '5 minutes')]),
        dict(layout='Section', key='travel', title='Travel', text='What people do now, on short trips.', back=HOME, notes='Pause here. Say that a new part is starting and how long it lasts.'),
        dict(layout='Chart', title='Cycling is second only to walking', place='Share of short trips (sample figures)', chart=('chart', 'bars', ['Walk', 'Cycle', 'Car', 'Bus'], [('Share of short trips', [.42, .28, .18, .12])],
             'Bar chart of the share of short trips. Walk 42%, cycle 28%, car 18%, bus 12%.', 1, '0%', .5),
             notes='The name and the figure sit on each bar, so nobody has to match a colour to a key.\n\nSort the bars by size. Give a different colour only to the bar you talk about, and name it in the title. Keep that colour for the same thing on every slide.' + edit),
        dict(layout='Three marks', key='marks', title='Each line on the chart has its own mark', **m3(('box', 'disc', 'diamond'), ('Square with a thick outline.', 'Solid circle.', 'Solid diamond.')),
             **{'first name': 'Cycle', 'first text': 'On any kind of bike.', 'second name': 'Car', 'second text': 'As driver or passenger.', 'third name': 'Bus', 'third text': 'On a town bus.'},
             notes='Show the marks just before the chart that uses them. Use the same mark for the same thing on every slide.\n\nSay the name of the mark, not its colour. Say “the square”, not “the blue one”.\n\nIf no chart uses these marks, delete this slide.'),
        dict(layout='Chart', title='Cycling has passed the car since 2023', place='Trips a day, in thousands (sample figures)', chart=('chart', 'lines', ['2023', '2024', '2025', '2026'],
             [('Cycle', [18, 26, 37, 48]), ('Car', [42, 40, 35, 31]), ('Bus', [12, 14, 17, 20])],
             'Line chart of trips a day in thousands, 2023 to 2026. Cycling rises from 18 to 48. Car falls from 42 to 31. Bus rises from 12 to 20.', 0, '0', 56, ('SQUARE', 'CIRCLE', 'DIAMOND')),
             notes='Each line has its name at the end, its own mark and its own dash pattern. It still works when printed in black and white.\n\nUse three lines at most.' + edit),
        dict(layout='Picture with labels', title='Three areas, three patterns', picture=('pic', town, 'Simple map in three bands: stripes at the top, dots in the middle and a solid area below.'),
             **{'first label': '**Stripes: shops**\nBusy at midday', 'second label': '**Dots: homes**\nBusy before nine', 'third label': '**Solid: park**\nBusy at weekends'},
             place='Each pattern has a label beside it.',
             notes='Put the label next to the area. A separate key asks people to match colours from memory.\n\nReplace the picture with your own map or diagram. If it uses colour, add a pattern or a label to each area.'),
        dict(layout='Status', key='plans', title='One job is done and one is under way',
             **{f'{n} mark': ('drawing', mark(k, 48, 135 + i * 114, 60), a) for i, (n, k, a) in enumerate(zip(N3, ('full', 'half', 'empty'), ('Full square.', 'Half-full square.', 'Empty square.')))},
             **{'first state': 'Done', 'first job': 'Count the trips on ten streets', 'second state': 'Under way', 'second job': 'Ask people what stops them', 'third state': 'Not started', 'third job': 'Test a safer crossing'},
             notes='The word gives the state and the square fills up to match. This replaces red, amber and green, which many colour-blind people confuse.\n\nCopy the squares you need when a state changes, then change the word and the alt text.'),
        dict(layout='Section', title='What do\nyou recall?', text='Think of three points. The next slide has ours.', back=HOME,
             notes='Give people one quiet minute. Recalling the points first helps people keep them.'),
        dict(layout='Things to remember', title='Three things to remember', **{'first line': 'Walking leads for short trips', 'second line': 'Cycling is growing fastest', 'third line': 'The crossing test comes next'},
             notes='Say each point in your own words, then stop. Give people time to write it down or take a photograph.'),
        references(),
        promo('Check contrast before you present', 'Find text that is too faint to read.'),
        credit('EverySlide Colour Blind Friendly')]
    return dict(key='colour', name='EverySlide Colour Blind Friendly', combination=295, colours=dict(light='FDBF68', dark='1E0E3F', accent='006EB8'), layouts=layouts, slides=slides)


# --- Dyslexia: short lines that start from one strong edge ----------------------------------

def dyslexia():
    x, w, big = col(1), wide(11), 28
    edge = [block(48, 42, 12, 426)]

    def larger(layout):   # reading text goes up from 24 to 28 points
        name, kind, bg, parts = layout
        change = {'text': {}, 'left text': {}, 'right text': {}, 'picture': {'box': (x, 114, w, 250)}, 'caption': {'box': (x, 372, w - 90, 100)}}
        return (name, kind, bg, [(t, {**d, 'size': big, **change[d['key']]}) if t == 'ph' and d['key'] in change and name != 'References' else (t, d) for t, d in parts])
    ragged = lambda x, y, c, k=1: [block(x, y + i * 42 * k, l * k, 18 * k, c) for i, l in enumerate((330, 250, 300, 190))]
    layouts = [
        ('Cover', 'title', 'ink', [*ragged(col(7) + 24, 60, 'paper'), block(48, 60, 12, 420, 'paper'),
            ph('title', x - 2, 232, w, 172, 'Say what the talk is about', 81, c='paper', type='ctrTitle', anchor='b'), one('details', x, 456, w, 'Your name and the date', c='paper')]),
        ('What to expect', None, 'paper', [*edge, heading('What to expect', x, w), *expect_rows(x, w, 250, big), number()]),
        ('Section', 'secHead', 'ink', [block(48, 60, 12, 408, 'paper'), ph('title', x - 2, 114, w, 192, 'Part name', 81, c='paper', type='title', anchor='b'),
            ph('text', x, 318, wide(8), 144, 'Say what this part is for', big, bold=False, c='paper'), one('back', x, 498, 500, 'Link back to the list of parts', c='paper'), number('paper')]),
        *map(larger, common(x, w, edge)),
        ('Picture and words', None, 'paper', [*edge, heading(x=x, w=w),
            ph('text', x, 102, wide(5) + 24, 366, 'Two or three short sentences, each on a new line', big, bold=False),
            ph('picture', col(7), 114, wide(5), 354, 'Add a picture that shows the same idea', type='pic'), number()]),
        ('New word', None, 'paper', [*edge, ph('title', x - 6, 114, w, 140, 'Word', 122, type='title'), one('label', x, 63, w, 'New word', bold=True),
            one('sound', x, 280, w, 'Split the word into its beats', 36, bold=False), rule(318, x, w), ph('meaning', x, 318, w - 60, 150, 'What it means, in one short sentence', big, bold=False), number()]),
        ('Steps', None, 'paper', [*edge, heading('Say what the steps lead to', x, w), *[z for i, n in enumerate(N3) for z in (
            rule(108 + i * 120, x, w), one(f'{n} step', x, 168 + i * 120, 290, 'Verb', 54, num=('arabicPlain', i + 1), spc=0),
            one(f'{n} text', col(5) + 12, 169 + i * 120, 480, 'One short instruction', big, bold=False))], rule(468, x, w), number()]),
        ('One idea', None, 'paper', [*edge, ph('title', x - 2, 102, w, 360, 'Say one idea in a few words', 81, type='title'), one('label', x, 63, w, 'The main idea', bold=True), number()]),
        ('Summary', None, 'paper', [*edge, *three_lines(x, w, 'Say it again in three lines'), number()]),
        promo_layout(False), credit_layout()]

    def loaf(d, s, w, h, paper, ink):
        d.ellipse(s(w * .12, h * .25, w * .88, h * .75), fill=paper)
        d.rectangle(s(w * .12, h * .5, w * .88, h * .75), fill=paper)
        for i in range(3):
            cx = w * (.32 + i * .18)
            d.line(s(cx - 14, h * .47, cx + 14, h * .33), fill=ink, width=40)

    def bubbles(d, s, w, h, paper, ink):
        for cx, cy, r in ((.3, .3, .16), (.66, .24, .1), (.6, .52, .2), (.26, .66, .12), (.52, .82, .09), (.82, .74, .08)):
            r *= w
            d.ellipse(s(w * cx - r, h * cy - r, w * cx + r, h * cy + r), fill=paper)

    slides = [
        dict(layout='Cover', title='How bread rises', details='Presenter name, 14 May',
             notes=COVER_NOTE + 'This template keeps lines short, text large and every line starting from one strong edge.\n\nSend the slides before the session, as a file people can open and change. Then they can read at their own speed, or have the text read aloud.'),
        expect([('Words', 'words', 'Two new words', '5 minutes'), ('Method', 'method', 'Three steps', '10 minutes'), ('Summary', 'summary', 'Three short lines', '5 minutes')]),
        dict(layout='New word', key='words', label='New word', title='Yeast', sound='One beat: yeast', meaning='A tiny living thing. It feeds on sugar and gives off gas.',
             notes='Say the word twice, slowly. Clap or tap the beats before you use it in a sentence.\n\nSplit the real spelling, as here. A made-up spelling such as “yeest” can teach the wrong one.\n\nFor people who read the slides later, add a recording: choose Insert, then Audio.\n\nIntroduce one new word on a slide. Do not ask people to read aloud without warning.'),
        dict(layout='Picture and words', title='Gas makes the dough grow', text=['**Yeast** makes bubbles of gas.', '**Dough** traps the bubbles.', '**The loaf** gets bigger.'],
             picture=('pic', bubbles, 'Drawing of six round bubbles of different sizes.'),
             notes='Start each sentence with the word that matters. The bold words then make sense when read alone.\n\nPut the picture beside the words that it explains. Leave a quiet moment for reading before you speak.'),
        dict(layout='New word', label='New word', title='Gluten', sound='Two beats: glu-ten', meaning='The stretchy part of dough. It forms when flour meets water.',
             notes='Say the word twice, slowly. Then ask if any other word needs an explanation.'),
        dict(layout='One idea', label='The main idea', title='Bread rises\nbecause gas\nis trapped', notes='Stop here for a moment. Break the lines where you would pause when you speak.'),
        dict(layout='Section', key='method', title='Method', text='Three steps, from flour to loaf.', back=HOME, notes='Pause here. Say that a new part is starting and how long it lasts.'),
        dict(layout='Steps', title='Three steps to a loaf', **{'first step': 'Mix', 'first text': 'Stir flour, water and yeast.', 'second step': 'Rest', 'second text': 'Wait until the dough doubles.', 'third step': 'Bake', 'third text': 'Bake until the crust is brown.'},
             notes='Read each step aloud. Use one verb for each step, and use the same verb every time.\n\nLeave the slide up while people do the task, so that nobody has to rely on memory.'),
        dict(layout='Two columns', title='Warm or cold? Both ways work', **{'left heading': 'Warm room', 'left text': 'The dough rises fast.\nIt tastes mild.', 'right heading': 'Cold fridge', 'right text': 'The dough rises slowly.\nIt tastes stronger.'},
             notes='Write both sides in the same order, so that people can compare line with line.'),
        dict(layout='Two columns', title='Why does a loaf stop growing?', **{'left heading': 'Cause', 'left text': 'Oven heat kills the yeast.\nHeat also sets the gluten.', 'right heading': 'Effect', 'right text': 'No new gas is made.\nThe bubble walls turn firm, so the loaf keeps its shape.'},
             notes='Short lines can carry hard ideas. Keep the thinking at full strength and make only the reading easier.\n\nPut the cause on the left and the effect on the right.'),
        dict(layout='Picture with caption', title='A well-risen loaf', picture=('pic', loaf, 'Drawing of a round loaf with three cuts across the top.'), caption='Look at the three cuts. They let the loaf open as it bakes.',
             notes='Say what to look at in the picture. Do not place words on top of a picture.'),
        dict(layout='One idea', key='summary', label='Think first: one quiet minute', title='What makes\nbread rise?', notes='Recalling the answer first helps people keep it. They can think, write, draw or tell a neighbour. The next slide lets them check.'),
        dict(layout='Summary', title='The whole story in three lines', **{'first line': 'Yeast makes gas', 'second line': 'Gluten traps the gas', 'third line': 'Heat sets the shape'},
             notes='Say the three points in your own words. Then say where people can find the slides and a recording.'),
        references(),
        promo('Make every slide easier to read', 'Check your slides before you share them.'),
        credit('EverySlide Dyslexia Friendly')]
    return dict(key='dyslexia', name='EverySlide Dyslexia Friendly', combination=50, colours=dict(light='EBD3A2', dark='4E1D4C'), layouts=layouts, slides=slides)


# --- Autism: the same places on every slide, and exact words ---------------------------------

def autism():
    # The strip keeps its colours in the dark file too, so its text always has the same contrast (8 to 1).
    strip = [block(0, 480, 960, 60, 'accent')]
    foot = [one('now', 48, 510, 372, 'Now: this part', bold=True, c='dark'), one('next', col(5) + 24, 510, 380, 'Next: the part after', c='dark'),
            one('number', 838, 510, 74, '', bold=True, c='dark', align='r', type='sldNum')]
    row5 = ('first', 'second', 'third', 'fourth', 'fifth')

    def framed(layout):   # the shared layouts, with the strip in place of the number
        name, kind, bg, parts = layout
        return (name, kind, bg, [*strip, *parts[:-1], *foot])

    def rows(n, step, *cells):
        return [z for i, k in enumerate(row5[:n]) for z in (rule(102 + i * step), *(one(f'{k} {key}', x, 102 + step / 2 + i * step, w, p, bold=b) for key, x, w, p, b in cells))] + [rule(102 + n * step)]
    layouts = [
        ('Cover', 'title', 'paper', [*strip, rule(312, h=4), ph('title', 46, 120, 868, 176, 'Say exactly what the talk is about', 81, type='ctrTitle', anchor='b'),
            *[ph(k, col(i * 4), 324, wide(4), 130, p) for i, (k, p) in enumerate([('when', 'Start and end'), ('place', 'Room or link'), ('who', 'Who is speaking')])], foot[1]]),
        ('What to expect', None, 'paper', [*strip, heading('Say what will happen, with times'), *rows(5, 72, ('time', 48, 150, '10:00', True), ('part', col(2) + 24, 300, 'What happens', True), ('detail', col(6) + 24, 396, 'Where, or with whom', False)), *foot]),
        ('Section', 'secHead', 'paper', [*strip, ph('title', 46, 96, 868, 192, 'Part name', 81, type='title', anchor='b'), rule(312, h=4), ph('text', 48, 324, 864, 88, 'Say when this part starts and ends'),
            one('back', 48, 444, 500, 'Link back to the plan'), *foot]),
        *map(framed, common()),
        ('What a place is like', None, 'paper', [*strip, heading('Say which place this is'), *rows(4, 90, ('sense', 48, 220, 'Sound', True), ('detail', col(3) + 24, 618, 'What it is like, in exact words', False)), *foot]),
        ('Picture and exact words', None, 'paper', [*strip, heading(), ph('picture', 48, 114, wide(6), 342, 'Add a photograph of the real thing', type='pic'), ph('text', col(6), 102, wide(6), 354, 'Say what it is, where it is and what happens there'), *foot]),
        ('Exact steps', None, 'paper', [*strip, heading('Say what to do, and for how long'), *[z for i in range(4) for z in (rule(102 + i * 90), one(f'{row5[i]} step', 48, 147 + i * 90, 864, 'One action', num=('arabicPeriod', i + 1)))], rule(462), *foot]),
        ('You can choose', None, 'paper', [*strip, heading('Say what people can choose'), *[z for i, n in enumerate(('first', 'second')) for z in (
            rule(108, col(i * 6), wide(6), 4), one(f'{n} choice', col(i * 6), 150, wide(6), 'Choice', 36), ph(f'{n} text', col(i * 6), 184, wide(6), 168, 'Exactly what this means'))],
            rule(378), ph('equal', 48, 384, 864, 84, 'Say that both choices are fine, and how to say which one you want'), *foot]),
        ('Break', None, 'paper', [*strip, ph('title', 46, 96, 868, 192, 'Say how long the break is', 81, type='title', anchor='b'), one('label', 48, 66, 864, 'Break', bold=True), rule(312, h=4), ph('text', 48, 324, 864, 130, 'Say what people can do and where'), *foot]),
        ('If the plan changes', None, 'paper', [*strip, heading('Say what will happen if the plan changes'), ph('table', 48, 102, 864, 360, 'Two columns: what may change, and what we will do', type='tbl'), *foot]),
        promo_layout(False), credit_layout()]
    f = lambda now, nxt: dict(now=f'Now: {now}', next=f'Next: {nxt}')

    def hall(d, s, w, h, paper, ink):
        d.rectangle(s(w * .1, h * .2, w * .9, h * .84), fill=paper)
        d.rectangle(s(w * .42, h * .44, w * .58, h * .84), fill=ink)
        for x in (.18, .72):
            d.rectangle(s(w * x, h * .34, w * (x + .1), h * .54), fill=ink)
        d.rectangle(s(w * .06, h * .84, w * .94, h * .87), fill=paper)

    def desk(d, s, w, h, paper, ink):
        d.rectangle(s(w * .08, h * .5, w * .92, h * .8), fill=paper)
        d.ellipse(s(w * .43, h * .16, w * .57, h * .38), fill=paper)
        d.rectangle(s(w * .4, h * .4, w * .6, h * .48), fill=paper)

    slides = [
        dict(layout='Cover', title='Your visit to\nthe town museum', when='**When**\n10:00 to 11:30\nFriday 14 May 2027', place='**Where**\nMeet at the main door', who='**Who**\nPresenter name', next='Next: the plan',
             notes=COVER_NOTE + 'This template keeps the title, “Now”, “Next” and the slide number in the same place on every slide, until the last two.\n\nIf “Now” and “Next” feel too simple for your audience, ask them which words they prefer, such as “This part” and “Next part”.\n\nSend the slides at least two days before. Knowing the plan makes a new place easier for many people. The museum is invented.'),
        dict(layout='What to expect', key='expect', title='The plan for the visit', **{
            'first time': '10:00', 'first part': '[Arrive](#arrive)', 'first detail': 'Main door, then the ticket desk', 'second time': '10:15', 'second part': '[See room 1](#room)', 'second detail': 'With a guide',
            'third time': '10:45', 'third part': '[Break](#break)', 'third detail': 'In the café or the quiet room', 'fourth time': '11:00', 'fourth part': '[Draw](#draw)', 'fourth detail': 'In the workshop',
            'fifth time': '11:30', 'fifth part': '[The visit ends](#end)', 'fifth detail': 'Leave by the main door'}, **f('the plan', 'arrive'),
             notes='Give exact times. Avoid words such as “soon”, “later” or “a few minutes”.\n\nSelect a part to go straight to it. If you change the parts, change the links too: right-click the words, then choose Edit Link.\n\nIf a time changes on the day, tell people straight away.'),
        dict(layout='Picture and exact words', key='arrive', title='Arrive at the main door', picture=('pic', hall, 'Drawing of a wide building with one door in the middle and a window on each side.'),
             text=['The main door is on Mill Street.', 'Your guide wears a name badge.', 'You will wait inside for up to 5 minutes.'], **f('arrive', 'the ticket desk'),
             notes='Use a photograph of the real door. A photograph with few details is easier to use than a busy one.\n\nSay what people should do if they arrive late.'),
        dict(layout='Picture and exact words', title='Collect a ticket at the desk', picture=('pic', desk, 'Drawing of a person behind a long desk.'),
             text=['Say your name, or show your email.', 'The ticket is free.', 'You can leave your coat here.'], **f('the ticket desk', 'what room 1 is like'),
             notes='Describe what people will be asked to do or say. Then nobody has to guess.'),
        dict(layout='What a place is like', key='room', title='What room 1 is like', **{'first sense': 'Sound', 'first detail': 'Quiet. A film with sound plays every 10 minutes.', 'second sense': 'Light', 'second detail': 'Dim. No flashing lights.',
             'third sense': 'People', 'third detail': 'Up to 12 people. Your group stays together.', 'fourth sense': 'Touch', 'fourth detail': 'You can touch objects on the table by the window.'}, **f('room 1', 'break'),
             notes='Say what is true, even when it is not ideal. If the room is loud, say when it is loud and where it is quieter.\n\nCheck these details on the day.'),
        dict(layout='Break', key='break', label='Break', title='15 minutes', text='The break starts at 10:45 and ends at 11:00.\nThe café is on this floor. The quiet room is next to it.', **f('break, until 11:00', 'draw'),
             notes='Leave this slide up for the whole break. Do not play music.\n\nSay that people may stay in the quiet room for longer if they need to.'),
        dict(layout='Exact steps', key='draw', title='Draw one object in 20 minutes', **{'first step': 'Choose one object from the table.', 'second step': 'Draw it in pencil. A simple outline is enough.', 'third step': 'Write its name under the drawing.',
             'fourth step': 'Stop at 11:20. Put the pencil back in the box.'}, **f('draw, until 11:20', 'show or keep'),
             notes='Read the steps aloud. Say how people will know that they have finished.\n\nTell people when five minutes are left. Do not use a sound.'),
        dict(layout='You can choose', title='Show your drawing or keep it', **{'first choice': 'Show it', 'first text': 'Put it on the wall by the door. Nobody will ask you to talk about it.', 'second choice': 'Keep it', 'second text': 'Take it home with you. You do not need to say why.'},
             equal='Both choices are fine. Move at 11:20 and take up to 10 minutes.', **f('show or keep', 'the visit ends'),
             notes='Offer real choices, and mean it. Do not single people out or ask them to explain.'),
        dict(layout='Exact steps', key='end', title='The visit ends at 11:30', **{'first step': 'Pick up your bag and your drawing, if you kept it.', 'second step': 'Collect your coat from the ticket desk.', 'third step': 'Leave by the main door on Mill Street.',
             'fourth step': 'If you need more time, tell the guide.'}, **f('the visit ends', 'if the plan changes'),
             notes='Say exactly how and when the visit ends. An unclear ending is as hard as an unclear start.'),
        dict(layout='If the plan changes', title='If the plan changes, this will happen', table=('table', [370, 494], 84, [['What may change', 'What we will do'], ['The guide is late', 'We wait inside. We start by 10:20.'],
             ['Room 1 is closed', 'We visit room 2. It is the same size.'], ['You want to leave early', 'Tell the guide. Then use the main door.']], 'Three possible changes, and what will happen after each one.'), **f('if the plan changes', 'ask a question'),
             notes='Tell people about changes before they happen, where you can. Say what changes and what stays the same.'),
        dict(layout='Title and content', title='Three ways to ask a question', text=['**Write** it on a card and give it to the guide.', '**Say** it when the guide stops talking.', '**Email** it to [address] by 21 May.'], **f('ask a question', 'sources, then the end'),
             notes='Say when you will reply, and keep to it.'),
        references(**f('sources', 'about the template')),
        promo('Make your slides clear and calm', 'Check your slides before you share them.'),
        credit('EverySlide Autism Friendly')]
    return dict(key='autism', name='EverySlide Autism Friendly', combination=139, colours=dict(light='B6BFC1', dark='051230', accent='97ACC8'), layouts=layouts, slides=slides)


# --- ADHD: one thing now, and how long it takes ---------------------------------------------

def adhd():
    # The accent colour has one meaning on every slide: this is what we are doing now.
    def track(n, c='ink'):   # the words "Part 1 of 3" say the same, so it needs no description
        return ('Progress', [(i * 320, 0, 320, 18, 'accent' if i + 1 == n else c if i + 1 < n else None, 'rect', (c, 4)) for i in range(3)])
    part = lambda n, name: dict(place=f'Part {n} of 3: {name}', track=track(n))
    foot = [where('Part 1 of 3: Name'), number()]
    third = lambda i: col(i * 4)
    layouts = [
        ('Cover', 'title', 'paper', [*[block(third(i) + 3, 51, wide(4) - 6, 144, 'paper' if i else 'accent', line=('ink', 6)) for i in range(3)],
            ph('title', 46, 246, 868, 172, 'Say what people will finish', 81, type='ctrTitle'), one('details', 48, 480, 864, 'Your name, and when the session ends')]),
        ('What to expect', None, 'paper', [heading('What to expect'), *expect_rows(48, 864, 290), number()]),
        ('Section', 'secHead', 'paper', [ph('title', 46, 114, 868, 192, 'Part name', 81, type='title', anchor='b'), ph('text', 48, 318, 864, 88, 'Say what this part is for'),
            one('back', 48, 444, 500, 'Link back to the list of parts'), *foot]),
        *common(tail=[foot[0]]),
        ('One idea', None, 'paper', [ph('title', 46, 102, 868, 360, 'Say one idea in a few words', 81, type='title'), one('label', 48, 72, 864, 'One idea', bold=True), *foot]),
        ('Do this now', None, 'paper', [block(51, 57, 18, 258, 'accent', line=('ink', 6)), ph('title', 95, 102, wide(7), 216, 'Say one thing to do', 54, type='title'),
            one('label', 96, 72, 400, 'Do this now', bold=True), one('minutes', col(8) + 20, 136, 252, '10', 122, spc=0), one('unit', col(8) + 24, 222, 248, 'minutes', bold=True), one('stop', col(8) + 24, 282, 248, 'Stop at 10:30', bold=True),
            rule(348, h=4), *[ph(k, third(i), 360, wide(4), 124, p) for i, (k, p) in enumerate([('done', 'How people know it is finished'), ('stuck', 'What to do if they are stuck'), ('after', 'What comes after')])], *foot]),
        ('Where we are', None, 'paper', [heading('Where we are now'), *[z for i, (n, w) in enumerate((('done', 'Done'), ('now', 'Now'), ('next', 'Next'))) for z in (
            block(third(i) + 3, 117, wide(4) - 6, 42, ('ink', 'accent', 'paper')[i], line=('ink', 6)), one(f'{n} label', third(i), 204, wide(4), w, 54), ph(f'{n} text', third(i), 240, wide(4), 168, 'One short sentence'))],
            one('time', 48, 444, 864, 'Say how much time is left'), *foot]),
        ('Pause', None, 'ink', [ph('title', col(4), 114, wide(8), 200, 'Say how long, in words', 81, c='paper', type='title'), one('label', 48, 72, 864, 'Pause', bold=True, c='paper'), one('minutes', 42, 200, 300, '5', 273, c='paper'),
            ph('text', 48, 350, 864, 124, 'Say what people can do, and exactly when you start again', c='paper'), where(c='paper'), number('paper')]),
        ('Your next step', None, 'paper', [block(51, 57, 18, 258, 'accent', line=('ink', 6)), ph('title', 95, 102, wide(11), 216, 'Say one small thing to do today', 54, type='title'), one('label', 96, 72, 400, 'Your next step', bold=True),
            rule(348, h=4), *[ph(k, col(i * 6), 360, wide(6), 124, p) for i, (k, p) in enumerate([('when', 'When and where to do it'), ('help', 'Where to get help')])], *foot]),
        promo_layout(), credit_layout()]
    plan, build, share = part(1, 'Plan'), part(2, 'Build'), part(3, 'Share')

    def page(d, s, w, h, paper, ink):
        d.rectangle(s(w * .34, h * .08, w * .66, h * .92), fill=paper)
        d.rectangle(s(w * .37, h * .16, w * .6, h * .26), fill=ink)
        for y in (.4, .52, .64):
            d.rectangle(s(w * .37, h * y, w * .63, h * (y + .05)), fill=ink)

    slides = [
        dict(layout='Cover', title='Make a one-page\nguide today', details='Presenter name, 10:15 to 11:00',
             notes=COVER_NOTE + 'This template shows one thing at a time, how long it takes and what comes next.\n\nThe accent colour has one meaning on every slide: this is what we are doing now. The words say the same.'),
        expect([('Plan', 'plan', 'Choose one question', '10 minutes'), ('Build', 'build', 'Write one page', '25 minutes'), ('Share', 'share', 'Swap and improve', '10 minutes')]),
        dict(layout='One idea', key='plan', label='One idea', title='A good guide\nanswers one\nquestion', **plan, notes='Say the idea, then stop. Leave out pictures and stories that are not needed, because interesting extras can pull attention away.'),
        dict(layout='Do this now', label='Do this now', title='Write the one question your guide will answer', minutes='5', unit='minutes', stop='Stop at 10:25', done='**Finished when**\nyou have one question.', stuck='**Stuck?**\nStart with “How do I”.', after='**After this**\nWe build the page.', **plan,
             notes='Leave this slide up for the whole task. It holds the instruction, so people can look back at it.\n\nSay when one minute is left. Do not use a sound.\n\nWrite the clock time when the task ends. Then nobody has to keep track of the minutes. Change it if you start late.'),
        dict(layout='Section', key='build', title='Build', text='Write one page in 25 minutes, with a pause in the middle.', back=HOME, **build, notes='Say that a new part is starting and how long it lasts.\n\nThe bar at the top shows which part you are in. To keep it on a new slide, copy a slide from the same part.'),
        dict(layout='Picture with caption', title='One page has a title and three steps', picture=('pic', page, 'Drawing of a page with one thick line for the title and three thin lines for the steps.'), caption='Copy this shape: one title, then three steps.', **build,
             notes='Show an example of what finished looks like before people start.'),
        dict(layout='Do this now', label='Do this now', title='Write three steps that answer your question', minutes='10', unit='minutes', stop='Stop at 10:35', done='**Finished when**\nyou have three steps.', stuck='**Stuck?**\nWrite the last step first.', after='**After this**\nWe pause.', **build,
             notes='Give one task at a time. If there are two tasks, use two slides.\n\nLet people stand, move or work somewhere else in the room.'),
        dict(layout='Pause', label='Pause', minutes='5', title='minutes\nto move', text='Stand, stretch, get a drink or stay where you are.\nWe start again at 10:40.', place='Part 2 of 3: Build', track=track(2, 'paper'),
             notes='Take the pause even when time is short. Write the exact time you start again.'),
        dict(layout='Where we are', title='You are halfway through your page', **{'done label': 'Done', 'done text': 'You wrote three steps.', 'now label': 'Now', 'now text': 'Add a title and check each step.', 'next label': 'Next', 'next text': 'Swap pages with one person.'},
             time='You have 10 minutes for this. Stop at 10:50.', **build,
             notes='Use this slide after every pause, so that people whose attention moved away can join in again.'),
        dict(layout='Do this now', key='share', label='Do this now', title='Swap pages and try the three steps', minutes='8', unit='minutes', stop='Stop at 10:58', done='**Finished when**\nyou mark a weak step.', stuck='**Stuck?**\nRead each step aloud.', after='**After this**\nYou choose a next step.', **share,
             notes='Offer another way to take part: people can try the steps on their own page instead.\n\nAsk people to say what worked as well as what to improve.'),
        dict(layout='Your next step', label='Your next step', title='Give your page to one person who needs it', when='**When**\nToday, before you close your laptop.', help='**Help**\nWrite to [email] by Friday.', **share,
             notes='End with one small step, not a list. Give people a minute to do it or to set a reminder.'),
        references(place='After the session', track=track(4)),
        promo('Keep attention on what matters', 'Check your slides before the session.'),
        credit('EverySlide ADHD Friendly', 'for attention deficit hyperactivity disorder (ADHD)\n')]
    return dict(key='adhd', name='EverySlide ADHD Friendly', combination=341, colours=dict(light='A5C8D1', dark='253122', accent='F48067'), layouts=layouts, slides=slides)


SPECIALISED = (colour, dyslexia, autism, adhd)
