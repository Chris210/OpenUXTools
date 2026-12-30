# How to make PowerPoint charts and tables accessible

Label charts directly, say what they show, share the numbers, and give every table a real header row.

Open UX Tools · Updated 30 December 2026

A chart usually exists to make one comparison. Someone who cannot see it needs that comparison in words, and anyone who needs exact values needs the numbers. If you supply both, the chart no longer has to do all the work.

## Charts

- Put the measure, the population and the comparison in the title.
- Label the axes, the units and each series. Labels beside the lines are easier to follow than a colour key.
- Separate categories by text or line style as well as colour.
- Describe the main finding in a sentence or two, and share the data behind it.
- Avoid pasting a chart in as a screenshot with tiny labels. If you have no other version, add its text and data as well.

Suppose a chart compares completion rates for three groups (these figures are invented). The text alternative could be: “Group A has the highest completion rate (80%), followed by Group B (65%) and Group C (40%).” For a real chart, say how many people were in each group and when the data was collected.

## Tables

Insert a real PowerPoint table and mark its header row. Put units in the column headings. Avoid merged cells and blank headers, because a screen reader relies on the grid to say which heading a cell belongs to.

If the table only fits at 10 pt, it does not belong on the slide. Show the few rows you will talk about, and share the rest as a spreadsheet or document.

## What software can check

EverySlide flags charts with missing labels. It turns on the header row when every cell in a table’s first row has text, and lists tables with a gap in that row. It may miss merged cells, which PowerPoint’s own checker does find, so run both. Neither can tell whether your labels are the right ones. Read each table with a screen reader before you share the deck.

## Sources and further reading

- [Microsoft: Make PowerPoint presentations accessible](https://support.microsoft.com/en-gb/accessibility/powerpoint/make-your-powerpoint-presentations-accessible-to-people-with-disabilities)
- [W3C WAI: Images tutorial](https://www.w3.org/WAI/tutorials/images/)
- [W3C: Web Content Accessibility Guidelines (WCAG) 2.2](https://www.w3.org/TR/WCAG22/)
- [EverySlide: documented capabilities, source and limitations](https://github.com/Chris210/OpenUXTools/blob/main/tools/accessible-slides/README.md)

## Related guides

- [How to design PowerPoint slides for colour blindness](colour-blind-presentations.md)
- [How to write effective alt text for PowerPoint images](alt-text-powerpoint.md)
- [How to fix PowerPoint reading order](powerpoint-reading-order.md)

[Download EverySlide for Mac](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=accessible-charts-tables) · [Web version of this guide](https://chris210.github.io/OpenUXTools/everyslide/guides/accessible-charts-tables/)
