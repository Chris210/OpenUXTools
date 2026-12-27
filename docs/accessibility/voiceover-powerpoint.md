# How to test PowerPoint slides with VoiceOver on Mac

A keyboard and screen-reader test protocol for presentation navigation, descriptions and the final delivered file.

Open UX Tools · Updated 27 December 2026

VoiceOver is macOS's built-in screen reader. Testing with it can reveal problems that visual inspection and automated checks miss. Use the presentation application that your audience will actually use; behaviour can differ in PowerPoint, Keynote, PDF viewers and presentation versus editing modes.

## Prepare a test copy
Use a working copy, start VoiceOver in System Settings → Accessibility → VoiceOver (or use the shortcut configured on your Mac). Apple's guide explains the VoiceOver modifier, usually Control–Option or Caps Lock. VO–Left/Right Arrow moves the VoiceOver cursor; use the appropriate interaction commands for grouped content.

## Test four tasks
1. Locate a specific slide by its title. Can you distinguish it from other slides?
2. Navigate its contents without the mouse. Does the spoken sequence explain the slide logically?
3. Locate a chart, informative image, table and link. Can you understand its purpose and use an appropriate alternative?
4. Check a slide with media or animation. Verify the equivalent content and whether the learner can control their pace.

Record the application, OS, version, slide number, observed behaviour and needed fix. A problem can come from a file, its viewer or both.

## Interpret the result
Do not assume all screen readers reveal identical structures. For critical material, involve people who use relevant assistive technologies in a supported test. Fix issues in the source, re-export and test the actual final version.

EverySlide can help locate and repair supported structural issues before this test, but its report does not replace listening and interacting with the deck. The aim is meaningful access, not merely getting a checker to stop reporting errors.

For a quick check first, use **Listen** in the EverySlide Mac app. It reads a slide aloud in the order saved in the file, with VoiceOver if it is on or the Mac’s own voice if it is not. This helps you hear a muddled order early. It does not replace the test above in the application your audience will use.

## Sources and further reading

- [Apple: Control your Mac using keyboard commands with VoiceOver](https://support.apple.com/guide/voiceover/control-your-mac-with-keyboard-commands-vo2681/mac)
- [Microsoft: Make PowerPoint presentations accessible](https://support.microsoft.com/en-gb/accessibility/powerpoint/make-your-powerpoint-presentations-accessible-to-people-with-disabilities)
- [WebAIM: PowerPoint accessibility](https://webaim.org/techniques/powerpoint/)
- [EverySlide: documented capabilities, source and limitations](https://github.com/Chris210/OpenUXTools/blob/main/tools/accessible-slides/README.md)

## Related guides

- [How to fix PowerPoint reading order](powerpoint-reading-order.md)
- [How to write effective alt text for PowerPoint images](alt-text-powerpoint.md)
- [WCAG 2.2 presentation accessibility checklist](wcag-presentation-checklist.md)

[Download EverySlide for Mac](https://openuxtools.gumroad.com/l/EverySlide?utm_source=github&utm_medium=referral&utm_campaign=everyslide_discovery&utm_content=voiceover-powerpoint) · [Web version of this guide](https://chris210.github.io/OpenUXTools/everyslide/guides/voiceover-powerpoint/)
