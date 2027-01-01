var AccessibleSlidesEngine = (function(exports) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	// \0rolldown/runtime.js
	var __commonJSMin = (cb, mod) => () => (mod || (cb((mod = { exports: {} }).exports, mod, mod.exports), cb = null), mod.exports);
	// engine/src/catalogue.ts
	/** The WCAG 2.2 conformance level chosen in Settings. Each includes the ones before it. */
	var LEVELS = [
		"A",
		"AA",
		"AAA"
	];
	var GROUPS = [
		{
			standard: "wcag",
			name: "Perceivable",
			note: "WCAG 2.2 principle 1"
		},
		{
			standard: "wcag",
			name: "Operable",
			note: "WCAG 2.2 principle 2"
		},
		{
			standard: "wcag",
			name: "Understandable",
			note: "WCAG 2.2 principle 3"
		},
		{
			standard: "neurodivergent",
			name: "Text and type",
			note: ""
		},
		{
			standard: "neurodivergent",
			name: "Language",
			note: "Plain, literal wording"
		},
		{
			standard: "neurodivergent",
			name: "Colour and backgrounds",
			note: ""
		},
		{
			standard: "neurodivergent",
			name: "Motion and sound",
			note: ""
		},
		{
			standard: "neurodivergent",
			name: "Focus and orientation",
			note: "Supports attention and memory"
		}
	];
	/**
	* The fonts offered in Settings and on Choose fixes. This is the only list:
	* the app reads it from the catalogue to fill its font menus, and the
	* dyslexia-friendly font check leaves text alone when it already uses any of
	* them (Chris, 16 December 2026). Add a font here and both follow.
	*/
	var FONT_CHOICES = [
		"Atkinson Hyperlegible Next",
		"Arial",
		"Verdana",
		"OpenDyslexic"
	];
	/** True when `face` is one of FONT_CHOICES, ignoring case and spaces at the ends. */
	var isFontChoice = (face) => FONT_CHOICES.some((f) => f.toLowerCase() === face.trim().toLowerCase());
	var listed = (names) => names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}` : names[0];
	var BDA = "BDA Dyslexia Style Guide (2023)";
	var COGA = "W3C Making Content Usable (2021)";
	var HOME_OFFICE = "Home Office accessibility posters (2016)";
	var OTERMANS = "Otermans et al. (2026)";
	var WAI_EVENTS = "W3C Making Events Accessible (2022)";
	var DEFINITIONS = [
		{
			id: "text-contrast",
			standard: "wcag",
			level: "AA",
			group: "Perceivable",
			title: "Text contrast",
			description: "Changes text colour so text reaches at least 4.5:1, or 3:1 for large text, against what is really behind it, including gradients, patterns and pictures. Text that no colour makes easy to read is listed for you to check.",
			reference: "SC 1.4.3 Contrast (Minimum) · AA",
			behaviour: "auto",
			defaultOn: true
		},
		{
			id: "non-text-contrast",
			standard: "wcag",
			level: "AA",
			group: "Perceivable",
			title: "Non-text contrast",
			description: "Strengthens lines and shape borders to at least 3:1 against the background.",
			reference: "SC 1.4.11 Non-text Contrast · AA",
			behaviour: "auto",
			defaultOn: true
		},
		{
			id: "colour-only",
			standard: "wcag",
			level: "A",
			group: "Perceivable",
			title: "Colour is not the only cue",
			description: "Finds charts without data labels, where colour alone may carry meaning, so you can add labels or patterns.",
			reference: "SC 1.4.1 Use of Color · A",
			behaviour: "review",
			defaultOn: true
		},
		{
			id: "alt-text",
			standard: "wcag",
			level: "A",
			group: "Perceivable",
			title: "Alternative text",
			description: "Suggests alt text for each image for you to check, and marks decorative images so screen readers skip them.",
			reference: "SC 1.1.1 Non-text Content · A",
			behaviour: "review",
			defaultOn: true
		},
		{
			id: "reading-order",
			standard: "wcag",
			level: "A",
			group: "Perceivable",
			title: "Reading order",
			description: "Sets the screen-reader order: the slide title first, then the content from top to bottom, then date, footer and slide number last. Shapes that overlap keep their order, so nothing is hidden.",
			reference: "SC 1.3.2 Meaningful Sequence · A",
			behaviour: "auto",
			defaultOn: true
		},
		{
			id: "headings-lists",
			standard: "wcag",
			level: "A",
			group: "Perceivable",
			title: "Headings and lists",
			description: "Turns bullets typed as characters (•, - or *) into real list formatting.",
			reference: "SC 1.3.1 Info and Relationships · A",
			behaviour: "auto",
			defaultOn: true
		},
		{
			id: "table-headers",
			standard: "wcag",
			level: "A",
			group: "Perceivable",
			title: "Table header rows",
			description: "Turns on the header row for tables whose first row has text in every cell, so screen readers announce the column headings. Tables with a gap in the first row are flagged for you to check.",
			reference: "SC 1.3.1 Info and Relationships · A",
			behaviour: "auto",
			defaultOn: true
		},
		{
			id: "merged-cells",
			standard: "wcag",
			level: "A",
			group: "Perceivable",
			title: "Merged table cells",
			description: "Lists tables with merged cells, because some screen readers lose their place in them. A label that covers several rows can be repeated in each row, if you choose.",
			reference: "SC 1.3.1 Info and Relationships · A",
			behaviour: "flag",
			defaultOn: true
		},
		{
			id: "captions",
			standard: "wcag",
			level: "A",
			group: "Perceivable",
			title: "Captions for video",
			description: "Lists videos with no caption track, and adds the captions you write or check. They are saved with the video, so people can switch them on.",
			reference: "SC 1.2.2 Captions (Prerecorded) · A",
			behaviour: "review",
			defaultOn: true
		},
		{
			id: "slide-titles",
			standard: "wcag",
			level: "A",
			group: "Operable",
			title: "Slide titles",
			description: "Gives every slide a unique title. Added titles sit just above the slide, so screen readers find them but the layout does not change.",
			reference: "SC 2.4.2 Page Titled · A",
			behaviour: "review",
			defaultOn: true
		},
		{
			id: "link-text",
			standard: "wcag",
			level: "A",
			group: "Operable",
			title: "Link text",
			description: "Flags links such as “click here” or bare web addresses, so you can say where the link goes.",
			reference: "SC 2.4.4 Link Purpose (In Context) · A",
			behaviour: "review",
			defaultOn: true
		},
		{
			id: "timing",
			standard: "wcag",
			level: "A",
			group: "Operable",
			title: "Timing",
			description: "Removes automatic slide advance, looping slide shows and endlessly repeating animation.",
			reference: "SC 2.2.2 Pause, Stop, Hide · A",
			behaviour: "auto",
			defaultOn: true
		},
		{
			id: "flashing",
			standard: "wcag",
			level: "A",
			group: "Operable",
			title: "Flashing content",
			description: "Flags animated GIFs and video, which may flash more than three times a second.",
			reference: "SC 2.3.1 Three Flashes or Below Threshold · A",
			behaviour: "flag",
			defaultOn: true
		},
		{
			id: "language",
			standard: "wcag",
			level: "A",
			group: "Understandable",
			title: "Language",
			description: "Keeps the languages the presentation already uses. Text with no language takes the language of the text around it, so screen readers pronounce it correctly. Where that is unclear, it is listed for you to check.",
			reference: "SC 3.1.1 and 3.1.2 Language · A, AA",
			behaviour: "auto",
			defaultOn: true
		},
		{
			id: "media-alternatives",
			standard: "wcag",
			level: "A",
			group: "Perceivable",
			title: "Video and audio alternatives",
			description: "Lists each video and sound, so you can check it has a transcript or an audio description.",
			reference: "SC 1.2.1, 1.2.3 and 1.2.5 Media Alternatives · A, AA",
			behaviour: "flag",
			defaultOn: true
		},
		{
			id: "text-pictures",
			standard: "wcag",
			level: "AA",
			group: "Perceivable",
			title: "Pictures of text",
			description: "Lists pictures that hold several words, so you can use real text instead. Logos are exempt.",
			reference: "SC 1.4.5 Images of Text · AA",
			behaviour: "flag",
			defaultOn: true
		},
		{
			id: "target-size",
			standard: "wcag",
			level: "AA",
			group: "Operable",
			title: "Size of buttons and links",
			description: "Enlarges buttons and linked shapes smaller than 24 pixels where there is room, and lists the rest.",
			reference: "SC 2.5.8 Target Size (Minimum) · AA",
			behaviour: "auto",
			defaultOn: true
		},
		{
			id: "panel-colour",
			standard: "wcag",
			level: "AAA",
			group: "Perceivable",
			title: "Panels behind text",
			description: "Lightens or darkens panels where no text colour can reach the contrast needed. This may change brand colours.",
			reference: "SC 1.4.6 Contrast (Enhanced) · AAA",
			behaviour: "review",
			defaultOn: true
		},
		{
			id: "line-length",
			standard: "wcag",
			level: "AAA",
			group: "Perceivable",
			title: "Line length and paragraph gaps",
			description: "Lists lines of more than 80 characters, and paragraphs that sit too close together.",
			reference: "SC 1.4.8 Visual Presentation · AAA",
			behaviour: "flag",
			defaultOn: true
		},
		{
			id: "abbreviations",
			standard: "wcag",
			level: "AAA",
			group: "Understandable",
			title: "Abbreviations",
			description: "Lists abbreviations that are not explained, so you can give the full form the first time.",
			reference: "SC 3.1.4 Abbreviations · AAA",
			behaviour: "flag",
			defaultOn: true
		},
		{
			id: "dyslexia-font",
			standard: "neurodivergent",
			group: "Text and type",
			title: "Dyslexia-friendly font",
			description: `Replaces other fonts with the clear sans-serif you choose (default: ${FONT_CHOICES[0]}). Text already in ${listed(FONT_CHOICES)} is left as it is.`,
			reference: BDA,
			behaviour: "auto",
			defaultOn: true
		},
		{
			id: "larger-text",
			standard: "neurodivergent",
			group: "Text and type",
			title: "Larger text",
			description: "Raises body text to at least 24 pt. You can change the size. Text that would no longer fit keeps its size and gets a comment on the slide.",
			reference: "Adjustable · default 24 pt",
			behaviour: "auto",
			defaultOn: true
		},
		{
			id: "line-spacing",
			standard: "neurodivergent",
			group: "Text and type",
			title: "Line spacing 1.5",
			description: "Sets line spacing to 1.5 for body text.",
			reference: BDA,
			behaviour: "auto",
			defaultOn: true
		},
		{
			id: "left-aligned",
			standard: "neurodivergent",
			group: "Text and type",
			title: "Left-aligned text",
			description: "Removes justified alignment so word spacing stays even.",
			reference: BDA,
			behaviour: "auto",
			defaultOn: true
		},
		{
			id: "bold-emphasis",
			standard: "neurodivergent",
			group: "Text and type",
			title: "Bold for emphasis",
			description: "Replaces italics and underlining with bold. Links keep their underline.",
			reference: BDA,
			behaviour: "auto",
			defaultOn: true
		},
		{
			id: "no-capitals",
			standard: "neurodivergent",
			group: "Text and type",
			title: "No continuous capitals",
			description: "Converts text set in capitals to sentence case.",
			reference: BDA,
			behaviour: "auto",
			defaultOn: true
		},
		{
			id: "soft-background",
			standard: "neurodivergent",
			group: "Colour and backgrounds",
			title: "Soft background",
			description: "Replaces pure white slide backgrounds with off-white. Text contrast stays at 4.5:1 or more.",
			reference: BDA,
			behaviour: "auto",
			defaultOn: true
		},
		{
			id: "plain-backgrounds",
			standard: "neurodivergent",
			group: "Colour and backgrounds",
			title: "Plain backgrounds behind text",
			description: "Replaces picture, pattern and gradient slide backgrounds with a plain colour.",
			reference: BDA,
			behaviour: "review",
			defaultOn: true
		},
		{
			id: "reduce-motion",
			standard: "neurodivergent",
			group: "Motion and sound",
			title: "Reduce motion",
			description: "Removes slide transitions and animation.",
			reference: COGA,
			behaviour: "auto",
			defaultOn: true
		},
		{
			id: "busy-slides",
			standard: "neurodivergent",
			group: "Focus and orientation",
			title: "Busy slides",
			description: "Flags slides with more than 40 words or more than 6 objects (text boxes, pictures, charts, tables) so you can decide where to split them.",
			reference: `${COGA} · threshold adjustable`,
			behaviour: "flag",
			defaultOn: false
		},
		{
			id: "slide-numbers",
			standard: "neurodivergent",
			group: "Focus and orientation",
			title: "Slide numbers",
			description: "Adds “Slide 3 of 24” to every slide to help people keep their place.",
			reference: COGA,
			behaviour: "auto",
			defaultOn: false
		},
		{
			id: "pattern-fills",
			standard: "neurodivergent",
			group: "Colour and backgrounds",
			title: "Plain fills instead of patterns",
			description: "Replaces patterned fills in shapes and table cells (stripes, dots, checks) with a plain colour that looks like the pattern from a distance.",
			reference: HOME_OFFICE,
			behaviour: "auto",
			defaultOn: true
		},
		{
			id: "calm-colours",
			standard: "neurodivergent",
			group: "Colour and backgrounds",
			title: "Calmer colours",
			description: "Finds large areas of very bright, saturated colour and softens them, keeping the same hue. Text contrast is checked again afterwards.",
			reference: HOME_OFFICE,
			behaviour: "review",
			defaultOn: false
		},
		{
			id: "sound-effects",
			standard: "neurodivergent",
			group: "Motion and sound",
			title: "No sound effects",
			description: "Removes sounds that play with slide transitions and animations. Lists videos and sounds that start playing by themselves, so you can set them to play on click.",
			reference: COGA,
			behaviour: "auto",
			defaultOn: true
		},
		{
			id: "long-sentences",
			standard: "neurodivergent",
			group: "Language",
			title: "Long sentences",
			description: "Lists sentences of more than 20 words so you can split them. Wording is never changed automatically.",
			reference: `${COGA} · threshold adjustable`,
			behaviour: "flag",
			defaultOn: true
		},
		{
			id: "reading-level",
			standard: "neurodivergent",
			group: "Language",
			title: "Reading level",
			description: "Lists slides in English that need more than nine years of schooling to read.",
			reference: `${COGA} · threshold adjustable`,
			behaviour: "flag",
			defaultOn: true
		},
		{
			id: "figurative-language",
			standard: "neurodivergent",
			group: "Language",
			title: "Figures of speech",
			description: "Lists idioms and figures of speech, such as “piece of cake”, that may be read literally, with a plainer alternative. Wording is never changed automatically.",
			reference: `${HOME_OFFICE}; ${COGA}`,
			behaviour: "flag",
			defaultOn: true
		},
		{
			id: "consistent-layout",
			standard: "neurodivergent",
			group: "Focus and orientation",
			title: "Consistent layout",
			description: "Finds slide titles moved away from where the template puts them. Where it is safe, moves the title back so it is in the same place on every slide; otherwise lists the slide.",
			reference: `${HOME_OFFICE}; ${COGA}`,
			behaviour: "review",
			defaultOn: true
		},
		{
			id: "overview-slide",
			standard: "neurodivergent",
			group: "Focus and orientation",
			title: "Overview slide",
			description: "Adds an “In this presentation” slide at the start that lists the sections, so people know what is coming.",
			reference: COGA,
			behaviour: "auto",
			defaultOn: false
		},
		{
			id: "paragraph-bullets",
			standard: "neurodivergent",
			group: "Language",
			title: "Paragraphs as bullet points",
			description: "Turns a paragraph of three or more sentences into bullet points, one sentence each. Only where the longer list still fits without touching anything else on the slide; otherwise the paragraph is left as it is and listed. Wording is never changed.",
			reference: OTERMANS,
			behaviour: "auto",
			defaultOn: true
		},
		{
			id: "background-colour",
			standard: "neurodivergent",
			group: "Colour and backgrounds",
			title: "Background colour",
			description: "Gives every slide one background colour (yellow, blue or white), before contrast is checked. Slides with pictures in their background or template are left as they are. Off when the presentation’s own backgrounds are kept.",
			reference: `${OTERMANS}; Rello and Bigham (2017)`,
			behaviour: "auto",
			defaultOn: true
		},
		{
			id: "reward-symbols",
			standard: "neurodivergent",
			group: "Focus and orientation",
			title: "Reward symbols",
			description: "Finds stars, trophies, medals, badges and similar symbols that may be used as rewards, and adds a comment suggesting gold coins instead. Nothing is changed.",
			reference: OTERMANS,
			behaviour: "flag",
			defaultOn: true
		},
		{
			id: "leftover-text",
			standard: "neurodivergent",
			group: "Focus and orientation",
			title: "Leftover text",
			description: "Lists text left over from a template, such as “Lorem ipsum” or “Click to add text”, so you can replace or delete it. Nothing is changed.",
			reference: COGA,
			behaviour: "flag",
			defaultOn: true
		},
		{
			id: "hidden-text",
			standard: "neurodivergent",
			group: "Focus and orientation",
			title: "Hidden text",
			description: "Removes text nobody can see but screen readers can still read: off the slide, covered by an object, hidden, see-through, tiny or the same colour as its background. Also removes invisible characters. Titles and animated text are kept.",
			reference: "SC 1.4.3 exempts text not visible to anyone",
			behaviour: "review",
			defaultOn: true
		},
		{
			id: "speaker-notes",
			standard: "neurodivergent",
			group: "Focus and orientation",
			title: "Speaker notes",
			description: "Lists slides with no speaker notes. When you share the presentation, notes give people the words you say. Title slides are skipped. Your own notes are never changed.",
			reference: WAI_EVENTS,
			behaviour: "flag",
			defaultOn: true
		},
		{
			id: "section-names",
			standard: "neurodivergent",
			group: "Focus and orientation",
			title: "Section names",
			description: "Names sections still called “Default Section” or “Untitled Section” after the title of their first slide. Names used more than once are listed.",
			reference: "Microsoft Accessibility Checker rules (2026)",
			behaviour: "auto",
			defaultOn: true
		},
		{
			id: "speaking-prompts",
			standard: "neurodivergent",
			group: "Focus and orientation",
			title: "Speaking prompts",
			description: "Adds reminders at the top of the speaker notes to say aloud what each picture, chart, table and video shows, for people who cannot see the slides. Uses alt text you have checked. Your own notes stay as they are below.",
			reference: WAI_EVENTS,
			behaviour: "auto",
			defaultOn: false
		}
	];
	/** Who each change mainly helps. Sources for each tag are listed in the README. */
	var HELPS = {
		"dyslexia-font": ["dyslexic"],
		"larger-text": ["dyslexic"],
		"line-spacing": ["dyslexic"],
		"left-aligned": ["dyslexic"],
		"bold-emphasis": ["dyslexic"],
		"no-capitals": ["dyslexic"],
		"soft-background": ["dyslexic"],
		"plain-backgrounds": ["autistic", "dyslexic"],
		"pattern-fills": ["autistic"],
		"calm-colours": ["autistic"],
		"reduce-motion": ["autistic", "adhd"],
		"sound-effects": ["autistic", "adhd"],
		"long-sentences": ["autistic", "dyslexic"],
		"figurative-language": ["autistic"],
		"busy-slides": [
			"autistic",
			"dyslexic",
			"adhd"
		],
		"consistent-layout": ["autistic", "dyslexic"],
		"overview-slide": ["adhd"],
		"slide-numbers": ["adhd"],
		"paragraph-bullets": [
			"autistic",
			"dyslexic",
			"adhd"
		],
		"background-colour": [
			"autistic",
			"dyslexic",
			"adhd"
		],
		"reward-symbols": [
			"autistic",
			"dyslexic",
			"adhd"
		],
		"leftover-text": ["adhd"]
	};
	var CHECKS = DEFINITIONS.map((c) => ({
		...c,
		helps: HELPS[c.id] ?? []
	}));
	/**
	* How a check differs at a level other than AA. At AAA some changes made for
	* neurodivergent people also answer a WCAG criterion, so they count there.
	*/
	var AT_LEVEL = {
		A: {
			language: { reference: "SC 3.1.1 Language of Page · A" },
			"media-alternatives": { reference: "SC 1.2.1 and 1.2.3 Media Alternatives · A" }
		},
		AAA: {
			"text-contrast": {
				description: "Changes text colour so text reaches at least 7:1, or 4.5:1 for large text, against what is really behind it, including gradients, patterns and pictures. Text that no colour makes easy to read is listed for you to check.",
				reference: "SC 1.4.6 Contrast (Enhanced) · AAA"
			},
			"link-text": {
				description: "Flags links such as “click here” or bare web addresses, so you can say where the link goes. Also flags links with the same words that go to different places.",
				reference: "SC 2.4.9 Link Purpose (Link Only) · AAA"
			},
			"target-size": {
				description: "Enlarges buttons and linked shapes smaller than 44 pixels where there is room, and lists the rest.",
				reference: "SC 2.5.5 Target Size (Enhanced) · AAA"
			},
			"media-alternatives": {
				description: "Lists each video and sound, so you can check it has a full text version, an audio description, sign language and quiet background sound.",
				reference: "SC 1.2.6, 1.2.7, 1.2.8 and 1.4.7 Media Alternatives · AAA"
			},
			"text-pictures": { reference: "SC 1.4.9 Images of Text (No Exception) · AAA" },
			flashing: { reference: "SC 2.3.2 Three Flashes · AAA" },
			timing: { reference: "SC 2.2.2, 2.2.3 and 3.2.5 Timing · A, AAA" },
			"slide-titles": { reference: "SC 2.4.2 Page Titled and 2.4.10 Section Headings · A, AAA" },
			"line-spacing": {
				standard: "wcag",
				group: "Perceivable",
				reference: "SC 1.4.8 Visual Presentation · AAA"
			},
			"left-aligned": {
				standard: "wcag",
				group: "Perceivable",
				reference: "SC 1.4.8 Visual Presentation · AAA"
			},
			"reduce-motion": {
				standard: "wcag",
				group: "Operable",
				reference: "SC 2.3.3 Animation from Interactions · AAA"
			},
			"sound-effects": {
				standard: "wcag",
				group: "Operable",
				reference: "SC 2.2.4 Interruptions · AAA"
			},
			"slide-numbers": {
				standard: "wcag",
				group: "Operable",
				reference: "SC 2.4.8 Location · AAA",
				defaultOn: true
			},
			"reading-level": {
				standard: "wcag",
				group: "Understandable",
				reference: "SC 3.1.5 Reading Level · AAA"
			},
			"figurative-language": {
				standard: "wcag",
				group: "Understandable",
				reference: "SC 3.1.3 Unusual Words · AAA"
			}
		}
	};
	/** The checks EverySlide makes at a level, worded for it. Checks above the level are left out. */
	var checksAt = (level) => CHECKS.filter((c) => LEVELS.indexOf(c.level ?? "A") <= LEVELS.indexOf(level)).map((c) => ({
		...c,
		...AT_LEVEL[level]?.[c.id]
	}));
	/**
	* IELTS bands offered as a reading level limit (Chris, 26 December 2026).
	* IELTS scores a person's English, not a text, and we found no published
	* conversion from Flesch–Kincaid to IELTS bands. So this goes in two steps:
	*   - `years` is the average Flesch–Kincaid grade of the reading texts in the
	*     Cambridge English exam for a CEFR level: PET, FCE, CAE and CPE (Taylor
	*     and Weir, 2012). The ranges are wide and overlap: B1 5 to 10.1, B2 5 to
	*     12.3, C1 5.7 to 16, C2 5.6 to 16.1.
	*   - `bands` are the IELTS bands IDP matches to that CEFR level (IDP IELTS,
	*     2026), which it says is not a one-to-one correspondence.
	* The result is a rough guide, and the app says so beside the choice.
	*/
	var IELTS_LIMITS = [
		{
			id: "ielts-b1",
			bands: "4–5",
			cefr: "B1",
			years: 7.9
		},
		{
			id: "ielts-b2",
			bands: "5.5–6.5",
			cefr: "B2",
			years: 8.4
		},
		{
			id: "ielts-c1",
			bands: "7–8",
			cefr: "C1",
			years: 9.6
		},
		{
			id: "ielts-c2",
			bands: "8.5–9",
			cefr: "C2",
			years: 9.9
		}
	];
	/** The limit in years, and its name in the report. A limit this version does not know is taken as nine years. */
	function readingLimit(settings) {
		const band = settings.wcagLevel === "AAA" ? void 0 : IELTS_LIMITS.find((b) => b.id === settings.readingLimit);
		if (band) return {
			years: band.years,
			ielts: true,
			label: `IELTS ${band.bands} (CEFR ${band.cefr}), about ${band.years} years of schooling`
		};
		const chosen = settings.wcagLevel === "AAA" ? 9 : Number(settings.readingLimit);
		const years = chosen > 0 ? chosen : 9;
		return {
			years,
			ielts: false,
			label: `${years} years of schooling`
		};
	}
	/** Language of text the engine writes itself (slide numbers, review notes), which is English for now. */
	var ENGINE_TEXT_LANGUAGE = "en-GB";
	var DEFAULT_SETTINGS = {
		font: FONT_CHOICES[0],
		minimumPointSize: 24,
		busySlideWords: 40,
		busySlideObjects: 6,
		longSentenceWords: 20,
		readingLimit: String(9),
		backgroundColour: "default",
		wcagLevel: "AA"
	};
	var BACKGROUND_COLOURS = {
		dyslexia: {
			hex: "F8FD89",
			name: "yellow",
			evidence: "published"
		},
		adhd: {
			hex: "D6E9F8",
			name: "blue",
			evidence: "our-choice"
		},
		autism: {
			hex: "FFFFFF",
			name: "white",
			evidence: "published"
		}
	};
	/**
	* Sources in Harvard style (Cite Them Right). `harvard` is Markdown, with
	* [url](url) for the link. Titles are not set in italics: the BDA style guide
	* advises against italics, and the BDA guidance wins over the referencing style. `citation` is the
	* same reference as plain text.
	*/
	var ACCESSED = "9 December 2026";
	var harvard = (parts) => ({
		harvard: `${parts.lead} ${parts.title}${parts.rest ?? ""}. Available at: [${parts.url}](${parts.url}) (Accessed: ${parts.accessed ?? ACCESSED}).`,
		citation: `${parts.lead} ${parts.title}${parts.rest ?? ""}. Available at: ${parts.url} (Accessed: ${parts.accessed ?? ACCESSED}).`,
		url: parts.url
	});
	var SOURCES = [
		{
			id: "wcag22",
			...harvard({
				lead: "W3C (2023)",
				title: "Web Content Accessibility Guidelines (WCAG) 2.2",
				rest: ". W3C Recommendation",
				url: "https://www.w3.org/TR/WCAG22/"
			})
		},
		{
			id: "wcag2ict",
			...harvard({
				lead: "W3C (2025)",
				title: "Guidance on Applying WCAG 2 to Non-Web Information and Communications Technologies (WCAG2ICT)",
				rest: ". W3C Group Note",
				url: "https://www.w3.org/TR/wcag2ict-22/"
			})
		},
		{
			id: "bda",
			...harvard({
				lead: "British Dyslexia Association (2023)",
				title: "Dyslexia Style Guide 2023",
				url: "https://www.bdadyslexia.org.uk/resources"
			})
		},
		{
			id: "azzarello2026",
			...harvard({
				lead: "Azzarello, C., Paek, S., Hodge, C., Jameson, M. and Lewis, J. (2026) ‘Does font improve reading in dyslexic children?: meta-analysis of dyslexia-friendly fonts and dyslexic children’s reading performance’,",
				title: "Annals of Dyslexia",
				rest: ", 76(3), pp. 635–657",
				url: "https://doi.org/10.1007/s11881-026-00389-8",
				accessed: "29 December 2026"
			})
		},
		{
			id: "home-office",
			...harvard({
				lead: "Pun, K. (2016) ‘Dos and don’ts on designing for accessibility’,",
				title: "Accessibility in government",
				rest: ", 2 September",
				url: "https://accessibility.blog.gov.uk/2016/09/02/dos-and-donts-on-designing-for-accessibility/"
			})
		},
		{
			id: "kincaid1975",
			...harvard({
				lead: "Kincaid, J.P., Fishburne, R.P., Rogers, R.L. and Chissom, B.S. (1975)",
				title: "Derivation of New Readability Formulas (Automated Readability Index, Fog Count and Flesch Reading Ease Formula) for Navy Enlisted Personnel",
				rest: ". Research Branch Report 8-75",
				url: "https://stars.library.ucf.edu/cgi/viewcontent.cgi?article=1055&context=istlibrary",
				accessed: "24 December 2026"
			})
		},
		{
			id: "taylor2012",
			...harvard({
				lead: "Taylor, L. and Weir, C.J. (2012)",
				title: "Automated approaches to establishing context validity in reading tests",
				rest: ". 9th EALTA Conference, Innsbruck, 31 May–3 June",
				url: "https://researchportal.beds.ac.uk/p/en/research-outputs/automated-approaches-to-establishing-context-validity-in-reading--3",
				accessed: "26 December 2026"
			})
		},
		{
			id: "idp2026",
			...harvard({
				lead: "IDP IELTS (2026)",
				title: "IELTS and CEFR Levels: In-Depth Score Comparison",
				url: "https://ielts.idp.com/canada/prepare/article-ielts-and-cefr-levels",
				accessed: "26 December 2026"
			})
		},
		{
			id: "dsm5",
			...harvard({
				lead: "American Psychiatric Association (2013)",
				title: "Diagnostic and Statistical Manual of Mental Disorders, Fifth Edition (DSM-5)",
				rest: ". Arlington, VA: American Psychiatric Publishing",
				url: "https://doi.org/10.1176/appi.books.9780890425596",
				accessed: "15 December 2026"
			})
		},
		{
			id: "rello2017",
			...harvard({
				lead: "Rello, L. and Bigham, J.P. (2017) ‘Good background colors for readers: a study of people with and without dyslexia’, in",
				title: "Proceedings of the 19th International ACM SIGACCESS Conference on Computers and Accessibility (ASSETS ’17)",
				rest: ". New York: ACM, pp. 72–80",
				url: "https://doi.org/10.1145/3132525.3132546",
				accessed: "16 December 2026"
			})
		},
		{
			id: "coga",
			...harvard({
				lead: "W3C (2021)",
				title: "Making Content Usable for People with Cognitive and Learning Disabilities",
				rest: ". W3C Working Group Note",
				url: "https://www.w3.org/TR/coga-usable/"
			})
		},
		{
			id: "wai-events",
			...harvard({
				lead: "W3C Web Accessibility Initiative (2022)",
				title: "Making Events Accessible: Checklist for meetings, conferences, training, and presentations that are remote/virtual, in-person, or hybrid",
				url: "https://www.w3.org/WAI/teach-advocate/accessible-presentations/",
				accessed: "25 December 2026"
			})
		},
		{
			id: "otermans2026",
			...harvard({
				lead: "Otermans, P.C.J., Seon, J., Cooper, E.E., Roomi, A., Baines, S. and Aditya, D. (2026) ‘How do adults with neurodevelopmental disorders prefer information being presented?’,",
				title: "Educational Media International",
				rest: ", 63(1), pp. 6–27",
				url: "https://doi.org/10.1080/09523987.2025.2544118",
				accessed: "16 December 2026"
			})
		},
		{
			id: "govuk2014",
			...harvard({
				lead: "Vincent, S. (2014) ‘Sentence length: why 25 words is our limit’,",
				title: "Inside GOV.UK",
				rest: ", 4 August",
				url: "https://insidegovuk.blog.gov.uk/2014/08/04/sentence-length-why-25-words-is-our-limit/",
				accessed: "26 December 2026"
			})
		},
		{
			id: "ukaaf2023",
			...harvard({
				lead: "UK Association for Accessible Formats (2023)",
				title: "Creating clear print and large print documents",
				url: "https://www.ukaaf.org/wp-content/uploads/2024/12/G003-UKAAF-Creating-clear-print-and-large-print-documents-v4.pdf",
				accessed: "26 December 2026"
			})
		},
		{
			id: "littlemore2011",
			...harvard({
				lead: "Littlemore, J., Chen, P.T., Koester, A. and Barnden, J. (2011) ‘Difficulties in metaphor comprehension faced by international students whose first language is not English’,",
				title: "Applied Linguistics",
				rest: ", 32(4), pp. 408–429",
				url: "https://doi.org/10.1093/applin/amr009",
				accessed: "26 December 2026"
			})
		},
		{
			id: "debevc2015",
			...harvard({
				lead: "Debevc, M., Milošević, D. and Kožuh, I. (2015) ‘A comparison of comprehension processes in sign language interpreter videos with or without captions’,",
				title: "PLoS ONE",
				rest: ", 10(5), e0127577",
				url: "https://doi.org/10.1371/journal.pone.0127577",
				accessed: "30 December 2026"
			})
		},
		{
			id: "dye2014",
			...harvard({
				lead: "Dye, M.W.G. and Hauser, P.C. (2014) ‘Sustained attention, selective attention and cognitive control in deaf and hearing children’,",
				title: "Hearing Research",
				rest: ", 309, pp. 94–102",
				url: "https://doi.org/10.1016/j.heares.2013.12.001",
				accessed: "30 December 2026"
			})
		},
		{
			id: "gallego2016",
			...harvard({
				lead: "Gallego, C., Martín-Aragoneses, M.T., López-Higes, R. and Pisón, G. (2016) ‘Semantic and syntactic reading comprehension strategies used by deaf children with early and late cochlear implantation’,",
				title: "Research in Developmental Disabilities",
				rest: ", 49–50, pp. 153–170",
				url: "https://doi.org/10.1016/j.ridd.2015.11.020",
				accessed: "30 December 2026"
			})
		},
		{
			id: "gernsbacher2015",
			...harvard({
				lead: "Gernsbacher, M.A. (2015) ‘Video captions benefit everyone’,",
				title: "Policy Insights from the Behavioral and Brain Sciences",
				rest: ", 2(1), pp. 195–202",
				url: "https://doi.org/10.1177/2372732215602130",
				accessed: "30 December 2026"
			})
		},
		{
			id: "johnson2024",
			...harvard({
				lead: "Johnson, E.M. and Healy, E.W. (2024) ‘The optimal speech-to-background ratio for balancing speech recognition with environmental sound recognition’,",
				title: "Ear and Hearing",
				rest: ", 45(6), pp. 1444–1460",
				url: "https://doi.org/10.1097/AUD.0000000000001532",
				accessed: "30 December 2026"
			})
		},
		{
			id: "kushalnagar2018",
			...harvard({
				lead: "Kushalnagar, P., Smith, S., Hopper, M., Ryan, C., Rinkevich, M. and Kushalnagar, R. (2018) ‘Making cancer health text on the internet easier to read for deaf people who use American Sign Language’,",
				title: "Journal of Cancer Education",
				rest: ", 33(1), pp. 134–140",
				url: "https://doi.org/10.1007/s13187-016-1059-5",
				accessed: "30 December 2026"
			})
		},
		{
			id: "ning2026",
			...harvard({
				lead: "Ning, R., Marsja, E. and Holmer, E. (2026) ‘Poorer sentence reading comprehension with increased reliance on working memory in adults with hearing loss’,",
				title: "Journal of Speech, Language, and Hearing Research",
				rest: ", 69(2), pp. 807–824",
				url: "https://doi.org/10.1044/2025_JSLHR-25-00187",
				accessed: "30 December 2026"
			})
		},
		{
			id: "proksch2002",
			...harvard({
				lead: "Proksch, J. and Bavelier, D. (2002) ‘Changes in the spatial distribution of visual attention after early deafness’,",
				title: "Journal of Cognitive Neuroscience",
				rest: ", 14(5), pp. 687–701",
				url: "https://doi.org/10.1162/08989290260138591",
				accessed: "30 December 2026"
			})
		},
		{
			id: "ricketts2026",
			...harvard({
				lead: "Ricketts, T.A., Krivoshey, R., Santos-Garrido, J., Huang, H. and Picou, E.M. (2026) ‘How speaker configuration of recorded media affects subjective ratings for listeners with and without hearing loss’,",
				title: "Journal of Speech, Language, and Hearing Research",
				rest: ", 69(8), pp. 3963–3976",
				url: "https://doi.org/10.1044/2026_JSLHR-25-00127",
				accessed: "30 December 2026"
			})
		},
		{
			id: "stinson2009",
			...harvard({
				lead: "Stinson, M.S., Elliot, L.B., Kelly, R.R. and Liu, Y. (2009) ‘Deaf and hard-of-hearing students’ memory of lectures with speech-to-text and interpreting/note taking services’,",
				title: "The Journal of Special Education",
				rest: ", 43(1), pp. 52–64",
				url: "https://doi.org/10.1177/0022466907313453",
				accessed: "30 December 2026"
			})
		},
		{
			id: "tomazin2025",
			...harvard({
				lead: "Tomazin, M.O., Radošević, T. and Hrastinski, I. (2025) ‘Linguistic skills and text reading comprehension in prelingually deaf readers: a systematic review’,",
				title: "Journal of Speech, Language, and Hearing Research",
				rest: ", 68(3), pp. 1277–1310",
				url: "https://doi.org/10.1044/2024_JSLHR-24-00512",
				accessed: "30 December 2026"
			})
		},
		{
			id: "zhu2026",
			...harvard({
				lead: "Zhu, Z., Zhu, C., Zhang, X., Shi, M., Tang, T. and Yao, S. (2026) ‘Quantitative effects of image complexity on learning performance in multimedia instructional interfaces for deaf and hard-of-hearing children’,",
				title: "International Journal of Human–Computer Interaction",
				rest: ", advance online publication",
				url: "https://doi.org/10.1080/10447318.2026.2718629",
				accessed: "30 December 2026"
			})
		},
		{
			id: "microsoft-checker",
			...harvard({
				lead: "Microsoft (2026)",
				title: "Rules for the Accessibility Checker",
				url: "https://support.microsoft.com/en-gb/accessibility/office-accessibility/rules-for-the-accessibility-checker",
				accessed: "31 December 2026"
			})
		}
	];
	// engine/src/presets.ts
	/** What each audience is assumed to read: words in a sentence, and years of schooling. Sources and reasons are in the README. */
	var AUDIENCES = [
		{
			id: "primary",
			audience: "Primary school",
			words: 10,
			years: 6
		},
		{
			id: "secondary",
			audience: "Secondary school",
			words: 15,
			years: 9
		},
		{
			id: "university",
			audience: "University",
			words: 25,
			years: 13
		},
		{
			id: "work",
			audience: "Work",
			words: 20,
			years: 9
		}
	];
	/** The audience picked first when a need is chosen. The app was first made for lectures. */
	var FIRST_AUDIENCE = "university";
	/** The changes the audience's limits belong to. */
	var LANGUAGE = ["long-sentences", "reading-level"];
	/** Useful to anyone, or set by the person or the need: a background colour does nothing until there is one. */
	var ALWAYS = [
		"leftover-text",
		"hidden-text",
		"section-names",
		"background-colour"
	];
	/** The changes that are on: every WCAG check, and the ones `wanted` picks. */
	var on$1 = (wanted) => Object.fromEntries(LEVELS.map((level) => [level, checksAt(level).filter((c) => c.standard === "wcag" || wanted(c)).map((c) => c.id)]));
	var these = (...ids) => ({
		on: on$1((c) => [...ALWAYS, ...ids].includes(c.id)),
		lists: [.../* @__PURE__ */ new Set([...ALWAYS, ...ids])]
	});
	var everything = CHECKS.map((c) => c.id);
	var forNeed = (id, need, helps, description) => AUDIENCES.map((a) => ({
		...these(...CHECKS.filter((c) => c.helps.includes(helps)).map((c) => c.id), ...LANGUAGE),
		id: `${id}-${a.id}`,
		need,
		audience: a.audience,
		first: a.id === FIRST_AUDIENCE,
		description,
		note: `Lists sentences of more than ${a.words} words, and slides that need more than ${a.years} years of schooling to read.`,
		settings: {
			longSentenceWords: a.words,
			readingLimit: String(a.years),
			backgroundColour: id
		}
	}));
	var PRESETS = [
		{
			id: "recommended",
			need: "Anyone",
			audience: "",
			first: true,
			note: "",
			settings: {},
			description: "The changes EverySlide suggests for most presentations. Use this when you do not know your audience.",
			on: on$1((c) => c.defaultOn),
			lists: everything
		},
		...forNeed("dyslexia", "Dyslexia", "dyslexic", "Uses a clear font, larger text, more line spacing and a yellow background. Removes italics, underlining and capitals, and turns long paragraphs into bullet points."),
		...forNeed("autism", "Autism", "autistic", "Softens bright colours, makes backgrounds plain and removes animation and sound effects. Keeps your font, turns long paragraphs into bullet points and lists figures of speech. Gives slides a white background. Brand colours may change."),
		...forNeed("adhd", "ADHD", "adhd", "Removes animation and sound effects. Adds an overview slide at the start and a number on every slide. Keeps your font, turns long paragraphs into bullet points and lists busy slides. Gives slides a blue background."),
		{
			id: "low-vision",
			need: "Low vision",
			audience: "",
			first: true,
			note: "",
			settings: { minimumPointSize: 32 },
			description: "Raises body text to at least 32 pt where it fits, in a clear font with more line spacing. Makes backgrounds plain, and removes italics, underlining and capitals. Adds prompts to the speaker notes to describe pictures aloud.",
			...these("dyslexia-font", "larger-text", "line-spacing", "left-aligned", "bold-emphasis", "no-capitals", "plain-backgrounds", "pattern-fills", "text-contrast", "non-text-contrast", "text-pictures", "panel-colour", "speaking-prompts")
		},
		{
			id: "deaf-hard-of-hearing",
			need: "Deaf and hard of hearing",
			audience: "",
			first: true,
			note: "",
			settings: {},
			description: "Removes animation and sound effects. Lists videos and sounds, so you can check their captions and transcripts. Also lists slides with no speaker notes, busy slides, long sentences and slides that may be hard to read. Keeps your font and text size.",
			...these("reduce-motion", "sound-effects", "busy-slides", "long-sentences", "reading-level", "speaker-notes", "captions", "media-alternatives")
		},
		{
			id: "international-students",
			need: "English as a Second Language",
			audience: "",
			first: true,
			note: "",
			settings: {
				longSentenceWords: 20,
				readingLimit: "ielts-b2"
			},
			description: "Lists figures of speech, sentences of more than 20 words and slides that may be hard to read at IELTS 5.5 to 6.5. Keeps your design, and turns long paragraphs into bullet points.",
			...these("figurative-language", "long-sentences", "reading-level", "paragraph-bullets")
		},
		{
			id: "accessibility",
			need: "Accessibility only",
			audience: "",
			first: true,
			note: "",
			settings: {},
			description: "Fixes accessibility problems, such as contrast and reading order. Keeps your fonts, text sizes and backgrounds. Adds prompts to the speaker notes to describe pictures aloud.",
			on: on$1((c) => [
				"hidden-text",
				"section-names",
				"speaking-prompts"
			].includes(c.id)),
			lists: everything
		}
	];
	// ../../node_modules/@xmldom/xmldom/lib/conventions.js
	var require_conventions = /* @__PURE__ */ __commonJSMin(((exports) => {
		/**
		* Ponyfill for `Array.prototype.find` which is only available in ES6 runtimes.
		*
		* Works with anything that has a `length` property and index access properties,
		* including NodeList.
		*
		* @param {T[] | { length: number; [number]: T }} list
		* @param {function (item: T, index: number, list:T[]):boolean} predicate
		* @param {Partial<Pick<ArrayConstructor['prototype'], 'find'>>?} ac
		* Allows injecting a custom implementation in tests (`Array.prototype` by default).
		* @returns {T | undefined}
		* @template {unknown} T
		* @see https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/find
		* @see https://tc39.es/ecma262/multipage/indexed-collections.html#sec-array.prototype.find
		*/
		function find(list, predicate, ac) {
			if (ac === void 0) ac = Array.prototype;
			if (list && typeof ac.find === "function") return ac.find.call(list, predicate);
			for (var i = 0; i < list.length; i++) if (hasOwn(list, i)) {
				var item = list[i];
				if (predicate.call(void 0, item, i, list)) return item;
			}
		}
		/**
		* "Shallow freezes" an object to render it immutable.
		* Uses `Object.freeze` if available,
		* otherwise the immutability is only in the type.
		*
		* Is used to create "enum like" objects.
		*
		* If `Object.getOwnPropertyDescriptors` is available,
		* a new object with all properties of object but without any prototype is created and returned
		* after freezing it.
		*
		* @param {T} object
		* The object to freeze.
		* @param {Pick<ObjectConstructor, 'create' | 'freeze' | 'getOwnPropertyDescriptors'>} [oc=Object]
		* `Object` by default,
		* allows to inject custom object constructor for tests.
		* @returns {Readonly<T>}
		* @template {Object} T
		* @see https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze
		* @prettierignore
		*/
		function freeze(object, oc) {
			if (oc === void 0) oc = Object;
			if (oc && typeof oc.getOwnPropertyDescriptors === "function") object = oc.create(null, oc.getOwnPropertyDescriptors(object));
			return oc && typeof oc.freeze === "function" ? oc.freeze(object) : object;
		}
		/**
		* Implementation for `Object.hasOwn` but ES5 compatible.
		*
		* @param {any} object
		* @param {string | number} key
		* @returns {boolean}
		*/
		function hasOwn(object, key) {
			return Object.prototype.hasOwnProperty.call(object, key);
		}
		/**
		* Since xmldom can not rely on `Object.assign`,
		* it uses/provides a simplified version that is sufficient for its needs.
		*
		* @param {Object} target
		* @param {Object | null | undefined} source
		* @returns {Object}
		* The target with the merged/overridden properties.
		* @throws {TypeError}
		* If target is not an object.
		* @see https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/assign
		* @see https://tc39.es/ecma262/multipage/fundamental-objects.html#sec-object.assign
		*/
		function assign(target, source) {
			if (target === null || typeof target !== "object") throw new TypeError("target is not an object");
			for (var key in source) if (hasOwn(source, key)) target[key] = source[key];
			return target;
		}
		/**
		* A number of attributes are boolean attributes.
		* The presence of a boolean attribute on an element represents the `true` value,
		* and the absence of the attribute represents the `false` value.
		*
		* If the attribute is present, its value must either be the empty string, or a value that is
		* an ASCII case-insensitive match for the attribute's canonical name,
		* with no leading or trailing whitespace.
		*
		* Note: The values `"true"` and `"false"` are not allowed on boolean attributes.
		* To represent a `false` value, the attribute has to be omitted altogether.
		*
		* @see https://html.spec.whatwg.org/#boolean-attributes
		* @see https://html.spec.whatwg.org/#attributes-3
		*/
		var HTML_BOOLEAN_ATTRIBUTES = freeze({
			allowfullscreen: true,
			async: true,
			autofocus: true,
			autoplay: true,
			checked: true,
			controls: true,
			default: true,
			defer: true,
			disabled: true,
			formnovalidate: true,
			hidden: true,
			ismap: true,
			itemscope: true,
			loop: true,
			multiple: true,
			muted: true,
			nomodule: true,
			novalidate: true,
			open: true,
			playsinline: true,
			readonly: true,
			required: true,
			reversed: true,
			selected: true
		});
		/**
		* Check if `name` is matching one of the HTML boolean attribute names.
		* This method doesn't check if such attributes are allowed in the context of the current
		* document/parsing.
		*
		* @param {string} name
		* @returns {boolean}
		* @see {@link HTML_BOOLEAN_ATTRIBUTES}
		* @see https://html.spec.whatwg.org/#boolean-attributes
		* @see https://html.spec.whatwg.org/#attributes-3
		*/
		function isHTMLBooleanAttribute(name) {
			return hasOwn(HTML_BOOLEAN_ATTRIBUTES, name.toLowerCase());
		}
		/**
		* Void elements only have a start tag; end tags must not be specified for void elements.
		* These elements should be written as self-closing like this: `<area />`.
		* This should not be confused with optional tags that HTML allows to omit the end tag for
		* (like `li`, `tr` and others), which can have content after them,
		* so they can not be written as self-closing.
		* xmldom does not have any logic for optional end tags cases,
		* and will report them as a warning.
		* Content that would go into the unopened element,
		* will instead be added as a sibling text node.
		*
		* @type {Readonly<{
		* 	area: boolean;
		* 	col: boolean;
		* 	img: boolean;
		* 	wbr: boolean;
		* 	link: boolean;
		* 	hr: boolean;
		* 	source: boolean;
		* 	br: boolean;
		* 	input: boolean;
		* 	param: boolean;
		* 	meta: boolean;
		* 	embed: boolean;
		* 	track: boolean;
		* 	base: boolean;
		* }>}
		* @see https://html.spec.whatwg.org/#void-elements
		* @see https://html.spec.whatwg.org/#optional-tags
		*/
		var HTML_VOID_ELEMENTS = freeze({
			area: true,
			base: true,
			br: true,
			col: true,
			embed: true,
			hr: true,
			img: true,
			input: true,
			link: true,
			meta: true,
			param: true,
			source: true,
			track: true,
			wbr: true
		});
		/**
		* Check if `tagName` is matching one of the HTML void element names.
		* This method doesn't check if such tags are allowed in the context of the current
		* document/parsing.
		*
		* @param {string} tagName
		* @returns {boolean}
		* @see {@link HTML_VOID_ELEMENTS}
		* @see https://html.spec.whatwg.org/#void-elements
		*/
		function isHTMLVoidElement(tagName) {
			return hasOwn(HTML_VOID_ELEMENTS, tagName.toLowerCase());
		}
		/**
		* Tag names that are raw text elements according to HTML spec.
		* The value denotes whether they are escapable or not.
		*
		* @see {@link isHTMLEscapableRawTextElement}
		* @see {@link isHTMLRawTextElement}
		* @see https://html.spec.whatwg.org/#raw-text-elements
		* @see https://html.spec.whatwg.org/#escapable-raw-text-elements
		*/
		var HTML_RAW_TEXT_ELEMENTS = freeze({
			script: false,
			style: false,
			textarea: true,
			title: true
		});
		/**
		* Check if `tagName` is matching one of the HTML raw text element names.
		* This method doesn't check if such tags are allowed in the context of the current
		* document/parsing.
		*
		* @param {string} tagName
		* @returns {boolean}
		* @see {@link isHTMLEscapableRawTextElement}
		* @see {@link HTML_RAW_TEXT_ELEMENTS}
		* @see https://html.spec.whatwg.org/#raw-text-elements
		* @see https://html.spec.whatwg.org/#escapable-raw-text-elements
		*/
		function isHTMLRawTextElement(tagName) {
			var key = tagName.toLowerCase();
			return hasOwn(HTML_RAW_TEXT_ELEMENTS, key) && !HTML_RAW_TEXT_ELEMENTS[key];
		}
		/**
		* Check if `tagName` is matching one of the HTML escapable raw text element names.
		* This method doesn't check if such tags are allowed in the context of the current
		* document/parsing.
		*
		* @param {string} tagName
		* @returns {boolean}
		* @see {@link isHTMLRawTextElement}
		* @see {@link HTML_RAW_TEXT_ELEMENTS}
		* @see https://html.spec.whatwg.org/#raw-text-elements
		* @see https://html.spec.whatwg.org/#escapable-raw-text-elements
		*/
		function isHTMLEscapableRawTextElement(tagName) {
			var key = tagName.toLowerCase();
			return hasOwn(HTML_RAW_TEXT_ELEMENTS, key) && HTML_RAW_TEXT_ELEMENTS[key];
		}
		/**
		* Only returns true if `value` matches MIME_TYPE.HTML, which indicates an HTML document.
		*
		* @param {string} mimeType
		* @returns {mimeType is 'text/html'}
		* @see https://www.iana.org/assignments/media-types/text/html
		* @see https://en.wikipedia.org/wiki/HTML
		* @see https://developer.mozilla.org/en-US/docs/Web/API/DOMParser/parseFromString
		* @see https://html.spec.whatwg.org/multipage/dynamic-markup-insertion.html#dom-domparser-parsefromstring
		*/
		function isHTMLMimeType(mimeType) {
			return mimeType === MIME_TYPE.HTML;
		}
		/**
		* For both the `text/html` and the `application/xhtml+xml` namespace the spec defines that the
		* HTML namespace is provided as the default.
		*
		* @param {string} mimeType
		* @returns {boolean}
		* @see https://dom.spec.whatwg.org/#dom-document-createelement
		* @see https://dom.spec.whatwg.org/#dom-domimplementation-createdocument
		* @see https://dom.spec.whatwg.org/#dom-domimplementation-createhtmldocument
		*/
		function hasDefaultHTMLNamespace(mimeType) {
			return isHTMLMimeType(mimeType) || mimeType === MIME_TYPE.XML_XHTML_APPLICATION;
		}
		/**
		* All mime types that are allowed as input to `DOMParser.parseFromString`
		*
		* @see https://developer.mozilla.org/en-US/docs/Web/API/DOMParser/parseFromString#Argument02
		*      MDN
		* @see https://html.spec.whatwg.org/multipage/dynamic-markup-insertion.html#domparsersupportedtype
		*      WHATWG HTML Spec
		* @see {@link DOMParser.prototype.parseFromString}
		*/
		var MIME_TYPE = freeze({
			/**
			* `text/html`, the only mime type that triggers treating an XML document as HTML.
			*
			* @see https://www.iana.org/assignments/media-types/text/html IANA MimeType registration
			* @see https://en.wikipedia.org/wiki/HTML Wikipedia
			* @see https://developer.mozilla.org/en-US/docs/Web/API/DOMParser/parseFromString MDN
			* @see https://html.spec.whatwg.org/multipage/dynamic-markup-insertion.html#dom-domparser-parsefromstring
			*      WHATWG HTML Spec
			*/
			HTML: "text/html",
			/**
			* `application/xml`, the standard mime type for XML documents.
			*
			* @see https://www.iana.org/assignments/media-types/application/xml IANA MimeType
			*      registration
			* @see https://tools.ietf.org/html/rfc7303#section-9.1 RFC 7303
			* @see https://en.wikipedia.org/wiki/XML_and_MIME Wikipedia
			*/
			XML_APPLICATION: "application/xml",
			/**
			* `text/xml`, an alias for `application/xml`.
			*
			* @see https://tools.ietf.org/html/rfc7303#section-9.2 RFC 7303
			* @see https://www.iana.org/assignments/media-types/text/xml IANA MimeType registration
			* @see https://en.wikipedia.org/wiki/XML_and_MIME Wikipedia
			*/
			XML_TEXT: "text/xml",
			/**
			* `application/xhtml+xml`, indicates an XML document that has the default HTML namespace,
			* but is parsed as an XML document.
			*
			* @see https://www.iana.org/assignments/media-types/application/xhtml+xml IANA MimeType
			*      registration
			* @see https://dom.spec.whatwg.org/#dom-domimplementation-createdocument WHATWG DOM Spec
			* @see https://en.wikipedia.org/wiki/XHTML Wikipedia
			*/
			XML_XHTML_APPLICATION: "application/xhtml+xml",
			/**
			* `image/svg+xml`,
			*
			* @see https://www.iana.org/assignments/media-types/image/svg+xml IANA MimeType registration
			* @see https://www.w3.org/TR/SVG11/ W3C SVG 1.1
			* @see https://en.wikipedia.org/wiki/Scalable_Vector_Graphics Wikipedia
			*/
			XML_SVG_IMAGE: "image/svg+xml"
		});
		/**
		* @typedef {'application/xhtml+xml' | 'application/xml' | 'image/svg+xml' | 'text/html' | 'text/xml'}
		* MimeType
		*/
		/**
		* @type {MimeType[]}
		* @private
		* Basically `Object.values`, which is not available in ES5.
		*/
		var _MIME_TYPES = Object.keys(MIME_TYPE).map(function(key) {
			return MIME_TYPE[key];
		});
		/**
		* Only returns true if `mimeType` is one of the allowed values for
		* `DOMParser.parseFromString`.
		*
		* @param {string} mimeType
		* @returns {mimeType is 'application/xhtml+xml' | 'application/xml' | 'image/svg+xml' |  'text/html' | 'text/xml'}
		*
		*/
		function isValidMimeType(mimeType) {
			return _MIME_TYPES.indexOf(mimeType) > -1;
		}
		/**
		* Namespaces that are used in this code base.
		*
		* @see http://www.w3.org/TR/REC-xml-names
		*/
		var NAMESPACE = freeze({
			/**
			* The XHTML namespace.
			*
			* @see http://www.w3.org/1999/xhtml
			*/
			HTML: "http://www.w3.org/1999/xhtml",
			/**
			* The SVG namespace.
			*
			* @see http://www.w3.org/2000/svg
			*/
			SVG: "http://www.w3.org/2000/svg",
			/**
			* The `xml:` namespace.
			*
			* @see http://www.w3.org/XML/1998/namespace
			*/
			XML: "http://www.w3.org/XML/1998/namespace",
			/**
			* The `xmlns:` namespace.
			*
			* @see https://www.w3.org/2000/xmlns/
			*/
			XMLNS: "http://www.w3.org/2000/xmlns/"
		});
		exports.assign = assign;
		exports.find = find;
		exports.freeze = freeze;
		exports.HTML_BOOLEAN_ATTRIBUTES = HTML_BOOLEAN_ATTRIBUTES;
		exports.HTML_RAW_TEXT_ELEMENTS = HTML_RAW_TEXT_ELEMENTS;
		exports.HTML_VOID_ELEMENTS = HTML_VOID_ELEMENTS;
		exports.hasDefaultHTMLNamespace = hasDefaultHTMLNamespace;
		exports.hasOwn = hasOwn;
		exports.isHTMLBooleanAttribute = isHTMLBooleanAttribute;
		exports.isHTMLRawTextElement = isHTMLRawTextElement;
		exports.isHTMLEscapableRawTextElement = isHTMLEscapableRawTextElement;
		exports.isHTMLMimeType = isHTMLMimeType;
		exports.isHTMLVoidElement = isHTMLVoidElement;
		exports.isValidMimeType = isValidMimeType;
		exports.MIME_TYPE = MIME_TYPE;
		exports.NAMESPACE = NAMESPACE;
	}));
	// ../../node_modules/@xmldom/xmldom/lib/errors.js
	var require_errors = /* @__PURE__ */ __commonJSMin(((exports) => {
		var conventions = require_conventions();
		function extendError(constructor, writableName) {
			constructor.prototype = Object.create(Error.prototype, {
				constructor: { value: constructor },
				name: {
					value: constructor.name,
					enumerable: true,
					writable: writableName
				}
			});
		}
		var DOMExceptionName = conventions.freeze({
			/**
			* the default value as defined by the spec
			*/
			Error: "Error",
			/**
			* @deprecated
			* Use RangeError instead.
			*/
			IndexSizeError: "IndexSizeError",
			/**
			* @deprecated
			* Just to match the related static code, not part of the spec.
			*/
			DomstringSizeError: "DomstringSizeError",
			HierarchyRequestError: "HierarchyRequestError",
			WrongDocumentError: "WrongDocumentError",
			InvalidCharacterError: "InvalidCharacterError",
			/**
			* @deprecated
			* Just to match the related static code, not part of the spec.
			*/
			NoDataAllowedError: "NoDataAllowedError",
			NoModificationAllowedError: "NoModificationAllowedError",
			NotFoundError: "NotFoundError",
			NotSupportedError: "NotSupportedError",
			InUseAttributeError: "InUseAttributeError",
			InvalidStateError: "InvalidStateError",
			SyntaxError: "SyntaxError",
			InvalidModificationError: "InvalidModificationError",
			NamespaceError: "NamespaceError",
			/**
			* @deprecated
			* Use TypeError for invalid arguments,
			* "NotSupportedError" DOMException for unsupported operations,
			* and "NotAllowedError" DOMException for denied requests instead.
			*/
			InvalidAccessError: "InvalidAccessError",
			/**
			* @deprecated
			* Just to match the related static code, not part of the spec.
			*/
			ValidationError: "ValidationError",
			/**
			* @deprecated
			* Use TypeError instead.
			*/
			TypeMismatchError: "TypeMismatchError",
			SecurityError: "SecurityError",
			NetworkError: "NetworkError",
			AbortError: "AbortError",
			/**
			* @deprecated
			* Just to match the related static code, not part of the spec.
			*/
			URLMismatchError: "URLMismatchError",
			QuotaExceededError: "QuotaExceededError",
			TimeoutError: "TimeoutError",
			InvalidNodeTypeError: "InvalidNodeTypeError",
			DataCloneError: "DataCloneError",
			EncodingError: "EncodingError",
			NotReadableError: "NotReadableError",
			UnknownError: "UnknownError",
			ConstraintError: "ConstraintError",
			DataError: "DataError",
			TransactionInactiveError: "TransactionInactiveError",
			ReadOnlyError: "ReadOnlyError",
			VersionError: "VersionError",
			OperationError: "OperationError",
			NotAllowedError: "NotAllowedError",
			OptOutError: "OptOutError"
		});
		var DOMExceptionNames = Object.keys(DOMExceptionName);
		function isValidDomExceptionCode(value) {
			return typeof value === "number" && value >= 1 && value <= 25;
		}
		function endsWithError(value) {
			return typeof value === "string" && value.substring(value.length - DOMExceptionName.Error.length) === DOMExceptionName.Error;
		}
		/**
		* DOM operations only raise exceptions in "exceptional" circumstances, i.e., when an operation
		* is impossible to perform (either for logical reasons, because data is lost, or because the
		* implementation has become unstable). In general, DOM methods return specific error values in
		* ordinary processing situations, such as out-of-bound errors when using NodeList.
		*
		* Implementations should raise other exceptions under other circumstances. For example,
		* implementations should raise an implementation-dependent exception if a null argument is
		* passed when null was not expected.
		*
		* This implementation supports the following usages:
		* 1. according to the living standard (both arguments are optional):
		* ```
		* new DOMException("message (can be empty)", DOMExceptionNames.HierarchyRequestError)
		* ```
		* 2. according to previous xmldom implementation (only the first argument is required):
		* ```
		* new DOMException(DOMException.HIERARCHY_REQUEST_ERR, "optional message")
		* ```
		* both result in the proper name being set.
		*
		* @class DOMException
		* @param {number | string} messageOrCode
		* The reason why an operation is not acceptable.
		* If it is a number, it is used to determine the `name`, see
		* {@link https://www.w3.org/TR/DOM-Level-3-Core/core.html#ID-258A00AF ExceptionCode}
		* @param {string | keyof typeof DOMExceptionName | Error} [nameOrMessage]
		* The `name` to use for the error.
		* If `messageOrCode` is a number, this arguments is used as the `message` instead.
		* @augments Error
		* @see https://webidl.spec.whatwg.org/#idl-DOMException
		* @see https://webidl.spec.whatwg.org/#dfn-error-names-table
		* @see https://www.w3.org/TR/DOM-Level-3-Core/core.html#ID-17189187
		* @see http://www.w3.org/TR/2000/REC-DOM-Level-2-Core-20001113/ecma-script-binding.html
		* @see http://www.w3.org/TR/REC-DOM-Level-1/ecma-script-language-binding.html
		*/
		function DOMException(messageOrCode, nameOrMessage) {
			if (isValidDomExceptionCode(messageOrCode)) {
				this.name = DOMExceptionNames[messageOrCode];
				this.message = nameOrMessage || "";
			} else {
				this.message = messageOrCode;
				this.name = endsWithError(nameOrMessage) ? nameOrMessage : DOMExceptionName.Error;
			}
			if (Error.captureStackTrace) Error.captureStackTrace(this, DOMException);
		}
		extendError(DOMException, true);
		Object.defineProperties(DOMException.prototype, { code: {
			enumerable: true,
			get: function() {
				var code = DOMExceptionNames.indexOf(this.name);
				if (isValidDomExceptionCode(code)) return code;
				return 0;
			}
		} });
		var ExceptionCode = {
			INDEX_SIZE_ERR: 1,
			DOMSTRING_SIZE_ERR: 2,
			HIERARCHY_REQUEST_ERR: 3,
			WRONG_DOCUMENT_ERR: 4,
			INVALID_CHARACTER_ERR: 5,
			NO_DATA_ALLOWED_ERR: 6,
			NO_MODIFICATION_ALLOWED_ERR: 7,
			NOT_FOUND_ERR: 8,
			NOT_SUPPORTED_ERR: 9,
			INUSE_ATTRIBUTE_ERR: 10,
			INVALID_STATE_ERR: 11,
			SYNTAX_ERR: 12,
			INVALID_MODIFICATION_ERR: 13,
			NAMESPACE_ERR: 14,
			INVALID_ACCESS_ERR: 15,
			VALIDATION_ERR: 16,
			TYPE_MISMATCH_ERR: 17,
			SECURITY_ERR: 18,
			NETWORK_ERR: 19,
			ABORT_ERR: 20,
			URL_MISMATCH_ERR: 21,
			QUOTA_EXCEEDED_ERR: 22,
			TIMEOUT_ERR: 23,
			INVALID_NODE_TYPE_ERR: 24,
			DATA_CLONE_ERR: 25
		};
		var entries = Object.entries(ExceptionCode);
		for (var i = 0; i < entries.length; i++) {
			var key = entries[i][0];
			DOMException[key] = entries[i][1];
		}
		/**
		* Creates an error that will not be caught by XMLReader aka the SAX parser.
		*
		* @class
		* @param {string} message
		* @param {any} [locator]
		* @param {Error} [cause]
		* The error that caused this one, e.g. a `DOMException` thrown while building the DOM.
		*/
		function ParseError(message, locator, cause) {
			this.message = message;
			this.locator = locator;
			this.cause = cause;
			if (Error.captureStackTrace) Error.captureStackTrace(this, ParseError);
		}
		extendError(ParseError);
		exports.DOMException = DOMException;
		exports.DOMExceptionName = DOMExceptionName;
		exports.ExceptionCode = ExceptionCode;
		exports.ParseError = ParseError;
	}));
	// ../../node_modules/@xmldom/xmldom/lib/grammar.js
	var require_grammar = /* @__PURE__ */ __commonJSMin(((exports) => {
		/**
		* Detects relevant unicode support for regular expressions in the runtime.
		* Should the runtime not accepts the flag `u` or unicode ranges,
		* character classes without unicode handling will be used.
		*
		* @param {typeof RegExp} [RegExpImpl=RegExp]
		* For testing: the RegExp class.
		* @returns {boolean}
		* @see https://node.green/#ES2015-syntax-RegExp--y--and--u--flags
		*/
		function detectUnicodeSupport(RegExpImpl) {
			try {
				if (typeof RegExpImpl !== "function") RegExpImpl = RegExp;
				var match = new RegExpImpl("𝌆", "u").exec("𝌆");
				return !!match && match[0].length === 2;
			} catch (error) {}
			return false;
		}
		var UNICODE_SUPPORT = detectUnicodeSupport();
		/**
		* Removes `[`, `]` and any trailing quantifiers from the source of a RegExp.
		*
		* @param {RegExp} regexp
		*/
		function chars(regexp) {
			if (regexp.source[0] !== "[") throw new Error(regexp + " can not be used with chars");
			return regexp.source.slice(1, regexp.source.lastIndexOf("]"));
		}
		/**
		* Creates a new character list regular expression,
		* by removing `search` from the source of `regexp`.
		*
		* @param {RegExp} regexp
		* @param {string} search
		* The character(s) to remove.
		* @returns {RegExp}
		*/
		function chars_without(regexp, search) {
			if (regexp.source[0] !== "[") throw new Error("/" + regexp.source + "/ can not be used with chars_without");
			if (!search || typeof search !== "string") throw new Error(JSON.stringify(search) + " is not a valid search");
			if (regexp.source.indexOf(search) === -1) throw new Error("\"" + search + "\" is not is /" + regexp.source + "/");
			if (search === "-" && regexp.source.indexOf(search) !== 1) throw new Error("\"" + search + "\" is not at the first postion of /" + regexp.source + "/");
			return new RegExp(regexp.source.replace(search, ""), UNICODE_SUPPORT ? "u" : "");
		}
		/**
		* Combines and Regular expressions correctly by using `RegExp.source`.
		*
		* @param {...(RegExp | string)[]} args
		* @returns {RegExp}
		*/
		function reg(args) {
			var self = this;
			return new RegExp(Array.prototype.slice.call(arguments).map(function(part) {
				var isStr = typeof part === "string";
				if (isStr && self === void 0 && part === "|") throw new Error("use regg instead of reg to wrap expressions with `|`!");
				return isStr ? part : part.source;
			}).join(""), UNICODE_SUPPORT ? "u" : "");
		}
		/**
		* Like `reg` but wraps the expression in `(?:`,`)` to create a non tracking group.
		*
		* @param {...(RegExp | string)[]} args
		* @returns {RegExp}
		*/
		function regg(args) {
			if (arguments.length === 0) throw new Error("no parameters provided");
			return reg.apply(regg, ["(?:"].concat(Array.prototype.slice.call(arguments), [")"]));
		}
		/**
		* A character usually appearing in wrongly converted strings.
		*
		* @type {string}
		* @see https://en.wikipedia.org/wiki/Specials_(Unicode_block)#Replacement_character
		* @see https://nodejs.dev/en/api/v18/buffer/#buffers-and-character-encodings
		* @see https://www.unicode.org/faq/utf_bom.html#BOM
		* @readonly
		*/
		var UNICODE_REPLACEMENT_CHARACTER = "�";
		var Char = /[-\x09\x0A\x0D\x20-\x2C\x2E-\uD7FF\uE000-\uFFFD]/;
		if (UNICODE_SUPPORT) Char = reg("[", chars(Char), "\\u{10000}-\\u{10FFFF}", "]");
		var InvalidChar = new RegExp("[^" + chars(Char) + "]", UNICODE_SUPPORT ? "u" : "");
		var _SChar = /[\x20\x09\x0D\x0A]/;
		var SChar_s = chars(_SChar);
		var S = reg(_SChar, "+");
		var S_OPT = reg(_SChar, "*");
		var NameStartChar = /[:_a-zA-Z\xC0-\xD6\xD8-\xF6\xF8-\u02FF\u0370-\u1FFF\u200C-\u200D\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uF900-\uFDCF\uFDF0-\uFFFD]/;
		if (UNICODE_SUPPORT) NameStartChar = reg("[", chars(NameStartChar), "\\u{10000}-\\u{10FFFF}", "]");
		var NameChar = reg("[", chars(NameStartChar), chars(/[-.0-9\xB7]/), chars(/[\u0300-\u036F\u203F-\u2040]/), "]");
		var Name = reg(NameStartChar, NameChar, "*");
		var Name_exact = reg("^", Name, "$");
		var Nmtoken = reg(NameChar, "+");
		var Reference = regg(reg("&", Name, ";"), "|", regg(/&#[0-9]+;|&#x[0-9a-fA-F]+;/));
		var PEReference = reg("%", Name, ";");
		var EntityValue = regg(reg("\"", regg(/[^%&"]/, "|", PEReference, "|", Reference), "*", "\""), "|", reg("'", regg(/[^%&']/, "|", PEReference, "|", Reference), "*", "'"));
		var AttValue = regg("\"", regg(/[^<&"]/, "|", Reference), "*", "\"", "|", "'", regg(/[^<&']/, "|", Reference), "*", "'");
		var NCName = reg(chars_without(NameStartChar, ":"), chars_without(NameChar, ":"), "*");
		var NCName_exact = reg("^", NCName, "$");
		/**
		https://www.w3.org/TR/xml-names/#ns-qualnames
		
		```
		[7] QName ::= PrefixedName | UnprefixedName
		=== (NCName ':' NCName) | NCName
		=== NCName (':' NCName)?
		[8] PrefixedName ::= Prefix ':' LocalPart
		=== NCName ':' NCName
		[9] UnprefixedName ::= LocalPart
		=== NCName
		[10] Prefix ::= NCName
		[11] LocalPart ::= NCName
		```
		*/
		var QName = reg(NCName, regg(":", NCName), "?");
		var QName_exact = reg("^", QName, "$");
		var QName_group = reg("(", QName, ")");
		var SystemLiteral = regg(/"[^"]*"|'[^']*'/);
		var PI = reg(/^<\?/, "(", Name, ")", regg(S, "(?!", _SChar, ")(", Char, "*?)"), "?", /\?>/);
		var PubidChar = /[\x20\x0D\x0Aa-zA-Z0-9-'()+,./:=?;!*#@$_%]/;
		var PubidLiteral = regg("\"", PubidChar, "*\"", "|", "'", chars_without(PubidChar, "'"), "*'");
		var COMMENT_START = "<!--";
		var COMMENT_END = "-->";
		var Comment = reg(COMMENT_START, regg(chars_without(Char, "-"), "|", reg("-", chars_without(Char, "-"))), "*", COMMENT_END);
		var PCDATA = "#PCDATA";
		var contentspec = regg("EMPTY", "|", "ANY", "|", regg(reg(/\(/, S_OPT, PCDATA, regg(S_OPT, /\|/, S_OPT, QName), "*", S_OPT, /\)\*/), "|", reg(/\(/, S_OPT, PCDATA, S_OPT, /\)/)), "|", reg(/\([^>]+\)/, /[?*+]?/));
		var elementdecl = reg("<!ELEMENT", S, regg(QName, "|", PEReference), S, regg(contentspec, "|", PEReference), S_OPT, ">");
		var AttlistDecl = reg("<!ATTLIST", S, Name, regg(S, Name, S, regg(/CDATA|ID|IDREF|IDREFS|ENTITY|ENTITIES|NMTOKEN|NMTOKENS/, "|", regg(reg("NOTATION", S, /\(/, S_OPT, Name, regg(S_OPT, /\|/, S_OPT, Name), "*", S_OPT, /\)/), "|", reg(/\(/, S_OPT, Nmtoken, regg(S_OPT, /\|/, S_OPT, Nmtoken), "*", S_OPT, /\)/))), S, regg(/#REQUIRED|#IMPLIED/, "|", regg(regg("#FIXED", S), "?", AttValue))), "*", S_OPT, ">");
		var ABOUT_LEGACY_COMPAT = "about:legacy-compat";
		var ABOUT_LEGACY_COMPAT_SystemLiteral = regg("\"" + ABOUT_LEGACY_COMPAT + "\"", "|", "'" + ABOUT_LEGACY_COMPAT + "'");
		var SYSTEM = "SYSTEM";
		var PUBLIC = "PUBLIC";
		var ExternalID = regg(regg(SYSTEM, S, SystemLiteral), "|", regg(PUBLIC, S, PubidLiteral, S, SystemLiteral));
		var ExternalID_match = reg("^", regg(regg(SYSTEM, S, "(?<SystemLiteralOnly>", SystemLiteral, ")"), "|", regg(PUBLIC, S, "(?<PubidLiteral>", PubidLiteral, ")", S, "(?<SystemLiteral>", SystemLiteral, ")")));
		var PubidLiteral_match = reg("^", PubidLiteral, "$");
		var SystemLiteral_match = reg("^", SystemLiteral, "$");
		var EntityDef = regg(EntityValue, "|", regg(ExternalID, regg(S, "NDATA", S, Name), "?"));
		var ENTITY_DECL_START = "<!ENTITY";
		var EntityDecl = regg(reg(ENTITY_DECL_START, S, Name, S, EntityDef, S_OPT, ">"), "|", reg(ENTITY_DECL_START, S, "%", S, Name, S, regg(EntityValue, "|", ExternalID), S_OPT, ">"));
		var NotationDecl = reg("<!NOTATION", S, Name, S, regg(ExternalID, "|", reg(PUBLIC, S, PubidLiteral)), S_OPT, ">");
		var Eq = reg(S_OPT, "=", S_OPT);
		var VersionNum = /1[.]\d+/;
		var VersionInfo = reg(S, "version", Eq, regg("'", VersionNum, "'", "|", "\"", VersionNum, "\""));
		var EncName = /[A-Za-z][-A-Za-z0-9._]*/;
		var XMLDecl = reg(/^<\?xml/, VersionInfo, regg(S, "encoding", Eq, regg("\"", EncName, "\"", "|", "'", EncName, "'")), "?", regg(S, "standalone", Eq, regg("'", regg("yes", "|", "no"), "'", "|", "\"", regg("yes", "|", "no"), "\"")), "?", S_OPT, /\?>/);
		var DOCTYPE_DECL_START = "<!DOCTYPE";
		var CDATA_START = "<![CDATA[";
		var CDATA_END = "]]>";
		var CDSect = reg(/<!\[CDATA\[/, reg(Char, "*?", /\]\]>/));
		exports.chars = chars;
		exports.chars_without = chars_without;
		exports.detectUnicodeSupport = detectUnicodeSupport;
		exports.reg = reg;
		exports.regg = regg;
		exports.ABOUT_LEGACY_COMPAT = ABOUT_LEGACY_COMPAT;
		exports.ABOUT_LEGACY_COMPAT_SystemLiteral = ABOUT_LEGACY_COMPAT_SystemLiteral;
		exports.AttlistDecl = AttlistDecl;
		exports.CDATA_START = CDATA_START;
		exports.CDATA_END = CDATA_END;
		exports.CDSect = CDSect;
		exports.Char = Char;
		exports.Comment = Comment;
		exports.COMMENT_START = COMMENT_START;
		exports.COMMENT_END = COMMENT_END;
		exports.DOCTYPE_DECL_START = DOCTYPE_DECL_START;
		exports.elementdecl = elementdecl;
		exports.EntityDecl = EntityDecl;
		exports.EntityValue = EntityValue;
		exports.ExternalID = ExternalID;
		exports.ExternalID_match = ExternalID_match;
		exports.Name = Name;
		exports.Name_exact = Name_exact;
		exports.NCName_exact = NCName_exact;
		exports.NotationDecl = NotationDecl;
		exports.Reference = Reference;
		exports.PEReference = PEReference;
		exports.PI = PI;
		exports.PUBLIC = PUBLIC;
		exports.PubidLiteral = PubidLiteral;
		exports.PubidLiteral_match = PubidLiteral_match;
		exports.QName = QName;
		exports.QName_exact = QName_exact;
		exports.QName_group = QName_group;
		exports.S = S;
		exports.SChar_s = SChar_s;
		exports.S_OPT = S_OPT;
		exports.SYSTEM = SYSTEM;
		exports.SystemLiteral = SystemLiteral;
		exports.SystemLiteral_match = SystemLiteral_match;
		exports.InvalidChar = InvalidChar;
		exports.UNICODE_REPLACEMENT_CHARACTER = UNICODE_REPLACEMENT_CHARACTER;
		exports.UNICODE_SUPPORT = UNICODE_SUPPORT;
		exports.XMLDecl = XMLDecl;
	}));
	// ../../node_modules/@xmldom/xmldom/lib/dom.js
	var require_dom = /* @__PURE__ */ __commonJSMin(((exports) => {
		var conventions = require_conventions();
		var find = conventions.find;
		var hasDefaultHTMLNamespace = conventions.hasDefaultHTMLNamespace;
		var hasOwn = conventions.hasOwn;
		var isHTMLMimeType = conventions.isHTMLMimeType;
		var isHTMLRawTextElement = conventions.isHTMLRawTextElement;
		var isHTMLVoidElement = conventions.isHTMLVoidElement;
		var MIME_TYPE = conventions.MIME_TYPE;
		var NAMESPACE = conventions.NAMESPACE;
		/**
		* Private DOM Constructor symbol
		*
		* Internal symbol used for construction of all classes whose constructors should be private.
		* Currently used for checks in `Node`, `Document`, `Element`, `Attr`, `CharacterData`, `Text`, `Comment`,
		* `CDATASection`, `DocumentType`, `Notation`, `Entity`, `EntityReference`, `DocumentFragment`, `ProcessingInstruction`
		* so the constructor can't be used from outside the module.
		*/
		var PDC = Symbol();
		var errors = require_errors();
		var DOMException = errors.DOMException;
		var DOMExceptionName = errors.DOMExceptionName;
		var g = require_grammar();
		/**
		* Checks if the given symbol equals the Private DOM Constructor symbol (PDC)
		* and throws an Illegal constructor exception when the symbols don't match.
		* This ensures that the constructor remains private and can't be used outside this module.
		*/
		function checkSymbol(symbol) {
			if (symbol !== PDC) throw new TypeError("Illegal constructor");
		}
		/**
		* A prerequisite for `[].filter`, to drop elements that are empty.
		*
		* @param {string} input
		* The string to be checked.
		* @returns {boolean}
		* Returns `true` if the input string is not empty, `false` otherwise.
		*/
		function notEmptyString(input) {
			return input !== "";
		}
		/**
		* Splits a string on ASCII whitespace characters (U+0009 TAB, U+000A LF, U+000C FF, U+000D CR,
		* U+0020 SPACE).
		* It follows the definition from the infra specification from WHATWG.
		*
		* @param {string} input
		* The string to be split.
		* @returns {string[]}
		* An array of the split strings. The array can be empty if the input string is empty or only
		* contains whitespace characters.
		* @see {@link https://infra.spec.whatwg.org/#split-on-ascii-whitespace}
		* @see {@link https://infra.spec.whatwg.org/#ascii-whitespace}
		*/
		function splitOnASCIIWhitespace(input) {
			return input ? input.split(/[\t\n\f\r ]+/).filter(notEmptyString) : [];
		}
		/**
		* Adds element as a key to current if it is not already present.
		*
		* @param {Record<string, boolean | undefined>} current
		* The current record object to which the element will be added as a key.
		* The object's keys are string types and values are either boolean or undefined.
		* @param {string} element
		* The string to be added as a key to the current record.
		* @returns {Record<string, boolean | undefined>}
		* The updated record object after the addition of the new element.
		*/
		function orderedSetReducer(current, element) {
			if (!hasOwn(current, element)) current[element] = true;
			return current;
		}
		/**
		* Converts a string into an ordered set by splitting the input on ASCII whitespace and
		* ensuring uniqueness of elements.
		* This follows the definition of an ordered set from the infra specification by WHATWG.
		*
		* @param {string} input
		* The input string to be transformed into an ordered set.
		* @returns {string[]}
		* An array of unique strings obtained from the input, preserving the original order.
		* The array can be empty if the input string is empty or only contains whitespace characters.
		* @see {@link https://infra.spec.whatwg.org/#ordered-set}
		*/
		function toOrderedSet(input) {
			if (!input) return [];
			var list = splitOnASCIIWhitespace(input);
			return Object.keys(list.reduce(orderedSetReducer, {}));
		}
		/**
		* Uses `list.indexOf` to implement a function that behaves like `Array.prototype.includes`.
		* This function is used in environments where `Array.prototype.includes` may not be available.
		*
		* @param {any[]} list
		* The array in which to search for the element.
		* @returns {function(any): boolean}
		* A function that accepts an element and returns a boolean indicating whether the element is
		* included in the provided list.
		*/
		function arrayIncludes(list) {
			return function(element) {
				return list && list.indexOf(element) !== -1;
			};
		}
		/**
		* Validates a qualified name based on the criteria provided in the DOM specification by
		* WHATWG.
		*
		* @param {string} qualifiedName
		* The qualified name to be validated.
		* @throws {DOMException}
		* With code {@link DOMException.INVALID_CHARACTER_ERR} if the qualified name contains an
		* invalid character.
		* @see {@link https://dom.spec.whatwg.org/#validate}
		*/
		function validateQualifiedName(qualifiedName) {
			if (!g.QName_exact.test(qualifiedName)) throw new DOMException(DOMException.INVALID_CHARACTER_ERR, "invalid character in qualified name \"" + qualifiedName + "\"");
		}
		/**
		* Validates a qualified name and the namespace associated with it,
		* based on the criteria provided in the DOM specification by WHATWG.
		*
		* @param {string | null} namespace
		* The namespace to be validated. It can be a string or null.
		* @param {string} qualifiedName
		* The qualified name to be validated.
		* @returns {[namespace: string | null, prefix: string | null, localName: string]}
		* Returns a tuple with the namespace,
		* prefix and local name of the qualified name.
		* @throws {DOMException}
		* Throws a DOMException if the qualified name or the namespace is not valid.
		* @see {@link https://dom.spec.whatwg.org/#validate-and-extract}
		*/
		function validateAndExtract(namespace, qualifiedName) {
			validateQualifiedName(qualifiedName);
			namespace = namespace || null;
			/**
			* @type {string | null}
			*/
			var prefix = null;
			var localName = qualifiedName;
			if (qualifiedName.indexOf(":") >= 0) {
				var splitResult = qualifiedName.split(":");
				prefix = splitResult[0];
				localName = splitResult[1];
			}
			if (prefix !== null && namespace === null) throw new DOMException(DOMException.NAMESPACE_ERR, "prefix is non-null and namespace is null");
			if (prefix === "xml" && namespace !== conventions.NAMESPACE.XML) throw new DOMException(DOMException.NAMESPACE_ERR, "prefix is \"xml\" and namespace is not the XML namespace");
			if ((prefix === "xmlns" || qualifiedName === "xmlns") && namespace !== conventions.NAMESPACE.XMLNS) throw new DOMException(DOMException.NAMESPACE_ERR, "either qualifiedName or prefix is \"xmlns\" and namespace is not the XMLNS namespace");
			if (namespace === conventions.NAMESPACE.XMLNS && prefix !== "xmlns" && qualifiedName !== "xmlns") throw new DOMException(DOMException.NAMESPACE_ERR, "namespace is the XMLNS namespace and neither qualifiedName nor prefix is \"xmlns\"");
			return [
				namespace,
				prefix,
				localName
			];
		}
		/**
		* Copies properties from one object to another.
		* It only copies the object's own (not inherited) properties.
		*
		* @param {Object} src
		* The source object from which properties are copied.
		* @param {Object} dest
		* The destination object to which properties are copied.
		*/
		function copy(src, dest) {
			for (var p in src) if (hasOwn(src, p)) dest[p] = src[p];
		}
		/**
		* Extends a class with the properties and methods of a super class.
		* It uses a form of prototypal inheritance, and establishes the `constructor` property
		* correctly(?).
		*
		* It is not clear to the current maintainers if this implementation is making sense,
		* since it creates an intermediate prototype function,
		* which all properties of `Super` are copied onto using `_copy`.
		*
		* @param {Object} Class
		* The class that is to be extended.
		* @param {Object} Super
		* The super class from which properties and methods are inherited.
		* @private
		*/
		function _extends(Class, Super) {
			var pt = Class.prototype;
			if (!(pt instanceof Super)) {
				function t() {}
				t.prototype = Super.prototype;
				t = new t();
				copy(pt, t);
				Class.prototype = pt = t;
			}
			if (pt.constructor != Class) {
				if (typeof Class != "function") console.error("unknown Class:" + Class);
				pt.constructor = Class;
			}
		}
		var NodeType = {};
		var ELEMENT_NODE = NodeType.ELEMENT_NODE = 1;
		var ATTRIBUTE_NODE = NodeType.ATTRIBUTE_NODE = 2;
		var TEXT_NODE = NodeType.TEXT_NODE = 3;
		var CDATA_SECTION_NODE = NodeType.CDATA_SECTION_NODE = 4;
		var ENTITY_REFERENCE_NODE = NodeType.ENTITY_REFERENCE_NODE = 5;
		var ENTITY_NODE = NodeType.ENTITY_NODE = 6;
		var PROCESSING_INSTRUCTION_NODE = NodeType.PROCESSING_INSTRUCTION_NODE = 7;
		var COMMENT_NODE = NodeType.COMMENT_NODE = 8;
		var DOCUMENT_NODE = NodeType.DOCUMENT_NODE = 9;
		var DOCUMENT_TYPE_NODE = NodeType.DOCUMENT_TYPE_NODE = 10;
		var DOCUMENT_FRAGMENT_NODE = NodeType.DOCUMENT_FRAGMENT_NODE = 11;
		var NOTATION_NODE = NodeType.NOTATION_NODE = 12;
		var DocumentPosition = conventions.freeze({
			DOCUMENT_POSITION_DISCONNECTED: 1,
			DOCUMENT_POSITION_PRECEDING: 2,
			DOCUMENT_POSITION_FOLLOWING: 4,
			DOCUMENT_POSITION_CONTAINS: 8,
			DOCUMENT_POSITION_CONTAINED_BY: 16,
			DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC: 32
		});
		/**
		* Finds the common ancestor in two parent chains.
		*
		* @param {Node[]} a
		* The first parent chain.
		* @param {Node[]} b
		* The second parent chain.
		* @returns {Node}
		* The common ancestor node if it exists. If there is no common ancestor, the function will
		* return `null`.
		*/
		function commonAncestor(a, b) {
			if (b.length < a.length) return commonAncestor(b, a);
			var c = null;
			for (var n in a) {
				if (a[n] !== b[n]) return c;
				c = a[n];
			}
			return c;
		}
		/**
		* Assigns a unique identifier to a document to ensure consistency while comparing unrelated
		* nodes.
		*
		* @param {Document} doc
		* The document to which a unique identifier is to be assigned.
		* @returns {string}
		* The unique identifier of the document. If the document already had a unique identifier, the
		* function will return the existing one.
		*/
		function docGUID(doc) {
			if (!doc.guid) doc.guid = Math.random();
			return doc.guid;
		}
		/**
		* The NodeList interface provides the abstraction of an ordered collection of nodes,
		* without defining or constraining how this collection is implemented.
		* NodeList objects in the DOM are live.
		* The items in the NodeList are accessible via an integral index, starting from 0.
		* You can also access the items of the NodeList with a `for...of` loop.
		*
		* @class NodeList
		* @see http://www.w3.org/TR/2000/REC-DOM-Level-2-Core-20001113/core.html#ID-536297177
		* @constructs NodeList
		*/
		function NodeList() {}
		NodeList.prototype = {
			/**
			* The number of nodes in the list. The range of valid child node indices is 0 to length-1
			* inclusive.
			*
			* @type {number}
			*/
			length: 0,
			/**
			* Returns the item at `index`. If index is greater than or equal to the number of nodes in
			* the list, this returns null.
			*
			* @param index
			* Unsigned long Index into the collection.
			* @returns {Node | null}
			* The node at position `index` in the NodeList,
			* or null if that is not a valid index.
			*/
			item: function(index) {
				return index >= 0 && index < this.length ? this[index] : null;
			},
			/**
			* Returns a string representation of the NodeList.
			*
			* Accepts the same `options` object as `XMLSerializer.prototype.serializeToString`
			* (`requireWellFormed`, `splitCDATASections`, `nodeFilter`). Passing a function is treated as
			* a legacy `nodeFilter` for backward compatibility.
			*
			* @param {Object | function} [options]
			* @param {boolean} [options.requireWellFormed=false]
			* @param {boolean} [options.splitCDATASections=true]
			* @param {function} [options.nodeFilter]
			* @returns {string}
			*/
			toString: function(options) {
				var opts;
				if (typeof options === "function") opts = {
					requireWellFormed: false,
					splitCDATASections: true,
					nodeFilter: options
				};
				else if (!!options) opts = {
					requireWellFormed: !!options.requireWellFormed,
					splitCDATASections: options.splitCDATASections !== false,
					nodeFilter: options.nodeFilter || null
				};
				else opts = {
					requireWellFormed: false,
					splitCDATASections: true,
					nodeFilter: null
				};
				for (var buf = [], i = 0; i < this.length; i++) serializeToString(this[i], buf, null, opts);
				return buf.join("");
			},
			/**
			* Filters the NodeList based on a predicate.
			*
			* @param {function(Node): boolean} predicate
			* - A predicate function to filter the NodeList.
			* @returns {Node[]}
			* An array of nodes that satisfy the predicate.
			* @private
			*/
			filter: function(predicate) {
				return Array.prototype.filter.call(this, predicate);
			},
			/**
			* Returns the first index at which a given node can be found in the NodeList, or -1 if it is
			* not present.
			*
			* @param {Node} item
			* - The Node item to locate in the NodeList.
			* @returns {number}
			* The first index of the node in the NodeList; -1 if not found.
			* @private
			*/
			indexOf: function(item) {
				return Array.prototype.indexOf.call(this, item);
			}
		};
		NodeList.prototype[Symbol.iterator] = function() {
			var me = this;
			var index = 0;
			return {
				next: function() {
					if (index < me.length) return {
						value: me[index++],
						done: false
					};
					else return { done: true };
				},
				return: function() {
					return { done: true };
				}
			};
		};
		/**
		* Represents a live collection of nodes that is automatically updated when its associated
		* document changes.
		*
		* @class LiveNodeList
		* @param {Node} node
		* The associated node.
		* @param {function} refresh
		* The function to refresh the live node list.
		* @augments NodeList
		* @constructs LiveNodeList
		*/
		function LiveNodeList(node, refresh) {
			this._node = node;
			this._refresh = refresh;
			_updateLiveList(this);
		}
		/**
		* Updates the live node list.
		*
		* @param {LiveNodeList} list
		* The live node list to update.
		* @private
		*/
		function _updateLiveList(list) {
			var inc = list._node._inc || list._node.ownerDocument._inc;
			if (list._inc !== inc) {
				var ls = list._refresh(list._node);
				__set__(list, "length", ls.length);
				if (!list.$$length || ls.length < list.$$length) {
					for (var i = ls.length; i in list; i++) if (hasOwn(list, i)) delete list[i];
				}
				copy(ls, list);
				list._inc = inc;
			}
		}
		/**
		* Returns the node at position `index` in the LiveNodeList, or null if that is not a valid
		* index.
		*
		* @param {number} i
		* Index into the collection.
		* @returns {Node | null}
		* The node at position `index` in the LiveNodeList, or null if that is not a valid index.
		*/
		LiveNodeList.prototype.item = function(i) {
			_updateLiveList(this);
			return this[i] || null;
		};
		_extends(LiveNodeList, NodeList);
		/**
		* Objects implementing the NamedNodeMap interface are used to represent collections of nodes
		* that can be accessed by name.
		* Note that NamedNodeMap does not inherit from NodeList;
		* NamedNodeMaps are not maintained in any particular order.
		* Objects contained in an object implementing NamedNodeMap may also be accessed by an ordinal
		* index,
		* but this is simply to allow convenient enumeration of the contents of a NamedNodeMap,
		* and does not imply that the DOM specifies an order to these Nodes.
		* NamedNodeMap objects in the DOM are live.
		* used for attributes or DocumentType entities
		*
		* This implementation only supports property indices, but does not support named properties,
		* as specified in the living standard.
		*
		* @class NamedNodeMap
		* @see https://dom.spec.whatwg.org/#interface-namednodemap
		* @see https://webidl.spec.whatwg.org/#dfn-supported-property-names
		* @constructs NamedNodeMap
		*/
		/**
		* A live collection of an element's attributes, keyed by name.
		*
		* The numbered entries and `length` are the sole authority for attribute order.
		* A separate two-level null-prototype membership index (`namespaceURI` ->
		* `localName` -> `Attr`, with the null/empty namespace held in its own bucket)
		* lets the parse-time de-duplication in `setNamedItem` resolve an existing
		* attribute in O(1) instead of scanning the list, so building an element with M
		* attributes costs O(M) rather than O(M^2). The index never reorders attributes.
		*/
		function NamedNodeMap() {
			this._nsIndex = Object.create(null);
			this._noNsIndex = Object.create(null);
		}
		/**
		* Returns the index of a node within the list.
		*
		* @param {Array} list
		* The list of nodes.
		* @param {Node} node
		* The node to find.
		* @returns {number}
		* The index of the node within the list, or -1 if not found.
		* @private
		*/
		function _findNodeIndex(list, node) {
			var i = 0;
			while (i < list.length) {
				if (list[i] === node) return i;
				i++;
			}
		}
		/**
		* Returns the second-level index bucket (`localName` -> `Attr`) for a namespace,
		* replicating `getNamedItemNS`'s falsy-namespace normalization: `null`,
		* `undefined` and `''` all resolve to the dedicated null-namespace bucket, kept separate from
		* any real URI (so a namespace URI equal to the string `"null"`
		* cannot collide with the null namespace). Both levels are null-prototype objects, so an
		* attribute named `__proto__` or `constructor` is an ordinary key.
		*
		* @param {NamedNodeMap} map
		* @param {string | null | undefined} namespaceURI
		* @param {boolean} create
		* Create the bucket if it does not exist yet.
		* @returns {Object | undefined}
		* @private
		*/
		function _nnmBucket(map, namespaceURI, create) {
			if (!namespaceURI) return map._noNsIndex;
			var bucket = map._nsIndex[namespaceURI];
			if (!bucket && create) bucket = map._nsIndex[namespaceURI] = Object.create(null);
			return bucket;
		}
		/**
		* Looks up an attribute by namespace and local name through the membership index.
		*
		* @param {NamedNodeMap} map
		* @param {string | null | undefined} namespaceURI
		* @param {string} localName
		* @returns {Attr | null}
		* The matching attribute, or `null` when absent.
		* @private
		*/
		function _nnmIndexFind(map, namespaceURI, localName) {
			var bucket = _nnmBucket(map, namespaceURI, false);
			var found = bucket && bucket[localName];
			return found ? found : null;
		}
		/**
		* Records `attr` in the membership index under its namespace and local name,
		* replacing any previous attribute with the same key.
		*
		* @param {NamedNodeMap} map
		* @param {Attr} attr
		* @private
		*/
		function _nnmIndexAdd(map, attr) {
			_nnmBucket(map, attr.namespaceURI, true)[attr.localName] = attr;
		}
		/**
		* Removes `attr` from the membership index.
		*
		* @param {NamedNodeMap} map
		* @param {Attr} attr
		* @private
		*/
		function _nnmIndexRemove(map, attr) {
			var bucket = _nnmBucket(map, attr.namespaceURI, false);
			if (bucket) delete bucket[attr.localName];
		}
		/**
		* Adds a new attribute to the list and updates the owner element of the attribute.
		*
		* @param {Element} el
		* The element which will become the owner of the new attribute.
		* @param {NamedNodeMap} list
		* The list to which the new attribute will be added.
		* @param {Attr} newAttr
		* The new attribute to be added.
		* @param {Attr} oldAttr
		* The old attribute to be replaced, or null if no attribute is to be replaced.
		* @returns {void}
		* @private
		*/
		function _addNamedNode(el, list, newAttr, oldAttr) {
			if (oldAttr) list[_findNodeIndex(list, oldAttr)] = newAttr;
			else {
				list[list.length] = newAttr;
				list.length++;
			}
			_nnmIndexAdd(list, newAttr);
			if (el) {
				newAttr.ownerElement = el;
				var doc = el.ownerDocument;
				if (doc) {
					oldAttr && _onRemoveAttribute(doc, el, oldAttr);
					_onAddAttribute(doc, el, newAttr);
				}
			}
		}
		/**
		* Removes an attribute from the list and updates the owner element of the attribute.
		*
		* @param {Element} el
		* The element which is the current owner of the attribute.
		* @param {NamedNodeMap} list
		* The list from which the attribute will be removed.
		* @param {Attr} attr
		* The attribute to be removed.
		* @returns {void}
		* @private
		*/
		function _removeNamedNode(el, list, attr) {
			var i = _findNodeIndex(list, attr);
			if (i >= 0) {
				var lastIndex = list.length - 1;
				while (i <= lastIndex) list[i] = list[++i];
				list.length = lastIndex;
				_nnmIndexRemove(list, attr);
				if (el) {
					var doc = el.ownerDocument;
					if (doc) _onRemoveAttribute(doc, el, attr);
					attr.ownerElement = null;
				}
			}
		}
		NamedNodeMap.prototype = {
			length: 0,
			item: NodeList.prototype.item,
			/**
			* Get an attribute by name. Note: Name is in lower case in case of HTML namespace and
			* document.
			*
			* @param {string} localName
			* The local name of the attribute.
			* @returns {Attr | null}
			* The attribute with the given local name, or null if no such attribute exists.
			* @see https://dom.spec.whatwg.org/#concept-element-attributes-get-by-name
			*/
			getNamedItem: function(localName) {
				if (this._ownerElement && this._ownerElement._isInHTMLDocumentAndNamespace()) localName = localName.toLowerCase();
				var i = 0;
				while (i < this.length) {
					var attr = this[i];
					if (attr.nodeName === localName) return attr;
					i++;
				}
				return null;
			},
			/**
			* Set an attribute.
			*
			* @param {Attr} attr
			* The attribute to set.
			* @returns {Attr | null}
			* The old attribute with the same local name and namespace URI as the new one, or null if no
			* such attribute exists.
			* @throws {DOMException}
			* With code:
			* - {@link INUSE_ATTRIBUTE_ERR} - If the attribute is already an attribute of another
			* element.
			* @see https://dom.spec.whatwg.org/#concept-element-attributes-set
			*/
			setNamedItem: function(attr) {
				var el = attr.ownerElement;
				if (el && el !== this._ownerElement) throw new DOMException(DOMException.INUSE_ATTRIBUTE_ERR);
				var oldAttr = _nnmIndexFind(this, attr.namespaceURI, attr.localName);
				if (oldAttr === attr) return attr;
				_addNamedNode(this._ownerElement, this, attr, oldAttr);
				return oldAttr;
			},
			/**
			* Set an attribute, replacing an existing attribute with the same local name and namespace
			* URI if one exists.
			*
			* @param {Attr} attr
			* The attribute to set.
			* @returns {Attr | null}
			* The old attribute with the same local name and namespace URI as the new one, or null if no
			* such attribute exists.
			* @throws {DOMException}
			* Throws a DOMException with the name "InUseAttributeError" if the attribute is already an
			* attribute of another element.
			* @see https://dom.spec.whatwg.org/#concept-element-attributes-set
			*/
			setNamedItemNS: function(attr) {
				return this.setNamedItem(attr);
			},
			/**
			* Removes an attribute specified by the local name.
			*
			* @param {string} localName
			* The local name of the attribute to be removed.
			* @returns {Attr}
			* The attribute node that was removed.
			* @throws {DOMException}
			* With code:
			* - {@link DOMException.NOT_FOUND_ERR} if no attribute with the given name is found.
			* @see https://dom.spec.whatwg.org/#dom-namednodemap-removenameditem
			* @see https://dom.spec.whatwg.org/#concept-element-attributes-remove-by-name
			*/
			removeNamedItem: function(localName) {
				var attr = this.getNamedItem(localName);
				if (!attr) throw new DOMException(DOMException.NOT_FOUND_ERR, localName);
				_removeNamedNode(this._ownerElement, this, attr);
				return attr;
			},
			/**
			* Removes an attribute specified by the namespace and local name.
			*
			* @param {string | null} namespaceURI
			* The namespace URI of the attribute to be removed.
			* @param {string} localName
			* The local name of the attribute to be removed.
			* @returns {Attr}
			* The attribute node that was removed.
			* @throws {DOMException}
			* With code:
			* - {@link DOMException.NOT_FOUND_ERR} if no attribute with the given namespace URI and local
			* name is found.
			* @see https://dom.spec.whatwg.org/#dom-namednodemap-removenameditemns
			* @see https://dom.spec.whatwg.org/#concept-element-attributes-remove-by-namespace
			*/
			removeNamedItemNS: function(namespaceURI, localName) {
				var attr = this.getNamedItemNS(namespaceURI, localName);
				if (!attr) throw new DOMException(DOMException.NOT_FOUND_ERR, namespaceURI ? namespaceURI + " : " + localName : localName);
				_removeNamedNode(this._ownerElement, this, attr);
				return attr;
			},
			/**
			* Get an attribute by namespace and local name.
			*
			* @param {string | null} namespaceURI
			* The namespace URI of the attribute.
			* @param {string} localName
			* The local name of the attribute.
			* @returns {Attr | null}
			* The attribute with the given namespace URI and local name, or null if no such attribute
			* exists.
			* @see https://dom.spec.whatwg.org/#concept-element-attributes-get-by-namespace
			*/
			getNamedItemNS: function(namespaceURI, localName) {
				if (!namespaceURI) namespaceURI = null;
				var i = 0;
				while (i < this.length) {
					var node = this[i];
					if (node.localName === localName && node.namespaceURI === namespaceURI) return node;
					i++;
				}
				return null;
			}
		};
		NamedNodeMap.prototype[Symbol.iterator] = function() {
			var me = this;
			var index = 0;
			return {
				next: function() {
					if (index < me.length) return {
						value: me[index++],
						done: false
					};
					else return { done: true };
				},
				return: function() {
					return { done: true };
				}
			};
		};
		/**
		* The DOMImplementation interface provides a number of methods for performing operations that
		* are independent of any particular instance of the document object model.
		*
		* The DOMImplementation interface represents an object providing methods which are not
		* dependent on any particular document.
		* Such an object is returned by the `Document.implementation` property.
		*
		* **The individual methods describe the differences compared to the specs**.
		*
		* @class DOMImplementation
		* @see https://developer.mozilla.org/en-US/docs/Web/API/DOMImplementation MDN
		* @see https://www.w3.org/TR/REC-DOM-Level-1/level-one-core.html#ID-102161490 DOM Level 1 Core
		*      (Initial)
		* @see https://www.w3.org/TR/DOM-Level-2-Core/core.html#ID-102161490 DOM Level 2 Core
		* @see https://www.w3.org/TR/DOM-Level-3-Core/core.html#ID-102161490 DOM Level 3 Core
		* @see https://dom.spec.whatwg.org/#domimplementation DOM Living Standard
		* @constructs DOMImplementation
		*/
		function DOMImplementation() {}
		DOMImplementation.prototype = {
			/**
			* Test if the DOM implementation implements a specific feature and version, as specified in
			* {@link https://www.w3.org/TR/DOM-Level-3-Core/core.html#DOMFeatures DOM Features}.
			*
			* The DOMImplementation.hasFeature() method returns a Boolean flag indicating if a given
			* feature is supported. The different implementations fairly diverged in what kind of
			* features were reported. The latest version of the spec settled to force this method to
			* always return true, where the functionality was accurate and in use.
			*
			* @deprecated
			* It is deprecated and modern browsers return true in all cases.
			* @function DOMImplementation#hasFeature
			* @param {string} feature
			* The name of the feature to test.
			* @param {string} [version]
			* This is the version number of the feature to test.
			* @returns {boolean}
			* Always returns true.
			* @see https://developer.mozilla.org/en-US/docs/Web/API/DOMImplementation/hasFeature MDN
			* @see https://www.w3.org/TR/REC-DOM-Level-1/level-one-core.html#ID-5CED94D7 DOM Level 1 Core
			* @see https://dom.spec.whatwg.org/#dom-domimplementation-hasfeature DOM Living Standard
			* @see https://www.w3.org/TR/DOM-Level-3-Core/core.html#ID-5CED94D7 DOM Level 3 Core
			*/
			hasFeature: function(feature, version) {
				return true;
			},
			/**
			* Creates a DOM Document object of the specified type with its document element. Note that
			* based on the {@link DocumentType}
			* given to create the document, the implementation may instantiate specialized
			* {@link Document} objects that support additional features than the "Core", such as "HTML"
			* {@link https://www.w3.org/TR/DOM-Level-3-Core/references.html#DOM2HTML DOM Level 2 HTML}.
			* On the other hand, setting the {@link DocumentType} after the document was created makes
			* this very unlikely to happen. Alternatively, specialized {@link Document} creation methods,
			* such as createHTMLDocument
			* {@link https://www.w3.org/TR/DOM-Level-3-Core/references.html#DOM2HTML DOM Level 2 HTML},
			* can be used to obtain specific types of {@link Document} objects.
			*
			* __It behaves slightly different from the description in the living standard__:
			* - There is no interface/class `XMLDocument`, it returns a `Document`
			* instance (with it's `type` set to `'xml'`).
			* - `encoding`, `mode`, `origin`, `url` fields are currently not declared.
			*
			* @function DOMImplementation.createDocument
			* @param {string | null} namespaceURI
			* The
			* {@link https://www.w3.org/TR/DOM-Level-3-Core/glossary.html#dt-namespaceURI namespace URI}
			* of the document element to create or null.
			* @param {string | null} qualifiedName
			* The
			* {@link https://www.w3.org/TR/DOM-Level-3-Core/glossary.html#dt-qualifiedname qualified name}
			* of the document element to be created or null.
			* @param {DocumentType | null} [doctype=null]
			* The type of document to be created or null. When doctype is not null, its
			* {@link Node#ownerDocument} attribute is set to the document being created. Default is
			* `null`
			* @returns {Document}
			* A new {@link Document} object with its document element. If the NamespaceURI,
			* qualifiedName, and doctype are null, the returned {@link Document} is empty with no
			* document element.
			* @throws {DOMException}
			* With code:
			*
			* - `INVALID_CHARACTER_ERR`: Raised if the specified qualified name is not an XML name
			* according to {@link https://www.w3.org/TR/DOM-Level-3-Core/references.html#XML XML 1.0}.
			* - `NAMESPACE_ERR`: Raised if the qualifiedName is malformed, if the qualifiedName has a
			* prefix and the namespaceURI is null, or if the qualifiedName is null and the namespaceURI
			* is different from null, or if the qualifiedName has a prefix that is "xml" and the
			* namespaceURI is different from "{@link http://www.w3.org/XML/1998/namespace}"
			* {@link https://www.w3.org/TR/DOM-Level-3-Core/references.html#Namespaces XML Namespaces},
			* or if the DOM implementation does not support the "XML" feature but a non-null namespace
			* URI was provided, since namespaces were defined by XML.
			* - `WRONG_DOCUMENT_ERR`: Raised if doctype has already been used with a different document
			* or was created from a different implementation.
			* - `NOT_SUPPORTED_ERR`: May be raised if the implementation does not support the feature
			* "XML" and the language exposed through the Document does not support XML Namespaces (such
			* as {@link https://www.w3.org/TR/DOM-Level-3-Core/references.html#HTML40 HTML 4.01}).
			* @since DOM Level 2.
			* @see {@link #createHTMLDocument}
			* @see https://developer.mozilla.org/en-US/docs/Web/API/DOMImplementation/createDocument MDN
			* @see https://dom.spec.whatwg.org/#dom-domimplementation-createdocument DOM Living Standard
			* @see https://www.w3.org/TR/DOM-Level-3-Core/core.html#Level-2-Core-DOM-createDocument DOM
			*      Level 3 Core
			* @see https://www.w3.org/TR/DOM-Level-2-Core/core.html#Level-2-Core-DOM-createDocument DOM
			*      Level 2 Core (initial)
			*/
			createDocument: function(namespaceURI, qualifiedName, doctype) {
				var contentType = MIME_TYPE.XML_APPLICATION;
				if (namespaceURI === NAMESPACE.HTML) contentType = MIME_TYPE.XML_XHTML_APPLICATION;
				else if (namespaceURI === NAMESPACE.SVG) contentType = MIME_TYPE.XML_SVG_IMAGE;
				var doc = new Document(PDC, { contentType });
				doc.implementation = this;
				doc.childNodes = new NodeList();
				doc.doctype = doctype || null;
				if (doctype) doc.appendChild(doctype);
				if (qualifiedName) {
					var root = doc.createElementNS(namespaceURI, qualifiedName);
					doc.appendChild(root);
				}
				return doc;
			},
			/**
			* Creates an empty DocumentType node. Entity declarations and notations are not made
			* available. Entity reference expansions and default attribute additions do not occur.
			*
			* **This behavior is slightly different from the one in the specs**:
			* - `encoding`, `mode`, `origin`, `url` fields are currently not declared.
			* - `publicId` and `systemId` contain the raw data including any possible quotes,
			*   so they can always be serialized back to the original value
			* - `internalSubset` contains the raw string between `[` and `]` if present,
			*   but is not parsed or validated in any form.
			*
			* @function DOMImplementation#createDocumentType
			* @param {string} qualifiedName
			* The {@link https://www.w3.org/TR/DOM-Level-3-Core/glossary.html#dt-qualifiedname qualified
			* name} of the document type to be created.
			* @param {string} [publicId]
			* The external subset public identifier. Stored verbatim including surrounding quotes.
			* When serialized with `requireWellFormed: true`, the serializer throws `InvalidStateError`
			* if the value is non-empty and does not match the XML `PubidLiteral` production
			* (W3C DOM Parsing §3.2.1.3; XML 1.0 production [12]). Creation-time validation is not
			* enforced — deferred to a future breaking release.
			* @param {string} [systemId]
			* The external subset system identifier. Stored verbatim including surrounding quotes.
			* When serialized with `requireWellFormed: true`, the serializer throws `InvalidStateError`
			* if the value is non-empty and does not match the XML `SystemLiteral` production
			* (W3C DOM Parsing §3.2.1.3; XML 1.0 production [11]). Creation-time validation is not
			* enforced — deferred to a future breaking release.
			* @param {string} [internalSubset]
			* The internal subset or an empty string if it is not present. Stored verbatim.
			* When serialized with `requireWellFormed: true`, the serializer throws `InvalidStateError`
			* if the value contains `"]>"`. Creation-time validation is not enforced.
			* @returns {DocumentType}
			* A new {@link DocumentType} node with {@link Node#ownerDocument} set to null.
			* @throws {DOMException}
			* With code:
			*
			* - `INVALID_CHARACTER_ERR`: Raised if the specified qualified name is not an XML name
			* according to {@link https://www.w3.org/TR/DOM-Level-3-Core/references.html#XML XML 1.0}.
			* - `NAMESPACE_ERR`: Raised if the qualifiedName is malformed.
			* - `NOT_SUPPORTED_ERR`: May be raised if the implementation does not support the feature
			* "XML" and the language exposed through the Document does not support XML Namespaces (such
			* as {@link https://www.w3.org/TR/DOM-Level-3-Core/references.html#HTML40 HTML 4.01}).
			* @since DOM Level 2.
			* @see https://developer.mozilla.org/en-US/docs/Web/API/DOMImplementation/createDocumentType
			*      MDN
			* @see https://dom.spec.whatwg.org/#dom-domimplementation-createdocumenttype DOM Living
			*      Standard
			* @see https://www.w3.org/TR/DOM-Level-3-Core/core.html#Level-3-Core-DOM-createDocType DOM
			*      Level 3 Core
			* @see https://www.w3.org/TR/DOM-Level-2-Core/core.html#Level-2-Core-DOM-createDocType DOM
			*      Level 2 Core
			* @see https://github.com/xmldom/xmldom/blob/master/CHANGELOG.md#050
			* @see https://www.w3.org/TR/DOM-Level-2-Core/#core-ID-Core-DocType-internalSubset
			* @prettierignore
			*/
			createDocumentType: function(qualifiedName, publicId, systemId, internalSubset) {
				validateQualifiedName(qualifiedName);
				var node = new DocumentType(PDC);
				node.name = qualifiedName;
				node.nodeName = qualifiedName;
				node.publicId = publicId || "";
				node.systemId = systemId || "";
				node.internalSubset = internalSubset || "";
				node.childNodes = new NodeList();
				return node;
			},
			/**
			* Returns an HTML document, that might already have a basic DOM structure.
			*
			* __It behaves slightly different from the description in the living standard__:
			* - If the first argument is `false` no initial nodes are added (steps 3-7 in the specs are
			* omitted)
			* - `encoding`, `mode`, `origin`, `url` fields are currently not declared.
			*
			* @param {string | false} [title]
			* A string containing the title to give the new HTML document.
			* @returns {Document}
			* The HTML document.
			* @since WHATWG Living Standard.
			* @see {@link #createDocument}
			* @see https://dom.spec.whatwg.org/#dom-domimplementation-createhtmldocument
			* @see https://dom.spec.whatwg.org/#html-document
			*/
			createHTMLDocument: function(title) {
				var doc = new Document(PDC, { contentType: MIME_TYPE.HTML });
				doc.implementation = this;
				doc.childNodes = new NodeList();
				if (title !== false) {
					doc.doctype = this.createDocumentType("html");
					doc.doctype.ownerDocument = doc;
					doc.appendChild(doc.doctype);
					var htmlNode = doc.createElement("html");
					doc.appendChild(htmlNode);
					var headNode = doc.createElement("head");
					htmlNode.appendChild(headNode);
					if (typeof title === "string") {
						var titleNode = doc.createElement("title");
						titleNode.appendChild(doc.createTextNode(title));
						headNode.appendChild(titleNode);
					}
					htmlNode.appendChild(doc.createElement("body"));
				}
				return doc;
			}
		};
		/**
		* The DOM Node interface is an abstract base class upon which many other DOM API objects are
		* based, thus letting those object types to be used similarly and often interchangeably. As an
		* abstract class, there is no such thing as a plain Node object. All objects that implement
		* Node functionality are based on one of its subclasses. Most notable are Document, Element,
		* and DocumentFragment.
		*
		* In addition, every kind of DOM node is represented by an interface based on Node. These
		* include Attr, CharacterData (which Text, Comment, CDATASection and ProcessingInstruction are
		* all based on), and DocumentType.
		*
		* In some cases, a particular feature of the base Node interface may not apply to one of its
		* child interfaces; in that case, the inheriting node may return null or throw an exception,
		* depending on circumstances. For example, attempting to add children to a node type that
		* cannot have children will throw an exception.
		*
		* **This behavior is slightly different from the in the specs**:
		* - unimplemented interfaces: `EventTarget`
		*
		* @class
		* @abstract
		* @param {Symbol} symbol
		* @see http://www.w3.org/TR/2000/REC-DOM-Level-2-Core-20001113/core.html#ID-1950641247
		* @see https://dom.spec.whatwg.org/#node
		* @prettierignore
		*/
		function Node(symbol) {
			checkSymbol(symbol);
		}
		Node.prototype = {
			/**
			* The first child of this node.
			*
			* @type {Node | null}
			*/
			firstChild: null,
			/**
			* The last child of this node.
			*
			* @type {Node | null}
			*/
			lastChild: null,
			/**
			* The previous sibling of this node.
			*
			* @type {Node | null}
			*/
			previousSibling: null,
			/**
			* The next sibling of this node.
			*
			* @type {Node | null}
			*/
			nextSibling: null,
			/**
			* The parent node of this node.
			*
			* @type {Node | null}
			*/
			parentNode: null,
			/**
			* The parent element of this node.
			*
			* @type {Element | null}
			*/
			get parentElement() {
				return this.parentNode && this.parentNode.nodeType === this.ELEMENT_NODE ? this.parentNode : null;
			},
			/**
			* The child nodes of this node.
			*
			* @type {NodeList}
			*/
			childNodes: null,
			/**
			* The document object associated with this node.
			*
			* @type {Document | null}
			*/
			ownerDocument: null,
			/**
			* The value of this node.
			*
			* @type {string | null}
			*/
			nodeValue: null,
			/**
			* The namespace URI of this node.
			*
			* @type {string | null}
			*/
			namespaceURI: null,
			/**
			* The prefix of the namespace for this node.
			*
			* @type {string | null}
			*/
			prefix: null,
			/**
			* The local part of the qualified name of this node.
			*
			* @type {string | null}
			*/
			localName: null,
			/**
			* The baseURI is currently always `about:blank`,
			* since that's what happens when you create a document from scratch.
			*
			* @type {'about:blank'}
			*/
			baseURI: "about:blank",
			/**
			* Is true if this node is part of a document.
			*
			* @type {boolean}
			*/
			get isConnected() {
				var rootNode = this.getRootNode();
				return rootNode && rootNode.nodeType === rootNode.DOCUMENT_NODE;
			},
			/**
			* Checks whether `other` is an inclusive descendant of this node.
			*
			* @param {Node | null | undefined} other
			* The node to check.
			* @returns {boolean}
			* True if `other` is an inclusive descendant of this node; false otherwise.
			* @see https://dom.spec.whatwg.org/#dom-node-contains
			*/
			contains: function(other) {
				if (!other) return false;
				var parent = other;
				do {
					if (this === parent) return true;
					parent = parent.parentNode;
				} while (parent);
				return false;
			},
			/**
			* @typedef GetRootNodeOptions
			* @property {boolean} [composed=false]
			*/
			/**
			* Searches for the root node of this node.
			*
			* **This behavior is slightly different from the in the specs**:
			* - ignores `options.composed`, since `ShadowRoot`s are unsupported, always returns root.
			*
			* @param {GetRootNodeOptions} [options]
			* @returns {Node}
			* Root node.
			* @see https://dom.spec.whatwg.org/#dom-node-getrootnode
			* @see https://dom.spec.whatwg.org/#concept-shadow-including-root
			*/
			getRootNode: function(options) {
				var parent = this;
				do {
					if (!parent.parentNode) return parent;
					parent = parent.parentNode;
				} while (parent);
			},
			/**
			* Checks whether the given node is equal to this node.
			*
			* Two nodes are equal when they have the same type, defining characteristics (for the type),
			* and the same childNodes. The comparison is iterative to avoid stack overflows on
			* deeply-nested trees. Attribute nodes of each Element pair are also pushed onto the stack
			* and compared the same way.
			*
			* @param {Node} [otherNode]
			* @returns {boolean}
			* @see https://dom.spec.whatwg.org/#concept-node-equals
			* @see ../docs/walk-dom.md.
			*/
			isEqualNode: function(otherNode) {
				if (!otherNode) return false;
				var stack = [{
					node: this,
					other: otherNode
				}];
				while (stack.length > 0) {
					var pair = stack.pop();
					var node = pair.node;
					var other = pair.other;
					if (node.nodeType !== other.nodeType) return false;
					switch (node.nodeType) {
						case node.DOCUMENT_TYPE_NODE:
							if (node.name !== other.name) return false;
							if (node.publicId !== other.publicId) return false;
							if (node.systemId !== other.systemId) return false;
							break;
						case node.ELEMENT_NODE:
							if (node.namespaceURI !== other.namespaceURI) return false;
							if (node.prefix !== other.prefix) return false;
							if (node.localName !== other.localName) return false;
							if (node.attributes.length !== other.attributes.length) return false;
							for (var i = 0; i < node.attributes.length; i++) {
								var attr = node.attributes.item(i);
								var otherAttr = other.getAttributeNodeNS(attr.namespaceURI, attr.localName);
								if (!otherAttr) return false;
								stack.push({
									node: attr,
									other: otherAttr
								});
							}
							break;
						case node.ATTRIBUTE_NODE:
							if (node.namespaceURI !== other.namespaceURI) return false;
							if (node.localName !== other.localName) return false;
							if (node.value !== other.value) return false;
							break;
						case node.PROCESSING_INSTRUCTION_NODE:
							if (node.target !== other.target || node.data !== other.data) return false;
							break;
						case node.TEXT_NODE:
						case node.CDATA_SECTION_NODE:
						case node.COMMENT_NODE: if (node.data !== other.data) return false;
					}
					if (node.childNodes.length !== other.childNodes.length) return false;
					for (var i = node.childNodes.length - 1; i >= 0; i--) stack.push({
						node: node.childNodes[i],
						other: other.childNodes[i]
					});
				}
				return true;
			},
			/**
			* Checks whether or not the given node is this node.
			*
			* @param {Node} [otherNode]
			*/
			isSameNode: function(otherNode) {
				return this === otherNode;
			},
			/**
			* Inserts a node before a reference node as a child of this node.
			*
			* @param {Node} newChild
			* The new child node to be inserted.
			* @param {Node | null} refChild
			* The reference node before which newChild will be inserted.
			* @returns {Node}
			* The new child node successfully inserted.
			* @throws {DOMException}
			* Throws a DOMException if inserting the node would result in a DOM tree that is not
			* well-formed, or if `child` is provided but is not a child of `parent`.
			* See {@link _insertBefore} for more details.
			* @since Modified in DOM L2
			*/
			insertBefore: function(newChild, refChild) {
				return _insertBefore(this, newChild, refChild);
			},
			/**
			* Replaces an old child node with a new child node within this node.
			*
			* @param {Node} newChild
			* The new node that is to replace the old node.
			* If it already exists in the DOM, it is removed from its original position.
			* @param {Node} oldChild
			* The existing child node to be replaced.
			* @returns {Node}
			* Returns the replaced child node.
			* @throws {DOMException}
			* Throws a DOMException if replacing the node would result in a DOM tree that is not
			* well-formed, or if `oldChild` is not a child of `this`.
			* This can also occur if the pre-replacement validity assertion fails.
			* See {@link _insertBefore}, {@link Node.removeChild}, and
			* {@link assertPreReplacementValidityInDocument} for more details.
			* @see https://dom.spec.whatwg.org/#concept-node-replace
			*/
			replaceChild: function(newChild, oldChild) {
				_insertBefore(this, newChild, oldChild, assertPreReplacementValidityInDocument);
				if (oldChild) this.removeChild(oldChild);
			},
			/**
			* Removes an existing child node from this node.
			*
			* @param {Node} oldChild
			* The child node to be removed.
			* @returns {Node}
			* Returns the removed child node.
			* @throws {DOMException}
			* Throws a DOMException if `oldChild` is not a child of `this`.
			* See {@link _removeChild} for more details.
			*/
			removeChild: function(oldChild) {
				return _removeChild(this, oldChild);
			},
			/**
			* Appends a child node to this node.
			*
			* @param {Node} newChild
			* The child node to be appended to this node.
			* If it already exists in the DOM, it is removed from its original position.
			* @returns {Node}
			* Returns the appended child node.
			* @throws {DOMException}
			* Throws a DOMException if appending the node would result in a DOM tree that is not
			* well-formed, or if `newChild` is not a valid Node.
			* See {@link insertBefore} for more details.
			*/
			appendChild: function(newChild) {
				return this.insertBefore(newChild, null);
			},
			/**
			* Determines whether this node has any child nodes.
			*
			* @returns {boolean}
			* Returns true if this node has any child nodes, and false otherwise.
			*/
			hasChildNodes: function() {
				return this.firstChild != null;
			},
			/**
			* Creates a copy of the calling node.
			*
			* @param {boolean} deep
			* If true, the contents of the node are recursively copied.
			* If false, only the node itself (and its attributes, if it is an element) are copied.
			* @returns {Node}
			* Returns the newly created copy of the node.
			* @throws {DOMException}
			* May throw a DOMException if operations within {@link Element#setAttributeNode} or
			* {@link Node#appendChild} (which are potentially invoked in this method) do not meet their
			* specific constraints.
			* @see {@link cloneNode}
			*/
			cloneNode: function(deep) {
				return cloneNode(this.ownerDocument || this, this, deep);
			},
			/**
			* Puts the specified node and all of its subtree into a "normalized" form. In a normalized
			* subtree, no text nodes in the subtree are empty and there are no adjacent text nodes.
			*
			* Specifically, this method merges any adjacent text nodes (i.e., nodes for which `nodeType`
			* is `TEXT_NODE`) into a single node with the combined data. It also removes any empty text
			* nodes.
			*
			* This method iterativly traverses all child nodes to normalize all descendent nodes within
			* the subtree.
			*
			* @throws {DOMException}
			* May throw a DOMException if operations within removeChild or appendData (which are
			* potentially invoked in this method) do not meet their specific constraints.
			* @since Modified in DOM Level 2
			* @see {@link Node.removeChild}
			* @see {@link CharacterData.appendData}
			* @see ../docs/walk-dom.md.
			*/
			normalize: function() {
				walkDOM(this, null, { enter: function(node) {
					var child = node.firstChild;
					while (child) {
						var next = child.nextSibling;
						if (next !== null && next.nodeType === TEXT_NODE && child.nodeType === TEXT_NODE) {
							var tail = [];
							var sibling = next;
							while (sibling !== null && sibling.nodeType === TEXT_NODE) {
								tail.push(sibling.data);
								sibling = sibling.nextSibling;
							}
							var removed = child.nextSibling;
							while (removed !== sibling) {
								var following = removed.nextSibling;
								removed.parentNode = null;
								removed.previousSibling = null;
								removed.nextSibling = null;
								removed = following;
							}
							child.nextSibling = sibling;
							if (sibling !== null) sibling.previousSibling = child;
							else node.lastChild = child;
							child.appendData(tail.join(""));
							_onUpdateChild(node.ownerDocument, node);
							child = sibling;
						} else child = next;
					}
					return true;
				} });
			},
			/**
			* Checks whether the DOM implementation implements a specific feature and its version.
			*
			* @deprecated
			* Since `DOMImplementation.hasFeature` is deprecated and always returns true.
			* @param {string} feature
			* The package name of the feature to test. This is the same name that can be passed to the
			* method `hasFeature` on `DOMImplementation`.
			* @param {string} version
			* This is the version number of the package name to test.
			* @returns {boolean}
			* Returns true in all cases in the current implementation.
			* @since Introduced in DOM Level 2
			* @see {@link DOMImplementation.hasFeature}
			*/
			isSupported: function(feature, version) {
				return this.ownerDocument.implementation.hasFeature(feature, version);
			},
			/**
			* Look up the prefix associated to the given namespace URI, starting from this node.
			* **The default namespace declarations are ignored by this method.**
			* See Namespace Prefix Lookup for details on the algorithm used by this method.
			*
			* **This behavior is different from the in the specs**:
			* - no node type specific handling
			* - uses the internal attribute _nsMap for resolving namespaces that is updated when changing attributes
			*
			* @param {string | null} namespaceURI
			* The namespace URI for which to find the associated prefix.
			* @returns {string | null}
			* The associated prefix, if found; otherwise, null.
			* @see https://www.w3.org/TR/DOM-Level-3-Core/core.html#Node3-lookupNamespacePrefix
			* @see https://www.w3.org/TR/DOM-Level-3-Core/namespaces-algorithms.html#lookupNamespacePrefixAlgo
			* @see https://dom.spec.whatwg.org/#dom-node-lookupprefix
			* @see https://github.com/xmldom/xmldom/issues/322
			* @prettierignore
			*/
			lookupPrefix: function(namespaceURI) {
				var el = this;
				while (el) {
					var map = el._nsMap;
					if (map) {
						for (var n in map) if (hasOwn(map, n) && map[n] === namespaceURI) return n;
					}
					el = el.nodeType == ATTRIBUTE_NODE ? el.ownerDocument : el.parentNode;
				}
				return null;
			},
			/**
			* This function is used to look up the namespace URI associated with the given prefix,
			* starting from this node.
			*
			* **This behavior is different from the in the specs**:
			* - no node type specific handling
			* - uses the internal attribute _nsMap for resolving namespaces that is updated when changing attributes
			*
			* @param {string | null} prefix
			* The prefix for which to find the associated namespace URI.
			* @returns {string | null}
			* The associated namespace URI, if found; otherwise, null.
			* @since DOM Level 3
			* @see https://dom.spec.whatwg.org/#dom-node-lookupnamespaceuri
			* @see https://www.w3.org/TR/DOM-Level-3-Core/core.html#Node3-lookupNamespaceURI
			* @prettierignore
			*/
			lookupNamespaceURI: function(prefix) {
				var el = this;
				while (el) {
					var map = el._nsMap;
					if (map) {
						if (hasOwn(map, prefix)) return map[prefix];
					}
					el = el.nodeType == ATTRIBUTE_NODE ? el.ownerDocument : el.parentNode;
				}
				return null;
			},
			/**
			* Determines whether the given namespace URI is the default namespace.
			*
			* The function works by looking up the prefix associated with the given namespace URI. If no
			* prefix is found (i.e., the namespace URI is not registered in the namespace map of this
			* node or any of its ancestors), it returns `true`, implying the namespace URI is considered
			* the default.
			*
			* **This behavior is different from the in the specs**:
			* - no node type specific handling
			* - uses the internal attribute _nsMap for resolving namespaces that is updated when changing attributes
			*
			* @param {string | null} namespaceURI
			* The namespace URI to be checked.
			* @returns {boolean}
			* Returns true if the given namespace URI is the default namespace, false otherwise.
			* @since DOM Level 3
			* @see https://www.w3.org/TR/DOM-Level-3-Core/core.html#Node3-isDefaultNamespace
			* @see https://dom.spec.whatwg.org/#dom-node-isdefaultnamespace
			* @prettierignore
			*/
			isDefaultNamespace: function(namespaceURI) {
				return this.lookupPrefix(namespaceURI) == null;
			},
			/**
			* Compares the reference node with a node with regard to their position in the document and
			* according to the document order.
			*
			* @param {Node} other
			* The node to compare the reference node to.
			* @returns {number}
			* Returns how the node is positioned relatively to the reference node according to the
			* bitmask. 0 if reference node and given node are the same.
			* @since DOM Level 3
			* @see https://www.w3.org/TR/2004/REC-DOM-Level-3-Core-20040407/core.html#Node3-compare
			* @see https://dom.spec.whatwg.org/#dom-node-comparedocumentposition
			*/
			compareDocumentPosition: function(other) {
				if (this === other) return 0;
				var node1 = other;
				var node2 = this;
				var attr1 = null;
				var attr2 = null;
				if (node1 instanceof Attr) {
					attr1 = node1;
					node1 = attr1.ownerElement;
				}
				if (node2 instanceof Attr) {
					attr2 = node2;
					node2 = attr2.ownerElement;
					if (attr1 && node1 && node2 === node1) for (var i = 0, attr; attr = node2.attributes[i]; i++) {
						if (attr === attr1) return DocumentPosition.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC + DocumentPosition.DOCUMENT_POSITION_PRECEDING;
						if (attr === attr2) return DocumentPosition.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC + DocumentPosition.DOCUMENT_POSITION_FOLLOWING;
					}
				}
				if (!node1 || !node2 || node2.ownerDocument !== node1.ownerDocument) return DocumentPosition.DOCUMENT_POSITION_DISCONNECTED + DocumentPosition.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC + (docGUID(node2.ownerDocument) > docGUID(node1.ownerDocument) ? DocumentPosition.DOCUMENT_POSITION_FOLLOWING : DocumentPosition.DOCUMENT_POSITION_PRECEDING);
				if (attr2 && node1 === node2) return DocumentPosition.DOCUMENT_POSITION_CONTAINS + DocumentPosition.DOCUMENT_POSITION_PRECEDING;
				if (attr1 && node1 === node2) return DocumentPosition.DOCUMENT_POSITION_CONTAINED_BY + DocumentPosition.DOCUMENT_POSITION_FOLLOWING;
				var chain1 = [];
				var ancestor1 = node1.parentNode;
				while (ancestor1) {
					if (!attr2 && ancestor1 === node2) return DocumentPosition.DOCUMENT_POSITION_CONTAINED_BY + DocumentPosition.DOCUMENT_POSITION_FOLLOWING;
					chain1.push(ancestor1);
					ancestor1 = ancestor1.parentNode;
				}
				chain1.reverse();
				var chain2 = [];
				var ancestor2 = node2.parentNode;
				while (ancestor2) {
					if (!attr1 && ancestor2 === node1) return DocumentPosition.DOCUMENT_POSITION_CONTAINS + DocumentPosition.DOCUMENT_POSITION_PRECEDING;
					chain2.push(ancestor2);
					ancestor2 = ancestor2.parentNode;
				}
				chain2.reverse();
				var ca = commonAncestor(chain1, chain2);
				for (var n in ca.childNodes) {
					var child = ca.childNodes[n];
					if (child === node2) return DocumentPosition.DOCUMENT_POSITION_FOLLOWING;
					if (child === node1) return DocumentPosition.DOCUMENT_POSITION_PRECEDING;
					if (chain2.indexOf(child) >= 0) return DocumentPosition.DOCUMENT_POSITION_FOLLOWING;
					if (chain1.indexOf(child) >= 0) return DocumentPosition.DOCUMENT_POSITION_PRECEDING;
				}
				return 0;
			}
		};
		/**
		* Encodes special XML characters to their corresponding entities.
		*
		* @param {string} c
		* The character to be encoded.
		* @returns {string}
		* The encoded character.
		* @private
		*/
		function _xmlEncoder(c) {
			return c == "<" && "&lt;" || c == ">" && "&gt;" || c == "&" && "&amp;" || c == "\"" && "&quot;" || "&#" + c.charCodeAt() + ";";
		}
		copy(NodeType, Node);
		copy(NodeType, Node.prototype);
		copy(DocumentPosition, Node);
		copy(DocumentPosition, Node.prototype);
		/**
		* Visits every node in the subtree rooted at `node` in depth-first pre-order.
		*
		* Delegates to {@link walkDOM} for traversal. The `callback` is called on each node;
		* if it returns a truthy value, traversal stops immediately.
		*
		* @param {Node} node
		* Root of the subtree to visit.
		* @param {function(Node): *} callback
		* Called for each node. A truthy return value stops traversal early.
		*/
		function _visitNode(node, callback) {
			walkDOM(node, null, { enter: function(n) {
				return callback(n) ? walkDOM.STOP : true;
			} });
		}
		/**
		* Depth-first pre/post-order DOM tree walker.
		*
		* Visits every node in the subtree rooted at `node`. For each node:
		*
		* 1. Calls `callbacks.enter(node, context)` before descending into the node's children. The
		* return value becomes the `context` passed to each child's `enter` call and to the matching
		* `exit` call.
		* 2. If `enter` returns `null` or `undefined`, the node's children are skipped;
		* sibling traversal continues normally.
		* 3. If `enter` returns `walkDOM.STOP`, the entire traversal is aborted immediately — no
		* further `enter` or `exit` calls are made.
		* 4. `lastChild` and `previousSibling` are read **after** `enter` returns, so `enter` may
		* safely modify the node's own child list before the walker descends. Modifying siblings of
		* the current node or any other part of the tree produces unpredictable results: nodes already
		* queued on the stack are visited regardless of DOM changes, and newly inserted nodes outside
		* the current child list are never visited.
		* 5. Calls `callbacks.exit(node, context)` (if provided) after all of a node's children have
		* been visited, passing the same `context` that `enter`
		* returned for that node.
		*
		* This implementation uses an explicit stack and does not recurse — it is safe on arbitrarily
		* deep trees.
		*
		* @param {Node} node
		* Root of the subtree to walk.
		* @param {*} context
		* Initial context value passed to the root node's `enter`.
		* @param {{ enter: function(Node, *): *, exit?: function(Node, *): void }} callbacks
		* @returns {void | walkDOM.STOP}
		* @see ../docs/walk-dom.md.
		*/
		function walkDOM(node, context, callbacks) {
			var stack = [{
				node,
				context,
				phase: walkDOM.ENTER
			}];
			while (stack.length > 0) {
				var frame = stack.pop();
				if (frame.phase === walkDOM.ENTER) {
					var childContext = callbacks.enter(frame.node, frame.context);
					if (childContext === walkDOM.STOP) return walkDOM.STOP;
					stack.push({
						node: frame.node,
						context: childContext,
						phase: walkDOM.EXIT
					});
					if (childContext === null || childContext === void 0) continue;
					var child = frame.node.lastChild;
					while (child) {
						stack.push({
							node: child,
							context: childContext,
							phase: walkDOM.ENTER
						});
						child = child.previousSibling;
					}
				} else if (callbacks.exit) callbacks.exit(frame.node, frame.context);
			}
		}
		/**
		* Sentinel value returned from a `walkDOM` `enter` callback to abort the entire traversal
		* immediately.
		*
		* @type {symbol}
		*/
		walkDOM.STOP = Symbol("walkDOM.STOP");
		/**
		* Phase constant for a stack frame that has not yet been visited.
		* The `enter` callback is called and children are scheduled.
		*
		* @type {number}
		*/
		walkDOM.ENTER = 0;
		/**
		* Phase constant for a stack frame whose subtree has been fully visited.
		* The `exit` callback is called.
		*
		* @type {number}
		*/
		walkDOM.EXIT = 1;
		/**
		* @typedef DocumentOptions
		* @property {string} [contentType=MIME_TYPE.XML_APPLICATION]
		*/
		/**
		* The Document interface describes the common properties and methods for any kind of document.
		*
		* It should usually be created using `new DOMImplementation().createDocument(...)`
		* or `new DOMImplementation().createHTMLDocument(...)`.
		*
		* The constructor is considered a private API and offers to initially set the `contentType`
		* property via it's options parameter.
		*
		* @class
		* @param {Symbol} symbol
		* @param {DocumentOptions} [options]
		* @augments Node
		* @private
		* @see https://developer.mozilla.org/en-US/docs/Web/API/Document
		* @see https://dom.spec.whatwg.org/#interface-document
		*/
		function Document(symbol, options) {
			checkSymbol(symbol);
			var opt = options || {};
			this.ownerDocument = this;
			/**
			* The mime type of the document is determined at creation time and can not be modified.
			*
			* @type {string}
			* @see https://dom.spec.whatwg.org/#concept-document-content-type
			* @see {@link DOMImplementation}
			* @see {@link MIME_TYPE}
			* @readonly
			*/
			this.contentType = opt.contentType || MIME_TYPE.XML_APPLICATION;
			/**
			* @type {'html' | 'xml'}
			* @see https://dom.spec.whatwg.org/#concept-document-type
			* @see {@link DOMImplementation}
			* @readonly
			*/
			this.type = isHTMLMimeType(this.contentType) ? "html" : "xml";
		}
		/**
		* Updates the namespace mapping of an element when a new attribute is added.
		*
		* @param {Document} doc
		* The document that the element belongs to.
		* @param {Element} el
		* The element to which the attribute is being added.
		* @param {Attr} newAttr
		* The new attribute being added.
		* @private
		*/
		function _onAddAttribute(doc, el, newAttr) {
			doc && doc._inc++;
			if (newAttr.namespaceURI === NAMESPACE.XMLNS) el._nsMap[newAttr.prefix ? newAttr.localName : ""] = newAttr.value;
		}
		/**
		* Updates the namespace mapping of an element when an attribute is removed.
		*
		* @param {Document} doc
		* The document that the element belongs to.
		* @param {Element} el
		* The element from which the attribute is being removed.
		* @param {Attr} newAttr
		* The attribute being removed.
		* @param {boolean} remove
		* Indicates whether the attribute is to be removed.
		* @private
		*/
		function _onRemoveAttribute(doc, el, newAttr, remove) {
			doc && doc._inc++;
			if (newAttr.namespaceURI === NAMESPACE.XMLNS) delete el._nsMap[newAttr.prefix ? newAttr.localName : ""];
		}
		/**
		* Updates `parent.childNodes`, adjusting the indexed items and its `length`.
		* If `newChild` is provided and has no nextSibling, it will be appended.
		* Otherwise, it's assumed that an item has been removed or inserted,
		* and `parent.firstNode` and its `.nextSibling` to re-indexing all child nodes of `parent`.
		*
		* @param {Document} doc
		* The parent document of `el`.
		* @param {Node} parent
		* The parent node whose childNodes list needs to be updated.
		* @param {Node} [newChild]
		* The new child node to be appended. If not provided, the function assumes a node has been
		* removed.
		* @private
		*/
		function _onUpdateChild(doc, parent, newChild) {
			if (doc && doc._inc) {
				doc._inc++;
				var childNodes = parent.childNodes;
				if (newChild && !newChild.nextSibling) childNodes[childNodes.length++] = newChild;
				else {
					var child = parent.firstChild;
					var i = 0;
					while (child) {
						childNodes[i++] = child;
						child = child.nextSibling;
					}
					childNodes.length = i;
					delete childNodes[childNodes.length];
				}
			}
		}
		/**
		* Removes the connections between `parentNode` and `child`
		* and any existing `child.previousSibling` or `child.nextSibling`.
		*
		* @param {Node} parentNode
		* The parent node from which the child node is to be removed.
		* @param {Node} child
		* The child node to be removed from the parentNode.
		* @returns {Node}
		* Returns the child node that was removed.
		* @throws {DOMException}
		* With code:
		* - {@link DOMException.NOT_FOUND_ERR} If the parentNode is not the parent of the child node.
		* @private
		* @see https://github.com/xmldom/xmldom/issues/135
		* @see https://github.com/xmldom/xmldom/issues/145
		*/
		function _removeChild(parentNode, child) {
			if (parentNode !== child.parentNode) throw new DOMException(DOMException.NOT_FOUND_ERR, "child's parent is not parent");
			var oldPreviousSibling = child.previousSibling;
			var oldNextSibling = child.nextSibling;
			if (oldPreviousSibling) oldPreviousSibling.nextSibling = oldNextSibling;
			else parentNode.firstChild = oldNextSibling;
			if (oldNextSibling) oldNextSibling.previousSibling = oldPreviousSibling;
			else parentNode.lastChild = oldPreviousSibling;
			_onUpdateChild(parentNode.ownerDocument, parentNode);
			child.parentNode = null;
			child.previousSibling = null;
			child.nextSibling = null;
			return child;
		}
		/**
		* Returns `true` if `node` can be a parent for insertion.
		*
		* @param {Node} node
		* @returns {boolean}
		*/
		function hasValidParentNodeType(node) {
			return node && (node.nodeType === Node.DOCUMENT_NODE || node.nodeType === Node.DOCUMENT_FRAGMENT_NODE || node.nodeType === Node.ELEMENT_NODE);
		}
		/**
		* Returns `true` if `node` can be inserted according to it's `nodeType`.
		*
		* @param {Node} node
		* @returns {boolean}
		*/
		function hasInsertableNodeType(node) {
			return node && (node.nodeType === Node.CDATA_SECTION_NODE || node.nodeType === Node.COMMENT_NODE || node.nodeType === Node.DOCUMENT_FRAGMENT_NODE || node.nodeType === Node.DOCUMENT_TYPE_NODE || node.nodeType === Node.ELEMENT_NODE || node.nodeType === Node.PROCESSING_INSTRUCTION_NODE || node.nodeType === Node.TEXT_NODE);
		}
		/**
		* Returns true if `node` is a DOCTYPE node.
		*
		* @param {Node} node
		* @returns {boolean}
		*/
		function isDocTypeNode(node) {
			return node && node.nodeType === Node.DOCUMENT_TYPE_NODE;
		}
		/**
		* Returns true if the node is an element.
		*
		* @param {Node} node
		* @returns {boolean}
		*/
		function isElementNode(node) {
			return node && node.nodeType === Node.ELEMENT_NODE;
		}
		/**
		* Returns true if `node` is a text node.
		*
		* @param {Node} node
		* @returns {boolean}
		*/
		function isTextNode(node) {
			return node && node.nodeType === Node.TEXT_NODE;
		}
		/**
		* Check if en element node can be inserted before `child`, or at the end if child is falsy,
		* according to the presence and position of a doctype node on the same level.
		*
		* @param {Document} doc
		* The document node.
		* @param {Node} child
		* The node that would become the nextSibling if the element would be inserted.
		* @returns {boolean}
		* `true` if an element can be inserted before child.
		* @private
		*/
		function isElementInsertionPossible(doc, child) {
			var parentChildNodes = doc.childNodes || [];
			if (find(parentChildNodes, isElementNode) || isDocTypeNode(child)) return false;
			var docTypeNode = find(parentChildNodes, isDocTypeNode);
			return !(child && docTypeNode && parentChildNodes.indexOf(docTypeNode) > parentChildNodes.indexOf(child));
		}
		/**
		* Check if en element node can be inserted before `child`, or at the end if child is falsy,
		* according to the presence and position of a doctype node on the same level.
		*
		* @param {Node} doc
		* The document node.
		* @param {Node} child
		* The node that would become the nextSibling if the element would be inserted.
		* @returns {boolean}
		* `true` if an element can be inserted before child.
		* @private
		*/
		function isElementReplacementPossible(doc, child) {
			var parentChildNodes = doc.childNodes || [];
			function hasElementChildThatIsNotChild(node) {
				return isElementNode(node) && node !== child;
			}
			if (find(parentChildNodes, hasElementChildThatIsNotChild)) return false;
			var docTypeNode = find(parentChildNodes, isDocTypeNode);
			return !(child && docTypeNode && parentChildNodes.indexOf(docTypeNode) > parentChildNodes.indexOf(child));
		}
		/**
		* Asserts pre-insertion validity of a node into a parent before a child.
		* Throws errors for invalid node combinations that would result in an ill-formed DOM.
		*
		* @param {Node} parent
		* The parent node to insert `node` into.
		* @param {Node} node
		* The node to insert.
		* @param {Node | null} child
		* The node that should become the `nextSibling` of `node`. If null, no sibling is considered.
		* @throws {DOMException}
		* With code:
		* - {@link DOMException.HIERARCHY_REQUEST_ERR} If `parent` is not a Document,
		* DocumentFragment, or Element node.
		* - {@link DOMException.HIERARCHY_REQUEST_ERR} If `node` is a host-including inclusive
		* ancestor of `parent`. (Currently not implemented)
		* - {@link DOMException.NOT_FOUND_ERR} If `child` is non-null and its `parent` is not
		* `parent`.
		* - {@link DOMException.HIERARCHY_REQUEST_ERR} If `node` is not a DocumentFragment,
		* DocumentType, Element, or CharacterData node.
		* - {@link DOMException.HIERARCHY_REQUEST_ERR} If either `node` is a Text node and `parent` is
		* a document, or if `node` is a doctype and `parent` is not a document.
		* @private
		* @see https://dom.spec.whatwg.org/#concept-node-ensure-pre-insertion-validity
		* @see https://dom.spec.whatwg.org/#concept-node-replace
		*/
		function assertPreInsertionValidity1to5(parent, node, child) {
			if (!hasValidParentNodeType(parent)) throw new DOMException(DOMException.HIERARCHY_REQUEST_ERR, "Unexpected parent node type " + parent.nodeType);
			if (child && child.parentNode !== parent) throw new DOMException(DOMException.NOT_FOUND_ERR, "child not in parent");
			if (!hasInsertableNodeType(node) || isDocTypeNode(node) && parent.nodeType !== Node.DOCUMENT_NODE) throw new DOMException(DOMException.HIERARCHY_REQUEST_ERR, "Unexpected node type " + node.nodeType + " for parent node type " + parent.nodeType);
		}
		/**
		* Asserts pre-insertion validity of a node into a document before a child.
		* Throws errors for invalid node combinations that would result in an ill-formed DOM.
		*
		* @param {Document} parent
		* The parent node to insert `node` into.
		* @param {Node} node
		* The node to insert.
		* @param {Node | undefined} child
		* The node that should become the `nextSibling` of `node`. If undefined, no sibling is
		* considered.
		* @returns {Node}
		* @throws {DOMException}
		* With code:
		* - {@link DOMException.HIERARCHY_REQUEST_ERR} If `node` is a DocumentFragment with more than
		* one element child or has a Text node child.
		* - {@link DOMException.HIERARCHY_REQUEST_ERR} If `node` is a DocumentFragment with one
		* element child and either `parent` has an element child, `child` is a doctype, or `child` is
		* non-null and a doctype is following `child`.
		* - {@link DOMException.HIERARCHY_REQUEST_ERR} If `node` is an Element and `parent` has an
		* element child, `child` is a doctype, or `child` is non-null and a doctype is following
		* `child`.
		* - {@link DOMException.HIERARCHY_REQUEST_ERR} If `node` is a DocumentType and `parent` has a
		* doctype child, `child` is non-null and an element is preceding `child`, or `child` is null
		* and `parent` has an element child.
		* @private
		* @see https://dom.spec.whatwg.org/#concept-node-ensure-pre-insertion-validity
		* @see https://dom.spec.whatwg.org/#concept-node-replace
		*/
		function assertPreInsertionValidityInDocument(parent, node, child) {
			var parentChildNodes = parent.childNodes || [];
			var nodeChildNodes = node.childNodes || [];
			if (node.nodeType === Node.DOCUMENT_FRAGMENT_NODE) {
				var nodeChildElements = nodeChildNodes.filter(isElementNode);
				if (nodeChildElements.length > 1 || find(nodeChildNodes, isTextNode)) throw new DOMException(DOMException.HIERARCHY_REQUEST_ERR, "More than one element or text in fragment");
				if (nodeChildElements.length === 1 && !isElementInsertionPossible(parent, child)) throw new DOMException(DOMException.HIERARCHY_REQUEST_ERR, "Element in fragment can not be inserted before doctype");
			}
			if (isElementNode(node)) {
				if (!isElementInsertionPossible(parent, child)) throw new DOMException(DOMException.HIERARCHY_REQUEST_ERR, "Only one element can be added and only after doctype");
			}
			if (isDocTypeNode(node)) {
				if (find(parentChildNodes, isDocTypeNode)) throw new DOMException(DOMException.HIERARCHY_REQUEST_ERR, "Only one doctype is allowed");
				var parentElementChild = find(parentChildNodes, isElementNode);
				if (child && parentChildNodes.indexOf(parentElementChild) < parentChildNodes.indexOf(child)) throw new DOMException(DOMException.HIERARCHY_REQUEST_ERR, "Doctype can only be inserted before an element");
				if (!child && parentElementChild) throw new DOMException(DOMException.HIERARCHY_REQUEST_ERR, "Doctype can not be appended since element is present");
			}
		}
		/**
		* @param {Document} parent
		* The parent node to insert `node` into.
		* @param {Node} node
		* The node to insert.
		* @param {Node | undefined} child
		* the node that should become the `nextSibling` of `node`
		* @returns {Node}
		* @throws {DOMException}
		* For several node combinations that would create a DOM that is not well-formed.
		* @throws {DOMException}
		* If `child` is provided but is not a child of `parent`.
		* @private
		* @see https://dom.spec.whatwg.org/#concept-node-ensure-pre-insertion-validity
		* @see https://dom.spec.whatwg.org/#concept-node-replace
		*/
		function assertPreReplacementValidityInDocument(parent, node, child) {
			var parentChildNodes = parent.childNodes || [];
			var nodeChildNodes = node.childNodes || [];
			if (node.nodeType === Node.DOCUMENT_FRAGMENT_NODE) {
				var nodeChildElements = nodeChildNodes.filter(isElementNode);
				if (nodeChildElements.length > 1 || find(nodeChildNodes, isTextNode)) throw new DOMException(DOMException.HIERARCHY_REQUEST_ERR, "More than one element or text in fragment");
				if (nodeChildElements.length === 1 && !isElementReplacementPossible(parent, child)) throw new DOMException(DOMException.HIERARCHY_REQUEST_ERR, "Element in fragment can not be inserted before doctype");
			}
			if (isElementNode(node)) {
				if (!isElementReplacementPossible(parent, child)) throw new DOMException(DOMException.HIERARCHY_REQUEST_ERR, "Only one element can be added and only after doctype");
			}
			if (isDocTypeNode(node)) {
				function hasDoctypeChildThatIsNotChild(node) {
					return isDocTypeNode(node) && node !== child;
				}
				if (find(parentChildNodes, hasDoctypeChildThatIsNotChild)) throw new DOMException(DOMException.HIERARCHY_REQUEST_ERR, "Only one doctype is allowed");
				var parentElementChild = find(parentChildNodes, isElementNode);
				if (child && parentChildNodes.indexOf(parentElementChild) < parentChildNodes.indexOf(child)) throw new DOMException(DOMException.HIERARCHY_REQUEST_ERR, "Doctype can only be inserted before an element");
			}
		}
		/**
		* Inserts a node into a parent node before a child node.
		*
		* @param {Node} parent
		* The parent node to insert the node into.
		* @param {Node} node
		* The node to insert into the parent.
		* @param {Node | null} child
		* The node that should become the next sibling of the node.
		* If null, the function inserts the node at the end of the children of the parent node.
		* @param {Function} [_inDocumentAssertion]
		* An optional function to check pre-insertion validity if parent is a document node.
		* Defaults to {@link assertPreInsertionValidityInDocument}
		* @returns {Node}
		* Returns the inserted node.
		* @throws {DOMException}
		* Throws a DOMException if inserting the node would result in a DOM tree that is not
		* well-formed. See {@link assertPreInsertionValidity1to5},
		* {@link assertPreInsertionValidityInDocument}.
		* @throws {DOMException}
		* Throws a DOMException if child is provided but is not a child of the parent. See
		* {@link Node.removeChild}
		* @private
		* @see https://dom.spec.whatwg.org/#concept-node-ensure-pre-insertion-validity
		*/
		function _insertBefore(parent, node, child, _inDocumentAssertion) {
			assertPreInsertionValidity1to5(parent, node, child);
			if (parent.nodeType === Node.DOCUMENT_NODE) (_inDocumentAssertion || assertPreInsertionValidityInDocument)(parent, node, child);
			var cp = node.parentNode;
			if (cp) cp.removeChild(node);
			if (node.nodeType === DOCUMENT_FRAGMENT_NODE) {
				var newFirst = node.firstChild;
				if (newFirst == null) return node;
				var newLast = node.lastChild;
			} else newFirst = newLast = node;
			var pre = child ? child.previousSibling : parent.lastChild;
			newFirst.previousSibling = pre;
			newLast.nextSibling = child;
			if (pre) pre.nextSibling = newFirst;
			else parent.firstChild = newFirst;
			if (child == null) parent.lastChild = newLast;
			else child.previousSibling = newLast;
			do
				newFirst.parentNode = parent;
			while (newFirst !== newLast && (newFirst = newFirst.nextSibling));
			_onUpdateChild(parent.ownerDocument || parent, parent, node);
			if (node.nodeType == DOCUMENT_FRAGMENT_NODE) node.firstChild = node.lastChild = null;
			return node;
		}
		Document.prototype = {
			/**
			* The implementation that created this document.
			*
			* @type DOMImplementation
			* @readonly
			*/
			implementation: null,
			nodeName: "#document",
			nodeType: DOCUMENT_NODE,
			/**
			* The DocumentType node of the document.
			*
			* @type DocumentType
			* @readonly
			*/
			doctype: null,
			documentElement: null,
			_inc: 1,
			insertBefore: function(newChild, refChild) {
				if (newChild.nodeType === DOCUMENT_FRAGMENT_NODE) {
					var child = newChild.firstChild;
					while (child) {
						var next = child.nextSibling;
						this.insertBefore(child, refChild);
						child = next;
					}
					return newChild;
				}
				_insertBefore(this, newChild, refChild);
				newChild.ownerDocument = this;
				if (this.documentElement === null && newChild.nodeType === ELEMENT_NODE) this.documentElement = newChild;
				return newChild;
			},
			removeChild: function(oldChild) {
				var removed = _removeChild(this, oldChild);
				if (removed === this.documentElement) this.documentElement = null;
				return removed;
			},
			replaceChild: function(newChild, oldChild) {
				_insertBefore(this, newChild, oldChild, assertPreReplacementValidityInDocument);
				newChild.ownerDocument = this;
				if (oldChild) this.removeChild(oldChild);
				if (isElementNode(newChild)) this.documentElement = newChild;
			},
			/**
			* Imports a node from another document into this document, creating a new copy owned by this
			* document. The source node and its subtree are not modified.
			*
			* @param {Node} importedNode
			* The node to import.
			* @param {boolean} deep
			* If true, the contents of the node are recursively imported.
			* If false, only the node itself (and its attributes, if it is an element) are imported.
			* @returns {Node}
			* Returns the newly created import of the node.
			* @see {@link importNode}
			* @see {@link https://dom.spec.whatwg.org/#dom-document-importnode}
			*/
			importNode: function(importedNode, deep) {
				return importNode(this, importedNode, deep);
			},
			getElementById: function(id) {
				var rtv = null;
				_visitNode(this.documentElement, function(node) {
					if (node.nodeType == ELEMENT_NODE) {
						if (node.getAttribute("id") == id) {
							rtv = node;
							return true;
						}
					}
				});
				return rtv;
			},
			/**
			* Creates a new `Element` that is owned by this `Document`.
			* In HTML Documents `localName` is the lower cased `tagName`,
			* otherwise no transformation is being applied.
			* When `contentType` implies the HTML namespace, it will be set as `namespaceURI`.
			*
			* __This implementation differs from the specification:__ - The provided name is not checked
			* against the `Name` production,
			* so no related error will be thrown.
			* - There is no interface `HTMLElement`, it is always an `Element`.
			* - There is no support for a second argument to indicate using custom elements.
			*
			* @param {string} tagName
			* @returns {Element}
			* @see https://developer.mozilla.org/en-US/docs/Web/API/Document/createElement
			* @see https://dom.spec.whatwg.org/#dom-document-createelement
			* @see https://dom.spec.whatwg.org/#concept-create-element
			*/
			createElement: function(tagName) {
				var node = new Element(PDC);
				node.ownerDocument = this;
				if (this.type === "html") tagName = tagName.toLowerCase();
				if (hasDefaultHTMLNamespace(this.contentType)) node.namespaceURI = NAMESPACE.HTML;
				node.nodeName = tagName;
				node.tagName = tagName;
				node.localName = tagName;
				node.childNodes = new NodeList();
				var attrs = node.attributes = new NamedNodeMap();
				attrs._ownerElement = node;
				return node;
			},
			/**
			* @returns {DocumentFragment}
			*/
			createDocumentFragment: function() {
				var node = new DocumentFragment(PDC);
				node.ownerDocument = this;
				node.childNodes = new NodeList();
				return node;
			},
			/**
			* @param {string} data
			* @returns {Text}
			*/
			createTextNode: function(data) {
				var node = new Text(PDC);
				node.ownerDocument = this;
				node.childNodes = new NodeList();
				node.appendData(data);
				return node;
			},
			/**
			* @param {string} data
			* @returns {Comment}
			* @see https://dom.spec.whatwg.org/#dom-document-createcomment
			* @see https://www.w3.org/TR/xml/#NT-Comment XML 1.0 production [15]
			* @see https://www.w3.org/TR/DOM-Parsing/#dfn-concept-serialize-xml §3.2.1.3
			*
			*      Note: no validation is performed at creation time. When the resulting document is
			*      serialized with `requireWellFormed: true`, the serializer throws `InvalidStateError`
			*      if the comment data contains `--` anywhere, ends with `-`, or contains characters
			*      outside the XML Char production (W3C DOM Parsing §3.2.1.3). Without that option the
			*      data is emitted verbatim.
			*/
			createComment: function(data) {
				var node = new Comment(PDC);
				node.ownerDocument = this;
				node.childNodes = new NodeList();
				node.appendData(data);
				return node;
			},
			/**
			* Returns a new CDATASection node whose data is `data`.
			*
			* __This implementation differs from the specification:__ - calling this method on an HTML
			* document does not throw `NotSupportedError`.
			*
			* @param {string} data
			* @returns {CDATASection}
			* @throws {DOMException}
			* With code `INVALID_CHARACTER_ERR` if `data` contains `"]]>"`.
			* @see https://developer.mozilla.org/en-US/docs/Web/API/Document/createCDATASection
			* @see https://dom.spec.whatwg.org/#dom-document-createcdatasection
			*/
			createCDATASection: function(data) {
				if (data.indexOf("]]>") !== -1) throw new DOMException(DOMException.INVALID_CHARACTER_ERR, "data contains \"]]>\"");
				var node = new CDATASection(PDC);
				node.ownerDocument = this;
				node.childNodes = new NodeList();
				node.appendData(data);
				return node;
			},
			/**
			* Returns a ProcessingInstruction node whose target is target and data is data.
			*
			* __This behavior is slightly different from the in the specs__:
			* - it does not do any input validation on the arguments and doesn't throw
			* "InvalidCharacterError".
			*
			* Note: When the resulting document is serialized with `requireWellFormed: true`, the
			* serializer throws `InvalidStateError` if `.target` is not a valid XML `NCName` (a `Name`
			* with no colon) or is an ASCII case-insensitive match for `"xml"`, or if `.data` contains
			* `?>` or characters outside the XML Char production (W3C DOM Parsing §3.2.1.7). Without that
			* option the target and data are emitted verbatim.
			*
			* @param {string} target
			* @param {string} data
			* @returns {ProcessingInstruction}
			* @see https://developer.mozilla.org/docs/Web/API/Document/createProcessingInstruction
			* @see https://dom.spec.whatwg.org/#dom-document-createprocessinginstruction
			* @see https://www.w3.org/TR/DOM-Parsing/#dfn-concept-serialize-xml §3.2.1.7
			*/
			createProcessingInstruction: function(target, data) {
				var node = new ProcessingInstruction(PDC);
				node.ownerDocument = this;
				node.childNodes = new NodeList();
				node.nodeName = node.target = target;
				node.nodeValue = node.data = data;
				return node;
			},
			/**
			* Creates an `Attr` node that is owned by this document.
			* In HTML Documents `localName` is the lower cased `name`,
			* otherwise no transformation is being applied.
			*
			* __This implementation differs from the specification:__ - The provided name is not checked
			* against the `Name` production,
			* so no related error will be thrown.
			*
			* @param {string} name
			* @returns {Attr}
			* @see https://developer.mozilla.org/en-US/docs/Web/API/Document/createAttribute
			* @see https://dom.spec.whatwg.org/#dom-document-createattribute
			*/
			createAttribute: function(name) {
				if (!g.QName_exact.test(name)) throw new DOMException(DOMException.INVALID_CHARACTER_ERR, "invalid character in name \"" + name + "\"");
				if (this.type === "html") name = name.toLowerCase();
				return this._createAttribute(name);
			},
			_createAttribute: function(name) {
				var node = new Attr(PDC);
				node.ownerDocument = this;
				node.childNodes = new NodeList();
				node.name = name;
				node.nodeName = name;
				node.localName = name;
				node.specified = true;
				return node;
			},
			/**
			* Creates an EntityReference object.
			* The current implementation does not fill the `childNodes` with those of the corresponding
			* `Entity`
			*
			* The `name` is validated against the XML `Name` production at creation time; an invalid name
			* throws `InvalidCharacterError`. When the resulting node is serialized with
			* `requireWellFormed: true`, the serializer re-validates `nodeName` against the XML `Name`
			* production and throws `InvalidStateError` if a later `nodeName` mutation made it invalid;
			* without that option the name is emitted verbatim.
			*
			* __This implementation differs from the specification:__ xmldom does not expand entities —
			* the parser resolves entity references inline and never constructs `EntityReference` nodes,
			* so this method is the only producer.
			*
			* @deprecated
			* In DOM Level 4.
			* @param {string} name
			* The name of the entity to reference. No namespace well-formedness checks are performed.
			* @returns {EntityReference}
			* @throws {DOMException}
			* With code `INVALID_CHARACTER_ERR` when `name` is not a valid XML `Name`.
			* @throws {DOMException}
			* with code `NOT_SUPPORTED_ERR` when the document is of type `html`
			* @see https://www.w3.org/TR/DOM-Level-3-Core/core.html#ID-392B75AE
			*/
			createEntityReference: function(name) {
				if (!g.Name_exact.test(name)) throw new DOMException(DOMException.INVALID_CHARACTER_ERR, "not a valid xml name \"" + name + "\"");
				if (this.type === "html") throw new DOMException("document is an html document", DOMExceptionName.NotSupportedError);
				var node = new EntityReference(PDC);
				node.ownerDocument = this;
				node.childNodes = new NodeList();
				node.nodeName = name;
				return node;
			},
			/**
			* @param {string} namespaceURI
			* @param {string} qualifiedName
			* @returns {Element}
			*/
			createElementNS: function(namespaceURI, qualifiedName) {
				var validated = validateAndExtract(namespaceURI, qualifiedName);
				var node = new Element(PDC);
				var attrs = node.attributes = new NamedNodeMap();
				node.childNodes = new NodeList();
				node.ownerDocument = this;
				node.nodeName = qualifiedName;
				node.tagName = qualifiedName;
				node.namespaceURI = validated[0];
				node.prefix = validated[1];
				node.localName = validated[2];
				attrs._ownerElement = node;
				return node;
			},
			/**
			* @param {string} namespaceURI
			* @param {string} qualifiedName
			* @returns {Attr}
			*/
			createAttributeNS: function(namespaceURI, qualifiedName) {
				var validated = validateAndExtract(namespaceURI, qualifiedName);
				var node = new Attr(PDC);
				node.ownerDocument = this;
				node.childNodes = new NodeList();
				node.nodeName = qualifiedName;
				node.name = qualifiedName;
				node.specified = true;
				node.namespaceURI = validated[0];
				node.prefix = validated[1];
				node.localName = validated[2];
				return node;
			}
		};
		_extends(Document, Node);
		function Element(symbol) {
			checkSymbol(symbol);
			this._nsMap = Object.create(null);
		}
		Element.prototype = {
			nodeType: ELEMENT_NODE,
			/**
			* The attributes of this element.
			*
			* @type {NamedNodeMap | null}
			*/
			attributes: null,
			getQualifiedName: function() {
				return this.prefix ? this.prefix + ":" + this.localName : this.localName;
			},
			_isInHTMLDocumentAndNamespace: function() {
				return this.ownerDocument.type === "html" && this.namespaceURI === NAMESPACE.HTML;
			},
			/**
			* Implementaton of Level2 Core function hasAttributes.
			*
			* @returns {boolean}
			* True if attribute list is not empty.
			* @see https://www.w3.org/TR/DOM-Level-2-Core/#core-ID-NodeHasAttrs
			*/
			hasAttributes: function() {
				return !!(this.attributes && this.attributes.length);
			},
			hasAttribute: function(name) {
				return !!this.getAttributeNode(name);
			},
			/**
			* Returns element’s first attribute whose qualified name is `name`, and `null`
			* if there is no such attribute.
			*
			* @param {string} name
			* @returns {string | null}
			*/
			getAttribute: function(name) {
				var attr = this.getAttributeNode(name);
				return attr ? attr.value : null;
			},
			getAttributeNode: function(name) {
				if (this._isInHTMLDocumentAndNamespace()) name = name.toLowerCase();
				return this.attributes.getNamedItem(name);
			},
			/**
			* Sets the value of element’s first attribute whose qualified name is qualifiedName to value.
			*
			* @param {string} name
			* @param {string} value
			*/
			setAttribute: function(name, value) {
				if (this._isInHTMLDocumentAndNamespace()) name = name.toLowerCase();
				var attr = this.getAttributeNode(name);
				if (attr) attr.value = attr.nodeValue = "" + value;
				else {
					attr = this.ownerDocument._createAttribute(name);
					attr.value = attr.nodeValue = "" + value;
					this.setAttributeNode(attr);
				}
			},
			removeAttribute: function(name) {
				var attr = this.getAttributeNode(name);
				attr && this.removeAttributeNode(attr);
			},
			setAttributeNode: function(newAttr) {
				return this.attributes.setNamedItem(newAttr);
			},
			setAttributeNodeNS: function(newAttr) {
				return this.attributes.setNamedItemNS(newAttr);
			},
			removeAttributeNode: function(oldAttr) {
				return this.attributes.removeNamedItem(oldAttr.nodeName);
			},
			removeAttributeNS: function(namespaceURI, localName) {
				var old = this.getAttributeNodeNS(namespaceURI, localName);
				old && this.removeAttributeNode(old);
			},
			hasAttributeNS: function(namespaceURI, localName) {
				return this.getAttributeNodeNS(namespaceURI, localName) != null;
			},
			/**
			* Returns element’s attribute whose namespace is `namespaceURI` and local name is
			* `localName`,
			* or `null` if there is no such attribute.
			*
			* @param {string} namespaceURI
			* @param {string} localName
			* @returns {string | null}
			*/
			getAttributeNS: function(namespaceURI, localName) {
				var attr = this.getAttributeNodeNS(namespaceURI, localName);
				return attr ? attr.value : null;
			},
			/**
			* Sets the value of element’s attribute whose namespace is `namespaceURI` and local name is
			* `localName` to value.
			*
			* @param {string} namespaceURI
			* @param {string} qualifiedName
			* @param {string} value
			* @see https://dom.spec.whatwg.org/#dom-element-setattributens
			*/
			setAttributeNS: function(namespaceURI, qualifiedName, value) {
				var localName = validateAndExtract(namespaceURI, qualifiedName)[2];
				var attr = this.getAttributeNodeNS(namespaceURI, localName);
				if (attr) attr.value = attr.nodeValue = "" + value;
				else {
					attr = this.ownerDocument.createAttributeNS(namespaceURI, qualifiedName);
					attr.value = attr.nodeValue = "" + value;
					this.setAttributeNode(attr);
				}
			},
			getAttributeNodeNS: function(namespaceURI, localName) {
				return this.attributes.getNamedItemNS(namespaceURI, localName);
			},
			/**
			* Returns a LiveNodeList of all child elements which have **all** of the given class name(s).
			*
			* Returns an empty list if `classNames` is an empty string or only contains HTML white space
			* characters.
			*
			* Warning: This returns a live LiveNodeList.
			* Changes in the DOM will reflect in the array as the changes occur.
			* If an element selected by this array no longer qualifies for the selector,
			* it will automatically be removed. Be aware of this for iteration purposes.
			*
			* @param {string} classNames
			* Is a string representing the class name(s) to match; multiple class names are separated by
			* (ASCII-)whitespace.
			* @see https://developer.mozilla.org/en-US/docs/Web/API/Element/getElementsByClassName
			* @see https://developer.mozilla.org/en-US/docs/Web/API/Document/getElementsByClassName
			* @see https://dom.spec.whatwg.org/#concept-getelementsbyclassname
			*/
			getElementsByClassName: function(classNames) {
				var classNamesSet = toOrderedSet(classNames);
				return new LiveNodeList(this, function(base) {
					var ls = [];
					if (classNamesSet.length > 0) _visitNode(base, function(node) {
						if (node !== base && node.nodeType === ELEMENT_NODE) {
							var nodeClassNames = node.getAttribute("class");
							if (nodeClassNames) {
								var matches = classNames === nodeClassNames;
								if (!matches) {
									var nodeClassNamesSet = toOrderedSet(nodeClassNames);
									matches = classNamesSet.every(arrayIncludes(nodeClassNamesSet));
								}
								if (matches) ls.push(node);
							}
						}
					});
					return ls;
				});
			},
			/**
			* Returns a LiveNodeList of elements with the given qualifiedName.
			* Searching for all descendants can be done by passing `*` as `qualifiedName`.
			*
			* All descendants of the specified element are searched, but not the element itself.
			* The returned list is live, which means it updates itself with the DOM tree automatically.
			* Therefore, there is no need to call `Element.getElementsByTagName()`
			* with the same element and arguments repeatedly if the DOM changes in between calls.
			*
			* When called on an HTML element in an HTML document,
			* `getElementsByTagName` lower-cases the argument before searching for it.
			* This is undesirable when trying to match camel-cased SVG elements (such as
			* `<linearGradient>`) in an HTML document.
			* Instead, use `Element.getElementsByTagNameNS()`,
			* which preserves the capitalization of the tag name.
			*
			* `Element.getElementsByTagName` is similar to `Document.getElementsByTagName()`,
			* except that it only searches for elements that are descendants of the specified element.
			*
			* @param {string} qualifiedName
			* @returns {LiveNodeList}
			* @see https://developer.mozilla.org/en-US/docs/Web/API/Element/getElementsByTagName
			* @see https://dom.spec.whatwg.org/#concept-getelementsbytagname
			*/
			getElementsByTagName: function(qualifiedName) {
				var isHTMLDocument = (this.nodeType === DOCUMENT_NODE ? this : this.ownerDocument).type === "html";
				var lowerQualifiedName = qualifiedName.toLowerCase();
				return new LiveNodeList(this, function(base) {
					var ls = [];
					_visitNode(base, function(node) {
						if (node === base || node.nodeType !== ELEMENT_NODE) return;
						if (qualifiedName === "*") ls.push(node);
						else if (node.getQualifiedName() === (isHTMLDocument && node.namespaceURI === NAMESPACE.HTML ? lowerQualifiedName : qualifiedName)) ls.push(node);
					});
					return ls;
				});
			},
			getElementsByTagNameNS: function(namespaceURI, localName) {
				return new LiveNodeList(this, function(base) {
					var ls = [];
					_visitNode(base, function(node) {
						if (node !== base && node.nodeType === ELEMENT_NODE && (namespaceURI === "*" || node.namespaceURI === namespaceURI) && (localName === "*" || node.localName == localName)) ls.push(node);
					});
					return ls;
				});
			}
		};
		Document.prototype.getElementsByClassName = Element.prototype.getElementsByClassName;
		Document.prototype.getElementsByTagName = Element.prototype.getElementsByTagName;
		Document.prototype.getElementsByTagNameNS = Element.prototype.getElementsByTagNameNS;
		_extends(Element, Node);
		function Attr(symbol) {
			checkSymbol(symbol);
			this.namespaceURI = null;
			this.prefix = null;
			this.ownerElement = null;
		}
		Attr.prototype.nodeType = ATTRIBUTE_NODE;
		_extends(Attr, Node);
		function CharacterData(symbol) {
			checkSymbol(symbol);
		}
		CharacterData.prototype = {
			data: "",
			substringData: function(offset, count) {
				return this.data.substring(offset, offset + count);
			},
			appendData: function(text) {
				text = this.data + text;
				this.nodeValue = this.data = text;
				this.length = text.length;
			},
			insertData: function(offset, text) {
				this.replaceData(offset, 0, text);
			},
			deleteData: function(offset, count) {
				this.replaceData(offset, count, "");
			},
			replaceData: function(offset, count, text) {
				var start = this.data.substring(0, offset);
				var end = this.data.substring(offset + count);
				text = start + text + end;
				this.nodeValue = this.data = text;
				this.length = text.length;
			}
		};
		_extends(CharacterData, Node);
		function Text(symbol) {
			checkSymbol(symbol);
		}
		Text.prototype = {
			nodeName: "#text",
			nodeType: TEXT_NODE,
			splitText: function(offset) {
				var text = this.data;
				var newText = text.substring(offset);
				text = text.substring(0, offset);
				this.data = this.nodeValue = text;
				this.length = text.length;
				var newNode = this.ownerDocument.createTextNode(newText);
				if (this.parentNode) this.parentNode.insertBefore(newNode, this.nextSibling);
				return newNode;
			}
		};
		_extends(Text, CharacterData);
		function Comment(symbol) {
			checkSymbol(symbol);
		}
		Comment.prototype = {
			nodeName: "#comment",
			nodeType: COMMENT_NODE
		};
		_extends(Comment, CharacterData);
		function CDATASection(symbol) {
			checkSymbol(symbol);
		}
		CDATASection.prototype = {
			nodeName: "#cdata-section",
			nodeType: CDATA_SECTION_NODE
		};
		_extends(CDATASection, Text);
		/**
		* @class DocumentType
		* @augments Node
		* @property {string} name
		* The doctype name, stored verbatim. Declared `readonly` by the WHATWG DOM spec; xmldom does
		* not enforce this constraint — direct property writes succeed and the written value is
		* serialized verbatim. When serialized with `requireWellFormed: true`, the serializer
		* validates the value against the XML `Name` production and throws `InvalidStateError` if it
		* does not match.
		* @property {string} publicId
		* The external subset public identifier, stored verbatim (including surrounding quotes).
		* Declared `readonly` by the WHATWG DOM spec; xmldom does not enforce this constraint —
		* direct property writes succeed and the written value is serialized verbatim.
		* When serialized with `requireWellFormed: true`, the serializer validates the value against
		* the XML `PubidLiteral` production and throws `InvalidStateError` if it does not match.
		* @property {string} systemId
		* The external subset system identifier, stored verbatim (including surrounding quotes).
		* Declared `readonly` by the WHATWG DOM spec; xmldom does not enforce this constraint —
		* direct property writes succeed and the written value is serialized verbatim.
		* When serialized with `requireWellFormed: true`, the serializer validates the value against
		* the XML `SystemLiteral` production and throws `InvalidStateError` if it does not match.
		* @property {string} internalSubset
		* The internal subset string (the raw content between `[` and `]`), or an empty string.
		* Declared `readonly` by the WHATWG DOM spec; xmldom does not enforce this constraint —
		* direct property writes succeed and the written value is serialized verbatim.
		* When serialized with `requireWellFormed: true`, the serializer throws `InvalidStateError`
		* if the value contains `"]>"`.
		* @see https://developer.mozilla.org/docs/Web/API/DocumentType MDN
		* @see https://dom.spec.whatwg.org/#interface-documenttype WHATWG DOM
		* @prettierignore
		*/
		function DocumentType(symbol) {
			checkSymbol(symbol);
		}
		DocumentType.prototype.nodeType = DOCUMENT_TYPE_NODE;
		_extends(DocumentType, Node);
		function Notation(symbol) {
			checkSymbol(symbol);
		}
		Notation.prototype.nodeType = NOTATION_NODE;
		_extends(Notation, Node);
		function Entity(symbol) {
			checkSymbol(symbol);
		}
		Entity.prototype.nodeType = ENTITY_NODE;
		_extends(Entity, Node);
		/**
		* Represents an EntityReference node, serialized as `&nodeName;`.
		*
		* `nodeName` is the referenced entity's name, stored verbatim. When serialized with
		* `requireWellFormed: true`, the serializer validates `nodeName` against the XML `Name`
		* production and throws `InvalidStateError` if it does not match; without that option the name
		* is emitted verbatim between `&` and `;`.
		*
		* __This implementation differs from the specification:__ xmldom does not expand entities —
		* the parser resolves entity references inline and never constructs `EntityReference` nodes,
		* so the only producer is {@link Document#createEntityReference}.
		*
		* @class
		* @see https://www.w3.org/TR/xml/#NT-Name
		*/
		function EntityReference(symbol) {
			checkSymbol(symbol);
		}
		EntityReference.prototype.nodeType = ENTITY_REFERENCE_NODE;
		_extends(EntityReference, Node);
		function DocumentFragment(symbol) {
			checkSymbol(symbol);
		}
		DocumentFragment.prototype.nodeName = "#document-fragment";
		DocumentFragment.prototype.nodeType = DOCUMENT_FRAGMENT_NODE;
		_extends(DocumentFragment, Node);
		function ProcessingInstruction(symbol) {
			checkSymbol(symbol);
		}
		ProcessingInstruction.prototype.nodeType = PROCESSING_INSTRUCTION_NODE;
		_extends(ProcessingInstruction, CharacterData);
		function XMLSerializer() {}
		/**
		* Returns the result of serializing `node` to XML.
		*
		* When `options.requireWellFormed` is `true`, the serializer throws `InvalidStateError` for
		* content that would produce ill-formed XML (e.g. CDATASection data containing `"]]>"`, Text
		* data containing characters outside the XML Char production, or a Document with no
		* `documentElement`).
		*
		* When `options.splitCDATASections` is `false`, CDATASection data is emitted verbatim even
		* when it contains `"]]>"`. When `true` (the default), `"]]>"` sequences are split across
		* concatenated CDATA sections — this behavior is **deprecated** and will be removed in the
		* next breaking release. Callers should migrate to `{ requireWellFormed: true }`, which throws
		* `InvalidStateError` instead of transforming.
		*
		* __This implementation differs from the specification:__ - CDATASection serialization is not
		* specified by W3C DOM Parsing or WHATWG DOM Parsing (see
		* {@link https://github.com/w3c/DOM-Parsing/issues/38 w3c/DOM-Parsing#38}).
		* When `splitCDATASections` is `true` (the default), `"]]>"` sequences in CDATASection data
		* are split across concatenated CDATA sections — this mechanism is derived from DOM Level 3
		* Core and is **deprecated**. The split mechanics will be removed in the next breaking
		* release. Callers that rely on this behavior should migrate to `{ requireWellFormed: true }`.
		* - W3C DOM Parsing §3.2.1.1 requires well-formedness checks on Element `localName`s,
		* prefixes,
		* and attribute serialization (duplicate attributes, namespace declarations, attribute value
		* characters) when `requireWellFormed` is `true`. Element and attribute qualified names (which
		* cover the namespace prefix) are validated against the XML `QName` production; the remaining
		* §3.2.1.1 checks (duplicate attributes, namespace-declaration consistency) and creation-time
		* name validation are **not implemented** in this release — see the tracking issue filed
		* against the next breaking milestone.
		*
		* @param {Node} node
		* @param {Object | function} [options]
		* Options object, or a legacy nodeFilter function (backward compatible).
		* @param {boolean} [options.requireWellFormed=false]
		* When `true`, throws `InvalidStateError` for content that would produce ill-formed XML.
		* @param {boolean} [options.splitCDATASections=true]
		* When `true` (default), splits `"]]>"` sequences in CDATASection data across concatenated
		* CDATA sections. **Deprecated** — will be removed in the next breaking release.
		* @param {function} [options.nodeFilter]
		* A filter function applied to each node before serialization.
		* @returns {string}
		* @throws {DOMException}
		* With name `InvalidStateError` when `requireWellFormed` is `true` and any of the following
		* conditions hold:
		* - an Element's qualified name (including any namespace prefix) is not a valid XML QName
		* - an attribute's qualified name (including a synthesized `xmlns:` namespace declaration) is
		* not a valid XML QName
		* - CDATASection data contains `"]]>"`
		* - Text data contains characters outside the XML Char production
		* - a Comment node's data contains `--` anywhere or ends with `-`
		* - a ProcessingInstruction's target is not a valid XML `NCName` (a `Name` with no colon) or is
		* an ASCII case-insensitive match for `"xml"`, or its data contains `?>` or characters outside
		* the XML Char production
		* - a DocumentType's `name` is not a valid XML `Name` (XML 1.0 production [5])
		* - a DocumentType's `publicId` is non-empty and does not match the XML `PubidLiteral`
		* production (W3C DOM Parsing §3.2.1.3; XML 1.0 production [12])
		* - a DocumentType's `systemId` is non-empty and does not match the XML `SystemLiteral`
		* production (W3C DOM Parsing §3.2.1.3; XML 1.0 production [11])
		* - a DocumentType's `internalSubset` contains `"]>"`
		* - an EntityReference's `nodeName` is not a valid XML `Name` (XML 1.0 production [5])
		* - the Document has no `documentElement`
		* @see https://developer.mozilla.org/docs/Web/API/XMLSerializer/serializeToString
		* @see https://html.spec.whatwg.org/#dom-xmlserializer-serializetostring
		* @see https://github.com/w3c/DOM-Parsing/issues/84
		* @prettierignore
		*/
		XMLSerializer.prototype.serializeToString = function(node, options) {
			return nodeSerializeToString.call(node, options);
		};
		Node.prototype.toString = nodeSerializeToString;
		function nodeSerializeToString(options) {
			var opts;
			if (typeof options === "function") opts = {
				requireWellFormed: false,
				splitCDATASections: true,
				nodeFilter: options
			};
			else if (options != null) opts = {
				requireWellFormed: !!options.requireWellFormed,
				splitCDATASections: options.splitCDATASections !== false,
				nodeFilter: options.nodeFilter || null
			};
			else opts = {
				requireWellFormed: false,
				splitCDATASections: true,
				nodeFilter: null
			};
			var buf = [];
			var refNode = this.nodeType === DOCUMENT_NODE && this.documentElement || this;
			var prefix = refNode.prefix;
			var uri = refNode.namespaceURI;
			if (uri && prefix == null) {
				var prefix = refNode.lookupPrefix(uri);
				if (prefix == null) var visibleNamespaces = [{
					namespace: uri,
					prefix: null
				}];
			}
			serializeToString(this, buf, visibleNamespaces, opts);
			return buf.join("");
		}
		function needNamespaceDefine(node, isHTML, visibleNamespaces) {
			var prefix = node.prefix || "";
			var uri = node.namespaceURI;
			if (!uri) return false;
			if (prefix === "xml" && uri === NAMESPACE.XML || uri === NAMESPACE.XMLNS) return false;
			var i = visibleNamespaces.length;
			while (i--) {
				var ns = visibleNamespaces[i];
				if (ns.prefix === prefix) return ns.namespace !== uri;
			}
			return true;
		}
		/**
		* Literal whitespace other than space that appear in attribute values are serialized as
		* their entity references, so they will be preserved.
		* (In contrast to whitespace literals in the input which are normalized to spaces).
		*
		* Well-formed constraint: No < in Attribute Values:
		* > The replacement text of any entity referred to directly or indirectly
		* > in an attribute value must not contain a <.
		*
		* @see https://www.w3.org/TR/xml11/#CleanAttrVals
		* @see https://www.w3.org/TR/xml11/#NT-AttValue
		* @see https://www.w3.org/TR/xml11/#AVNormalize
		* @see https://w3c.github.io/DOM-Parsing/#serializing-an-element-s-attributes
		* @prettierignore
		*/
		function addSerializedAttribute(buf, qualifiedName, value, requireWellFormed) {
			if (requireWellFormed && !g.QName_exact.test(qualifiedName)) throw new DOMException("The attribute name \"" + qualifiedName + "\" is not a valid XML QName", DOMExceptionName.InvalidStateError);
			buf.push(" ", qualifiedName, "=\"", value.replace(/[<>&"\t\n\r]/g, _xmlEncoder), "\"");
		}
		function serializeToString(node, buf, visibleNamespaces, opts) {
			if (!visibleNamespaces) visibleNamespaces = [];
			var nodeFilter = opts.nodeFilter;
			var requireWellFormed = opts.requireWellFormed;
			var splitCDATASections = opts.splitCDATASections;
			var isHTML = (node.nodeType === DOCUMENT_NODE ? node : node.ownerDocument).type === "html";
			walkDOM(node, { ns: visibleNamespaces }, {
				enter: function(n, ctx) {
					var namespaces = ctx.ns;
					if (nodeFilter) {
						n = nodeFilter(n);
						if (n) {
							if (typeof n == "string") {
								buf.push(n);
								return null;
							}
						} else return null;
					}
					switch (n.nodeType) {
						case ELEMENT_NODE:
							var attrs = n.attributes;
							var len = attrs.length;
							var nodeName = n.tagName;
							var prefixedNodeName = nodeName;
							if (!isHTML && !n.prefix && n.namespaceURI) {
								var defaultNS;
								for (var ai = 0; ai < attrs.length; ai++) if (attrs.item(ai).name === "xmlns") {
									defaultNS = attrs.item(ai).value;
									break;
								}
								if (!defaultNS) for (var nsi = namespaces.length - 1; nsi >= 0; nsi--) {
									var nsEntry = namespaces[nsi];
									if (nsEntry.prefix === "" && nsEntry.namespace === n.namespaceURI) {
										defaultNS = nsEntry.namespace;
										break;
									}
								}
								if (defaultNS !== n.namespaceURI) for (var nsi = namespaces.length - 1; nsi >= 0; nsi--) {
									var nsEntry = namespaces[nsi];
									if (nsEntry.namespace === n.namespaceURI) {
										if (nsEntry.prefix) prefixedNodeName = nsEntry.prefix + ":" + nodeName;
										break;
									}
								}
							}
							if (requireWellFormed && !g.QName_exact.test(prefixedNodeName)) throw new DOMException("The element name \"" + prefixedNodeName + "\" is not a valid XML QName", DOMExceptionName.InvalidStateError);
							buf.push("<", prefixedNodeName);
							var childNamespaces = namespaces.slice();
							for (var i = 0; i < len; i++) {
								var attr = attrs.item(i);
								if (attr.prefix == "xmlns") childNamespaces.push({
									prefix: attr.localName,
									namespace: attr.value
								});
								else if (attr.nodeName == "xmlns") childNamespaces.push({
									prefix: "",
									namespace: attr.value
								});
							}
							for (var i = 0; i < len; i++) {
								var attr = attrs.item(i);
								if (needNamespaceDefine(attr, isHTML, childNamespaces)) {
									var attrPrefix = attr.prefix || "";
									var uri = attr.namespaceURI;
									addSerializedAttribute(buf, attrPrefix ? "xmlns:" + attrPrefix : "xmlns", uri, requireWellFormed);
									childNamespaces.push({
										prefix: attrPrefix,
										namespace: uri
									});
								}
								var filteredAttr = nodeFilter ? nodeFilter(attr) : attr;
								if (filteredAttr) {
									if (typeof filteredAttr === "string") buf.push(filteredAttr);
									else addSerializedAttribute(buf, filteredAttr.name, filteredAttr.value, requireWellFormed);
								}
							}
							if (nodeName === prefixedNodeName && needNamespaceDefine(n, isHTML, childNamespaces)) {
								var nodePrefix = n.prefix || "";
								var uri = n.namespaceURI;
								addSerializedAttribute(buf, nodePrefix ? "xmlns:" + nodePrefix : "xmlns", uri, requireWellFormed);
								childNamespaces.push({
									prefix: nodePrefix,
									namespace: uri
								});
							}
							var canCloseTag = !n.firstChild;
							if (canCloseTag && (isHTML || n.namespaceURI === NAMESPACE.HTML)) canCloseTag = isHTMLVoidElement(nodeName);
							if (canCloseTag) {
								buf.push("/>");
								return null;
							}
							buf.push(">");
							if (isHTML && isHTMLRawTextElement(nodeName)) {
								var child = n.firstChild;
								while (child) {
									if (child.data) buf.push(child.data);
									else serializeToString(child, buf, childNamespaces.slice(), opts);
									child = child.nextSibling;
								}
								buf.push("</", prefixedNodeName, ">");
								return null;
							}
							return {
								ns: childNamespaces,
								tag: prefixedNodeName
							};
						case DOCUMENT_NODE:
						case DOCUMENT_FRAGMENT_NODE:
							if (requireWellFormed && n.nodeType === DOCUMENT_NODE && n.documentElement == null) throw new DOMException("The Document has no documentElement", DOMExceptionName.InvalidStateError);
							return { ns: namespaces };
						case ATTRIBUTE_NODE:
							addSerializedAttribute(buf, n.name, n.value, requireWellFormed);
							return null;
						case TEXT_NODE:
							if (requireWellFormed && g.InvalidChar.test(n.data)) throw new DOMException("The Text node data contains characters outside the XML Char production", DOMExceptionName.InvalidStateError);
							buf.push(n.data.replace(/[<&>]/g, _xmlEncoder));
							return null;
						case CDATA_SECTION_NODE:
							if (requireWellFormed && n.data.indexOf("]]>") !== -1) throw new DOMException("The CDATASection data contains \"]]>\"", DOMExceptionName.InvalidStateError);
							if (splitCDATASections) buf.push(g.CDATA_START, n.data.replace(/]]>/g, "]]]]><![CDATA[>"), g.CDATA_END);
							else buf.push(g.CDATA_START, n.data, g.CDATA_END);
							return null;
						case COMMENT_NODE:
							if (requireWellFormed) {
								if (g.InvalidChar.test(n.data)) throw new DOMException("The comment node data contains characters outside the XML Char production", DOMExceptionName.InvalidStateError);
								if (n.data.indexOf("--") !== -1 || n.data[n.data.length - 1] === "-") throw new DOMException("The comment node data contains \"--\" or ends with \"-\"", DOMExceptionName.InvalidStateError);
							}
							buf.push(g.COMMENT_START, n.data, g.COMMENT_END);
							return null;
						case DOCUMENT_TYPE_NODE:
							var pubid = n.publicId;
							var sysid = n.systemId;
							if (requireWellFormed) {
								if (!g.Name_exact.test(n.name)) throw new DOMException("The doctype name \"" + n.name + "\" is not a valid XML Name", DOMExceptionName.InvalidStateError);
								if (pubid && !g.PubidLiteral_match.test(pubid)) throw new DOMException("DocumentType publicId is not a valid PubidLiteral", DOMExceptionName.InvalidStateError);
								if (sysid && sysid !== "." && !g.SystemLiteral_match.test(sysid)) throw new DOMException("DocumentType systemId is not a valid SystemLiteral", DOMExceptionName.InvalidStateError);
								if (n.internalSubset && n.internalSubset.indexOf("]>") !== -1) throw new DOMException("DocumentType internalSubset contains \"]>\"", DOMExceptionName.InvalidStateError);
							}
							buf.push(g.DOCTYPE_DECL_START, " ", n.name);
							if (pubid) {
								buf.push(" ", g.PUBLIC, " ", pubid);
								if (sysid && sysid !== ".") buf.push(" ", sysid);
							} else if (sysid && sysid !== ".") buf.push(" ", g.SYSTEM, " ", sysid);
							if (n.internalSubset) buf.push(" [", n.internalSubset, "]");
							buf.push(">");
							return null;
						case PROCESSING_INSTRUCTION_NODE:
							if (requireWellFormed) {
								if (!g.NCName_exact.test(n.target) || n.target.toLowerCase() === "xml") throw new DOMException("The processing instruction target \"" + n.target + "\" is not a valid XML NCName or is reserved", DOMExceptionName.InvalidStateError);
								if (g.InvalidChar.test(n.data)) throw new DOMException("The ProcessingInstruction data contains characters outside the XML Char production", DOMExceptionName.InvalidStateError);
								if (n.data.indexOf("?>") !== -1) throw new DOMException("The ProcessingInstruction data contains \"?>\"", DOMExceptionName.InvalidStateError);
							}
							buf.push("<?", n.target, " ", n.data, "?>");
							return null;
						case ENTITY_REFERENCE_NODE:
							if (requireWellFormed && !g.Name_exact.test(n.nodeName)) throw new DOMException("The entity reference name \"" + n.nodeName + "\" is not a valid XML Name", DOMExceptionName.InvalidStateError);
							buf.push("&", n.nodeName, ";");
							return null;
						default:
							buf.push("??", n.nodeName);
							return null;
					}
				},
				exit: function(n, childCtx) {
					if (childCtx && childCtx.tag) buf.push("</", childCtx.tag, ">");
				}
			});
		}
		/**
		* Imports a node from a different document into `doc`, creating a new copy.
		* Delegates to {@link walkDOM} for traversal. Each node in the subtree is shallow-cloned,
		* stamped with `doc` as its `ownerDocument`, and detached (`parentNode` set to `null`).
		* Children are imported recursively when `deep` is `true`; for {@link Attr} nodes `deep` is
		* always forced to `true`
		* because an attribute's value lives in a child text node.
		*
		* @param {Document} doc
		* The document that will own the imported node.
		* @param {Node} node
		* The node to import.
		* @param {boolean} deep
		* If `true`, descendants are imported recursively.
		* @returns {Node}
		* The newly imported node, now owned by `doc`.
		*/
		function importNode(doc, node, deep) {
			var destRoot;
			walkDOM(node, null, { enter: function(srcNode, destParent) {
				var destNode = srcNode.cloneNode(false);
				destNode.ownerDocument = doc;
				destNode.parentNode = null;
				if (destParent === null) destRoot = destNode;
				else destParent.appendChild(destNode);
				return srcNode.nodeType === ATTRIBUTE_NODE || deep ? destNode : null;
			} });
			return destRoot;
		}
		/**
		* Creates a copy of a node from an existing one.
		*
		* @param {Document} doc
		* The Document object representing the document that the new node will belong to.
		* @param {Node} node
		* The node to clone.
		* @param {boolean} deep
		* If true, the contents of the node are recursively copied.
		* If false, only the node itself (and its attributes, if it is an element) are copied.
		* @returns {Node}
		* Returns the newly created copy of the node.
		* @throws {DOMException}
		* May throw a DOMException if operations within setAttributeNode or appendChild (which are
		* potentially invoked in this function) do not meet their specific constraints.
		*/
		function cloneNode(doc, node, deep) {
			var destRoot;
			walkDOM(node, null, { enter: function(srcNode, destParent) {
				var destNode = new srcNode.constructor(PDC);
				for (var n in srcNode) if (hasOwn(srcNode, n)) {
					var v = srcNode[n];
					if (typeof v != "object") {
						if (v != destNode[n]) destNode[n] = v;
					}
				}
				if (srcNode.childNodes) destNode.childNodes = new NodeList();
				destNode.ownerDocument = doc;
				var shouldDeep = deep;
				switch (destNode.nodeType) {
					case ELEMENT_NODE:
						var attrs = srcNode.attributes;
						var attrs2 = destNode.attributes = new NamedNodeMap();
						var len = attrs.length;
						attrs2._ownerElement = destNode;
						for (var i = 0; i < len; i++) destNode.setAttributeNode(cloneNode(doc, attrs.item(i), true));
						break;
					case ATTRIBUTE_NODE: shouldDeep = true;
				}
				if (destParent !== null) destParent.appendChild(destNode);
				else destRoot = destNode;
				return shouldDeep ? destNode : null;
			} });
			return destRoot;
		}
		function __set__(object, key, value) {
			object[key] = value;
		}
		function childrenRefresh(node) {
			var ls = [];
			var child = node.firstChild;
			while (child) {
				if (child.nodeType === ELEMENT_NODE) ls.push(child);
				child = child.nextSibling;
			}
			return ls;
		}
		try {
			if (Object.defineProperty) {
				Object.defineProperty(LiveNodeList.prototype, "length", { get: function() {
					_updateLiveList(this);
					return this.$$length;
				} });
				/**
				* The text content of this node and its descendants.
				*
				* For {@link Element} and {@link DocumentFragment} nodes, returns the concatenation of the
				* `nodeValue` of every descendant text node, excluding processing instruction and comment
				* nodes. For all other node types, returns `nodeValue`.
				*
				* Setting `textContent` on an element or document fragment replaces all child nodes with a
				* single text node; on other nodes it sets `data`, `value`, and `nodeValue` directly.
				*
				* @type {string | null}
				* @see {@link https://dom.spec.whatwg.org/#dom-node-textcontent}
				*/
				Object.defineProperty(Node.prototype, "textContent", {
					get: function() {
						if (this.nodeType === ELEMENT_NODE || this.nodeType === DOCUMENT_FRAGMENT_NODE) {
							var buf = [];
							walkDOM(this, null, { enter: function(n) {
								if (n.nodeType === ELEMENT_NODE || n.nodeType === DOCUMENT_FRAGMENT_NODE) return true;
								if (n.nodeType === PROCESSING_INSTRUCTION_NODE || n.nodeType === COMMENT_NODE) return null;
								buf.push(n.nodeValue);
							} });
							return buf.join("");
						}
						return this.nodeValue;
					},
					set: function(data) {
						switch (this.nodeType) {
							case ELEMENT_NODE:
							case DOCUMENT_FRAGMENT_NODE:
								while (this.firstChild) this.removeChild(this.firstChild);
								if (data || String(data)) this.appendChild(this.ownerDocument.createTextNode(data));
								break;
							default:
								this.data = data;
								this.value = data;
								this.nodeValue = data;
						}
					}
				});
				Object.defineProperty(CharacterData.prototype, "data", {
					get: function() {
						return this._data != null ? this._data : "";
					},
					set: function(v) {
						this._data = v;
						this.length = typeof v === "string" ? v.length : 0;
					}
				});
				Object.defineProperty(CharacterData.prototype, "nodeValue", {
					get: function() {
						return this.data;
					},
					set: function(v) {
						this.data = v;
					},
					enumerable: true,
					configurable: true
				});
				Object.defineProperty(Element.prototype, "children", { get: function() {
					return new LiveNodeList(this, childrenRefresh);
				} });
				Object.defineProperty(Document.prototype, "children", { get: function() {
					return new LiveNodeList(this, childrenRefresh);
				} });
				Object.defineProperty(DocumentFragment.prototype, "children", { get: function() {
					return new LiveNodeList(this, childrenRefresh);
				} });
				__set__ = function(object, key, value) {
					object["$$" + key] = value;
				};
			}
		} catch (e) {}
		exports._updateLiveList = _updateLiveList;
		exports.Attr = Attr;
		exports.CDATASection = CDATASection;
		exports.CharacterData = CharacterData;
		exports.Comment = Comment;
		exports.Document = Document;
		exports.DocumentFragment = DocumentFragment;
		exports.DocumentType = DocumentType;
		exports.DOMImplementation = DOMImplementation;
		exports.Element = Element;
		exports.Entity = Entity;
		exports.EntityReference = EntityReference;
		exports.LiveNodeList = LiveNodeList;
		exports.NamedNodeMap = NamedNodeMap;
		exports.Node = Node;
		exports.NodeList = NodeList;
		exports.Notation = Notation;
		exports.Text = Text;
		exports.ProcessingInstruction = ProcessingInstruction;
		exports.walkDOM = walkDOM;
		exports.XMLSerializer = XMLSerializer;
	}));
	// ../../node_modules/@xmldom/xmldom/lib/entities.js
	var require_entities = /* @__PURE__ */ __commonJSMin(((exports) => {
		var freeze = require_conventions().freeze;
		/**
		* The entities that are predefined in every XML document.
		*
		* @see https://www.w3.org/TR/2006/REC-xml11-20060816/#sec-predefined-ent W3C XML 1.1
		* @see https://www.w3.org/TR/2008/REC-xml-20081126/#sec-predefined-ent W3C XML 1.0
		* @see https://en.wikipedia.org/wiki/List_of_XML_and_HTML_character_entity_references#Predefined_entities_in_XML
		*      Wikipedia
		*/
		exports.XML_ENTITIES = freeze({
			amp: "&",
			apos: "'",
			gt: ">",
			lt: "<",
			quot: "\""
		});
		/**
		* A map of all entities that are detected in an HTML document.
		* They contain all entries from `XML_ENTITIES`.
		*
		* @see {@link XML_ENTITIES}
		* @see {@link DOMParser.parseFromString}
		* @see {@link DOMImplementation.prototype.createHTMLDocument}
		* @see https://html.spec.whatwg.org/#named-character-references WHATWG HTML(5)
		*      Spec
		* @see https://html.spec.whatwg.org/entities.json JSON
		* @see https://www.w3.org/TR/xml-entity-names/ W3C XML Entity Names
		* @see https://www.w3.org/TR/html4/sgml/entities.html W3C HTML4/SGML
		* @see https://en.wikipedia.org/wiki/List_of_XML_and_HTML_character_entity_references#Character_entity_references_in_HTML
		*      Wikipedia (HTML)
		* @see https://en.wikipedia.org/wiki/List_of_XML_and_HTML_character_entity_references#Entities_representing_special_characters_in_XHTML
		*      Wikpedia (XHTML)
		*/
		exports.HTML_ENTITIES = freeze({
			Aacute: "Á",
			aacute: "á",
			Abreve: "Ă",
			abreve: "ă",
			ac: "∾",
			acd: "∿",
			acE: "∾̳",
			Acirc: "Â",
			acirc: "â",
			acute: "´",
			Acy: "А",
			acy: "а",
			AElig: "Æ",
			aelig: "æ",
			af: "⁡",
			Afr: "𝔄",
			afr: "𝔞",
			Agrave: "À",
			agrave: "à",
			alefsym: "ℵ",
			aleph: "ℵ",
			Alpha: "Α",
			alpha: "α",
			Amacr: "Ā",
			amacr: "ā",
			amalg: "⨿",
			AMP: "&",
			amp: "&",
			And: "⩓",
			and: "∧",
			andand: "⩕",
			andd: "⩜",
			andslope: "⩘",
			andv: "⩚",
			ang: "∠",
			ange: "⦤",
			angle: "∠",
			angmsd: "∡",
			angmsdaa: "⦨",
			angmsdab: "⦩",
			angmsdac: "⦪",
			angmsdad: "⦫",
			angmsdae: "⦬",
			angmsdaf: "⦭",
			angmsdag: "⦮",
			angmsdah: "⦯",
			angrt: "∟",
			angrtvb: "⊾",
			angrtvbd: "⦝",
			angsph: "∢",
			angst: "Å",
			angzarr: "⍼",
			Aogon: "Ą",
			aogon: "ą",
			Aopf: "𝔸",
			aopf: "𝕒",
			ap: "≈",
			apacir: "⩯",
			apE: "⩰",
			ape: "≊",
			apid: "≋",
			apos: "'",
			ApplyFunction: "⁡",
			approx: "≈",
			approxeq: "≊",
			Aring: "Å",
			aring: "å",
			Ascr: "𝒜",
			ascr: "𝒶",
			Assign: "≔",
			ast: "*",
			asymp: "≈",
			asympeq: "≍",
			Atilde: "Ã",
			atilde: "ã",
			Auml: "Ä",
			auml: "ä",
			awconint: "∳",
			awint: "⨑",
			backcong: "≌",
			backepsilon: "϶",
			backprime: "‵",
			backsim: "∽",
			backsimeq: "⋍",
			Backslash: "∖",
			Barv: "⫧",
			barvee: "⊽",
			Barwed: "⌆",
			barwed: "⌅",
			barwedge: "⌅",
			bbrk: "⎵",
			bbrktbrk: "⎶",
			bcong: "≌",
			Bcy: "Б",
			bcy: "б",
			bdquo: "„",
			becaus: "∵",
			Because: "∵",
			because: "∵",
			bemptyv: "⦰",
			bepsi: "϶",
			bernou: "ℬ",
			Bernoullis: "ℬ",
			Beta: "Β",
			beta: "β",
			beth: "ℶ",
			between: "≬",
			Bfr: "𝔅",
			bfr: "𝔟",
			bigcap: "⋂",
			bigcirc: "◯",
			bigcup: "⋃",
			bigodot: "⨀",
			bigoplus: "⨁",
			bigotimes: "⨂",
			bigsqcup: "⨆",
			bigstar: "★",
			bigtriangledown: "▽",
			bigtriangleup: "△",
			biguplus: "⨄",
			bigvee: "⋁",
			bigwedge: "⋀",
			bkarow: "⤍",
			blacklozenge: "⧫",
			blacksquare: "▪",
			blacktriangle: "▴",
			blacktriangledown: "▾",
			blacktriangleleft: "◂",
			blacktriangleright: "▸",
			blank: "␣",
			blk12: "▒",
			blk14: "░",
			blk34: "▓",
			block: "█",
			bne: "=⃥",
			bnequiv: "≡⃥",
			bNot: "⫭",
			bnot: "⌐",
			Bopf: "𝔹",
			bopf: "𝕓",
			bot: "⊥",
			bottom: "⊥",
			bowtie: "⋈",
			boxbox: "⧉",
			boxDL: "╗",
			boxDl: "╖",
			boxdL: "╕",
			boxdl: "┐",
			boxDR: "╔",
			boxDr: "╓",
			boxdR: "╒",
			boxdr: "┌",
			boxH: "═",
			boxh: "─",
			boxHD: "╦",
			boxHd: "╤",
			boxhD: "╥",
			boxhd: "┬",
			boxHU: "╩",
			boxHu: "╧",
			boxhU: "╨",
			boxhu: "┴",
			boxminus: "⊟",
			boxplus: "⊞",
			boxtimes: "⊠",
			boxUL: "╝",
			boxUl: "╜",
			boxuL: "╛",
			boxul: "┘",
			boxUR: "╚",
			boxUr: "╙",
			boxuR: "╘",
			boxur: "└",
			boxV: "║",
			boxv: "│",
			boxVH: "╬",
			boxVh: "╫",
			boxvH: "╪",
			boxvh: "┼",
			boxVL: "╣",
			boxVl: "╢",
			boxvL: "╡",
			boxvl: "┤",
			boxVR: "╠",
			boxVr: "╟",
			boxvR: "╞",
			boxvr: "├",
			bprime: "‵",
			Breve: "˘",
			breve: "˘",
			brvbar: "¦",
			Bscr: "ℬ",
			bscr: "𝒷",
			bsemi: "⁏",
			bsim: "∽",
			bsime: "⋍",
			bsol: "\\",
			bsolb: "⧅",
			bsolhsub: "⟈",
			bull: "•",
			bullet: "•",
			bump: "≎",
			bumpE: "⪮",
			bumpe: "≏",
			Bumpeq: "≎",
			bumpeq: "≏",
			Cacute: "Ć",
			cacute: "ć",
			Cap: "⋒",
			cap: "∩",
			capand: "⩄",
			capbrcup: "⩉",
			capcap: "⩋",
			capcup: "⩇",
			capdot: "⩀",
			CapitalDifferentialD: "ⅅ",
			caps: "∩︀",
			caret: "⁁",
			caron: "ˇ",
			Cayleys: "ℭ",
			ccaps: "⩍",
			Ccaron: "Č",
			ccaron: "č",
			Ccedil: "Ç",
			ccedil: "ç",
			Ccirc: "Ĉ",
			ccirc: "ĉ",
			Cconint: "∰",
			ccups: "⩌",
			ccupssm: "⩐",
			Cdot: "Ċ",
			cdot: "ċ",
			cedil: "¸",
			Cedilla: "¸",
			cemptyv: "⦲",
			cent: "¢",
			CenterDot: "·",
			centerdot: "·",
			Cfr: "ℭ",
			cfr: "𝔠",
			CHcy: "Ч",
			chcy: "ч",
			check: "✓",
			checkmark: "✓",
			Chi: "Χ",
			chi: "χ",
			cir: "○",
			circ: "ˆ",
			circeq: "≗",
			circlearrowleft: "↺",
			circlearrowright: "↻",
			circledast: "⊛",
			circledcirc: "⊚",
			circleddash: "⊝",
			CircleDot: "⊙",
			circledR: "®",
			circledS: "Ⓢ",
			CircleMinus: "⊖",
			CirclePlus: "⊕",
			CircleTimes: "⊗",
			cirE: "⧃",
			cire: "≗",
			cirfnint: "⨐",
			cirmid: "⫯",
			cirscir: "⧂",
			ClockwiseContourIntegral: "∲",
			CloseCurlyDoubleQuote: "”",
			CloseCurlyQuote: "’",
			clubs: "♣",
			clubsuit: "♣",
			Colon: "∷",
			colon: ":",
			Colone: "⩴",
			colone: "≔",
			coloneq: "≔",
			comma: ",",
			commat: "@",
			comp: "∁",
			compfn: "∘",
			complement: "∁",
			complexes: "ℂ",
			cong: "≅",
			congdot: "⩭",
			Congruent: "≡",
			Conint: "∯",
			conint: "∮",
			ContourIntegral: "∮",
			Copf: "ℂ",
			copf: "𝕔",
			coprod: "∐",
			Coproduct: "∐",
			COPY: "©",
			copy: "©",
			copysr: "℗",
			CounterClockwiseContourIntegral: "∳",
			crarr: "↵",
			Cross: "⨯",
			cross: "✗",
			Cscr: "𝒞",
			cscr: "𝒸",
			csub: "⫏",
			csube: "⫑",
			csup: "⫐",
			csupe: "⫒",
			ctdot: "⋯",
			cudarrl: "⤸",
			cudarrr: "⤵",
			cuepr: "⋞",
			cuesc: "⋟",
			cularr: "↶",
			cularrp: "⤽",
			Cup: "⋓",
			cup: "∪",
			cupbrcap: "⩈",
			CupCap: "≍",
			cupcap: "⩆",
			cupcup: "⩊",
			cupdot: "⊍",
			cupor: "⩅",
			cups: "∪︀",
			curarr: "↷",
			curarrm: "⤼",
			curlyeqprec: "⋞",
			curlyeqsucc: "⋟",
			curlyvee: "⋎",
			curlywedge: "⋏",
			curren: "¤",
			curvearrowleft: "↶",
			curvearrowright: "↷",
			cuvee: "⋎",
			cuwed: "⋏",
			cwconint: "∲",
			cwint: "∱",
			cylcty: "⌭",
			Dagger: "‡",
			dagger: "†",
			daleth: "ℸ",
			Darr: "↡",
			dArr: "⇓",
			darr: "↓",
			dash: "‐",
			Dashv: "⫤",
			dashv: "⊣",
			dbkarow: "⤏",
			dblac: "˝",
			Dcaron: "Ď",
			dcaron: "ď",
			Dcy: "Д",
			dcy: "д",
			DD: "ⅅ",
			dd: "ⅆ",
			ddagger: "‡",
			ddarr: "⇊",
			DDotrahd: "⤑",
			ddotseq: "⩷",
			deg: "°",
			Del: "∇",
			Delta: "Δ",
			delta: "δ",
			demptyv: "⦱",
			dfisht: "⥿",
			Dfr: "𝔇",
			dfr: "𝔡",
			dHar: "⥥",
			dharl: "⇃",
			dharr: "⇂",
			DiacriticalAcute: "´",
			DiacriticalDot: "˙",
			DiacriticalDoubleAcute: "˝",
			DiacriticalGrave: "`",
			DiacriticalTilde: "˜",
			diam: "⋄",
			Diamond: "⋄",
			diamond: "⋄",
			diamondsuit: "♦",
			diams: "♦",
			die: "¨",
			DifferentialD: "ⅆ",
			digamma: "ϝ",
			disin: "⋲",
			div: "÷",
			divide: "÷",
			divideontimes: "⋇",
			divonx: "⋇",
			DJcy: "Ђ",
			djcy: "ђ",
			dlcorn: "⌞",
			dlcrop: "⌍",
			dollar: "$",
			Dopf: "𝔻",
			dopf: "𝕕",
			Dot: "¨",
			dot: "˙",
			DotDot: "⃜",
			doteq: "≐",
			doteqdot: "≑",
			DotEqual: "≐",
			dotminus: "∸",
			dotplus: "∔",
			dotsquare: "⊡",
			doublebarwedge: "⌆",
			DoubleContourIntegral: "∯",
			DoubleDot: "¨",
			DoubleDownArrow: "⇓",
			DoubleLeftArrow: "⇐",
			DoubleLeftRightArrow: "⇔",
			DoubleLeftTee: "⫤",
			DoubleLongLeftArrow: "⟸",
			DoubleLongLeftRightArrow: "⟺",
			DoubleLongRightArrow: "⟹",
			DoubleRightArrow: "⇒",
			DoubleRightTee: "⊨",
			DoubleUpArrow: "⇑",
			DoubleUpDownArrow: "⇕",
			DoubleVerticalBar: "∥",
			DownArrow: "↓",
			Downarrow: "⇓",
			downarrow: "↓",
			DownArrowBar: "⤓",
			DownArrowUpArrow: "⇵",
			DownBreve: "̑",
			downdownarrows: "⇊",
			downharpoonleft: "⇃",
			downharpoonright: "⇂",
			DownLeftRightVector: "⥐",
			DownLeftTeeVector: "⥞",
			DownLeftVector: "↽",
			DownLeftVectorBar: "⥖",
			DownRightTeeVector: "⥟",
			DownRightVector: "⇁",
			DownRightVectorBar: "⥗",
			DownTee: "⊤",
			DownTeeArrow: "↧",
			drbkarow: "⤐",
			drcorn: "⌟",
			drcrop: "⌌",
			Dscr: "𝒟",
			dscr: "𝒹",
			DScy: "Ѕ",
			dscy: "ѕ",
			dsol: "⧶",
			Dstrok: "Đ",
			dstrok: "đ",
			dtdot: "⋱",
			dtri: "▿",
			dtrif: "▾",
			duarr: "⇵",
			duhar: "⥯",
			dwangle: "⦦",
			DZcy: "Џ",
			dzcy: "џ",
			dzigrarr: "⟿",
			Eacute: "É",
			eacute: "é",
			easter: "⩮",
			Ecaron: "Ě",
			ecaron: "ě",
			ecir: "≖",
			Ecirc: "Ê",
			ecirc: "ê",
			ecolon: "≕",
			Ecy: "Э",
			ecy: "э",
			eDDot: "⩷",
			Edot: "Ė",
			eDot: "≑",
			edot: "ė",
			ee: "ⅇ",
			efDot: "≒",
			Efr: "𝔈",
			efr: "𝔢",
			eg: "⪚",
			Egrave: "È",
			egrave: "è",
			egs: "⪖",
			egsdot: "⪘",
			el: "⪙",
			Element: "∈",
			elinters: "⏧",
			ell: "ℓ",
			els: "⪕",
			elsdot: "⪗",
			Emacr: "Ē",
			emacr: "ē",
			empty: "∅",
			emptyset: "∅",
			EmptySmallSquare: "◻",
			emptyv: "∅",
			EmptyVerySmallSquare: "▫",
			emsp: " ",
			emsp13: " ",
			emsp14: " ",
			ENG: "Ŋ",
			eng: "ŋ",
			ensp: " ",
			Eogon: "Ę",
			eogon: "ę",
			Eopf: "𝔼",
			eopf: "𝕖",
			epar: "⋕",
			eparsl: "⧣",
			eplus: "⩱",
			epsi: "ε",
			Epsilon: "Ε",
			epsilon: "ε",
			epsiv: "ϵ",
			eqcirc: "≖",
			eqcolon: "≕",
			eqsim: "≂",
			eqslantgtr: "⪖",
			eqslantless: "⪕",
			Equal: "⩵",
			equals: "=",
			EqualTilde: "≂",
			equest: "≟",
			Equilibrium: "⇌",
			equiv: "≡",
			equivDD: "⩸",
			eqvparsl: "⧥",
			erarr: "⥱",
			erDot: "≓",
			Escr: "ℰ",
			escr: "ℯ",
			esdot: "≐",
			Esim: "⩳",
			esim: "≂",
			Eta: "Η",
			eta: "η",
			ETH: "Ð",
			eth: "ð",
			Euml: "Ë",
			euml: "ë",
			euro: "€",
			excl: "!",
			exist: "∃",
			Exists: "∃",
			expectation: "ℰ",
			ExponentialE: "ⅇ",
			exponentiale: "ⅇ",
			fallingdotseq: "≒",
			Fcy: "Ф",
			fcy: "ф",
			female: "♀",
			ffilig: "ﬃ",
			fflig: "ﬀ",
			ffllig: "ﬄ",
			Ffr: "𝔉",
			ffr: "𝔣",
			filig: "ﬁ",
			FilledSmallSquare: "◼",
			FilledVerySmallSquare: "▪",
			fjlig: "fj",
			flat: "♭",
			fllig: "ﬂ",
			fltns: "▱",
			fnof: "ƒ",
			Fopf: "𝔽",
			fopf: "𝕗",
			ForAll: "∀",
			forall: "∀",
			fork: "⋔",
			forkv: "⫙",
			Fouriertrf: "ℱ",
			fpartint: "⨍",
			frac12: "½",
			frac13: "⅓",
			frac14: "¼",
			frac15: "⅕",
			frac16: "⅙",
			frac18: "⅛",
			frac23: "⅔",
			frac25: "⅖",
			frac34: "¾",
			frac35: "⅗",
			frac38: "⅜",
			frac45: "⅘",
			frac56: "⅚",
			frac58: "⅝",
			frac78: "⅞",
			frasl: "⁄",
			frown: "⌢",
			Fscr: "ℱ",
			fscr: "𝒻",
			gacute: "ǵ",
			Gamma: "Γ",
			gamma: "γ",
			Gammad: "Ϝ",
			gammad: "ϝ",
			gap: "⪆",
			Gbreve: "Ğ",
			gbreve: "ğ",
			Gcedil: "Ģ",
			Gcirc: "Ĝ",
			gcirc: "ĝ",
			Gcy: "Г",
			gcy: "г",
			Gdot: "Ġ",
			gdot: "ġ",
			gE: "≧",
			ge: "≥",
			gEl: "⪌",
			gel: "⋛",
			geq: "≥",
			geqq: "≧",
			geqslant: "⩾",
			ges: "⩾",
			gescc: "⪩",
			gesdot: "⪀",
			gesdoto: "⪂",
			gesdotol: "⪄",
			gesl: "⋛︀",
			gesles: "⪔",
			Gfr: "𝔊",
			gfr: "𝔤",
			Gg: "⋙",
			gg: "≫",
			ggg: "⋙",
			gimel: "ℷ",
			GJcy: "Ѓ",
			gjcy: "ѓ",
			gl: "≷",
			gla: "⪥",
			glE: "⪒",
			glj: "⪤",
			gnap: "⪊",
			gnapprox: "⪊",
			gnE: "≩",
			gne: "⪈",
			gneq: "⪈",
			gneqq: "≩",
			gnsim: "⋧",
			Gopf: "𝔾",
			gopf: "𝕘",
			grave: "`",
			GreaterEqual: "≥",
			GreaterEqualLess: "⋛",
			GreaterFullEqual: "≧",
			GreaterGreater: "⪢",
			GreaterLess: "≷",
			GreaterSlantEqual: "⩾",
			GreaterTilde: "≳",
			Gscr: "𝒢",
			gscr: "ℊ",
			gsim: "≳",
			gsime: "⪎",
			gsiml: "⪐",
			Gt: "≫",
			GT: ">",
			gt: ">",
			gtcc: "⪧",
			gtcir: "⩺",
			gtdot: "⋗",
			gtlPar: "⦕",
			gtquest: "⩼",
			gtrapprox: "⪆",
			gtrarr: "⥸",
			gtrdot: "⋗",
			gtreqless: "⋛",
			gtreqqless: "⪌",
			gtrless: "≷",
			gtrsim: "≳",
			gvertneqq: "≩︀",
			gvnE: "≩︀",
			Hacek: "ˇ",
			hairsp: " ",
			half: "½",
			hamilt: "ℋ",
			HARDcy: "Ъ",
			hardcy: "ъ",
			hArr: "⇔",
			harr: "↔",
			harrcir: "⥈",
			harrw: "↭",
			Hat: "^",
			hbar: "ℏ",
			Hcirc: "Ĥ",
			hcirc: "ĥ",
			hearts: "♥",
			heartsuit: "♥",
			hellip: "…",
			hercon: "⊹",
			Hfr: "ℌ",
			hfr: "𝔥",
			HilbertSpace: "ℋ",
			hksearow: "⤥",
			hkswarow: "⤦",
			hoarr: "⇿",
			homtht: "∻",
			hookleftarrow: "↩",
			hookrightarrow: "↪",
			Hopf: "ℍ",
			hopf: "𝕙",
			horbar: "―",
			HorizontalLine: "─",
			Hscr: "ℋ",
			hscr: "𝒽",
			hslash: "ℏ",
			Hstrok: "Ħ",
			hstrok: "ħ",
			HumpDownHump: "≎",
			HumpEqual: "≏",
			hybull: "⁃",
			hyphen: "‐",
			Iacute: "Í",
			iacute: "í",
			ic: "⁣",
			Icirc: "Î",
			icirc: "î",
			Icy: "И",
			icy: "и",
			Idot: "İ",
			IEcy: "Е",
			iecy: "е",
			iexcl: "¡",
			iff: "⇔",
			Ifr: "ℑ",
			ifr: "𝔦",
			Igrave: "Ì",
			igrave: "ì",
			ii: "ⅈ",
			iiiint: "⨌",
			iiint: "∭",
			iinfin: "⧜",
			iiota: "℩",
			IJlig: "Ĳ",
			ijlig: "ĳ",
			Im: "ℑ",
			Imacr: "Ī",
			imacr: "ī",
			image: "ℑ",
			ImaginaryI: "ⅈ",
			imagline: "ℐ",
			imagpart: "ℑ",
			imath: "ı",
			imof: "⊷",
			imped: "Ƶ",
			Implies: "⇒",
			in: "∈",
			incare: "℅",
			infin: "∞",
			infintie: "⧝",
			inodot: "ı",
			Int: "∬",
			int: "∫",
			intcal: "⊺",
			integers: "ℤ",
			Integral: "∫",
			intercal: "⊺",
			Intersection: "⋂",
			intlarhk: "⨗",
			intprod: "⨼",
			InvisibleComma: "⁣",
			InvisibleTimes: "⁢",
			IOcy: "Ё",
			iocy: "ё",
			Iogon: "Į",
			iogon: "į",
			Iopf: "𝕀",
			iopf: "𝕚",
			Iota: "Ι",
			iota: "ι",
			iprod: "⨼",
			iquest: "¿",
			Iscr: "ℐ",
			iscr: "𝒾",
			isin: "∈",
			isindot: "⋵",
			isinE: "⋹",
			isins: "⋴",
			isinsv: "⋳",
			isinv: "∈",
			it: "⁢",
			Itilde: "Ĩ",
			itilde: "ĩ",
			Iukcy: "І",
			iukcy: "і",
			Iuml: "Ï",
			iuml: "ï",
			Jcirc: "Ĵ",
			jcirc: "ĵ",
			Jcy: "Й",
			jcy: "й",
			Jfr: "𝔍",
			jfr: "𝔧",
			jmath: "ȷ",
			Jopf: "𝕁",
			jopf: "𝕛",
			Jscr: "𝒥",
			jscr: "𝒿",
			Jsercy: "Ј",
			jsercy: "ј",
			Jukcy: "Є",
			jukcy: "є",
			Kappa: "Κ",
			kappa: "κ",
			kappav: "ϰ",
			Kcedil: "Ķ",
			kcedil: "ķ",
			Kcy: "К",
			kcy: "к",
			Kfr: "𝔎",
			kfr: "𝔨",
			kgreen: "ĸ",
			KHcy: "Х",
			khcy: "х",
			KJcy: "Ќ",
			kjcy: "ќ",
			Kopf: "𝕂",
			kopf: "𝕜",
			Kscr: "𝒦",
			kscr: "𝓀",
			lAarr: "⇚",
			Lacute: "Ĺ",
			lacute: "ĺ",
			laemptyv: "⦴",
			lagran: "ℒ",
			Lambda: "Λ",
			lambda: "λ",
			Lang: "⟪",
			lang: "⟨",
			langd: "⦑",
			langle: "⟨",
			lap: "⪅",
			Laplacetrf: "ℒ",
			laquo: "«",
			Larr: "↞",
			lArr: "⇐",
			larr: "←",
			larrb: "⇤",
			larrbfs: "⤟",
			larrfs: "⤝",
			larrhk: "↩",
			larrlp: "↫",
			larrpl: "⤹",
			larrsim: "⥳",
			larrtl: "↢",
			lat: "⪫",
			lAtail: "⤛",
			latail: "⤙",
			late: "⪭",
			lates: "⪭︀",
			lBarr: "⤎",
			lbarr: "⤌",
			lbbrk: "❲",
			lbrace: "{",
			lbrack: "[",
			lbrke: "⦋",
			lbrksld: "⦏",
			lbrkslu: "⦍",
			Lcaron: "Ľ",
			lcaron: "ľ",
			Lcedil: "Ļ",
			lcedil: "ļ",
			lceil: "⌈",
			lcub: "{",
			Lcy: "Л",
			lcy: "л",
			ldca: "⤶",
			ldquo: "“",
			ldquor: "„",
			ldrdhar: "⥧",
			ldrushar: "⥋",
			ldsh: "↲",
			lE: "≦",
			le: "≤",
			LeftAngleBracket: "⟨",
			LeftArrow: "←",
			Leftarrow: "⇐",
			leftarrow: "←",
			LeftArrowBar: "⇤",
			LeftArrowRightArrow: "⇆",
			leftarrowtail: "↢",
			LeftCeiling: "⌈",
			LeftDoubleBracket: "⟦",
			LeftDownTeeVector: "⥡",
			LeftDownVector: "⇃",
			LeftDownVectorBar: "⥙",
			LeftFloor: "⌊",
			leftharpoondown: "↽",
			leftharpoonup: "↼",
			leftleftarrows: "⇇",
			LeftRightArrow: "↔",
			Leftrightarrow: "⇔",
			leftrightarrow: "↔",
			leftrightarrows: "⇆",
			leftrightharpoons: "⇋",
			leftrightsquigarrow: "↭",
			LeftRightVector: "⥎",
			LeftTee: "⊣",
			LeftTeeArrow: "↤",
			LeftTeeVector: "⥚",
			leftthreetimes: "⋋",
			LeftTriangle: "⊲",
			LeftTriangleBar: "⧏",
			LeftTriangleEqual: "⊴",
			LeftUpDownVector: "⥑",
			LeftUpTeeVector: "⥠",
			LeftUpVector: "↿",
			LeftUpVectorBar: "⥘",
			LeftVector: "↼",
			LeftVectorBar: "⥒",
			lEg: "⪋",
			leg: "⋚",
			leq: "≤",
			leqq: "≦",
			leqslant: "⩽",
			les: "⩽",
			lescc: "⪨",
			lesdot: "⩿",
			lesdoto: "⪁",
			lesdotor: "⪃",
			lesg: "⋚︀",
			lesges: "⪓",
			lessapprox: "⪅",
			lessdot: "⋖",
			lesseqgtr: "⋚",
			lesseqqgtr: "⪋",
			LessEqualGreater: "⋚",
			LessFullEqual: "≦",
			LessGreater: "≶",
			lessgtr: "≶",
			LessLess: "⪡",
			lesssim: "≲",
			LessSlantEqual: "⩽",
			LessTilde: "≲",
			lfisht: "⥼",
			lfloor: "⌊",
			Lfr: "𝔏",
			lfr: "𝔩",
			lg: "≶",
			lgE: "⪑",
			lHar: "⥢",
			lhard: "↽",
			lharu: "↼",
			lharul: "⥪",
			lhblk: "▄",
			LJcy: "Љ",
			ljcy: "љ",
			Ll: "⋘",
			ll: "≪",
			llarr: "⇇",
			llcorner: "⌞",
			Lleftarrow: "⇚",
			llhard: "⥫",
			lltri: "◺",
			Lmidot: "Ŀ",
			lmidot: "ŀ",
			lmoust: "⎰",
			lmoustache: "⎰",
			lnap: "⪉",
			lnapprox: "⪉",
			lnE: "≨",
			lne: "⪇",
			lneq: "⪇",
			lneqq: "≨",
			lnsim: "⋦",
			loang: "⟬",
			loarr: "⇽",
			lobrk: "⟦",
			LongLeftArrow: "⟵",
			Longleftarrow: "⟸",
			longleftarrow: "⟵",
			LongLeftRightArrow: "⟷",
			Longleftrightarrow: "⟺",
			longleftrightarrow: "⟷",
			longmapsto: "⟼",
			LongRightArrow: "⟶",
			Longrightarrow: "⟹",
			longrightarrow: "⟶",
			looparrowleft: "↫",
			looparrowright: "↬",
			lopar: "⦅",
			Lopf: "𝕃",
			lopf: "𝕝",
			loplus: "⨭",
			lotimes: "⨴",
			lowast: "∗",
			lowbar: "_",
			LowerLeftArrow: "↙",
			LowerRightArrow: "↘",
			loz: "◊",
			lozenge: "◊",
			lozf: "⧫",
			lpar: "(",
			lparlt: "⦓",
			lrarr: "⇆",
			lrcorner: "⌟",
			lrhar: "⇋",
			lrhard: "⥭",
			lrm: "‎",
			lrtri: "⊿",
			lsaquo: "‹",
			Lscr: "ℒ",
			lscr: "𝓁",
			Lsh: "↰",
			lsh: "↰",
			lsim: "≲",
			lsime: "⪍",
			lsimg: "⪏",
			lsqb: "[",
			lsquo: "‘",
			lsquor: "‚",
			Lstrok: "Ł",
			lstrok: "ł",
			Lt: "≪",
			LT: "<",
			lt: "<",
			ltcc: "⪦",
			ltcir: "⩹",
			ltdot: "⋖",
			lthree: "⋋",
			ltimes: "⋉",
			ltlarr: "⥶",
			ltquest: "⩻",
			ltri: "◃",
			ltrie: "⊴",
			ltrif: "◂",
			ltrPar: "⦖",
			lurdshar: "⥊",
			luruhar: "⥦",
			lvertneqq: "≨︀",
			lvnE: "≨︀",
			macr: "¯",
			male: "♂",
			malt: "✠",
			maltese: "✠",
			Map: "⤅",
			map: "↦",
			mapsto: "↦",
			mapstodown: "↧",
			mapstoleft: "↤",
			mapstoup: "↥",
			marker: "▮",
			mcomma: "⨩",
			Mcy: "М",
			mcy: "м",
			mdash: "—",
			mDDot: "∺",
			measuredangle: "∡",
			MediumSpace: " ",
			Mellintrf: "ℳ",
			Mfr: "𝔐",
			mfr: "𝔪",
			mho: "℧",
			micro: "µ",
			mid: "∣",
			midast: "*",
			midcir: "⫰",
			middot: "·",
			minus: "−",
			minusb: "⊟",
			minusd: "∸",
			minusdu: "⨪",
			MinusPlus: "∓",
			mlcp: "⫛",
			mldr: "…",
			mnplus: "∓",
			models: "⊧",
			Mopf: "𝕄",
			mopf: "𝕞",
			mp: "∓",
			Mscr: "ℳ",
			mscr: "𝓂",
			mstpos: "∾",
			Mu: "Μ",
			mu: "μ",
			multimap: "⊸",
			mumap: "⊸",
			nabla: "∇",
			Nacute: "Ń",
			nacute: "ń",
			nang: "∠⃒",
			nap: "≉",
			napE: "⩰̸",
			napid: "≋̸",
			napos: "ŉ",
			napprox: "≉",
			natur: "♮",
			natural: "♮",
			naturals: "ℕ",
			nbsp: "\xA0",
			nbump: "≎̸",
			nbumpe: "≏̸",
			ncap: "⩃",
			Ncaron: "Ň",
			ncaron: "ň",
			Ncedil: "Ņ",
			ncedil: "ņ",
			ncong: "≇",
			ncongdot: "⩭̸",
			ncup: "⩂",
			Ncy: "Н",
			ncy: "н",
			ndash: "–",
			ne: "≠",
			nearhk: "⤤",
			neArr: "⇗",
			nearr: "↗",
			nearrow: "↗",
			nedot: "≐̸",
			NegativeMediumSpace: "​",
			NegativeThickSpace: "​",
			NegativeThinSpace: "​",
			NegativeVeryThinSpace: "​",
			nequiv: "≢",
			nesear: "⤨",
			nesim: "≂̸",
			NestedGreaterGreater: "≫",
			NestedLessLess: "≪",
			NewLine: "\n",
			nexist: "∄",
			nexists: "∄",
			Nfr: "𝔑",
			nfr: "𝔫",
			ngE: "≧̸",
			nge: "≱",
			ngeq: "≱",
			ngeqq: "≧̸",
			ngeqslant: "⩾̸",
			nges: "⩾̸",
			nGg: "⋙̸",
			ngsim: "≵",
			nGt: "≫⃒",
			ngt: "≯",
			ngtr: "≯",
			nGtv: "≫̸",
			nhArr: "⇎",
			nharr: "↮",
			nhpar: "⫲",
			ni: "∋",
			nis: "⋼",
			nisd: "⋺",
			niv: "∋",
			NJcy: "Њ",
			njcy: "њ",
			nlArr: "⇍",
			nlarr: "↚",
			nldr: "‥",
			nlE: "≦̸",
			nle: "≰",
			nLeftarrow: "⇍",
			nleftarrow: "↚",
			nLeftrightarrow: "⇎",
			nleftrightarrow: "↮",
			nleq: "≰",
			nleqq: "≦̸",
			nleqslant: "⩽̸",
			nles: "⩽̸",
			nless: "≮",
			nLl: "⋘̸",
			nlsim: "≴",
			nLt: "≪⃒",
			nlt: "≮",
			nltri: "⋪",
			nltrie: "⋬",
			nLtv: "≪̸",
			nmid: "∤",
			NoBreak: "⁠",
			NonBreakingSpace: "\xA0",
			Nopf: "ℕ",
			nopf: "𝕟",
			Not: "⫬",
			not: "¬",
			NotCongruent: "≢",
			NotCupCap: "≭",
			NotDoubleVerticalBar: "∦",
			NotElement: "∉",
			NotEqual: "≠",
			NotEqualTilde: "≂̸",
			NotExists: "∄",
			NotGreater: "≯",
			NotGreaterEqual: "≱",
			NotGreaterFullEqual: "≧̸",
			NotGreaterGreater: "≫̸",
			NotGreaterLess: "≹",
			NotGreaterSlantEqual: "⩾̸",
			NotGreaterTilde: "≵",
			NotHumpDownHump: "≎̸",
			NotHumpEqual: "≏̸",
			notin: "∉",
			notindot: "⋵̸",
			notinE: "⋹̸",
			notinva: "∉",
			notinvb: "⋷",
			notinvc: "⋶",
			NotLeftTriangle: "⋪",
			NotLeftTriangleBar: "⧏̸",
			NotLeftTriangleEqual: "⋬",
			NotLess: "≮",
			NotLessEqual: "≰",
			NotLessGreater: "≸",
			NotLessLess: "≪̸",
			NotLessSlantEqual: "⩽̸",
			NotLessTilde: "≴",
			NotNestedGreaterGreater: "⪢̸",
			NotNestedLessLess: "⪡̸",
			notni: "∌",
			notniva: "∌",
			notnivb: "⋾",
			notnivc: "⋽",
			NotPrecedes: "⊀",
			NotPrecedesEqual: "⪯̸",
			NotPrecedesSlantEqual: "⋠",
			NotReverseElement: "∌",
			NotRightTriangle: "⋫",
			NotRightTriangleBar: "⧐̸",
			NotRightTriangleEqual: "⋭",
			NotSquareSubset: "⊏̸",
			NotSquareSubsetEqual: "⋢",
			NotSquareSuperset: "⊐̸",
			NotSquareSupersetEqual: "⋣",
			NotSubset: "⊂⃒",
			NotSubsetEqual: "⊈",
			NotSucceeds: "⊁",
			NotSucceedsEqual: "⪰̸",
			NotSucceedsSlantEqual: "⋡",
			NotSucceedsTilde: "≿̸",
			NotSuperset: "⊃⃒",
			NotSupersetEqual: "⊉",
			NotTilde: "≁",
			NotTildeEqual: "≄",
			NotTildeFullEqual: "≇",
			NotTildeTilde: "≉",
			NotVerticalBar: "∤",
			npar: "∦",
			nparallel: "∦",
			nparsl: "⫽⃥",
			npart: "∂̸",
			npolint: "⨔",
			npr: "⊀",
			nprcue: "⋠",
			npre: "⪯̸",
			nprec: "⊀",
			npreceq: "⪯̸",
			nrArr: "⇏",
			nrarr: "↛",
			nrarrc: "⤳̸",
			nrarrw: "↝̸",
			nRightarrow: "⇏",
			nrightarrow: "↛",
			nrtri: "⋫",
			nrtrie: "⋭",
			nsc: "⊁",
			nsccue: "⋡",
			nsce: "⪰̸",
			Nscr: "𝒩",
			nscr: "𝓃",
			nshortmid: "∤",
			nshortparallel: "∦",
			nsim: "≁",
			nsime: "≄",
			nsimeq: "≄",
			nsmid: "∤",
			nspar: "∦",
			nsqsube: "⋢",
			nsqsupe: "⋣",
			nsub: "⊄",
			nsubE: "⫅̸",
			nsube: "⊈",
			nsubset: "⊂⃒",
			nsubseteq: "⊈",
			nsubseteqq: "⫅̸",
			nsucc: "⊁",
			nsucceq: "⪰̸",
			nsup: "⊅",
			nsupE: "⫆̸",
			nsupe: "⊉",
			nsupset: "⊃⃒",
			nsupseteq: "⊉",
			nsupseteqq: "⫆̸",
			ntgl: "≹",
			Ntilde: "Ñ",
			ntilde: "ñ",
			ntlg: "≸",
			ntriangleleft: "⋪",
			ntrianglelefteq: "⋬",
			ntriangleright: "⋫",
			ntrianglerighteq: "⋭",
			Nu: "Ν",
			nu: "ν",
			num: "#",
			numero: "№",
			numsp: " ",
			nvap: "≍⃒",
			nVDash: "⊯",
			nVdash: "⊮",
			nvDash: "⊭",
			nvdash: "⊬",
			nvge: "≥⃒",
			nvgt: ">⃒",
			nvHarr: "⤄",
			nvinfin: "⧞",
			nvlArr: "⤂",
			nvle: "≤⃒",
			nvlt: "<⃒",
			nvltrie: "⊴⃒",
			nvrArr: "⤃",
			nvrtrie: "⊵⃒",
			nvsim: "∼⃒",
			nwarhk: "⤣",
			nwArr: "⇖",
			nwarr: "↖",
			nwarrow: "↖",
			nwnear: "⤧",
			Oacute: "Ó",
			oacute: "ó",
			oast: "⊛",
			ocir: "⊚",
			Ocirc: "Ô",
			ocirc: "ô",
			Ocy: "О",
			ocy: "о",
			odash: "⊝",
			Odblac: "Ő",
			odblac: "ő",
			odiv: "⨸",
			odot: "⊙",
			odsold: "⦼",
			OElig: "Œ",
			oelig: "œ",
			ofcir: "⦿",
			Ofr: "𝔒",
			ofr: "𝔬",
			ogon: "˛",
			Ograve: "Ò",
			ograve: "ò",
			ogt: "⧁",
			ohbar: "⦵",
			ohm: "Ω",
			oint: "∮",
			olarr: "↺",
			olcir: "⦾",
			olcross: "⦻",
			oline: "‾",
			olt: "⧀",
			Omacr: "Ō",
			omacr: "ō",
			Omega: "Ω",
			omega: "ω",
			Omicron: "Ο",
			omicron: "ο",
			omid: "⦶",
			ominus: "⊖",
			Oopf: "𝕆",
			oopf: "𝕠",
			opar: "⦷",
			OpenCurlyDoubleQuote: "“",
			OpenCurlyQuote: "‘",
			operp: "⦹",
			oplus: "⊕",
			Or: "⩔",
			or: "∨",
			orarr: "↻",
			ord: "⩝",
			order: "ℴ",
			orderof: "ℴ",
			ordf: "ª",
			ordm: "º",
			origof: "⊶",
			oror: "⩖",
			orslope: "⩗",
			orv: "⩛",
			oS: "Ⓢ",
			Oscr: "𝒪",
			oscr: "ℴ",
			Oslash: "Ø",
			oslash: "ø",
			osol: "⊘",
			Otilde: "Õ",
			otilde: "õ",
			Otimes: "⨷",
			otimes: "⊗",
			otimesas: "⨶",
			Ouml: "Ö",
			ouml: "ö",
			ovbar: "⌽",
			OverBar: "‾",
			OverBrace: "⏞",
			OverBracket: "⎴",
			OverParenthesis: "⏜",
			par: "∥",
			para: "¶",
			parallel: "∥",
			parsim: "⫳",
			parsl: "⫽",
			part: "∂",
			PartialD: "∂",
			Pcy: "П",
			pcy: "п",
			percnt: "%",
			period: ".",
			permil: "‰",
			perp: "⊥",
			pertenk: "‱",
			Pfr: "𝔓",
			pfr: "𝔭",
			Phi: "Φ",
			phi: "φ",
			phiv: "ϕ",
			phmmat: "ℳ",
			phone: "☎",
			Pi: "Π",
			pi: "π",
			pitchfork: "⋔",
			piv: "ϖ",
			planck: "ℏ",
			planckh: "ℎ",
			plankv: "ℏ",
			plus: "+",
			plusacir: "⨣",
			plusb: "⊞",
			pluscir: "⨢",
			plusdo: "∔",
			plusdu: "⨥",
			pluse: "⩲",
			PlusMinus: "±",
			plusmn: "±",
			plussim: "⨦",
			plustwo: "⨧",
			pm: "±",
			Poincareplane: "ℌ",
			pointint: "⨕",
			Popf: "ℙ",
			popf: "𝕡",
			pound: "£",
			Pr: "⪻",
			pr: "≺",
			prap: "⪷",
			prcue: "≼",
			prE: "⪳",
			pre: "⪯",
			prec: "≺",
			precapprox: "⪷",
			preccurlyeq: "≼",
			Precedes: "≺",
			PrecedesEqual: "⪯",
			PrecedesSlantEqual: "≼",
			PrecedesTilde: "≾",
			preceq: "⪯",
			precnapprox: "⪹",
			precneqq: "⪵",
			precnsim: "⋨",
			precsim: "≾",
			Prime: "″",
			prime: "′",
			primes: "ℙ",
			prnap: "⪹",
			prnE: "⪵",
			prnsim: "⋨",
			prod: "∏",
			Product: "∏",
			profalar: "⌮",
			profline: "⌒",
			profsurf: "⌓",
			prop: "∝",
			Proportion: "∷",
			Proportional: "∝",
			propto: "∝",
			prsim: "≾",
			prurel: "⊰",
			Pscr: "𝒫",
			pscr: "𝓅",
			Psi: "Ψ",
			psi: "ψ",
			puncsp: " ",
			Qfr: "𝔔",
			qfr: "𝔮",
			qint: "⨌",
			Qopf: "ℚ",
			qopf: "𝕢",
			qprime: "⁗",
			Qscr: "𝒬",
			qscr: "𝓆",
			quaternions: "ℍ",
			quatint: "⨖",
			quest: "?",
			questeq: "≟",
			QUOT: "\"",
			quot: "\"",
			rAarr: "⇛",
			race: "∽̱",
			Racute: "Ŕ",
			racute: "ŕ",
			radic: "√",
			raemptyv: "⦳",
			Rang: "⟫",
			rang: "⟩",
			rangd: "⦒",
			range: "⦥",
			rangle: "⟩",
			raquo: "»",
			Rarr: "↠",
			rArr: "⇒",
			rarr: "→",
			rarrap: "⥵",
			rarrb: "⇥",
			rarrbfs: "⤠",
			rarrc: "⤳",
			rarrfs: "⤞",
			rarrhk: "↪",
			rarrlp: "↬",
			rarrpl: "⥅",
			rarrsim: "⥴",
			Rarrtl: "⤖",
			rarrtl: "↣",
			rarrw: "↝",
			rAtail: "⤜",
			ratail: "⤚",
			ratio: "∶",
			rationals: "ℚ",
			RBarr: "⤐",
			rBarr: "⤏",
			rbarr: "⤍",
			rbbrk: "❳",
			rbrace: "}",
			rbrack: "]",
			rbrke: "⦌",
			rbrksld: "⦎",
			rbrkslu: "⦐",
			Rcaron: "Ř",
			rcaron: "ř",
			Rcedil: "Ŗ",
			rcedil: "ŗ",
			rceil: "⌉",
			rcub: "}",
			Rcy: "Р",
			rcy: "р",
			rdca: "⤷",
			rdldhar: "⥩",
			rdquo: "”",
			rdquor: "”",
			rdsh: "↳",
			Re: "ℜ",
			real: "ℜ",
			realine: "ℛ",
			realpart: "ℜ",
			reals: "ℝ",
			rect: "▭",
			REG: "®",
			reg: "®",
			ReverseElement: "∋",
			ReverseEquilibrium: "⇋",
			ReverseUpEquilibrium: "⥯",
			rfisht: "⥽",
			rfloor: "⌋",
			Rfr: "ℜ",
			rfr: "𝔯",
			rHar: "⥤",
			rhard: "⇁",
			rharu: "⇀",
			rharul: "⥬",
			Rho: "Ρ",
			rho: "ρ",
			rhov: "ϱ",
			RightAngleBracket: "⟩",
			RightArrow: "→",
			Rightarrow: "⇒",
			rightarrow: "→",
			RightArrowBar: "⇥",
			RightArrowLeftArrow: "⇄",
			rightarrowtail: "↣",
			RightCeiling: "⌉",
			RightDoubleBracket: "⟧",
			RightDownTeeVector: "⥝",
			RightDownVector: "⇂",
			RightDownVectorBar: "⥕",
			RightFloor: "⌋",
			rightharpoondown: "⇁",
			rightharpoonup: "⇀",
			rightleftarrows: "⇄",
			rightleftharpoons: "⇌",
			rightrightarrows: "⇉",
			rightsquigarrow: "↝",
			RightTee: "⊢",
			RightTeeArrow: "↦",
			RightTeeVector: "⥛",
			rightthreetimes: "⋌",
			RightTriangle: "⊳",
			RightTriangleBar: "⧐",
			RightTriangleEqual: "⊵",
			RightUpDownVector: "⥏",
			RightUpTeeVector: "⥜",
			RightUpVector: "↾",
			RightUpVectorBar: "⥔",
			RightVector: "⇀",
			RightVectorBar: "⥓",
			ring: "˚",
			risingdotseq: "≓",
			rlarr: "⇄",
			rlhar: "⇌",
			rlm: "‏",
			rmoust: "⎱",
			rmoustache: "⎱",
			rnmid: "⫮",
			roang: "⟭",
			roarr: "⇾",
			robrk: "⟧",
			ropar: "⦆",
			Ropf: "ℝ",
			ropf: "𝕣",
			roplus: "⨮",
			rotimes: "⨵",
			RoundImplies: "⥰",
			rpar: ")",
			rpargt: "⦔",
			rppolint: "⨒",
			rrarr: "⇉",
			Rrightarrow: "⇛",
			rsaquo: "›",
			Rscr: "ℛ",
			rscr: "𝓇",
			Rsh: "↱",
			rsh: "↱",
			rsqb: "]",
			rsquo: "’",
			rsquor: "’",
			rthree: "⋌",
			rtimes: "⋊",
			rtri: "▹",
			rtrie: "⊵",
			rtrif: "▸",
			rtriltri: "⧎",
			RuleDelayed: "⧴",
			ruluhar: "⥨",
			rx: "℞",
			Sacute: "Ś",
			sacute: "ś",
			sbquo: "‚",
			Sc: "⪼",
			sc: "≻",
			scap: "⪸",
			Scaron: "Š",
			scaron: "š",
			sccue: "≽",
			scE: "⪴",
			sce: "⪰",
			Scedil: "Ş",
			scedil: "ş",
			Scirc: "Ŝ",
			scirc: "ŝ",
			scnap: "⪺",
			scnE: "⪶",
			scnsim: "⋩",
			scpolint: "⨓",
			scsim: "≿",
			Scy: "С",
			scy: "с",
			sdot: "⋅",
			sdotb: "⊡",
			sdote: "⩦",
			searhk: "⤥",
			seArr: "⇘",
			searr: "↘",
			searrow: "↘",
			sect: "§",
			semi: ";",
			seswar: "⤩",
			setminus: "∖",
			setmn: "∖",
			sext: "✶",
			Sfr: "𝔖",
			sfr: "𝔰",
			sfrown: "⌢",
			sharp: "♯",
			SHCHcy: "Щ",
			shchcy: "щ",
			SHcy: "Ш",
			shcy: "ш",
			ShortDownArrow: "↓",
			ShortLeftArrow: "←",
			shortmid: "∣",
			shortparallel: "∥",
			ShortRightArrow: "→",
			ShortUpArrow: "↑",
			shy: "­",
			Sigma: "Σ",
			sigma: "σ",
			sigmaf: "ς",
			sigmav: "ς",
			sim: "∼",
			simdot: "⩪",
			sime: "≃",
			simeq: "≃",
			simg: "⪞",
			simgE: "⪠",
			siml: "⪝",
			simlE: "⪟",
			simne: "≆",
			simplus: "⨤",
			simrarr: "⥲",
			slarr: "←",
			SmallCircle: "∘",
			smallsetminus: "∖",
			smashp: "⨳",
			smeparsl: "⧤",
			smid: "∣",
			smile: "⌣",
			smt: "⪪",
			smte: "⪬",
			smtes: "⪬︀",
			SOFTcy: "Ь",
			softcy: "ь",
			sol: "/",
			solb: "⧄",
			solbar: "⌿",
			Sopf: "𝕊",
			sopf: "𝕤",
			spades: "♠",
			spadesuit: "♠",
			spar: "∥",
			sqcap: "⊓",
			sqcaps: "⊓︀",
			sqcup: "⊔",
			sqcups: "⊔︀",
			Sqrt: "√",
			sqsub: "⊏",
			sqsube: "⊑",
			sqsubset: "⊏",
			sqsubseteq: "⊑",
			sqsup: "⊐",
			sqsupe: "⊒",
			sqsupset: "⊐",
			sqsupseteq: "⊒",
			squ: "□",
			Square: "□",
			square: "□",
			SquareIntersection: "⊓",
			SquareSubset: "⊏",
			SquareSubsetEqual: "⊑",
			SquareSuperset: "⊐",
			SquareSupersetEqual: "⊒",
			SquareUnion: "⊔",
			squarf: "▪",
			squf: "▪",
			srarr: "→",
			Sscr: "𝒮",
			sscr: "𝓈",
			ssetmn: "∖",
			ssmile: "⌣",
			sstarf: "⋆",
			Star: "⋆",
			star: "☆",
			starf: "★",
			straightepsilon: "ϵ",
			straightphi: "ϕ",
			strns: "¯",
			Sub: "⋐",
			sub: "⊂",
			subdot: "⪽",
			subE: "⫅",
			sube: "⊆",
			subedot: "⫃",
			submult: "⫁",
			subnE: "⫋",
			subne: "⊊",
			subplus: "⪿",
			subrarr: "⥹",
			Subset: "⋐",
			subset: "⊂",
			subseteq: "⊆",
			subseteqq: "⫅",
			SubsetEqual: "⊆",
			subsetneq: "⊊",
			subsetneqq: "⫋",
			subsim: "⫇",
			subsub: "⫕",
			subsup: "⫓",
			succ: "≻",
			succapprox: "⪸",
			succcurlyeq: "≽",
			Succeeds: "≻",
			SucceedsEqual: "⪰",
			SucceedsSlantEqual: "≽",
			SucceedsTilde: "≿",
			succeq: "⪰",
			succnapprox: "⪺",
			succneqq: "⪶",
			succnsim: "⋩",
			succsim: "≿",
			SuchThat: "∋",
			Sum: "∑",
			sum: "∑",
			sung: "♪",
			Sup: "⋑",
			sup: "⊃",
			sup1: "¹",
			sup2: "²",
			sup3: "³",
			supdot: "⪾",
			supdsub: "⫘",
			supE: "⫆",
			supe: "⊇",
			supedot: "⫄",
			Superset: "⊃",
			SupersetEqual: "⊇",
			suphsol: "⟉",
			suphsub: "⫗",
			suplarr: "⥻",
			supmult: "⫂",
			supnE: "⫌",
			supne: "⊋",
			supplus: "⫀",
			Supset: "⋑",
			supset: "⊃",
			supseteq: "⊇",
			supseteqq: "⫆",
			supsetneq: "⊋",
			supsetneqq: "⫌",
			supsim: "⫈",
			supsub: "⫔",
			supsup: "⫖",
			swarhk: "⤦",
			swArr: "⇙",
			swarr: "↙",
			swarrow: "↙",
			swnwar: "⤪",
			szlig: "ß",
			Tab: "	",
			target: "⌖",
			Tau: "Τ",
			tau: "τ",
			tbrk: "⎴",
			Tcaron: "Ť",
			tcaron: "ť",
			Tcedil: "Ţ",
			tcedil: "ţ",
			Tcy: "Т",
			tcy: "т",
			tdot: "⃛",
			telrec: "⌕",
			Tfr: "𝔗",
			tfr: "𝔱",
			there4: "∴",
			Therefore: "∴",
			therefore: "∴",
			Theta: "Θ",
			theta: "θ",
			thetasym: "ϑ",
			thetav: "ϑ",
			thickapprox: "≈",
			thicksim: "∼",
			ThickSpace: "  ",
			thinsp: " ",
			ThinSpace: " ",
			thkap: "≈",
			thksim: "∼",
			THORN: "Þ",
			thorn: "þ",
			Tilde: "∼",
			tilde: "˜",
			TildeEqual: "≃",
			TildeFullEqual: "≅",
			TildeTilde: "≈",
			times: "×",
			timesb: "⊠",
			timesbar: "⨱",
			timesd: "⨰",
			tint: "∭",
			toea: "⤨",
			top: "⊤",
			topbot: "⌶",
			topcir: "⫱",
			Topf: "𝕋",
			topf: "𝕥",
			topfork: "⫚",
			tosa: "⤩",
			tprime: "‴",
			TRADE: "™",
			trade: "™",
			triangle: "▵",
			triangledown: "▿",
			triangleleft: "◃",
			trianglelefteq: "⊴",
			triangleq: "≜",
			triangleright: "▹",
			trianglerighteq: "⊵",
			tridot: "◬",
			trie: "≜",
			triminus: "⨺",
			TripleDot: "⃛",
			triplus: "⨹",
			trisb: "⧍",
			tritime: "⨻",
			trpezium: "⏢",
			Tscr: "𝒯",
			tscr: "𝓉",
			TScy: "Ц",
			tscy: "ц",
			TSHcy: "Ћ",
			tshcy: "ћ",
			Tstrok: "Ŧ",
			tstrok: "ŧ",
			twixt: "≬",
			twoheadleftarrow: "↞",
			twoheadrightarrow: "↠",
			Uacute: "Ú",
			uacute: "ú",
			Uarr: "↟",
			uArr: "⇑",
			uarr: "↑",
			Uarrocir: "⥉",
			Ubrcy: "Ў",
			ubrcy: "ў",
			Ubreve: "Ŭ",
			ubreve: "ŭ",
			Ucirc: "Û",
			ucirc: "û",
			Ucy: "У",
			ucy: "у",
			udarr: "⇅",
			Udblac: "Ű",
			udblac: "ű",
			udhar: "⥮",
			ufisht: "⥾",
			Ufr: "𝔘",
			ufr: "𝔲",
			Ugrave: "Ù",
			ugrave: "ù",
			uHar: "⥣",
			uharl: "↿",
			uharr: "↾",
			uhblk: "▀",
			ulcorn: "⌜",
			ulcorner: "⌜",
			ulcrop: "⌏",
			ultri: "◸",
			Umacr: "Ū",
			umacr: "ū",
			uml: "¨",
			UnderBar: "_",
			UnderBrace: "⏟",
			UnderBracket: "⎵",
			UnderParenthesis: "⏝",
			Union: "⋃",
			UnionPlus: "⊎",
			Uogon: "Ų",
			uogon: "ų",
			Uopf: "𝕌",
			uopf: "𝕦",
			UpArrow: "↑",
			Uparrow: "⇑",
			uparrow: "↑",
			UpArrowBar: "⤒",
			UpArrowDownArrow: "⇅",
			UpDownArrow: "↕",
			Updownarrow: "⇕",
			updownarrow: "↕",
			UpEquilibrium: "⥮",
			upharpoonleft: "↿",
			upharpoonright: "↾",
			uplus: "⊎",
			UpperLeftArrow: "↖",
			UpperRightArrow: "↗",
			Upsi: "ϒ",
			upsi: "υ",
			upsih: "ϒ",
			Upsilon: "Υ",
			upsilon: "υ",
			UpTee: "⊥",
			UpTeeArrow: "↥",
			upuparrows: "⇈",
			urcorn: "⌝",
			urcorner: "⌝",
			urcrop: "⌎",
			Uring: "Ů",
			uring: "ů",
			urtri: "◹",
			Uscr: "𝒰",
			uscr: "𝓊",
			utdot: "⋰",
			Utilde: "Ũ",
			utilde: "ũ",
			utri: "▵",
			utrif: "▴",
			uuarr: "⇈",
			Uuml: "Ü",
			uuml: "ü",
			uwangle: "⦧",
			vangrt: "⦜",
			varepsilon: "ϵ",
			varkappa: "ϰ",
			varnothing: "∅",
			varphi: "ϕ",
			varpi: "ϖ",
			varpropto: "∝",
			vArr: "⇕",
			varr: "↕",
			varrho: "ϱ",
			varsigma: "ς",
			varsubsetneq: "⊊︀",
			varsubsetneqq: "⫋︀",
			varsupsetneq: "⊋︀",
			varsupsetneqq: "⫌︀",
			vartheta: "ϑ",
			vartriangleleft: "⊲",
			vartriangleright: "⊳",
			Vbar: "⫫",
			vBar: "⫨",
			vBarv: "⫩",
			Vcy: "В",
			vcy: "в",
			VDash: "⊫",
			Vdash: "⊩",
			vDash: "⊨",
			vdash: "⊢",
			Vdashl: "⫦",
			Vee: "⋁",
			vee: "∨",
			veebar: "⊻",
			veeeq: "≚",
			vellip: "⋮",
			Verbar: "‖",
			verbar: "|",
			Vert: "‖",
			vert: "|",
			VerticalBar: "∣",
			VerticalLine: "|",
			VerticalSeparator: "❘",
			VerticalTilde: "≀",
			VeryThinSpace: " ",
			Vfr: "𝔙",
			vfr: "𝔳",
			vltri: "⊲",
			vnsub: "⊂⃒",
			vnsup: "⊃⃒",
			Vopf: "𝕍",
			vopf: "𝕧",
			vprop: "∝",
			vrtri: "⊳",
			Vscr: "𝒱",
			vscr: "𝓋",
			vsubnE: "⫋︀",
			vsubne: "⊊︀",
			vsupnE: "⫌︀",
			vsupne: "⊋︀",
			Vvdash: "⊪",
			vzigzag: "⦚",
			Wcirc: "Ŵ",
			wcirc: "ŵ",
			wedbar: "⩟",
			Wedge: "⋀",
			wedge: "∧",
			wedgeq: "≙",
			weierp: "℘",
			Wfr: "𝔚",
			wfr: "𝔴",
			Wopf: "𝕎",
			wopf: "𝕨",
			wp: "℘",
			wr: "≀",
			wreath: "≀",
			Wscr: "𝒲",
			wscr: "𝓌",
			xcap: "⋂",
			xcirc: "◯",
			xcup: "⋃",
			xdtri: "▽",
			Xfr: "𝔛",
			xfr: "𝔵",
			xhArr: "⟺",
			xharr: "⟷",
			Xi: "Ξ",
			xi: "ξ",
			xlArr: "⟸",
			xlarr: "⟵",
			xmap: "⟼",
			xnis: "⋻",
			xodot: "⨀",
			Xopf: "𝕏",
			xopf: "𝕩",
			xoplus: "⨁",
			xotime: "⨂",
			xrArr: "⟹",
			xrarr: "⟶",
			Xscr: "𝒳",
			xscr: "𝓍",
			xsqcup: "⨆",
			xuplus: "⨄",
			xutri: "△",
			xvee: "⋁",
			xwedge: "⋀",
			Yacute: "Ý",
			yacute: "ý",
			YAcy: "Я",
			yacy: "я",
			Ycirc: "Ŷ",
			ycirc: "ŷ",
			Ycy: "Ы",
			ycy: "ы",
			yen: "¥",
			Yfr: "𝔜",
			yfr: "𝔶",
			YIcy: "Ї",
			yicy: "ї",
			Yopf: "𝕐",
			yopf: "𝕪",
			Yscr: "𝒴",
			yscr: "𝓎",
			YUcy: "Ю",
			yucy: "ю",
			Yuml: "Ÿ",
			yuml: "ÿ",
			Zacute: "Ź",
			zacute: "ź",
			Zcaron: "Ž",
			zcaron: "ž",
			Zcy: "З",
			zcy: "з",
			Zdot: "Ż",
			zdot: "ż",
			zeetrf: "ℨ",
			ZeroWidthSpace: "​",
			Zeta: "Ζ",
			zeta: "ζ",
			Zfr: "ℨ",
			zfr: "𝔷",
			ZHcy: "Ж",
			zhcy: "ж",
			zigrarr: "⇝",
			Zopf: "ℤ",
			zopf: "𝕫",
			Zscr: "𝒵",
			zscr: "𝓏",
			zwj: "‍",
			zwnj: "‌"
		});
		/**
		* @deprecated
		* Use `HTML_ENTITIES` instead.
		* @see {@link HTML_ENTITIES}
		*/
		exports.entityMap = exports.HTML_ENTITIES;
	}));
	// ../../node_modules/@xmldom/xmldom/lib/sax.js
	var require_sax = /* @__PURE__ */ __commonJSMin(((exports) => {
		var conventions = require_conventions();
		var g = require_grammar();
		var errors = require_errors();
		var isHTMLEscapableRawTextElement = conventions.isHTMLEscapableRawTextElement;
		var isHTMLMimeType = conventions.isHTMLMimeType;
		var isHTMLRawTextElement = conventions.isHTMLRawTextElement;
		var hasOwn = conventions.hasOwn;
		var NAMESPACE = conventions.NAMESPACE;
		var ParseError = errors.ParseError;
		var DOMException = errors.DOMException;
		var S_TAG = 0;
		var S_ATTR = 1;
		var S_ATTR_SPACE = 2;
		var S_EQ = 3;
		var S_ATTR_NOQUOT_VALUE = 4;
		var S_ATTR_END = 5;
		var S_TAG_SPACE = 6;
		var S_TAG_CLOSE = 7;
		function XMLReader() {}
		XMLReader.prototype = { parse: function(source, defaultNSMap, entityMap) {
			var domBuilder = this.domBuilder;
			domBuilder.startDocument();
			_copy(defaultNSMap, defaultNSMap = Object.create(null));
			parse(source, defaultNSMap, entityMap, domBuilder, this.errorHandler);
			domBuilder.endDocument();
		} };
		/**
		* Detecting everything that might be a reference,
		* including those without ending `;`, since those are allowed in HTML.
		* The entityReplacer takes care of verifying and transforming each occurrence,
		* and reports to the errorHandler on those that are not OK,
		* depending on the context.
		*/
		var ENTITY_REG = /&#?\w+;?/g;
		function parse(source, defaultNSMapCopy, entityMap, domBuilder, errorHandler) {
			var isHTML = isHTMLMimeType(domBuilder.mimeType);
			if (source.indexOf(g.UNICODE_REPLACEMENT_CHARACTER) >= 0) errorHandler.warning("Unicode replacement character detected, source encoding issues?");
			function fixedFromCharCode(code) {
				if (code > 65535) {
					code -= 65536;
					var surrogate1 = 55296 + (code >> 10), surrogate2 = 56320 + (code & 1023);
					return String.fromCharCode(surrogate1, surrogate2);
				} else return String.fromCharCode(code);
			}
			function entityReplacer(a) {
				var complete = a[a.length - 1] === ";" ? a : a + ";";
				if (!isHTML && complete !== a) {
					errorHandler.error("EntityRef: expecting ;");
					return a;
				}
				var match = g.Reference.exec(complete);
				if (!match || match[0].length !== complete.length) {
					errorHandler.error("entity not matching Reference production: " + a);
					return a;
				}
				var k = complete.slice(1, -1);
				if (hasOwn(entityMap, k)) return entityMap[k];
				else if (k.charAt(0) === "#") return fixedFromCharCode(parseInt(k.substring(1).replace("x", "0x")));
				else {
					errorHandler.error("entity not found:" + a);
					return a;
				}
			}
			function appendText(end) {
				if (end > start) {
					var xt = source.substring(start, end).replace(ENTITY_REG, entityReplacer);
					locator && position(start);
					domBuilder.characters(xt, 0, end - start);
					start = end;
				}
			}
			var lineStart = 0;
			var lineEnd = 0;
			var linePattern = /\r\n?|\n|$/g;
			var locator = domBuilder.locator;
			function position(p, m) {
				while (p >= lineEnd && (m = linePattern.exec(source))) {
					lineStart = lineEnd;
					lineEnd = m.index + m[0].length;
					locator.lineNumber++;
				}
				locator.columnNumber = p - lineStart + 1;
			}
			var parseStack = [{ currentNSMap: defaultNSMapCopy }];
			var unclosedTags = [];
			var start = 0;
			while (true) {
				try {
					var tagStart = source.indexOf("<", start);
					if (tagStart < 0) {
						if (!isHTML && unclosedTags.length > 0) return errorHandler.fatalError("unclosed xml tag(s): " + unclosedTags.join(", "));
						if (!source.substring(start).match(/^\s*$/)) {
							var doc = domBuilder.doc;
							var text = doc.createTextNode(source.substring(start));
							if (doc.documentElement) return errorHandler.error("Extra content at the end of the document");
							doc.appendChild(text);
							domBuilder.currentElement = text;
						}
						return;
					}
					if (tagStart > start) {
						var fromSource = source.substring(start, tagStart);
						if (!isHTML && unclosedTags.length === 0) {
							fromSource = fromSource.replace(new RegExp(g.S_OPT.source, "g"), "");
							fromSource && errorHandler.error("Unexpected content outside root element: '" + fromSource + "'");
						}
						appendText(tagStart);
					}
					switch (source.charAt(tagStart + 1)) {
						case "/":
							var end = source.indexOf(">", tagStart + 2);
							var tagNameRaw = source.substring(tagStart + 2, end > 0 ? end : void 0);
							if (!tagNameRaw) return errorHandler.fatalError("end tag name missing");
							var endTagNameStrict = g.reg("^", g.QName_group, g.S_OPT, "$");
							var tagNameMatch = end > 0 && endTagNameStrict.exec(tagNameRaw);
							if (!tagNameMatch) {
								var leadingTagNameMatch = end > 0 && g.reg("^", g.QName_group).exec(tagNameRaw);
								if (isHTML && leadingTagNameMatch) {
									errorHandler.warning("end tag name contains invalid trailing characters: \"" + tagNameRaw + "\"");
									tagNameMatch = leadingTagNameMatch;
								} else if (leadingTagNameMatch && new RegExp(endTagNameStrict.source, endTagNameStrict.flags + "m").test(tagNameRaw)) {
									errorHandler.error("end tag name is followed by a line break and trailing content: \"" + tagNameRaw + "\"");
									tagNameMatch = leadingTagNameMatch;
								} else return errorHandler.fatalError("end tag name contains invalid characters: \"" + tagNameRaw + "\"");
							}
							if (!domBuilder.currentElement && !domBuilder.doc.documentElement) return;
							var currentTagName = unclosedTags[unclosedTags.length - 1] || domBuilder.currentElement.tagName || domBuilder.doc.documentElement.tagName || "";
							if (currentTagName !== tagNameMatch[1]) {
								var tagNameLower = tagNameMatch[1].toLowerCase();
								if (!isHTML || currentTagName.toLowerCase() !== tagNameLower) return errorHandler.fatalError("Opening and ending tag mismatch: \"" + currentTagName + "\" != \"" + tagNameRaw + "\"");
							}
							var config = parseStack.pop();
							unclosedTags.pop();
							var localNSMap = config.localNSMap;
							domBuilder.endElement(config.uri, config.localName, currentTagName);
							if (localNSMap) {
								for (var prefix in localNSMap) if (hasOwn(localNSMap, prefix)) domBuilder.endPrefixMapping(prefix);
							}
							end++;
							break;
						case "?":
							locator && position(tagStart);
							end = parseProcessingInstruction(source, tagStart, domBuilder, errorHandler);
							break;
						case "!":
							locator && position(tagStart);
							end = parseDoctypeCommentOrCData(source, tagStart, domBuilder, errorHandler, isHTML);
							break;
						default:
							locator && position(tagStart);
							var el = new ElementAttributes();
							var currentNSMap = parseStack[parseStack.length - 1].currentNSMap;
							var end = parseElementStartPart(source, tagStart, el, currentNSMap, entityReplacer, errorHandler, isHTML);
							var len = el.length;
							if (!el.closed) {
								if (isHTML && conventions.isHTMLVoidElement(el.tagName)) el.closed = true;
								else unclosedTags.push(el.tagName);
							}
							if (locator && len) {
								var locator2 = copyLocator(locator, {});
								for (var i = 0; i < len; i++) {
									var a = el[i];
									position(a.offset);
									a.locator = copyLocator(locator, {});
								}
								domBuilder.locator = locator2;
								if (appendElement(el, domBuilder, currentNSMap)) parseStack.push(el);
								domBuilder.locator = locator;
							} else if (appendElement(el, domBuilder, currentNSMap)) parseStack.push(el);
							if (isHTML && !el.closed) end = parseHtmlSpecialContent(source, end, el.tagName, entityReplacer, domBuilder);
							else end++;
					}
				} catch (e) {
					if (e instanceof ParseError) throw e;
					else if (e instanceof DOMException) return errorHandler.fatalError("Error constructing the DOM: " + e.name + ": " + e.message, e);
					errorHandler.error("element parse error: " + e);
					end = -1;
				}
				if (end > start) start = end;
				else appendText(Math.max(tagStart, start) + 1);
			}
		}
		function copyLocator(f, t) {
			t.lineNumber = f.lineNumber;
			t.columnNumber = f.columnNumber;
			return t;
		}
		/**
		* @returns
		* end of the elementStartPart(end of elementEndPart for selfClosed el)
		* @see {@link #appendElement}
		*/
		function parseElementStartPart(source, start, el, currentNSMap, entityReplacer, errorHandler, isHTML) {
			/**
			* @param {string} qname
			* @param {string} value
			* @param {number} startIndex
			*/
			function addAttribute(qname, value, startIndex) {
				if (hasOwn(el.attributeNames, qname)) return errorHandler.fatalError("Attribute " + qname + " redefined");
				if (!isHTML && value.indexOf("<") >= 0) return errorHandler.fatalError("Unescaped '<' not allowed in attributes values");
				el.addValue(qname, value.replace(/[\t\n\r]/g, " ").replace(ENTITY_REG, entityReplacer), startIndex);
			}
			var attrName;
			var value;
			var p = ++start;
			var s = S_TAG;
			while (true) {
				var c = source.charAt(p);
				if (s === S_TAG && c === "<") throw new Error("unexpected < in tag name: " + source.slice(start, p));
				switch (c) {
					case "=":
						if (s === S_ATTR) {
							attrName = source.slice(start, p);
							s = S_EQ;
						} else if (s === S_ATTR_SPACE) s = S_EQ;
						else throw new Error("attribute equal must after attrName");
						break;
					case "'":
					case "\"":
						if (s === S_EQ || s === S_ATTR) {
							if (s === S_ATTR) {
								errorHandler.warning("attribute value must after \"=\"");
								attrName = source.slice(start, p);
							}
							start = p + 1;
							p = source.indexOf(c, start);
							if (p > 0) {
								value = source.slice(start, p);
								addAttribute(attrName, value, start - 1);
								s = S_ATTR_END;
							} else throw new Error("attribute value no end '" + c + "' match");
						} else if (s == S_ATTR_NOQUOT_VALUE) {
							value = source.slice(start, p);
							addAttribute(attrName, value, start);
							errorHandler.warning("attribute \"" + attrName + "\" missed start quot(" + c + ")!!");
							start = p + 1;
							s = S_ATTR_END;
						} else throw new Error("attribute value must after \"=\"");
						break;
					case "/":
						switch (s) {
							case S_TAG: el.setTagName(source.slice(start, p));
							case S_ATTR_END:
							case S_TAG_SPACE:
							case S_TAG_CLOSE:
								s = S_TAG_CLOSE;
								el.closed = true;
							case S_ATTR_NOQUOT_VALUE:
							case S_ATTR: break;
							case S_ATTR_SPACE:
								el.closed = true;
								break;
							default: throw new Error("attribute invalid close char('/')");
						}
						break;
					case "":
						errorHandler.error("unexpected end of input");
						if (s == S_TAG) el.setTagName(source.slice(start, p));
						return p;
					case ">":
						switch (s) {
							case S_TAG: el.setTagName(source.slice(start, p));
							case S_ATTR_END:
							case S_TAG_SPACE:
							case S_TAG_CLOSE: break;
							case S_ATTR_NOQUOT_VALUE:
							case S_ATTR:
								value = source.slice(start, p);
								if (value.slice(-1) === "/") {
									el.closed = true;
									value = value.slice(0, -1);
								}
							case S_ATTR_SPACE:
								if (s === S_ATTR_SPACE) value = attrName;
								if (s == S_ATTR_NOQUOT_VALUE) {
									errorHandler.warning("attribute \"" + value + "\" missed quot(\")!");
									addAttribute(attrName, value, start);
								} else {
									if (!isHTML) errorHandler.warning("attribute \"" + value + "\" missed value!! \"" + value + "\" instead!!");
									addAttribute(value, value, start);
								}
								break;
							case S_EQ: if (!isHTML) return errorHandler.fatalError("AttValue: ' or \" expected");
						}
						return p;
					case "": c = " ";
					default: if (c <= " ") switch (s) {
						case S_TAG:
							el.setTagName(source.slice(start, p));
							s = S_TAG_SPACE;
							break;
						case S_ATTR:
							attrName = source.slice(start, p);
							s = S_ATTR_SPACE;
							break;
						case S_ATTR_NOQUOT_VALUE:
							var value = source.slice(start, p);
							errorHandler.warning("attribute \"" + value + "\" missed quot(\")!!");
							addAttribute(attrName, value, start);
						case S_ATTR_END: s = S_TAG_SPACE;
					}
					else switch (s) {
						case S_ATTR_SPACE:
							if (!isHTML) errorHandler.warning("attribute \"" + attrName + "\" missed value!! \"" + attrName + "\" instead2!!");
							addAttribute(attrName, attrName, start);
							start = p;
							s = S_ATTR;
							break;
						case S_ATTR_END: errorHandler.warning("attribute space is required\"" + attrName + "\"!!");
						case S_TAG_SPACE:
							s = S_ATTR;
							start = p;
							break;
						case S_EQ:
							s = S_ATTR_NOQUOT_VALUE;
							start = p;
							break;
						case S_TAG_CLOSE: throw new Error("elements closed character '/' and '>' must be connected to");
					}
				}
				p++;
			}
		}
		/**
		* @returns
		* `true` if a new namespace has been defined.
		*/
		function appendElement(el, domBuilder, currentNSMap) {
			var tagName = el.tagName;
			var localNSMap = null;
			var i = el.length;
			while (i--) {
				var a = el[i];
				var qName = a.qName;
				var value = a.value;
				var nsp = qName.indexOf(":");
				if (nsp > 0) {
					var prefix = a.prefix = qName.slice(0, nsp);
					var localName = qName.slice(nsp + 1);
					var nsPrefix = prefix === "xmlns" && localName;
				} else {
					localName = qName;
					prefix = null;
					nsPrefix = qName === "xmlns" && "";
				}
				a.localName = localName;
				if (nsPrefix !== false) {
					if (localNSMap == null) {
						localNSMap = Object.create(null);
						currentNSMap = Object.create(currentNSMap);
					}
					currentNSMap[nsPrefix] = localNSMap[nsPrefix] = value;
					a.uri = NAMESPACE.XMLNS;
					domBuilder.startPrefixMapping(nsPrefix, value);
				}
			}
			var i = el.length;
			while (i--) {
				a = el[i];
				if (a.prefix) {
					if (a.prefix === "xml") a.uri = NAMESPACE.XML;
					if (a.prefix !== "xmlns") a.uri = currentNSMap[a.prefix];
				}
			}
			var nsp = tagName.indexOf(":");
			if (nsp > 0) {
				prefix = el.prefix = tagName.slice(0, nsp);
				localName = el.localName = tagName.slice(nsp + 1);
			} else {
				prefix = null;
				localName = el.localName = tagName;
			}
			var ns = el.uri = currentNSMap[prefix || ""];
			domBuilder.startElement(ns, localName, tagName, el);
			if (el.closed) {
				domBuilder.endElement(ns, localName, tagName);
				if (localNSMap) {
					for (prefix in localNSMap) if (hasOwn(localNSMap, prefix)) domBuilder.endPrefixMapping(prefix);
				}
			} else {
				el.currentNSMap = currentNSMap;
				el.localNSMap = localNSMap;
				return true;
			}
		}
		function parseHtmlSpecialContent(source, elStartEnd, tagName, entityReplacer, domBuilder) {
			var isEscapableRaw = isHTMLEscapableRawTextElement(tagName);
			if (isEscapableRaw || isHTMLRawTextElement(tagName)) {
				var closeTag = new RegExp("</" + tagName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ">", "ig");
				closeTag.lastIndex = elStartEnd;
				var match = closeTag.exec(source);
				var elEndStart = match ? match.index : -1;
				if (elEndStart < 0) return elStartEnd + 1;
				var text = source.substring(elStartEnd + 1, elEndStart);
				if (isEscapableRaw) text = text.replace(ENTITY_REG, entityReplacer);
				domBuilder.characters(text, 0, text.length);
				return elEndStart;
			}
			return elStartEnd + 1;
		}
		function _copy(source, target) {
			for (var n in source) if (hasOwn(source, n)) target[n] = source[n];
		}
		/**
		* @typedef ParseUtils
		* @property {function(relativeIndex: number?): string | undefined} char
		* Provides look ahead access to a singe character relative to the current index.
		* @property {function(): number} getIndex
		* Provides read-only access to the current index.
		* @property {function(reg: RegExp): string | null} getMatch
		* Applies the provided regular expression enforcing that it starts at the current index and
		* returns the complete matching string,
		* and moves the current index by the length of the matching string.
		* @property {function(): string} getSource
		* Provides read-only access to the complete source.
		* @property {function(places: number?): void} skip
		* moves the current index by places (defaults to 1)
		* @property {function(): number} skipBlanks
		* Moves the current index by the amount of white space that directly follows the current index
		* and returns the amount of whitespace chars skipped (0..n),
		* or -1 if the end of the source was reached.
		* @property {function(): string} substringFromIndex
		* creates a substring from the current index to the end of `source`
		* @property {function(compareWith: string): boolean} substringStartsWith
		* Checks if `source` contains `compareWith`, starting from the current index.
		* @property {function(compareWith: string): boolean} substringStartsWithCaseInsensitive
		* Checks if `source` contains `compareWith`, starting from the current index,
		* comparing the upper case of both sides.
		* @see {@link parseUtils}
		*/
		/**
		* A temporary scope for parsing and look ahead operations in `source`,
		* starting from index `start`.
		*
		* Some operations move the current index by a number of positions,
		* after which `getIndex` returns the new index.
		*
		* @param {string} source
		* @param {number} start
		* @returns {ParseUtils}
		*/
		function parseUtils(source, start) {
			var index = start;
			function char(n) {
				n = n || 0;
				return source.charAt(index + n);
			}
			function skip(n) {
				n = n || 1;
				index += n;
			}
			function skipBlanks() {
				var blanks = 0;
				while (index < source.length) {
					var c = char();
					if (c !== " " && c !== "\n" && c !== "	" && c !== "\r") return blanks;
					blanks++;
					skip();
				}
				return -1;
			}
			function substringFromIndex() {
				return source.substring(index);
			}
			function substringStartsWith(text) {
				return source.substring(index, index + text.length) === text;
			}
			function substringStartsWithCaseInsensitive(text) {
				return source.substring(index, index + text.length).toUpperCase() === text.toUpperCase();
			}
			function getMatch(args) {
				var match = g.reg("^", args).exec(substringFromIndex());
				if (match) {
					skip(match[0].length);
					return match[0];
				}
				return null;
			}
			return {
				char,
				getIndex: function() {
					return index;
				},
				getMatch,
				getSource: function() {
					return source;
				},
				skip,
				skipBlanks,
				substringFromIndex,
				substringStartsWith,
				substringStartsWithCaseInsensitive
			};
		}
		/**
		* @param {ParseUtils} p
		* @param {DOMHandler} errorHandler
		* @returns {string}
		*/
		function parseDoctypeInternalSubset(p, errorHandler) {
			/**
			* @param {ParseUtils} p
			* @param {DOMHandler} errorHandler
			* @returns {string}
			*/
			function parsePI(p, errorHandler) {
				var match = g.PI.exec(p.substringFromIndex());
				if (!match) return errorHandler.fatalError("processing instruction is not well-formed at position " + p.getIndex());
				if (match[1].toLowerCase() === "xml") return errorHandler.fatalError("xml declaration is only allowed at the start of the document, but found at position " + p.getIndex());
				p.skip(match[0].length);
				return match[0];
			}
			var source = p.getSource();
			if (p.char() === "[") {
				p.skip(1);
				var intSubsetStart = p.getIndex();
				while (p.getIndex() < source.length) {
					p.skipBlanks();
					if (p.char() === "]") {
						var internalSubset = source.substring(intSubsetStart, p.getIndex());
						p.skip(1);
						return internalSubset;
					}
					var current = null;
					if (p.char() === "<" && p.char(1) === "!") switch (p.char(2)) {
						case "E":
							if (p.char(3) === "L") current = p.getMatch(g.elementdecl);
							else if (p.char(3) === "N") current = p.getMatch(g.EntityDecl);
							break;
						case "A":
							current = p.getMatch(g.AttlistDecl);
							break;
						case "N":
							current = p.getMatch(g.NotationDecl);
							break;
						case "-": current = p.getMatch(g.Comment);
					}
					else if (p.char() === "<" && p.char(1) === "?") current = parsePI(p, errorHandler);
					else if (p.char() === "%") current = p.getMatch(g.PEReference);
					else return errorHandler.fatalError("Error detected in Markup declaration");
					if (!current) return errorHandler.fatalError("Error in internal subset at position " + p.getIndex());
				}
				return errorHandler.fatalError("doctype internal subset is not well-formed, missing ]");
			}
		}
		/**
		* Called when the parser encounters an element starting with '<!'.
		*
		* @param {string} source
		* The xml.
		* @param {number} start
		* the start index of the '<!'
		* @param {DOMHandler} domBuilder
		* @param {DOMHandler} errorHandler
		* @param {boolean} isHTML
		* @returns {number | never}
		* The end index of the element.
		* @throws {ParseError}
		* In case the element is not well-formed.
		*/
		function parseDoctypeCommentOrCData(source, start, domBuilder, errorHandler, isHTML) {
			var p = parseUtils(source, start);
			switch (isHTML ? p.char(2).toUpperCase() : p.char(2)) {
				case "-":
					var comment = p.getMatch(g.Comment);
					if (comment) {
						domBuilder.comment(comment, g.COMMENT_START.length, comment.length - g.COMMENT_START.length - g.COMMENT_END.length);
						return p.getIndex();
					} else return errorHandler.fatalError("comment is not well-formed at position " + p.getIndex());
				case "[":
					var cdata = p.getMatch(g.CDSect);
					if (cdata) {
						if (!isHTML && !domBuilder.currentElement) return errorHandler.fatalError("CDATA outside of element");
						domBuilder.startCDATA();
						domBuilder.characters(cdata, g.CDATA_START.length, cdata.length - g.CDATA_START.length - g.CDATA_END.length);
						domBuilder.endCDATA();
						return p.getIndex();
					} else return errorHandler.fatalError("Invalid CDATA starting at position " + start);
				case "D":
					if (domBuilder.doc && domBuilder.doc.documentElement) return errorHandler.fatalError("Doctype not allowed inside or after documentElement at position " + p.getIndex());
					if (isHTML ? !p.substringStartsWithCaseInsensitive(g.DOCTYPE_DECL_START) : !p.substringStartsWith(g.DOCTYPE_DECL_START)) return errorHandler.fatalError("Expected " + g.DOCTYPE_DECL_START + " at position " + p.getIndex());
					p.skip(g.DOCTYPE_DECL_START.length);
					if (p.skipBlanks() < 1) return errorHandler.fatalError("Expected whitespace after " + g.DOCTYPE_DECL_START + " at position " + p.getIndex());
					var doctype = {
						name: void 0,
						publicId: void 0,
						systemId: void 0,
						internalSubset: void 0
					};
					doctype.name = p.getMatch(g.Name);
					if (!doctype.name) return errorHandler.fatalError("doctype name missing or contains unexpected characters at position " + p.getIndex());
					if (isHTML && doctype.name.toLowerCase() !== "html") errorHandler.warning("Unexpected DOCTYPE in HTML document at position " + p.getIndex());
					p.skipBlanks();
					if (p.substringStartsWith(g.PUBLIC) || p.substringStartsWith(g.SYSTEM)) {
						var match = g.ExternalID_match.exec(p.substringFromIndex());
						if (!match) return errorHandler.fatalError("doctype external id is not well-formed at position " + p.getIndex());
						if (match.groups.SystemLiteralOnly !== void 0) doctype.systemId = match.groups.SystemLiteralOnly;
						else {
							doctype.systemId = match.groups.SystemLiteral;
							doctype.publicId = match.groups.PubidLiteral;
						}
						p.skip(match[0].length);
					} else if (isHTML && p.substringStartsWithCaseInsensitive(g.SYSTEM)) {
						p.skip(g.SYSTEM.length);
						if (p.skipBlanks() < 1) return errorHandler.fatalError("Expected whitespace after " + g.SYSTEM + " at position " + p.getIndex());
						doctype.systemId = p.getMatch(g.ABOUT_LEGACY_COMPAT_SystemLiteral);
						if (!doctype.systemId) return errorHandler.fatalError("Expected " + g.ABOUT_LEGACY_COMPAT + " in single or double quotes after " + g.SYSTEM + " at position " + p.getIndex());
					}
					if (isHTML && doctype.systemId && !g.ABOUT_LEGACY_COMPAT_SystemLiteral.test(doctype.systemId)) errorHandler.warning("Unexpected doctype.systemId in HTML document at position " + p.getIndex());
					if (!isHTML) {
						p.skipBlanks();
						doctype.internalSubset = parseDoctypeInternalSubset(p, errorHandler);
					}
					p.skipBlanks();
					if (p.char() !== ">") return errorHandler.fatalError("doctype not terminated with > at position " + p.getIndex());
					p.skip(1);
					domBuilder.startDTD(doctype.name, doctype.publicId, doctype.systemId, doctype.internalSubset);
					domBuilder.endDTD();
					return p.getIndex();
				default: return errorHandler.fatalError("Not well-formed XML starting with \"<!\" at position " + start);
			}
		}
		function parseProcessingInstruction(source, start, domBuilder, errorHandler) {
			var match = source.substring(start).match(g.PI);
			if (!match) return errorHandler.fatalError("Invalid processing instruction starting at position " + start);
			if (match[1].toLowerCase() === "xml") {
				if (start > 0) return errorHandler.fatalError("processing instruction at position " + start + " is an xml declaration which is only at the start of the document");
				if (!g.XMLDecl.test(source.substring(start))) return errorHandler.fatalError("xml declaration is not well-formed");
			}
			domBuilder.processingInstruction(match[1], match[2]);
			return start + match[0].length;
		}
		function ElementAttributes() {
			this.attributeNames = Object.create(null);
		}
		ElementAttributes.prototype = {
			setTagName: function(tagName) {
				if (!g.QName_exact.test(tagName)) throw new Error("invalid tagName:" + tagName);
				this.tagName = tagName;
			},
			addValue: function(qName, value, offset) {
				if (!g.QName_exact.test(qName)) throw new Error("invalid attribute:" + qName);
				this.attributeNames[qName] = this.length;
				this[this.length++] = {
					qName,
					value,
					offset
				};
			},
			length: 0,
			getLocalName: function(i) {
				return this[i].localName;
			},
			getLocator: function(i) {
				return this[i].locator;
			},
			getQName: function(i) {
				return this[i].qName;
			},
			getURI: function(i) {
				return this[i].uri;
			},
			getValue: function(i) {
				return this[i].value;
			}
		};
		exports.XMLReader = XMLReader;
		exports.parseUtils = parseUtils;
		exports.parseDoctypeCommentOrCData = parseDoctypeCommentOrCData;
	}));
	// ../../node_modules/@xmldom/xmldom/lib/dom-parser.js
	var require_dom_parser = /* @__PURE__ */ __commonJSMin(((exports) => {
		var conventions = require_conventions();
		var dom = require_dom();
		var errors = require_errors();
		var entities = require_entities();
		var sax = require_sax();
		var DOMImplementation = dom.DOMImplementation;
		var hasDefaultHTMLNamespace = conventions.hasDefaultHTMLNamespace;
		var isHTMLMimeType = conventions.isHTMLMimeType;
		var isValidMimeType = conventions.isValidMimeType;
		var MIME_TYPE = conventions.MIME_TYPE;
		var NAMESPACE = conventions.NAMESPACE;
		var ParseError = errors.ParseError;
		var XMLReader = sax.XMLReader;
		/**
		* Normalizes line ending according to <https://www.w3.org/TR/xml11/#sec-line-ends>,
		* including some Unicode "newline" characters:
		*
		* > XML parsed entities are often stored in computer files which,
		* > for editing convenience, are organized into lines.
		* > These lines are typically separated by some combination
		* > of the characters CARRIAGE RETURN (#xD) and LINE FEED (#xA).
		* >
		* > To simplify the tasks of applications, the XML processor must behave
		* > as if it normalized all line breaks in external parsed entities (including the document entity)
		* > on input, before parsing, by translating the following to a single #xA character:
		* >
		* > 1. the two-character sequence #xD #xA,
		* > 2. the two-character sequence #xD #x85,
		* > 3. the single character #x85,
		* > 4. the single character #x2028,
		* > 5. the single character #x2029,
		* > 6. any #xD character that is not immediately followed by #xA or #x85.
		*
		* @param {string} input
		* @returns {string}
		* @prettierignore
		*/
		function normalizeLineEndings(input) {
			return input.replace(/\r[\n\u0085]/g, "\n").replace(/[\r\u0085\u2028\u2029]/g, "\n");
		}
		/**
		* @typedef Locator
		* @property {number} [columnNumber]
		* @property {number} [lineNumber]
		*/
		/**
		* @typedef DOMParserOptions
		* @property {typeof assign} [assign]
		* The method to use instead of `conventions.assign`, which is used to copy values from
		* `options` before they are used for parsing.
		* @property {typeof DOMHandler} [domHandler]
		* For internal testing: The class for creating an instance for handling events from the SAX
		* parser.
		* *****Warning: By configuring a faulty implementation, the specified behavior can completely
		* be broken.*****.
		* @property {Function} [errorHandler]
		* DEPRECATED! use `onError` instead.
		* @property {function(level:ErrorLevel, message:string, context: DOMHandler):void}
		* [onError]
		* A function invoked for every error that occurs during parsing.
		*
		* If it is not provided, all errors are reported to `console.error`
		* and only `fatalError`s are thrown as a `ParseError`,
		* which prevents any further processing.
		* If the provided method throws, a `ParserError` is thrown,
		* which prevents any further processing.
		*
		* Be aware that many `warning`s are considered an error that prevents further processing in
		* most implementations.
		* @property {boolean} [locator=true]
		* Configures if the nodes created during parsing will have a `lineNumber` and a `columnNumber`
		* attribute describing their location in the XML string.
		* Default is true.
		* @property {(string) => string} [normalizeLineEndings]
		* used to replace line endings before parsing, defaults to exported `normalizeLineEndings`,
		* which normalizes line endings according to <https://www.w3.org/TR/xml11/#sec-line-ends>,
		* including some Unicode "newline" characters.
		* @property {Object} [xmlns]
		* The XML namespaces that should be assumed when parsing.
		* The default namespace can be provided by the key that is the empty string.
		* When the `mimeType` for HTML, XHTML or SVG are passed to `parseFromString`,
		* the default namespace that will be used,
		* will be overridden according to the specification.
		* @see {@link normalizeLineEndings}
		*/
		/**
		* The DOMParser interface provides the ability to parse XML or HTML source code from a string
		* into a DOM `Document`.
		*
		* ***xmldom is different from the spec in that it allows an `options` parameter,
		* to control the behavior***.
		*
		* @class
		* @param {DOMParserOptions} [options]
		* @see https://developer.mozilla.org/en-US/docs/Web/API/DOMParser
		* @see https://html.spec.whatwg.org/multipage/dynamic-markup-insertion.html#dom-parsing-and-serialization
		*/
		function DOMParser(options) {
			options = options || {};
			if (options.locator === void 0) options.locator = true;
			/**
			* The method to use instead of `conventions.assign`, which is used to copy values from
			* `options`
			* before they are used for parsing.
			*
			* @type {conventions.assign}
			* @private
			* @see {@link conventions.assign}
			* @readonly
			*/
			this.assign = options.assign || conventions.assign;
			/**
			* For internal testing: The class for creating an instance for handling events from the SAX
			* parser.
			* *****Warning: By configuring a faulty implementation, the specified behavior can completely
			* be broken*****.
			*
			* @type {typeof DOMHandler}
			* @private
			* @readonly
			*/
			this.domHandler = options.domHandler || DOMHandler;
			/**
			* A function that is invoked for every error that occurs during parsing.
			*
			* If it is not provided, all errors are reported to `console.error`
			* and only `fatalError`s are thrown as a `ParseError`,
			* which prevents any further processing.
			* If the provided method throws, a `ParserError` is thrown,
			* which prevents any further processing.
			*
			* Be aware that many `warning`s are considered an error that prevents further processing in
			* most implementations.
			*
			* @type {function(level:ErrorLevel, message:string, context: DOMHandler):void}
			* @see {@link onErrorStopParsing}
			* @see {@link onWarningStopParsing}
			*/
			this.onError = options.onError || options.errorHandler;
			if (options.errorHandler && typeof options.errorHandler !== "function") throw new TypeError("errorHandler object is no longer supported, switch to onError!");
			else if (options.errorHandler) options.errorHandler("warning", "The `errorHandler` option has been deprecated, use `onError` instead!", this);
			/**
			* used to replace line endings before parsing, defaults to `normalizeLineEndings`
			*
			* @type {(string) => string}
			* @readonly
			*/
			this.normalizeLineEndings = options.normalizeLineEndings || normalizeLineEndings;
			/**
			* Configures if the nodes created during parsing will have a `lineNumber` and a
			* `columnNumber`
			* attribute describing their location in the XML string.
			* Default is true.
			*
			* @type {boolean}
			* @readonly
			*/
			this.locator = !!options.locator;
			/**
			* The default namespace can be provided by the key that is the empty string.
			* When the `mimeType` for HTML, XHTML or SVG are passed to `parseFromString`,
			* the default namespace that will be used,
			* will be overridden according to the specification.
			*
			* @type {Readonly<Object>}
			* @readonly
			*/
			this.xmlns = this.assign(Object.create(null), options.xmlns);
		}
		/**
		* Parses `source` using the options in the way configured by the `DOMParserOptions` of `this`
		* `DOMParser`. If `mimeType` is `text/html` an HTML `Document` is created,
		* otherwise an XML `Document` is created.
		*
		* __It behaves different from the description in the living standard__:
		* - Uses the `options` passed to the `DOMParser` constructor to modify the behavior.
		* - Any unexpected input is reported to `onError` with either a `warning`,
		* `error` or `fatalError` level.
		* - Any `fatalError` throws a `ParseError` which prevents further processing.
		* - Any error thrown by `onError` is converted to a `ParseError` which prevents further
		* processing - If no `Document` was created during parsing it is reported as a `fatalError`.
		* - A `DOMException` raised while building the DOM (e.g. an unbound namespace prefix) is
		* reported as a `fatalError` and rethrown as a `ParseError` with the `DOMException` as its
		* `cause`.
		* *****Warning: By configuring a faulty DOMHandler implementation,
		* the specified behavior can completely be broken*****.
		*
		* @param {string} source
		* The XML mime type only allows string input!
		* @param {string} [mimeType='application/xml']
		* the mimeType or contentType of the document to be created determines the `type` of document
		* created (XML or HTML)
		* @returns {Document}
		* The `Document` node.
		* @throws {ParseError}
		* for any `fatalError` or anything that is thrown by `onError`
		* @throws {TypeError}
		* for any invalid `mimeType`
		* @see https://developer.mozilla.org/en-US/docs/Web/API/DOMParser/parseFromString
		* @see https://html.spec.whatwg.org/#dom-domparser-parsefromstring-dev
		*/
		DOMParser.prototype.parseFromString = function(source, mimeType) {
			if (!isValidMimeType(mimeType)) throw new TypeError("DOMParser.parseFromString: the provided mimeType \"" + mimeType + "\" is not valid.");
			var defaultNSMap = this.assign(Object.create(null), this.xmlns);
			var entityMap = entities.XML_ENTITIES;
			var defaultNamespace = defaultNSMap[""] || null;
			if (hasDefaultHTMLNamespace(mimeType)) {
				entityMap = entities.HTML_ENTITIES;
				defaultNamespace = NAMESPACE.HTML;
			} else if (mimeType === MIME_TYPE.XML_SVG_IMAGE) defaultNamespace = NAMESPACE.SVG;
			defaultNSMap[""] = defaultNamespace;
			defaultNSMap.xml = defaultNSMap.xml || NAMESPACE.XML;
			var domBuilder = new this.domHandler({
				mimeType,
				defaultNamespace,
				onError: this.onError
			});
			var locator = this.locator ? {} : void 0;
			if (this.locator) domBuilder.setDocumentLocator(locator);
			var sax = new XMLReader();
			sax.errorHandler = domBuilder;
			sax.domBuilder = domBuilder;
			if (!conventions.isHTMLMimeType(mimeType) && typeof source !== "string") sax.errorHandler.fatalError("source is not a string");
			sax.parse(this.normalizeLineEndings(String(source)), defaultNSMap, entityMap);
			if (!domBuilder.doc.documentElement) sax.errorHandler.fatalError("missing root element");
			return domBuilder.doc;
		};
		/**
		* @typedef DOMHandlerOptions
		* @property {string} [mimeType=MIME_TYPE.XML_APPLICATION]
		* @property {string | null} [defaultNamespace=null]
		*/
		/**
		* The class that is used to handle events from the SAX parser to create the related DOM
		* elements.
		*
		* Some methods are only implemented as an empty function,
		* since they are (at least currently) not relevant for xmldom.
		*
		* @class
		* @param {DOMHandlerOptions} [options]
		* @see http://www.saxproject.org/apidoc/org/xml/sax/ext/DefaultHandler2.html
		*/
		function DOMHandler(options) {
			var opt = options || {};
			/**
			* The mime type is used to determine if the DOM handler will create an XML or HTML document.
			* Only if it is set to `text/html` it will create an HTML document.
			* It defaults to MIME_TYPE.XML_APPLICATION.
			*
			* @type {string}
			* @see {@link MIME_TYPE}
			* @readonly
			*/
			this.mimeType = opt.mimeType || MIME_TYPE.XML_APPLICATION;
			/**
			* The namespace to use to create an XML document.
			* For the following reasons this is required:
			* - The SAX API for `startDocument` doesn't offer any way to pass a namespace,
			* since at that point there is no way for the parser to know what the default namespace from
			* the document will be.
			* - When creating using `DOMImplementation.createDocument` it is required to pass a
			* namespace,
			* to determine the correct `Document.contentType`, which should match `this.mimeType`.
			* - When parsing an XML document with the `application/xhtml+xml` mimeType,
			* the HTML namespace needs to be the default namespace.
			*
			* @type {string | null}
			* @private
			* @readonly
			*/
			this.defaultNamespace = opt.defaultNamespace || null;
			/**
			* @type {boolean}
			* @private
			*/
			this.cdata = false;
			/**
			* The last `Element` that was created by `startElement`.
			* `endElement` sets it to the `currentElement.parentNode`.
			*
			* Note: The sax parser currently sets it to white space text nodes between tags.
			*
			* @type {Element | Node | undefined}
			* @private
			*/
			this.currentElement = void 0;
			/**
			* The Document that is created as part of `startDocument`,
			* and returned by `DOMParser.parseFromString`.
			*
			* @type {Document | undefined}
			* @readonly
			*/
			this.doc = void 0;
			/**
			* The locator is stored as part of setDocumentLocator.
			* It is controlled and mutated by the SAX parser to store the current parsing position.
			* It is used by DOMHandler to set `columnNumber` and `lineNumber`
			* on the DOM nodes.
			*
			* @type {Readonly<Locator> | undefined}
			* @private
			* @readonly (the
			* sax parser currently sometimes set's it)
			*/
			this.locator = void 0;
			/**
			* @type {function (level:ErrorLevel ,message:string, context:DOMHandler):void}
			* @readonly
			*/
			this.onError = opt.onError;
		}
		function position(locator, node) {
			node.lineNumber = locator.lineNumber;
			node.columnNumber = locator.columnNumber;
		}
		DOMHandler.prototype = {
			/**
			* Either creates an XML or an HTML document and stores it under `this.doc`.
			* If it is an XML document, `this.defaultNamespace` is used to create it,
			* and it will not contain any `childNodes`.
			* If it is an HTML document, it will be created without any `childNodes`.
			*
			* @see http://www.saxproject.org/apidoc/org/xml/sax/ContentHandler.html
			*/
			startDocument: function() {
				var impl = new DOMImplementation();
				this.doc = isHTMLMimeType(this.mimeType) ? impl.createHTMLDocument(false) : impl.createDocument(this.defaultNamespace, "");
			},
			startElement: function(namespaceURI, localName, qName, attrs) {
				var doc = this.doc;
				var el = doc.createElementNS(namespaceURI, qName || localName);
				var len = attrs.length;
				appendElement(this, el);
				this.currentElement = el;
				this.locator && position(this.locator, el);
				for (var i = 0; i < len; i++) {
					var namespaceURI = attrs.getURI(i);
					var value = attrs.getValue(i);
					var qName = attrs.getQName(i);
					var attr = doc.createAttributeNS(namespaceURI, qName);
					this.locator && position(attrs.getLocator(i), attr);
					attr.value = attr.nodeValue = value;
					el.setAttributeNode(attr);
				}
			},
			endElement: function(namespaceURI, localName, qName) {
				this.currentElement = this.currentElement.parentNode;
			},
			startPrefixMapping: function(prefix, uri) {},
			endPrefixMapping: function(prefix) {},
			processingInstruction: function(target, data) {
				var ins = this.doc.createProcessingInstruction(target, data);
				this.locator && position(this.locator, ins);
				appendElement(this, ins);
			},
			ignorableWhitespace: function(ch, start, length) {},
			characters: function(chars, start, length) {
				chars = _toString.apply(this, arguments);
				if (chars) {
					if (this.cdata) var charNode = this.doc.createCDATASection(chars);
					else var charNode = this.doc.createTextNode(chars);
					if (this.currentElement) this.currentElement.appendChild(charNode);
					else if (/^\s*$/.test(chars)) this.doc.appendChild(charNode);
					this.locator && position(this.locator, charNode);
				}
			},
			skippedEntity: function(name) {},
			endDocument: function() {
				this.doc.normalize();
			},
			/**
			* Stores the locator to be able to set the `columnNumber` and `lineNumber`
			* on the created DOM nodes.
			*
			* @param {Locator} locator
			*/
			setDocumentLocator: function(locator) {
				if (locator) locator.lineNumber = 0;
				this.locator = locator;
			},
			comment: function(chars, start, length) {
				chars = _toString.apply(this, arguments);
				var comm = this.doc.createComment(chars);
				this.locator && position(this.locator, comm);
				appendElement(this, comm);
			},
			startCDATA: function() {
				this.cdata = true;
			},
			endCDATA: function() {
				this.cdata = false;
			},
			startDTD: function(name, publicId, systemId, internalSubset) {
				var impl = this.doc.implementation;
				if (impl && impl.createDocumentType) {
					var dt = impl.createDocumentType(name, publicId, systemId, internalSubset);
					this.locator && position(this.locator, dt);
					appendElement(this, dt);
					this.doc.doctype = dt;
				}
			},
			reportError: function(level, message) {
				if (typeof this.onError === "function") try {
					this.onError(level, message, this);
				} catch (e) {
					throw new ParseError("Reporting " + level + " \"" + message + "\" caused " + e, this.locator);
				}
				else console.error("[xmldom " + level + "]	" + message, _locator(this.locator));
			},
			/**
			* @see http://www.saxproject.org/apidoc/org/xml/sax/ErrorHandler.html
			*/
			warning: function(message) {
				this.reportError("warning", message);
			},
			error: function(message) {
				this.reportError("error", message);
			},
			/**
			* This function reports a fatal error and throws a ParseError.
			*
			* @param {string} message
			* - The message to be used for reporting and throwing the error.
			* @param {Error} [cause]
			* The error that caused this fatal error, preserved as the thrown `ParseError`'s `cause`.
			* @returns {never}
			* This function always throws an error and never returns a value.
			* @throws {ParseError}
			* Always throws a ParseError with the provided message.
			*/
			fatalError: function(message, cause) {
				this.reportError("fatalError", message);
				throw new ParseError(message, this.locator, cause);
			}
		};
		function _locator(l) {
			if (l) return "\n@#[line:" + l.lineNumber + ",col:" + l.columnNumber + "]";
		}
		function _toString(chars, start, length) {
			if (typeof chars == "string") return chars.substr(start, length);
			else {
				if (chars.length >= start + length || start) return new java.lang.String(chars, start, length) + "";
				return chars;
			}
		}
		"endDTD,startEntity,endEntity,attributeDecl,elementDecl,externalEntityDecl,internalEntityDecl,resolveEntity,getExternalSubset,notationDecl,unparsedEntityDecl".replace(/\w+/g, function(key) {
			DOMHandler.prototype[key] = function() {
				return null;
			};
		});
		function appendElement(handler, node) {
			if (!handler.currentElement) handler.doc.appendChild(node);
			else handler.currentElement.appendChild(node);
		}
		/**
		* A method that prevents any further parsing when an `error`
		* with level `error` is reported during parsing.
		*
		* @see {@link DOMParserOptions.onError}
		* @see {@link onWarningStopParsing}
		*/
		function onErrorStopParsing(level) {
			if (level === "error") throw "onErrorStopParsing";
		}
		/**
		* A method that prevents any further parsing when any `error` is reported during parsing.
		*
		* @see {@link DOMParserOptions.onError}
		* @see {@link onErrorStopParsing}
		*/
		function onWarningStopParsing() {
			throw "onWarningStopParsing";
		}
		exports.__DOMHandler = DOMHandler;
		exports.DOMParser = DOMParser;
		exports.normalizeLineEndings = normalizeLineEndings;
		exports.onErrorStopParsing = onErrorStopParsing;
		exports.onWarningStopParsing = onWarningStopParsing;
	}));
	// ../../node_modules/fflate/esm/browser.js
	var import_lib = (/* @__PURE__ */ __commonJSMin(((exports) => {
		var conventions = require_conventions();
		exports.assign = conventions.assign;
		exports.hasDefaultHTMLNamespace = conventions.hasDefaultHTMLNamespace;
		exports.isHTMLMimeType = conventions.isHTMLMimeType;
		exports.isValidMimeType = conventions.isValidMimeType;
		exports.MIME_TYPE = conventions.MIME_TYPE;
		exports.NAMESPACE = conventions.NAMESPACE;
		var errors = require_errors();
		exports.DOMException = errors.DOMException;
		exports.DOMExceptionName = errors.DOMExceptionName;
		exports.ExceptionCode = errors.ExceptionCode;
		exports.ParseError = errors.ParseError;
		var dom = require_dom();
		exports.Attr = dom.Attr;
		exports.CDATASection = dom.CDATASection;
		exports.CharacterData = dom.CharacterData;
		exports.Comment = dom.Comment;
		exports.Document = dom.Document;
		exports.DocumentFragment = dom.DocumentFragment;
		exports.DocumentType = dom.DocumentType;
		exports.DOMImplementation = dom.DOMImplementation;
		exports.Element = dom.Element;
		exports.Entity = dom.Entity;
		exports.EntityReference = dom.EntityReference;
		exports.LiveNodeList = dom.LiveNodeList;
		exports.NamedNodeMap = dom.NamedNodeMap;
		exports.Node = dom.Node;
		exports.NodeList = dom.NodeList;
		exports.Notation = dom.Notation;
		exports.ProcessingInstruction = dom.ProcessingInstruction;
		exports.Text = dom.Text;
		exports.XMLSerializer = dom.XMLSerializer;
		var domParser = require_dom_parser();
		exports.DOMParser = domParser.DOMParser;
		exports.normalizeLineEndings = domParser.normalizeLineEndings;
		exports.onErrorStopParsing = domParser.onErrorStopParsing;
		exports.onWarningStopParsing = domParser.onWarningStopParsing;
	})))();
	var u8 = Uint8Array;
	var u16 = Uint16Array;
	var i32 = Int32Array;
	var fleb = new u8([
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		1,
		1,
		1,
		1,
		2,
		2,
		2,
		2,
		3,
		3,
		3,
		3,
		4,
		4,
		4,
		4,
		5,
		5,
		5,
		5,
		0,
		0,
		0,
		0
	]);
	var fdeb = new u8([
		0,
		0,
		0,
		0,
		1,
		1,
		2,
		2,
		3,
		3,
		4,
		4,
		5,
		5,
		6,
		6,
		7,
		7,
		8,
		8,
		9,
		9,
		10,
		10,
		11,
		11,
		12,
		12,
		13,
		13,
		0,
		0
	]);
	var clim = new u8([
		16,
		17,
		18,
		0,
		8,
		7,
		9,
		6,
		10,
		5,
		11,
		4,
		12,
		3,
		13,
		2,
		14,
		1,
		15
	]);
	var freb = function(eb, start) {
		var b = new u16(31);
		for (var i = 0; i < 31; ++i) b[i] = start += 1 << eb[i - 1];
		var r = new i32(b[30]);
		for (var i = 1; i < 30; ++i) for (var j = b[i]; j < b[i + 1]; ++j) r[j] = j - b[i] << 5 | i;
		return {
			b,
			r
		};
	};
	var _a = freb(fleb, 2);
	var fl = _a.b;
	var revfl = _a.r;
	fl[28] = 258, revfl[258] = 28;
	var _b = freb(fdeb, 0);
	var fd = _b.b;
	var revfd = _b.r;
	var rev = new u16(32768);
	for (var i = 0; i < 32768; ++i) {
		var x = (i & 43690) >> 1 | (i & 21845) << 1;
		x = (x & 52428) >> 2 | (x & 13107) << 2;
		x = (x & 61680) >> 4 | (x & 3855) << 4;
		rev[i] = ((x & 65280) >> 8 | (x & 255) << 8) >> 1;
	}
	var hMap = (function(cd, mb, r) {
		var s = cd.length;
		var i = 0;
		var l = new u16(mb);
		for (; i < s; ++i) if (cd[i]) ++l[cd[i] - 1];
		var le = new u16(mb);
		for (i = 1; i < mb; ++i) le[i] = le[i - 1] + l[i - 1] << 1;
		var co;
		if (r) {
			co = new u16(1 << mb);
			var rvb = 15 - mb;
			for (i = 0; i < s; ++i) if (cd[i]) {
				var sv = i << 4 | cd[i];
				var r_1 = mb - cd[i];
				var v = le[cd[i] - 1]++ << r_1;
				for (var m = v | (1 << r_1) - 1; v <= m; ++v) co[rev[v] >> rvb] = sv;
			}
		} else {
			co = new u16(s);
			for (i = 0; i < s; ++i) if (cd[i]) co[i] = rev[le[cd[i] - 1]++] >> 15 - cd[i];
		}
		return co;
	});
	var flt = new u8(288);
	for (var i = 0; i < 144; ++i) flt[i] = 8;
	for (var i = 144; i < 256; ++i) flt[i] = 9;
	for (var i = 256; i < 280; ++i) flt[i] = 7;
	for (var i = 280; i < 288; ++i) flt[i] = 8;
	var fdt = new u8(32);
	for (var i = 0; i < 32; ++i) fdt[i] = 5;
	var flm = /*#__PURE__*/ hMap(flt, 9, 0);
	var flrm = /*#__PURE__*/ hMap(flt, 9, 1);
	var fdm = /*#__PURE__*/ hMap(fdt, 5, 0);
	var fdrm = /*#__PURE__*/ hMap(fdt, 5, 1);
	var max = function(a) {
		var m = a[0];
		for (var i = 1; i < a.length; ++i) if (a[i] > m) m = a[i];
		return m;
	};
	var bits = function(d, p, m) {
		var o = p / 8 | 0;
		return (d[o] | d[o + 1] << 8) >> (p & 7) & m;
	};
	var bits16 = function(d, p) {
		var o = p / 8 | 0;
		return (d[o] | d[o + 1] << 8 | d[o + 2] << 16) >> (p & 7);
	};
	var shft = function(p) {
		return (p + 7) / 8 | 0;
	};
	var slc = function(v, s, e) {
		if (s == null || s < 0) s = 0;
		if (e == null || e > v.length) e = v.length;
		return new u8(v.subarray(s, e));
	};
	var ec = [
		"unexpected EOF",
		"invalid block type",
		"invalid length/literal",
		"invalid distance",
		"stream finished",
		"no stream handler",
		,
		"no callback",
		"invalid UTF-8 data",
		"invalid extra field",
		"date not in range 1980-2099",
		"filename too long",
		"stream finishing",
		"invalid zip data",
		"comment too long"
	];
	var err = function(ind, msg, nt) {
		var e = new Error(msg || ec[ind]);
		e.code = ind;
		if (Error.captureStackTrace) Error.captureStackTrace(e, err);
		if (!nt) throw e;
		return e;
	};
	var inflt = function(dat, st, buf, dict) {
		var sl = dat.length, dl = dict ? dict.length : 0, tbts = sl * 8;
		var noBuf = !buf, fst = st.i;
		var resize = noBuf || fst != 2;
		var final = st.f || 0, pos = st.p || 0, bt = st.b || 0, lm = st.l, dm = st.d, lbt = st.m, dbt = st.n;
		if (!sl || final && !lm) return noBuf ? new u8(0) : buf.subarray(0, st.b || 0);
		if (noBuf) buf = new u8(sl * 3);
		var cbuf = function(l) {
			var bl = buf.length;
			if (l > bl) {
				var nbuf = new u8(Math.max(bl * 2, l));
				nbuf.set(buf);
				buf = nbuf;
			}
		};
		do {
			if (!lm) {
				final = bits(dat, pos, 1);
				var type = bits(dat, pos + 1, 3);
				pos += 3;
				if (!type) {
					var s = shft(pos) + 4, l = dat[s - 4] | dat[s - 3] << 8, t = s + l;
					if (t > sl) {
						if (fst) err(0);
						break;
					}
					if (resize) cbuf(bt + l);
					buf.set(dat.subarray(s, Math.min(t, s + buf.length - bt)), bt);
					st.b = bt += l, st.p = pos = t * 8, st.f = final;
					continue;
				} else if (type == 1) lm = flrm, dm = fdrm, lbt = 9, dbt = 5;
				else if (type == 2) {
					var hLit = bits(dat, pos, 31) + 257, hcLen = bits(dat, pos + 10, 15) + 4;
					var tl = hLit + bits(dat, pos + 5, 31) + 1;
					pos += 14;
					var ldt = new u8(tl);
					var clt = new u8(19);
					for (var i = 0; i < hcLen; ++i) clt[clim[i]] = bits(dat, pos + i * 3, 7);
					pos += hcLen * 3;
					var clb = max(clt), clbmsk = (1 << clb) - 1;
					var clm = hMap(clt, clb, 1);
					for (var i = 0; i < tl;) {
						var r = clm[bits(dat, pos, clbmsk)];
						pos += r & 15;
						var s = r >> 4;
						if (s < 16) ldt[i++] = s;
						else {
							var c = 0, n = 0;
							if (s == 16) n = 3 + bits(dat, pos, 3), pos += 2, c = ldt[i - 1];
							else if (s == 17) n = 3 + bits(dat, pos, 7), pos += 3;
							else if (s == 18) n = 11 + bits(dat, pos, 127), pos += 7;
							while (n--) ldt[i++] = c;
						}
					}
					var lt = ldt.subarray(0, hLit), dt = ldt.subarray(hLit);
					lbt = max(lt);
					dbt = max(dt);
					lm = hMap(lt, lbt, 1);
					dm = hMap(dt, dbt, 1);
				} else err(1);
				if (pos > tbts) {
					if (fst) err(0);
					break;
				}
			}
			if (resize) cbuf(bt + 131072);
			var lms = (1 << lbt) - 1, dms = (1 << dbt) - 1;
			var lpos = pos;
			for (;; lpos = pos) {
				var c = lm[bits16(dat, pos) & lms], sym = c >> 4;
				pos += c & 15;
				if (pos > tbts) {
					if (fst) err(0);
					break;
				}
				if (!c) err(2);
				if (sym < 256) buf[bt++] = sym;
				else if (sym == 256) {
					lpos = pos, lm = null;
					break;
				} else {
					var add = sym - 254;
					if (sym > 264) {
						var i = sym - 257, b = fleb[i];
						add = bits(dat, pos, (1 << b) - 1) + fl[i];
						pos += b;
					}
					var d = dm[bits16(dat, pos) & dms], dsym = d >> 4;
					if (!d) err(3);
					pos += d & 15;
					var dt = fd[dsym];
					if (dsym > 3) {
						var b = fdeb[dsym];
						dt += bits16(dat, pos) & (1 << b) - 1, pos += b;
					}
					if (pos > tbts) {
						if (fst) err(0);
						break;
					}
					if (resize) cbuf(bt + 131072);
					var end = bt + add;
					if (bt < dt) {
						var shift = dl - dt, dend = Math.min(dt, end);
						if (shift + bt < 0) err(3);
						for (; bt < dend; ++bt) buf[bt] = dict[shift + bt];
					}
					for (; bt < end; ++bt) buf[bt] = buf[bt - dt];
				}
			}
			st.l = lm, st.p = lpos, st.b = bt, st.f = final;
			if (lm) final = 1, st.m = lbt, st.d = dm, st.n = dbt;
		} while (!final && (resize || bt < buf.length));
		return bt != buf.length && noBuf ? slc(buf, 0, bt) : buf.subarray(0, bt);
	};
	var wbits = function(d, p, v) {
		v <<= p & 7;
		var o = p / 8 | 0;
		d[o] |= v;
		d[o + 1] |= v >> 8;
	};
	var wbits16 = function(d, p, v) {
		v <<= p & 7;
		var o = p / 8 | 0;
		d[o] |= v;
		d[o + 1] |= v >> 8;
		d[o + 2] |= v >> 16;
	};
	var hTree = function(d, mb) {
		var t = [];
		for (var i = 0; i < d.length; ++i) if (d[i]) t.push({
			s: i,
			f: d[i]
		});
		var s = t.length;
		var t2 = t.slice();
		if (s <= 1) {
			var c = s && t[0].s;
			var v = new u8(c + 1);
			v[c] = 1;
			return {
				t: v,
				l: 1
			};
		}
		t.sort(function(a, b) {
			return a.f - b.f;
		});
		t.push({
			s: -1,
			f: 25001
		});
		var l = t[0], r = t[1], i0 = 0, i1 = 1, i2 = 2;
		t[0] = {
			s: -1,
			f: l.f + r.f,
			l,
			r
		};
		while (i1 != s - 1) {
			l = t[t[i0].f < t[i2].f ? i0++ : i2++];
			r = t[i0 != i1 && t[i0].f < t[i2].f ? i0++ : i2++];
			t[i1++] = {
				s: -1,
				f: l.f + r.f,
				l,
				r
			};
		}
		var maxSym = t2[0].s;
		for (var i = 1; i < s; ++i) if (t2[i].s > maxSym) maxSym = t2[i].s;
		var tr = new u16(maxSym + 1);
		var mbt = ln(t[i1 - 1], tr, 0);
		if (mbt > mb) {
			var i = 0, dt = 0;
			var lft = mbt - mb, cst = 1 << lft;
			t2.sort(function(a, b) {
				return tr[b.s] - tr[a.s] || a.f - b.f;
			});
			for (; i < s; ++i) {
				var i2_1 = t2[i].s;
				if (tr[i2_1] > mb) {
					dt += cst - (1 << mbt - tr[i2_1]);
					tr[i2_1] = mb;
				} else break;
			}
			dt >>= lft;
			while (dt > 0) {
				var i2_2 = t2[i].s;
				if (tr[i2_2] < mb) dt -= 1 << mb - tr[i2_2]++ - 1;
				else ++i;
			}
			for (; i >= 0 && dt; --i) {
				var i2_3 = t2[i].s;
				if (tr[i2_3] == mb) {
					--tr[i2_3];
					++dt;
				}
			}
			mbt = mb;
		}
		return {
			t: new u8(tr),
			l: mbt
		};
	};
	var ln = function(n, l, d) {
		return n.s == -1 ? Math.max(ln(n.l, l, d + 1), ln(n.r, l, d + 1)) : l[n.s] = d;
	};
	var lc = function(c) {
		var s = c.length;
		while (s && !c[--s]);
		var cl = new u16(++s);
		var cli = 0, cln = c[0], cls = 1;
		var w = function(v) {
			cl[cli++] = v;
		};
		for (var i = 1; i <= s; ++i) if (c[i] == cln && i != s) ++cls;
		else {
			if (!cln && cls > 2) {
				for (; cls > 138; cls -= 138) w(32754);
				if (cls > 2) {
					w(cls > 10 ? cls - 11 << 5 | 28690 : cls - 3 << 5 | 12305);
					cls = 0;
				}
			} else if (cls > 3) {
				w(cln), --cls;
				for (; cls > 6; cls -= 6) w(8304);
				if (cls > 2) w(cls - 3 << 5 | 8208), cls = 0;
			}
			while (cls--) w(cln);
			cls = 1;
			cln = c[i];
		}
		return {
			c: cl.subarray(0, cli),
			n: s
		};
	};
	var clen = function(cf, cl) {
		var l = 0;
		for (var i = 0; i < cl.length; ++i) l += cf[i] * cl[i];
		return l;
	};
	var wfblk = function(out, pos, dat) {
		var s = dat.length;
		var o = shft(pos + 2);
		out[o] = s;
		out[o + 1] = s >> 8;
		out[o + 2] = out[o] ^ 255;
		out[o + 3] = out[o + 1] ^ 255;
		for (var i = 0; i < s; ++i) out[o + i + 4] = dat[i];
		return (o + 4 + s) * 8;
	};
	var wblk = function(dat, out, final, syms, lf, df, eb, li, bs, bl, p) {
		wbits(out, p++, final);
		++lf[256];
		var _a = hTree(lf, 15), dlt = _a.t, mlb = _a.l;
		var _b = hTree(df, 15), ddt = _b.t, mdb = _b.l;
		var _c = lc(dlt), lclt = _c.c, nlc = _c.n;
		var _d = lc(ddt), lcdt = _d.c, ndc = _d.n;
		var lcfreq = new u16(19);
		for (var i = 0; i < lclt.length; ++i) ++lcfreq[lclt[i] & 31];
		for (var i = 0; i < lcdt.length; ++i) ++lcfreq[lcdt[i] & 31];
		var _e = hTree(lcfreq, 7), lct = _e.t, mlcb = _e.l;
		var nlcc = 19;
		for (; nlcc > 4 && !lct[clim[nlcc - 1]]; --nlcc);
		var flen = bl + 5 << 3;
		var ftlen = clen(lf, flt) + clen(df, fdt) + eb;
		var dtlen = clen(lf, dlt) + clen(df, ddt) + eb + 14 + 3 * nlcc + clen(lcfreq, lct) + 2 * lcfreq[16] + 3 * lcfreq[17] + 7 * lcfreq[18];
		if (bs >= 0 && flen <= ftlen && flen <= dtlen) return wfblk(out, p, dat.subarray(bs, bs + bl));
		var lm, ll, dm, dl;
		wbits(out, p, 1 + (dtlen < ftlen)), p += 2;
		if (dtlen < ftlen) {
			lm = hMap(dlt, mlb, 0), ll = dlt, dm = hMap(ddt, mdb, 0), dl = ddt;
			var llm = hMap(lct, mlcb, 0);
			wbits(out, p, nlc - 257);
			wbits(out, p + 5, ndc - 1);
			wbits(out, p + 10, nlcc - 4);
			p += 14;
			for (var i = 0; i < nlcc; ++i) wbits(out, p + 3 * i, lct[clim[i]]);
			p += 3 * nlcc;
			var lcts = [lclt, lcdt];
			for (var it = 0; it < 2; ++it) {
				var clct = lcts[it];
				for (var i = 0; i < clct.length; ++i) {
					var len = clct[i] & 31;
					wbits(out, p, llm[len]), p += lct[len];
					if (len > 15) wbits(out, p, clct[i] >> 5 & 127), p += clct[i] >> 12;
				}
			}
		} else lm = flm, ll = flt, dm = fdm, dl = fdt;
		for (var i = 0; i < li; ++i) {
			var sym = syms[i];
			if (sym > 255) {
				var len = sym >> 18 & 31;
				wbits16(out, p, lm[len + 257]), p += ll[len + 257];
				if (len > 7) wbits(out, p, sym >> 23 & 31), p += fleb[len];
				var dst = sym & 31;
				wbits16(out, p, dm[dst]), p += dl[dst];
				if (dst > 3) wbits16(out, p, sym >> 5 & 8191), p += fdeb[dst];
			} else wbits16(out, p, lm[sym]), p += ll[sym];
		}
		wbits16(out, p, lm[256]);
		return p + ll[256];
	};
	var deo = /*#__PURE__*/ new i32([
		65540,
		131080,
		131088,
		131104,
		262176,
		1048704,
		1048832,
		2114560,
		2117632
	]);
	var et = /*#__PURE__*/ new u8(0);
	var dflt = function(dat, lvl, plvl, pre, post, st) {
		var s = st.z == null ? dat.length : st.z;
		var o = new u8(pre + s + 5 * (1 + Math.ceil(s / 7e3)) + post);
		var w = o.subarray(pre, o.length - post);
		var lst = st.l;
		var pos = (st.r || 0) & 7, wi = st.w || 0;
		if (lvl) {
			if (pos) w[0] = st.r >> 3;
			var opt = deo[lvl - 1];
			var n = opt >> 13, c = opt & 8191;
			var msk_1 = (1 << plvl) - 1;
			var prev = st.p || new u16(32768), head = st.h || new u16(msk_1 + 1);
			var bs1_1 = Math.ceil(plvl / 3), bs2_1 = 2 * bs1_1;
			var hsh = function(i) {
				return (dat[i] ^ dat[i + 1] << bs1_1 ^ dat[i + 2] << bs2_1) & msk_1;
			};
			var syms = new i32(25e3);
			var lf = new u16(288), df = new u16(32);
			var lc_1 = 0, eb = 0, i = st.i || 0, li = 0, bs = wi;
			for (; i + 2 < s; ++i) {
				var hv = hsh(i);
				var imod = i & 32767, pimod = head[hv];
				prev[imod] = pimod;
				head[hv] = imod;
				if (wi <= i) {
					var rem = s - i;
					if ((lc_1 > 7e3 || li > 24576) && (rem > 423 || !lst)) {
						pos = wblk(dat, w, 0, syms, lf, df, eb, li, bs, i - bs, pos);
						li = lc_1 = eb = 0, bs = i;
						for (var j = 0; j < 286; ++j) lf[j] = 0;
						for (var j = 0; j < 30; ++j) df[j] = 0;
					}
					var l = 2, d = 0, ch_1 = c, dif = imod - pimod & 32767;
					if (rem > 2 && hv == hsh(i - dif)) {
						var maxn = Math.min(n, rem) - 1;
						var maxd = Math.min(32767, i);
						var ml = Math.min(258, rem);
						while (dif <= maxd && --ch_1 && imod != pimod) {
							if (dat[i + l] == dat[i + l - dif]) {
								var nl = 0;
								for (; nl < ml && dat[i + nl] == dat[i + nl - dif]; ++nl);
								if (nl > l) {
									l = nl, d = dif;
									if (nl > maxn) break;
									var mmd = Math.min(dif, nl - 2);
									var md = 0;
									for (var j = 0; j < mmd; ++j) {
										var ti = i - dif + j & 32767;
										var cd = ti - prev[ti] & 32767;
										if (cd > md) md = cd, pimod = ti;
									}
								}
							}
							imod = pimod, pimod = prev[imod];
							dif += imod - pimod & 32767;
						}
					}
					if (d) {
						syms[li++] = 268435456 | revfl[l] << 18 | revfd[d];
						var lin = revfl[l] & 31, din = revfd[d] & 31;
						eb += fleb[lin] + fdeb[din];
						++lf[257 + lin];
						++df[din];
						wi = i + l;
						++lc_1;
					} else {
						syms[li++] = dat[i];
						++lf[dat[i]];
					}
				}
			}
			for (i = Math.max(i, wi); i < s; ++i) {
				syms[li++] = dat[i];
				++lf[dat[i]];
			}
			pos = wblk(dat, w, lst, syms, lf, df, eb, li, bs, i - bs, pos);
			if (!lst) {
				st.r = pos & 7 | w[pos / 8 | 0] << 3;
				pos -= 7;
				st.h = head, st.p = prev, st.i = i;
			}
		} else {
			var z = Math.max(s, wi + lst);
			for (var i = wi; i < z; i += 65535) {
				var e = i + 65535;
				if (e >= s) {
					w[pos / 8 | 0] = lst;
					e = s;
				}
				pos = wfblk(w, pos + 1, dat.subarray(i, e));
			}
			st.i = s;
		}
		return slc(o, 0, pre + shft(pos) + post);
	};
	var dopt = function(dat, opt, pre, post, st) {
		if (!st) {
			st = { l: 1 };
			if (opt.dictionary) {
				var dict = opt.dictionary.subarray(-32768);
				var newDat = new u8(dict.length + dat.length);
				newDat.set(dict);
				newDat.set(dat, dict.length);
				dat = newDat;
				st.w = dict.length;
			}
		}
		return dflt(dat, opt.level == null ? 6 : opt.level, opt.mem == null ? st.l ? Math.ceil(Math.max(8, Math.min(13, Math.log(dat.length))) * 1.5) : 20 : 12 + opt.mem, pre, post, st);
	};
	var b2 = function(d, b) {
		return d[b] | d[b + 1] << 8;
	};
	var b4 = function(d, b) {
		return (d[b] | d[b + 1] << 8 | d[b + 2] << 16 | d[b + 3] << 24) >>> 0;
	};
	var b8 = function(d, b) {
		return b4(d, b) + b4(d, b + 4) * 4294967296;
	};
	/**
	* Compresses data with DEFLATE without any wrapper
	* @param data The data to compress
	* @param opts The compression options
	* @returns The deflated version of the data
	*/
	function deflateSync(data, opts) {
		return dopt(data, opts || {}, 0, 0);
	}
	function inflateSync(data, opts) {
		return inflt(data, { i: 2 }, opts && opts.out, opts && opts.dictionary);
	}
	var te = typeof TextEncoder != "undefined" && /*#__PURE__*/ new TextEncoder();
	var td = typeof TextDecoder != "undefined" && /*#__PURE__*/ new TextDecoder();
	try {
		td.decode(et, { stream: true });
	} catch (e) {}
	var dutf8 = function(d) {
		for (var r = "", i = 0;;) {
			var c = d[i++];
			var eb = (c > 127) + (c > 223) + (c > 239);
			if (i + eb > d.length) return {
				s: r,
				r: slc(d, i - 1)
			};
			if (!eb) r += String.fromCharCode(c);
			else if (eb == 3) c = ((c & 15) << 18 | (d[i++] & 63) << 12 | (d[i++] & 63) << 6 | d[i++] & 63) - 65536, r += String.fromCharCode(55296 | c >> 10, 56320 | c & 1023);
			else if (eb & 1) r += String.fromCharCode((c & 31) << 6 | d[i++] & 63);
			else r += String.fromCharCode((c & 15) << 12 | (d[i++] & 63) << 6 | d[i++] & 63);
		}
	};
	/**
	* Converts a string into a Uint8Array for use with compression/decompression methods
	* @param str The string to encode
	* @param latin1 Whether or not to interpret the data as Latin-1. This should
	*               not need to be true unless decoding a binary string.
	* @returns The string encoded in UTF-8/Latin-1 binary
	*/
	function strToU8(str, latin1) {
		if (latin1) {
			var ar_1 = new u8(str.length);
			for (var i = 0; i < str.length; ++i) ar_1[i] = str.charCodeAt(i);
			return ar_1;
		}
		if (te) return te.encode(str);
		var l = str.length;
		var ar = new u8(str.length + (str.length >> 1));
		var ai = 0;
		var w = function(v) {
			ar[ai++] = v;
		};
		for (var i = 0; i < l; ++i) {
			if (ai + 5 > ar.length) {
				var n = new u8(ai + 8 + (l - i << 1));
				n.set(ar);
				ar = n;
			}
			var c = str.charCodeAt(i);
			if (c < 128 || latin1) w(c);
			else if (c < 2048) w(192 | c >> 6), w(128 | c & 63);
			else if (c > 55295 && c < 57344) c = 65536 + ((c & 1023) << 10) | str.charCodeAt(++i) & 1023, w(240 | c >> 18), w(128 | c >> 12 & 63), w(128 | c >> 6 & 63), w(128 | c & 63);
			else w(224 | c >> 12), w(128 | c >> 6 & 63), w(128 | c & 63);
		}
		return slc(ar, 0, ai);
	}
	/**
	* Converts a Uint8Array to a string
	* @param dat The data to decode to string
	* @param latin1 Whether or not to interpret the data as Latin-1. This should
	*               not need to be true unless encoding to binary string.
	* @returns The original UTF-8/Latin-1 string
	*/
	function strFromU8(dat, latin1) {
		if (latin1) {
			var r = "";
			for (var i = 0; i < dat.length; i += 16384) r += String.fromCharCode.apply(null, dat.subarray(i, i + 16384));
			return r;
		} else if (td) return td.decode(dat);
		else {
			var _a = dutf8(dat), s = _a.s, r = _a.r;
			if (r.length) err(8);
			return s;
		}
	}
	var slzh = function(d, b) {
		return b + 30 + b2(d, b + 26) + b2(d, b + 28);
	};
	var dzs = function(d, u, c) {
		return u ? strFromU8(d) : c ? c(d) : strFromU8(d, true);
	};
	var rzd = function(e) {
		return new Date((e >> 25) + 1980, (e >> 21 & 15) - 1, e >> 16 & 31, e >> 11 & 31, e >> 5 & 63, (e & 31) << 1);
	};
	var zh = function(d, b, c) {
		var fnl = b2(d, b + 28), efl = b2(d, b + 30), fn = dzs(d.subarray(b + 46, b + 46 + fnl), b2(d, b + 8) & 2048, c), es = b + 46 + fnl;
		var _a = z64hs(d, es, efl, b4(d, b + 20), b4(d, b + 24), b4(d, b + 42)), sc = _a[0], su = _a[1], off = _a[2];
		return [
			b2(d, b + 10),
			rzd(b4(d, b + 12)),
			sc,
			su,
			fn,
			es + efl + b2(d, b + 32),
			b4(d, b + 38),
			off
		];
	};
	var z64hs = function(d, b, l, sc, su, off) {
		var nsc = sc == 0xffffffff, nsu = su == 0xffffffff, noff = off == 0xffffffff, e = b + l;
		if (nsc + nsu + noff) {
			for (; b + 4 < e; b += 4 + b2(d, b + 2)) if (b2(d, b) == 1) return [
				nsc ? b8(d, b + 4 + 8 * nsu) : sc,
				nsu ? b8(d, b + 4) : su,
				noff ? b8(d, b + 4 + 8 * (nsu + nsc)) : off,
				1
			];
		}
		return [
			sc,
			su,
			off,
			0
		];
	};
	/**
	* Synchronously decompresses a ZIP archive. Prefer using `unzip` for better
	* performance with more than one file.
	* @param data The raw compressed ZIP file
	* @param opts The ZIP extraction options
	* @returns The decompressed files
	*/
	function unzipSync(data, opts) {
		var files = Object.create(null);
		var l = data.length;
		var e = l - 22;
		for (; b4(data, e) != 0x6054b50; --e) if (e < 0 || l - e > 65558) err(13);
		var c = b2(data, e + 8);
		var o = b4(data, e + 16);
		if (b4(data, e - 20) == 0x7064b50) {
			var ze = b8(data, e - 12);
			if (b4(data, ze) == 0x6064b50) {
				c = b4(data, ze + 32);
				o = b8(data, ze + 48);
			}
		}
		if (!c) return files;
		var fltr = opts && opts.filter;
		var fnd = opts && opts.filenameDecoder;
		for (var i = 0; i < c; ++i) {
			var _a = zh(data, o, fnd), c_1 = _a[0], mtm = _a[1], sc = _a[2], su = _a[3], fn = _a[4], no = _a[5], ea = _a[6], b = slzh(data, _a[7]);
			o = no;
			if (o > l || b + sc > l || c_1 == 8 && su > sc * 1032) err(13);
			if (!fltr || fltr({
				name: fn,
				compression: c_1,
				mtime: mtm,
				attrs: ea,
				size: sc,
				originalSize: su
			})) {
				if (!c_1) files[fn] = slc(data, b, b + sc);
				else if (c_1 == 8) files[fn] = inflateSync(data.subarray(b, b + sc), { out: new u8(su) });
				else err(14, "unknown compression type " + c_1);
			}
		}
		return files;
	}
	// engine/src/xml.ts
	var NS = {
		a: "http://schemas.openxmlformats.org/drawingml/2006/main",
		p: "http://schemas.openxmlformats.org/presentationml/2006/main",
		r: "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
		rel: "http://schemas.openxmlformats.org/package/2006/relationships",
		c: "http://schemas.openxmlformats.org/drawingml/2006/chart",
		cx: "http://schemas.microsoft.com/office/drawing/2014/chartex",
		m: "http://schemas.openxmlformats.org/officeDocument/2006/math",
		mc: "http://schemas.openxmlformats.org/markup-compatibility/2006",
		a14: "http://schemas.microsoft.com/office/drawing/2010/main",
		p14: "http://schemas.microsoft.com/office/powerpoint/2010/main",
		p173: "http://schemas.microsoft.com/office/powerpoint/2017/3/main",
		ahyp: "http://schemas.microsoft.com/office/drawing/2018/hyperlinkcolor",
		adec: "http://schemas.microsoft.com/office/drawing/2017/decorative"
	};
	var ELEMENT_NODE = 1;
	var TEXT_NODE = 3;
	function parseXml(text) {
		return new import_lib.DOMParser({
			locator: false,
			onError: (level, message) => {
				if (level === "fatalError") throw new Error(`Invalid XML: ${message}`);
			}
		}).parseFromString(text, "text/xml");
	}
	/**
	* Reads UTF-8 bytes as text. JavaScriptCore has no TextDecoder, and decoding
	* a character at a time is slow, so the work goes to built-in functions.
	*/
	function decodeUtf8(bytes) {
		const latin1 = strFromU8(bytes, true);
		if (!/[\x80-\xff]/.test(latin1)) return latin1;
		try {
			return decodeURIComponent(escape(latin1));
		} catch {
			return strFromU8(bytes);
		}
	}
	/**
	* The text of an XML part. Parts are UTF-8, sometimes with a byte order mark
	* at the start (which is not part of the text), or UTF-16, which always has
	* one. JavaScriptCore on the Mac has no TextDecoder to deal with either.
	*/
	function xmlText(bytes) {
		const big = bytes[0] === 254 && bytes[1] === 255;
		if (big || bytes[0] === 255 && bytes[1] === 254) {
			const out = [];
			for (let i = 2; i + 1 < bytes.length; i += 2) out.push(String.fromCharCode(big ? bytes[i] << 8 | bytes[i + 1] : bytes[i] | bytes[i + 1] << 8));
			return out.join("");
		}
		return decodeUtf8(bytes[0] === 239 && bytes[1] === 187 && bytes[2] === 191 ? bytes.subarray(3) : bytes);
	}
	/** Parses a part's bytes, as they are in the package. */
	var parseXmlBytes = (bytes) => parseXml(xmlText(bytes));
	/** A document as the bytes of a part. */
	var xmlBytes = (doc) => strToU8(serializeXml(doc));
	/**
	* Text from outside the deck (typed, pasted or suggested), without the
	* characters XML cannot hold. One of them, such as the vertical tab Word uses
	* for a line break, would make the whole file unreadable.
	*/
	function plainText(text) {
		return text.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "").replace(/[ ]*[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]+[ ]*/g, " ");
	}
	var DECLARATION = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\r\n";
	var escapeXml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
	function serializeXml(doc) {
		const text = new import_lib.XMLSerializer().serializeToString(doc);
		return text.startsWith("<?xml") ? text.replace(/^(<\?xml[^>]*?encoding=)(["'])[^"']*\2/, "$1$2UTF-8$2") : DECLARATION + text;
	}
	function isElement(node) {
		return !!node && node.nodeType === ELEMENT_NODE;
	}
	/** Direct element children, optionally filtered by namespace and local name. */
	function kids(el, ns, local) {
		const out = [];
		for (let n = el.firstChild; n; n = n.nextSibling) {
			if (!isElement(n)) continue;
			if (ns && n.namespaceURI !== ns) continue;
			if (local && n.localName !== local) continue;
			out.push(n);
		}
		return out;
	}
	function kid(el, ns, local) {
		if (!el) return null;
		for (let n = el.firstChild; n; n = n.nextSibling) if (isElement(n) && n.namespaceURI === ns && n.localName === local) return n;
		return null;
	}
	/** Follows a path of direct children in one namespace. */
	function path(el, ns, ...locals) {
		let cur = el;
		for (const local of locals) {
			if (!cur) return null;
			cur = kid(cur, ns, local);
		}
		return cur ?? null;
	}
	/**
	* Walks the tree itself: getElementsByTagNameNS keeps a live list and visits
	* every node through callbacks, which took a third of the time of a check.
	*/
	function find(el, ns, local, most) {
		const out = [];
		let node = el.firstChild;
		while (node) {
			if (node.nodeType === ELEMENT_NODE && node.localName === local && node.namespaceURI === ns) {
				if (out.push(node) === most) return out;
			}
			if (node.firstChild) {
				node = node.firstChild;
				continue;
			}
			while (node && !node.nextSibling) {
				node = node.parentNode;
				if (node === el) return out;
			}
			node = node && node.nextSibling;
		}
		return out;
	}
	/** All descendants with this namespace and local name, in document order. */
	var desc = (el, ns, local) => find(el, ns, local, 1e400);
	/** The first descendant with this namespace and local name. */
	var firstDesc = (el, ns, local) => (el ? find(el, ns, local, 1)[0] : null) ?? null;
	function make(doc, ns, qualifiedName, attrs = {}) {
		const el = doc.createElementNS(ns, qualifiedName);
		for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
		return el;
	}
	function remove(el) {
		el.parentNode?.removeChild(el);
	}
	/**
	* Inserts `child` into `parent` so that children stay in schema order.
	* `order` lists local names in the order the schema requires. Names inside
	* one array entry (for example the fill choices) share a position.
	*/
	function insertOrdered(parent, child, order) {
		const rank = (name) => order.findIndex((entry) => Array.isArray(entry) ? entry.includes(name) : entry === name);
		const mine = rank(child.localName ?? "");
		for (const sibling of kids(parent)) if (rank(sibling.localName ?? "") > mine) {
			parent.insertBefore(child, sibling);
			return child;
		}
		parent.appendChild(child);
		return child;
	}
	/** An element's text, '' for none. Nearly every a:t holds a single text node, which is read directly. */
	function textOf(el) {
		if (!el) return "";
		const only = el.firstChild;
		if (!only) return "";
		if (only.nodeType === TEXT_NODE && !only.nextSibling) return only.nodeValue ?? "";
		return el.textContent ?? "";
	}
	var FILL = [
		"noFill",
		"solidFill",
		"gradFill",
		"blipFill",
		"pattFill",
		"grpFill"
	];
	var RPR_ORDER = [
		"ln",
		FILL,
		["effectLst", "effectDag"],
		"highlight",
		["uLnTx", "uLn"],
		["uFillTx", "uFill"],
		"latin",
		"ea",
		"cs",
		"sym",
		"hlinkClick",
		"hlinkMouseOver",
		"rtl",
		"extLst"
	];
	var PPR_ORDER = [
		"lnSpc",
		"spcBef",
		"spcAft",
		["buClrTx", "buClr"],
		[
			"buSzTx",
			"buSzPct",
			"buSzPts"
		],
		["buFontTx", "buFont"],
		[
			"buNone",
			"buAutoNum",
			"buChar",
			"buBlip"
		],
		"tabLst",
		"defRPr",
		"extLst"
	];
	var SPPR_ORDER = [
		"xfrm",
		["custGeom", "prstGeom"],
		FILL,
		"ln",
		["effectLst", "effectDag"],
		"scene3d",
		"sp3d",
		"extLst"
	];
	// engine/src/base64.ts
	var ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
	var LOOKUP = /* @__PURE__ */ new Uint8Array(128);
	for (let i = 0; i < 64; i++) LOOKUP[ALPHABET.charCodeAt(i)] = i;
	var native = Uint8Array;
	/** Two characters for every 12 bits, so three bytes take two look-ups. Made on first use. */
	var pairs;
	function encodeBase64(bytes) {
		if (native.prototype.toBase64) return native.prototype.toBase64.call(bytes);
		return encodeInScript(bytes);
	}
	function decodeBase64(text) {
		if (native.fromBase64) try {
			return native.fromBase64(text);
		} catch {}
		return decodeInScript(text);
	}
	function encodeInScript(bytes) {
		if (!pairs) {
			pairs = [];
			for (const a of ALPHABET) for (const b of ALPHABET) pairs.push(a + b);
		}
		const parts = [];
		let chunk = "";
		const whole = bytes.length - bytes.length % 3;
		for (let i = 0; i < whole; i += 3) {
			const n = bytes[i] << 16 | bytes[i + 1] << 8 | bytes[i + 2];
			chunk += pairs[n >> 12] + pairs[n & 4095];
			if (chunk.length > 8192) {
				parts.push(chunk);
				chunk = "";
			}
		}
		if (whole < bytes.length) {
			const two = whole + 1 < bytes.length;
			const n = bytes[whole] << 16 | (two ? bytes[whole + 1] << 8 : 0);
			chunk += pairs[n >> 12] + (two ? ALPHABET[n >> 6 & 63] : "=") + "=";
		}
		parts.push(chunk);
		return parts.join("");
	}
	function decodeInScript(text) {
		const clean = /[^A-Za-z0-9+/]/.test(text) ? text.replace(/[^A-Za-z0-9+/]+/g, "") : text;
		const out = new Uint8Array(Math.floor(clean.length * 3 / 4));
		const whole = clean.length - clean.length % 4;
		let o = 0;
		let i = 0;
		for (; i < whole; i += 4) {
			const n = LOOKUP[clean.charCodeAt(i)] << 18 | LOOKUP[clean.charCodeAt(i + 1)] << 12 | LOOKUP[clean.charCodeAt(i + 2)] << 6 | LOOKUP[clean.charCodeAt(i + 3)];
			out[o] = n >> 16;
			out[o + 1] = n >> 8;
			out[o + 2] = n;
			o += 3;
		}
		if (o < out.length) {
			const n = LOOKUP[clean.charCodeAt(i)] << 18 | LOOKUP[clean.charCodeAt(i + 1)] << 12 | (i + 2 < clean.length ? LOOKUP[clean.charCodeAt(i + 2)] << 6 : 0);
			out[o++] = n >> 16;
			if (o < out.length) out[o] = n >> 8;
		}
		return out;
	}
	// \0@oxc-project+runtime@0.160.0/helpers/esm/typeof.js
	function _typeof(o) {
		"@babel/helpers - typeof";
		return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function(o) {
			return typeof o;
		} : function(o) {
			return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o;
		}, _typeof(o);
	}
	// \0@oxc-project+runtime@0.160.0/helpers/esm/toPrimitive.js
	function toPrimitive(t, e) {
		if ("object" != _typeof(t) || !t) return t;
		var r;
		if ("undefined" != typeof Symbol && void 0 !== (r = t[Symbol.toPrimitive])) {
			var i = r.call(t, e || "default");
			if ("object" != _typeof(i)) return i;
			throw new TypeError("@@toPrimitive must return a primitive value.");
		}
		return ("string" === e ? String : Number)(t);
	}
	// \0@oxc-project+runtime@0.160.0/helpers/esm/toPropertyKey.js
	function toPropertyKey(t) {
		var i = toPrimitive(t, "string");
		return "symbol" == _typeof(i) ? i : i + "";
	}
	// \0@oxc-project+runtime@0.160.0/helpers/esm/defineProperty.js
	function _defineProperty(e, r, t) {
		return (r = toPropertyKey(r)) in e ? Object.defineProperty(e, r, {
			value: t,
			enumerable: !0,
			configurable: !0,
			writable: !0
		}) : e[r] = t, e;
	}
	// engine/src/zip.ts
	var UTF8_NAME = 2048;
	var crcTable;
	function crc32(bytes) {
		if (!crcTable) {
			crcTable = /* @__PURE__ */ new Int32Array(256);
			for (let i = 0; i < 256; i++) {
				let c = i;
				for (let k = 0; k < 8; k++) c = c & 1 ? c >>> 1 ^ 0xedb88320 : c >>> 1;
				crcTable[i] = c;
			}
		}
		const table = crcTable;
		let crc = -1;
		for (let i = 0; i < bytes.length; i++) crc = table[(crc ^ bytes[i]) & 255] ^ crc >>> 8;
		return ~crc >>> 0;
	}
	/** Now, as the ZIP format writes it (local time, to two seconds). */
	function dosTime() {
		const d = /* @__PURE__ */ new Date();
		return (d.getFullYear() - 1980 << 25 | d.getMonth() + 1 << 21 | d.getDate() << 16 | d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1) >>> 0;
	}
	/** Reads the ZIP directory, or null where the file needs the fuller reader in fflate (ZIP64, or a damaged file it can explain). */
	function readDirectory(bytes) {
		const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
		let end = bytes.length - 22;
		const earliest = Math.max(0, end - 65535);
		while (end >= earliest && view.getUint32(end, true) !== 0x6054b50) end--;
		if (end < earliest) return null;
		const count = view.getUint16(end + 10, true);
		let at = view.getUint32(end + 16, true);
		if (count === 65535 || at === 0xffffffff) return null;
		const entries = /* @__PURE__ */ new Map();
		for (let i = 0; i < count; i++) {
			if (at + 46 > end || view.getUint32(at, true) !== 33639248) return null;
			const flags = view.getUint16(at + 8, true);
			const method = view.getUint16(at + 10, true);
			const packedSize = view.getUint32(at + 20, true);
			const size = view.getUint32(at + 24, true);
			const nameLength = view.getUint16(at + 28, true);
			const local = view.getUint32(at + 42, true);
			const next = at + 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
			if (flags & 1 || method !== 0 && method !== 8 || packedSize === 0xffffffff || size === 0xffffffff || next > end) return null;
			if (local + 30 > bytes.length || view.getUint32(local, true) !== 67324752) return null;
			const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
			if (start + packedSize > bytes.length || method === 8 && size > packedSize * 1032) return null;
			const rawName = bytes.subarray(at + 46, at + 46 + nameLength);
			entries.set(strFromU8(rawName, !(flags & UTF8_NAME)), {
				rawName,
				flags: flags & UTF8_NAME,
				method,
				time: view.getUint32(at + 12, true),
				crc: view.getUint32(at + 16, true),
				size,
				packed: bytes.subarray(start, start + packedSize)
			});
			at = next;
		}
		return entries;
	}
	var Zip = class {
		/** Throws when the bytes are not a ZIP file. */
		constructor(bytes) {
			_defineProperty(this, "entries", void 0);
			_defineProperty(
				this,
				/** Parts unpacked so far, and parts added or replaced. */
				"unpacked",
				/* @__PURE__ */ new Map()
			);
			_defineProperty(this, "changed", /* @__PURE__ */ new Set());
			const entries = readDirectory(bytes);
			this.entries = entries ?? /* @__PURE__ */ new Map();
			if (!entries) for (const [name, data] of Object.entries(unzipSync(bytes))) this.set(name, data);
		}
		/** Part names, in the order of the file; added parts come last. */
		names() {
			return [.../* @__PURE__ */ new Set([...this.entries.keys(), ...this.unpacked.keys()])];
		}
		has(name) {
			return this.entries.has(name) || this.unpacked.has(name);
		}
		get(name) {
			const ready = this.unpacked.get(name);
			if (ready) return ready;
			const entry = this.entries.get(name);
			if (!entry) return void 0;
			const data = entry.method === 0 ? entry.packed : inflateSync(entry.packed, { out: new Uint8Array(entry.size) });
			this.unpacked.set(name, data);
			return data;
		}
		set(name, data) {
			this.unpacked.set(name, data);
			this.changed.add(name);
		}
		/**
		* Writes a ZIP file of the named parts (all of them if left out). Parts in
		* `replaced` take those bytes; `store` says which new bytes are written
		* without packing.
		*/
		write(store, names = this.names(), replaced) {
			const now = dosTime();
			const out = names.map((name) => {
				const data = replaced?.get(name) ?? (this.changed.has(name) ? this.unpacked.get(name) : void 0);
				if (!data) return this.entries.get(name);
				const rawName = strToU8(name);
				const stored = data.length === 0 || store(name);
				return {
					rawName,
					flags: rawName.length === name.length ? 0 : UTF8_NAME,
					method: stored ? 0 : 8,
					time: now,
					crc: crc32(data),
					size: data.length,
					packed: stored ? data : deflateSync(data, { level: 6 })
				};
			});
			const directorySize = out.reduce((n, e) => n + 46 + e.rawName.length, 0);
			const total = out.reduce((n, e) => n + 30 + e.rawName.length + e.packed.length, directorySize + 22);
			if (total >= 0xffffffff || out.length >= 65535) throw new Error("The presentation is too large.");
			const bytes = new Uint8Array(total);
			const view = new DataView(bytes.buffer);
			let at = 0;
			let directory = total - 22 - directorySize;
			const directoryStart = directory;
			const fields = (to, e) => {
				view.setUint16(to, 20, true);
				view.setUint16(to + 2, e.flags, true);
				view.setUint16(to + 4, e.method, true);
				view.setUint32(to + 6, e.time, true);
				view.setUint32(to + 10, e.crc, true);
				view.setUint32(to + 14, e.packed.length, true);
				view.setUint32(to + 18, e.size, true);
				view.setUint16(to + 22, e.rawName.length, true);
			};
			for (const e of out) {
				view.setUint32(directory, 33639248, true);
				view.setUint16(directory + 4, 20, true);
				fields(directory + 6, e);
				view.setUint32(directory + 42, at, true);
				bytes.set(e.rawName, directory + 46);
				directory += 46 + e.rawName.length;
				view.setUint32(at, 67324752, true);
				fields(at + 4, e);
				bytes.set(e.rawName, at + 30);
				bytes.set(e.packed, at + 30 + e.rawName.length);
				at += 30 + e.rawName.length + e.packed.length;
			}
			view.setUint32(directory, 0x6054b50, true);
			view.setUint16(directory + 8, out.length, true);
			view.setUint16(directory + 10, out.length, true);
			view.setUint32(directory + 12, directorySize, true);
			view.setUint32(directory + 16, directoryStart, true);
			return bytes;
		}
	};
	// engine/src/pptx.ts
	var OpenError = class extends Error {
		constructor(message, code) {
			super(message);
			_defineProperty(this, "code", void 0);
			this.code = code;
		}
	};
	var STRICT_PRESENTATION = "http://purl.oclc.org/ooxml/presentationml/main";
	var MAIN_TYPE = "application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml";
	var STORE_EXTENSIONS = /\.(png|jpe?g|gif|mp4|m4v|mov|mp3|m4a|wav|wmv|emf|wmf|tiff?|webp|svg)$/i;
	var Package = class {
		/**
		* How many times larger than PowerPoint's standard slide (7.5 inches high)
		* these slides are. Every slide is shown at the size of the screen, so 24 pt
		* on a slide twice the size looks like 12 pt. Never below 1, so small slides
		* keep the plain point sizes, and 1 for portrait pages, which are mostly printed.
		* shortcut: a landscape poster is judged as if shown on a screen, add a setting if that gets in the way.
		*/
		get scale() {
			return this.slideWidth < this.slideHeight ? 1 : Math.max(1, this.slideHeight / 6858e3);
		}
		constructor(bytes) {
			_defineProperty(this, "files", void 0);
			_defineProperty(this, "docs", /* @__PURE__ */ new Map());
			_defineProperty(this, "dirty", /* @__PURE__ */ new Set());
			_defineProperty(
				this,
				/** Relationships read so far, by the path of their own part. */
				"links",
				/* @__PURE__ */ new Map()
			);
			_defineProperty(this, "slides", []);
			_defineProperty(this, "slideWidth", void 0);
			_defineProperty(this, "slideHeight", void 0);
			if (bytes.length > 8 && bytes[0] === 208 && bytes[1] === 207 && bytes[2] === 17 && bytes[3] === 224) throw new OpenError("This file is password-protected or in the old .ppt format.", "encrypted");
			try {
				this.files = new Zip(bytes);
			} catch {
				throw new OpenError("This file is not a PowerPoint (.pptx) file.", "not-zip");
			}
			if (!this.files.has("ppt/presentation.xml")) throw new OpenError("This file is not a PowerPoint (.pptx) presentation.", "not-pptx");
			try {
				const pres = this.xml("ppt/presentation.xml");
				if (pres.documentElement?.namespaceURI === STRICT_PRESENTATION) throw new OpenError("This presentation is saved as Strict Open XML, which EverySlide cannot read. In PowerPoint, choose File > Save As and pick PowerPoint Presentation (.pptx), then choose the new file.", "not-pptx");
				const size = desc(pres, NS.p, "sldSz")[0];
				this.slideWidth = Number(size?.getAttribute("cx") ?? 12192e3);
				this.slideHeight = Number(size?.getAttribute("cy") ?? 6858e3);
				this.loadSlides(pres);
			} catch (error) {
				if (error instanceof OpenError) throw error;
				throw new OpenError(`This presentation looks damaged: ${error.message}`, "damaged");
			}
		}
		has(partPath) {
			return this.files.has(partPath);
		}
		bytes(partPath) {
			return this.files.get(partPath);
		}
		partPaths() {
			return this.files.names();
		}
		xml(partPath) {
			const cached = this.docs.get(partPath);
			if (cached) return cached;
			const raw = this.files.get(partPath);
			if (!raw) return null;
			const doc = parseXmlBytes(raw);
			this.docs.set(partPath, doc);
			return doc;
		}
		touch(partPath) {
			this.links.delete(partPath);
			this.dirty.add(partPath);
		}
		/** Adds a new XML part, or replaces one, to be written on save. */
		putXml(partPath, doc) {
			if (!this.files.has(partPath)) this.files.set(partPath, /* @__PURE__ */ new Uint8Array());
			this.docs.set(partPath, doc);
			this.touch(partPath);
		}
		/** Adds a new part that is not XML. */
		putFile(partPath, bytes, contentType) {
			this.files.set(partPath, bytes);
			this.addContentType(partPath, contentType);
		}
		/** Adds a relationship from one part to another and returns its id. */
		addRelationship(partPath, type, target) {
			const slash = partPath.lastIndexOf("/");
			const relsPath = `${partPath.slice(0, slash)}/_rels/${partPath.slice(slash + 1)}.rels`;
			let doc = this.xml(relsPath);
			if (!doc?.documentElement) {
				doc = parseXml(`<Relationships xmlns="${NS.rel}"/>`);
				this.putXml(relsPath, doc);
			}
			const root = doc.documentElement;
			const used = new Set(kids(root, NS.rel, "Relationship").map((r) => r.getAttribute("Id")));
			let n = used.size + 1;
			while (used.has(`rId${n}`)) n++;
			const rel = doc.createElementNS(NS.rel, "Relationship");
			rel.setAttribute("Id", `rId${n}`);
			rel.setAttribute("Type", type);
			rel.setAttribute("Target", target);
			root.appendChild(rel);
			this.touch(relsPath);
			return `rId${n}`;
		}
		/** Registers the content type of a new part. */
		addContentType(partPath, contentType) {
			const doc = this.xml("[Content_Types].xml");
			const root = doc?.documentElement;
			if (!doc || !root) return;
			const ns = root.namespaceURI ?? "http://schemas.openxmlformats.org/package/2006/content-types";
			const el = doc.createElementNS(ns, "Override");
			el.setAttribute("PartName", `/${partPath}`);
			el.setAttribute("ContentType", contentType);
			root.appendChild(el);
			this.touch("[Content_Types].xml");
		}
		rels(partPath) {
			const slash = partPath.lastIndexOf("/");
			const dir = partPath.slice(0, slash);
			const relsPath = `${dir}/_rels/${partPath.slice(slash + 1)}.rels`;
			const known = this.links.get(relsPath);
			if (known) return known;
			const doc = this.xml(relsPath);
			if (!doc?.documentElement) return [];
			const links = kids(doc.documentElement, NS.rel, "Relationship").map((rel) => {
				const external = rel.getAttribute("TargetMode") === "External";
				const target = rel.getAttribute("Target") ?? "";
				return {
					id: rel.getAttribute("Id") ?? "",
					type: rel.getAttribute("Type") ?? "",
					target: external ? target : resolvePath(dir, target),
					external
				};
			});
			this.links.set(relsPath, links);
			return links;
		}
		loadSlides(pres) {
			const presRels = this.rels("ppt/presentation.xml");
			const stylesPath = presRels.find((r) => r.type.endsWith("/tableStyles"))?.target;
			const tableStyles = stylesPath ? this.xml(stylesPath) : null;
			const list = path(pres.documentElement, NS.p, "sldIdLst");
			(list ? kids(list, NS.p, "sldId") : []).forEach((sldId) => {
				const rid = sldId.getAttributeNS(NS.r, "id");
				const rel = presRels.find((r) => r.id === rid);
				if (!rel || !this.files.has(rel.target)) return;
				const rels = this.rels(rel.target);
				const layoutPath = rels.find((r) => r.type.endsWith("/slideLayout"))?.target ?? null;
				const masterPath = layoutPath ? this.rels(layoutPath).find((r) => r.type.endsWith("/slideMaster"))?.target ?? null : null;
				const themePath = masterPath ? this.rels(masterPath).find((r) => r.type.endsWith("/theme"))?.target ?? null : null;
				this.slides.push({
					number: this.slides.length + 1,
					path: rel.target,
					doc: this.xml(rel.target),
					rels,
					layout: layoutPath ? this.xml(layoutPath) : null,
					layoutPath,
					master: masterPath ? this.xml(masterPath) : null,
					masterPath,
					theme: themePath ? this.xml(themePath) : null,
					tableStyles
				});
			});
		}
		/** Every distinct layout, master and theme used by the deck. */
		templateParts() {
			const seen = /* @__PURE__ */ new Map();
			for (const slide of this.slides) {
				if (slide.layoutPath && slide.layout) seen.set(slide.layoutPath, {
					path: slide.layoutPath,
					doc: slide.layout,
					kind: "layout"
				});
				if (slide.masterPath && slide.master) seen.set(slide.masterPath, {
					path: slide.masterPath,
					doc: slide.master,
					kind: "master"
				});
			}
			for (const part of [...seen.values()]) {
				if (part.kind !== "master") continue;
				const theme = this.rels(part.path).find((r) => r.type.endsWith("/theme"));
				const doc = theme ? this.xml(theme.target) : null;
				if (theme && doc) seen.set(theme.target, {
					path: theme.target,
					doc,
					kind: "theme"
				});
			}
			return [...seen.values()];
		}
		/**
		* A PowerPoint show (.ppsx) or template (.potx) is the same package as a
		* presentation, apart from the content type of its main part. The copy is
		* saved as an ordinary presentation (.pptx), so that type is changed to
		* match; otherwise PowerPoint refuses to open the .pptx.
		*/
		saveAsPresentation() {
			const root = this.xml("[Content_Types].xml")?.documentElement;
			if (!root) return;
			for (const el of kids(root)) {
				if (el.localName !== "Override" || el.getAttribute("PartName") !== "/ppt/presentation.xml") continue;
				const type = el.getAttribute("ContentType") ?? "";
				if (/presentationml\.(slideshow|template)\.main\+xml$/.test(type)) {
					el.setAttribute("ContentType", MAIN_TYPE);
					this.touch("[Content_Types].xml");
				}
			}
		}
		save() {
			for (const name of this.dirty) {
				const doc = this.docs.get(name);
				if (doc) this.files.set(name, xmlBytes(doc));
			}
			return this.files.write((name) => STORE_EXTENSIONS.test(name));
		}
	};
	/** Relationship targets are URIs: a space in a file name is written %20. */
	function decodeTarget(target) {
		try {
			return decodeURIComponent(target);
		} catch {
			return target;
		}
	}
	function resolvePath(baseDir, rawTarget) {
		const target = decodeTarget(rawTarget);
		if (target.startsWith("/")) return target.slice(1);
		const parts = baseDir ? baseDir.split("/") : [];
		for (const piece of target.split("/")) if (piece === "..") parts.pop();
		else if (piece !== "." && piece !== "") parts.push(piece);
		return parts.join("/");
	}
	var ADDED_SLIDE_NUMBER = "Slide number (EverySlide)";
	/** Name the app used before it was called EverySlide; still recognised so decks made then are not numbered twice. */
	var OLD_SLIDE_NUMBER = "Slide number (Accessible Slides)";
	/** True for a slide number this app added, under its current or old name. */
	var isAddedSlideNumber = (name) => name === "Slide number (EverySlide)" || name === OLD_SLIDE_NUMBER;
	/** What is added to the title of a slide that carries on from the one before. */
	var continuedLabel = (page, total) => total > 2 ? ` (continued, ${page} of ${total})` : " (continued)";
	/** True for a run holding only that label, which is English whatever the deck. */
	var isContinuedLabel = (run) => /^ \(continued(, \d+ of \d+)?\)$/.test(kid(run, NS.a, "t")?.textContent ?? "");
	var SHAPE_KINDS = [
		"sp",
		"pic",
		"graphicFrame",
		"cxnSp",
		"grpSp"
	];
	function spTree(doc) {
		return path(doc.documentElement, NS.p, "cSld", "spTree");
	}
	function nvProps(el) {
		return kids(el).find((k) => k.localName?.startsWith("nv") && k.localName.endsWith("Pr")) ?? null;
	}
	function shapeInfo(el) {
		const kind = el.localName;
		const nv = nvProps(el);
		const cNvPr = nv ? kid(nv, NS.p, "cNvPr") : null;
		const ph = nv ? path(nv, NS.p, "nvPr", "ph") : null;
		const placeholder = ph ? {
			type: ph.getAttribute("type") || "obj",
			idx: ph.getAttribute("idx") || "0"
		} : null;
		let role = "other";
		if (placeholder) {
			if (placeholder.type === "title" || placeholder.type === "ctrTitle") role = "title";
			else if (placeholder.type === "subTitle") role = "subtitle";
			else if ([
				"ftr",
				"sldNum",
				"dt",
				"hdr"
			].includes(placeholder.type)) role = "footer";
			else role = "body";
		} else if (kind === "sp" && kid(el, NS.p, "txBody")) role = isAddedSlideNumber(cNvPr?.getAttribute("name")) ? "footer" : "body";
		return {
			el,
			kind,
			id: Number(cNvPr?.getAttribute("id") ?? 0),
			name: cNvPr?.getAttribute("name") ?? "",
			cNvPr,
			placeholder,
			role
		};
	}
	/** Shapes in reading order (document order), descending into groups. */
	function shapes(doc, options = {}) {
		const tree = spTree(doc);
		if (!tree) return [];
		const out = [];
		const walk = (parent) => {
			for (const child of kids(parent, NS.p)) {
				if (!SHAPE_KINDS.includes(child.localName)) continue;
				out.push(shapeInfo(child));
				if (child.localName === "grpSp" && options.intoGroups !== false) walk(child);
			}
			for (const alt of kids(parent, NS.mc, "AlternateContent")) {
				const choice = kid(alt, NS.mc, "Choice") ?? kid(alt, NS.mc, "Fallback");
				if (choice) walk(choice);
			}
		};
		walk(tree);
		return out;
	}
	/**
	* The placeholders of a layout or master, kept once read: every run of text
	* asks for them, and no check adds, removes or renames one on a template.
	*/
	var templatePlaceholders = /* @__PURE__ */ new WeakMap();
	function placeholdersOf(template) {
		let all = templatePlaceholders.get(template);
		if (!all) templatePlaceholders.set(template, all = shapes(template).filter((s) => s.placeholder));
		return all;
	}
	/** The layout's or master's own version of a slide's placeholder. */
	function findPlaceholder(doc, ph) {
		if (!doc) return null;
		const all = placeholdersOf(doc);
		return all.find((s) => s.placeholder.idx === ph.idx && ph.idx !== "0") ?? all.find((s) => s.placeholder.type === ph.type) ?? (ph.type === "ctrTitle" ? all.find((s) => s.placeholder.type === "title") : void 0) ?? (ph.type === "title" ? all.find((s) => s.placeholder.type === "ctrTitle") : void 0) ?? null;
	}
	/**
	* The master placeholder that a slide or layout placeholder takes its look
	* from. A master has one of each kind (title, body, date, footer, number) and
	* its idx values mean nothing outside it: idx 2 is its date, but the second
	* column on a Two Content slide. So the kind decides, never the idx.
	*/
	function findMasterPlaceholder(master, ph) {
		if (!master) return null;
		const type = ph.type === "ctrTitle" ? "title" : [
			"title",
			"dt",
			"ftr",
			"sldNum",
			"hdr"
		].includes(ph.type) ? ph.type : "body";
		return placeholdersOf(master).find((s) => s.placeholder.type === type) ?? null;
	}
	function paragraphs(txBody) {
		return kids(txBody, NS.a, "p");
	}
	function paragraphText(p) {
		let text = "";
		for (const child of kids(p, NS.a)) if (child.localName === "r" || child.localName === "fld") text += textOf(kid(child, NS.a, "t"));
		else if (child.localName === "br") text += "\n";
		return text;
	}
	function shapeText(el) {
		const body = kid(el, NS.p, "txBody");
		if (!body) return "";
		return paragraphs(body).map(paragraphText).filter((t) => t.trim()).join("\n");
	}
	function wordCount(text) {
		return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
	}
	/** Every text body on a slide, including table cells, with the owning shape. */
	function textBodies(doc) {
		const out = [];
		for (const shape of shapes(doc)) if (shape.kind === "sp") {
			const body = kid(shape.el, NS.p, "txBody");
			if (body) out.push({
				body,
				shape
			});
		} else if (shape.kind === "graphicFrame") for (const cell of desc(shape.el, NS.a, "tc")) {
			const body = kid(cell, NS.a, "txBody");
			if (body) out.push({
				body,
				shape: {
					...shape,
					role: "body"
				}
			});
		}
		return out;
	}
	function runs(p) {
		return kids(p, NS.a).filter((k) => k.localName === "r" || k.localName === "fld");
	}
	function maxShapeId(doc) {
		let max = 0;
		for (const el of desc(doc, NS.p, "cNvPr")) max = Math.max(max, Number(el.getAttribute("id") ?? 0));
		return max;
	}
	/** An id for a new slide: one more than the highest in the deck's slide list, or the lowest free one when that would pass PowerPoint's limit. */
	function nextSlideId(list) {
		const used = new Set(kids(list, NS.p, "sldId").map((el) => Number(el.getAttribute("id") ?? 0)));
		let id = Math.max(255, ...used) + 1;
		if (id >= 0x80000000) for (id = 256; used.has(id);) id++;
		return id;
	}
	// engine/src/geometry.ts
	var EMU_PER_POINT$1 = 12700;
	function xfrmOf(el) {
		if (!el) return null;
		const spPr = kid(el, NS.p, "spPr") ?? kid(el, NS.p, "grpSpPr");
		return (spPr ? kid(spPr, NS.a, "xfrm") : kid(el, NS.p, "xfrm")) ?? null;
	}
	function boxOf(xfrm) {
		const off = xfrm ? kid(xfrm, NS.a, "off") : null;
		const ext = xfrm ? kid(xfrm, NS.a, "ext") : null;
		if (!off || !ext) return null;
		const box = {
			x: Number(off.getAttribute("x") ?? 0),
			y: Number(off.getAttribute("y") ?? 0),
			cx: Number(ext.getAttribute("cx") ?? 0),
			cy: Number(ext.getAttribute("cy") ?? 0)
		};
		return [
			box.x,
			box.y,
			box.cx,
			box.cy
		].every(Number.isFinite) ? box : null;
	}
	/**
	* True when the shape sits inside a group, whose coordinates are scaled,
	* including inside a group's mc:AlternateContent.
	*/
	function inGroup(el) {
		for (let node = el.parentNode; node; node = node.parentNode) {
			if (node.localName === "grpSp") return true;
			if (node.localName === "spTree") return false;
		}
		return false;
	}
	/**
	* True when the shape's text runs across the slide the ordinary way: the box
	* is not rotated (rot) and the text is not vertical or turned (bodyPr vert or
	* rot). Room for text is only measured for upright text.
	*/
	function isUpright(shape) {
		if (Number(xfrmOf(shape.el)?.getAttribute("rot") ?? 0) % 216e5 !== 0) return false;
		const bodyPr = kid(kid(shape.el, NS.p, "txBody"), NS.a, "bodyPr");
		const vert = bodyPr?.getAttribute("vert");
		if (vert && vert !== "horz") return false;
		return Number(bodyPr?.getAttribute("rot") ?? 0) % 216e5 === 0;
	}
	/** The a:xfrm that places the shape: its own, or that of its layout or master placeholder. */
	function placedBy(shape, slide) {
		const own = xfrmOf(shape.el);
		if (boxOf(own) || !shape.placeholder) return own;
		const fromLayout = xfrmOf(findPlaceholder(slide.layout, shape.placeholder)?.el);
		if (boxOf(fromLayout)) return fromLayout;
		return xfrmOf(findMasterPlaceholder(slide.master, shape.placeholder)?.el);
	}
	/** The shape's position on the slide, inherited from its placeholder if needed. Null if unknown. */
	function shapeBox(shape, slide) {
		return inGroup(shape.el) ? null : boxOf(placedBy(shape, slide));
	}
	/** The box a turned shape takes up. Its position and size are stored as they were before turning. */
	function turned(box, rot) {
		const angle = rot / 6e4 % 180 * (Math.PI / 180);
		if (!angle) return {
			...box,
			exact: true
		};
		const cos = Math.abs(Math.cos(angle));
		const sin = Math.abs(Math.sin(angle));
		const cx = box.cx * cos + box.cy * sin;
		const cy = box.cx * sin + box.cy * cos;
		return {
			x: box.x + (box.cx - cx) / 2,
			y: box.y + (box.cy - cy) / 2,
			cx,
			cy,
			exact: rot % 54e5 === 0
		};
	}
	/**
	* Where the shape is drawn on the slide, with its rotation and the scaling of
	* any groups it is in worked out. Null if unknown, including inside a group
	* that is itself turned. For seeing what lies behind what; text is only ever
	* resized using shapeBox().
	*/
	function drawnBox(shape, slide) {
		const xfrm = placedBy(shape, slide);
		const box = boxOf(xfrm);
		if (!box) return null;
		let out = turned(box, Number(xfrm?.getAttribute("rot") ?? 0));
		for (let node = shape.el.parentNode; node && node.localName !== "spTree"; node = node.parentNode) {
			if (node.localName !== "grpSp") continue;
			const group = xfrmOf(node);
			if (!group) continue;
			const at = boxOf(group);
			const chOff = kid(group, NS.a, "chOff");
			const chExt = kid(group, NS.a, "chExt");
			if (!at || !chOff || !chExt || Number(group.getAttribute("rot") ?? 0) || ["1", "true"].includes(group.getAttribute("flipH") ?? "") || ["1", "true"].includes(group.getAttribute("flipV") ?? "")) return null;
			const scale = (size, inside) => inside > 0 ? size / inside : 1;
			const sx = scale(at.cx, Number(chExt.getAttribute("cx")));
			const sy = scale(at.cy, Number(chExt.getAttribute("cy")));
			out = {
				x: at.x + (out.x - Number(chOff.getAttribute("x"))) * sx,
				y: at.y + (out.y - Number(chOff.getAttribute("y"))) * sy,
				cx: out.cx * sx,
				cy: out.cy * sy,
				exact: out.exact
			};
		}
		return out;
	}
	function placeOf(shape, slide) {
		const xfrm = placedBy(shape, slide);
		const grouped = inGroup(shape.el);
		const box = grouped ? drawnBox(shape, slide) : boxOf(xfrm);
		if (!box || box.cx <= 0 || box.cy <= 0) return null;
		const rot = Number(xfrm?.getAttribute("rot") ?? 0);
		const flipped = (name) => ["1", "true"].includes(xfrm?.getAttribute(name) ?? "");
		return {
			box,
			rot: grouped ? 0 : rot,
			flipH: flipped("flipH"),
			flipV: flipped("flipV"),
			sure: !grouped || rot % 216e5 === 0
		};
	}
	var overlaps = (a, b) => a.x < b.x + b.cx && b.x < a.x + a.cx && a.y < b.y + b.cy && b.y < a.y + a.cy;
	function overlapShare(inner, outer) {
		const w = Math.min(inner.x + inner.cx, outer.x + outer.cx) - Math.max(inner.x, outer.x);
		const h = Math.min(inner.y + inner.cy, outer.y + outer.cy) - Math.max(inner.y, outer.y);
		if (w <= 0 || h <= 0 || inner.cx <= 0 || inner.cy <= 0) return 0;
		return w * h / (inner.cx * inner.cy);
	}
	var DRAWN = [
		"sp",
		"pic",
		"graphicFrame",
		"cxnSp"
	];
	/**
	* Every shape in the order it is drawn, with the shapes in groups and in
	* mc:AlternateContent (whose first choice PowerPoint draws) in their place.
	*/
	function drawingOrder(parent, out = []) {
		for (const el of kids(parent)) if (el.namespaceURI === NS.mc && el.localName === "AlternateContent") {
			const choice = kid(el, NS.mc, "Choice") ?? kid(el, NS.mc, "Fallback");
			if (choice) drawingOrder(choice, out);
		} else if (el.localName === "grpSp") drawingOrder(el, out);
		else if (DRAWN.includes(el.localName ?? "")) out.push(el);
		return out;
	}
	function drawingOf(slide) {
		const drawn = (doc) => {
			const tree = doc ? spTree(doc) : null;
			return tree ? drawingOrder(tree).map(shapeInfo) : [];
		};
		const showMaster = (doc) => doc?.documentElement?.getAttribute("showMasterSp") !== "0";
		const artwork = (doc) => drawn(doc).filter((info) => !info.placeholder);
		const layout = showMaster(slide.doc) ? artwork(slide.layout) : [];
		const master = showMaster(slide.doc) && showMaster(slide.layout) ? artwork(slide.master) : [];
		const shapes = [
			...master,
			...layout,
			...drawn(slide.doc)
		].map((info) => ({
			info,
			box: drawnBox(info, slide)
		}));
		return {
			shapes,
			place: new Map(shapes.map(({ info }, i) => [info.el, i])),
			own: master.length + layout.length
		};
	}
	var kept = null;
	/**
	* Runs `read` with the slide's drawing worked out once, not again for each
	* text box. `read` must not change the slide.
	*/
	function withDrawing(slide, read) {
		kept = {
			slide,
			drawing: drawingOf(slide)
		};
		try {
			return read();
		} finally {
			kept = null;
		}
	}
	/**
	* What is drawn directly behind the text box: a solid shape colour, 'complex'
	* for a photo, chart, gradient or anything that cannot be measured, or null
	* when nothing covers it (so the slide background shows).
	*/
	/** Share of a text box a shape must cover to count as the whole background. */
	var FULLY_BEHIND = .9;
	function whatIsBehind(shape, slide, fillKind) {
		const drawn = drawnBox(shape, slide);
		if (!drawn) return { kind: "complex" };
		const box = {
			...drawn,
			cx: Math.max(1, drawn.cx),
			cy: Math.max(1, drawn.cy)
		};
		const { shapes, place, own } = kept?.slide === slide ? kept.drawing : drawingOf(slide);
		for (let i = (place.get(shape.el) ?? own) - 1; i >= 0; i--) {
			const { info, box: other } = shapes[i];
			if (!other) {
				if (info.kind === "cxnSp") continue;
				if (info.kind === "pic" || info.kind === "graphicFrame") return { kind: "complex" };
				if (fillKind(info.el) === "none") continue;
				return { kind: "complex" };
			}
			const share = overlapShare(box, other);
			if (share < .25) continue;
			if (info.kind === "pic" || info.kind === "graphicFrame") return { kind: "complex" };
			if (info.kind === "cxnSp") continue;
			const kind = fillKind(info.el);
			if (kind === "none") continue;
			if (kind === "complex") return { kind: "complex" };
			if (share < FULLY_BEHIND || !other.exact) return { kind: "complex" };
			return {
				kind: "solid",
				el: info.el
			};
		}
		return null;
	}
	/** Everything drawn under a shape that touches it, the furthest back first, and whether it lies under all of it. */
	function shapesUnder(shape, slide) {
		const box = drawnBox(shape, slide);
		const { shapes, place, own } = kept?.slide === slide ? kept.drawing : drawingOf(slide);
		return shapes.slice(0, place.get(shape.el) ?? own).flatMap(({ info, box: other }) => {
			const share = box && other ? overlapShare(box, other) : 1;
			return share > 0 ? [{
				info,
				fully: !!other?.exact && share >= FULLY_BEHIND
			}] : [];
		});
	}
	/** Shapes that overlap this one, nearest first, and how much of it each covers. One with no known place may cover it all. */
	function overlapping(shape, slide) {
		const box = drawnBox(shape, slide);
		const { shapes, place } = kept?.slide === slide ? kept.drawing : drawingOf(slide);
		const at = place.get(shape.el);
		if (!box || at === void 0) return {
			behind: [],
			inFront: []
		};
		const overlap = ({ info, box: other }) => ({
			info,
			share: other ? overlapShare(box, other) : 1,
			exact: !!other?.exact
		});
		const covers = (list) => list.map(overlap).filter((o) => o.share > 0);
		return {
			behind: covers(shapes.slice(0, at)).reverse(),
			inFront: covers(shapes.slice(at + 1))
		};
	}
	/**
	* Average advance width of English text, in em, measured from the font files
	* (or from a metric-compatible font with the same widths). Used so a change
	* of font (Calibri to Atkinson Hyperlegible Next is about 8% wider) counts
	* when deciding whether text still fits. Fonts not listed use 0.6 em, which
	* is wider than any listed font but OpenDyslexic, so unknown fonts are
	* measured cautiously.
	*/
	var AVERAGE_WIDTH = {
		"atkinson hyperlegible next": .441,
		"atkinson hyperlegible": .441,
		calibri: .408,
		"calibri light": .408,
		arial: .443,
		helvetica: .443,
		"helvetica neue": .443,
		"times new roman": .406,
		verdana: .506,
		"open sans": .465,
		lexend: .486,
		lato: .44,
		"comic neue": .429,
		opendyslexic: .776
	};
	/** True when the font's width has been measured, so an estimate can rely on it. */
	var isMeasuredFont = (font) => !!font && font.trim().toLowerCase() in AVERAGE_WIDTH;
	/** The width used for unlisted fonts when a low estimate is the cautious one: that of the narrowest listed font. */
	var NARROWEST_WIDTH = Math.min(...Object.values(AVERAGE_WIDTH));
	/** Average glyph width in em for a font name (theme font names resolved first). */
	function averageGlyphWidth(font, unlisted = .6) {
		return font && AVERAGE_WIDTH[font.trim().toLowerCase()] || unlisted;
	}
	/**
	* Height of a line of single-spaced text, in em, read from the font files
	* (or from a metric-compatible font). Fonts not listed use 1.2 em.
	*/
	var LINE_HEIGHT = {
		"atkinson hyperlegible next": 1.3,
		"atkinson hyperlegible": 1.24,
		calibri: 1.22,
		arial: 1.15,
		"times new roman": 1.15,
		verdana: 1.16,
		"open sans": 1.36,
		lexend: 1.25,
		"comic neue": 1.15,
		opendyslexic: 1.82
	};
	/** Height of a single-spaced line in em for a font name (theme font names resolved first). */
	function lineHeight(font) {
		return font && LINE_HEIGHT[font.trim().toLowerCase()] || 1.2;
	}
	/**
	* The line spacing to aim for, in percent, for text with this line height.
	* 1.5 lines of a font with the usual 1.2 em is 1.8 em. OpenDyslexic has that
	* at single spacing, and at 1.5 its lines would be 2.7 em apart.
	*/
	var wantedSpacing = (lineEm) => lineEm >= 1.8 ? 100 : 150;
	/** Chinese, Japanese and Korean characters and punctuation, which are one em wide in every font. */
	var FULL_WIDTH = /[\u1100-\u115F\u2E80-\u303E\u3041-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFF60\uFFE0-\uFFE6\u{20000}-\u{3FFFD}]/u;
	/**
	* An estimate of the height the text needs. Each run's characters are given
	* the average width of its font (bold 6% wider) with a 5% margin for
	* caution, and lines break between words, as PowerPoint does, so a long word
	* that does not fit on a line starts the next one. Lines are 1.2 em, or the
	* height `lineOf` gives, times the line spacing. Paragraph indents and the space before and after
	* paragraphs are counted when `roomOf` is given.
	*/
	function estimateText(txBody, width, sizeOf, spacingOf, glyphOf = () => .6, roomOf = () => ({
		indent: 0,
		before: 0,
		after: 0
	}), lineOf = () => 1.2) {
		const bodyPr = kid(txBody, NS.a, "bodyPr");
		const wrap = bodyPr?.getAttribute("wrap") !== "none";
		const lIns = Number(bodyPr?.getAttribute("lIns") ?? 91440);
		const rIns = Number(bodyPr?.getAttribute("rIns") ?? 91440);
		let height = Number(bodyPr?.getAttribute("tIns") ?? 45720) + Number(bodyPr?.getAttribute("bIns") ?? 45720);
		let widest = 0;
		const widths = /* @__PURE__ */ new Map();
		paragraphs(txBody).forEach((paragraph, index) => {
			const room = roomOf(paragraph, index);
			const usable = Math.max(1, width - lIns - rIns - room.indent);
			const sizes = kids(paragraph, NS.a).filter((k) => k.localName === "r" || k.localName === "fld").map((r) => sizeOf(r, paragraph));
			const size = sizes.length ? Math.max(...sizes) : sizeOf(kid(paragraph, NS.a, "endParaRPr") ?? paragraph, paragraph);
			const stretches = [{
				words: [0],
				spaces: [0]
			}];
			let i = 0;
			for (const child of kids(paragraph, NS.a)) if (child.localName === "br") stretches.push({
				words: [0],
				spaces: [0]
			});
			else if (child.localName === "r" || child.localName === "fld") {
				const t = textOf(kid(child, NS.a, "t"));
				const rPr = kid(child, NS.a, "rPr");
				const bold = rPr?.getAttribute("b") === "1" || rPr?.getAttribute("b") === "true";
				const em = sizes[i] * EMU_PER_POINT$1;
				const glyph = glyphOf(child, paragraph) * (bold ? 1.06 : 1) * 1.05 * em;
				const stretch = stretches[stretches.length - 1];
				for (const ch of t) if (ch === " " || ch === "	") {
					stretch.spaces[stretch.spaces.length - 1] += glyph;
					if (stretch.words[stretch.words.length - 1] > 0) {
						stretch.words.push(0);
						stretch.spaces.push(0);
					}
				} else stretch.words[stretch.words.length - 1] += FULL_WIDTH.test(ch) ? em : glyph;
				i++;
			}
			let lines = 0;
			for (const { words, spaces } of stretches) {
				const unwrapped = words.reduce((a, b) => a + b, 0) + spaces.reduce((a, b) => a + b, 0) + lIns + rIns + room.indent;
				widest = Math.max(widest, unwrapped);
				widths.set(paragraph, Math.max(widths.get(paragraph) ?? 0, unwrapped));
				if (!wrap) {
					lines += 1;
					continue;
				}
				let count = 1;
				let line = 0;
				words.forEach((word, n) => {
					if (line > 0 && line + word > usable) {
						count++;
						line = 0;
					}
					if (word > usable) {
						count += Math.ceil(word / usable) - 1;
						line = word % usable;
					} else line += word;
					line += spaces[n];
				});
				lines += count;
			}
			height += room.before + lines * size * lineOf(paragraph) * spacingOf(paragraph) * EMU_PER_POINT$1 + room.after;
		});
		return {
			height,
			widest,
			widths
		};
	}
	/** Gives the shape its own position (copied from its placeholder if inherited) and sets its height. */
	function setShapeBox(shape, box) {
		const spPr = kid(shape.el, NS.p, "spPr");
		if (!spPr) return;
		let xfrm = kid(spPr, NS.a, "xfrm");
		if (!xfrm) {
			xfrm = make(spPr.ownerDocument, NS.a, "a:xfrm");
			insertOrdered(spPr, xfrm, SPPR_ORDER);
		}
		let off = kid(xfrm, NS.a, "off");
		let ext = kid(xfrm, NS.a, "ext");
		if (!off) {
			off = make(xfrm.ownerDocument, NS.a, "a:off");
			xfrm.insertBefore(off, xfrm.firstChild);
		}
		if (!ext) {
			ext = make(xfrm.ownerDocument, NS.a, "a:ext");
			xfrm.appendChild(ext);
		}
		off.setAttribute("x", String(Math.round(box.x)));
		off.setAttribute("y", String(Math.round(box.y)));
		ext.setAttribute("cx", String(Math.round(box.cx)));
		ext.setAttribute("cy", String(Math.round(box.cy)));
	}
	// engine/src/edit.ts
	/** a:rPr must be the first child of a:r, a:fld and a:br. */
	function ensureRunProps(run) {
		const existing = kid(run, NS.a, "rPr");
		if (existing) return existing;
		const rPr = make(run.ownerDocument, NS.a, "a:rPr");
		run.insertBefore(rPr, run.firstChild);
		return rPr;
	}
	/** a:pPr must be the first child of a:p. */
	function ensureParagraphProps(p) {
		const existing = kid(p, NS.a, "pPr");
		if (existing) return existing;
		const pPr = make(p.ownerDocument, NS.a, "a:pPr");
		p.insertBefore(pPr, p.firstChild);
		return pPr;
	}
	function solidFill(doc, rgb) {
		const fill = make(doc, NS.a, "a:solidFill");
		fill.appendChild(make(doc, NS.a, "a:srgbClr", { val: rgbToHex(rgb) }));
		return fill;
	}
	/** Replaces whatever fill an a:rPr, p:spPr or a:ln has with a solid colour. */
	function setFill(parent, rgb, order) {
		for (const child of kids(parent, NS.a)) if (FILL.includes(child.localName ?? "")) remove(child);
		insertOrdered(parent, solidFill(parent.ownerDocument, rgb), order);
	}
	var LINK_COLOUR_URI = "{A12FA001-AC4F-418D-AE19-62706E023703}";
	/**
	* True when a link is drawn in its text's own colour. PowerPoint draws links
	* in the theme's link colour, whatever colour the text has, unless the link
	* has this setting (PowerPoint 2019 and later).
	*/
	function linkUsesTextColour(link) {
		return kids(kid(link, NS.a, "extLst") ?? link, NS.a, "ext").some((ext) => kids(ext, NS.ahyp, "hlinkClr").some((c) => c.getAttribute("val") === "tx"));
	}
	function useTextColour(link) {
		if (linkUsesTextColour(link)) return;
		const doc = link.ownerDocument;
		let extLst = kid(link, NS.a, "extLst");
		if (!extLst) {
			extLst = make(doc, NS.a, "a:extLst");
			link.appendChild(extLst);
		}
		for (const old of kids(extLst, NS.a, "ext")) if (old.getAttribute("uri") === LINK_COLOUR_URI) remove(old);
		const ext = make(doc, NS.a, "a:ext", { uri: LINK_COLOUR_URI });
		ext.appendChild(make(doc, NS.ahyp, "ahyp:hlinkClr", { val: "tx" }));
		extLst.appendChild(ext);
	}
	function setRunColour(run, rgb) {
		const rPr = ensureRunProps(run);
		setFill(rPr, rgb, RPR_ORDER);
		const link = kid(rPr, NS.a, "hlinkClick");
		if (link) useTextColour(link);
	}
	function setLatinFont(rPr, typeface) {
		const latin = kid(rPr, NS.a, "latin") ?? insertOrdered(rPr, make(rPr.ownerDocument, NS.a, "a:latin"), RPR_ORDER);
		latin.setAttribute("typeface", typeface);
		latin.removeAttribute("panose");
		latin.removeAttribute("pitchFamily");
		latin.removeAttribute("charset");
	}
	function setLineSpacing(pPr, percent) {
		const old = kid(pPr, NS.a, "lnSpc");
		if (old) remove(old);
		const doc = pPr.ownerDocument;
		const lnSpc = make(doc, NS.a, "a:lnSpc");
		lnSpc.appendChild(make(doc, NS.a, "a:spcPct", { val: String(percent * 1e3) }));
		insertOrdered(pPr, lnSpc, PPR_ORDER);
	}
	/** Hanging indent of a first-level bullet, as PowerPoint sets it (0.375 inch). */
	var BULLET_INDENT = 342900;
	/**
	* Gives a paragraph a real bullet of its own, in place of any other bullet
	* settings (a second choice of either kind would make the file invalid).
	* Turning bullets off in PowerPoint leaves an indent of 0, which would draw
	* the bullet against the first letter, so an indent with no room is replaced.
	*/
	function setBullet(pPr, number) {
		const doc = pPr.ownerDocument;
		for (const old of kids(pPr, NS.a)) if ([
			"buNone",
			"buAutoNum",
			"buChar",
			"buBlip",
			"buFontTx"
		].includes(old.localName ?? "")) remove(old);
		const margin = Number(pPr.getAttribute("marL") ?? 0);
		const left = margin > 0 ? margin : BULLET_INDENT;
		if (left !== margin) pPr.setAttribute("marL", String(left));
		if (!(Number(pPr.getAttribute("indent") ?? 0) < 0)) pPr.setAttribute("indent", String(-Math.min(left, BULLET_INDENT)));
		if (number) {
			insertOrdered(pPr, make(doc, NS.a, "a:buAutoNum", number), PPR_ORDER);
			return;
		}
		if (!kid(pPr, NS.a, "buFont")) insertOrdered(pPr, make(doc, NS.a, "a:buFont", { typeface: "Arial" }), PPR_ORDER);
		insertOrdered(pPr, make(doc, NS.a, "a:buChar", { char: "•" }), PPR_ORDER);
	}
	/** Replaces the slide, layout or master background with a solid colour. */
	function setBackground(doc, rgb) {
		const cSld = kid(doc.documentElement, NS.p, "cSld");
		if (!cSld) return;
		const old = kid(cSld, NS.p, "bg");
		if (old) remove(old);
		const bg = make(doc, NS.p, "p:bg");
		const bgPr = make(doc, NS.p, "p:bgPr");
		bgPr.appendChild(solidFill(doc, rgb));
		bgPr.appendChild(make(doc, NS.a, "a:effectLst"));
		bg.appendChild(bgPr);
		cSld.insertBefore(bg, cSld.firstChild);
	}
	var DECORATIVE_URI = "{C183D7F6-B498-43B3-948B-1728B52AA6E4}";
	function isDecorative(cNvPr) {
		const extLst = kid(cNvPr, NS.a, "extLst");
		if (!extLst) return false;
		return kids(extLst, NS.a, "ext").some((ext) => {
			if (ext.getAttribute("uri") !== DECORATIVE_URI) return false;
			return kids(ext).find((k) => k.localName === "decorative")?.getAttribute("val") === "1";
		});
	}
	/** Marks an image as decorative the way PowerPoint 365 does. */
	function setDecorative(cNvPr, decorative) {
		const doc = cNvPr.ownerDocument;
		let extLst = kid(cNvPr, NS.a, "extLst");
		const existing = extLst ? kids(extLst, NS.a, "ext").find((e) => e.getAttribute("uri") === DECORATIVE_URI) : void 0;
		if (existing) remove(existing);
		if (!decorative) {
			if (extLst && kids(extLst).length === 0) remove(extLst);
			return;
		}
		if (!extLst) {
			extLst = make(doc, NS.a, "a:extLst");
			cNvPr.appendChild(extLst);
		}
		const ext = make(doc, NS.a, "a:ext", { uri: DECORATIVE_URI });
		const flag = make(doc, NS.adec, "adec:decorative", { val: "1" });
		ext.appendChild(flag);
		extLst.appendChild(ext);
	}
	/** Replaces the text of a text body with one paragraph. */
	function setBodyText(txBody, text, lang) {
		const doc = txBody.ownerDocument;
		const existing = kids(txBody, NS.a, "p");
		const keepPPr = existing[0] ? kid(existing[0], NS.a, "pPr") : null;
		for (const p of existing) remove(p);
		const p = make(doc, NS.a, "a:p");
		if (keepPPr) p.appendChild(keepPPr);
		const r = make(doc, NS.a, "a:r");
		r.appendChild(make(doc, NS.a, "a:rPr", lang ? {
			lang,
			dirty: "0"
		} : { dirty: "0" }));
		const t = make(doc, NS.a, "a:t");
		t.appendChild(doc.createTextNode(text));
		r.appendChild(t);
		p.appendChild(r);
		txBody.appendChild(p);
	}
	// engine/src/table-style.ts
	/** PowerPoint's "No Style, No Grid" table style: a table with this style colours no cells. */
	var NO_TABLE_STYLE = "{2D5ABB26-0587-4C30-8999-92F81FD0307C}";
	/** "Medium Style 2 – Accent 1", which PowerPoint gives every new table, as PowerPoint writes it. */
	var DEFAULT_STYLE_ID = "{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}";
	var part = (name, colour, fill, tint = "", bold = "") => `<a:${name}><a:tcTxStyle${bold}><a:schemeClr val="${colour}"/></a:tcTxStyle><a:tcStyle><a:fill><a:solidFill><a:schemeClr val="${fill}">${tint}</a:schemeClr></a:solidFill></a:fill></a:tcStyle></a:${name}>`;
	var DEFAULT_STYLE = `<a:tblStyle xmlns:a="${NS.a}">${part("wholeTbl", "dk1", "accent1", "<a:tint val=\"20000\"/>")}` + ["band1H", "band1V"].map((band) => part(band, "dk1", "accent1", "<a:tint val=\"40000\"/>")).join("") + [
		"lastCol",
		"firstCol",
		"lastRow",
		"firstRow"
	].map((edge) => part(edge, "lt1", "accent1", "", " b=\"on\"")).join("") + "</a:tblStyle>";
	var defaultStyle = null;
	function styleOf(table, slide) {
		const id = path(table, NS.a, "tblPr", "tableStyleId")?.textContent?.trim();
		if (!id) return null;
		return (slide.tableStyles ? desc(slide.tableStyles, NS.a, "tblStyle").find((s) => s.getAttribute("styleId") === id) : null) ?? (id === DEFAULT_STYLE_ID ? defaultStyle ?? (defaultStyle = parseXml(DEFAULT_STYLE).documentElement) : null);
	}
	/** The table a cell is in, or null when this is not a cell. */
	function tableOf(cell) {
		let table = cell?.localName === "tc" ? cell : null;
		while (table && table.localName !== "tbl") table = table.parentNode;
		return table;
	}
	/**
	* The parts of the table style that colour a cell, the strongest first: a
	* header row wins over a first column, and both win over bands. Null when the
	* style is not known, so its colours cannot be worked out. Empty for a table with no style.
	*/
	function styleParts(cell, slide) {
		const table = tableOf(cell);
		if (path(table, NS.a, "tblPr", "tableStyleId")?.textContent?.trim() === NO_TABLE_STYLE) return [];
		const style = styleOf(table, slide);
		if (!style) return null;
		const tblPr = kid(table, NS.a, "tblPr");
		const on = (name) => ["1", "true"].includes(tblPr?.getAttribute(name) ?? "");
		const rows = kids(table, NS.a, "tr");
		const cells = kids(cell.parentNode, NS.a, "tc");
		const row = rows.indexOf(cell.parentNode);
		const column = cells.indexOf(cell);
		const band = (index) => index % 2 ? "band2" : "band1";
		return [
			on("firstRow") && row === 0 && "firstRow",
			on("lastRow") && row === rows.length - 1 && "lastRow",
			on("firstCol") && column === 0 && "firstCol",
			on("lastCol") && column === cells.length - 1 && "lastCol",
			on("bandRow") && `${band(row - (on("firstRow") ? 1 : 0))}H`,
			on("bandCol") && `${band(column - (on("firstCol") ? 1 : 0))}V`,
			"wholeTbl"
		].flatMap((name) => name ? kids(style, NS.a, name) : []);
	}
	// engine/src/style.ts
	function hexToRgb(hex) {
		const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
		if (!m) return null;
		const n = parseInt(m[1], 16);
		return [
			n >> 16 & 255,
			n >> 8 & 255,
			n & 255
		];
	}
	function rgbToHex([r, g, b]) {
		return [
			r,
			g,
			b
		].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("").toUpperCase();
	}
	function channel(v) {
		const s = v / 255;
		return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4;
	}
	/** The reverse of channel(): linear light (0 to 1) back to an sRGB value (0 to 255). */
	function fromLinear(v) {
		return 255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055);
	}
	function luminance([r, g, b]) {
		return .2126 * channel(r) + .7152 * channel(g) + .0722 * channel(b);
	}
	function contrast(a, b) {
		const la = luminance(a);
		const lb = luminance(b);
		return (Math.max(la, lb) + .05) / (Math.min(la, lb) + .05);
	}
	/** Dark text from the shared design tokens, and white. */
	var DARK_TEXT = [
		29,
		31,
		35
	];
	var LIGHT_TEXT = [
		255,
		255,
		255
	];
	var BLACK = [
		0,
		0,
		0
	];
	var SOFT_BACKGROUND = [
		250,
		248,
		243
	];
	/**
	* Dark text or white, whichever stands out more. On a mid-tone neither may
	* reach `needed`; pure black is used there if it stands out more still. (One
	* of black and white always reaches 4.5:1, but not 7:1.)
	*/
	function bestTextColour(background, needed = 4.5) {
		const best = contrast(DARK_TEXT, background) >= contrast(LIGHT_TEXT, background) ? DARK_TEXT : LIGHT_TEXT;
		return contrast(best, background) < needed && contrast(BLACK, background) > contrast(best, background) ? BLACK : best;
	}
	/** `background` lightened or darkened just far enough for black or white text to reach `needed`. */
	function panelColour(background, needed) {
		for (let step = 0; step <= 100; step++) for (const towards of [LIGHT_TEXT, BLACK]) {
			const colour = blend(towards, step / 100, background);
			if (contrast(bestTextColour(colour, needed), colour) >= needed) return colour;
		}
		return LIGHT_TEXT;
	}
	function rgbToHsl([r, g, b]) {
		const rr = r / 255, gg = g / 255, bb = b / 255;
		const max = Math.max(rr, gg, bb), min = Math.min(rr, gg, bb);
		const l = (max + min) / 2;
		if (max === min) return [
			0,
			0,
			l
		];
		const d = max - min;
		const s = l > .5 ? d / (2 - max - min) : d / (max + min);
		let h = 0;
		if (max === rr) h = (gg - bb) / d + (gg < bb ? 6 : 0);
		else if (max === gg) h = (bb - rr) / d + 2;
		else h = (rr - gg) / d + 4;
		return [
			h / 6,
			s,
			l
		];
	}
	function hslToRgb([h, s, l]) {
		if (s === 0) return [
			l * 255,
			l * 255,
			l * 255
		];
		const hue = (p, q, t) => {
			if (t < 0) t += 1;
			if (t > 1) t -= 1;
			if (t < 1 / 6) return p + (q - p) * 6 * t;
			if (t < .5) return q;
			if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
			return p;
		};
		const q = l < .5 ? l * (1 + s) : l + s - l * s;
		const p = 2 * l - q;
		return [
			hue(p, q, h + 1 / 3) * 255,
			hue(p, q, h) * 255,
			hue(p, q, h - 1 / 3) * 255
		];
	}
	function applyModifiers(rgb, colourEl) {
		let out = rgb;
		for (const mod of kids(colourEl, NS.a)) {
			const val = Number(mod.getAttribute("val") ?? 0) / 1e5;
			switch (mod.localName) {
				case "lumMod": {
					const [h, s, l] = rgbToHsl(out);
					out = hslToRgb([
						h,
						s,
						Math.min(1, l * val)
					]);
					break;
				}
				case "lumOff": {
					const [h, s, l] = rgbToHsl(out);
					out = hslToRgb([
						h,
						s,
						Math.min(1, Math.max(0, l + val))
					]);
					break;
				}
				case "satMod": {
					const [h, s, l] = rgbToHsl(out);
					out = hslToRgb([
						h,
						Math.min(1, s * val),
						l
					]);
					break;
				}
				case "shade":
					out = out.map((c) => fromLinear(channel(c) * val));
					break;
				case "tint": out = out.map((c) => fromLinear(channel(c) * val + (1 - val)));
			}
		}
		return out.map((c) => Math.round(c));
	}
	var PRESET = {
		black: [
			0,
			0,
			0
		],
		white: [
			255,
			255,
			255
		],
		red: [
			255,
			0,
			0
		],
		blue: [
			0,
			0,
			255
		],
		green: [
			0,
			128,
			0
		],
		yellow: [
			255,
			255,
			0
		]
	};
	function colourMap(slide) {
		const map = {
			bg1: "lt1",
			tx1: "dk1",
			bg2: "lt2",
			tx2: "dk2"
		};
		const masterMap = path(slide.master?.documentElement, NS.p, "clrMap");
		const apply = (el) => {
			if (!el) return;
			for (let i = 0; i < el.attributes.length; i++) {
				const attr = el.attributes.item(i);
				if (attr) map[attr.localName ?? attr.name] = attr.value;
			}
		};
		apply(masterMap);
		for (const doc of [slide.layout, slide.doc]) apply(firstDesc(path(doc?.documentElement, NS.p, "clrMapOvr"), NS.a, "overrideClrMapping"));
		return map;
	}
	function themeColour(slide, name) {
		const scheme = firstDesc(slide.theme, NS.a, "clrScheme");
		if (!scheme) return null;
		const mapped = colourMap(slide)[name] ?? name;
		const el = kid(scheme, NS.a, mapped);
		const choice = el ? kids(el, NS.a)[0] : null;
		if (!choice) return null;
		if (choice.localName === "srgbClr") return hexToRgb(choice.getAttribute("val") ?? "");
		if (choice.localName === "sysClr") return hexToRgb(choice.getAttribute("lastClr") ?? "");
		return null;
	}
	/** Resolves a colour choice element (a:srgbClr, a:schemeClr and so on). */
	function resolveColour(el, slide, placeholderColour) {
		if (!el) return null;
		let base = null;
		switch (el.localName) {
			case "srgbClr":
				base = hexToRgb(el.getAttribute("val") ?? "");
				break;
			case "sysClr":
				base = hexToRgb(el.getAttribute("lastClr") ?? "");
				break;
			case "prstClr":
				base = PRESET[el.getAttribute("val") ?? ""] ?? null;
				break;
			case "schemeClr": {
				const val = el.getAttribute("val") ?? "";
				base = val === "phClr" ? placeholderColour ?? null : themeColour(slide, val);
				break;
			}
			default: base = null;
		}
		return base ? applyModifiers(base, el) : null;
	}
	/** Opacity of a colour choice element, from 0 to 1 (a:alpha, a:alphaMod, a:alphaOff). */
	function opacity(colourEl) {
		if (!colourEl) return 1;
		let value = 1;
		for (const mod of kids(colourEl, NS.a)) {
			const val = Number(mod.getAttribute("val") ?? 1e5) / 1e5;
			if (mod.localName === "alpha") value = val;
			else if (mod.localName === "alphaMod") value *= val;
			else if (mod.localName === "alphaOff") value += val;
		}
		return Math.min(1, Math.max(0, value));
	}
	/** The colour seen when `top` is drawn at `alpha` over `under`. */
	function blend(top, alpha, under) {
		return top.map((c, i) => Math.round(c * alpha + under[i] * (1 - alpha)));
	}
	/**
	* Reads the fill choice of an element such as p:spPr, p:bgPr or a:rPr. A
	* see-through solid colour lets whatever is underneath show through, so it is
	* 'complex' unless the caller asks for its opacity (`withAlpha`), as text
	* colours do so that they can be blended with a known background.
	*/
	function fillOf(parent, slide, withAlpha = false) {
		if (!parent) return void 0;
		for (const child of kids(parent, NS.a)) {
			if (!FILL.includes(child.localName ?? "")) continue;
			if (child.localName === "noFill") return { kind: "none" };
			if (child.localName === "solidFill") {
				const choice = kids(child, NS.a)[0];
				const rgb = resolveColour(choice, slide);
				if (!rgb) return {
					kind: "complex",
					type: "unresolved"
				};
				const alpha = opacity(choice);
				if (alpha >= 1) return {
					kind: "solid",
					rgb
				};
				if (alpha <= 0) return { kind: "none" };
				return withAlpha ? {
					kind: "solid",
					rgb,
					alpha
				} : {
					kind: "complex",
					type: "transparent",
					el: child
				};
			}
			if (child.localName === "grpFill") return void 0;
			return {
				kind: "complex",
				type: child.localName ?? "unknown",
				el: child
			};
		}
	}
	function backgroundOf(doc, slide) {
		const bg = path(doc?.documentElement, NS.p, "cSld", "bg");
		if (!bg) return void 0;
		const bgPr = kid(bg, NS.p, "bgPr");
		if (bgPr) return fillOf(bgPr, slide);
		const bgRef = kid(bg, NS.p, "bgRef");
		if (bgRef) {
			const idx = Number(bgRef.getAttribute("idx") ?? 0);
			const colour = resolveColour(kids(bgRef, NS.a)[0], slide);
			return themeFill(slide, "bgFillStyleLst", idx - 1e3, colour);
		}
	}
	/** A fill from one of the theme's lists, counted from 1, in the colour given. */
	function themeFill(slide, name, index, colour) {
		const list = firstDesc(slide.theme, NS.a, name);
		const style = list && index > 0 ? kids(list, NS.a)[index - 1] : null;
		if (style?.localName === "solidFill") {
			const rgb = resolveColour(kids(style, NS.a)[0], slide, colour);
			return rgb ? {
				kind: "solid",
				rgb
			} : {
				kind: "complex",
				type: "unresolved"
			};
		}
		return {
			kind: "complex",
			type: style?.localName ?? "theme",
			...style ? {
				el: style,
				colour
			} : {}
		};
	}
	/** Where the effective background is defined, and what it is. */
	function slideBackground(slide) {
		for (const [doc, source] of [
			[slide.doc, "slide"],
			[slide.layout, "layout"],
			[slide.master, "master"]
		]) {
			const fill = backgroundOf(doc, slide);
			if (fill) return {
				fill,
				source
			};
		}
		const lt1 = themeColour(slide, "bg1");
		return {
			fill: lt1 ? {
				kind: "solid",
				rgb: lt1
			} : {
				kind: "solid",
				rgb: [
					255,
					255,
					255
				]
			},
			source: "default"
		};
	}
	/** The fill a shape takes from its group (a:grpFill). A gradient or picture is spread over the whole group. */
	function groupFill(el, slide) {
		for (let node = el.parentNode; node; node = node.parentNode) {
			if (node.localName !== "grpSp") continue;
			const props = kid(node, NS.p, "grpSpPr");
			if (!kid(props, NS.a, "grpFill")) return fillOf(props, slide);
		}
	}
	/** A shape's own fill, from its properties or its theme style. Undefined if it sets none. */
	function ownFill(el, slide) {
		const own = fillOf(kid(el, NS.p, "spPr"), slide);
		if (own) return own;
		if (kid(kid(el, NS.p, "spPr"), NS.a, "grpFill")) return groupFill(el, slide);
		const fillRef = path(el, NS.p, "style", "fillRef");
		if (fillRef && Number(fillRef.getAttribute("idx") ?? 0) > 0) {
			const rgb = resolveColour(kids(fillRef, NS.a)[0], slide);
			return rgb ? {
				kind: "solid",
				rgb
			} : {
				kind: "complex",
				type: "style"
			};
		}
	}
	/**
	* The fill a shape shows. A placeholder with none of its own takes that of its
	* layout or master placeholder (for example a title box coloured in the template).
	*/
	var shownFill = (shape, slide) => lookFrom(shape, slide).map((el) => ownFill(el, slide)).find((f) => f);
	/**
	* Fill behind a shape's text: its own fill, else whatever is drawn under it
	* (a coloured band, a photo), else the slide background. A photo, gradient or
	* anything that cannot be measured comes back as 'complex', so contrast fixes
	* leave that text alone rather than guess.
	*/
	function shapeBackground(shape, slide) {
		const own = shownFill(shape, slide);
		if (own && own.kind !== "none") return own;
		return fillBehind(shape, slide);
	}
	/** What shows behind a shape with no fill of its own: whatever is drawn under it, else the slide background. */
	function fillBehind(shape, slide) {
		const behind = whatIsBehind(shape, slide, (el) => ownFill(el, slide)?.kind ?? "none");
		if (behind?.kind === "complex") return {
			kind: "complex",
			type: "behind"
		};
		if (behind?.kind === "solid") return ownFill(behind.el, slide);
		return slideBackground(slide).fill;
	}
	/** The shape itself and the layout and master placeholders it takes its look from. */
	function lookFrom(shape, slide) {
		const inherited = shape.placeholder ? [findPlaceholder(slide.layout, shape.placeholder)?.el, findMasterPlaceholder(slide.master, shape.placeholder)?.el] : [];
		return [shape.el, ...inherited].filter((el) => !!el);
	}
	/**
	* Changes the colour text sits on: a table cell, the text's own shape, a
	* shape behind it, or the slide's background. The same places as
	* textBackground(), in the same order. Returns null, for the caller to leave
	* alone, when the colour comes from the layout or master, which other slides share.
	*/
	function backgroundPainter(body, shape, slide) {
		const cell = shape.kind === "graphicFrame" ? body.parentNode : null;
		if (cell && cellFill(cell, slide)?.kind === "solid") return (rgb) => paintCell(cell, rgb);
		const paint = (el) => {
			const spPr = kid(el, NS.p, "spPr");
			return spPr && el.ownerDocument === slide.doc ? (rgb) => setFill(spPr, rgb, SPPR_ORDER) : null;
		};
		if (shape.kind === "sp" && shownFill(shape, slide)?.kind === "solid") return paint(shape.el);
		const behind = whatIsBehind(shape, slide, (el) => ownFill(el, slide)?.kind ?? "none");
		if (behind) return behind.kind === "solid" ? paint(behind.el) : null;
		return (rgb) => setBackground(slide.doc, rgb);
	}
	/** True when the text box shows only its text: no fill and no outline, so its edges cannot be seen. */
	function hasInvisibleEdges(shape, slide) {
		const looks = lookFrom(shape, slide);
		const outline = (el) => {
			const own = fillOf(path(el, NS.p, "spPr") && kid(path(el, NS.p, "spPr"), NS.a, "ln"), slide);
			if (own) return own;
			return Number(path(el, NS.p, "style", "lnRef")?.getAttribute("idx") ?? 0) > 0 ? {
				kind: "complex",
				type: "style"
			} : void 0;
		};
		const shown = (read) => (looks.map(read).find((f) => f !== void 0)?.kind ?? "none") !== "none";
		return !shown((el) => ownFill(el, slide)) && !shown(outline);
	}
	var TCPR_ORDER = [
		"lnL",
		"lnR",
		"lnT",
		"lnB",
		"lnTlToBr",
		"lnBlToTr",
		"cell3D",
		FILL,
		"headers",
		"extLst"
	];
	/** Gives a table cell a plain colour of its own. */
	function paintCell(cell, rgb) {
		let tcPr = kid(cell, NS.a, "tcPr");
		if (!tcPr) {
			tcPr = make(cell.ownerDocument, NS.a, "a:tcPr");
			insertOrdered(cell, tcPr, [
				"txBody",
				"tcPr",
				"extLst"
			]);
		}
		setFill(tcPr, rgb, TCPR_ORDER);
	}
	/** A table cell's own fill, else the one its table style gives it. */
	var cellFill = (cell, slide) => cell.localName === "tc" ? fillOf(kid(cell, NS.a, "tcPr"), slide) ?? styleFill(cell, slide) : void 0;
	/** The fill the table style gives a cell that sets none. Undefined when the style leaves the cell unfilled. */
	function styleFill(cell, slide) {
		const parts = styleParts(cell, slide);
		if (!parts) return {
			kind: "complex",
			type: "table style"
		};
		for (const part of parts) {
			const tcStyle = kid(part, NS.a, "tcStyle");
			const fill = fillOf(kid(tcStyle, NS.a, "fill"), slide);
			if (fill) return fill;
			const ref = kid(tcStyle, NS.a, "fillRef");
			if (ref) return Number(ref.getAttribute("idx") ?? 0) > 0 ? themeFill(slide, "fillStyleLst", Number(ref.getAttribute("idx")), resolveColour(kids(ref, NS.a)[0], slide)) : { kind: "none" };
		}
	}
	/**
	* Fill behind one text body. Text in a table cell sits on the cell's own fill
	* (a:tcPr), else on the one its table style gives it (header row, banded
	* rows). A style that is not in the file is 'complex', so contrast fixes leave
	* the text alone.
	*/
	function textBackground(body, shape, slide) {
		if (shape.kind !== "graphicFrame") return shapeBackground(shape, slide);
		const cell = body.parentNode;
		if (!cell || cell.localName !== "tc") return {
			kind: "complex",
			type: "table"
		};
		const fill = cellFill(cell, slide);
		return fill && fill.kind !== "none" ? fill : shapeBackground(shape, slide);
	}
	function levelStyle(container, level) {
		return container ? kid(container, NS.a, `lvl${level + 1}pPr`) : null;
	}
	/** A shape's own list style. Its text body is in the p: namespace, the list style inside it in a:. */
	var listStyle = (el) => path(path(el, NS.p, "txBody"), NS.a, "lstStyle");
	/**
	* The paragraph-level styles that apply to text in this shape, most specific
	* first. Each entry is an a:lvlNpPr element and where it came from.
	*/
	function levelChain(shape, slide, presentation, level) {
		const chain = [];
		chain.push({
			el: levelStyle(listStyle(shape.el), level),
			origin: "shape"
		});
		if (shape.placeholder) {
			for (const [ph, origin] of [[findPlaceholder(slide.layout, shape.placeholder), "layout"], [findMasterPlaceholder(slide.master, shape.placeholder), "master"]]) chain.push({
				el: levelStyle(ph ? listStyle(ph.el) : null, level),
				origin
			});
			const styles = path(slide.master?.documentElement, NS.p, "txStyles");
			const which = shape.role === "title" ? "titleStyle" : shape.role === "footer" ? "otherStyle" : "bodyStyle";
			chain.push({
				el: levelStyle(kid(styles, NS.p, which), level),
				origin: "txStyles"
			});
		} else chain.push({
			el: levelStyle(path(presentation?.documentElement, NS.p, "defaultTextStyle"), level),
			origin: "presentation"
		});
		return chain.filter((e) => !!e.el);
	}
	var DEFAULT_TEXT = parseXml(`<a:schemeClr xmlns:a="${NS.a}" val="tx1"/>`).documentElement;
	function runStyle(run, paragraph, shape, slide, presentation) {
		const pPr = kid(paragraph, NS.a, "pPr");
		const level = Number(pPr?.getAttribute("lvl") ?? 0);
		const rPr = run.localName === "endParaRPr" ? run : kid(run, NS.a, "rPr");
		const props = [];
		if (rPr) props.push({
			el: rPr,
			origin: "run"
		});
		const pDef = kid(pPr, NS.a, "defRPr");
		if (pDef) props.push({
			el: pDef,
			origin: "paragraph"
		});
		for (const entry of levelChain(shape, slide, presentation, level)) {
			const def = kid(entry.el, NS.a, "defRPr");
			if (def) props.push({
				el: def,
				origin: entry.origin
			});
		}
		let size = null;
		let template = null;
		let bold = null;
		for (const { el, origin } of props) {
			if (size === null && el.getAttribute("sz")) size = Number(el.getAttribute("sz"));
			if (template === null && origin !== "paragraph" && el.getAttribute("sz")) template = Number(el.getAttribute("sz"));
			if (bold === null && el.getAttribute("b")) bold = el.getAttribute("b") === "1" || el.getAttribute("b") === "true";
		}
		const scale = path(path(shape.el, NS.p, "txBody"), NS.a, "bodyPr", "normAutofit")?.getAttribute("fontScale");
		const scaled = (value) => scale ? Math.round(value * Number(scale) / 1e5) : value;
		const sizeToWrite = size === null ? null : scaled(Math.max(size, template ?? 0));
		if (size !== null) size = scaled(size);
		const near = props.filter((p) => p.origin === "run" || p.origin === "paragraph" || p.origin === "shape");
		const far = props.filter((p) => !near.includes(p));
		const fontRef = path(shape.el, NS.p, "style", "fontRef");
		const fontRefColour = fontRef ? kids(fontRef, NS.a)[0] : void 0;
		let colour;
		let alpha = 1;
		const take = (fill) => {
			colour = fill.kind === "solid" ? fill.rgb : null;
			alpha = fill.kind === "solid" ? fill.alpha ?? 1 : 1;
		};
		for (const { el } of near) {
			const fill = fillOf(el, slide, true);
			if (fill) {
				take(fill);
				break;
			}
		}
		if (colour === void 0 && fontRefColour) {
			colour = resolveColour(fontRefColour, slide);
			alpha = opacity(fontRefColour);
		}
		const cell = paragraph.parentNode?.parentNode;
		const styles = tableOf(cell) ? (styleParts(cell, slide) ?? []).map((part) => kid(part, NS.a, "tcTxStyle")) : [];
		for (const style of styles) {
			if (bold === null && ["on", "off"].includes(style?.getAttribute("b") ?? "")) bold = style.getAttribute("b") === "on";
			const choice = style && kids(style, NS.a).find((k) => /Clr$/.test(k.localName ?? ""));
			if (colour === void 0 && choice) colour = resolveColour(choice, slide);
		}
		if (colour === void 0) for (const { el } of far) {
			const fill = fillOf(el, slide, true);
			if (fill) {
				take(fill);
				break;
			}
		}
		if (colour === void 0) colour = resolveColour(DEFAULT_TEXT, slide);
		return {
			sizeHundredths: size,
			sizeToWrite,
			bold: bold ?? false,
			colour,
			alpha
		};
	}
	/** WCAG's large text, 18 pt or 14 pt bold, judged by how large it looks: `scale` is the size of the slides (Package.scale). */
	function isLargeText(style, scale) {
		const pt = (style.sizeHundredths ?? 1800) / 100 / scale;
		return pt >= 18 || style.bold && pt >= 14;
	}
	/**
	* The Latin font a run is drawn in: its own, else the paragraph's, shape's,
	* layout's or master's, else the theme's heading or body font. Null when
	* none is named anywhere.
	*/
	function runFont(run, paragraph, shape, slide, presentation) {
		const pPr = kid(paragraph, NS.a, "pPr");
		const level = Number(pPr?.getAttribute("lvl") ?? 0);
		const candidates = [
			run.localName === "endParaRPr" ? run : kid(run, NS.a, "rPr"),
			kid(pPr, NS.a, "defRPr"),
			...levelChain(shape, slide, presentation, level).map((e) => kid(e.el, NS.a, "defRPr"))
		];
		let face = null;
		for (const el of candidates) {
			const named = kid(el, NS.a, "latin")?.getAttribute("typeface");
			if (named) {
				face = named;
				break;
			}
		}
		if (face && !face.startsWith("+")) return face;
		const heading = face ? face.startsWith("+mj") : shape.role === "title";
		return kid(firstDesc(slide.theme, NS.a, heading ? "majorFont" : "minorFont"), NS.a, "latin")?.getAttribute("typeface") || null;
	}
	// engine/src/backdrop.ts
	var COLUMNS = 48;
	var ROWS = 24;
	/** Steps a gradient is read in when it cannot be told which part is behind the words. */
	var STEPS = 16;
	/** Shapes that fill their box, or all but its corners. */
	var BOXY = /^(rect|roundRect|round\d\w*Rect|snip\w*Rect|flowChartProcess|flowChartAlternateProcess)$/;
	var share = (el, name) => Number(el?.getAttribute(name) ?? 0) / 1e5;
	function gradientPaint(fill, slide, colour, box, straight) {
		const stops = [];
		for (const gs of kids(kid(fill, NS.a, "gsLst") ?? fill, NS.a, "gs")) {
			const choice = kids(gs, NS.a)[0];
			const rgb = resolveColour(choice, slide, colour);
			if (!rgb) return null;
			stops.push({
				at: share(gs, "pos"),
				rgb,
				alpha: opacity(choice)
			});
		}
		if (!stops.length) return null;
		stops.sort((a, b) => a.at - b.at);
		const colourAt = (at) => {
			const next = stops.findIndex((s) => s.at >= at);
			if (next === 0) return stops[0];
			if (next < 0) return stops[stops.length - 1];
			const [from, to] = [stops[next - 1], stops[next]];
			const part = (at - from.at) / (to.at - from.at);
			return {
				rgb: blend(to.rgb, part, from.rgb),
				alpha: from.alpha + (to.alpha - from.alpha) * part
			};
		};
		const lin = kid(fill, NS.a, "lin");
		if (!lin || !straight) {
			const all = Array.from({ length: 17 }, (_, i) => colourAt(i / STEPS));
			return () => all;
		}
		const angle = Number(lin.getAttribute("ang") ?? 0) / 6e4 * (Math.PI / 180);
		const square = ["1", "true"].includes(lin.getAttribute("scaled") ?? "");
		const across = Math.cos(angle) * (square ? 1 : box.cx);
		const down = Math.sin(angle) * (square ? 1 : box.cy);
		const length = Math.abs(across) + Math.abs(down) || 1;
		return (u, v) => [colourAt(Math.min(1, Math.max(0, ((u - .5) * across + (v - .5) * down) / length + .5)))];
	}
	function picturePaint(ctx, fill, slide, place) {
		const blip = kid(fill, NS.a, "blip");
		if (!blip || !place.sure || kid(fill, NS.a, "tile") || kids(blip).some((k) => k.localName !== "extLst") || desc(blip, NS.a14, "imgEffect").length) return null;
		const doc = fill.ownerDocument;
		const part = doc === slide.doc ? slide.path : doc === slide.layout ? slide.layoutPath : doc === slide.master ? slide.masterPath : null;
		const rel = part ? ctx.pkg.rels(part).find((r) => r.id === blip.getAttributeNS(NS.r, "embed")) : null;
		if (!rel || rel.external) return null;
		ctx.backdrops.add(rel.target);
		const picture = ctx.pictureColours(rel.target);
		if (!picture) return null;
		const { width, height, pixels } = picture;
		const crop = kid(fill, NS.a, "srcRect");
		const stretch = kid(kid(fill, NS.a, "stretch"), NS.a, "fillRect");
		const [l, t, r, b] = [
			"l",
			"t",
			"r",
			"b"
		].map((side) => share(crop, side));
		const [sl, st, sr, sb] = [
			"l",
			"t",
			"r",
			"b"
		].map((side) => share(stretch, side));
		return (u, v) => {
			const x = l + ((place.flipH ? 1 - u : u) - sl) / (1 - sl - sr) * (1 - l - r);
			const y = t + ((place.flipV ? 1 - v : v) - st) / (1 - st - sb) * (1 - t - b);
			if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return [];
			const at = 4 * (Math.min(height - 1, Math.floor(y * height)) * width + Math.min(width - 1, Math.floor(x * width)));
			return [{
				rgb: [
					pixels[at],
					pixels[at + 1],
					pixels[at + 2]
				],
				alpha: pixels[at + 3] / 255
			}];
		};
	}
	/** How a fill is drawn, or null when it cannot be worked out. */
	function paintOf(ctx, fill, slide, place) {
		if (fill.kind === "solid") return () => [{
			rgb: fill.rgb,
			alpha: 1
		}];
		if (fill.kind === "none") return () => [];
		const { el } = fill;
		switch (el?.localName) {
			case "solidFill": {
				const choice = kids(el, NS.a)[0];
				const rgb = resolveColour(choice, slide, fill.colour);
				return rgb ? () => [{
					rgb,
					alpha: opacity(choice)
				}] : null;
			}
			case "gradFill": return gradientPaint(el, slide, fill.colour, place.box, place.sure && !place.rot && !place.flipH && !place.flipV);
			case "pattFill": {
				const colours = ["fgClr", "bgClr"].map((name) => resolveColour(kids(kid(el, NS.a, name) ?? el, NS.a)[0], slide, fill.colour));
				return colours.every((c) => c) ? () => colours.map((rgb) => ({
					rgb,
					alpha: 1
				})) : null;
			}
			case "blipFill": return picturePaint(ctx, el, slide, place);
			default: return null;
		}
	}
	var isBusy = (fill) => fill.kind === "complex" && ["blipFill", "pattFill"].includes(fill.el?.localName ?? "");
	/** The fill of anything on a slide. Null when what it shows cannot be known, such as a chart. */
	function drawnFill(info, slide) {
		if (info.kind === "cxnSp") return { kind: "none" };
		if (info.kind === "graphicFrame") return null;
		if (info.kind !== "pic") return ownFill(info.el, slide) ?? { kind: "none" };
		if (desc(info.el, NS.a, "videoFile").length) return null;
		const el = kid(info.el, NS.p, "blipFill");
		return el ? {
			kind: "complex",
			type: "blipFill",
			el
		} : null;
	}
	/** A point turned about another by an angle in 60000ths of a degree. */
	function turn({ x, y }, about, rot) {
		const angle = rot / 6e4 * (Math.PI / 180);
		const [dx, dy] = [x - about.x, y - about.y];
		return {
			x: about.x + dx * Math.cos(angle) - dy * Math.sin(angle),
			y: about.y + dx * Math.sin(angle) + dy * Math.cos(angle)
		};
	}
	/** Where a point is within a shape: 0 to 1 each way inside it. */
	function within$1({ box, rot }, point) {
		const p = turn(point, {
			x: box.x + box.cx / 2,
			y: box.y + box.cy / 2
		}, -rot);
		return {
			u: (p.x - box.x) / box.cx,
			v: (p.y - box.y) / box.cy
		};
	}
	var keyOf = ([r, g, b]) => r << 16 | g << 8 | b;
	/**
	* The colours behind the words, or null when any of them cannot be known.
	* `own` is the fill of the text's own shape or table cell.
	*/
	function backdropOf(ctx, area, own, shape, slide) {
		/** `paint` is null for something that cannot be read. `certain` is false when the layer may not reach every point of its box. */
		const layers = [];
		const whole = {
			box: {
				x: 0,
				y: 0,
				cx: ctx.pkg.slideWidth,
				cy: ctx.pkg.slideHeight
			},
			rot: 0,
			flipH: false,
			flipV: false,
			sure: true
		};
		const add = (fill, place, certain, everywhere = false) => layers.push({
			paint: fill && paintOf(ctx, fill, slide, place),
			place,
			certain,
			busy: !!fill && isBusy(fill),
			everywhere
		});
		add(slideBackground(slide).fill, whole, true, true);
		for (const { info, fully } of shapesUnder(shape, slide)) {
			const fill = drawnFill(info, slide);
			if (fill?.kind === "none") continue;
			const place = placeOf(info, slide);
			if (!place) return null;
			const spPr = kid(info.el, NS.p, "spPr");
			const preset = kid(spPr, NS.a, "prstGeom")?.getAttribute("prst");
			add(fill, place, place.sure && (fully || (preset ? BOXY.test(preset) : !kid(spPr, NS.a, "custGeom"))));
		}
		if (own && own.kind !== "none") {
			const place = placeOf(shape, slide);
			if (!place) return null;
			add(own, {
				...place,
				sure: place.sure && shape.kind !== "graphicFrame"
			}, true, true);
		}
		const found = /* @__PURE__ */ new Map();
		let busy = false;
		for (let i = 0; i < 1152; i++) {
			const { box } = area;
			const point = turn({
				x: box.x + (i % COLUMNS + .5) / COLUMNS * box.cx,
				y: box.y + (Math.floor(i / COLUMNS) + .5) / ROWS * box.cy
			}, area.about, area.rot);
			let under = [[
				255,
				255,
				255
			]];
			let mixed = false;
			for (const { paint, place, certain, busy: layerBusy, everywhere } of layers) {
				let { u, v } = within$1(place, point);
				if (everywhere) [u, v] = [Math.min(1, Math.max(0, u)), Math.min(1, Math.max(0, v))];
				if (!(u >= 0 && u <= 1 && v >= 0 && v <= 1)) continue;
				const tops = paint && paint(u, v);
				if (tops && !tops.some((top) => top.alpha > 0)) continue;
				if (!!tops && certain && tops.every((top) => top.alpha >= 1)) {
					under = tops.map((top) => top.rgb);
					mixed = layerBusy;
				} else if (!tops || !under) under = null;
				else {
					const below = under;
					const over = tops.flatMap(({ rgb, alpha }) => alpha >= 1 ? [rgb] : below.map((c) => blend(rgb, alpha, c)));
					under = [...new Map([...certain ? [] : below, ...over].map((rgb) => [keyOf(rgb), rgb])).values()];
					mixed || (mixed = layerBusy);
				}
			}
			if (!under) return null;
			busy || (busy = mixed);
			for (const rgb of under) found.set(keyOf(rgb), rgb);
		}
		return {
			colours: [...found.values()],
			busy
		};
	}
	/** A setting of the text box (a:bodyPr), from the shape or the placeholder it follows. */
	var boxSetting = (shape, slide, name) => lookFrom(shape, slide).map((el) => kid(kid(el, NS.p, "txBody"), NS.a, "bodyPr")?.getAttribute(name) ?? null).find((v) => v !== null) ?? null;
	/** The whole of the shape, for words whose place in it cannot be worked out. */
	function wholeShape(shape, slide) {
		const box = drawnBox(shape, slide);
		return box && {
			box,
			rot: 0,
			about: {
				x: 0,
				y: 0
			}
		};
	}
	/** Null when the squares do not match the size given. */
	var decodePicture = ({ width, height, rgba }) => {
		const pixels = decodeBase64(rgba);
		return width > 0 && height > 0 && pixels.length >= width * height * 4 ? {
			width,
			height,
			pixels
		} : null;
	};
	// engine/src/context.ts
	/**
	* The name of every option. The type makes sure none is missing, and
	* macos/Tests/EngineTypesTests.swift checks that the Mac app sends the same ones.
	*/
	var RUN_OPTIONS = {
		enabled: true,
		settings: true,
		excluded: true,
		reviewed: true,
		altText: true,
		captions: true,
		titles: true,
		commentDate: true,
		languageHints: true,
		pictureText: true,
		suggestAsComments: true,
		readingOrder: true,
		readingSkipped: true,
		listed: true,
		newWording: true,
		pictureColours: true,
		offers: true,
		headings: true,
		speakingPrompts: true
	};
	var Context = class {
		*slides() {
			const total = this.pkg.slides.length;
			for (const slide of this.pkg.slides) {
				const done = Math.min(1, (this.step * total + slide.number - 1) / Math.max(1, this.steps * total));
				if (typeof reportSlide === "function") reportSlide(slide.number, total, this.pass, done);
				yield slide;
			}
		}
		/** A picture's colours, or null when they were not sent. */
		pictureColours(path) {
			const sent = this.options.pictureColours?.[path];
			if (sent && !this.decoded.has(path)) this.decoded.set(path, decodePicture(sent));
			return this.decoded.get(path) ?? null;
		}
		constructor(pkg, mode, options) {
			_defineProperty(this, "pkg", void 0);
			_defineProperty(this, "mode", void 0);
			_defineProperty(this, "pass", "Preparing slides");
			_defineProperty(
				this,
				/** Which pass over the slides is running (from 0), and how many there are, for the progress bar. */
				"step",
				0
			);
			_defineProperty(this, "steps", 1);
			_defineProperty(this, "items", []);
			_defineProperty(
				this,
				/** Gaps in the first rows of tables. */
				"headings",
				[]
			);
			_defineProperty(
				this,
				/** Pictures behind text, by path in the deck, whose colours are needed to measure contrast. */
				"backdrops",
				/* @__PURE__ */ new Set()
			);
			_defineProperty(this, "decoded", /* @__PURE__ */ new Map());
			_defineProperty(
				this,
				/** Entries for the overview slide, set when one will be added at the end of the run. */
				"overview",
				null
			);
			_defineProperty(this, "options", void 0);
			_defineProperty(this, "settings", void 0);
			_defineProperty(
				this,
				/** The checks at the WCAG level chosen in Settings, by id. A check above the level is not here, and is never made. */
				"checks",
				void 0
			);
			_defineProperty(this, "presentation", void 0);
			_defineProperty(
				this,
				/**
				* Each image's key (s{slide}:{shape id}), by its p:cNvPr, worked out from
				* the slides as they were opened. Later checks reorder shapes (reading
				* order), so keys worked out again afterwards could swap between images
				* that share a shape id, and alt text would land on the wrong image.
				*/
				"imageKeys",
				/* @__PURE__ */ new Map()
			);
			_defineProperty(
				this,
				/** Each object's key in the reading list (see reading.ts), kept while objects are moved. */
				"readingKeys",
				/* @__PURE__ */ new Map()
			);
			_defineProperty(
				this,
				/** Runs nobody can see (see checks-hidden.ts). Later checks never bring them into view: they may be answers or notes. */
				"hiddenText",
				/* @__PURE__ */ new Set()
			);
			_defineProperty(
				this,
				/** What each item, or picture by its key, was found on: the shapes, or 'slide' for the whole slide. */
				"marks",
				/* @__PURE__ */ new Map()
			);
			this.pkg = pkg;
			this.mode = mode;
			this.options = {
				...options,
				...options.altText ? { altText: Object.fromEntries(Object.entries(options.altText).map(([key, d]) => [key, {
					...d,
					text: plainText(d.text ?? "")
				}])) } : {},
				...options.titles ? { titles: Object.fromEntries(Object.entries(options.titles).map(([key, d]) => [key, {
					...d,
					text: plainText(d.text ?? "").replace(/\s+/g, " ")
				}])) } : {},
				...options.speakingPrompts ? { speakingPrompts: Object.fromEntries(Object.entries(options.speakingPrompts).map(([slide, text]) => [slide, plainText(text)])) } : {}
			};
			this.settings = {
				...DEFAULT_SETTINGS,
				...options.settings ?? {}
			};
			if (!LEVELS.includes(this.settings.wcagLevel)) this.settings.wcagLevel = DEFAULT_SETTINGS.wcagLevel;
			this.checks = new Map(checksAt(this.settings.wcagLevel).map((c) => [c.id, c]));
			this.presentation = pkg.xml("ppt/presentation.xml");
		}
		/** The smallest body text, in points on these slides: the size chosen in Settings, scaled up on slides larger than standard. */
		get minimumPoints() {
			return Math.round(this.settings.minimumPointSize * this.pkg.scale);
		}
		/** The least contrast text may have at the chosen level. */
		contrastNeeded(large) {
			if (this.settings.wcagLevel === "AAA") return large ? 4.5 : 7;
			return large ? 3 : 4.5;
		}
		/** True when the person took up the offer made with this item. */
		took(id) {
			return !!this.options.offers?.includes(id);
		}
		enabled(checkId) {
			const check = this.checks.get(checkId);
			return !!check && (this.options.enabled?.[checkId] ?? check.defaultOn);
		}
		/**
		* True when a person has looked at something that was not changed and ticked
		* it. The mark is not the one for keeping a change, so a change that was
		* kept and later taken back still asks to be looked at.
		*/
		sawFlag(id) {
			return !!this.options.reviewed?.includes(`${id}:flag`);
		}
		/** True when a person is asked about what this check found. */
		lists(checkId) {
			const { listed } = this.options;
			return !listed || listed.includes(checkId) || checkId === "alt-text" || checkId === "slide-titles";
		}
		isLeft({ id, checkId, status }) {
			return this.lists(checkId) && (status === "needs-review" || status === "flag" && !this.sawFlag(id));
		}
		/** Marks a change that was taken back: nothing was fixed, so a person has to look. */
		flag(item) {
			item.status = "flag";
			item.left = this.isLeft(item) ? Math.max(item.left, 1) : 0;
		}
		/**
		* Remembers where an item is, for the outline in Preview (see areas.ts).
		* Call before changing the file: the shape each element is in is kept, as
		* the change may replace the element.
		*/
		mark(key, slide, found) {
			if (this.mode === "analyse") return;
			const entry = this.marks.get(key) ?? {
				slide,
				marks: /* @__PURE__ */ new Set()
			};
			this.marks.set(key, entry);
			if (found === "slide") entry.marks.add("slide");
			else for (const el of found) {
				const shape = enclosingShape(el);
				if (shape) entry.marks.add(shape);
			}
		}
		/**
		* Marks a change to the background of `slides`. One made in the template is
		* listed under the first slide, so it is only marked if it can be seen there.
		*/
		markBackground(checkId, slideId, slides) {
			const shown = slides.find((s) => s.number === (slideId || 1));
			if (shown) this.mark(`${checkId}:${slideId}`, shown, "slide");
		}
		/**
		* Records a finding and says whether the caller should change the file.
		* `reviewed` overrides the default review state for checks whose changes
		* need a person to confirm them. `changes` is how many of the things found
		* the caller will change, when that is not all of them. `chosen` marks what
		* a person asked for themselves, which is done even if the check is off. `left` is how many are
		* left to check, when that can be more than one.
		*/
		report(checkId, slide, finding) {
			const check = this.checks.get(checkId);
			if (!check) return false;
			const id = `${checkId}:${slide}`;
			const { behaviour } = check;
			const severity = finding.severity === "suggestion" && check.standard === "wcag" ? behaviour === "auto" ? "fail" : "review" : finding.severity;
			const canFix = finding.canFix ?? behaviour !== "flag";
			let status;
			let fix = false;
			if (this.mode === "analyse") status = "found";
			else if (!finding.chosen && !this.enabled(checkId)) status = "off";
			else if (this.options.excluded?.includes(id)) status = "excluded";
			else if (!canFix) status = "flag";
			else {
				fix = true;
				status = finding.reviewed ?? (behaviour !== "review" || !!this.options.reviewed?.includes(id)) ? "fixed" : "needs-review";
			}
			const changed = fix ? finding.changes ?? finding.count : 0;
			const left = this.isLeft({
				id,
				checkId,
				status
			}) ? finding.left ?? 1 : 0;
			const existing = this.items.find((i) => i.id === id);
			if (existing) {
				existing.count += finding.count;
				existing.changed += changed;
				if (!existing.detail.includes(finding.detail)) existing.detail += ` ${finding.detail}`;
				if ([existing.status, status].sort().join() === "fixed,flag") existing.status = this.options.reviewed?.includes(id) ? "fixed" : "needs-review";
				else if (existing.status === "flag" || status === "needs-review") existing.status = status;
				if (finding.offer) existing.offer = finding.offer;
				existing.left = this.isLeft(existing) ? Math.max(existing.left, left, 1) : 0;
			} else this.items.push({
				id,
				checkId,
				slide,
				count: finding.count,
				changed,
				left,
				severity,
				detail: finding.detail,
				status,
				...finding.suggestion !== void 0 ? { suggestion: finding.suggestion } : {},
				...finding.offer ? { offer: finding.offer } : {}
			});
			return fix;
		}
	};
	/** The shape an element belongs to, or the element itself when it is one. */
	function enclosingShape(el) {
		let node = el ?? null;
		while (node && ![
			"sp",
			"pic",
			"graphicFrame",
			"cxnSp",
			"grpSp"
		].includes(node.localName ?? "")) node = node.parentNode;
		return node;
	}
	function plural(n, one, many = `${one}s`) {
		return `${n} ${n === 1 ? one : many}`;
	}
	// engine/src/report.ts
	/**
	* Slide numbers as they are in the saved copy, which may start with an added
	* review slide and have slides added where text was moved onto a new slide.
	*/
	function where(item, at) {
		return item.slide === 0 ? "Whole presentation" : `Slide ${at(item.slide)}`;
	}
	function list$1(items, empty, at, checks) {
		if (!items.length) return `<p>${escapeXml(empty)}</p>`;
		return `<ul>${items.map((i) => {
			const check = checks.find((c) => c.id === i.checkId);
			return `<li><strong>${escapeXml(where(i, at))}: ${escapeXml(check.title)}</strong> (${escapeXml(check.reference)}). ${escapeXml(i.detail)}</li>`;
		}).join("")}</ul>`;
	}
	/** Criteria that apply to slides but that nothing here can detect, from the level that asks for them. */
	var FOR_A_PERSON = {
		A: ["Instructions do not rely only on shape, size, position or sound, such as “see the box on the right” (SC 1.3.3 Sensory Characteristics · A).", "Sound that starts by itself can be stopped or turned down (SC 1.4.2 Audio Control · A)."],
		AA: ["Titles and headings describe what follows them (SC 2.4.6 Headings and Labels · AA)."],
		AAA: ["Words whose meaning depends on how they are said have a pronunciation guide (SC 3.1.6 Pronunciation · AAA)."]
	};
	var ADDED_SLIDE_NAMES = {
		review: "a “Slides to review” slide",
		overview: "an “In this presentation” overview slide"
	};
	/** Says which slides EverySlide added at the start of the copy. */
	function addedSlidesNote(added) {
		const names = added.map((a) => ADDED_SLIDE_NAMES[a]);
		if (names.length === 1) return `Slide 1 of the copy is ${names[0]} added by EverySlide.`;
		return `Slides ${names.length === 2 ? "1 and 2" : `1 to ${names.length}`} of the copy were added by EverySlide: ${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}.`;
	}
	/** Says how many slides the copy has when it has more than the deck did, and why. Empty when it has the same number. */
	function growthNote({ slideParts, slidesAddedAtStart: start }) {
		const before = slideParts.length;
		const after = slideParts.reduce((n, parts) => n + parts, start);
		const continued = after - before - start;
		if (after === before) return "";
		const why = [continued && `${continued} ${continued === 1 ? "continues" : "continue"} text that ran over`, start && `${start} ${start === 1 ? "was" : "were"} added at the start`].filter(Boolean).join(", and ");
		return `Your ${before === 1 ? "1 slide" : `${before} slides`} became ${after}. ${why}.`;
	}
	/** Warns that the copy was made from a PDF, so its structure was guessed. */
	var PDF_NOTE = `<div class="note" role="note">
<p><strong>Converted from a PDF.</strong> This copy was made from a PDF, which LibreOffice turned into slides. A PDF has lost the slide titles, reading order and structure of the original presentation, so text may be split into separate boxes, the reading order may be wrong and the layout may have changed. Check every slide carefully. If you can get the original PowerPoint, Keynote or OpenDocument file, make the accessible copy from that instead.</p>
</div>`;
	var inCopy = (input) => input.outputSlide ?? ((slide) => slide + (input.slidesAddedAtStart ?? 0));
	var RESULTS = {
		found: "Not fixed",
		fixed: "Fixed",
		"needs-review": "Needs review",
		flag: "Not fixed",
		excluded: "Undone",
		off: "Check turned off"
	};
	/**
	* One cell. Slide text can start with a character that makes a spreadsheet
	* run it as a formula, so those cells start with a tab, as OWASP advises:
	* https://owasp.org/www-community/attacks/CSV_Injection
	*/
	function cell(value) {
		const text = String(value);
		return `"${(/^[=+\-@\t\r]/.test(text) ? `\t${text}` : text).replaceAll("\"", "\"\"")}"`;
	}
	/** The report's findings as a spreadsheet, one row each. The mark at the start makes Excel read it as UTF-8. */
	function buildCsv(input) {
		const at = inCopy(input);
		const checks = checksAt(input.settings.wcagLevel);
		const row = (id, slide, result, found, changed, detail) => {
			const { title, reference } = checks.find((c) => c.id === id);
			const [, guideline, level] = /^(.*?)(?: · (A{1,3}(?:, A{1,3})*))?$/.exec(reference);
			return [
				input.fileName,
				input.outputName,
				input.date,
				slide || "Whole presentation",
				slide ? at(slide) : "Whole presentation",
				title,
				guideline,
				level ?? "",
				result,
				found,
				changed,
				detail,
				`WCAG 2.2 ${input.settings.wcagLevel}`
			];
		};
		const off = checks.filter((c) => !input.enabled(c.id) && !input.items.some((i) => i.checkId === c.id));
		return `\uFEFF${[
			[
				"File",
				"Copy",
				"Date",
				"Slide in original",
				"Slide in copy",
				"Check",
				"Guideline",
				"Level",
				"Result",
				"Found",
				"Changed",
				"Details",
				"Checked against"
			],
			...[...input.items].sort((a, b) => a.slide - b.slide).map((i) => row(i.checkId, i.slide, RESULTS[i.status], i.count, i.changed, i.detail)),
			...off.map((c) => row(c.id, 0, RESULTS.off, 0, 0, ""))
		].map((cells) => cells.map(cell).join(",")).join("\r\n")}\r\n`;
	}
	/** Everything left for a person to check. The one total that every screen and report shows. */
	var leftToCheck = (items) => items.reduce((n, i) => n + i.left, 0);
	function buildReport(input) {
		const { items } = input;
		const offset = input.slidesAddedAtStart ?? 0;
		const grew = growthNote({
			slideParts: input.slideParts ?? [],
			slidesAddedAtStart: input.slideParts ? offset : 0
		});
		const at = inCopy(input);
		const bySlide = (a, b) => a.slide - b.slide;
		const fixed = items.filter((i) => i.status === "fixed").sort(bySlide);
		const review = items.filter((i) => i.left > 0).sort(bySlide);
		const seen = items.filter((i) => i.status === "flag" && i.left === 0 && input.lists(i.checkId)).sort(bySlide);
		const outside = items.filter((i) => (i.status === "flag" || i.status === "needs-review") && !input.lists(i.checkId)).sort(bySlide);
		const excluded = items.filter((i) => i.status === "excluded").sort(bySlide);
		const level = input.settings.wcagLevel;
		const checks = checksAt(level);
		const byPerson = level === "A" ? FOR_A_PERSON.A : [
			...FOR_A_PERSON.A,
			...FOR_A_PERSON.AA,
			...level === "AAA" ? FOR_A_PERSON.AAA : []
		];
		const off = checks.filter((c) => !input.enabled(c.id));
		const offWithIssues = items.filter((i) => i.status === "off").sort(bySlide);
		return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Accessibility report: ${escapeXml(input.outputName)}</title>
<style>
  :root { color-scheme: light dark; --bg: #faf8f3; --text: #1d1f23; --muted: #4d525a; --rule: #d9d5cc; --note: #f1eee6; }
  @media (prefers-color-scheme: dark) { :root { --bg: #16181c; --text: #ebe8e1; --muted: #b5b1a8; --rule: #34383f; --note: #1f2227; } }
  body, h1, h2 { font-family: "Atkinson Hyperlegible Next", "Atkinson Hyperlegible", system-ui, -apple-system, Arial, sans-serif; }
  body { margin: 0; background: var(--bg); color: var(--text); font-size: 1.125rem; line-height: 1.6; letter-spacing: 0.012em; }
  main { max-width: 42rem; margin: 0 auto; padding: 2rem 1.25rem 4rem; }
  h1 { font-size: 2rem; line-height: 1.25; margin: 0 0 0.5rem; }
  h2 { font-size: 1.375rem; line-height: 1.25; margin: 2.5rem 0 0.75rem; padding-top: 1rem; border-top: 1px solid var(--rule); }
  p, li { max-width: 65ch; text-align: left; }
  li { margin-bottom: 0.5rem; }
  .meta { color: var(--muted); }
  .note { background: var(--note); border-left: 4px solid currentColor; padding: 1rem 1.25rem; border-radius: 4px; }
  a { color: inherit; text-underline-offset: 0.2em; }
</style>
</head>
<body lang="en-GB">
<main>
<h1>Accessibility report</h1>
<p class="meta">${escapeXml(input.outputName)}, made from ${escapeXml(input.fileName)} on ${escapeXml(input.date)}. ${input.slideCount === 1 ? "1 slide" : `${input.slideCount} slides`}. Made with EverySlide (Open UX Tools). Everything was processed on this computer.</p>
${grew ? `<p>${grew}</p>\n` : ""}${offset ? `<p>${addedSlidesNote(input.addedSlides ?? (offset === 1 ? ["review"] : ["review", "overview"]))} The slide numbers below are the numbers in the copy.</p>` : ""}

${input.convertedFrom === "pdf" ? `${PDF_NOTE}\n` : ""}<div class="note" role="note">
<p><strong>Before you share.</strong> This presentation was checked against WCAG 2.2 level ${level}. Automatic checks cannot prove that it meets that level. Check the items under “Still needs your review” yourself, ideally with a screen reader, and confirm that charts make sense without colour.</p>
${level === "AAA" ? "<p>W3C’s guidance on documents does not cover level AAA, so how AAA is applied to slides here is EverySlide’s own reading.</p>\n" : ""}</div>

<h2>Still needs your review (${leftToCheck(review)})</h2>
<p>Alt text and slide titles written automatically are listed here until someone checks them.</p>
${list$1(review, "Nothing is waiting for review.", at, checks)}
${seen.length ? `\n<h2>Checked by a person, not changed (${seen.length})</h2>\n${list$1(seen, "", at, checks)}\n` : ""}
${outside.length ? `<h2>Outside the profile you chose, not checked by a person (${outside.length})</h2>\n<p>EverySlide found these but did not ask about them, because they are not part of the profile. They can still be accessibility problems.</p>\n${list$1(outside, "", at, checks)}\n` : ""}
<h2>Only a person can check these</h2>
<ul>${byPerson.map((t) => `<li>${escapeXml(t)}</li>`).join("")}</ul>

<h2>Changes applied (${fixed.length})</h2>
${list$1(fixed, "No changes were applied.", at, checks)}

<h2>Changes you undid (${excluded.length})</h2>
${list$1(excluded, "You kept every change.", at, checks)}

<h2>Checks turned off (${off.length})</h2>
${off.length ? `<ul>${off.map((c) => `<li>${escapeXml(c.title)} (${escapeXml(c.reference)})</li>`).join("")}</ul>` : "<p>Every check was on.</p>"}
${offWithIssues.length ? `<p>These issues were found but not changed because their check was off:</p>${list$1(offWithIssues, "", at, checks)}` : ""}
${off.some((c) => c.standard === "wcag") ? `<p><strong>WCAG 2.2 ${level} needs every applicable success criterion.</strong> Because a WCAG check was turned off, this copy has not been checked against all of them.</p>` : ""}

<h2>Settings used</h2>
<ul>
<li>Accessibility level: WCAG 2.2 ${level}.</li>
<li>Font: ${escapeXml(input.settings.font)}. People who do not have this font installed will see a substitute; Arial and Verdana are installed almost everywhere.</li>
<li>Minimum body text size: ${input.settings.minimumPointSize} pt on a standard slide, and more on larger slides (a default chosen for this tool, not a published threshold).</li>
<li>Busy slide threshold: ${input.settings.busySlideWords} words or ${input.settings.busySlideObjects} objects (defaults chosen for this tool, not published thresholds).</li>
<li>Long sentence threshold: ${input.settings.longSentenceWords} words (a default chosen for this tool, not a published threshold).</li>
${level === "AAA" ? "" : `<li>Reading level limit: ${readingLimit(input.settings).label} (good practice, not a WCAG ${level} requirement).</li>\n`}<li>Language: the languages already set in the presentation are kept.</li>
</ul>

<h2>Sources</h2>
<ul class="sources">${SOURCES.map((s) => `<li>${harvardHtml(s.harvard)}</li>`).join("")}</ul>
</main>
</body>
</html>
`;
	}
	/** Turns a Harvard reference written in Markdown (*italic*, [url](url)) into HTML. */
	function harvardHtml(markdown) {
		return escapeXml(markdown).replace(/\*([^*]+)\*/g, "<em>$1</em>").replace(/\[([^\]]+)\]\(([^)]+)\)/g, "<a href=\"$2\">$1</a>");
	}
	// engine/src/describe.ts
	/** The longest suggestion, so it stays a short description (see LONG_ALT_TEXT). */
	var LONGEST = 250;
	var CHART_TYPES = {
		barChart: "Column chart",
		bar3DChart: "Column chart",
		lineChart: "Line chart",
		line3DChart: "Line chart",
		pieChart: "Pie chart",
		pie3DChart: "Pie chart",
		ofPieChart: "Pie chart",
		doughnutChart: "Doughnut chart",
		areaChart: "Area chart",
		area3DChart: "Area chart",
		scatterChart: "Scatter chart",
		bubbleChart: "Bubble chart",
		radarChart: "Radar chart",
		stockChart: "Stock chart",
		surfaceChart: "Surface chart",
		surface3DChart: "Surface chart",
		waterfall: "Waterfall chart",
		treemap: "Treemap",
		sunburst: "Sunburst chart",
		funnel: "Funnel chart",
		boxWhisker: "Box plot",
		clusteredColumn: "Histogram",
		regionMap: "Map chart"
	};
	/** The points PowerPoint saved with the chart, by position; blanks are left out. Works for both kinds of chart part. */
	function points(data) {
		const all = data ? [...desc(data, NS.c, "pt"), ...desc(data, NS.cx, "pt")] : [];
		return new Map(all.map((pt) => [Number(pt.getAttribute("idx") ?? 0), (textOf(kid(pt, NS.c, "v")) || textOf(pt)).replace(/\s+/g, " ").trim()]));
	}
	var formatOf = (data) => data && (textOf(firstDesc(data, NS.c, "formatCode")) || firstDesc(data, NS.cx, "lvl")?.getAttribute("formatCode")) || "";
	var MONTHS = [
		"January",
		"February",
		"March",
		"April",
		"May",
		"June",
		"July",
		"August",
		"September",
		"October",
		"November",
		"December"
	];
	/** A number the way the chart shows it: a date, a percentage or an amount of money. Labels are not `grouped`: a year is 2019, not 2,019. */
	function shown(value, format, from1904 = false, grouped = true) {
		const n = Number(value);
		if (value === "" || !Number.isFinite(n)) return String(value);
		const pattern = format.replace(/"[^"]*"|\[[^\]]*\]|\\./g, "").split(";")[0];
		if (/[dy]|mmm/i.test(pattern)) {
			const date = /* @__PURE__ */ new Date(Math.round(n + (from1904 ? 1462 : 0) - 25569) * 864e5);
			return [
				/d/i.test(pattern) && date.getUTCDate(),
				/m/i.test(pattern) && MONTHS[date.getUTCMonth()],
				/y/i.test(pattern) && date.getUTCFullYear()
			].filter(Boolean).join(" ");
		}
		const percent = pattern.includes("%");
		const size = Math.abs(percent ? n * 100 : n);
		const digits = Number(size < 1 ? size.toPrecision(2) : size.toFixed(size < 100 ? 1 : 0)).toLocaleString("en-GB", {
			maximumFractionDigits: 8,
			useGrouping: grouped
		});
		const money = /[£$€¥]/.exec(format.replace(/\[\$-[^\]]*\]/g, ""))?.[0] ?? "";
		return `${n < 0 ? "minus " : ""}${money}${digits}${percent ? "%" : ""}`;
	}
	/** The words of a title, typed on the chart or taken from a cell. */
	function titleText(title) {
		if (!title) return "";
		return ([...desc(title, NS.a, "t")].map(textOf).join("") || textOf(firstDesc(title, NS.c, "v")) || textOf(firstDesc(title, NS.cx, "v"))).replace(/\s+/g, " ").trim();
	}
	var chartTitle = (doc) => titleText(path(doc.documentElement, NS.c, "chart", "title") ?? path(doc.documentElement, NS.cx, "chart", "title"));
	var list = (words) => words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}` : words[0] ?? "";
	/** What kind of chart it is, its title, and the start, end, highest and lowest of its data. Null when nothing is known but its kind. */
	function describeChart(doc) {
		const root = doc.documentElement;
		const area = path(root, NS.c, "chart", "plotArea");
		const plots = area ? kids(area, NS.c).filter((k) => k.localName in CHART_TYPES) : [];
		const modern = desc(root, NS.cx, "series").filter((s) => s.getAttribute("layoutId") in CHART_TYPES);
		const code = plots[0]?.localName ?? modern[0]?.getAttribute("layoutId");
		if (!code) return null;
		const sideways = kid(plots[0], NS.c, "barDir")?.getAttribute("val") === "bar";
		const kind = plots.some((p) => p.localName !== code) ? "Combined chart" : sideways ? "Bar chart" : CHART_TYPES[code];
		const from1904 = kid(root, NS.c, "date1904")?.getAttribute("val") === "1";
		const drawn = (plots.length ? plots.flatMap((plot) => kids(plot, NS.c, "ser")).map((ser) => {
			const labels = kid(ser, NS.c, "cat") ?? kid(ser, NS.c, "xVal");
			const numbers = kid(ser, NS.c, "val") ?? kid(ser, NS.c, "yVal");
			const names = points(labels && (firstDesc(labels, NS.c, "lvl") ?? labels));
			const dated = formatOf(labels);
			return {
				name: textOf(firstDesc(kid(ser, NS.c, "tx"), NS.c, "v")).trim(),
				...pair(points(numbers), names, (label) => dated ? shown(label, dated, from1904, dated.includes(",")) : label),
				format: formatOf(numbers)
			};
		}) : modern.flatMap((ser) => {
			if (["boxWhisker", "clusteredColumn"].includes(ser.getAttribute("layoutId"))) return [];
			const id = kid(ser, NS.cx, "dataId")?.getAttribute("val");
			const data = desc(root, NS.cx, "data").find((d) => d.getAttribute("id") === id) ?? null;
			const numbers = kid(data, NS.cx, "numDim");
			return [{
				name: "",
				...pair(points(numbers), points(kid(kid(data, NS.cx, "strDim"), NS.cx, "lvl")), (label) => label),
				format: formatOf(numbers)
			}];
		})).filter((s) => s.values.length);
		const title = chartTitle(doc) || (drawn.length === 1 ? drawn[0].name : "");
		const axes = area ? kids(area, NS.c).filter((k) => k.localName.endsWith("Ax")).map((axis) => titleText(kid(axis, NS.c, "title"))).filter(Boolean) : [];
		if (!title && !drawn.length) return null;
		const sentences = [`${kind}${title ? `: ${title.replace(/[.\s]+$/, "")}` : ""}.`];
		if (drawn.length > 1) sentences.push(`${drawn.length} series${drawn.every((s) => s.name) && drawn.length <= 6 ? `: ${list(drawn.map((s) => s.name))}` : ""}.`);
		if (drawn.length) sentences.push(...facts(drawn, code));
		if (axes.length) sentences.push(`Axes: ${list(axes)}.`);
		return sentences.reduce((all, next) => `${all} ${next}`.length <= LONGEST ? `${all} ${next}` : all).slice(0, LONGEST);
	}
	function pair(values, names, name) {
		const known = [...values].filter(([, v]) => v !== "" && Number.isFinite(Number(v)));
		return {
			labels: known.map(([i]) => names.has(i) ? name(names.get(i)) : ""),
			values: known.map(([, v]) => Number(v))
		};
	}
	/** What the data says, the most useful first: parts of a whole, change along a line, or the extremes. */
	function facts(series, code) {
		const at = (s, i) => `${s.labels[i] ? `${s.labels[i]}${series.length > 1 && s.name ? ` in ${s.name}` : ""}, ` : series.length > 1 && s.name ? `${s.name}, ` : ""}${shown(s.values[i], s.format)}`;
		const first = series[0];
		if (/^(pie|pie3D|ofPie|doughnut)Chart$/.test(code)) {
			const total = first.values.reduce((a, b) => a + b, 0);
			const share = (i) => `${first.labels[i] || `slice ${i + 1}`}, ${shown(first.values[i] / total, "0%")}`;
			const order = first.values.map((_, i) => i).sort((a, b) => first.values[b] - first.values[a]);
			if (!(total > 0) || first.values.some((v) => v < 0)) return [];
			return [`${plural(order.length, "slice")}, largest first: ${order.slice(0, 5).map(share).join("; ")}${order.length > 5 ? `; and ${order.length - 5} smaller` : ""}.`];
		}
		const all = series.flatMap((s) => s.values.map((value, i) => ({
			s,
			i,
			value
		})));
		const comparable = new Set(series.map((s) => s.format)).size === 1;
		const highest = all.reduce((a, b) => b.value > a.value ? b : a);
		const lowest = all.reduce((a, b) => b.value < a.value ? b : a);
		const out = [];
		if (/^(line|line3D|area|area3D|stock)Chart$/.test(code) && first.values.length > 1) {
			const last = first.values.length - 1;
			if (first.labels[0] && first.labels[last]) out.push(`From ${first.labels[0]} to ${first.labels[last]}.`);
			for (const s of series.slice(0, 4)) if (s.values.length > 1) out.push(`${series.length > 1 && s.name ? `${s.name} goes from` : "Goes from"} ${shown(s.values[0], s.format)} to ${shown(s.values[s.values.length - 1], s.format)}.`);
		} else if (first.labels[0]) out.push(`${plural(Math.max(...series.map((s) => s.values.length)), "category", "categories")}.`);
		if (comparable && highest.value !== lowest.value) out.push(`Highest: ${at(highest.s, highest.i)}.`, `Lowest: ${at(lowest.s, lowest.i)}.`);
		return out;
	}
	var equations = (el) => desc(el, NS.m, "oMath");
	/** True for an equation made with the older Equation Editor or MathType: a picture, with nothing to describe it from. */
	var isOldEquation = (el) => desc(el, NS.p, "oleObj").some((ole) => /^Equation\./i.test(ole.getAttribute("progId") ?? ""));
	/** The equations of a text box in words, as they would be read aloud. Null when there is none. */
	function describeEquations(el) {
		const said = equations(el).map((math) => tidy(inside(math))).filter(Boolean);
		return said.length ? `${said.length === 1 ? "Equation" : "Equations"}: ${said.join("; ")}.` : null;
	}
	var tidy = (words) => words.replace(/\s+([,;])/g, "$1").replace(/\s+/g, " ").trim();
	var SYMBOLS = {
		"+": "plus",
		"−": "minus",
		"-": "minus",
		"–": "minus",
		"±": "plus or minus",
		"∓": "minus or plus",
		"×": "times",
		"⋅": "times",
		"·": "times",
		"∙": "times",
		"*": "times",
		"∗": "times",
		"÷": "divided by",
		"/": "divided by",
		"∕": "divided by",
		"=": "equals",
		"≠": "is not equal to",
		"≈": "is approximately equal to",
		"≅": "is congruent to",
		"≡": "is identical to",
		"∼": "is distributed as",
		"~": "is distributed as",
		"∝": "is proportional to",
		"<": "is less than",
		">": "is greater than",
		"≤": "is less than or equal to",
		"≥": "is greater than or equal to",
		"≪": "is much less than",
		"≫": "is much greater than",
		"∞": "infinity",
		"∂": "partial",
		"∇": "del",
		"∆": "delta",
		"∑": "the sum of",
		"∏": "the product of",
		"∫": "the integral of",
		"√": "the square root of",
		"%": "percent",
		"°": "degrees",
		"∘": "composed with",
		"!": "factorial",
		"′": "prime",
		"″": "double prime",
		"'": "prime",
		"∈": "is in",
		"∉": "is not in",
		"⊂": "is a subset of",
		"⊆": "is a subset of or equal to",
		"∪": "union",
		"∩": "intersection",
		"∅": "the empty set",
		"∀": "for all",
		"∃": "there exists",
		"¬": "not",
		"∧": "and",
		"∨": "or",
		"→": "tends to",
		"←": "left arrow",
		"↔": "left and right arrow",
		"⇒": "implies",
		"⇔": "if and only if",
		"∴": "therefore",
		"∵": "because",
		"⟂": "is perpendicular to",
		"⊥": "is perpendicular to",
		"∥": "is parallel to",
		"∠": "angle",
		"(": "open bracket",
		")": "close bracket",
		"[": "open square bracket",
		"]": "close square bracket",
		"{": "open curly bracket",
		"}": "close curly bracket",
		"|": "vertical bar",
		"…": "and so on",
		"⋯": "and so on",
		"⋮": "and so on",
		"⋱": "and so on",
		"²": "squared",
		"³": "cubed",
		"ℝ": "the real numbers",
		"ℕ": "the natural numbers",
		"ℤ": "the integers",
		"ℚ": "the rational numbers",
		"ℂ": "the complex numbers",
		"ℏ": "h bar",
		"ℓ": "l"
	};
	var GREEK = "alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma sigma tau upsilon phi chi psi omega".split(" ");
	var VARIANTS = {
		ϵ: "epsilon",
		ϑ: "theta",
		ϕ: "phi",
		ϱ: "rho",
		ϖ: "pi",
		ϰ: "kappa"
	};
	var FUNCTIONS = {
		sin: "sine",
		cos: "cosine",
		tan: "tangent",
		sinh: "hyperbolic sine",
		cosh: "hyperbolic cosine",
		tanh: "hyperbolic tangent",
		ln: "natural log",
		lim: "the limit",
		max: "the maximum",
		min: "the minimum",
		exp: "exponential"
	};
	/**
	* A run of an equation, in words. Letters side by side are separate values.
	* Upright letters are a word, and so are four or more, such as "speed".
	* shortcut: four values multiplied together with no space are read as a word, split them if that is reported.
	*/
	function speak(text, upright) {
		const out = [];
		for (const piece of text.match(/\p{L}+|\d+(?:[.,]\d+)*|\S/gu) ?? []) {
			const plain = piece.normalize("NFKC");
			if (FUNCTIONS[plain]) out.push(FUNCTIONS[plain]);
			else if (/^\p{L}{2,}$/u.test(plain) && (upright || plain.length > 3)) out.push(plain);
			else for (const one of /^\d/.test(piece) ? [piece] : [...piece]) out.push(letter(one));
		}
		return out.join(" ");
	}
	function letter(one) {
		const plain = one.normalize("NFKC");
		const greek = GREEK[plain.toLowerCase().codePointAt(0) - 945];
		if (greek) return plain === plain.toLowerCase() ? greek : `capital ${greek}`;
		return SYMBOLS[one] ?? VARIANTS[one] ?? SYMBOLS[plain] ?? VARIANTS[plain] ?? plain;
	}
	/** The value of a setting such as m:chr, or `otherwise` when it is not set. */
	function setting(el, name, otherwise) {
		const props = kids(el, NS.m).find((k) => k.localName.endsWith("Pr"));
		const set = props ? kid(props, NS.m, name) : null;
		return set ? set.getAttributeNS(NS.m, "val") ?? "" : otherwise;
	}
	var inside = (el) => el ? kids(el).map(say).filter(Boolean).join(" ") : "";
	var isShort = (words) => !/\s/.test(words);
	function power(sup) {
		if (sup === "2") return "squared";
		if (sup === "3") return "cubed";
		if (/^(double )?prime$|^degrees$/.test(sup)) return sup;
		if (sup === "composed with") return "degrees";
		return `to the power of ${sup}${isShort(sup) || /^minus \S+$/.test(sup) ? "" : ", end power"}`;
	}
	var ACCENTS = {
		"̂": "hat",
		"̃": "tilde",
		"̄": "bar",
		"̅": "bar",
		"̇": "dot",
		"̈": "double dot",
		"⃗": "vector",
		"̌": "check",
		"̆": "breve"
	};
	var SUMS = {
		"∑": "the sum",
		"∏": "the product",
		"∫": "the integral",
		"∬": "the double integral",
		"∭": "the triple integral",
		"∮": "the contour integral",
		"⋃": "the union",
		"⋂": "the intersection",
		"": "the integral"
	};
	var PAIRS = {
		"||": "the absolute value of",
		"‖‖": "the norm of",
		"⌊⌋": "the floor of",
		"⌈⌉": "the ceiling of"
	};
	function say(el) {
		if (el.namespaceURI !== NS.m) return "";
		const part = (name) => inside(kid(el, NS.m, name));
		const name = el.localName;
		if (name === "r") {
			const props = kid(el, NS.m, "rPr");
			return speak(textOf(kid(el, NS.m, "t")), !!props && (!!kid(props, NS.m, "nor") || kid(props, NS.m, "sty")?.getAttributeNS(NS.m, "val") === "p"));
		}
		if (name.endsWith("Pr")) return "";
		if (name === "f") {
			const [top, bottom] = [part("num"), part("den")];
			if (setting(el, "type", "") === "noBar") return `${top} choose ${bottom}`;
			return isShort(top) && isShort(bottom) ? `${top} over ${bottom}` : `the fraction ${top}, over ${bottom}, end fraction`;
		}
		if (name === "sSup") return `${part("e")} ${power(part("sup"))}`;
		if (name === "sSub") return `${part("e")} sub ${part("sub")}`;
		if (name === "sSubSup") return `${part("e")} sub ${part("sub")} ${power(part("sup"))}`;
		if (name === "sPre") return `${part("e")} with ${part("sub")} below and ${part("sup")} above, before it`;
		if (name === "rad") {
			const root = part("deg");
			const words = part("e");
			return `${root && root !== "2" ? root === "3" ? "the cube root of" : `the ${root}th root of` : "the square root of"} ${words}${isShort(words) ? "" : ", end root"}`;
		}
		if (name === "nary") {
			const [from, to] = [part("sub"), part("sup")];
			const sign = setting(el, "chr", "∫");
			return `${SUMS[sign] ?? speak(sign, false)}${from ? ` ${to ? "from" : "over"} ${from}` : ""}${to ? ` to ${to}` : ""} of ${part("e")}`;
		}
		if (name === "d") {
			const [open, close] = [setting(el, "begChr", "("), setting(el, "endChr", ")")];
			const parts = kids(el, NS.m, "e");
			const words = parts.map(inside).join(` ${speak(setting(el, "sepChr", "|"), false)} `);
			const only = parts.length === 1 && kids(parts[0]).length === 1 ? kids(parts[0])[0] : null;
			if (only && (only.localName === "m" || only.localName === "f" && setting(only, "type", "") === "noBar")) return words;
			if (open === "{" && !close) return `the cases ${words}, end cases`;
			if (PAIRS[open + close]) return `${PAIRS[open + close]} ${words}${isShort(words) ? "" : ", end"}`;
			return [
				open && speak(open, false),
				words,
				close && speak(close, false)
			].filter(Boolean).join(" ");
		}
		if (name === "func") return `${part("fName")} of ${part("e")}`;
		if (name === "limLow") return /^the (limit|maximum|minimum)$/.test(part("e")) ? `${part("e")} as ${part("lim")}` : `${part("e")} with ${part("lim")} below`;
		if (name === "limUpp") return `${part("e")} with ${part("lim")} above`;
		if (name === "acc") return `${part("e")} ${ACCENTS[setting(el, "chr", "̂")] ?? "with a mark above"}`;
		if (name === "bar") return `${part("e")} ${setting(el, "pos", "bot") === "top" ? "bar" : "underlined"}`;
		if (name === "phant" && [
			"0",
			"off",
			"false"
		].includes(setting(el, "show", "1"))) return "";
		if (name === "m") {
			const rows = kids(el, NS.m, "mr").map((row) => kids(row, NS.m, "e").map(inside));
			return `a ${rows.length} by ${rows[0]?.length ?? 0} matrix, ${rows.map((row, i) => `row ${i + 1}: ${row.join(", ")}`).join("; ")}, end matrix`;
		}
		if (name === "eqArr") return kids(el, NS.m, "e").map(inside).join("; ");
		return inside(el);
	}
	// engine/src/reading.ts
	/** The objects directly on a slide, in file order, which is the reading order. */
	function topLevel(doc) {
		const tree = spTree(doc);
		return tree ? kids(tree).filter((k) => ![
			"nvGrpSpPr",
			"grpSpPr",
			"extLst"
		].includes(k.localName ?? "")) : [];
	}
	/** The shape itself: PowerPoint wraps newer kinds in mc:AlternateContent. */
	function unwrapped(el) {
		if (el.localName !== "AlternateContent") return el;
		const choice = kid(el, NS.mc, "Choice") ?? kid(el, NS.mc, "Fallback");
		return (choice && kids(choice)[0]) ?? el;
	}
	/**
	* Each object's key is its shape id, or `id.2` and so on where an id is
	* repeated. Keys are given out once and kept with the object, so they stay
	* the same after the objects are moved.
	*/
	function readingKeys(ctx, slide) {
		const keys = ctx.readingKeys;
		const objects = topLevel(slide.doc);
		const used = new Set(objects.map((el) => keys.get(el)));
		for (const el of objects) {
			if (keys.has(el)) continue;
			const id = String(shapeInfo(unwrapped(el)).id);
			let key = id;
			for (let n = 2; used.has(key); n++) key = `${id}.${n}`;
			used.add(key);
			keys.set(el, key);
		}
		return keys;
	}
	function kindOf(shape) {
		const { el } = shape;
		if (shape.role === "title") return "title";
		if (shape.role === "footer") return "footer";
		if (el.localName === "grpSp") return "group";
		if (el.localName === "pic") {
			if (desc(el, NS.a, "videoFile").length) return "video";
			return desc(el, NS.a, "audioFile").length || desc(el, NS.a, "wavAudioFile").length ? "audio" : "picture";
		}
		if (el.localName === "graphicFrame") {
			const uri = desc(el, NS.a, "graphicData")[0]?.getAttribute("uri") ?? "";
			if (uri.endsWith("/table")) return "table";
			if (uri.endsWith("/chart") || uri.includes("chartex")) return "chart";
			return uri.endsWith("/diagram") ? "diagram" : "object";
		}
		if (el.localName === "sp") return kid(el, NS.p, "txBody") ? "text" : "shape";
		return el.localName === "cxnSp" ? "shape" : "object";
	}
	var lines = (body) => body ? kids(body, NS.a, "p").map((p) => paragraphText(p).trim()).filter(Boolean).join("\n") : "";
	/** What one object says. Null when there is nothing to read, such as a plain line or an empty box. */
	function read(wrapper) {
		const el = unwrapped(wrapper);
		const shape = shapeInfo(el);
		if (["1", "true"].includes(shape.cNvPr?.getAttribute("hidden") ?? "")) return null;
		let kind = kindOf(shape);
		const about = (shape.cNvPr?.getAttribute("descr") ?? "").trim();
		if (shape.cNvPr && isDecorative(shape.cNvPr)) return {
			kind,
			name: shape.name,
			text: "",
			missing: false,
			skipped: true
		};
		let text = about;
		let missing = false;
		if (kind === "group") {
			const inside = kids(el).map((child) => /^(nvGrpSpPr|grpSpPr|extLst)$/.test(child.localName) ? null : read(child)).filter((item) => item && !item.skipped);
			text = [about, ...inside.map((item) => item.text)].filter(Boolean).join("\n");
			missing = !about && inside.some((item) => item.missing);
		} else if (kind === "table") text = [about, ...desc(el, NS.a, "tr").map((row) => kids(row, NS.a, "tc").map((cell) => lines(kid(cell, NS.a, "txBody")).replaceAll("\n", " ")).filter(Boolean).join(", "))].filter(Boolean).join("\n");
		else if (el.localName === "sp") {
			const words = lines(path(el, NS.p, "txBody"));
			if (equations(el).length) {
				text = [words, about].filter(Boolean).join("\n");
				missing = !about;
			} else if (words) text = words;
			else if (about) kind = "shape";
		} else missing = !about && kind !== "shape";
		return text || missing ? {
			kind,
			name: shape.name,
			text,
			missing,
			skipped: false
		} : null;
	}
	function readingList(ctx, slide) {
		const keys = readingKeys(ctx, slide);
		return topLevel(slide.doc).flatMap((el) => {
			const item = read(el);
			return item ? [{
				key: keys.get(el),
				...item
			}] : [];
		});
	}
	/**
	* Puts each slide's objects in the order a person chose in Preview. The file
	* keeps one order for reading and for stacking, so an object with nothing to
	* read (a panel, a background picture) stays behind everything it was behind.
	* Objects that are read go exactly where the person put them; when two that
	* overlap swap places, the change is listed for them to check.
	*/
	function applyChosenOrder(ctx) {
		for (const slide of ctx.pkg.slides) {
			const chosen = ctx.options.readingOrder?.[String(slide.number)] ?? [];
			const skip = ctx.options.readingSkipped?.[String(slide.number)] ?? [];
			if (!chosen.length && !skip.length) continue;
			const keys = readingKeys(ctx, slide);
			const all = topLevel(slide.doc).map((el, index) => {
				const item = read(el);
				const shape = shapeInfo(unwrapped(el));
				const at = chosen.indexOf(keys.get(el));
				const skipped = skip.includes(keys.get(el)) && shape.role !== "title" && !!shape.cNvPr && !item?.skipped;
				return {
					skipped,
					cNvPr: shape.cNvPr,
					el,
					index,
					name: shape.name,
					box: drawnBox(shape, slide),
					read: !!item && !item.skipped && !skipped,
					rank: at >= 0 ? at : shape.role === "title" ? -1 : chosen.length + index
				};
			});
			const overlap = (a, b) => !a.box || !b.box || overlaps(a.box, b.box);
			const waiting = all.filter((e) => e.read).sort((a, b) => a.rank - b.rank);
			const unread = all.filter((e) => !e.read);
			const inFront = new Map(unread.map((u) => [u, all.filter((e) => e.index > u.index && overlap(u, e)).length]));
			const order = chosen.length ? [] : all;
			while (order.length < all.length) {
				const free = unread.filter((u) => inFront.get(u) === 0).pop();
				const next = free ?? waiting.pop();
				if (free) unread.splice(unread.indexOf(free), 1);
				for (const u of unread) if (next.index > u.index && overlap(u, next)) inFront.set(u, inFront.get(u) - 1);
				order.unshift(next);
			}
			const silenced = all.filter((e) => e.skipped);
			const moved = !order.every((e, i) => e.index === i);
			if (!moved && !silenced.length) continue;
			const swapped = order.some((a, i) => order.slice(i + 1).some((b) => a.index > b.index && a.box && b.box && overlap(a, b)));
			const detail = [
				moved ? "Screen readers will read this slide in the order you chose." : "",
				silenced.length ? `Marked as decorative, so screen readers skip it: ${silenced.map((e) => e.name).join(", ")}.` : "",
				swapped ? "Some objects that overlap have swapped places, so check that nothing is hidden." : ""
			].filter(Boolean).join(" ");
			if (ctx.report("reading-order", slide.number, {
				count: 1,
				severity: "fail",
				chosen: true,
				detail,
				reviewed: !swapped || !!ctx.options.reviewed?.includes(`reading-order:${slide.number}`)
			})) {
				const tree = spTree(slide.doc);
				const anchor = kids(tree).find((k) => k.localName === "extLst") ?? null;
				for (const e of silenced) setDecorative(e.cNvPr, true);
				for (const e of order) tree.insertBefore(e.el, anchor);
				ctx.pkg.touch(slide.path);
			}
		}
	}
	// engine/src/slidecopy.ts
	var relsPathOf = (part) => {
		const slash = part.lastIndexOf("/");
		return `${part.slice(0, slash + 1)}_rels/${part.slice(slash + 1)}.rels`;
	};
	var dirOf = (part) => part.slice(0, Math.max(0, part.lastIndexOf("/")));
	function readLinks(part, rels) {
		if (!rels) return [];
		return kids(parseXmlBytes(rels).documentElement).map((el) => {
			const external = el.getAttribute("TargetMode") === "External";
			const target = el.getAttribute("Target") ?? "";
			return {
				type: el.getAttribute("Type") ?? "",
				id: el.getAttribute("Id") ?? "",
				target: external ? target : resolvePath(dirOf(part), target),
				external
			};
		});
	}
	/**
	* Leaves video and sound out of the preview copy. The preview is a still
	* slide, and one lecture video can be larger than all its slides together.
	* A video keeps its poster picture, so the slide looks the same.
	*/
	function dropPlayableMedia(deck, changes, part, slide) {
		const ids = new Set(slide.rels.filter((r) => /\/(video|audio|media)$/.test(r.type)).map((r) => r.id));
		if (!ids.size) return;
		const root = slide.doc.documentElement;
		for (const name of [
			"videoFile",
			"audioFile",
			"quickTimeFile",
			"wavAudioFile"
		]) desc(slide.doc, NS.a, name).forEach(remove);
		for (const ext of desc(slide.doc, NS.p, "ext")) if (kids(ext).some((el) => el.localName === "media")) remove(ext);
		for (const el of kids(root)) {
			const inside = el.localName === "AlternateContent" ? desc(el, NS.p, "transition").concat(desc(el, NS.p, "timing")) : [];
			if (el.localName === "timing" || el.localName === "transition" || inside.length) remove(el);
		}
		const relsPath = relsPathOf(part);
		const relsDoc = parseXmlBytes(deck.get(relsPath));
		for (const el of kids(relsDoc.documentElement)) if (ids.has(el.getAttribute("Id") ?? "")) remove(el);
		changes.set(relsPath, xmlBytes(relsDoc));
	}
	/**
	* A deck that one-slide copies are made from. Moving between slides makes
	* many copies of the same deck, so what they share is read once and kept:
	* the relationships, and the layouts, masters and themes, which a copy never
	* changes.
	*/
	var SlideCopier = class {
		constructor(bytes) {
			_defineProperty(this, "bytes", void 0);
			_defineProperty(this, "deck", void 0);
			_defineProperty(this, "links", /* @__PURE__ */ new Map());
			_defineProperty(this, "templates", /* @__PURE__ */ new Map());
			this.bytes = bytes;
			this.deck = new Zip(bytes);
		}
		linksOf(part) {
			let links = this.links.get(part);
			if (!links) this.links.set(part, links = readLinks(part, this.deck.get(relsPathOf(part))));
			return links;
		}
		template(part) {
			if (!part) return null;
			const kept = this.templates.get(part);
			if (kept) return kept;
			const raw = this.deck.get(part);
			if (!raw) return null;
			const doc = parseXmlBytes(raw);
			this.templates.set(part, doc);
			return doc;
		}
		/** A copy that holds only slide `number` (1-based). */
		copy(number) {
			const { deck } = this;
			const changes = /* @__PURE__ */ new Map();
			/** A part as it is in the copy so far. */
			const current = (part) => changes.get(part) ?? deck.get(part);
			const relationships = (part) => {
				const changed = changes.get(relsPathOf(part));
				return changed ? readLinks(part, changed) : this.linksOf(part);
			};
			const presPath = "ppt/presentation.xml";
			const presBytes = deck.get(presPath);
			if (!presBytes) throw new Error("This file is not a PowerPoint (.pptx) presentation.");
			const pres = parseXmlBytes(presBytes);
			const root = pres.documentElement;
			const list = path(root, NS.p, "sldIdLst");
			if (!list) return this.bytes;
			const presRels = relationships(presPath);
			const ids = kids(list, NS.p, "sldId").filter((el) => {
				const rel = presRels.find((r) => !r.external && r.id === el.getAttributeNS(NS.r, "id"));
				return !!rel && deck.has(rel.target);
			});
			if (number < 1 || number > ids.length) throw new Error(`This presentation has no slide ${number}.`);
			const selected = presRels.find((r) => !r.external && r.id === ids[number - 1].getAttributeNS(NS.r, "id"));
			if (selected && deck.has(selected.target)) {
				const related = (part, type) => part ? relationships(part).find((r) => !r.external && r.type.endsWith("/" + type))?.target ?? null : null;
				const layoutPath = related(selected.target, "slideLayout");
				const masterPath = related(layoutPath, "slideMaster");
				const slide = {
					number,
					path: selected.target,
					doc: parseXmlBytes(deck.get(selected.target)),
					rels: relationships(selected.target),
					layoutPath,
					masterPath,
					layout: this.template(layoutPath),
					master: this.template(masterPath),
					theme: this.template(related(masterPath, "theme")),
					tableStyles: null
				};
				const themed = (which) => slide.theme && kid(desc(slide.theme, NS.a, which + "Font")[0], NS.a, "latin")?.getAttribute("typeface");
				const major = themed("major"), minor = themed("minor");
				for (const { body, shape } of textBodies(slide.doc)) for (const paragraph of kids(body, NS.a, "p")) {
					const pPr = kid(paragraph, NS.a, "pPr");
					const inherited = [pPr, ...levelChain(shape, slide, pres, Number(pPr?.getAttribute("lvl") ?? 0)).map((s) => s.el)].map((el) => path(el, NS.a, "defRPr", "latin")?.getAttribute("typeface")).find(Boolean);
					const ref = path(shape.el, NS.p, "style", "fontRef")?.getAttribute("idx");
					for (const run of runs(paragraph)) {
						const own = path(run, NS.a, "rPr", "latin")?.getAttribute("typeface");
						if (own && !own.startsWith("+")) continue;
						const face = own || inherited || (ref === "major" || !ref && shape.role === "title" ? "+mj-lt" : "+mn-lt");
						const resolved = face === "+mj-lt" ? major : face === "+mn-lt" ? minor : face;
						if (resolved && !resolved.startsWith("+")) setLatinFont(ensureRunProps(run), resolved);
					}
				}
				dropPlayableMedia(deck, changes, selected.target, slide);
				changes.set(selected.target, xmlBytes(slide.doc));
			}
			const dropped = /* @__PURE__ */ new Set();
			const chosen = ids[number - 1];
			for (const el of kids(list, NS.p, "sldId")) {
				if (el === chosen) continue;
				dropped.add(el.getAttributeNS(NS.r, "id") ?? "");
				list.removeChild(el);
			}
			const first = Number(root.getAttribute("firstSlideNum") ?? 1);
			root.setAttribute("firstSlideNum", String((Number.isFinite(first) ? first : 1) + number - 1));
			const shows = path(root, NS.p, "custShowLst");
			if (shows) remove(shows);
			changes.set(presPath, xmlBytes(pres));
			const presRelsPath = relsPathOf(presPath);
			const relsDoc = parseXmlBytes(deck.get(presRelsPath));
			for (const el of kids(relsDoc.documentElement)) if (dropped.has(el.getAttribute("Id") ?? "")) relsDoc.documentElement.removeChild(el);
			changes.set(presRelsPath, xmlBytes(relsDoc));
			const droppedTargets = new Set(presRels.filter((r) => dropped.has(r.id)).map((r) => r.target));
			const keep = /* @__PURE__ */ new Set(["[Content_Types].xml", "_rels/.rels"]);
			const queue = relationships("").filter((r) => !r.external).map((r) => r.target);
			while (queue.length) {
				const part = queue.pop();
				if (keep.has(part) || droppedTargets.has(part) || !deck.has(part)) continue;
				keep.add(part);
				if (deck.has(relsPathOf(part))) keep.add(relsPathOf(part));
				for (const rel of relationships(part)) if (!rel.external && !keep.has(rel.target)) queue.push(rel.target);
			}
			for (const part of keep) {
				const relsPath = relsPathOf(part);
				if (!keep.has(relsPath) || !/\.xml$/.test(part)) continue;
				const links = relationships(part).filter((r) => !r.external && droppedTargets.has(r.target)).map((r) => r.id);
				if (!links.length) continue;
				const relsXml = parseXmlBytes(current(relsPath));
				for (const el of kids(relsXml.documentElement)) if (links.includes(el.getAttribute("Id") ?? "")) relsXml.documentElement.removeChild(el);
				changes.set(relsPath, xmlBytes(relsXml));
				const doc = parseXmlBytes(current(part));
				for (const el of desc(doc, NS.a, "hlinkClick").concat(desc(doc, NS.a, "hlinkMouseOver"))) if (links.includes(el.getAttributeNS(NS.r, "id") ?? "")) el.setAttributeNS(NS.r, "r:id", "");
				changes.set(part, xmlBytes(doc));
			}
			const typesDoc = parseXmlBytes(deck.get("[Content_Types].xml"));
			for (const el of kids(typesDoc.documentElement)) {
				const partName = el.getAttribute("PartName");
				if (el.localName === "Override" && partName && !keep.has(partName.replace(/^\//, ""))) typesDoc.documentElement.removeChild(el);
			}
			changes.set("[Content_Types].xml", xmlBytes(typesDoc));
			return deck.write(() => true, deck.names().filter((name) => keep.has(name)), changes);
		}
	};
	// engine/src/review-notes.ts
	var REL$2 = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
	var CT$2 = "application/vnd.openxmlformats-officedocument.presentationml";
	var AUTHOR = "EverySlide";
	/** The author name used before the app was called EverySlide. */
	var OLD_AUTHOR = "Accessible Slides";
	var hex = (rgb) => rgb.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
	var relative = (fromDir, target) => {
		const from = fromDir.split("/");
		const to = target.split("/");
		while (from.length && to.length && from[0] === to[0]) {
			from.shift();
			to.shift();
		}
		return [...from.map(() => ".."), ...to].join("/");
	};
	function nextFreePath(pkg, pattern) {
		let n = 1;
		while (pkg.has(pattern(n))) n++;
		return pattern(n);
	}
	/** The comment author id for EverySlide, adding the author if needed. */
	function authorId(pkg) {
		let authorsPath = pkg.rels("ppt/presentation.xml").find((r) => r.type.endsWith("/commentAuthors"))?.target;
		let doc = authorsPath ? pkg.xml(authorsPath) : null;
		if (!authorsPath || !doc) {
			authorsPath = "ppt/commentAuthors.xml";
			doc = parseXml(`<p:cmAuthorLst xmlns:a="${NS.a}" xmlns:r="${NS.r}" xmlns:p="${NS.p}"/>`);
			pkg.putXml(authorsPath, doc);
			pkg.addRelationship("ppt/presentation.xml", `${REL$2}/commentAuthors`, "commentAuthors.xml");
			pkg.addContentType(authorsPath, `${CT$2}.commentAuthors+xml`);
		}
		const root = doc.documentElement;
		const authors = kids(root, NS.p, "cmAuthor");
		const ours = authors.find((a) => a.getAttribute("name") === AUTHOR) ?? authors.find((a) => a.getAttribute("name") === OLD_AUTHOR);
		if (ours) {
			ours.setAttribute("name", AUTHOR);
			ours.setAttribute("initials", "ES");
			return ours.getAttribute("id") ?? "0";
		}
		const id = String(authors.reduce((max, a) => Math.max(max, Number(a.getAttribute("id") ?? 0) + 1), 0));
		const el = doc.createElementNS(NS.p, "p:cmAuthor");
		el.setAttribute("id", id);
		el.setAttribute("name", AUTHOR);
		el.setAttribute("initials", "ES");
		el.setAttribute("lastIdx", "0");
		el.setAttribute("clrIdx", String(authors.length));
		root.appendChild(el);
		pkg.touch(authorsPath);
		return id;
	}
	var MODERN = "http://schemas.microsoft.com/office/2018/10/relationships";
	var MODERN_COMMENTS = `${MODERN}/comments`;
	var MODERN_AUTHORS = `${MODERN}/authors`;
	var MODERN_CT = "application/vnd.ms-powerpoint";
	var P188 = "http://schemas.microsoft.com/office/powerpoint/2018/8/main";
	var PC = "http://schemas.microsoft.com/office/powerpoint/2013/main/command";
	var COMMENT_LINK_URI = "{6950BFC3-D8DA-4A85-94F7-54DA5524770B}";
	var MODERN_AUTHOR_ID = "{E5E27511-DE00-4C0A-9A51-0E7E5C0A11E5}";
	/** An id worked out from a seed, such as a comment's slide and words, so the same deck always gives the same file. */
	function commentId(seed) {
		let out = "";
		for (let block = 0; block < 4; block++) {
			let hash = 0x811c9dc5 ^ block * 0x9e3779b1;
			for (let i = 0; i < seed.length; i++) hash = Math.imul(hash ^ seed.charCodeAt(i), 16777619);
			out += (hash >>> 0).toString(16).padStart(8, "0");
		}
		const h = out.toUpperCase();
		return `{${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}}`;
	}
	function modernAuthorId(pkg) {
		let authorsPath = pkg.rels("ppt/presentation.xml").find((r) => r.type === MODERN_AUTHORS)?.target;
		let doc = authorsPath ? pkg.xml(authorsPath) : null;
		if (!authorsPath || !doc) {
			authorsPath = nextFreePath(pkg, (n) => `ppt/authors${n === 1 ? "" : n}.xml`);
			doc = parseXml(`<p188:authorLst xmlns:p188="${P188}"/>`);
			pkg.putXml(authorsPath, doc);
			pkg.addRelationship("ppt/presentation.xml", MODERN_AUTHORS, relative("ppt", authorsPath));
			pkg.addContentType(authorsPath, `${MODERN_CT}.authors+xml`);
		}
		const root = doc.documentElement;
		const ours = kids(root, P188, "author").find((a) => a.getAttribute("name") === AUTHOR || a.getAttribute("name") === OLD_AUTHOR);
		if (ours) return ours.getAttribute("id") ?? MODERN_AUTHOR_ID;
		root.appendChild(make(doc, P188, "p188:author", {
			id: MODERN_AUTHOR_ID,
			name: AUTHOR,
			initials: "ES",
			userId: AUTHOR,
			providerId: "None"
		}));
		pkg.touch(authorsPath);
		return MODERN_AUTHOR_ID;
	}
	function addModernComment(pkg, slide, text, date, existing) {
		const author = modernAuthorId(pkg);
		let commentsPath = existing;
		let doc = commentsPath ? pkg.xml(commentsPath) : null;
		const words = (cm) => desc(cm, NS.a, "t").map((t) => t.textContent ?? "").join("");
		if (doc && kids(doc.documentElement, P188, "cm").some((cm) => cm.getAttribute("authorId") === author && words(cm) === text)) return;
		if (!commentsPath || !doc) {
			commentsPath = nextFreePath(pkg, (n) => `ppt/comments/modernComment_${n}.xml`);
			doc = parseXml(`<p188:cmLst xmlns:a="${NS.a}" xmlns:r="${NS.r}" xmlns:p188="${P188}"/>`);
			pkg.putXml(commentsPath, doc);
			const id = pkg.addRelationship(slide.path, MODERN_COMMENTS, relative("ppt/slides", commentsPath));
			pkg.addContentType(commentsPath, `${MODERN_CT}.comments+xml`);
			removeCommentLink(slide.doc);
			const root = slide.doc.documentElement;
			const extLst = kid(root, NS.p, "extLst") ?? insertOrdered(root, make(slide.doc, NS.p, "p:extLst"), [
				"cSld",
				"clrMapOvr",
				"transition",
				"timing",
				"extLst"
			]);
			const ext = make(slide.doc, NS.p, "p:ext", { uri: COMMENT_LINK_URI });
			const link = make(slide.doc, P188, "p188:commentRel");
			link.setAttributeNS(NS.r, "r:id", id);
			ext.appendChild(link);
			extLst.appendChild(ext);
			pkg.touch(slide.path);
		}
		const list = path(pkg.xml("ppt/presentation.xml")?.documentElement, NS.p, "sldIdLst");
		const rel = pkg.rels("ppt/presentation.xml").find((r) => r.target === slide.path)?.id;
		const sldId = (list ? kids(list, NS.p, "sldId") : []).find((el) => el.getAttributeNS(NS.r, "id") === rel)?.getAttribute("id") ?? "0";
		const cSld = path(slide.doc.documentElement, NS.p, "cSld");
		const cId = (cSld ? desc(cSld, NS.p14, "creationId") : [])[0]?.getAttribute("val") ?? "0";
		const count = kids(doc.documentElement, P188, "cm").length;
		const cm = parseXml(`<p188:cm xmlns:p188="${P188}" xmlns:a="${NS.a}" id="${commentId(`${slide.path} ${count} ${text}`)}" authorId="${author}" created="${escapeXml(date)}"><pc:sldMkLst xmlns:pc="${PC}"><pc:docMk/><pc:sldMk cId="${escapeXml(cId)}" sldId="${escapeXml(sldId)}"/></pc:sldMkLst><p188:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="${ENGINE_TEXT_LANGUAGE}"/><a:t>${escapeXml(text)}</a:t></a:r></a:p></p188:txBody></p188:cm>`).documentElement;
		doc.documentElement.appendChild(doc.importNode(cm, true));
		pkg.touch(commentsPath);
	}
	/** Takes out a slide's link to its comments part, for a copy that has none. */
	function removeCommentLink(doc) {
		const extLst = kid(doc.documentElement, NS.p, "extLst");
		if (!extLst) return;
		for (const ext of kids(extLst, NS.p, "ext")) if (ext.getAttribute("uri") === COMMENT_LINK_URI) remove(ext);
		if (!kids(extLst).length) remove(extLst);
	}
	/** Adds a comment to a slide, visible in PowerPoint's and Keynote's comment panes. */
	function addSlideComment(pkg, slide, text, date) {
		const existing = pkg.rels(slide.path).find((r) => r.type.endsWith("/comments"));
		if (existing ? existing.type === MODERN_COMMENTS : pkg.rels("ppt/presentation.xml").some((r) => r.type === MODERN_AUTHORS)) {
			addModernComment(pkg, slide, text, date, existing?.target);
			return;
		}
		const existingPath = pkg.rels(slide.path).find((r) => r.type.endsWith("/comments"))?.target;
		const existingDoc = existingPath ? pkg.xml(existingPath) : null;
		if (existingDoc?.documentElement) {
			const authorsAt = pkg.rels("ppt/presentation.xml").find((r) => r.type.endsWith("/commentAuthors"))?.target;
			const ours = authorsAt ? kids(pkg.xml(authorsAt)?.documentElement ?? existingDoc.documentElement, NS.p, "cmAuthor").find((a) => a.getAttribute("name") === AUTHOR)?.getAttribute("id") : void 0;
			if (ours !== void 0 && kids(existingDoc.documentElement, NS.p, "cm").some((cm) => cm.getAttribute("authorId") === ours && kid(cm, NS.p, "text")?.textContent === text)) return;
		}
		const author = authorId(pkg);
		const authorsPath = pkg.rels("ppt/presentation.xml").find((r) => r.type.endsWith("/commentAuthors")).target;
		const authorEl = kids(pkg.xml(authorsPath).documentElement, NS.p, "cmAuthor").find((a) => a.getAttribute("id") === author);
		const idx = Number(authorEl.getAttribute("lastIdx") ?? 0) + 1;
		authorEl.setAttribute("lastIdx", String(idx));
		pkg.touch(authorsPath);
		let commentsPath = pkg.rels(slide.path).find((r) => r.type.endsWith("/comments"))?.target;
		let doc = commentsPath ? pkg.xml(commentsPath) : null;
		if (!commentsPath || !doc) {
			commentsPath = nextFreePath(pkg, (n) => `ppt/comments/comment${n}.xml`);
			doc = parseXml(`<p:cmLst xmlns:a="${NS.a}" xmlns:r="${NS.r}" xmlns:p="${NS.p}"/>`);
			pkg.putXml(commentsPath, doc);
			pkg.addRelationship(slide.path, `${REL$2}/comments`, relative("ppt/slides", commentsPath));
			pkg.addContentType(commentsPath, `${CT$2}.comments+xml`);
		}
		const cm = doc.createElementNS(NS.p, "p:cm");
		cm.setAttribute("authorId", author);
		cm.setAttribute("dt", date);
		cm.setAttribute("idx", String(idx));
		const pos = doc.createElementNS(NS.p, "p:pos");
		pos.setAttribute("x", "10");
		pos.setAttribute("y", "10");
		const body = doc.createElementNS(NS.p, "p:text");
		body.appendChild(doc.createTextNode(text));
		cm.appendChild(pos);
		cm.appendChild(body);
		doc.documentElement.appendChild(cm);
		pkg.touch(commentsPath);
	}
	function listNumbers(numbers) {
		if (numbers.length === 1) return String(numbers[0]);
		return `${numbers.slice(0, -1).join(", ")} and ${numbers[numbers.length - 1]}`;
	}
	/** The layout for the review slide: Title and Content if the deck has one. */
	function reviewLayout(pkg) {
		const first = pkg.slides[0];
		if (!first?.masterPath) return first?.layoutPath ?? null;
		for (const rel of pkg.rels(first.masterPath)) {
			if (!rel.type.endsWith("/slideLayout")) continue;
			if (pkg.xml(rel.target)?.documentElement?.getAttribute("type") === "obj") return rel.target;
		}
		return first.layoutPath;
	}
	var REVIEW_SLIDE_NAME = "Slides to review";
	/** A "Slides to review" slide this tool added on an earlier run, if the deck still has one. */
	function existingReviewSlide(pkg) {
		return pkg.slides.find(isReviewSlide);
	}
	/** True for a "Slides to review" slide this tool added on an earlier run. */
	function isReviewSlide(slide) {
		if (path(slide.doc.documentElement, NS.p, "cSld")?.getAttribute("name") !== REVIEW_SLIDE_NAME) return false;
		const text = slide.doc.documentElement?.textContent ?? "";
		return text.includes("a comment from EverySlide") || text.includes("a comment from Accessible Slides");
	}
	/** Name of the overview slide this tool adds (p:cSld name). */
	var OVERVIEW_SLIDE_NAME = "In this presentation (EverySlide)";
	/** True for an overview slide this tool added on an earlier run. */
	function isOverviewSlide(slide) {
		return path(slide.doc.documentElement, NS.p, "cSld")?.getAttribute("name") === OVERVIEW_SLIDE_NAME;
	}
	/** True for a slide the tool itself wrote (review or overview), which checks leave alone. */
	function isAddedSlide(slide) {
		return isReviewSlide(slide) || isOverviewSlide(slide);
	}
	/**
	* Inserts a "Slides to review" slide at the start of the deck and returns 1,
	* or 0 when no slide was added. `slides` are numbers in the original deck;
	* the slide shows their new numbers, one higher. If the deck already has a
	* review slide from an earlier run, that slide is updated instead, so running
	* the engine on its own output never adds a second one; the numbers are then
	* already right. The slide has its own plain background and dark text, so it
	* always meets contrast whatever the template looks like.
	*/
	function addReviewSlide(pkg, slides, settings, addedBefore = 0) {
		const layoutPath = reviewLayout(pkg);
		const presDoc = pkg.xml("ppt/presentation.xml");
		const list = path(presDoc?.documentElement, NS.p, "sldIdLst");
		if (!layoutPath || !presDoc || !list) return 0;
		const reuse = existingReviewSlide(pkg);
		const width = pkg.slideWidth;
		const height = pkg.slideHeight;
		const points = (pt) => Math.round(pt * 100 * pkg.scale);
		const size = points(Math.max(24, settings.minimumPointSize));
		const run = (text, sz, bold = false) => `<a:r><a:rPr lang="${ENGINE_TEXT_LANGUAGE}" sz="${sz}"${bold ? " b=\"1\"" : ""} dirty="0"><a:solidFill><a:srgbClr val="${hex(DARK_TEXT)}"/></a:solidFill><a:latin typeface="${escapeXml(settings.font)}"/></a:rPr><a:t>${escapeXml(text)}</a:t></a:r>`;
		const para = (text, sz, bold = false) => `<a:p><a:pPr marL="0" indent="0" algn="l"><a:lnSpc><a:spcPct val="${wantedSpacing(lineHeight(settings.font)) * 1e3}"/></a:lnSpc><a:spcBef><a:spcPts val="${points(6)}"/></a:spcBef><a:buNone/></a:pPr>${run(text, sz, bold)}</a:p>`;
		const box = (x, y, cx, cy) => `<a:xfrm><a:off x="${Math.round(x)}" y="${Math.round(y)}"/><a:ext cx="${Math.round(cx)}" cy="${Math.round(cy)}"/></a:xfrm>`;
		const newNumbers = slides.map((n) => n + (reuse ? 0 : 1) + addedBefore);
		const label = newNumbers.length === 1 ? "Slide" : "Slides";
		const xml = `<p:sld xmlns:a="${NS.a}" xmlns:r="${NS.r}" xmlns:p="${NS.p}" showMasterSp="0"><p:cSld name="${REVIEW_SLIDE_NAME}"><p:bg><p:bgPr><a:solidFill><a:srgbClr val="${hex(SOFT_BACKGROUND)}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/><p:sp><p:nvSpPr><p:cNvPr id="2" name="Title 1"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr>${box(width * .06, height * .05, width * .88, height * .16)}</p:spPr><p:txBody><a:bodyPr anchor="b"><a:normAutofit/></a:bodyPr><a:lstStyle/>${para("Slides to review", points(40), true)}</p:txBody></p:sp><p:sp><p:nvSpPr><p:cNvPr id="3" name="Content 2"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph idx="1"/></p:nvPr></p:nvSpPr><p:spPr>${box(width * .06, height * .24, width * .88, height * .72)}</p:spPr><p:txBody><a:bodyPr anchor="t"/><a:lstStyle/>` + para(`${label} ${listNumbers(newNumbers)} ${newNumbers.length === 1 ? "has" : "have"} a comment from EverySlide.`, size, true) + para("Larger text or 1.5 line spacing would not fit, so that text was left as it was.", size) + para("Read each comment and decide whether to split the content over more slides.", size) + para("Delete this slide when you have finished.", size) + `</p:txBody></p:sp></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
		if (reuse) {
			pkg.putXml(reuse.path, parseXml(xml));
			return 0;
		}
		return insertSlideAtStart(pkg, xml, layoutPath) ? 1 : 0;
	}
	/** Adds a new slide (its XML as a string) as the first slide of the deck. */
	function insertSlideAtStart(pkg, xml, layoutPath) {
		const presDoc = pkg.xml("ppt/presentation.xml");
		const list = path(presDoc?.documentElement, NS.p, "sldIdLst");
		if (!presDoc || !list) return false;
		const slidePath = nextFreePath(pkg, (n) => `ppt/slides/slide${n}.xml`);
		pkg.putXml(slidePath, parseXml(xml));
		pkg.addRelationship(slidePath, `${REL$2}/slideLayout`, relative("ppt/slides", layoutPath));
		pkg.addContentType(slidePath, `${CT$2}.slide+xml`);
		const rid = pkg.addRelationship("ppt/presentation.xml", `${REL$2}/slide`, relative("ppt", slidePath));
		const id = nextSlideId(list);
		const sldId = presDoc.createElementNS(NS.p, "p:sldId");
		sldId.setAttribute("id", String(id));
		sldId.setAttributeNS(NS.r, "r:id", rid);
		list.insertBefore(sldId, list.firstChild);
		const section = desc(presDoc, NS.p14, "section")[0];
		const sectionIds = section ? kid(section, NS.p14, "sldIdLst") : null;
		if (sectionIds) {
			const entry = presDoc.createElementNS(NS.p14, "p14:sldId");
			entry.setAttribute("id", String(id));
			sectionIds.insertBefore(entry, sectionIds.firstChild);
		}
		pkg.touch("ppt/presentation.xml");
		return true;
	}
	/**
	* Inserts an "In this presentation" slide at the start listing `entries`
	* (section names or titles, in the deck's own words and language). Returns 1
	* when added. `numbered` adds "Slide 1 of N" in the same style as the other
	* slide numbers. Like the review slide, it has its own plain background and
	* dark text, so it meets contrast whatever the template.
	*/
	function addOverviewSlide(pkg, entries, settings, lang, numbered) {
		const layoutPath = reviewLayout(pkg);
		if (!layoutPath) return 0;
		const width = pkg.slideWidth;
		const height = pkg.slideHeight;
		const points = (pt) => Math.round(pt * 100 * pkg.scale);
		const size = points(Math.max(24, settings.minimumPointSize));
		const inch = 914400 * pkg.scale;
		const rPr = (sz, language, bold = false) => `<a:rPr lang="${escapeXml(language)}" sz="${sz}"${bold ? " b=\"1\"" : ""} dirty="0"><a:solidFill><a:srgbClr val="${hex(DARK_TEXT)}"/></a:solidFill><a:latin typeface="${escapeXml(settings.font)}"/></a:rPr>`;
		const box = (x, y, cx, cy) => `<a:xfrm><a:off x="${Math.round(x)}" y="${Math.round(y)}"/><a:ext cx="${Math.round(cx)}" cy="${Math.round(cy)}"/></a:xfrm>`;
		const item = (text) => `<a:p><a:pPr marL="${points(36) * 127}" indent="-${points(36) * 127}" algn="l"><a:lnSpc><a:spcPct val="${wantedSpacing(lineHeight(settings.font)) * 1e3}"/></a:lnSpc><a:spcBef><a:spcPts val="${points(6)}"/></a:spcBef><a:buFont typeface="Arial"/><a:buChar char="•"/></a:pPr><a:r>${rPr(size, lang)}<a:t>${escapeXml([...text].length > 70 ? `${[...text].slice(0, 70).join("").trimEnd()}…` : text)}</a:t></a:r></a:p>`;
		const number = numbered ? `<p:sp><p:nvSpPr><p:cNvPr id="4" name="${ADDED_SLIDE_NUMBER}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${box(width - 2.8 * inch, height - .6 * inch, 2.6 * inch, .5 * inch)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="none" anchor="b"/><a:lstStyle/><a:p><a:pPr algn="r"/><a:r>${rPr(points(18), ENGINE_TEXT_LANGUAGE)}<a:t>Slide 1 of ${numbered.total}</a:t></a:r></a:p></p:txBody></p:sp>` : "";
		return insertSlideAtStart(pkg, `<p:sld xmlns:a="${NS.a}" xmlns:r="${NS.r}" xmlns:p="${NS.p}" showMasterSp="0"><p:cSld name="${escapeXml("In this presentation (EverySlide)")}"><p:bg><p:bgPr><a:solidFill><a:srgbClr val="${hex(SOFT_BACKGROUND)}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/><p:sp><p:nvSpPr><p:cNvPr id="2" name="Title 1"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr>${box(width * .06, height * .05, width * .88, height * .16)}</p:spPr><p:txBody><a:bodyPr anchor="b"><a:normAutofit/></a:bodyPr><a:lstStyle/><a:p><a:pPr marL="0" indent="0" algn="l"><a:buNone/></a:pPr><a:r>${rPr(points(40), "en-GB", true)}<a:t>In this presentation</a:t></a:r></a:p></p:txBody></p:sp><p:sp><p:nvSpPr><p:cNvPr id="3" name="Content 2"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph idx="1"/></p:nvPr></p:nvSpPr><p:spPr>${box(width * .06, height * .24, width * .88, height * .66)}</p:spPr><p:txBody><a:bodyPr anchor="t"><a:normAutofit/></a:bodyPr><a:lstStyle/>` + entries.map(item).join("") + `</p:txBody></p:sp>${number}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`, layoutPath) ? 1 : 0;
	}
	// engine/src/animations.ts
	/**
	* Removes a time node, then any list it leaves empty, working up the tree.
	* If the whole animation timing ends up empty, it is removed.
	*/
	function removeTimeNode(node) {
		let current = node;
		for (;;) {
			const list = current.parentNode;
			remove(current);
			if (!list || kids(list).length > 0) return;
			if (list.localName === "tnLst") {
				const timing = list.parentNode;
				if (timing?.localName === "timing") remove(timing);
				return;
			}
			const cTn = list.parentNode;
			const owner = cTn?.parentNode;
			if (!cTn || !owner || owner.localName === "timing") {
				remove(list);
				return;
			}
			current = owner;
		}
	}
	/** True when the timing animates single paragraphs of the shape. */
	function animatesParagraphs(timing, shapeId) {
		return !!timing && targets(timing, shapeId).some((t) => path(t, NS.p, "txEl", "pRg"));
	}
	var targets = (timing, shapeId) => desc(timing, NS.p, "spTgt").filter((t) => t.getAttribute("spid") === String(shapeId));
	/** The whole effect (one entry in PowerPoint's Animation pane) a target belongs to, else its one behaviour. */
	function effectOf(target) {
		let behaviour = null;
		for (let node = target.parentNode; node && node.localName !== "timing"; node = node.parentNode) {
			if (!behaviour && node.parentNode?.localName === "childTnLst") behaviour = node;
			if (node.localName === "par" && /^(click|with|after)Effect$/.test(kid(node, NS.p, "cTn")?.getAttribute("nodeType") ?? "")) return node;
		}
		return behaviour;
	}
	/**
	* Updates the animations of a shape's paragraphs. `now` gives, for each old
	* position, the positions its text is at now: none when it has gone from this
	* slide, several when it became several paragraphs. Effects left with no
	* paragraph are removed, so no click does nothing. Returns false when no
	* animation is left at all.
	*/
	function moveParagraphAnimations(timing, shapeId, now) {
		for (const target of targets(timing, shapeId)) {
			const range = path(target, NS.p, "txEl", "pRg");
			if (!range) continue;
			const start = Number(range.getAttribute("st") ?? 0);
			const end = Number(range.getAttribute("end") ?? start);
			const places = now.slice(start, end + 1).flat();
			if (places.length) {
				range.setAttribute("st", String(Math.min(...places)));
				range.setAttribute("end", String(Math.max(...places)));
				continue;
			}
			const effect = effectOf(target);
			if (effect?.parentNode) removeTimeNode(effect);
		}
		if (!targets(timing, shapeId).length) {
			const builds = kid(timing, NS.p, "bldLst");
			if (builds) {
				for (const build of kids(builds)) if (build.getAttribute("spid") === String(shapeId)) remove(build);
				if (!kids(builds).length) remove(builds);
			}
		}
		return kids(kid(timing, NS.p, "tnLst") ?? timing).length > 0;
	}
	// engine/src/split.ts
	var REL$1 = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
	var CT$1 = "application/vnd.openxmlformats-officedocument.presentationml";
	/** Relationship types a copied slide can share with the slide it copies (a "slide" one is a link to another slide). */
	var SHAREABLE = /\/(slide|slideLayout|image|hyperlink|media|audio|video)$/;
	/** Relationship types that belong to one slide and are not copied. */
	var NOT_COPIED = /\/(notesSlide|comments)$/;
	var level = (paragraph) => Number(kid(paragraph, NS.a, "pPr")?.getAttribute("lvl") ?? 0);
	var hasText = (paragraph) => paragraphText(paragraph).trim() !== "";
	/**
	* The paragraphs of a text box in groups: each group is a level 1 paragraph
	* with the deeper paragraphs and empty paragraphs that follow it. Paragraphs
	* before the first level 1 paragraph join the first group.
	*/
	function bulletGroups(body) {
		const groups = [];
		for (const paragraph of kids(body, NS.a, "p")) if (level(paragraph) === 0 && hasText(paragraph) && groups.length && groups[groups.length - 1].some(hasText)) groups.push([paragraph]);
		else if (groups.length) groups[groups.length - 1].push(paragraph);
		else groups.push([paragraph]);
		return groups;
	}
	/** A group's paragraphs without the empty paragraphs at its end. */
	var trimmed = (group) => {
		const out = [...group];
		while (out.length > 1 && !hasText(out[out.length - 1])) out.pop();
		return out;
	};
	/** A copy of `body` holding only `paragraphs` (copied). */
	function bodyWith(body, paragraphs) {
		const copy = body.cloneNode(false);
		for (const child of kids(body)) if (child.localName !== "p") copy.appendChild(child.cloneNode(true));
		for (const paragraph of paragraphs) copy.appendChild(paragraph.cloneNode(true));
		return copy;
	}
	/**
	* Works out how to share a text box's bullets between this slide and new
	* slides after it, so that no text runs below `limit` (EMU of height the box
	* may take). Null when the text has fewer than two level 1 bullets, or one
	* paragraph on its own is too long for a slide.
	*/
	function planSplit(body, limit, heightOf) {
		const bullets = bulletGroups(body).filter((g) => g.some(hasText));
		if (bullets.length < 2) return null;
		const groups = [];
		for (const group of bullets) {
			if (heightOf(bodyWith(body, trimmed(group))) <= limit) {
				groups.push(group);
				continue;
			}
			for (const paragraph of group) if (groups.length && groups[groups.length - 1] !== void 0 && !hasText(paragraph)) groups[groups.length - 1].push(paragraph);
			else groups.push([paragraph]);
		}
		const pages = [];
		const heights = [];
		let current = [];
		let currentHeight = 0;
		for (const group of groups) {
			const tryGroups = [...current, group];
			const height = heightOf(bodyWith(body, trimmed(tryGroups.flat())));
			if (height <= limit) {
				current = tryGroups;
				currentHeight = height;
				continue;
			}
			if (!current.length) return null;
			pages.push(current);
			heights.push(currentHeight);
			current = [group];
			currentHeight = heightOf(bodyWith(body, trimmed(group)));
			if (currentHeight > limit) return null;
		}
		if (current.length) {
			pages.push(current);
			heights.push(currentHeight);
		}
		if (pages.length < 2) return null;
		const last = pages.length - 1;
		if (pages[last].length === 1 && pages[last - 1].length > 2) {
			const fuller = [pages[last - 1].at(-1), ...pages[last]];
			const height = heightOf(bodyWith(body, trimmed(fuller.flat())));
			if (height <= limit) {
				pages[last - 1] = pages[last - 1].slice(0, -1);
				pages[last] = fuller;
				heights[last - 1] = heightOf(bodyWith(body, trimmed(pages[last - 1].flat())));
				heights[last] = height;
			}
		}
		return {
			pages: pages.map((page) => trimmed(page.flat())),
			heights
		};
	}
	/** True when the slide can be copied: it uses nothing that a copy could not share. */
	function canCopySlide(slide) {
		return slide.rels.every((r) => r.external || SHAREABLE.test(r.type) || NOT_COPIED.test(r.type));
	}
	/** Keeps only the first page's paragraphs in the slide's own text box. */
	function applyFirstPage(plan) {
		const body = path(plan.shape.el, NS.p, "txBody");
		if (!body) return;
		const timing = kid(plan.slide.doc.documentElement, NS.p, "timing");
		if (animatesParagraphs(timing, plan.shape.id)) {
			const before = kids(body, NS.a, "p");
			plan.timings = plan.pages.map((page) => {
				const copy = timing.cloneNode(true);
				const now = before.map((p) => page.includes(p) ? [page.indexOf(p)] : []);
				return moveParagraphAnimations(copy, plan.shape.id, now) ? copy : null;
			});
			setTiming(plan.slide.doc, plan.timings[0]);
		}
		const keep = new Set(plan.pages[0]);
		for (const paragraph of kids(body, NS.a, "p")) if (!keep.has(paragraph)) remove(paragraph);
		if (plan.heights[0] > plan.box.cy) setShapeBox(plan.shape, {
			...plan.box,
			cy: plan.heights[0]
		});
	}
	/** Replaces a slide's animations. */
	function setTiming(doc, timing) {
		const root = doc.documentElement;
		const old = kid(root, NS.p, "timing");
		if (old) remove(old);
		if (timing) root.insertBefore(doc.importNode(timing, true), kid(root, NS.p, "extLst"));
	}
	/** How a paragraph is numbered (its own setting or an inherited one), or null when it is not. */
	function autoNumber(shape, slide, presentation, paragraph) {
		const pPr = kid(paragraph, NS.a, "pPr");
		for (const el of [pPr, ...levelChain(shape, slide, presentation, level(paragraph)).map((s) => s.el)]) {
			const kind = el && kids(el, NS.a).find((k) => [
				"buNone",
				"buAutoNum",
				"buChar",
				"buBlip"
			].includes(k.localName ?? ""));
			if (kind) return kind.localName === "buAutoNum" ? kind : null;
		}
		return null;
	}
	/**
	* PowerPoint numbers each text box from the start, so a numbered list that
	* continues on a new slide is told which number to carry on from. Every point
	* of the list gets the same start, as PowerPoint itself writes it. `pages`
	* holds the paragraphs as they were; `copies` the same paragraphs of `page`
	* on the new slide.
	*/
	function continueNumbers(plan, page, copies, presentation) {
		const lists = /* @__PURE__ */ new Map();
		const first = plan.pages.slice(0, page).reduce((n, p) => n + p.length, 0);
		plan.pages.slice(0, page + 1).flat().forEach((paragraph, index) => {
			var _list;
			if (!hasText(paragraph)) return;
			const lvl = level(paragraph);
			for (const deeper of [...lists.keys()]) if (deeper > lvl) lists.delete(deeper);
			const auto = autoNumber(plan.shape, plan.slide, presentation, paragraph);
			if (!auto) {
				lists.delete(lvl);
				return;
			}
			const startAt = Number(auto.getAttribute("startAt") ?? 1);
			const kind = `${auto.getAttribute("type")} ${startAt}`;
			let list = lists.get(lvl);
			if (list?.kind !== kind) {
				list = {
					kind,
					count: 0,
					startAt,
					from: null
				};
				lists.set(lvl, list);
			}
			const number = list.startAt + list.count++;
			const copy = copies[index - first];
			if (index < first || !copy) return;
			(_list = list).from ?? (_list.from = number);
			if (list.from === startAt) return;
			const pPr = ensureParagraphProps(copy);
			let own = kid(pPr, NS.a, "buAutoNum");
			if (!own) own = insertOrdered(pPr, copy.ownerDocument.importNode(auto, true), PPR_ORDER);
			own.setAttribute("startAt", String(list.from));
		});
	}
	/** Index of a shape among all shapes of its slide, to find it again in a copy. */
	var shapeIndex = (doc, el) => shapes(doc, { intoGroups: true }).findIndex((s) => s.el === el);
	/**
	* Adds the new slides of every plan to the deck, each straight after the
	* slide it continues, and returns how many slides follow each original slide
	* (by original slide number). Call after every other change to the slides,
	* as the copies are made from the slides as they are then.
	*/
	function insertContinuations(pkg, plans, titleLanguage) {
		const added = /* @__PURE__ */ new Map();
		const copies = [];
		const presDoc = pkg.xml("ppt/presentation.xml");
		const list = path(presDoc?.documentElement, NS.p, "sldIdLst");
		if (!presDoc || !list) return {
			added,
			copies
		};
		const presRels = pkg.rels("ppt/presentation.xml");
		for (const plan of plans) {
			const { slide } = plan;
			const sldId = kids(list, NS.p, "sldId").find((el) => presRels.find((r) => r.id === el.getAttributeNS(NS.r, "id"))?.target === slide.path);
			if (!sldId) continue;
			const index = shapeIndex(slide.doc, plan.shape.el);
			let after = sldId;
			const total = plan.pages.length;
			for (let page = 1; page < total; page++) {
				const doc = parseXml(serializeXml(slide.doc));
				const shape = shapes(doc, { intoGroups: true })[index];
				const body = shape ? path(shape.el, NS.p, "txBody") : null;
				if (!shape || !body) break;
				for (const paragraph of kids(body, NS.a, "p")) remove(paragraph);
				const moved = plan.pages[page].map((paragraph) => body.appendChild(doc.importNode(paragraph, true)));
				continueNumbers(plan, page, moved, presDoc);
				removeCommentLink(doc);
				if (plan.timings) setTiming(doc, plan.timings[page]);
				setShapeBox(shape, {
					...plan.box,
					cy: Math.max(plan.box.cy, plan.heights[page])
				});
				markContinued(doc, page + 1, total, titleLanguage);
				const { sldId: next, path: copyPath } = addSlideAfter(pkg, presDoc, list, after, doc, slide);
				after = next;
				copies.push({
					source: slide,
					doc,
					path: copyPath
				});
				added.set(slide.number, (added.get(slide.number) ?? 0) + 1);
			}
		}
		return {
			added,
			copies
		};
	}
	/** Every slide part in the order the deck shows them. */
	function finalSlideOrder(pkg) {
		const list = path(pkg.xml("ppt/presentation.xml")?.documentElement, NS.p, "sldIdLst");
		const rels = pkg.rels("ppt/presentation.xml");
		return list ? kids(list, NS.p, "sldId").map((el) => rels.find((r) => r.id === el.getAttributeNS(NS.r, "id"))?.target ?? "").filter(Boolean) : [];
	}
	/** Adds " (continued)" to the copy's title, or " (continued, 2 of 3)" when the slide was split more than once. */
	function markContinued(doc, page, total, language) {
		const title = textBodies(doc).find(({ shape }) => shape.role === "title");
		const paragraphs = title ? kids(title.body, NS.a, "p").filter((p) => paragraphText(p).trim()) : [];
		const last = paragraphs[paragraphs.length - 1];
		if (!last) return;
		const runs = kids(last, NS.a).filter((k) => k.localName === "r");
		const lastRun = runs[runs.length - 1];
		if (!lastRun) return;
		const run = lastRun.cloneNode(true);
		ensureRunProps(run).setAttribute("lang", language);
		const t = kid(run, NS.a, "t");
		if (!t) return;
		t.textContent = continuedLabel(page, total);
		last.insertBefore(run, lastRun.nextSibling);
	}
	/** Saves `doc` as a new slide after the slide `after` in the slide list, with the same relationships as `source` (less its notes and comments). */
	function addSlideAfter(pkg, presDoc, list, after, doc, source) {
		const slidePath = nextFreePath(pkg, (n) => `ppt/slides/slide${n}.xml`);
		pkg.putXml(slidePath, doc);
		pkg.addContentType(slidePath, `${CT$1}.slide+xml`);
		const slash = source.path.lastIndexOf("/");
		const sourceRels = pkg.xml(`${source.path.slice(0, slash)}/_rels/${source.path.slice(slash + 1)}.rels`);
		if (sourceRels?.documentElement) {
			const rels = parseXml(serializeXml(sourceRels));
			for (const rel of kids(rels.documentElement, NS.rel, "Relationship")) if (NOT_COPIED.test(rel.getAttribute("Type") ?? "")) remove(rel);
			pkg.putXml(`ppt/slides/_rels/${slidePath.slice(11)}.rels`, rels);
		}
		const rid = pkg.addRelationship("ppt/presentation.xml", `${REL$1}/slide`, relative("ppt", slidePath));
		const id = nextSlideId(list);
		const sldId = presDoc.createElementNS(NS.p, "p:sldId");
		sldId.setAttribute("id", String(id));
		sldId.setAttributeNS(NS.r, "r:id", rid);
		list.insertBefore(sldId, after.nextSibling);
		const previous = after.getAttribute("id");
		for (const entry of desc(presDoc, NS.p14, "sldId")) {
			if (entry.getAttribute("id") !== previous) continue;
			const added = presDoc.createElementNS(NS.p14, "p14:sldId");
			added.setAttribute("id", String(id));
			entry.parentNode.insertBefore(added, entry.nextSibling);
		}
		pkg.touch("ppt/presentation.xml");
		return {
			sldId,
			path: slidePath
		};
	}
	/**
	* Renumbers the "Slide N of T" text EverySlide adds, after new slides were
	* inserted. `slidePaths` is every slide in its final order, without the
	* review slide; `shift` counts an overview slide that will go first.
	*/
	function renumberAddedSlideNumbers(pkg, slidePaths, shift) {
		const total = slidePaths.length + shift;
		slidePaths.forEach((slidePath, index) => {
			const doc = pkg.xml(slidePath);
			if (!doc) return;
			for (const shape of shapes(doc)) {
				if (shape.name !== "Slide number (EverySlide)") continue;
				const t = desc(shape.el, NS.a, "t")[0];
				if (!t || !/^Slide \d+ of \d+$/.test(t.textContent ?? "")) continue;
				t.textContent = `Slide ${index + 1 + shift} of ${total}`;
				pkg.touch(slidePath);
			}
		});
	}
	/**
	* Writes the text sizes and line spacing that PowerPoint's "shrink text on
	* overflow" would use into the text itself, and removes the stored scale, so
	* every viewer draws the text at the same size. `slide` gives the layout,
	* master and theme the sizes are inherited from; `doc` may be a copy of it.
	*/
	function writeOutAutofit(slide, doc, presentation) {
		let changed = false;
		const view = {
			...slide,
			doc
		};
		for (const { body, shape } of textBodies(doc)) {
			const sizes = writeOutSizes(body, shape, view, presentation);
			const spacing = writeOutSpacing(body, shape, view, presentation);
			changed || (changed = sizes || spacing);
		}
		return changed;
	}
	/** Everything in a paragraph with a text size: its runs, fields, line breaks and the mark at its end. */
	function sizedParts(paragraph) {
		return kids(paragraph, NS.a).filter((k) => [
			"r",
			"fld",
			"br",
			"endParaRPr"
		].includes(k.localName ?? ""));
	}
	/** The element that holds the text size of one of the `sizedParts`. */
	var sizeHolder = (part) => part.localName === "endParaRPr" ? part : kid(part, NS.a, "rPr");
	/** Writes the scaled text sizes of one text box into its text, and removes the scale. */
	function writeOutSizes(body, shape, slide, presentation) {
		const autofit = path(body, NS.a, "bodyPr", "normAutofit");
		const scale = autofit?.getAttribute("fontScale");
		if (!autofit || !scale) return false;
		for (const paragraph of kids(body, NS.a, "p")) for (const part of sizedParts(paragraph)) {
			const size = runStyle(part, paragraph, shape, slide, presentation).sizeToWrite ?? Math.round(1800 * Number(scale) / 1e5);
			(sizeHolder(part) ?? ensureRunProps(part)).setAttribute("sz", String(Math.max(100, size)));
		}
		autofit.removeAttribute("fontScale");
		return true;
	}
	/** Writes the reduced line spacing of one text box into its paragraphs, and removes the reduction. */
	function writeOutSpacing(body, shape, slide, presentation) {
		const autofit = path(body, NS.a, "bodyPr", "normAutofit");
		const reduction = Number(autofit?.getAttribute("lnSpcReduction") ?? 0);
		if (!autofit || !reduction) return false;
		for (const paragraph of kids(body, NS.a, "p")) {
			const inherited = path(paragraph, NS.a, "pPr", "lnSpc") ?? inheritedSpacing(shape, slide, presentation, paragraph);
			if (inherited && kid(inherited, NS.a, "spcPts")) continue;
			const pct = Number(inherited ? kid(inherited, NS.a, "spcPct")?.getAttribute("val") ?? 1e5 : 1e5);
			setLineSpacing(ensureParagraphProps(paragraph), Math.max(50, Math.round((pct - reduction) / 1e3)));
		}
		autofit.removeAttribute("lnSpcReduction");
		return true;
	}
	function inheritedSpacing(shape, slide, presentation, paragraph) {
		const lvl = level(paragraph);
		for (const { el } of levelChain(shape, slide, presentation, lvl)) {
			const lnSpc = kid(el, NS.a, "lnSpc");
			if (lnSpc) return lnSpc;
		}
		return null;
	}
	// engine/src/figurative.ts
	var P = (phrase, plain, pattern) => ({
		phrase,
		plain,
		...pattern ? {} : { word: phrase.toLowerCase().split(/[^a-z]+/).reduce((a, b) => b.length > a.length ? b : a) },
		pattern: pattern ?? phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+")
	});
	var COMPILED = [
		P("piece of cake", "easy"),
		P("a walk in the park", "easy"),
		P("not rocket science", "not difficult", "(?:not|isn't|is not|it's not) rocket science"),
		P("raining cats and dogs", "raining heavily"),
		P("under the weather", "unwell"),
		P("break the ice", "help people start talking", "break(?:s|ing)?\\s+the\\s+ice"),
		P("icebreaker", "starter activity", "ice-?\\s?breakers?"),
		P("hit the ground running", "start quickly and well"),
		P("hit the nail on the head", "be exactly right"),
		P("think outside the box", "think in new ways", "(?:think(?:ing)?\\s+)?outside\\s+the\\s+box"),
		P("low-hanging fruit", "quick, easy wins", "low[-\\s]hanging\\s+fruit"),
		P("on the same page", "in agreement"),
		P("ballpark figure", "rough estimate", "ball\\s?park(?:\\s+figures?)?"),
		P("the big picture", "the overall view", "the\\s+bigger?\\s+picture"),
		P("deep dive", "detailed look", "deep[-\\s]dives?"),
		P("drill down", "look in more detail", "drill(?:s|ing)?\\s+down"),
		P("touch base", "contact", "touch(?:ing)?\\s+base"),
		P("circle back", "come back to", "circl(?:e|ing)\\s+back"),
		P("rule of thumb", "general guide"),
		P("food for thought", "something to think about"),
		P("in a nutshell", "in short"),
		P("tip of the iceberg", "a small part of a bigger problem"),
		P("level playing field", "fair situation"),
		P("move the goalposts", "change the rules", "mov(?:e|es|ed|ing)\\s+the\\s+goal\\s?posts"),
		P("back to the drawing board", "start again"),
		P("can of worms", "set of new problems"),
		P("the ball is in your court", "it is your decision", "the\\s+ball\\s+is\\s+in\\s+(?:your|their|our|his|her)\\s+court"),
		P("get the ball rolling", "start", "get(?:ting)?\\s+the\\s+ball\\s+rolling"),
		P("on the ball", "alert and quick"),
		P("up in the air", "not decided yet"),
		P("jump on the bandwagon", "follow a trend", "jump(?:s|ed|ing)?\\s+on\\s+the\\s+bandwagon"),
		P("kill two birds with one stone", "do two things at once"),
		P("learn the ropes", "learn how things work", "learn(?:s|ed|t|ing)?\\s+the\\s+ropes"),
		P("cut corners", "do less than needed", "cut(?:s|ting)?\\s+corners"),
		P("go the extra mile", "do more than expected", "go(?:es|ing)?\\s+the\\s+extra\\s+mile"),
		P("pull your socks up", "try harder", "pull\\s+(?:your|their|our|his|her)\\s+socks\\s+up"),
		P("silver bullet", "simple complete solution", "silver\\s+bullets?"),
		P("double-edged sword", "something with good and bad effects", "double[-\\s]edged\\s+sword"),
		P("red tape", "rules and paperwork"),
		P("red flag", "warning sign", "red\\s+flags?"),
		P("in the same boat", "in the same situation"),
		P("barking up the wrong tree", "looking in the wrong place"),
		P("beat around the bush", "avoid the main point", "beat(?:ing)?\\s+(?:around|about)\\s+the\\s+bush"),
		P("burn the midnight oil", "work late", "burn(?:ing|t|ed)?\\s+the\\s+midnight\\s+oil"),
		P("call it a day", "stop for today", "call(?:ing)?\\s+it\\s+a\\s+day"),
		P("jump the gun", "act too early", "jump(?:s|ed|ing)?\\s+the\\s+gun"),
		P("miss the boat", "miss the chance", "miss(?:es|ed|ing)?\\s+the\\s+boat"),
		P("on thin ice", "at risk"),
		P("out of the woods", "safe now"),
		P("over the moon", "very happy"),
		P("the last straw", "the final problem"),
		P("blessing in disguise", "good thing that first seemed bad"),
		P("best of both worlds", "the benefits of both"),
		P("by the skin of your teeth", "only just", "by\\s+the\\s+skin\\s+of\\s+(?:your|my|our|their|his|her)\\s+teeth"),
		P("costs an arm and a leg", "is very expensive", "cost(?:s|ing)?\\s+an\\s+arm\\s+and\\s+a\\s+leg"),
		P("once in a blue moon", "rarely"),
		P("spill the beans", "tell a secret", "spill(?:s|ed|t|ing)?\\s+the\\s+beans"),
		P("let the cat out of the bag", "tell a secret", "let(?:s|ting)?\\s+the\\s+cat\\s+out\\s+of\\s+the\\s+bag"),
		P("bite the bullet", "do the hard thing now", "bit(?:e|es|ing)\\s+the\\s+bullet"),
		P("bite off more than you can chew", "take on too much", "bit(?:e|es|ing)\\s+off\\s+more\\s+than\\s+\\w+\\s+can\\s+chew"),
		P("storm in a teacup", "fuss about nothing"),
		P("a different kettle of fish", "a different matter", "different\\s+kettle\\s+of\\s+fish"),
		P("Bob's your uncle", "and that is it", "bob's\\s+your\\s+uncle"),
		P("sticky wicket", "difficult situation"),
		P("the devil is in the detail", "the details matter", "the\\s+devil\\s+is\\s+in\\s+the\\s+details?"),
		P("sweet spot", "best point", "sweet\\s+spots?"),
		P("wear many hats", "have many roles", "wear(?:s|ing)?\\s+(?:many|lots\\s+of|several|different)\\s+hats"),
		P("pick your brains", "ask for your ideas", "pick(?:ing)?\\s+(?:your|my|our|their|his|her|someone's)\\s+brains?"),
		P("tie up loose ends", "finish the last tasks", "tie\\s+up\\s+(?:the\\s+|any\\s+)?loose\\s+ends"),
		P("the lion's share", "most", "the\\s+lion'?s\\s+share"),
		P("sit on the fence", "avoid choosing", "sit(?:s|ting)?\\s+on\\s+the\\s+fence"),
		P("throw under the bus", "blame unfairly", "thr(?:o|e)w(?:n|s|ing)?\\s+\\w+\\s+under\\s+the\\s+bus"),
		P("elbow grease", "hard work"),
		P("rings a bell", "sounds familiar", "ring(?:s)?\\s+a\\s+bell"),
		P("get to grips with", "learn how to deal with", "get(?:ting)?\\s+to\\s+grips\\s+with"),
		P("keep an eye on", "watch", "keep(?:ing)?\\s+(?:an|your|a\\s+close)\\s+eye\\s+on"),
		P("a tall order", "hard to do", "tall\\s+order"),
		P("the bottom line", "the main point"),
		P("cutting edge", "newest", "cutting[-\\s]edge"),
		P("game changer", "big change", "game[-\\s]?changers?"),
		P("move the needle", "make a real difference", "mov(?:e|es|ing)\\s+the\\s+needle"),
		P("boil the ocean", "try to do too much", "boil(?:ing)?\\s+the\\s+ocean"),
		P("skin in the game", "a personal stake"),
		P("on the back burner", "paused for now"),
		P("nip it in the bud", "stop it early", "nip(?:ped|ping)?\\s+\\w+\\s+in\\s+the\\s+bud"),
		P("the elephant in the room", "the obvious problem nobody mentions", "elephant\\s+in\\s+the\\s+room")
	].map((idiom) => ({
		idiom,
		re: new RegExp(`(?<![\\p{L}\\p{N}])${idiom.pattern}(?![\\p{L}\\p{N}])`, "iu")
	}));
	/** Idioms found in the text, each listed once, in list order. */
	function findIdioms(text) {
		const plain = text.replace(/[‘’ʼ]/g, "'").replace(/\s+/g, " ");
		const lower = plain.toLowerCase();
		return COMPILED.filter(({ idiom, re }) => (!idiom.word || lower.includes(idiom.word)) && re.test(plain)).map(({ idiom }) => idiom);
	}
	// engine/src/checks-calm.ts
	/** Slides of the original deck, leaving out the review and overview slides this tool writes. */
	function* ownSlides(ctx) {
		for (const slide of ctx.slides()) if (!isAddedSlide(slide)) yield slide;
	}
	var quote = (text, max = 60) => `“${text.length > max ? `${text.slice(0, max).trimEnd()}…` : text}”`;
	/** Share of a preset pattern drawn in the foreground colour, roughly. */
	function patternDensity(prst) {
		const pct = /^pct(\d+)$/.exec(prst);
		if (pct) return Number(pct[1]) / 100;
		if (/^lt/.test(prst)) return .25;
		if (/^(dk|wd|sol)/.test(prst)) return .5;
		return .4;
	}
	/** The plain colour a pattern looks like from a distance, or null if a colour cannot be worked out. */
	function patternColour(patt, slide) {
		const colourOf = (name, fallback) => {
			const holder = kid(patt, NS.a, name);
			if (!holder) return fallback;
			return resolveColour(kids(holder, NS.a)[0], slide);
		};
		const fg = colourOf("fgClr", [
			0,
			0,
			0
		]);
		const bg = colourOf("bgClr", [
			255,
			255,
			255
		]);
		if (!fg || !bg) return null;
		return blend(fg, patternDensity(patt.getAttribute("prst") ?? ""), bg);
	}
	/** Pattern fills in shapes and table cells on the slide itself (backgrounds are handled by plain-backgrounds). */
	function slidePatterns(slide) {
		const found = [];
		for (const shape of shapes(slide.doc)) {
			const spPr = kid(shape.el, NS.p, "spPr") ?? kid(shape.el, NS.p, "grpSpPr");
			const own = spPr ? kid(spPr, NS.a, "pattFill") : null;
			if (own) found.push(own);
			if (shape.kind === "graphicFrame") for (const tcPr of desc(shape.el, NS.a, "tcPr")) {
				const cell = kid(tcPr, NS.a, "pattFill");
				if (cell) found.push(cell);
			}
		}
		return found;
	}
	function checkPatternFills(ctx) {
		for (const slide of ownSlides(ctx)) {
			const patterns = slidePatterns(slide).map((el) => ({
				el,
				colour: patternColour(el, slide)
			})).filter((p) => p.colour);
			if (!patterns.length) continue;
			ctx.mark(`pattern-fills:${slide.number}`, slide, patterns.map((p) => p.el));
			if (!ctx.report("pattern-fills", slide.number, {
				count: patterns.length,
				severity: "suggestion",
				detail: `${plural(patterns.length, "patterned fill")} (stripes, dots or checks) in shapes or table cells.`
			})) continue;
			for (const { el, colour } of patterns) el.parentNode.replaceChild(solidFill(slide.doc, colour), el);
			ctx.pkg.touch(slide.path);
		}
	}
	/** Very bright, saturated colour: the kind the Home Office autism poster advises against. */
	function isBright(rgb) {
		const [, s, l] = rgbToHsl(rgb);
		return s >= .85 && l >= .3 && l <= .7;
	}
	/** The same hue, less saturated (to 50%), at the same lightness. */
	function softened(rgb) {
		const [h, , l] = rgbToHsl(rgb);
		return hslToRgb([
			h,
			.5,
			l
		]).map(Math.round);
	}
	/** Shapes larger than this share of the slide count as a large area of colour. */
	var LARGE_AREA = .04;
	function checkCalmColours(ctx) {
		const slideArea = ctx.pkg.slideWidth * ctx.pkg.slideHeight;
		for (const slide of ownSlides(ctx)) {
			const bright = [];
			for (const shape of shapes(slide.doc)) {
				if (shape.kind !== "sp") continue;
				const spPr = kid(shape.el, NS.p, "spPr");
				const fill = spPr ? kid(spPr, NS.a, "solidFill") : null;
				if (!spPr || !fill) continue;
				const found = fillOf(spPr, slide);
				if (found?.kind !== "solid" || !isBright(found.rgb)) continue;
				const box = shapeBox(shape, slide);
				if (!box || box.cx * box.cy / slideArea < LARGE_AREA) continue;
				bright.push({
					spPr,
					fill,
					rgb: found.rgb
				});
			}
			const bg = slideBackground(slide).fill;
			const brightBackground = bg.kind === "solid" && isBright(bg.rgb);
			if (!bright.length && !brightBackground) continue;
			const parts = [bright.length ? plural(bright.length, "large shape") : "", brightBackground ? "the background" : ""].filter(Boolean);
			ctx.mark(`calm-colours:${slide.number}`, slide, brightBackground ? "slide" : bright.map((b) => b.spPr));
			if (!ctx.report("calm-colours", slide.number, {
				count: bright.length + (brightBackground ? 1 : 0),
				severity: "suggestion",
				detail: `Very bright, saturated colour in ${parts.join(" and ")}. Softer versions of the same colours are used instead.`
			})) continue;
			for (const { fill, rgb } of bright) fill.parentNode.replaceChild(solidFill(slide.doc, softened(rgb)), fill);
			if (brightBackground && bg.kind === "solid") setBackground(slide.doc, softened(bg.rgb));
			ctx.pkg.touch(slide.path);
		}
	}
	/** Number of videos or sounds that start playing without a click. */
	function autoplayCount(timing) {
		let count = 0;
		for (const cmd of desc(timing, NS.p, "cmd")) {
			if (!/^playFrom/.test(cmd.getAttribute("cmd") ?? "")) continue;
			let group = null;
			for (let node = cmd.parentNode; node && node.localName !== "timing"; node = node.parentNode) {
				if (node.localName !== "par") continue;
				const owner = node.parentNode?.parentNode;
				const type = owner?.localName === "cTn" ? owner.getAttribute("nodeType") : null;
				if (type === "interactiveSeq") break;
				if (type === "mainSeq") {
					group = node;
					break;
				}
			}
			if (!group) continue;
			const conds = kids(path(group, NS.p, "cTn", "stCondLst") ?? group, NS.p, "cond");
			if (!(conds.some((c) => c.getAttribute("delay") === "indefinite") && !conds.some((c) => c.getAttribute("evt") === "onBegin"))) count++;
		}
		return count;
	}
	function checkSoundEffects(ctx) {
		for (const slide of ownSlides(ctx)) {
			const root = slide.doc.documentElement;
			const transitionSounds = desc(root, NS.p, "sndAc");
			const counted = transitionSounds.filter((s) => !hasAncestor(s, NS.mc, "Fallback")).length;
			const timing = kid(root, NS.p, "timing");
			const animationSounds = timing ? desc(timing, NS.p, "audio").filter((a) => desc(a, NS.p, "sndTgt").length > 0) : [];
			const autoplay = timing ? autoplayCount(timing) : 0;
			const sounds = counted + animationSounds.length;
			if (!sounds && !autoplay) continue;
			const parts = [counted ? `${plural(counted, "transition sound")}` : "", animationSounds.length ? `${plural(animationSounds.length, "animation sound")}` : ""].filter(Boolean);
			const detail = [sounds ? `Has ${parts.join(" and ")}.` : "", autoplay ? `${plural(autoplay, "video or sound", "videos or sounds")} ${autoplay === 1 ? "starts" : "start"} playing by ${autoplay === 1 ? "itself" : "themselves"}. In PowerPoint, select it and choose Playback > Start > When Clicked On.` : ""].filter(Boolean).join(" ");
			if (!ctx.report("sound-effects", slide.number, {
				count: sounds + autoplay,
				severity: "suggestion",
				canFix: sounds > 0,
				changes: sounds,
				detail
			})) continue;
			for (const snd of transitionSounds) remove(snd);
			for (const audio of animationSounds) removeTimeNode(audio);
			ctx.pkg.touch(slide.path);
		}
	}
	function hasAncestor(el, ns, local) {
		for (let node = el.parentNode; node; node = node.parentNode) if (node.namespaceURI === ns && node.localName === local) return true;
		return false;
	}
	/** Splits text into sentences at ., ! or ? followed by a space. */
	function sentences(text) {
		return text.replace(/\s+/g, " ").split(/(?<=[.!?…])["”’)\]]*\s+/u).map((s) => s.trim()).filter(Boolean);
	}
	/** The slide's paragraphs with words in them, leaving out footers and the slide number this tool adds. */
	var writtenParagraphs = (slide) => textBodies(slide.doc).filter(({ shape }) => shape.role !== "footer" && !isAddedSlideNumber(shape.name)).flatMap(({ body }) => kids(body, NS.a, "p").map((p) => ({
		p,
		text: paragraphText(p).trim()
	}))).filter(({ text }) => text);
	var slideParagraphs$1 = (slide) => writtenParagraphs(slide).map(({ text }) => text);
	/** Marks the text boxes that hold a paragraph the finding is about. */
	function markText(ctx, checkId, slide, about) {
		ctx.mark(`${checkId}:${slide.number}`, slide, writtenParagraphs(slide).filter(({ text }) => about(text)).map(({ p }) => p));
	}
	function checkLongSentences(ctx) {
		const limit = ctx.settings.longSentenceWords;
		for (const slide of ownSlides(ctx)) {
			const tooLong = (text) => sentences(text).filter((s) => !/^(https?:\/\/|www\.)\S+$/i.test(s) && wordCount(s) > limit);
			const long = slideParagraphs$1(slide).flatMap(tooLong);
			if (!long.length) continue;
			const examples = long.slice(0, 2).map((s) => quote(s.split(/\s+/).slice(0, 8).join(" ") + "…", 70)).join(", ");
			markText(ctx, "long-sentences", slide, (text) => tooLong(text).length > 0);
			ctx.report("long-sentences", slide.number, {
				count: long.length,
				severity: "suggestion",
				canFix: false,
				detail: `${plural(long.length, "sentence")} of more than ${limit} words, starting ${examples}. Consider splitting ${long.length === 1 ? "it" : "them"} into shorter sentences or bullet points.`
			});
		}
	}
	function checkFigurativeLanguage(ctx) {
		for (const slide of ownSlides(ctx)) {
			const found = findIdioms(slideParagraphs$1(slide).join("\n"));
			if (!found.length) continue;
			markText(ctx, "figurative-language", slide, (text) => findIdioms(text).length > 0);
			ctx.report("figurative-language", slide.number, {
				count: found.length,
				severity: "suggestion",
				canFix: false,
				detail: `May be read literally: ${found.slice(0, 4).map((i) => `“${i.phrase}” (plainer: “${i.plain}”)`).join(", ")}${found.length > 4 ? ` and ${found.length - 4} more` : ""}.`
			});
		}
	}
	function ownXfrm(shape) {
		return kid(kid(shape.el, NS.p, "spPr"), NS.a, "xfrm");
	}
	/**
	* Titles moved away from where the slide's layout puts them. The title goes
	* back to the layout's position (its own position is removed, so it inherits
	* the layout's) only when that box is about as big as the current one and
	* nothing else on the slide is in the way. Otherwise the slide is listed.
	*/
	function checkConsistentLayout(ctx) {
		const { slideWidth: w, slideHeight: h } = ctx.pkg;
		for (const slide of ownSlides(ctx)) {
			const title = shapes(slide.doc, { intoGroups: false }).find((s) => s.role === "title" && s.placeholder);
			if (!title?.placeholder) continue;
			const xfrm = ownXfrm(title);
			const own = boxOf(xfrm);
			if (!own || own.y < 0) continue;
			if (!shapeText(title.el).trim()) continue;
			const reference = shapeBox({
				...title,
				el: stripped(title.el)
			}, slide);
			if (!reference) continue;
			if (!(Math.abs(own.x - reference.x) > .05 * w || Math.abs(own.y - reference.y) > .05 * h)) continue;
			const others = shapes(slide.doc, { intoGroups: false }).filter((s) => s.el !== title.el && s.role !== "footer" && s.cNvPr?.getAttribute("hidden") !== "1").map((s) => shapeBox(s, slide)).filter((b) => !!b);
			const safe = reference.cx >= own.cx * .9 && reference.cy >= own.cy * .9 && !others.some((b) => overlaps(b, reference));
			ctx.mark(`consistent-layout:${slide.number}`, slide, [title.el]);
			if (ctx.report("consistent-layout", slide.number, {
				count: 1,
				severity: "suggestion",
				canFix: safe,
				detail: safe ? "The title is moved away from where the template puts it on other slides. It is moved back." : "The title is moved away from where the template puts it on other slides, but moving it back would cover other content or leave too little room. Check the slide, and in PowerPoint use Home > Reset if it suits."
			}) && xfrm) {
				remove(xfrm);
				ctx.pkg.touch(slide.path);
			}
		}
	}
	/** A copy of the shape without its own position, so shapeBox reports the layout's. */
	function stripped(el) {
		const copy = el.cloneNode(true);
		const xfrm = kid(kid(copy, NS.p, "spPr"), NS.a, "xfrm");
		if (xfrm) remove(xfrm);
		return copy;
	}
	/** PowerPoint's own names for a new section. shortcut: English only, add the other languages' names when a deck needs them. */
	var GENERIC_SECTION = /^((default|untitled)\s+section|section\s*\d+)$/i;
	function titleOf(slide) {
		const title = shapes(slide.doc, { intoGroups: false }).find((s) => s.role === "title");
		return title ? shapeText(title.el).replace(/\s+/g, " ").trim() : "";
	}
	/**
	* True for a section header slide: one whose layout is PowerPoint's Section
	* Header, or a template layout named as a section, divider or chapter slide
	* (as many university and company templates are).
	*/
	function isSectionSlide(slide) {
		const root = slide.layout?.documentElement;
		if (root?.getAttribute("type") === "secHead") return true;
		const name = path(root, NS.p, "cSld")?.getAttribute("name") ?? "";
		return /\b(section|divider|chapter)\b/i.test(name);
	}
	/** The first line of text on the slide, for slides whose heading is not in a title placeholder. */
	function firstLine(slide) {
		return slideParagraphs$1(slide)[0]?.split("\n")[0]?.trim() ?? "";
	}
	/**
	* What an overview slide would list: the deck's sections, else the titles of
	* its section header slides, else (for a short deck) its slide titles. Returns
	* null, with a reason, when there is no clear outline to list.
	*/
	function planOverview(ctx) {
		const slides = ctx.pkg.slides.filter((s) => !isAddedSlide(s));
		const pres = ctx.presentation;
		let entries = pres ? desc(pres, NS.p14, "section").filter((s) => (kid(s, NS.p14, "sldIdLst") ? kids(kid(s, NS.p14, "sldIdLst")).length : 0) > 0).map((s) => (s.getAttribute("name") ?? "").trim()).filter((n) => n && !GENERIC_SECTION.test(n)) : [];
		if (entries.length < 2) entries = slides.filter(isSectionSlide).map((s) => titleOf(s) || firstLine(s)).filter(Boolean);
		if (entries.length < 2 && slides.length <= 9) entries = slides.filter((s, i) => !(i === 0 && ["title", "ctrTitle"].includes(s.layout?.documentElement?.getAttribute("type") ?? "title"))).map(titleOf).filter(Boolean);
		entries = [...new Set(entries.filter((e) => !/^slide \d+$/i.test(e)))];
		if (entries.length < 2) return { reason: "The presentation has no sections or section header slides to list, so no overview slide is added. In PowerPoint, add sections (Home > Section > Add Section) to group the slides, then run this again." };
		if (entries.length > 8) return { reason: `The presentation has ${entries.length} sections, more than fit on one slide (8). Consider grouping them, or add an overview slide yourself.` };
		return { entries };
	}
	/** Names a section that still has PowerPoint's own name after its first slide, and lists names used twice. */
	function checkSectionNames(ctx) {
		const list = path(ctx.presentation?.documentElement, NS.p, "sldIdLst");
		if (!ctx.presentation || !list) return;
		const targets = new Map(ctx.pkg.rels("ppt/presentation.xml").map((r) => [r.id, r.target]));
		const slideOf = new Map(kids(list, NS.p, "sldId").map((el) => [el.getAttribute("id"), ctx.pkg.slides.find((s) => s.path === targets.get(el.getAttributeNS(NS.r, "id") ?? ""))]));
		const sections = desc(ctx.presentation, NS.p14, "section").map((el) => {
			const first = desc(el, NS.p14, "sldId")[0];
			return {
				el,
				name: (el.getAttribute("name") ?? "").trim(),
				first: first && slideOf.get(first.getAttribute("id"))
			};
		});
		const used = new Set(sections.filter((s) => !GENERIC_SECTION.test(s.name)).map((s) => s.name.toLowerCase()));
		const repeated = [...new Set(sections.map((s) => s.name).filter((name, i, all) => !GENERIC_SECTION.test(name) && all.findIndex((n) => n.toLowerCase() === name.toLowerCase()) < i))];
		const unnamed = sections.filter((s) => GENERIC_SECTION.test(s.name)).map((s) => {
			const title = s.first ? titleOf(s.first) : "";
			const better = title && !used.has(title.toLowerCase()) && !/^slide \d+$/i.test(title) ? title : "";
			if (better) used.add(better.toLowerCase());
			return {
				...s,
				better
			};
		});
		const count = unnamed.length + repeated.length;
		if (!count) return;
		const better = unnamed.filter((s) => s.better);
		const parts = better.map((s) => `“${s.name}” becomes ${quote(s.better, 60)}, the title of its first slide.`);
		if (unnamed.length > better.length) parts.push(`${plural(unnamed.length - better.length, "section")} with no name of ${unnamed.length - better.length === 1 ? "its" : "their"} own, and no title to take one from. Rename in PowerPoint.`);
		if (repeated.length) parts.push(`Used for more than one section: ${repeated.map((n) => quote(n, 60)).join(", ")}. Give each its own name.`);
		if (!ctx.report("section-names", 0, {
			count,
			severity: "suggestion",
			canFix: better.length > 0,
			changes: better.length,
			...count > better.length ? { reviewed: !!ctx.options.reviewed?.includes("section-names:0") } : {},
			detail: parts.join(" ")
		})) return;
		for (const s of better) s.el.setAttribute("name", s.better);
		ctx.pkg.touch("ppt/presentation.xml");
	}
	function checkOverviewSlide(ctx) {
		if (ctx.pkg.slides.some(isOverviewSlide)) return;
		const plan = planOverview(ctx);
		if ("reason" in plan) {
			ctx.report("overview-slide", 0, {
				count: 1,
				severity: "suggestion",
				canFix: false,
				detail: plan.reason
			});
			return;
		}
		if (ctx.report("overview-slide", 0, {
			count: 1,
			severity: "suggestion",
			detail: `Adds an “In this presentation” slide at the start, listing ${plan.entries.map((e) => quote(e, 40)).join(", ")}.`
		})) ctx.overview = plan.entries;
	}
	// engine/src/checks-text.ts
	function slideRuns(slide, filter = () => true) {
		const out = [];
		for (const { body, shape } of textBodies(slide.doc)) {
			if (!filter(shape)) continue;
			for (const paragraph of kids(body, NS.a, "p")) for (const run of runs(paragraph)) out.push({
				run,
				paragraph,
				shape,
				body
			});
		}
		return out;
	}
	function slideParagraphs(slide, filter = () => true) {
		const out = [];
		for (const { body, shape } of textBodies(slide.doc)) {
			if (!filter(shape)) continue;
			for (const paragraph of kids(body, NS.a, "p")) out.push({
				paragraph,
				shape,
				body
			});
		}
		return out;
	}
	var runText = (run) => textOf(kid(run, NS.a, "t"));
	var isBody = (s) => s.role === "body" || s.role === "subtitle";
	var isTableShape = (s) => s.kind === "graphicFrame";
	/**
	* Text boxes whose growth keepTextOnSlide can measure and correct: plain
	* shapes, not in a group (group coordinates are scaled), upright (not
	* rotated or vertical), with a known position. Fixes that make text take more room (larger text, wider line
	* spacing) only change these, so nothing can be pushed off the slide.
	*/
	var canGrowSafely = (slide) => (s) => s.kind === "sp" && !inGroup(s.el) && isUpright(s) && shapeBox(s, slide) !== null;
	/** First value of a paragraph property found on the paragraph or its inherited styles. */
	function inheritedParagraph(ctx, slide, shape, paragraph, read) {
		const pPr = kid(paragraph, NS.a, "pPr");
		if (pPr) {
			const own = read(pPr);
			if (own !== null) return own;
		}
		const level = Number(pPr?.getAttribute("lvl") ?? 0);
		for (const { el } of levelChain(shape, slide, ctx.presentation, level)) {
			const value = read(el);
			if (value !== null) return value;
		}
		return null;
	}
	/**
	* Fonts whose glyphs are symbols or icons rather than letters. Replacing them
	* turns each icon into an empty box or a wrong letter, so they are kept.
	*/
	var SYMBOL_FONTS = /^(symbol|wingdings( 2| 3)?|webdings|marlett|mt extra|cambria math|segoe ui (symbol|emoji)|apple color emoji|noto (color )?emoji|segoe (mdl2 assets|fluent icons)|zapf ?dingbats( itc)?|itc zapf dingbats|bookshelf symbol 7|ms reference specialty|ms outlook|symbol mt|sf pro icons|font ?awesome.*|fontawesome.*|material (icons|symbols).*|glyphicons.*|ionicons|icomoon|dashicons|octicons|remixicon|bootstrap-icons|feather)$/i;
	/** True when every character is in a Private Use Area, where icon fonts keep their icons. */
	var ICONS_ONLY = /^[\s\u{E000}-\u{F8FF}\u{F0000}-\u{FFFFD}\u{100000}-\u{10FFFD}]+$/u;
	var isIconRun = (latin) => {
		const run = latin.parentNode?.parentNode;
		const t = run ? kid(run, NS.a, "t")?.textContent ?? "" : "";
		return t.trim() !== "" && ICONS_ONLY.test(t);
	};
	function checkFont(ctx) {
		const font = ctx.settings.font;
		const keep = (face) => face === font || isFontChoice(face);
		const replaceable = (latin) => {
			const face = latin.getAttribute("typeface") ?? "";
			return !keep(face) && !face.startsWith("+") && !SYMBOL_FONTS.test(face) && !!latin.parentNode;
		};
		const parts = ctx.pkg.templateParts();
		const themes = parts.filter((p) => p.kind === "theme");
		const wrong = [];
		for (const theme of themes) for (const which of ["majorFont", "minorFont"]) {
			const latin = path(firstDesc(theme.doc, NS.a, which), NS.a, "latin");
			if (latin && !keep(latin.getAttribute("typeface") ?? "")) wrong.push(latin);
		}
		const inTemplates = parts.filter((p) => p.kind === "master" || p.kind === "layout").map((part) => ({
			part,
			latins: desc(part.doc, NS.a, "latin").filter(replaceable)
		}));
		const templateLatins = inTemplates.flatMap((t) => t.latins);
		if (wrong.length || templateLatins.length) {
			const names = [...new Set([...wrong, ...templateLatins].map((l) => l.getAttribute("typeface")))];
			const where = wrong.length && templateLatins.length ? "The theme and slide master use" : wrong.length ? "The theme uses" : "The slide master uses";
			const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
			if (ctx.report("dyslexia-font", 0, {
				count: wrong.length + templateLatins.length,
				severity: "suggestion",
				detail: `${where} ${list}. Text that follows them will use ${font}.`
			})) {
				for (const latin of wrong) {
					latin.setAttribute("typeface", font);
					latin.removeAttribute("panose");
				}
				for (const theme of themes) if (wrong.length) ctx.pkg.touch(theme.path);
				for (const { part, latins } of inTemplates) {
					if (!latins.length) continue;
					for (const latin of latins) setLatinFont(latin.parentNode, font);
					ctx.pkg.touch(part.path);
				}
			}
		}
		for (const slide of ctx.slides()) {
			const targets = desc(slide.doc, NS.a, "latin").filter((latin) => replaceable(latin) && !isIconRun(latin));
			if (!targets.length) continue;
			const faces = [...new Set(targets.map((t) => t.getAttribute("typeface")))];
			ctx.mark(`dyslexia-font:${slide.number}`, slide, targets);
			if (ctx.report("dyslexia-font", slide.number, {
				count: targets.length,
				severity: "suggestion",
				detail: `${plural(targets.length, "text run")} set in ${faces.slice(0, 3).join(", ")}.`
			})) {
				for (const latin of targets) setLatinFont(latin.parentNode, font);
				ctx.pkg.touch(slide.path);
			}
		}
	}
	/** Runs that checkTextSize made larger. */
	var enlarged = /* @__PURE__ */ new WeakSet();
	function checkTextSize(ctx) {
		const min = ctx.minimumPoints * 100;
		for (const slide of ctx.slides()) {
			const sizeOf = ({ run, paragraph, shape }) => runStyle(run, paragraph, shape, slide, ctx.presentation).sizeHundredths ?? 1800;
			const below = (filter) => slideRuns(slide, filter).filter((r) => runText(r.run).trim() && !ctx.hiddenText.has(r.run) && sizeOf(r) < min);
			const safe = canGrowSafely(slide);
			const small = below((s) => isBody(s) && safe(s));
			const inTables = below((s) => isTableShape(s));
			const unmeasured = below((s) => isBody(s) && s.kind === "sp" && !safe(s));
			const inFooters = below((s) => s.role === "footer" && !isAddedSlideNumber(s.name));
			if (!small.length && !inTables.length && !unmeasured.length && !inFooters.length) continue;
			const notes = [];
			if (small.length) {
				const words = wordCount(small.map((s) => runText(s.run)).join(" "));
				notes.push(`Smallest body text is ${Math.min(...small.map(sizeOf)) / 100} pt, below ${min / 100} pt.`);
				if (words > ctx.settings.busySlideWords) notes.push("Check that the text still fits once it is larger.");
			}
			if (inTables.length) notes.push(`Table text is as small as ${Math.min(...inTables.map(sizeOf)) / 100} pt. It is not enlarged automatically because the table could grow off the slide; consider larger text or splitting the table.`);
			if (unmeasured.length) notes.push(`Text in a group, in a rotated or vertical box, or in a box with no known position, is as small as ${Math.min(...unmeasured.map(sizeOf)) / 100} pt. It is not enlarged automatically because there is no safe way to check that it would still fit; make it larger in PowerPoint and check the layout.`);
			if (inFooters.length) notes.push(`Footer text is as small as ${Math.min(...inFooters.map(sizeOf)) / 100} pt. It is not enlarged automatically; check that it is still easy to read.`);
			if (ctx.pkg.scale > 1) notes.push(`These slides are ${Number(ctx.pkg.scale.toFixed(1))} times the standard size, so ${min / 100} pt here looks like ${ctx.settings.minimumPointSize} pt on a standard slide.`);
			ctx.mark(`larger-text:${slide.number}`, slide, [
				...small,
				...inTables,
				...unmeasured,
				...inFooters
			].map((r) => r.run));
			if (ctx.report("larger-text", slide.number, {
				count: small.length + inTables.length + unmeasured.length + inFooters.length,
				severity: "suggestion",
				canFix: small.length > 0,
				changes: small.length,
				detail: notes.join(" ")
			})) {
				for (const { run, paragraph, shape, body } of small) {
					writeOutSizes(body, shape, slide, ctx.presentation);
					const size = Math.max(min, runStyle(run, paragraph, shape, slide, ctx.presentation).sizeToWrite ?? 0);
					ensureRunProps(run).setAttribute("sz", String(size));
					enlarged.add(run);
				}
				if (small.length) ctx.pkg.touch(slide.path);
			}
		}
	}
	/** What PowerPoint's shrink on overflow takes off the line spacing of a text box, in thousandths of a percent. */
	var spacingReduction = (body) => Number(path(body, NS.a, "bodyPr", "normAutofit")?.getAttribute("lnSpcReduction") ?? 0);
	/**
	* A paragraph's line spacing as a share of single spacing, which is `em` high.
	* Spacing set in points is compared with the paragraph's largest text.
	* PowerPoint's `reduction` applies only to spacing set as a percentage.
	*/
	function lineSpacingOf(ctx, slide, shape, paragraph, em, reduction = 0) {
		const [kind, value] = (inheritedParagraph(ctx, slide, shape, paragraph, (pPr) => {
			const lnSpc = kid(pPr, NS.a, "lnSpc");
			const set = lnSpc && kids(lnSpc, NS.a)[0];
			const val = set?.getAttribute("val");
			return val ? `${set.localName}:${val}` : null;
		}) ?? "spcPct:100000").split(":");
		if (kind !== "spcPts") return (Number(value) - reduction) / 1e5;
		const parts = runs(paragraph);
		const size = Math.max(...(parts.length ? parts : [kid(paragraph, NS.a, "endParaRPr") ?? paragraph]).map((r) => runStyle(r, paragraph, shape, slide, ctx.presentation).sizeHundredths ?? 1800));
		return Math.round(Number(value) / (size * em) * 1e3) / 1e3;
	}
	function checkLineSpacing(ctx) {
		for (const slide of ctx.slides()) {
			const tight = slideParagraphs(slide, (s) => isBody(s) && !isTableShape(s)).filter(({ paragraph, shape, body }) => {
				if (!paragraphText(paragraph).trim()) return false;
				const em = lineEm(ctx, slide, shape, paragraph);
				return lineSpacingOf(ctx, slide, shape, paragraph, em, spacingReduction(body)) < wantedSpacing(em) / 100;
			});
			if (!tight.length) continue;
			const safe = canGrowSafely(slide);
			const fixable = tight.filter(({ shape }) => safe(shape));
			const skipped = tight.length - fixable.length;
			const detail = `${plural(tight.length, "paragraph")} with line spacing below 1.5.` + (skipped ? ` ${skipped === 1 ? "1 is" : `${skipped} are`} in a group, a rotated or vertical box, or a box with no known position, so ${skipped === 1 ? "it is" : "they are"} not changed automatically; check ${skipped === 1 ? "it" : "them"} in PowerPoint.` : "");
			ctx.mark(`line-spacing:${slide.number}`, slide, tight.map((t) => t.paragraph));
			if (ctx.report("line-spacing", slide.number, {
				count: tight.length,
				severity: "suggestion",
				canFix: fixable.length > 0,
				changes: fixable.length,
				detail
			})) {
				for (const { paragraph, shape, body } of fixable) {
					writeOutSpacing(body, shape, slide, ctx.presentation);
					setLineSpacing(ensureParagraphProps(paragraph), wantedSpacing(lineEm(ctx, slide, shape, paragraph)));
				}
				ctx.pkg.touch(slide.path);
			}
		}
	}
	var JUSTIFIED = [
		"just",
		"dist",
		"justLow",
		"thaiDist"
	];
	function checkAlignment(ctx) {
		for (const slide of ctx.slides()) {
			const justified = slideParagraphs(slide).filter(({ paragraph, shape }) => {
				if (!paragraphText(paragraph).trim()) return false;
				const algn = inheritedParagraph(ctx, slide, shape, paragraph, (pPr) => pPr.getAttribute("algn") || null);
				return algn !== null && JUSTIFIED.includes(algn);
			});
			if (!justified.length) continue;
			ctx.mark(`left-aligned:${slide.number}`, slide, justified.map((j) => j.paragraph));
			if (ctx.report("left-aligned", slide.number, {
				count: justified.length,
				severity: "suggestion",
				detail: `${plural(justified.length, "justified paragraph")}.`
			})) {
				for (const { paragraph, shape } of justified) {
					const rtl = on(inheritedParagraph(ctx, slide, shape, paragraph, (pPr) => pPr.getAttribute("rtl") || null));
					ensureParagraphProps(paragraph).setAttribute("algn", rtl ? "r" : "l");
				}
				ctx.pkg.touch(slide.path);
			}
		}
	}
	var on = (v) => v === "1" || v === "true";
	function checkEmphasis(ctx) {
		for (const slide of ctx.slides()) {
			const targets = slideRuns(slide).filter(({ run }) => {
				const rPr = kid(run, NS.a, "rPr");
				if (!rPr || !runText(run).trim()) return false;
				const underline = rPr.getAttribute("u");
				const isLink = !!kid(rPr, NS.a, "hlinkClick");
				return on(rPr.getAttribute("i")) || !!underline && underline !== "none" && !isLink;
			});
			if (!targets.length) continue;
			ctx.mark(`bold-emphasis:${slide.number}`, slide, targets.map((t) => t.run));
			if (ctx.report("bold-emphasis", slide.number, {
				count: targets.length,
				severity: "suggestion",
				detail: `${plural(targets.length, "text run")} in italics or underlined.`
			})) {
				for (const { run } of targets) {
					const rPr = kid(run, NS.a, "rPr");
					if (on(rPr.getAttribute("i"))) rPr.setAttribute("i", "0");
					if (rPr.getAttribute("u") && !kid(rPr, NS.a, "hlinkClick")) rPr.setAttribute("u", "none");
					rPr.setAttribute("b", "1");
				}
				ctx.pkg.touch(slide.path);
			}
		}
	}
	function toSentenceCase(text) {
		let out = "";
		let capitaliseNext = true;
		for (let i = 0; i < text.length; i++) {
			const ch = text[i];
			const lower = ch.toLowerCase();
			const upper = ch.toUpperCase();
			const mapped = lower.length === 1 ? lower : ch;
			if (/\p{L}/u.test(ch)) {
				out += capitaliseNext && upper.length === 1 ? upper : mapped;
				capitaliseNext = false;
			} else {
				out += ch;
				if (/[.!?\n]/.test(ch)) capitaliseNext = true;
			}
		}
		out = out.replace(/(^|[^\p{L}])i(?=[^\p{L}]|$)/gu, "$1I");
		for (const word of text.matchAll(/\p{L}+/gu)) if (/^[A-Z]{2,}$/.test(word[0]) && !/[AEIOUY]/.test(word[0])) out = out.slice(0, word.index) + word[0] + out.slice(word.index + word[0].length);
		return out;
	}
	function isAllCapitals(text) {
		const letters = text.replace(/[^\p{L}]/gu, "");
		return letters.length >= 6 && wordCount(text) >= 2 && letters === letters.toUpperCase() && letters !== letters.toLowerCase();
	}
	function checkCapitals(ctx) {
		for (const slide of ctx.slides()) {
			const capsParagraphs = slideParagraphs(slide).filter(({ paragraph }) => isAllCapitals(paragraphText(paragraph)));
			const capsStyled = slideRuns(slide).filter(({ run, paragraph, shape }) => {
				if (!runText(run).trim()) return false;
				const own = kid(run, NS.a, "rPr")?.getAttribute("cap");
				if (own) return own === "all";
				const level = Number(kid(paragraph, NS.a, "pPr")?.getAttribute("lvl") ?? 0);
				for (const { el } of levelChain(shape, slide, ctx.presentation, level)) {
					const cap = kid(el, NS.a, "defRPr")?.getAttribute("cap");
					if (cap) return cap === "all";
				}
				return false;
			});
			const count = capsParagraphs.length + capsStyled.length;
			if (!count) continue;
			const sample = capsParagraphs[0] ? `“${paragraphText(capsParagraphs[0].paragraph).slice(0, 40)}”` : "text formatted as All Caps";
			const rewrites = capsParagraphs.length > 0;
			const id = `no-capitals:${slide.number}`;
			const detail = `Capitals used for ${sample}.` + (rewrites ? " Check names and acronyms, which may now be in lower case." : "");
			ctx.mark(id, slide, [...capsParagraphs, ...capsStyled].map((c) => c.paragraph));
			if (ctx.report("no-capitals", slide.number, {
				count,
				severity: "suggestion",
				detail,
				...rewrites ? { reviewed: !!ctx.options.reviewed?.includes(id) } : {}
			})) {
				for (const { run } of capsStyled) ensureRunProps(run).setAttribute("cap", "none");
				for (const { paragraph } of capsParagraphs) {
					const textEls = runs(paragraph).map((r) => kid(r, NS.a, "t")).filter((t) => !!t);
					const converted = toSentenceCase(textEls.map((t) => t.textContent ?? "").join(""));
					let offset = 0;
					for (const t of textEls) {
						const length = (t.textContent ?? "").length;
						t.textContent = converted.slice(offset, offset + length);
						offset += length;
					}
				}
				ctx.pkg.touch(slide.path);
			}
		}
	}
	/**
	* PowerPoint tables mark their first row as headers with tblPr firstRow="1".
	* When every cell of the first row has text it is very likely a header row,
	* so it is turned on. A row with an empty cell is only flagged: it may be
	* data, and guessing wrong would mislead screen reader users.
	*/
	function checkTableHeaders(ctx) {
		for (const slide of ctx.slides()) {
			const fixable = [];
			const unclear = [];
			desc(slide.doc, NS.a, "tbl").forEach((tbl, index) => {
				const firstRow = kid(tbl, NS.a, "tblPr")?.getAttribute("firstRow");
				if (firstRow === "1" || firstRow === "true") return;
				const rows = kids(tbl, NS.a, "tr").map((tr) => kids(tr, NS.a, "tc"));
				if (rows.length < 2) return;
				const cells = rows[0].map((cell, column) => ({
					cell,
					column,
					text: cellText(cell)
				})).filter(({ cell }) => !isCovered(cell));
				const others = cells.map((c) => c.text).filter(Boolean);
				const gaps = cells.filter((c) => !c.text).map(({ cell, column }) => ({
					cell,
					column,
					key: `s${slide.number}:${index}:${column}`
				}));
				const written = gaps.map(({ cell, key }) => ({
					cell,
					text: plainText(ctx.options.headings?.[key] ?? "").replace(/\s+/g, " ").trim()
				}));
				if (cells.length && (!gaps.length || written.every((g) => g.text))) fixable.push({
					tbl,
					gaps: written
				});
				else unclear.push(tbl);
				if (others.length) for (const { key, column } of gaps) ctx.headings.push({
					key,
					slide: slide.number,
					column: column + 1,
					values: rows.slice(1).map((row) => cellText(row[column])).filter(Boolean).slice(0, 8),
					others
				});
			});
			const total = fixable.length + unclear.length;
			if (!total) continue;
			const parts = [];
			if (fixable.length) parts.push(`${plural(fixable.length, "table")} with no header row, so screen readers do not announce the column headings. The first row will be marked as the header row.`);
			if (unclear.length) parts.push(`${plural(unclear.length, "table")} with no header row and an empty cell in the first row. Check whether the first row holds headings and, if so, name every column and turn on Header Row in PowerPoint.`);
			ctx.mark(`table-headers:${slide.number}`, slide, [...fixable.map((f) => f.tbl), ...unclear]);
			if (ctx.report("table-headers", slide.number, {
				count: total,
				severity: "fail",
				canFix: fixable.length > 0,
				changes: fixable.length,
				detail: parts.join(" ")
			})) {
				for (const { tbl, gaps } of fixable) {
					const like = desc(kids(tbl, NS.a, "tr")[0], NS.a, "r").map((run) => kid(run, NS.a, "rPr")).find(Boolean);
					for (const { cell, text } of gaps) {
						const body = kid(cell, NS.a, "txBody");
						if (!body) continue;
						setBodyText(body, text, "");
						const rPr = firstDesc(body, NS.a, "rPr");
						const copy = like?.cloneNode(true);
						for (const link of copy ? kids(copy, NS.a).filter((k) => /^hlink/.test(k.localName ?? "")) : []) remove(link);
						if (rPr && copy) rPr.parentNode.replaceChild(copy, rPr);
					}
					let tblPr = kid(tbl, NS.a, "tblPr");
					if (!tblPr) {
						tblPr = make(slide.doc, NS.a, "a:tblPr");
						tbl.insertBefore(tblPr, tbl.firstChild);
					}
					tblPr.setAttribute("firstRow", "1");
				}
				ctx.pkg.touch(slide.path);
			}
		}
	}
	var isSet = (cell, name) => ["1", "true"].includes(cell.getAttribute(name) ?? "");
	/** True for a cell that a merged one lies over. */
	var isCovered = (cell) => isSet(cell, "hMerge") || isSet(cell, "vMerge");
	var cellText = (cell) => cell ? desc(cell, NS.a, "p").map(paragraphText).join(" ").replace(/\s+/g, " ").trim() : "";
	/**
	* Merged cells can lose a screen reader user's place, but may be right as they
	* are, so they are listed, never counted as a failure. A label that covers
	* several rows can be written in each of them instead, if a person chooses it.
	*/
	function checkMergedCells(ctx) {
		for (const slide of ctx.slides()) {
			const labels = [];
			const headings = [];
			let others = 0;
			const marked = [];
			for (const tbl of desc(slide.doc, NS.a, "tbl")) {
				const rows = kids(tbl, NS.a, "tr").map((tr) => kids(tr, NS.a, "tc"));
				rows.forEach((cells, row) => cells.forEach((cell, column) => {
					const down = Number(cell.getAttribute("rowSpan") ?? 1);
					const across = Number(cell.getAttribute("gridSpan") ?? 1);
					if (isCovered(cell) || down < 2 && across < 2) return;
					marked.push(cell);
					const text = cellText(cell);
					if (text && across < 2) labels.push({
						rows,
						row,
						column,
						span: down
					});
					else if (text && down < 2) headings.push(text);
					else others++;
				}));
			}
			if (!marked.length) continue;
			const id = `merged-cells:${slide.number}`;
			const repeat = labels.length > 0 && ctx.took(id);
			const rest = headings.length + others;
			const parts = [`${plural(marked.length, "merged cell")}. Some screen readers lose their place in tables with merged cells.`];
			if (labels.length) {
				const names = labels.slice(0, 3).map((l) => `“${cellText(l.rows[l.row][l.column])}”`).join(", ");
				parts.push(repeat ? `Now repeated in each row: ${names}. Check that the table still fits on the slide.` : `${names} ${labels.length === 1 ? "covers" : "cover"} several rows. You can repeat ${labels.length === 1 ? "it" : "them"} in each row instead.`);
			}
			if (headings.length) parts.push(`${headings.slice(0, 3).map((h) => `“${h}”`).join(", ")} ${headings.length === 1 ? "covers" : "cover"} several columns. Make two simpler tables, or put the group’s name in each column heading.`);
			if (others) parts.push("Check that the table can be followed one cell at a time.");
			ctx.mark(id, slide, marked);
			if (!ctx.report("merged-cells", slide.number, {
				count: marked.length,
				severity: "review",
				canFix: repeat,
				chosen: repeat,
				changes: labels.length,
				...rest ? { reviewed: !!ctx.options.reviewed?.includes(id) } : {},
				...labels.length ? { offer: "repeat" } : {},
				detail: parts.join(" ")
			})) continue;
			for (const { rows, row, column, span } of labels) {
				const label = rows[row][column];
				label.removeAttribute("rowSpan");
				for (const covered of rows.slice(row + 1, row + span).map((cells) => cells[column])) {
					if (!covered) continue;
					const copy = label.cloneNode(true);
					covered.parentNode.replaceChild(copy, covered);
				}
			}
			ctx.pkg.touch(slide.path);
		}
	}
	var TYPED_BULLET = /^(\s*)([•◦▪▫‣●○■□–\-*])\s+/u;
	/** Dashes and asterisks start other things too, such as a quote's attribution. */
	var DASH_BULLET = /^\s*[–\-*]/u;
	/** “1.” or “1)”, as typed at the start of a line. */
	var TYPED_NUMBER = /^\s*(\d{1,2})([.)])\s+/;
	/** Lines next to each other in one text box that count up from any number: at least two. */
	function typedNumbers(body) {
		const found = /* @__PURE__ */ new Map();
		let list = [];
		const finish = () => {
			if (list.length > 1) for (const { paragraph, mark } of list) found.set(paragraph, {
				type: mark === ")" ? "arabicParenR" : "arabicPeriod",
				startAt: String(list[0].number)
			});
			list = [];
		};
		for (const paragraph of kids(body, NS.a, "p")) {
			const match = hasOwnBullet(paragraph) ? null : paragraphText(paragraph).match(TYPED_NUMBER);
			const last = list.at(-1);
			if (last && (!match || Number(match[1]) !== last.number + 1 || match[2] !== last.mark)) finish();
			if (match && Number(match[1]) > 0) list.push({
				paragraph,
				number: Number(match[1]),
				mark: match[2]
			});
		}
		finish();
		return found;
	}
	function hasOwnBullet(paragraph) {
		const pPr = kid(paragraph, NS.a, "pPr");
		return !!pPr && !!(kid(pPr, NS.a, "buChar") || kid(pPr, NS.a, "buAutoNum") || kid(pPr, NS.a, "buBlip"));
	}
	/** Removes the typed bullet or number and the space after it, even when split over several runs. */
	function removeStart(paragraph, length) {
		for (const run of runs(paragraph)) {
			if (length <= 0) break;
			const t = kid(run, NS.a, "t");
			if (!t) continue;
			const text = t.textContent ?? "";
			const cut = Math.min(length, text.length);
			t.textContent = text.slice(cut);
			length -= cut;
		}
	}
	function checkTypedBullets(ctx) {
		for (const slide of ctx.slides()) {
			const paragraphs = slideParagraphs(slide, (s) => isBody(s) && !isTableShape(s));
			const numbers = new Map([...new Set(paragraphs.map((p) => p.body))].flatMap((body) => [...typedNumbers(body)]));
			const candidates = paragraphs.filter(({ paragraph }) => !hasOwnBullet(paragraph) && TYPED_BULLET.test(paragraphText(paragraph)));
			const dashes = /* @__PURE__ */ new Map();
			for (const { paragraph, body } of candidates) if (DASH_BULLET.test(paragraphText(paragraph))) dashes.set(body, (dashes.get(body) ?? 0) + 1);
			const targets = candidates.filter(({ paragraph, body }) => !DASH_BULLET.test(paragraphText(paragraph)) || (dashes.get(body) ?? 0) >= 2);
			const count = targets.length + numbers.size;
			if (!count) continue;
			const typed = [targets.length && "bullets", numbers.size && "numbers"].filter(Boolean).join(" or ");
			ctx.mark(`headings-lists:${slide.number}`, slide, [...numbers.keys(), ...targets.map((t) => t.paragraph)]);
			if (ctx.report("headings-lists", slide.number, {
				count,
				severity: "fail",
				detail: `${plural(count, "list item")} with ${typed} typed as characters, which screen readers do not announce as a list.`
			})) {
				for (const [paragraph, number] of numbers) {
					removeStart(paragraph, paragraphText(paragraph).match(TYPED_NUMBER)?.[0].length ?? 0);
					setBullet(ensureParagraphProps(paragraph), number);
				}
				for (const { paragraph, shape } of targets) {
					removeStart(paragraph, paragraphText(paragraph).match(TYPED_BULLET)?.[0].length ?? 0);
					if (inheritedParagraph(ctx, slide, shape, paragraph, (pPr) => {
						if (kid(pPr, NS.a, "buNone")) return "none";
						if (kid(pPr, NS.a, "buChar") || kid(pPr, NS.a, "buAutoNum") || kid(pPr, NS.a, "buBlip")) return "bullet";
						return null;
					}) === "bullet") continue;
					setBullet(ensureParagraphProps(paragraph));
				}
				ctx.pkg.touch(slide.path);
			}
		}
	}
	/**
	* Text the engine wrote is English whatever the deck, so it never decides the
	* deck's language: slide numbers, the slides it added at the start, and the
	* "(continued)" at the end of a title.
	*/
	var ownRuns = (paragraph) => runs(paragraph).filter((run) => !isContinuedLabel(run));
	var deckRuns = (slide) => isAddedSlide(slide) ? [] : slideRuns(slide, (shape) => !isAddedSlideNumber(shape.name)).filter(({ run }) => !isContinuedLabel(run));
	/**
	* Keeps every language the deck already uses. Text with no language takes
	* the language of the text around it (its paragraph, then its text box, then
	* its slide, the whole deck, then the deck's default text style), but only where that surrounding text uses
	* one language. Where it uses several, nothing is guessed: the slide is
	* listed for review instead. No language is ever imposed from outside the deck.
	*/
	/**
	* The language the deck itself gives each slide's text, by slide number: the
	* one language its text runs are tagged with, else the one language of the
	* whole deck, else the deck's default text style. '' where none is given or
	* where several are used. Used to choose the language of suggested alt text
	* and titles when the text is too short to detect.
	*/
	function slideLanguages(ctx) {
		const only = (tags) => {
			const distinct = new Set(tags.filter(Boolean));
			return distinct.size === 1 ? [...distinct][0] : distinct.size === 0 ? "" : null;
		};
		const langOf = (run) => kid(run, NS.a, "rPr")?.getAttribute("lang") || "";
		const runsBySlide = ctx.pkg.slides.map(deckRuns);
		const deck = only(runsBySlide.flat().map(({ run }) => langOf(run)));
		const pres = ctx.presentation;
		const defaults = pres ? path(pres.documentElement, NS.p, "defaultTextStyle") : null;
		const fallback = only(defaults ? kids(defaults, NS.a).map((lvl) => kid(lvl, NS.a, "defRPr")?.getAttribute("lang") || "") : []);
		const out = {};
		ctx.pkg.slides.forEach((slide, index) => {
			const own = only(runsBySlide[index].map(({ run }) => langOf(run)));
			const lang = own === null ? "" : own || deck || fallback || "";
			out[slide.number] = lang;
		});
		return out;
	}
	function checkLanguage(ctx) {
		const tagsOf = (els) => els.map((el) => el?.getAttribute("lang") || "").filter(Boolean);
		/** The one language used, '' when none is, or null when there are several. */
		const only = (tags) => {
			const distinct = new Set(tags);
			return distinct.size === 0 ? "" : distinct.size === 1 ? [...distinct][0] : null;
		};
		const runsBySlide = ctx.pkg.slides.map(deckRuns);
		const deckTags = runsBySlide.flat().map(({ run }) => kid(run, NS.a, "rPr")?.getAttribute("lang") || "").filter(Boolean);
		const deckLanguage = only(deckTags);
		const pres = ctx.presentation;
		const defaults = pres ? path(pres.documentElement, NS.p, "defaultTextStyle") : null;
		const defaultDefs = defaults ? kids(defaults, NS.a).map((lvl) => kid(lvl, NS.a, "defRPr")).filter((d) => !!d) : [];
		const defaultLanguage = only(tagsOf(defaultDefs));
		ctx.pkg.slides.forEach((slide, index) => {
			const all = runsBySlide[index];
			const rPr = (run) => kid(run, NS.a, "rPr");
			const slideLanguage = only(tagsOf(all.map(({ run }) => rPr(run))));
			const resolved = [];
			const detected = [];
			let unresolved = 0;
			for (const { run, paragraph, body } of all) {
				if (rPr(run)?.getAttribute("lang") || !runText(run).trim()) continue;
				const levels = [
					() => only(tagsOf([...ownRuns(paragraph).map(rPr), kid(paragraph, NS.a, "endParaRPr")])),
					() => only(tagsOf(kids(body, NS.a, "p").flatMap((p) => ownRuns(p).map(rPr)))),
					() => slideLanguage,
					() => deckLanguage,
					() => defaultLanguage
				];
				const hint = ctx.options.languageHints?.[String(slide.number)] ?? "";
				let lang = "";
				for (const level of levels) {
					lang = level();
					if (lang !== "") break;
				}
				if (lang) resolved.push({
					run,
					lang
				});
				else if (lang === "" && hint) detected.push({
					run,
					lang: hint
				});
				else unresolved++;
			}
			const count = resolved.length + detected.length + unresolved;
			if (!count) return;
			const languages = [...new Set(resolved.map((r) => r.lang))].join(", ");
			const parts = [];
			if (resolved.length) parts.push(`${plural(resolved.length, "text run")} with no language, given the language of the text around it (${languages}).`);
			if (detected.length) parts.push(`${plural(detected.length, "text run")} with no language anywhere in the presentation, given the language detected from the slide’s text (${detected[0].lang}). Check that it is right.`);
			if (unresolved) parts.push(`${plural(unresolved, "text run")} with no language where the text around it uses ${deckTags.length ? "several languages" : "no language"}. Set the language yourself in PowerPoint or Keynote.`);
			const fixable = [...resolved, ...detected];
			if (ctx.report("language", slide.number, {
				count,
				severity: unresolved || detected.length ? "review" : "fail",
				canFix: fixable.length > 0,
				changes: fixable.length,
				detail: parts.join(" ")
			}) && fixable.length) {
				for (const { run, lang } of fixable) ensureRunProps(run).setAttribute("lang", lang);
				ctx.pkg.touch(slide.path);
			}
		});
		if (deckLanguage) {
			const missing = defaultDefs.filter((def) => !def.getAttribute("lang"));
			if (missing.length && ctx.report("language", 0, {
				count: 1,
				severity: "fail",
				detail: `The presentation has no default language. It uses only ${deckLanguage}, so that is set as the default.`
			})) {
				for (const def of missing) def.setAttribute("lang", deckLanguage);
				ctx.pkg.touch("ppt/presentation.xml");
			}
		}
	}
	function hyperlinkColour(run, slide) {
		const rPr = kid(run, NS.a, "rPr");
		const link = kid(rPr, NS.a, "hlinkClick");
		if (!rPr || !link || linkUsesTextColour(link)) return null;
		const ref = rPr.ownerDocument.createElementNS(NS.a, "a:schemeClr");
		ref.setAttribute("val", "hlink");
		return resolveColour(ref, slide);
	}
	/** The highlighter colour behind a run, which hides whatever is behind the text box. */
	function highlightOf(run, slide) {
		const highlight = kid(kid(run, NS.a, "rPr"), NS.a, "highlight");
		if (!highlight) return null;
		const choice = kids(highlight, NS.a)[0];
		const rgb = resolveColour(choice, slide);
		return rgb && opacity(choice) >= 1 ? {
			kind: "solid",
			rgb
		} : {
			kind: "complex",
			type: "highlight"
		};
	}
	var lowestContrast = (colour, behind) => Math.min(...behind.map((b) => contrast(colour, b)));
	/** Contrast aimed for when new text goes on a picture or pattern. Our own choice, see the README. */
	var BUSY_CONTRAST = 7;
	/** The colour whose lowest contrast is the highest, with dark text and white before pure black. */
	function bestOver(colours, needed) {
		if (colours.length === 1) return bestTextColour(colours[0], needed);
		const higher = (a, b) => lowestContrast(b, colours) > lowestContrast(a, colours) ? b : a;
		const best = higher(DARK_TEXT, LIGHT_TEXT);
		return lowestContrast(best, colours) >= needed ? best : higher(best, BLACK);
	}
	/** Where the words of a text box are, by the estimate used to fit text, and turned with it. */
	function wordsArea(ctx, slide, shape, body) {
		const place = shape.kind === "sp" && !inGroup(shape.el) ? placeOf(shape, slide) : null;
		const setting = (name) => boxSetting(shape, slide, name);
		if (!place || place.flipV || !["horz", null].includes(setting("vert")) || Number(setting("rot") ?? 0) || Number(setting("numCol") ?? 1) > 1) return wholeShape(shape, slide);
		const { box } = place;
		const needs = measure(ctx, slide, shape, body, box.cx, void 0, true);
		const each = kids(body, NS.a, "p").filter((p) => paragraphText(p).trim());
		const reads = (name) => [...new Set(each.map((p) => inheritedParagraph(ctx, slide, shape, p, (pPr) => pPr.getAttribute(name))))];
		const sides = reads("algn");
		const known = sides.length === 1 && !reads("rtl").some((v) => v === "1" || v === "true") && [
			"l",
			"ctr",
			"r",
			null
		].includes(sides[0]);
		const wrapped = setting("wrap") !== "none";
		const cx = known || !wrapped ? wrapped ? Math.min(box.cx, needs.widest) : needs.widest : box.cx;
		const along = (at, room) => at === "start" ? 0 : at === "middle" ? room / 2 : room;
		const anchor = setting("anchor");
		return {
			box: {
				x: box.x + along(!known || sides[0] === "ctr" ? "middle" : sides[0] === "r" ? "end" : "start", box.cx - cx),
				y: box.y + along(anchor === "ctr" ? "middle" : anchor === "b" ? "end" : "start", box.cy - needs.height),
				cx,
				cy: needs.height
			},
			rot: place.rot,
			about: {
				x: box.x + box.cx / 2,
				y: box.y + box.cy / 2
			}
		};
	}
	/**
	* Text on the slide below the contrast the chosen WCAG level needs, against
	* what is really behind it. Text whose background cannot be worked out is
	* added to `unmeasured`, when given, so that it is never passed in silence.
	*/
	function contrastFailures(ctx, slide, unmeasured = []) {
		return withDrawing(slide, () => findContrastFailures(ctx, slide, unmeasured));
	}
	/** Remembers the text that is hard to read now, and later says whether any other text has become so. */
	function watchContrast(ctx, slide) {
		const before = new Set(contrastFailures(ctx, slide).map((f) => f.run));
		return () => contrastFailures(ctx, slide).some((f) => !before.has(f.run));
	}
	function findContrastFailures(ctx, slide, unmeasured) {
		const failures = [];
		const backdrops = /* @__PURE__ */ new Map();
		/** Every colour behind the words of a text box, worked out once for all its runs. */
		const backdrop = (body, shape) => {
			if (!backdrops.has(body)) {
				const area = wordsArea(ctx, slide, shape, body);
				const own = shape.kind === "graphicFrame" ? cellFill(body.parentNode, slide) : shownFill(shape, slide);
				backdrops.set(body, area && backdropOf(ctx, area, own, shape, slide));
			}
			return backdrops.get(body);
		};
		for (const found of slideRuns(slide)) {
			const { run, paragraph, shape, body } = found;
			if (!runText(run).trim() || ctx.hiddenText.has(run)) continue;
			const highlight = highlightOf(run, slide);
			const background = highlight ?? textBackground(body, shape, slide);
			const behind = background.kind === "solid" ? {
				colours: [background.rgb],
				busy: false
			} : highlight ? null : backdrop(body, shape);
			const style = runStyle(run, paragraph, shape, slide, ctx.presentation);
			const own = hyperlinkColour(run, slide) ?? style.colour;
			if (!behind || !own) {
				unmeasured.push(found);
				continue;
			}
			const { colours, busy } = behind;
			const ratios = colours.map((rgb) => contrast(style.alpha < 1 ? blend(own, style.alpha, rgb) : own, rgb));
			const ratio = Math.min(...ratios);
			const needed = ctx.contrastNeeded(isLargeText(style, ctx.pkg.scale));
			if (ratio >= needed) continue;
			const best = bestOver(colours, busy ? Math.max(needed, BUSY_CONTRAST) : needed);
			const bestRatio = lowestContrast(best, colours);
			failures.push({
				run,
				shape,
				body,
				colours,
				ratio,
				highest: Math.max(...ratios),
				needed,
				best,
				bestRatio,
				reachable: bestRatio >= needed
			});
		}
		return failures;
	}
	/**
	* At AAA no text colour reaches 7:1 on a mid-tone, so the panel itself has to
	* change. That can alter brand colours: Automatic leaves this off, and in
	* Review Each Change it waits to be checked. Runs before checkTextContrast,
	* which then gives the text its colour.
	*/
	function checkPanelColour(ctx) {
		for (const slide of ctx.slides()) {
			const stuck = contrastFailures(ctx, slide).filter((f) => !f.reachable && f.colours.length === 1 && !highlightOf(f.run, slide));
			const panels = stuck.filter((f) => backgroundPainter(f.body, f.shape, slide));
			if (!stuck.length) continue;
			const colours = [...new Set(stuck.map((f) => `#${rgbToHex(f.colours[0])}`))].join(", ");
			ctx.mark(`panel-colour:${slide.number}`, slide, stuck.map((f) => f.run));
			if (!ctx.report("panel-colour", slide.number, {
				count: stuck.length,
				severity: "fail",
				canFix: panels.length > 0,
				changes: panels.length,
				detail: `${plural(stuck.length, "text run")} on a colour (${colours}) where no text colour reaches ${stuck[0].needed}:1.` + (panels.length < stuck.length ? " A colour that comes from the template is not changed here; change it in the slide master." : "")
			})) continue;
			for (const f of panels) {
				const now = textBackground(f.body, f.shape, slide);
				if (now.kind === "solid") backgroundPainter(f.body, f.shape, slide)?.(panelColour(now.rgb, f.needed));
			}
			ctx.pkg.touch(slide.path);
		}
	}
	function checkTextContrast(ctx) {
		for (const slide of ctx.slides()) {
			const id = `text-contrast:${slide.number}`;
			let unmeasured = [];
			let failures = contrastFailures(ctx, slide, unmeasured);
			const panels = [...new Map([...failures.filter(isUneven), ...unmeasured.filter(({ run }) => !highlightOf(run, slide))].map((t) => [t.body, t])).values()].filter(({ shape, body }) => shape.kind === "sp" ? kid(shape.el, NS.p, "spPr") : body.parentNode.localName === "tc");
			const offer = panels.length ? "panel" : void 0;
			if (offer && ctx.took(id)) {
				ctx.mark(id, slide, panels.map((t) => t.body));
				if (ctx.report("text-contrast", slide.number, {
					count: panels.length,
					severity: "review",
					canFix: true,
					chosen: true,
					offer,
					detail: `A plain panel is behind the words of ${plural(panels.length, "text box", "text boxes")}, because what was there made them hard to read.`
				})) {
					for (const { shape, body, run } of panels) {
						const colour = runStyle(run, run.parentNode, shape, slide, ctx.presentation).colour;
						const panel = colour && contrast(colour, DARK_TEXT) > contrast(colour, LIGHT_TEXT) ? DARK_TEXT : LIGHT_TEXT;
						if (shape.kind === "sp") setFill(kid(shape.el, NS.p, "spPr"), panel, SPPR_ORDER);
						else paintCell(body.parentNode, panel);
					}
					ctx.pkg.touch(slide.path);
					unmeasured = [];
					failures = contrastFailures(ctx, slide, unmeasured);
				}
			}
			fixContrast(ctx, slide, failures, offer);
			if (unmeasured.length) {
				ctx.mark(id, slide, unmeasured.map((t) => t.run));
				ctx.report("text-contrast", slide.number, {
					count: unmeasured.length,
					severity: "review",
					canFix: false,
					offer,
					detail: `Contrast not measured for ${plural(unmeasured.length, "text run")}, because the colour of the text or of what is behind it cannot be worked out (for example a video, a recoloured picture or a table style that is not in the file). Check by eye that ${unmeasured.length === 1 ? "it is" : "they are"} easy to read.`
				});
			}
		}
	}
	/** True when what is behind the text varies so much that no text colour stands out on all of it. */
	var isUneven = (f) => f.colours.length > 1 && !f.reachable;
	/**
	* Text that no longer fits goes back to its first size, which may be too
	* small to count as large text, so it can need more contrast than it did.
	*/
	function recheckContrast(ctx) {
		if (!ctx.enabled("text-contrast")) return;
		for (const slide of ctx.pkg.slides) {
			if (ctx.options.excluded?.includes(`text-contrast:${slide.number}`)) continue;
			fixContrast(ctx, slide, contrastFailures(ctx, slide).filter((f) => f.reachable));
		}
	}
	function fixContrast(ctx, slide, failures, offer) {
		if (!failures.length) return;
		const id = `text-contrast:${slide.number}`;
		const uneven = failures.filter(isUneven);
		const plain = failures.filter((f) => !isUneven(f));
		ctx.mark(id, slide, failures.map((f) => f.run));
		const reviewed = { reviewed: !!ctx.options.reviewed?.includes(id) };
		const change = (toChange) => {
			for (const { run, best } of toChange) setRunColour(run, best);
			ctx.pkg.touch(slide.path);
		};
		if (plain.length) {
			const lowest = Math.min(...plain.map((f) => f.ratio));
			const reachable = plain.filter((f) => f.reachable);
			const stuck = plain.length - reachable.length;
			const toChange = plain.filter((f) => f.reachable || f.ratio < Math.min(4.5, f.bestRatio));
			if (ctx.report("text-contrast", slide.number, {
				count: plain.length,
				severity: "fail",
				canFix: toChange.length > 0,
				changes: reachable.length,
				...stuck ? reviewed : {},
				detail: `${plural(plain.length, "text run")} below the required contrast. Lowest ratio ${lowest.toFixed(1)}:1.` + (stuck ? ` ${stuck === 1 ? "1 is" : `${stuck} are`} on a colour where no text colour reaches ${plain.find((f) => !f.reachable).needed}:1. Make the panel or background lighter or darker.` : "")
			})) change(toChange);
		}
		if (uneven.length) {
			const better = uneven.filter((f) => f.bestRatio > f.ratio);
			const from = Math.min(...uneven.map((f) => f.ratio)).toFixed(1);
			const to = Math.max(...uneven.map((f) => f.highest)).toFixed(1);
			if (ctx.report("text-contrast", slide.number, {
				count: uneven.length,
				severity: uneven.some((f) => f.highest < f.needed) ? "fail" : "review",
				canFix: better.length > 0,
				changes: better.length,
				...reviewed,
				offer,
				detail: `${plural(uneven.length, "text run")} on a picture, pattern or gradient, where contrast is from ${from}:1 to ${to}:1 and no text colour reaches ${Math.max(...uneven.map((f) => f.needed))}:1 all over.${better.length ? " The text gets the colour that stands out most." : ""} Check by eye that ${uneven.length === 1 ? "it is" : "they are"} easy to read, or put a plain panel behind the words.`
			})) change(better);
		}
	}
	/** The space before or after a paragraph, in EMU, from its own or inherited settings. */
	function paragraphGap(ctx, slide, shape, paragraph, which) {
		const points = inheritedParagraph(ctx, slide, shape, paragraph, (pPr) => {
			const el = kid(pPr, NS.a, which);
			if (!el) return null;
			const pts = kid(el, NS.a, "spcPts")?.getAttribute("val");
			if (pts) return `pt:${pts}`;
			const pct = kid(el, NS.a, "spcPct")?.getAttribute("val");
			return pct ? `pct:${pct}` : null;
		});
		if (!points) return 0;
		const [kind, value] = points.split(":");
		if (kind === "pt") return Number(value) / 100 * 12700;
		const size = Math.max(...runs(paragraph).map((r) => (runStyle(r, paragraph, shape, slide, ctx.presentation).sizeHundredths ?? 1800) / 100), 18);
		return Number(value) / 1e5 * size * 1.2 * 12700;
	}
	/** Height in em of a paragraph's single-spaced lines: that of its tallest font. */
	var lineEm = (ctx, slide, shape, paragraph) => Math.max(0, ...runs(paragraph).map((r) => lineHeight(runFont(r, paragraph, shape, slide, ctx.presentation)))) || 1.2;
	function measure(ctx, slide, shape, body, width, unlistedWidth, realLines = false) {
		const sizeOf = (run, paragraph) => (runStyle(run, paragraph, shape, slide, ctx.presentation).sizeHundredths ?? 1800) / 100;
		const reduction = spacingReduction(body);
		const spacing = (paragraph) => Math.max(.5, lineSpacingOf(ctx, slide, shape, paragraph, realLines ? lineEm(ctx, slide, shape, paragraph) : 1.2, reduction));
		const gap = (paragraph, which) => paragraphGap(ctx, slide, shape, paragraph, which);
		return estimateText(body, width, sizeOf, spacing, (run, paragraph) => averageGlyphWidth(runFont(run, paragraph, shape, slide, ctx.presentation), unlistedWidth), (paragraph, index) => ({
			indent: Math.max(0, Number(inheritedParagraph(ctx, slide, shape, paragraph, (pPr) => pPr.getAttribute("marL")) ?? 0)),
			before: index === 0 ? 0 : gap(paragraph, "spcBef"),
			after: gap(paragraph, "spcAft")
		}), realLines ? (paragraph) => lineEm(ctx, slide, shape, paragraph) : void 0);
	}
	function snapshotText(ctx) {
		const out = /* @__PURE__ */ new Map();
		for (const slide of ctx.slides()) {
			const list = [];
			for (const { body, shape } of textBodies(slide.doc)) {
				if (shape.kind !== "sp" || !isUpright(shape)) continue;
				const box = shapeBox(shape, slide);
				if (!box) continue;
				const sizes = /* @__PURE__ */ new Map();
				const spacing = /* @__PURE__ */ new Map();
				const lines = /* @__PURE__ */ new Map();
				let smallest = 1e400;
				for (const paragraph of kids(body, NS.a, "p")) {
					const lnSpc = path(paragraph, NS.a, "pPr", "lnSpc");
					lines.set(paragraph, lineEm(ctx, slide, shape, paragraph));
					spacing.set(paragraph, lnSpc ? lnSpc.cloneNode(true) : null);
					for (const part of sizedParts(paragraph)) sizes.set(part, sizeHolder(part)?.getAttribute("sz") ?? null);
					for (const run of runs(paragraph)) if (runText(run).trim()) smallest = Math.min(smallest, (runStyle(run, paragraph, shape, slide, ctx.presentation).sizeHundredths ?? 1800) / 100);
				}
				const normAutofit = path(body, NS.a, "bodyPr", "normAutofit");
				const autofit = normAutofit ? {
					fontScale: normAutofit.getAttribute("fontScale"),
					lnSpcReduction: normAutofit.getAttribute("lnSpcReduction")
				} : null;
				const needs = measure(ctx, slide, shape, body, box.cx);
				list.push({
					shape,
					body,
					box: { ...box },
					needed: needs.height,
					widest: needs.widest,
					atLeast: measure(ctx, slide, shape, body, box.cx, NARROWEST_WIDTH),
					sizes,
					lines,
					smallest,
					spacing,
					autofit
				});
			}
			out.set(slide, list);
		}
		return out;
	}
	function restoreSizes(snap) {
		for (const [part, sz] of snap.sizes) if (sz === null) sizeHolder(part)?.removeAttribute("sz");
		else (sizeHolder(part) ?? ensureRunProps(part)).setAttribute("sz", sz);
		restoreAutofit(snap, "fontScale");
	}
	/** Puts back PowerPoint's own shrinking: the text scale with the sizes, the reduction with the line spacing. */
	function restoreAutofit(snap, name) {
		const value = snap.autofit?.[name];
		if (value) path(snap.body, NS.a, "bodyPr", "normAutofit")?.setAttribute(name, value);
	}
	function restoreSpacing(snap) {
		for (const [paragraph, original] of snap.spacing) {
			const pPr = kid(paragraph, NS.a, "pPr");
			const current = pPr ? kid(pPr, NS.a, "lnSpc") : null;
			if (current) remove(current);
			if (original && pPr) insertOrdered(pPr, original, PPR_ORDER);
		}
		restoreAutofit(snap, "lnSpcReduction");
	}
	/** True when a fix changed the size of any run in this text. */
	function wasEnlarged(snap) {
		return [...snap.sizes].some(([part, sz]) => (sizeHolder(part)?.getAttribute("sz") ?? null) !== sz);
	}
	/**
	* Puts the plainer wording a person chose in place of the paragraph it was
	* written for. The paragraph keeps the look of its longest run of text.
	* shortcut: a link in the paragraph is lost and listed to check, keep it when the engine is told which new words it belongs on.
	*/
	function replaceWording(ctx) {
		for (const slide of ctx.pkg.slides) {
			const wording = ctx.options.newWording?.[String(slide.number)];
			if (!wording) continue;
			const chosen = textBodies(slide.doc).flatMap(({ body }) => kids(body, NS.a, "p")).flatMap((p) => {
				const written = paragraphText(p).trim();
				const words = plainText(Object.hasOwn(wording, written) ? wording[written] : "").replace(/\s+/g, " ").trim();
				const [longest] = kids(p, NS.a, "r").sort((a, b) => runText(b).length - runText(a).length);
				return words && longest ? [{
					p,
					words,
					longest
				}] : [];
			});
			if (!chosen.length) continue;
			const lostLink = chosen.some(({ p, longest }) => runs(p).some((run) => run !== longest && path(run, NS.a, "rPr", "hlinkClick")));
			const id = `long-sentences:${slide.number}`;
			ctx.mark(id, slide, chosen.map(({ p }) => p));
			if (!ctx.report("long-sentences", slide.number, {
				count: chosen.length,
				severity: "suggestion",
				canFix: true,
				chosen: true,
				reviewed: !lostLink || !!ctx.options.reviewed?.includes(id),
				detail: `${plural(chosen.length, "paragraph")} replaced with the plain-English wording you chose.${lostLink ? " It had a link, which is gone. Add it again if it is needed." : ""}`
			})) continue;
			for (const { p, words, longest } of chosen) {
				for (const part of kids(p, NS.a)) if (part !== longest && [
					"r",
					"br",
					"fld"
				].includes(part.localName)) remove(part);
				kid(longest, NS.a, "t").textContent = words;
			}
			ctx.pkg.touch(slide.path);
		}
	}
	/** How many pieces of text a fix made larger, and how many paragraphs to the line spacing wanted. */
	function changesLeft(snap) {
		const lnSpc = (el) => path(el, NS.a, "spcPct")?.getAttribute("val") ?? null;
		return {
			sizes: wasEnlarged(snap) ? [...snap.sizes].filter(([part, sz]) => enlarged.has(part) && (sizeHolder(part)?.getAttribute("sz") ?? null) !== sz).length : 0,
			spacing: spacingChanged(snap) ? [...snap.spacing].filter(([p, original]) => paragraphText(p).trim() && ["150000", "100000"].includes(lnSpc(path(p, NS.a, "pPr", "lnSpc")) ?? "") && lnSpc(path(p, NS.a, "pPr", "lnSpc")) !== lnSpc(original)).length : 0
		};
	}
	/** True when a fix changed the line spacing of any paragraph in this text. */
	function spacingChanged(snap) {
		const value = (lnSpc) => lnSpc ? `${kids(lnSpc, NS.a).map((k) => `${k.localName}=${k.getAttribute("val")}`).join()}` : "";
		return [...snap.spacing].some(([paragraph, original]) => value(path(paragraph, NS.a, "pPr", "lnSpc")) !== value(original));
	}
	/** Space kept clear at the bottom of the slide when text grows or is split, in EMU (0.25 inch). */
	var BOTTOM_MARGIN = 228600;
	/**
	* Lists that a reader sees as one row of columns: upright body text boxes
	* with two or more paragraphs, level at the top (within 2% of the slide's
	* height) and not overlapping from left to right.
	*/
	function sideBySide(snaps, slide, slideHeight) {
		const lists = snaps.flatMap((snap) => {
			const box = shapeBox(snap.shape, slide);
			const written = kids(snap.body, NS.a, "p").filter((p) => paragraphText(p).trim()).length;
			return box && snap.shape.role === "body" && written > 1 ? [{
				snap,
				box
			}] : [];
		});
		const rows = [];
		for (const list of lists) {
			const row = rows.find((r) => r.every(({ box }) => Math.abs(box.y - list.box.y) <= slideHeight * .02 && (box.x + box.cx <= list.box.x || list.box.x + list.box.cx <= box.x)));
			if (row) row.push(list);
			else rows.push([list]);
		}
		return rows.filter((r) => r.length > 1);
	}
	/** Extra width allowed for list items whose letters are wider than average, such as "Secondary Navigation". */
	var WIDTH_CAUTION = 1.1;
	/**
	* Lists side by side stay level only while their items take the same number
	* of lines. Where the fixes made an item wider, so that it may now wrap, the
	* text box is widened into the empty space to its right, by at most half of
	* it, so the columns still read as separate. Nothing visible moves: only
	* left-aligned text in boxes with no fill or outline is widened.
	*/
	function widenColumns(ctx, slide, row) {
		const around = [
			slide.doc,
			slide.layout,
			slide.master
		].flatMap((doc) => doc ? shapes(doc, { intoGroups: false }).filter((s) => doc === slide.doc || !s.placeholder).map((s) => ({
			el: s.el,
			box: shapeBox(s, slide)
		})) : []);
		for (const column of row) {
			const { snap, box } = column;
			const right = box.x + box.cx;
			const now = measure(ctx, slide, snap.shape, snap.body, box.cx, NARROWEST_WIDTH).widths;
			const grown = [...now].filter(([p, width]) => {
				const was = snap.atLeast.widths.get(p);
				return was !== void 0 && was <= box.cx && width > was;
			}).map(([, width]) => width);
			if (!grown.some((width) => width * WIDTH_CAUTION > box.cx)) continue;
			if (![...now.keys()].every((p) => {
				const read = (name) => inheritedParagraph(ctx, slide, snap.shape, p, (pPr) => pPr.getAttribute(name) || null);
				return ["l", null].includes(read("algn")) && !on(read("rtl"));
			}) || path(snap.body, NS.a, "bodyPr")?.getAttribute("wrap") === "none" || !hasInvisibleEdges(snap.shape, slide)) continue;
			let limit = ctx.pkg.slideWidth;
			for (const { el, box: other } of around) {
				if (!other || el === snap.shape.el || other.y >= box.y + box.cy || other.y + other.cy <= box.y) continue;
				if (other.x >= right) limit = Math.min(limit, other.x);
				else if (other.x + other.cx >= right) limit = Math.min(limit, other.x + other.cx);
			}
			const widest = right + (limit - right) / 2 - box.x;
			const wanted = Math.max(0, ...grown.filter((width) => width <= widest).map((width) => width * WIDTH_CAUTION));
			const cx = Math.min(widest, wanted);
			if (cx <= box.cx) continue;
			column.box = {
				...box,
				cx
			};
			setShapeBox(snap.shape, column.box);
			ctx.pkg.touch(slide.path);
		}
	}
	/**
	* A font with taller lines moves every item of a list down a little more than
	* the last. Where that brings lists side by side close to the bottom of the
	* slide, the extra line height is taken out of the space between the items of
	* all of them, so items keep the step they had and stay level. At least half
	* of each space is kept.
	*/
	function keepSteps(ctx, slide, row) {
		const { slideHeight } = ctx.pkg;
		const lowest = slideHeight * (1 - BOTTOM_MARGIN / 6858e3);
		if (row.some(({ snap }) => wasEnlarged(snap) || spacingChanged(snap))) return;
		if (!row.some(({ snap, box }) => box.y + measure(ctx, slide, snap.shape, snap.body, box.cx, void 0, true).height > lowest)) return;
		for (const { snap } of row) kids(snap.body, NS.a, "p").forEach((paragraph, index) => {
			const taller = lineEm(ctx, slide, snap.shape, paragraph) - (snap.lines.get(paragraph) ?? 1e400);
			const gap = paragraphGap(ctx, slide, snap.shape, paragraph, "spcBef");
			if (index === 0 || taller <= 0 || gap <= 0) return;
			const size = Math.max(0, ...runs(paragraph).map((r) => (runStyle(r, paragraph, snap.shape, slide, ctx.presentation).sizeHundredths ?? 1800) / 100));
			const less = Math.max(gap / 2, gap - taller * size * 12700);
			const pPr = ensureParagraphProps(paragraph);
			const own = kid(pPr, NS.a, "spcBef");
			if (own) remove(own);
			const spcBef = make(slide.doc, NS.a, "a:spcBef");
			spcBef.appendChild(make(slide.doc, NS.a, "a:spcPts", { val: String(Math.round(less / 12700 * 100)) }));
			insertOrdered(pPr, spcBef, PPR_ORDER);
			ctx.pkg.touch(slide.path);
		});
	}
	/**
	* Returns the original slide numbers that were given a comment. When `plans`
	* is given, a list that would run below the slide is split instead: the
	* first level 1 bullet that does not fit, and everything after it, is kept
	* for new slides (see split.ts), and its plan is added to `plans`.
	*/
	function keepTextOnSlide(ctx, snapshots, plans) {
		if (ctx.mode !== "apply") return [];
		const { slideWidth, slideHeight } = ctx.pkg;
		const flagged = [];
		for (const slide of ctx.slides()) {
			let splitHere = false;
			const kept = [];
			/** What the comment can truthfully say about the line spacing of text that gave back its larger size. */
			const afterSizes = (snap) => {
				if (matched.has(snap)) return "nothing";
				return kids(snap.body, NS.a, "p").filter((p) => paragraphText(p).trim()).every((p) => Number(inheritedParagraph(ctx, slide, snap.shape, p, (pPr) => path(pPr, NS.a, "lnSpc", "spcPct")?.getAttribute("val") ?? null) ?? 0) - spacingReduction(snap.body) >= 15e4) ? "spacing" : "original";
			};
			const obstacles = [
				slide.doc,
				slide.layout,
				slide.master
			].flatMap((doc) => doc ? shapes(doc, { intoGroups: false }).filter((s) => (doc === slide.doc || !s.placeholder) && (s.kind !== "sp" || s.role === "footer" || desc(s.el, NS.a, "t").length || desc(s.el, NS.a, "blip").length)).map((s) => ({
				el: s.el,
				box: shapeBox(s, slide)
			})) : []);
			const roomFor = (snap, box) => {
				const noWrap = path(snap.body, NS.a, "bodyPr")?.getAttribute("wrap") === "none";
				let room = slideHeight - box.y;
				let width = slideWidth - box.x;
				for (const { el, box: other } of obstacles) {
					if (!other || el === snap.shape.el) continue;
					if (other.y > box.y && other.x < box.x + box.cx && other.x + other.cx > box.x) room = Math.min(room, other.y - box.y - 50800);
					if (other.x > box.x && other.y < box.y + box.cy && other.y + other.cy > box.y) width = Math.min(width, other.x - box.x - 50800);
				}
				room = Math.min(room, Math.max(slideHeight - BOTTOM_MARGIN - box.y, box.cy));
				const before = kids(snap.body, NS.a, "p").every((p) => runs(p).every((r) => isMeasuredFont(runFont(r, p, snap.shape, slide, ctx.presentation)))) ? snap.atLeast : {
					height: snap.needed,
					widest: snap.widest
				};
				const fits = (n, cy) => n.height <= Math.max(Math.min(cy, room), before.height) && (!noWrap || n.widest <= Math.max(before.widest, width));
				return {
					room,
					fits
				};
			};
			const matched = /* @__PURE__ */ new Set();
			const enlargedBefore = (snapshots.get(slide) ?? []).filter(wasEnlarged);
			const spacedBefore = (snapshots.get(slide) ?? []).filter(spacingChanged);
			for (const row of sideBySide(snapshots.get(slide) ?? [], slide, slideHeight)) {
				widenColumns(ctx, slide, row);
				if (row.some(({ snap, box }) => {
					const { room, fits } = roomFor(snap, box);
					const needs = measure(ctx, slide, snap.shape, snap.body, box.cx);
					return spacingChanged(snap) && !fits(needs, Math.max(box.cy, Math.min(needs.height, room)));
				})) {
					for (const { snap } of row) if (spacingChanged(snap)) {
						restoreSpacing(snap);
						matched.add(snap);
					}
					ctx.pkg.touch(slide.path);
				}
				keepSteps(ctx, slide, row);
			}
			for (const snap of snapshots.get(slide) ?? []) {
				const box = shapeBox(snap.shape, slide);
				if (!box) continue;
				const { room, fits } = roomFor(snap, box);
				const now = measure(ctx, slide, snap.shape, snap.body, box.cx);
				if (fits(now, box.cy)) continue;
				if (room > box.cy && fits(now, Math.min(now.height, room))) {
					setShapeBox(snap.shape, {
						...box,
						cy: Math.min(now.height, room)
					});
					ctx.pkg.touch(slide.path);
					continue;
				}
				if (plans && !splitHere && snap.shape.role === "body" && snap.shape.placeholder && canCopySlide(slide)) {
					const plan = planSplit(snap.body, room, (body) => measure(ctx, slide, snap.shape, body, box.cx).height);
					if (plan) {
						const split = {
							slide,
							shape: snap.shape,
							box,
							...plan
						};
						applyFirstPage(split);
						plans.push(split);
						splitHere = true;
						ctx.pkg.touch(slide.path);
						const note = ` Text that would have run below the slide was moved onto ${plan.pages.length === 2 ? "a new slide" : `${plan.pages.length - 1} new slides`} after it, from the first level 1 bullet that did not fit.`;
						const item = ctx.items.find((i) => i.slide === slide.number && ["larger-text", "line-spacing"].includes(i.checkId) && (i.status === "fixed" || i.status === "needs-review")) ?? ctx.items.find((i) => i.checkId === "dyslexia-font" && (i.slide === slide.number || i.slide === 0));
						if (item && !item.detail.includes(note)) item.detail += note;
						continue;
					}
				}
				if (!wasEnlarged(snap) && !spacingChanged(snap)) {
					if (snap.shape.role !== "title") {
						kept.push({
							snap,
							kept: "font"
						});
						ctx.pkg.touch(slide.path);
					}
					continue;
				}
				ctx.pkg.touch(slide.path);
				if (wasEnlarged(snap)) {
					restoreSizes(snap);
					const smaller = measure(ctx, slide, snap.shape, snap.body, box.cx);
					if (fits(smaller, box.cy)) {
						kept.push({
							snap,
							kept: afterSizes(snap)
						});
						continue;
					}
					if (room > box.cy && fits(smaller, Math.min(smaller.height, room))) {
						setShapeBox(snap.shape, {
							...box,
							cy: Math.min(smaller.height, room)
						});
						kept.push({
							snap,
							kept: afterSizes(snap)
						});
						continue;
					}
					const spaced = spacingChanged(snap);
					restoreSpacing(snap);
					kept.push({
						snap,
						kept: spaced ? "nothing" : afterSizes(snap)
					});
				} else {
					restoreSpacing(snap);
					kept.push({
						snap,
						kept: "size"
					});
				}
			}
			for (const snap of matched) if (!kept.some((k) => k.snap === snap)) kept.push({
				snap,
				kept: "matched"
			});
			if (!kept.length) continue;
			flagged.push(slide.number);
			const min = ctx.minimumPoints;
			for (const { snap, kept: what } of kept) {
				const original = Number.isFinite(snap.smallest) ? ` (smallest ${snap.smallest} pt)` : "";
				const where = snap.shape.name ? `"${snap.shape.name}"` : "this text box";
				const text = what === "font" ? `The text in ${where} may run below this slide in the new font. For easier reading, split this content over two or more slides so the text fits comfortably.` : what === "matched" ? `The text in ${where} keeps its original line spacing. Lists side by side share the same spacing, and with 1.5 line spacing they would not all fit on this slide. For easier reading, use 1.5 line spacing and split this content over two or more slides.` : what === "size" ? `The text in ${where} keeps its original line spacing, because with 1.5 line spacing it would not fit on this slide. For easier reading, use 1.5 line spacing and split this content over two or more slides so the text fits comfortably.` : what === "original" ? `The text in ${where} was left at its original size${original}, because at ${min} pt it would not fit on this slide. For easier reading, use ${ctx.settings.font} at ${min} pt or larger, and split this content over two or more slides so the text fits comfortably.` : what === "spacing" ? `The text in ${where} was left at its original size${original}, because at ${min} pt it would not fit on this slide. It now has 1.5 line spacing. For easier reading, use ${ctx.settings.font} at ${min} pt or larger, and split this content over two or more slides so the text fits comfortably.` : `The text in ${where} was left at its original size${original} and line spacing, because at ${min} pt it would not fit on this slide, and with 1.5 line spacing it would not fit either. For easier reading, use ${ctx.settings.font} at ${min} pt or larger with 1.5 line spacing, and split this content over two or more slides so the text fits comfortably.`;
				addSlideComment(ctx.pkg, slide, text, ctx.options.commentDate ?? "2026-01-01T00:00:00.000");
			}
			for (const [checkId, before, kind] of [[
				"larger-text",
				enlargedBefore,
				"sizes"
			], [
				"line-spacing",
				spacedBefore,
				"spacing"
			]]) {
				const item = ctx.items.find((i) => i.slide === slide.number && i.checkId === checkId);
				const gaveBack = before.some((snap) => !(kind === "sizes" ? wasEnlarged(snap) : spacingChanged(snap)));
				if (!item || !item.changed || !gaveBack) continue;
				if (!item.detail.includes("comment on the slide")) item.detail += " Some text would not fit with this change, so that text was left as it was, with a comment on the slide explaining what to do.";
				item.changed = (snapshots.get(slide) ?? []).reduce((n, snap) => n + changesLeft(snap)[kind], 0);
				if (!item.changed) ctx.flag(item);
			}
		}
		return flagged;
	}
	// engine/src/checks-hidden.ts
	/** Share of a text box an object in front must cover. */
	var COVERED = .98;
	/** Contrast at or below which text cannot be told from its background. */
	var SAME_COLOUR = 1.05;
	var SEE_THROUGH = .05;
	var TINY_POINTS = 2;
	/** Zero-width characters with no use between Latin letters. Joiners and direction marks change how other scripts are drawn, so they are kept. */
	var INVISIBLE = /(\u{1F3F4}[\u{E0020}-\u{E007F}]+)|[\u200B\u2060-\u2064\u180E\uFEFF\u{E0000}-\u{E007F}]/gu;
	/** Scripts with no spaces between words, where a zero-width space marks where a line may break. */
	var NO_SPACES = /[\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
	var visible = (text) => text.replace(INVISIBLE, (found, flag) => flag ?? (found === "​" && NO_SPACES.test(text) ? found : ""));
	var isHidden = (el) => ["1", "true"].includes(shapeInfo(el).cNvPr?.getAttribute("hidden") ?? "");
	/** Why nobody can see the whole object, or null when it can be seen. */
	function whyHidden(ctx, slide, shape, animated) {
		for (let el = shape.el; el && el.localName !== "spTree"; el = el.parentNode) if ((el === shape.el || el.localName === "grpSp") && isHidden(el)) return "hidden in the Selection Pane";
		const box = drawnBox(shape, slide);
		if (!box) return null;
		if (box.x + box.cx <= 0 || box.y + box.cy <= 0 || box.x >= ctx.pkg.slideWidth || box.y >= ctx.pkg.slideHeight) return "off the slide";
		return overlapping(shape, slide).inFront.some(({ info, share, exact }) => share >= COVERED && exact && !isHidden(info.el) && !animated.has(String(info.id)) && isOpaque(info, slide)) ? "behind another object" : null;
	}
	/** True for a plain rectangle that lets nothing show through. shortcut: other shapes are not measured, add them if text is found behind one. */
	function isOpaque({ el, kind }, slide) {
		if (kid(kid(el, NS.p, "spPr"), NS.a, "prstGeom")?.getAttribute("prst") !== "rect") return false;
		if (kind === "sp") return ownFill(el, slide)?.kind === "solid";
		const blip = kind === "pic" ? desc(el, NS.a, "blip")[0] : void 0;
		const target = slide.rels.find((r) => r.id === blip?.getAttributeNS(NS.r, "embed"))?.target;
		return !!blip && !kid(blip, NS.a, "alphaModFix") && /\.jpe?g$/i.test(target ?? "");
	}
	/** Why a run cannot be seen although its text box can, or null. */
	function whyRunHidden(ctx, slide, shape, body, paragraph, run) {
		const warp = path(body, NS.a, "bodyPr", "prstTxWarp")?.getAttribute("prst") ?? "textNoShape";
		const style = runStyle(run, paragraph, shape, slide, ctx.presentation);
		if (warp === "textNoShape" && style.sizeHundredths !== null && style.sizeHundredths / 100 / ctx.pkg.scale <= TINY_POINTS) return `${TINY_POINTS} pt or smaller`;
		const rPr = kid(run, NS.a, "rPr");
		const drawn = (el) => !!el && kids(el, NS.a).some((k) => k.localName === "ln" && !kid(k, NS.a, "noFill") && kids(k).length > 0 || /^effect/.test(k.localName) && kids(k).length > 0);
		const spPr = kid(shape.el, NS.p, "spPr");
		if (drawn(rPr) || spPr && kids(spPr, NS.a).some((k) => /^effect/.test(k.localName) && kids(k).length > 0)) return null;
		if (style.alpha <= SEE_THROUGH || fillOf(rPr, slide, true)?.kind === "none") return "see-through";
		if (!style.colour || kid(rPr, NS.a, "hlinkClick")) return null;
		const highlight = highlightOf(run, slide);
		const background = highlight ?? textBackground(body, shape, slide);
		if (background.kind !== "solid" || contrast(style.colour, background.rgb) > SAME_COLOUR) return null;
		if (!highlight && shape.kind === "sp" && (ownFill(shape.el, slide)?.kind ?? "none") === "none") {
			const nearest = overlapping(shape, slide).behind.find(({ info }) => info.kind === "pic" || info.kind === "graphicFrame" || (ownFill(info.el, slide)?.kind ?? "none") !== "none");
			if (nearest && (nearest.share < .9 || !nearest.exact)) return null;
		}
		return "the same colour as its background";
	}
	/** Takes out a text box, the wrapper and groups it leaves empty, and the ends of lines joined to it. */
	function removeShape(slide, shape) {
		let el = shape.el;
		for (;;) {
			const parent = el.parentNode;
			remove(el);
			if (parent.localName === "Choice" && !kids(parent).length) el = parent.parentNode;
			else if (parent.localName === "grpSp" && !kids(parent).some((k) => ![
				"nvGrpSpPr",
				"grpSpPr",
				"extLst"
			].includes(k.localName))) el = parent;
			else break;
		}
		if (shapes(slide.doc).some((s) => s.id === shape.id)) return;
		for (const end of [...desc(slide.doc, NS.a, "stCxn"), ...desc(slide.doc, NS.a, "endCxn")]) if (end.getAttribute("id") === String(shape.id)) remove(end);
	}
	function removeRuns(slide, shape, body, hidden) {
		for (const p of kids(body, NS.a, "p")) {
			const found = runs(p).filter((r) => hidden.has(r));
			for (const run of found) remove(run);
			if (found.length && !paragraphText(p).trim() && kids(body, NS.a, "p").length > 1) remove(p);
		}
		if (shape.kind === "sp" && !kids(body, NS.a, "p").some((p) => kids(p).some((k) => k.localName !== "pPr" && k.localName !== "endParaRPr")) && hasInvisibleEdges(shape, slide)) return removeShape(slide, shape);
		const choice = shape.el.parentNode;
		if (choice.localName === "Choice") for (const copy of kids(choice.parentNode, NS.mc, "Fallback")) remove(copy);
	}
	/**
	* Finds hidden text and takes it out of the copy, for a person to check. Runs
	* first, so that no later check brings the text into view (see
	* Context.hiddenText) or uses it, for example as a title. The analysis takes
	* it out too, of a deck that is never saved.
	*/
	function checkHiddenText(ctx) {
		for (const slide of ctx.pkg.slides) {
			if (isAddedSlide(slide)) continue;
			const timing = kid(slide.doc.documentElement, NS.p, "timing");
			const animated = new Set((timing ? [...desc(timing, NS.p, "spTgt"), ...desc(timing, NS.p, "bldP")] : []).map((t) => t.getAttribute("spid") ?? ""));
			const found = [];
			withDrawing(slide, () => {
				const whole = /* @__PURE__ */ new Set();
				for (const { body, shape } of textBodies(slide.doc)) {
					if (shape.role === "title" || shape.role === "footer" || animated.has(String(shape.id)) || whole.has(shape.el)) continue;
					const all = (shape.kind === "sp" ? [body] : desc(shape.el, NS.a, "txBody")).flatMap((b) => kids(b, NS.a, "p")).flatMap((paragraph) => runs(paragraph).map((run) => ({
						paragraph,
						run
					})));
					const words = (list) => list.map(({ run }) => textOf(kid(run, NS.a, "t"))).join(" ").replace(/\s+/g, " ").trim();
					const why = words(all) && whyHidden(ctx, slide, shape, animated);
					if (why) {
						whole.add(shape.el);
						for (const { run } of all) ctx.hiddenText.add(run);
						found.push({
							text: words(all),
							why,
							take: () => removeShape(slide, shape)
						});
						continue;
					}
					const reasons = all.filter(({ run, paragraph }) => paragraph.parentNode === body && textOf(kid(run, NS.a, "t")).trim()).map((r) => ({
						...r,
						why: whyRunHidden(ctx, slide, shape, body, r.paragraph, r.run)
					})).filter((r) => r.why);
					if (!reasons.length) continue;
					for (const { run } of reasons) ctx.hiddenText.add(run);
					found.push({
						text: words(reasons),
						why: [...new Set(reasons.map((r) => r.why))].join(" or "),
						take: () => removeRuns(slide, shape, body, new Set(reasons.map((r) => r.run)))
					});
				}
			});
			const marked = desc(slide.doc, NS.a, "t").filter((t) => visible(textOf(t)) !== textOf(t));
			if (!found.length && !marked.length) continue;
			const characters = marked.reduce((n, t) => n + [...textOf(t)].length - [...visible(textOf(t))].length, 0);
			const quotes = found.slice(0, 5).map(({ text, why }) => `“${text.length > 80 ? `${text.slice(0, 80).trimEnd()}…` : text}” (${why})`).join(", ");
			const id = `hidden-text:${slide.number}`;
			const detail = [found.length ? `${plural(found.length, "piece")} of text that cannot be seen on the slide, but that screen readers and copying can still find: ${quotes}${found.length > 5 ? ` and ${found.length - 5} more` : ""}. Check that nobody needs ${found.length === 1 ? "it" : "them"}.` : "", characters ? `${plural(characters, "invisible character")} in the text, which can stop searches and screen readers finding the right words.` : ""].filter(Boolean).join(" ");
			const fix = ctx.report("hidden-text", slide.number, {
				count: found.length + (marked.length ? 1 : 0),
				severity: "suggestion",
				detail,
				canFix: !found.length || !ctx.options.suggestAsComments,
				reviewed: !found.length || !!ctx.options.reviewed?.includes(id)
			});
			if (!fix && ctx.mode === "apply") continue;
			for (const t of marked) t.textContent = visible(textOf(t));
			for (const { take } of found) take();
			if (fix) ctx.pkg.touch(slide.path);
		}
	}
	// engine/src/captions.ts
	var TRACKS_URI = "{3AFAAA56-56D3-431D-BCD4-E75A35582382}";
	var TRACK_LINK = "http://schemas.microsoft.com/office/2017/04/relationships/track";
	/** The time a caption line gives, in seconds, or null. WebVTT writes 00:01.500 and SRT 00:00:01,500. */
	function seconds(time) {
		const found = /^(?:(\d+):)?([0-5]?\d):([0-5]?\d)(?:[.,](\d{1,3}))?$/.exec(time);
		return found ? Number(found[1] ?? 0) * 3600 + Number(found[2]) * 60 + Number(found[3]) + Number(`0.${found[4] ?? 0}`) : null;
	}
	/**
	* Reads captions written as WebVTT (.vtt) or SubRip (.srt). `problem` is the
	* number of the first line that cannot be used, or null: words with no time
	* above them, or a time that is not written the right way.
	*/
	function readCaptions(source) {
		const cues = [];
		let problem = null;
		const lines = plainText(source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n")).split("\n");
		for (let i = 0; i < lines.length; i++) {
			if (!lines[i].trim()) continue;
			let from = i;
			while (i < lines.length && lines[i].trim()) i++;
			if (/^WEBVTT\b/.test(lines[from])) while (from < i && !lines[from].includes("-->")) from++;
			const block = lines.slice(from, i);
			if (!block.length || /^(NOTE|STYLE|REGION)\b/.test(block[0])) continue;
			const at = block[0].includes("-->") ? 0 : 1;
			const [start, end] = (block[at] ?? "").split("-->").map((time) => seconds(time.trim().split(/\s/)[0]));
			const text = block.slice(at + 1).map((line) => line.trim()).join("\n");
			if (start == null || end == null || end <= start) problem ?? (problem = from + at + 1);
			else if (text) cues.push({
				start,
				end,
				text
			});
		}
		return {
			cues: cues.sort((a, b) => a.start - b.start),
			problem
		};
	}
	var two = (n) => String(Math.floor(n)).padStart(2, "0");
	var clock = (time) => {
		const ms = Math.round(time * 1e3);
		return `${two(ms / 36e5)}:${two(ms / 6e4 % 60)}:${two(ms / 1e3 % 60)}.${String(ms % 1e3).padStart(3, "0")}`;
	};
	/** A "<" that starts no tag or time. Players read one as a tag and hide the words after it. */
	var LONE_LESS_THAN = /<(?!\/?(?:[bciuv]|rt|ruby|lang|font)\b[^<>]*>|[\d:.]+>)/gi;
	var writeCaptions = (cues) => `WEBVTT\n\n${cues.map(({ start, end, text }) => `${clock(start)} --> ${clock(end)}\n${text.replace(/-->/g, "→").replace(LONE_LESS_THAN, "&lt;").replace(/\n\s*\n/g, "\n")}\n`).join("\n")}`;
	var mediaOf = (video) => desc(video, NS.p14, "media").find((m) => m.getAttributeNS(NS.r, "embed")) ?? null;
	/** The video file in the deck, or null for one that is linked or online. */
	function videoPath(slide, video) {
		const id = mediaOf(video)?.getAttributeNS(NS.r, "embed");
		const link = slide.rels.find((r) => r.id === id);
		return link && !link.external ? link.target : null;
	}
	var hasCaptions = (video) => desc(video, NS.p173, "track").length > 0;
	function languageName(lang) {
		try {
			return new Intl.DisplayNames(["en"], { type: "language" }).of(lang) ?? lang;
		} catch {
			return lang;
		}
	}
	/** Puts captions into the copy for one embedded video that has none. */
	function addCaptions(pkg, slide, video, cues, lang) {
		const media = mediaOf(video);
		const doc = slide.doc;
		const partPath = nextFreePath(pkg, (n) => `ppt/media/captions${n}.vtt`);
		pkg.putFile(partPath, strToU8(writeCaptions(cues)), "text/vtt");
		const id = pkg.addRelationship(slide.path, TRACK_LINK, relative(slide.path.slice(0, slide.path.lastIndexOf("/")), partPath));
		let extLst = kid(media, NS.p14, "extLst");
		if (!extLst) media.appendChild(extLst = make(doc, NS.p14, "p14:extLst"));
		for (const old of kids(extLst, NS.p, "ext")) if (old.getAttribute("uri") === TRACKS_URI) extLst.removeChild(old);
		const ext = make(doc, NS.p, "p:ext", { uri: TRACKS_URI });
		const info = make(doc, NS.p173, "p173:tracksInfo", { displayLoc: "media" });
		const tracks = make(doc, NS.p173, "p173:trackLst");
		const track = make(doc, NS.p173, "p173:track", {
			id: commentId(partPath),
			label: languageName(lang),
			lang
		});
		track.setAttributeNS(NS.r, "r:embed", id);
		tracks.appendChild(track);
		info.appendChild(tracks);
		ext.appendChild(info);
		extLst.appendChild(ext);
	}
	// engine/src/areas.ts
	var within = (n) => Math.min(1, Math.max(0, n));
	var rounded = (n) => Math.round(n * 1e4) / 1e4;
	/**
	* The areas of every item and picture that was marked, by its id or key. An
	* empty list means it is on the slide but its place cannot be worked out. One
	* that cannot be seen on the slide, such as a title added above it, is left
	* out. Call after every change to the slides, including splitting them.
	*/
	function markedAreas(ctx, copies) {
		const { slideWidth, slideHeight } = ctx.pkg;
		const parts = new Map(ctx.pkg.slides.map((slide) => [slide, [slide.doc, ...copies.filter((c) => c.source === slide).map((c) => c.doc)].map((doc) => ({
			view: {
				...slide,
				doc
			},
			all: null
		}))]));
		const shapesOf = (part) => part.all ?? (part.all = shapes(part.view.doc));
		const out = {};
		for (const [key, { slide, marks }] of ctx.marks) {
			const areas = [];
			let hidden = 0;
			let unknown = 0;
			const pages = parts.get(slide);
			pages.forEach((page, part) => {
				if (marks.has("slide")) {
					areas.push({
						part,
						x: 0,
						y: 0,
						w: 1,
						h: 1
					});
					return;
				}
				shapesOf(pages[0]).forEach(({ el }, index) => {
					const shape = marks.has(el) ? shapesOf(page)[index] : void 0;
					if (!shape) return;
					const box = drawnBox(shape, page.view);
					if (!box) {
						unknown++;
						return;
					}
					const [x, y, right, bottom] = [
						box.x / slideWidth,
						box.y / slideHeight,
						(box.x + box.cx) / slideWidth,
						(box.y + box.cy) / slideHeight
					];
					if (right < 0 || bottom < 0 || x > 1 || y > 1) {
						hidden++;
						return;
					}
					areas.push({
						part,
						x: rounded(within(x)),
						y: rounded(within(y)),
						w: rounded(within(right) - within(x)),
						h: rounded(within(bottom) - within(y))
					});
				});
			});
			if (areas.length || unknown || !hidden) out[key] = areas;
		}
		return out;
	}
	// engine/src/speaking-prompts.ts
	/** The first line of the prompts. It is how a later run knows them, so it never changes. */
	var PROMPTS_HEADING = "Speaking prompts (EverySlide)";
	var REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
	var CT = "application/vnd.openxmlformats-officedocument";
	var notesPath = (slide, pkg) => pkg.rels(slide.path).find((r) => r.type.endsWith("/notesSlide"))?.target;
	var paragraphsIn = (el) => kids(kid(el, NS.p, "txBody") ?? el, NS.a, "p").map((p) => paragraphText(p).trim());
	/** The presenter's own words in a slide's notes, without the prompts, and whether prompts are there. */
	function readNotes(pkg, slide) {
		const part = notesPath(slide, pkg);
		const doc = part ? pkg.xml(part) : null;
		let prompted = false;
		return {
			own: (doc ? shapes(doc) : []).filter((s) => s.role !== "footer" && shapeText(s.el)).flatMap(({ el }) => {
				const lines = paragraphsIn(el);
				const from = lines.indexOf(PROMPTS_HEADING);
				if (from < 0) return lines;
				prompted = true;
				const to = lines.indexOf("", from);
				return [...lines.slice(0, from), ...to < 0 ? [] : lines.slice(to)];
			}).join("\n").trim(),
			prompted
		};
	}
	var NOTES_ROOT = `xmlns:a="${NS.a}" xmlns:r="${NS.r}" xmlns:p="${NS.p}"`;
	var TREE_START = "<p:spTree><p:nvGrpSpPr><p:cNvPr id=\"1\" name=\"\"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>";
	var slidePicture = (place = "") => `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Slide Image Placeholder 1"/><p:cNvSpPr><a:spLocks noGrp="1" noRot="1" noChangeAspect="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldImg"${place && " idx=\"2\""}/></p:nvPr></p:nvSpPr><p:spPr>${place}</p:spPr></p:sp>`;
	var notesBox = (id, place = "") => `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Notes Placeholder ${id - 1}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body"${place && " sz=\"quarter\""} idx="${place ? 3 : 1}"/></p:nvPr></p:nvSpPr><p:spPr>${place}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p/></p:txBody></p:sp>`;
	/** The presentation's notes master, added if there is none, as every notes page needs one. Null when there is no theme to give it. */
	function notesMaster(pkg) {
		const pres = "ppt/presentation.xml";
		const known = pkg.rels(pres).find((r) => r.type.endsWith("/notesMaster"))?.target;
		if (known) return known;
		const theme = pkg.templateParts().find((p) => p.kind === "theme");
		const root = pkg.xml(pres)?.documentElement;
		if (!theme || !root) return null;
		const themePath = nextFreePath(pkg, (n) => `ppt/theme/theme${n}.xml`);
		pkg.putXml(themePath, parseXml(serializeXml(theme.doc)));
		pkg.addContentType(themePath, `${CT}.theme+xml`);
		const links = (part) => part.replace(/([^/]+)$/, "_rels/$1.rels");
		const themeLinks = pkg.xml(links(theme.path));
		if (themeLinks) pkg.putXml(links(themePath), parseXml(serializeXml(themeLinks)));
		const size = kid(root, NS.p, "notesSz");
		const [cx, cy] = [Number(size?.getAttribute("cx")) || 6858e3, Number(size?.getAttribute("cy")) || 9144e3];
		const at = (x, y, w, h) => `<a:xfrm><a:off x="${Math.round(x)}" y="${Math.round(y)}"/><a:ext cx="${Math.round(w)}" cy="${Math.round(h)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>`;
		const width = Math.min(cx * .8, cy * .34 * pkg.slideWidth / pkg.slideHeight);
		const height = width * pkg.slideHeight / pkg.slideWidth;
		const master = nextFreePath(pkg, (n) => `ppt/notesMasters/notesMaster${n}.xml`);
		pkg.putXml(master, parseXml(`<p:notesMaster ${NOTES_ROOT}><p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg>${TREE_START}` + slidePicture(at((cx - width) / 2, cy * .125, width, height)) + notesBox(3, at(cx * .1, cy * .48, cx * .8, cy * .4)) + "</p:spTree></p:cSld><p:clrMap bg1=\"lt1\" tx1=\"dk1\" bg2=\"lt2\" tx2=\"dk2\" accent1=\"accent1\" accent2=\"accent2\" accent3=\"accent3\" accent4=\"accent4\" accent5=\"accent5\" accent6=\"accent6\" hlink=\"hlink\" folHlink=\"folHlink\"/><p:notesStyle><a:lvl1pPr marL=\"0\" algn=\"l\"><a:defRPr sz=\"1200\"><a:solidFill><a:schemeClr val=\"tx1\"/></a:solidFill><a:latin typeface=\"+mn-lt\"/><a:ea typeface=\"+mn-ea\"/><a:cs typeface=\"+mn-cs\"/></a:defRPr></a:lvl1pPr></p:notesStyle></p:notesMaster>"));
		pkg.addContentType(master, `${CT}.presentationml.notesMaster+xml`);
		pkg.addRelationship(master, `${REL}/theme`, relative("ppt/notesMasters", themePath));
		const list = make(root.ownerDocument, NS.p, "p:notesMasterIdLst");
		const entry = make(root.ownerDocument, NS.p, "p:notesMasterId");
		entry.setAttributeNS(NS.r, "r:id", pkg.addRelationship(pres, `${REL}/notesMaster`, relative("ppt", master)));
		list.appendChild(entry);
		insertOrdered(root, list, [
			"sldMasterIdLst",
			"notesMasterIdLst",
			"handoutMasterIdLst",
			"sldIdLst",
			"sldSz",
			"notesSz"
		]);
		pkg.touch(pres);
		return master;
	}
	/** The slide's notes page, added if there is none. */
	function notesPage(pkg, slide) {
		const known = notesPath(slide, pkg);
		const doc = known ? pkg.xml(known) : null;
		if (known) return doc && {
			part: known,
			doc
		};
		const master = notesMaster(pkg);
		if (!master) return null;
		const part = nextFreePath(pkg, (n) => `ppt/notesSlides/notesSlide${n}.xml`);
		const page = parseXml(`<p:notes ${NOTES_ROOT}><p:cSld>${TREE_START}${slidePicture()}${notesBox(3)}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>`);
		pkg.putXml(part, page);
		pkg.addContentType(part, `${CT}.presentationml.notesSlide+xml`);
		pkg.addRelationship(part, `${REL}/notesMaster`, relative("ppt/notesSlides", master));
		pkg.addRelationship(part, `${REL}/slide`, relative("ppt/notesSlides", slide.path));
		pkg.addRelationship(slide.path, `${REL}/notesSlide`, relative(slide.path.slice(0, slide.path.lastIndexOf("/")), part));
		return {
			part,
			doc: page
		};
	}
	/** Puts the prompts above the presenter's own notes, which are not changed. False when the notes cannot be written. */
	function writePrompts(pkg, slide, lines) {
		const page = notesPage(pkg, slide);
		const tree = page && spTree(page.doc);
		if (!page || !tree) return false;
		const notes = () => shapes(page.doc).find((s) => s.placeholder?.type === "body" && kid(s.el, NS.p, "txBody"));
		if (!notes()) tree.appendChild(page.doc.importNode(parseXml(notesBox(maxShapeId(page.doc) + 1).replace("<p:sp>", `<p:sp ${NOTES_ROOT}>`)).documentElement, true));
		const body = kid(notes().el, NS.p, "txBody");
		const first = kid(body, NS.a, "p");
		const paragraph = (text, bold = false) => `<a:p>${text && `<a:r>${bold ? "<a:rPr b=\"1\"/>" : ""}<a:t>${escapeXml(text)}</a:t></a:r>`}</a:p>`;
		const own = paragraphsIn(notes().el).some(Boolean);
		const added = parseXml(`<a:x xmlns:a="${NS.a}">${paragraph(PROMPTS_HEADING, true)}${lines.map((line) => paragraph(line)).join("")}${own ? paragraph("") : ""}</a:x>`);
		for (const p of kids(added.documentElement)) body.insertBefore(page.doc.importNode(p, true), first);
		if (!own && first) body.removeChild(first);
		pkg.touch(page.part);
		return true;
	}
	/** What to say when the alt text has been checked by a person. */
	var DESCRIBE = {
		picture: "Describe the picture",
		chart: "Describe the chart",
		diagram: "Describe the diagram",
		table: "Describe the table",
		equation: "Read the equation aloud",
		video: "Before you play the video, describe it"
	};
	/** What to say when it has not, for one or for several. An unchecked guess is never given to someone to read out. */
	var REMIND = {
		picture: ["Say what the picture shows and why it is here.", (n) => `Say what the ${n} pictures show and why they are here.`],
		chart: ["Say what the chart shows and its main point.", (n) => `Say what the ${n} charts show and their main points.`],
		diagram: ["Say what the diagram shows and its main point.", (n) => `Say what the ${n} diagrams show and their main points.`],
		table: ["Say what the table compares and its main point.", (n) => `Say what the ${n} tables compare and their main points.`],
		equation: ["Read the equation aloud.", (n) => `Read the ${n} equations aloud.`],
		video: ["Say what happens on screen before you play the video.", (n) => `Say what happens on screen before you play each of the ${n} videos.`]
	};
	/** What a listener would miss on a slide, in reading order, with its alt text ('' when nobody has checked it). */
	function visuals(ctx, slide) {
		const images = new Map(slideImages(ctx, slide).map(({ info, shape }) => [shape.el, info]));
		const diagrams = undescribedDiagrams(slide);
		const described = /* @__PURE__ */ new Set();
		const out = [];
		for (const { el, kind, cNvPr } of shapes(slide.doc)) {
			if (described.has(el.parentNode)) {
				described.add(el);
				continue;
			}
			const info = images.get(el);
			if (info) {
				const draft = ctx.options.altText?.[info.key];
				if (!info.decorative) out.push({
					el,
					kind: info.kind,
					alt: info.needsAltText || draft && !draft.reviewed ? "" : info.altText
				});
				continue;
			}
			const isTable = kind === "graphicFrame" && desc(el, NS.a, "tbl").length > 0;
			if (!cNvPr || !isTable && kind !== "grpSp") continue;
			const text = (cNvPr.getAttribute("descr") ?? "").trim();
			const decorative = isDecorative(cNvPr);
			const alt = isPoorAlt(text) ? "" : text;
			if (kind === "grpSp" && (alt || decorative)) described.add(el);
			if (!decorative && (alt || isTable || diagrams.has(el))) out.push({
				el,
				kind: isTable ? "table" : "diagram",
				alt
			});
		}
		return out;
	}
	function promptLines(found) {
		const unchecked = found.filter((v) => !v.alt).map((v) => v.kind);
		const lines = found.map(({ kind, alt }) => {
			const [one, several] = REMIND[kind];
			const n = unchecked.filter((k) => k === kind).length;
			return alt ? `${DESCRIBE[kind]}: ${alt.replace(/\s+/g, " ")}` : n > 1 ? several(n) : one;
		});
		return [...new Set(lines)];
	}
	function checkSpeakingPrompts(ctx) {
		for (const slide of ctx.slides()) {
			if (isAddedSlide(slide) || isContinued(slide)) continue;
			const { own, prompted } = readNotes(ctx.pkg, slide);
			if (prompted) continue;
			const said = squash(own);
			const found = visuals(ctx, slide).filter(({ alt }) => {
				const words = squash(alt);
				return !(words.split(" ").length >= 3 && said.includes(words));
			});
			if (!found.length) continue;
			const written = (ctx.options.speakingPrompts?.[slide.number] ?? "").split("\n").map((line) => line.trim()).filter(Boolean);
			const lines = written.length ? written : promptLines(found);
			ctx.mark(`speaking-prompts:${slide.number}`, slide, found.map((v) => v.el));
			if (ctx.report("speaking-prompts", slide.number, {
				count: lines.length,
				severity: "suggestion",
				suggestion: lines.join("\n"),
				detail: `${plural(found.length, "visual")} to describe aloud for people who cannot see ${found.length === 1 ? "it" : "them"}. The prompts go at the top of the speaker notes.`
			}) && !writePrompts(ctx.pkg, slide, lines)) {
				const item = ctx.items.at(-1);
				item.changed = 0;
				ctx.flag(item);
			}
		}
	}
	// engine/src/checks-slide.ts
	function checkTiming(ctx) {
		for (const slide of ctx.slides()) {
			const timed = desc(slide.doc, NS.p, "transition").filter((t) => t.getAttribute("advTm"));
			const looping = desc(slide.doc, NS.p, "cTn").filter((c) => c.getAttribute("repeatCount") === "indefinite" || c.getAttribute("repeatDur") === "indefinite");
			if (!timed.length && !looping.length) continue;
			const seconds = timed[0] ? Number(timed[0].getAttribute("advTm")) / 1e3 : 0;
			const parts = [timed.length ? `advances after ${seconds} seconds` : "", looping.length ? `${plural(looping.length, "animation")} repeat without end` : ""].filter(Boolean);
			if (ctx.report("timing", slide.number, {
				count: timed.length + looping.length,
				severity: "fail",
				detail: `Slide ${parts.join(" and ")}.`
			})) {
				for (const t of timed) {
					t.removeAttribute("advTm");
					if (t.getAttribute("advClick") === "0") t.removeAttribute("advClick");
				}
				for (const c of looping) {
					c.removeAttribute("repeatCount");
					c.removeAttribute("repeatDur");
				}
				ctx.pkg.touch(slide.path);
			}
		}
		const props = ctx.pkg.xml("ppt/presProps.xml");
		const show = props ? desc(props, NS.p, "showPr")[0] : void 0;
		if (show && (show.getAttribute("loop") === "1" || show.getAttribute("loop") === "true")) {
			if (ctx.report("timing", 0, {
				count: 1,
				severity: "fail",
				detail: "The slide show is set to loop until someone presses Esc."
			})) {
				show.removeAttribute("loop");
				ctx.pkg.touch("ppt/presProps.xml");
			}
		}
	}
	var ANIMATION = [
		"anim",
		"animEffect",
		"animMotion",
		"animRot",
		"animScale",
		"animClr"
	];
	function checkMotion(ctx) {
		for (const slide of ctx.slides()) {
			const root = slide.doc.documentElement;
			const transitions = [...kids(root, NS.p, "transition").filter((t) => kids(t).some((k) => k.localName !== "extLst" && k.localName !== "sndAc")), ...kids(root, NS.mc, "AlternateContent").filter((alt) => desc(alt, NS.p, "transition").length > 0)];
			const timing = kid(root, NS.p, "timing");
			const animations = timing ? ANIMATION.reduce((n, name) => n + desc(timing, NS.p, name).length, 0) : 0;
			if (!transitions.length && !animations) continue;
			const playsMedia = !!timing && [
				"video",
				"audio",
				"cmd"
			].some((name) => desc(timing, NS.p, name).length > 0);
			const keepAnimations = animations > 0 && playsMedia;
			const detail = `Has ${[transitions.length ? "a slide transition" : "", animations ? plural(animations, "animation effect") : ""].filter(Boolean).join(" and ")}.` + (keepAnimations ? " The animations also play a video or sound on this slide, so they are not removed automatically; remove them in PowerPoint (Animations > None) and check that the media still plays." : "");
			if (ctx.report("reduce-motion", slide.number, {
				count: transitions.length + animations,
				severity: "suggestion",
				canFix: transitions.length > 0 || animations > 0 && !keepAnimations,
				changes: transitions.length + (keepAnimations ? 0 : animations),
				detail
			})) {
				for (const t of transitions) remove(t);
				if (animations && timing && !keepAnimations) remove(timing);
				ctx.pkg.touch(slide.path);
			}
		}
	}
	function isWhite(fill) {
		return fill.kind === "solid" && fill.rgb.every((c) => c >= 252);
	}
	/**
	* The background colour in the settings, or null when the deck keeps its
	* own backgrounds (the default) or the Background colour change is off.
	*/
	function chosenBackground(ctx) {
		const choice = ctx.settings.backgroundColour;
		if (!choice || choice === "default" || !ctx.enabled("background-colour")) return null;
		const entry = BACKGROUND_COLOURS[choice];
		return entry ? hexToRgb(entry.hex) : null;
	}
	/**
	* Artwork may have an opaque matte. Its slide keeps the original backdrop,
	* including for logos inherited from a layout or master, even when siblings share it.
	*/
	var holdsPicture = (slide) => [
		slide.doc,
		slide.layout,
		slide.master
	].some((doc) => doc && desc(doc, NS.a, "blip").length);
	/** True when there are words to read on the slide itself: not only a footer or slide number, or a title added above the slide for screen readers. */
	var hasTextToRead = (slide) => textBodies(slide.doc).some(({ body, shape }) => {
		if (shape.role === "footer" || !kids(body, NS.a, "p").some((p) => paragraphText(p).trim())) return false;
		const box = drawnBox(shape, slide);
		return !box || box.y + box.cy > 0;
	});
	/** Groups slides by where their background is defined, so each part is changed once. */
	function backgroundSources(ctx, keepsItsOwn = holdsPicture) {
		const groups = /* @__PURE__ */ new Map();
		for (const slide of ctx.slides()) {
			if (keepsItsOwn(slide)) continue;
			const { fill, source } = slideBackground(slide);
			const partPath = source === "slide" ? slide.path : source === "layout" ? slide.layoutPath : slide.masterPath ?? slide.path;
			const key = partPath;
			const group = groups.get(key) ?? {
				path: partPath,
				slides: [],
				fill,
				source
			};
			group.slides.push(slide);
			groups.set(key, group);
		}
		return [...groups.values()];
	}
	function slideNumbers(slides) {
		const n = slides.map((s) => s.number);
		return n.length === 1 ? `slide ${n[0]}` : `${n.length} slides`;
	}
	function checkPlainBackgrounds(ctx) {
		for (const group of backgroundSources(ctx)) {
			if (group.fill.kind !== "complex" || group.fill.type === "unresolved") continue;
			const kind = group.fill.type === "blipFill" ? "a picture" : group.fill.type === "pattFill" ? "a pattern" : "a gradient";
			const slideId = group.source === "slide" ? group.slides[0].number : 0;
			ctx.markBackground("plain-backgrounds", slideId, group.slides);
			if (ctx.report("plain-backgrounds", slideId, {
				count: group.slides.length,
				severity: "suggestion",
				detail: `Text sits on ${kind} on ${slideNumbers(group.slides)}.`
			})) for (const slide of group.slides) {
				const old = path(slide.doc.documentElement, NS.p, "cSld", "bg")?.cloneNode(true);
				const harderToRead = watchContrast(ctx, slide);
				setBackground(slide.doc, chosenBackground(ctx) ?? (ctx.enabled("soft-background") ? SOFT_BACKGROUND : [
					255,
					255,
					255
				]));
				if (!ctx.enabled("text-contrast") && harderToRead()) {
					const cSld = kid(slide.doc.documentElement, NS.p, "cSld");
					remove(kid(cSld, NS.p, "bg"));
					if (old) cSld.insertBefore(old, cSld.firstChild);
					const item = ctx.items.find((i) => i.id === `plain-backgrounds:${slideId}`);
					item.detail += ` Slide ${slide.number} keeps its background, because its text would be hard to read on a plain one and text contrast is not checked.`;
					if (!--item.changed) ctx.flag(item);
					continue;
				}
				ctx.pkg.touch(slide.path);
			}
		}
	}
	function checkSoftBackground(ctx) {
		if (chosenBackground(ctx)) return;
		for (const group of backgroundSources(ctx, (slide) => holdsPicture(slide) && !hasTextToRead(slide))) {
			if (!isWhite(group.fill)) continue;
			const slideId = group.source === "slide" ? group.slides[0].number : 0;
			ctx.markBackground("soft-background", slideId, group.slides);
			if (ctx.report("soft-background", slideId, {
				count: group.slides.length,
				severity: "suggestion",
				detail: `Pure white background on ${slideNumbers(group.slides)}.`
			})) for (const slide of group.slides) {
				setBackground(slide.doc, SOFT_BACKGROUND);
				ctx.pkg.touch(slide.path);
			}
		}
	}
	function titleShape(slide) {
		return shapes(slide.doc, { intoGroups: false }).find((s) => s.role === "title");
	}
	/** True for a slide that carries on from the one before, made by an earlier run. */
	function isContinued(slide) {
		const title = titleShape(slide);
		return !!title && desc(title.el, NS.a, "r").some(isContinuedLabel);
	}
	function suggestTitle(ctx, slide) {
		for (const shape of shapes(slide.doc)) {
			if (shape.role !== "body" && shape.role !== "subtitle") continue;
			const body = kid(shape.el, NS.p, "txBody");
			if (!body) continue;
			for (const p of kids(body, NS.a, "p")) {
				if (runs(p).some((r) => ctx.hiddenText.has(r))) continue;
				const text = paragraphText(p).replace(/^\s*[•◦▪‣●■–\-*]\s+/u, "").trim();
				if (!text || LEFTOVER_TEXT.test(text)) continue;
				const link = text.match(/^(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)(?:[/?#]\S*)?$/i);
				if (link) return `Link to ${link[1]}`;
				const words = text.split(/\s+/);
				const short = words.slice(0, 8).join(" ").replace(/[.,;:!?]+$/, "");
				return words.length > 8 ? `${short}…` : short;
			}
		}
		return `Slide ${slide.number}`;
	}
	var normalise = (s) => s.toLowerCase().replace(/\s+/g, " ").trim();
	/** The language used most on a slide, else in the deck, else the deck's default, else ''. Used for text the engine writes from the slide's own words (titles) and for reading direction. */
	function mainLanguage(ctx, slide, rest = () => deckLanguage(ctx)) {
		return commonestLanguage([slide]) || rest();
	}
	function deckLanguage(ctx) {
		const defaults = ctx.presentation ? path(ctx.presentation.documentElement, NS.p, "defaultTextStyle") : null;
		return commonestLanguage(ctx.pkg.slides) || (defaults ? desc(defaults, NS.a, "defRPr").map((d) => d.getAttribute("lang")).find(Boolean) ?? "" : "");
	}
	function commonestLanguage(slides) {
		const counts = /* @__PURE__ */ new Map();
		for (const slide of slides.filter((s) => !isAddedSlide(s))) for (const shape of shapes(slide.doc, { intoGroups: true })) {
			if (isAddedSlideNumber(shape.name)) continue;
			for (const rPr of desc(shape.el, NS.a, "rPr")) {
				const lang = rPr.getAttribute("lang");
				if (lang && !isContinuedLabel(rPr.parentNode)) counts.set(lang, (counts.get(lang) ?? 0) + 1);
			}
		}
		return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
	}
	/** Prompts and filler that templates leave behind. */
	var LEFTOVER_TITLE = /^(click|tap) to (add|edit) (the )?(title|text|master title style)$|^(your )?title (goes )?here$|^lorem ipsum\b/i;
	/** The same in the rest of a slide: a whole paragraph that is a prompt, or the start of the usual Latin filler. */
	var LEFTOVER_TEXT = /^(double[- ])?(click|tap)( here| icon)? to (add|edit|insert|enter)( (a|an|the|your|master))?( (text|subtitle|content|notes|picture|image|caption|text styles))?[.…]*$|^((add|insert|type|enter|put) )?(your |some )?(sub)?(text|title|content) (goes )?here[.…]*$|^slide bullet text$|^lorem ipsum\b|\bdolor sit amet\b/i;
	function checkLeftoverText(ctx) {
		for (const slide of ctx.slides()) {
			if (isAddedSlide(slide)) continue;
			const found = textBodies(slide.doc).filter(({ shape }) => shape.role !== "title").flatMap(({ body }) => kids(body, NS.a, "p").map((p) => ({
				p,
				text: paragraphText(p).trim()
			}))).filter(({ text }) => LEFTOVER_TEXT.test(text));
			if (!found.length) continue;
			const examples = [...new Set(found.map(({ text }) => text))].slice(0, 3).map((t) => `“${t.length > 40 ? `${t.slice(0, 40).trimEnd()}…` : t}”`).join(", ");
			ctx.mark(`leftover-text:${slide.number}`, slide, found.map(({ p }) => p));
			ctx.report("leftover-text", slide.number, {
				count: found.length,
				severity: "suggestion",
				canFix: false,
				detail: `${plural(found.length, "paragraph")} that ${found.length === 1 ? "looks" : "look"} left over from a template: ${examples}. Replace or delete ${found.length === 1 ? "it" : "them"} in PowerPoint, unless ${found.length === 1 ? "it is" : "they are"} there on purpose.`
			});
		}
	}
	/** Slide numbers in words, with runs joined: "2 to 5, 9". */
	var numberRanges = (numbers) => numbers.filter((n, i) => numbers[i - 1] !== n - 1).map((from) => {
		let to = from;
		while (numbers.includes(to + 1)) to++;
		return to > from ? `${from} to ${to}` : `${from}`;
	}).join(", ");
	/** Good practice, not a WCAG criterion. One entry for the whole deck, because many decks have no notes at all. */
	function checkSpeakerNotes(ctx) {
		const missing = [];
		const first = ctx.pkg.slides.find((s) => !isAddedSlide(s));
		for (const slide of ctx.slides()) {
			if (isAddedSlide(slide) || slide === first || slide.layout?.documentElement?.getAttribute("type") === "title") continue;
			if (titleShape(slide)?.placeholder?.type === "ctrTitle" || isContinued(slide)) continue;
			if (!readNotes(ctx.pkg, slide).own) missing.push(slide.number);
		}
		if (!missing.length) return;
		ctx.report("speaker-notes", 0, {
			count: missing.length,
			severity: "suggestion",
			canFix: false,
			detail: `${plural(missing.length, "slide")} with no speaker notes. In the original: ${missing.length === 1 ? "slide" : "slides"} ${numberRanges(missing)}. If you share the presentation, notes give the words you say to people who missed them or could not hear or follow them. This is good practice, not a WCAG requirement.`
		});
	}
	function checkTitles(ctx) {
		const seen = /* @__PURE__ */ new Map();
		const taken = new Set(ctx.pkg.slides.map((s) => titleShape(s)).filter((t) => !!t).map((t) => normalise(shapeText(t.el).replace(/\n/g, " "))).filter(Boolean));
		for (const slide of ctx.slides()) {
			const shape = titleShape(slide);
			if (shape && equations(shape.el).length) continue;
			const current = shape ? shapeText(shape.el).replace(/\n/g, " ").trim() : "";
			const decision = ctx.options.titles?.[String(slide.number)];
			let problem = null;
			let suggestion = "";
			if (current && LEFTOVER_TITLE.test(current)) {
				problem = `The title is still the template’s “${current}”.`;
				suggestion = suggestTitle(ctx, slide);
			} else if (!current) {
				problem = shape ? "The title placeholder is empty." : "This slide has no title.";
				suggestion = suggestTitle(ctx, slide);
			} else {
				const key = normalise(current);
				const times = (seen.get(key) ?? 0) + 1;
				seen.set(key, times);
				if (times > 1) {
					problem = `The title “${current}” is used on more than one slide.`;
					suggestion = `${current} (${times})`;
				}
			}
			if (!problem) continue;
			let text = decision?.text?.trim() || suggestion;
			if (!decision?.reviewed) text = uniqueTitle(text, seen, taken);
			else seen.set(normalise(text), (seen.get(normalise(text)) ?? 0) + 1);
			const commentOnly = !!ctx.options.suggestAsComments && !decision?.reviewed;
			if (shape) ctx.mark(`slide-titles:${slide.number}`, slide, [shape.el]);
			const fix = ctx.report("slide-titles", slide.number, {
				count: 1,
				severity: "fail",
				detail: `${problem} Suggested title: “${text}”.`,
				suggestion: text,
				reviewed: decision?.reviewed ?? false,
				...commentOnly ? { canFix: false } : {}
			});
			if (commentOnly && ctx.mode === "apply" && ctx.enabled("slide-titles") && !ctx.options.excluded?.includes(`slide-titles:${slide.number}`)) {
				addSlideComment(ctx.pkg, slide, `${problem} Suggested title, not yet checked: “${text}”. If it fits, add it as the slide’s title. Screen readers use slide titles to move between slides.`, ctx.options.commentDate ?? "2026-01-01T00:00:00.000");
				ctx.pkg.touch(slide.path);
			}
			if (!fix) continue;
			if (shape) {
				const body = kid(shape.el, NS.p, "txBody");
				if (body) setBodyText(body, text, mainLanguage(ctx, slide));
			} else insertHiddenTitle(ctx, slide, text);
			ctx.pkg.touch(slide.path);
		}
	}
	/**
	* The title, or "Title (2)", "Title (3)" and so on if a slide before this one
	* already uses it (or another slide's current title). Records the result.
	*/
	function uniqueTitle(text, seen, taken) {
		const base = text.replace(/ \(\d+\)$/, "");
		let candidate = text;
		for (let n = 2; seen.has(normalise(candidate)) || taken.has(normalise(candidate)); n++) candidate = `${base} (${n})`;
		seen.set(normalise(candidate), 1);
		return candidate;
	}
	function insertHiddenTitle(ctx, slide, text) {
		const tree = spTree(slide.doc);
		if (!tree) return;
		const id = maxShapeId(slide.doc) + 1;
		const height = 685800;
		const xml = `<p:sp xmlns:p="${NS.p}" xmlns:a="${NS.a}"><p:nvSpPr><p:cNvPr id="${id}" name="Title ${id}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="0" y="-${height * 2}"/><a:ext cx="${ctx.pkg.slideWidth}" cy="${height}"/></a:xfrm></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p/></p:txBody></p:sp>`;
		const fragment = slide.doc.importNode(parseFragment(xml), true);
		const body = kid(fragment, NS.p, "txBody");
		setBodyText(body, text, mainLanguage(ctx, slide));
		const bodyPr = kid(body, NS.a, "bodyPr");
		bodyPr.setAttribute("anchor", "b");
		bodyPr.setAttribute("wrap", "square");
		for (const el of [...desc(body, NS.a, "rPr"), ...desc(body, NS.a, "endParaRPr")]) el.setAttribute("sz", String(800));
		for (const run of desc(body, NS.a, "r")) if (!kid(run, NS.a, "rPr")) ensureRunProps(run).setAttribute("sz", String(800));
		insertFirstShape(tree, fragment);
	}
	function parseFragment(xml) {
		return parseXml(xml).documentElement;
	}
	function insertFirstShape(tree, shape) {
		const after = kids(tree).filter((k) => k.localName === "nvGrpSpPr" || k.localName === "grpSpPr").pop();
		tree.insertBefore(shape, after ? after.nextSibling : tree.firstChild);
	}
	var RTL_LANGUAGES = /^(ar|he|fa|ur|ps|sd|ug|yi|dv|ckb)(-|$)/i;
	/** True when one box is above the other: they share over a tenth of the narrower one's width. */
	var inOneColumn = (a, b) => Math.min(a.x + a.cx, b.x + b.cx) - Math.max(a.x, b.x) > Math.min(a.cx, b.cx) / 10;
	/**
	* Which of two boxes must be read first. 'either' when one is lower but
	* nearer the start of the line, so columns and rows give different answers.
	*/
	function readFirst(a, b, tolerance, rtl) {
		const lower = a.y - b.y;
		if (inOneColumn(a, b)) return Math.abs(lower) <= tolerance ? null : lower < 0 ? "a" : "b";
		if (rtl ? a.x + a.cx > b.x + b.cx : a.x < b.x) return lower <= tolerance ? "a" : "either";
		return -lower <= tolerance ? "b" : "either";
	}
	/**
	* Full reading order: the title first, then the content from top to bottom
	* and in reading direction across each row, then date, footer and slide
	* number last. The order of shapes in the file is also their stacking order,
	* so two shapes that overlap (or whose position is unknown) always keep their
	* original order: text never ends up hidden behind a shape. That includes the
	* title: it goes first unless that would put it behind a shape it overlaps.
	* Content already in a sensible order, by column or by row, is left alone.
	*/
	function checkReadingOrder(ctx) {
		const rowTolerance = ctx.pkg.slideHeight * .05;
		let deck;
		for (const slide of ctx.slides()) {
			if (ctx.mode === "apply" && ctx.options.readingOrder?.[String(slide.number)]) continue;
			const tree = spTree(slide.doc);
			if (!tree) continue;
			const content = kids(tree).filter((k) => k.nodeType === 1 && ![
				"nvGrpSpPr",
				"grpSpPr",
				"extLst"
			].includes(k.localName ?? ""));
			if (content.length < 2) continue;
			const entries = content.map((el, index) => {
				const info = shapeInfo(el);
				return {
					el,
					index,
					info,
					box: el.localName === "AlternateContent" ? null : drawnBox(info, slide),
					band: info.role === "title" ? 0 : info.role === "footer" ? 2 : 1,
					rank: 0,
					text: desc(el, NS.a, "t").some((t) => t.textContent?.trim())
				};
			});
			const mayOverlap = (a, b) => !a.box || !b.box || overlaps(a.box, b.box);
			const placed = entries.filter((e) => e.band === 1 && e.box).sort((a, b) => a.box.y - b.box.y);
			const rows = [];
			for (const e of placed) {
				const row = rows[rows.length - 1];
				if (row && e.box.y - row[0].box.y <= rowTolerance) row.push(e);
				else rows.push([e]);
			}
			let rank = 0;
			const rtl = placed.some((a, i) => placed.slice(i + 1).some((b) => !inOneColumn(a.box, b.box))) && RTL_LANGUAGES.test(mainLanguage(ctx, slide, () => deck ?? (deck = deckLanguage(ctx))));
			for (const row of rows) {
				row.sort((a, b) => rtl ? b.box.x + b.box.cx - (a.box.x + a.box.cx) : a.box.x - b.box.x);
				for (const e of row) e.rank = ++rank;
			}
			const read = placed.filter((e) => e.text || !["sp", "cxnSp"].includes(e.el.localName)).sort((a, b) => a.index - b.index);
			const first = (a, b) => mayOverlap(a, b) ? null : readFirst(a.box, b.box, rowTolerance, rtl);
			const isWrong = (list) => list.some((a, i) => list.slice(i + 1).some((b) => first(a, b) === "b"));
			const inRows = read.every((e, i) => i === 0 || read[i - 1].rank < e.rank);
			const wrong = !inRows && isWrong(read);
			const keep = !inRows && (!wrong || read.some((a, i) => read.slice(i + 1).some((b) => (a.text || b.text) && first(a, b) === "either")));
			let sorted = read;
			if (keep && wrong) {
				sorted = [];
				for (const e of read) {
					const at = sorted.findIndex((other) => inOneColumn(e.box, other.box) && first(e, other) === "a");
					sorted.splice(at < 0 ? sorted.length : at, 0, e);
				}
			}
			const ask = keep && isWrong(sorted);
			if (keep) {
				for (const e of placed) e.rank = e.index;
				sorted.forEach((e, i) => {
					e.rank = read[i].index;
				});
			}
			for (const e of entries) if (e.band === 0) e.rank = -1e6 + e.index;
			else if (e.band === 2) e.rank = 1e6 + e.index;
			else if (!e.box) e.rank = e.index;
			const waitingFor = entries.map(() => 0);
			const holds = entries.map(() => []);
			for (let i = 0; i < entries.length; i++) for (let j = i + 1; j < entries.length; j++) if (mayOverlap(entries[i], entries[j])) {
				waitingFor[j]++;
				holds[i].push(j);
			}
			const placedYet = entries.map(() => false);
			const order = [];
			while (order.length < entries.length) {
				let next = -1;
				for (let i = 0; i < entries.length; i++) {
					if (placedYet[i] || waitingFor[i] > 0) continue;
					if (next < 0 || entries[i].rank < entries[next].rank) next = i;
				}
				placedYet[next] = true;
				order.push(entries[next]);
				for (const j of holds[next]) waitingFor[j]--;
			}
			const moved = order.some((e, i) => e.index !== i);
			if (!moved && !ask) continue;
			const titleMoved = entries.some((e) => e.band === 0 && order.indexOf(e) < e.index);
			const footerMoved = entries.some((e) => e.band === 2 && order.indexOf(e) !== e.index);
			const parts = [
				titleMoved ? "the title first" : null,
				!keep ? "the content from top to bottom" : sorted.some((e, i) => e !== read[i]) ? "each column from top to bottom" : null,
				footerMoved ? "the date, footer and slide number last" : null
			].filter(Boolean);
			const detail = [moved && `Screen readers will read ${parts.join(", then ")}.`, ask && "The order of the side-by-side content looks wrong, but it could be read down each column or across each row, so the columns have not been moved. Check it under Reading order in Preview, or in PowerPoint’s Reading Order pane."].filter(Boolean).join(" ");
			if (ctx.report("reading-order", slide.number, {
				count: 1,
				severity: moved ? "fail" : "review",
				canFix: moved,
				detail,
				...ask ? { reviewed: !!ctx.options.reviewed?.includes(`reading-order:${slide.number}`) } : {}
			})) {
				const anchor = kids(tree).find((k) => k.localName === "extLst") ?? null;
				for (const e of order) tree.insertBefore(e.el, anchor);
				ctx.pkg.touch(slide.path);
			}
		}
	}
	var POOR_ALT = [
		/description automatically generated/i,
		/AI[- ]generated content may be incorrect/i,
		/^(picture|image|graphic|photo|chart|diagram)\s*\d*$/i,
		/\.(png|jpe?g|gif|bmp|tiff?|svg|emf|wmf)$/i
	];
	/** True for alt text that an app made up or that only names the file. */
	var isPoorAlt = (altText) => POOR_ALT.some((re) => re.test(altText));
	function graphicKind(el) {
		if (el.localName === "pic") return desc(el, NS.a, "videoFile").length > 0 ? "video" : "picture";
		if (el.localName === "graphicFrame") {
			const uri = desc(el, NS.a, "graphicData")[0]?.getAttribute("uri") ?? "";
			if (uri.endsWith("/chart") || uri.includes("chartex")) return "chart";
			if (uri.endsWith("/diagram")) return "diagram";
			if (isOldEquation(el)) return "equation";
		}
		if (el.localName === "sp" && equations(el).length) return "equation";
		return null;
	}
	function chartPart(slide, el) {
		const rid = (desc(el, NS.c, "chart")[0] ?? desc(el, NS.cx, "chart")[0])?.getAttributeNS(NS.r, "id");
		return slide.rels.find((r) => r.id === rid)?.target ?? null;
	}
	function listImages(ctx, slide) {
		return slideImages(ctx, slide).map(({ info, shape }) => {
			if (!info.needsAltText) return info;
			const part = info.kind === "chart" ? chartPart(slide, shape.el) : null;
			const doc = part ? ctx.pkg.xml(part) : null;
			const suggestion = doc ? describeChart(doc) : info.kind === "equation" ? describeEquations(shape.el) : null;
			return suggestion ? {
				...info,
				suggestion
			} : info;
		});
	}
	/**
	* Images with the shape each belongs to. The key is s{slide}:{shape id}.
	* Copied slides and some apps repeat shape ids, so a repeated id gets a
	* suffix (s2:5.2 for the second shape 5) and every image keeps its own key.
	*/
	function slideImages(ctx, slide) {
		const out = [];
		const seen = /* @__PURE__ */ new Map();
		for (const shape of shapes(slide.doc)) {
			const kind = graphicKind(shape.el);
			if (!kind || !shape.cNvPr) continue;
			const times = (seen.get(shape.id) ?? 0) + 1;
			seen.set(shape.id, times);
			const rid = desc(shape.el, NS.a, "blip")[0]?.getAttributeNS(NS.r, "embed");
			const mediaPath = slide.rels.find((r) => r.id === rid)?.target ?? null;
			const altText = (shape.cNvPr.getAttribute("descr") ?? "").trim();
			const decorative = isDecorative(shape.cNvPr);
			const info = {
				key: ctx.imageKeys.get(shape.cNvPr) ?? (times === 1 ? `s${slide.number}:${shape.id}` : `s${slide.number}:${shape.id}.${times}`),
				slide: slide.number,
				shapeId: shape.id,
				name: shape.name,
				kind,
				mediaPath,
				altText,
				decorative,
				needsAltText: !decorative && (!altText || isPoorAlt(altText))
			};
			if (kind === "chart") {
				const part = chartPart(slide, shape.el);
				const doc = part ? ctx.pkg.xml(part) : null;
				const title = doc ? chartTitle(doc) : "";
				if (title) info.chartTitle = title;
			}
			if (kind === "video" && !hasCaptions(shape.el)) {
				const path = videoPath(slide, shape.el);
				if (path) info.videoPath = path;
			}
			out.push({
				info,
				shape
			});
		}
		return out;
	}
	/**
	* Fixes every image's key before any check changes the slides, so that the
	* keys apply() uses are the ones analyse() gave out.
	*/
	function rememberImageKeys(ctx) {
		for (const slide of ctx.pkg.slides) for (const { info, shape } of slideImages(ctx, slide)) if (shape.cNvPr) ctx.imageKeys.set(shape.cNvPr, info.key);
	}
	var squash = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
	/**
	* Notes on alt text that is already there but may not help: too long, or a
	* copy of words already on the slide (so a screen reader reads them twice).
	* Never changed automatically; listed for the person to check. The shapes
	* they are about are added to `listed`.
	*/
	function altTextNotes(slide, images, listed = []) {
		const slideText = squash(textBodies(slide.doc).flatMap(({ body }) => kids(body, NS.a, "p").map(paragraphText)).join(" "));
		const notes = [];
		const long = images.filter(({ info: i }) => !i.needsAltText && !i.decorative && i.altText.length > 250);
		if (long.length) notes.push(`${plural(long.length, "image")} with alt text over 250 characters. Keep alt text short and put detail on the slide or in the notes.`);
		const repeats = images.filter(({ info: i }) => {
			if (i.needsAltText || i.decorative) return false;
			const alt = squash(i.altText);
			return alt.split(" ").length >= 3 && slideText.includes(alt);
		});
		if (repeats.length) notes.push(`${plural(repeats.length, "image")} with alt text that repeats words already on the slide, so a screen reader reads them twice. Describe what the image adds instead, or mark it as decorative.`);
		const diagrams = undescribedDiagrams(slide);
		if (diagrams.size) notes.push(`${plural(diagrams.size, "group")} of shapes with no alt text, which may be a diagram. Screen readers do not say how the shapes relate. Give ${diagrams.size === 1 ? "the group" : "each group"} alt text that says what it shows, or mark it as decorative if it has no words and adds nothing.`);
		const unspoken = shapes(slide.doc).filter((s) => mayCarryMeaning(s, diagrams));
		const undescribed = unspoken.length;
		listed.push(...[...long, ...repeats].map((i) => i.shape.el), ...diagrams, ...unspoken.map((s) => s.el));
		if (undescribed) notes.push(`${plural(undescribed, "shape")} with no words or alt text, such as an arrow or drawing, which screen readers skip. Describe ${undescribed === 1 ? "it if it means" : "any that mean"} something, or mark ${undescribed === 1 ? "it" : "the rest"} as decorative.`);
		return notes;
	}
	/** Shapes used as panels, lines and frames, which seldom mean anything themselves. */
	var PLAIN_SHAPE = /^(rect|line|ellipse|round\w*Rect|snip\w*Rect|\w*Connector\d*|\w*(Bracket|Brace)|frame|actionButton\w*)$/;
	/** True when the shape, or a group it is in, is described, marked as decorative or already listed as a diagram. */
	function spokenFor(shape, diagrams) {
		for (let el = shape.el; el && (el === shape.el || el.localName === "grpSp"); el = el.parentNode) {
			const { cNvPr } = shapeInfo(el);
			if (diagrams.has(el) || cNvPr && (cNvPr.getAttribute("descr")?.trim() || isDecorative(cNvPr))) return true;
		}
		return false;
	}
	/** True when a shape has a fill or an outline of its own, unlike a plain text box. */
	function isDrawn({ el }) {
		const styled = !!kid(el, NS.p, "style");
		const painted = (props) => {
			const fill = props && kids(props, NS.a).find((k) => k.localName.endsWith("Fill"));
			return fill ? fill.localName !== "noFill" : styled;
		};
		const spPr = kid(el, NS.p, "spPr");
		return painted(spPr) || painted(kid(spPr, NS.a, "ln"));
	}
	/**
	* Groups that look like a diagram and that nobody has described: three or more
	* drawn shapes, or two circles (a Venn diagram). Fewer is usually a panel
	* behind text. The numbers are this tool's choice. A group inside a listed one
	* is not listed again. Groups with a picture, chart or table are left out:
	* most are a picture with marks on it, and the picture needs its own alt text.
	*/
	function undescribedDiagrams(slide) {
		const found = /* @__PURE__ */ new Set();
		for (const group of shapes(slide.doc)) {
			if (group.kind !== "grpSp" || spokenFor(group, found)) continue;
			if (desc(group.el, NS.p, "pic").length || desc(group.el, NS.p, "graphicFrame").length) continue;
			const drawn = [...desc(group.el, NS.p, "sp"), ...desc(group.el, NS.p, "cxnSp")].map(shapeInfo).filter((s) => isDrawn(s) && !spokenFor(s, found));
			const circles = drawn.filter((s) => desc(s.el, NS.a, "prstGeom")[0]?.getAttribute("prst") === "ellipse");
			if (drawn.length > 2 || circles.length > 1) found.add(group.el);
		}
		return found;
	}
	/** An arrow, symbol or drawing with no words that nobody has described or marked as decorative. */
	function mayCarryMeaning(shape, diagrams) {
		if (shape.kind !== "sp" || shape.placeholder || !shape.cNvPr) return false;
		if (shapeText(shape.el).trim() || equations(shape.el).length) return false;
		const spPr = kid(shape.el, NS.p, "spPr");
		const preset = spPr ? kid(spPr, NS.a, "prstGeom") : null;
		if (!spPr || (preset ? PLAIN_SHAPE.test(preset.getAttribute("prst") ?? "") : !kid(spPr, NS.a, "custGeom"))) return false;
		return !spokenFor(shape, diagrams);
	}
	function checkAltText(ctx) {
		for (const slide of ctx.slides()) {
			const found = slideImages(ctx, slide).filter((i) => i.info.needsAltText);
			const missing = found.map((i) => i.info);
			const listed = [];
			const notes = altTextNotes(slide, slideImages(ctx, slide), listed);
			if (missing.length || notes.length) ctx.mark(`alt-text:${slide.number}`, slide, [...found.map((i) => i.shape.el), ...listed]);
			for (const { info, shape } of found) ctx.mark(info.key, slide, [shape.el]);
			if (!missing.length) {
				if (notes.length) ctx.report("alt-text", slide.number, {
					count: notes.length,
					severity: "review",
					canFix: false,
					detail: notes.join(" ")
				});
				continue;
			}
			const commentOnly = !!ctx.options.suggestAsComments;
			const usable = (d) => !!d && (!commentOnly || d.reviewed);
			const decisions = missing.map((i) => {
				const d = ctx.options.altText?.[i.key];
				return usable(d) ? d : void 0;
			});
			const answered = decisions.filter((d) => d && (d.decorative || d.text.trim()));
			const allReviewed = decisions.every((d) => d?.reviewed);
			const left = decisions.filter((d) => !d?.reviewed || !(d.decorative || d.text.trim())).length;
			const sums = missing.filter((i) => i.kind === "equation").length;
			const images = missing.length - sums;
			const fix = ctx.report("alt-text", slide.number, {
				count: missing.length,
				severity: images ? "fail" : "review",
				detail: [images && `${plural(images, "image")} without useful alt text.`, sums && `${plural(sums, "equation")} with no description in words, which not every screen reader can read.`].filter(Boolean).join(" ") + (ctx.mode === "apply" ? ` ${answered.length} ${answered.length === 1 ? "has" : "have"} alt text now${allReviewed ? "" : "; automatic suggestions still need checking"}.` : "") + (notes.length ? ` ${notes.join(" ")}` : ""),
				canFix: answered.length > 0,
				changes: answered.length,
				reviewed: !left,
				left
			});
			if (commentOnly && ctx.mode === "apply" && ctx.enabled("alt-text") && !ctx.options.excluded?.includes(`alt-text:${slide.number}`)) {
				const unchecked = missing.filter((i) => {
					const d = ctx.options.altText?.[i.key];
					return d && !d.reviewed && !d.decorative && d.text.trim();
				});
				for (const image of unchecked) {
					const text = ctx.options.altText[image.key].text.trim();
					addSlideComment(ctx.pkg, slide, `Suggested alt text for the ${image.kind === "equation" ? "equation" : "image"} “${image.name}”, not yet checked: “${text}”. Compare it with the slide, correct it, then add it as its Alt Text in PowerPoint.`, ctx.options.commentDate ?? "2026-01-01T00:00:00.000");
				}
				if (unchecked.length) ctx.pkg.touch(slide.path);
			}
			if (!fix) continue;
			for (const { info: image, shape } of found) {
				const decision = decisions[missing.indexOf(image)];
				if (!decision || !shape.cNvPr) continue;
				if (decision.decorative) {
					shape.cNvPr.setAttribute("descr", "");
					setDecorative(shape.cNvPr, true);
				} else if (decision.text.trim()) {
					shape.cNvPr.setAttribute("descr", decision.text.trim());
					setDecorative(shape.cNvPr, false);
				}
			}
			ctx.pkg.touch(slide.path);
		}
	}
	var VAGUE_LINK = /^(click here|here|click|link|this link|more|read more|learn more|this|go|website|web site)$/i;
	function checkLinkText(ctx) {
		const destinations = /* @__PURE__ */ new Map();
		for (const slide of ctx.slides()) {
			const found = [];
			const vague = [];
			const shared = [];
			for (const link of desc(slide.doc, NS.a, "hlinkClick")) {
				const rPr = link.parentNode;
				if (rPr.localName !== "rPr") continue;
				const text = (kid(rPr.parentNode, NS.a, "t")?.textContent ?? "").trim();
				if (VAGUE_LINK.test(text) || /^(https?:\/\/|www\.)/i.test(text)) {
					vague.push(text);
					found.push(link);
				} else if (ctx.settings.wcagLevel === "AAA" && text) {
					const rid = link.getAttributeNS(NS.r, "id");
					const target = slide.rels.find((r) => r.id === rid)?.target ?? link.getAttribute("action") ?? "";
					const places = destinations.get(normalise(text)) ?? /* @__PURE__ */ new Set();
					destinations.set(normalise(text), places.add(target));
					if (places.size > 1 && [...places][0] !== target) {
						shared.push(text);
						found.push(link);
					}
				}
			}
			if (found.length) ctx.mark(`link-text:${slide.number}`, slide, found);
			if (shared.length) ctx.report("link-text", slide.number, {
				count: shared.length,
				severity: "fail",
				canFix: false,
				detail: `Links with the same words as an earlier link that goes somewhere else: ${[...new Set(shared)].slice(0, 3).map((t) => `“${t.slice(0, 40)}”`).join(", ")}.`
			});
			if (!vague.length) continue;
			ctx.report("link-text", slide.number, {
				count: vague.length,
				severity: "fail",
				canFix: false,
				detail: `Links that do not say where they go: ${vague.slice(0, 3).map((t) => `“${t.length > 40 ? `${t.slice(0, 40)}…` : t}”`).join(", ")}.`
			});
		}
	}
	function checkCharts(ctx) {
		for (const slide of ctx.slides()) {
			const unlabelled = [];
			for (const shape of shapes(slide.doc)) {
				if (graphicKind(shape.el) !== "chart") continue;
				const part = chartPart(slide, shape.el);
				const doc = part ? ctx.pkg.xml(part) : null;
				if (!doc) continue;
				if (!([
					"showVal",
					"showCatName",
					"showPercent",
					"showSerName"
				].some((name) => desc(doc, NS.c, name).some((el) => el.getAttribute("val") === "1" || el.getAttribute("val") === "true")) || desc(doc, NS.cx, "dataLabels").length > 0)) unlabelled.push(shape.el);
			}
			if (!unlabelled.length) continue;
			ctx.mark(`colour-only:${slide.number}`, slide, unlabelled);
			ctx.report("colour-only", slide.number, {
				count: unlabelled.length,
				severity: "review",
				canFix: false,
				detail: `${plural(unlabelled.length, "chart")} with no data labels. Check that the chart makes sense without colour, and add labels or patterns if not.`
			});
		}
	}
	function checkMedia(ctx) {
		for (const slide of ctx.slides()) {
			const images = slideImages(ctx, slide);
			const videos = images.filter((i) => i.info.kind === "video");
			const bare = videos.filter((i) => !hasCaptions(i.shape.el));
			if (bare.length) {
				const written = bare.map(({ info, shape }) => {
					const decision = info.videoPath ? ctx.options.captions?.[info.key] : void 0;
					const cues = decision && (decision.reviewed || !ctx.options.suggestAsComments) ? readCaptions(decision.text).cues : [];
					return {
						shape,
						cues,
						lang: decision?.lang ?? "",
						reviewed: !!decision?.reviewed && cues.length > 0
					};
				});
				const added = written.filter((w) => w.cues.length);
				const left = ctx.options.reviewed?.includes(`captions:${slide.number}`) ? 0 : written.filter((w) => !w.reviewed).length;
				ctx.mark(`captions:${slide.number}`, slide, bare.map((i) => i.shape.el));
				for (const { info, shape } of bare) ctx.mark(info.key, slide, [shape.el]);
				if (ctx.report("captions", slide.number, {
					count: bare.length,
					severity: "review",
					canFix: added.length > 0,
					changes: added.length,
					reviewed: !left,
					left,
					detail: `${plural(bare.length, "video")} with no caption track.` + (added.length ? ` Captions added to ${added.length}${added.some((w) => !w.reviewed) ? "; automatic captions still need checking against the video" : ""}.` : "") + (added.length < bare.length ? " Add captions, or check that they are part of the picture." : "")
				})) {
					for (const { shape, cues, lang } of added) addCaptions(ctx.pkg, slide, shape.el, cues, /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(lang) ? lang : mainLanguage(ctx, slide) || "en-GB");
					ctx.pkg.touch(slide.path);
				}
			}
			const gifs = images.filter(({ info: i }) => i.mediaPath?.toLowerCase().endsWith(".gif") && isAnimatedGif(ctx.pkg.bytes(i.mediaPath)));
			if (gifs.length || videos.length) {
				const parts = [gifs.length ? plural(gifs.length, "animated GIF") : "", videos.length ? plural(videos.length, "video") : ""].filter(Boolean);
				ctx.mark(`flashing:${slide.number}`, slide, [...gifs, ...videos].map((i) => i.shape.el));
				ctx.report("flashing", slide.number, {
					count: gifs.length + videos.length,
					severity: "review",
					canFix: false,
					detail: `${parts.join(" and ")}. Check that nothing flashes more than three times a second${ctx.settings.wcagLevel === "AAA" ? ", however small or faint the flash" : ""}.`
				});
			}
		}
	}
	function isAnimatedGif(bytes) {
		if (!bytes) return false;
		let frames = 0;
		for (let i = bytes.indexOf(33); i >= 0 && i < bytes.length - 3; i = bytes.indexOf(33, i + 1)) if (bytes[i + 1] === 249 && bytes[i + 2] === 4) {
			frames++;
			if (frames > 1) return true;
		}
		return false;
	}
	/**
	* Objects a reader has to take in: text boxes with text, filled shapes,
	* pictures, charts, tables and groups (a group counts once). Titles, footers,
	* slide numbers, lines and hidden shapes are not counted.
	*/
	function objectCount(slide) {
		let count = 0;
		for (const shape of shapes(slide.doc, { intoGroups: false })) {
			if (shape.role === "title" || shape.role === "footer" || shape.kind === "cxnSp") continue;
			if (shape.cNvPr?.getAttribute("hidden") === "1") continue;
			if (shape.kind === "sp") {
				const hasText = !!shapeText(shape.el).trim();
				const fill = kid(kid(shape.el, NS.p, "spPr"), NS.a, "noFill") ? null : fillOf(kid(shape.el, NS.p, "spPr"), slide) ?? (path(shape.el, NS.p, "style", "fillRef") ? "themed" : null);
				if (!hasText && (!fill || typeof fill === "object" && fill.kind === "none")) continue;
			}
			count++;
		}
		return count;
	}
	function checkBusySlides(ctx) {
		const limit = ctx.settings.busySlideWords;
		const objectLimit = ctx.settings.busySlideObjects;
		for (const slide of ctx.slides()) {
			if (isAddedSlide(slide)) continue;
			let words = 0;
			for (const shape of shapes(slide.doc)) {
				if (shape.role === "title" || shape.role === "footer") continue;
				if (shape.kind === "sp") words += wordCount(shapeText(shape.el));
				if (shape.kind === "graphicFrame") words += wordCount(desc(shape.el, NS.a, "t").map((t) => t.textContent ?? "").join(" "));
			}
			const objects = objectCount(slide);
			if (words <= limit && objects <= objectLimit) continue;
			const parts = [words > limit ? `${words} words, more than ${limit}` : "", objects > objectLimit ? `${objects} objects, more than ${objectLimit}` : ""].filter(Boolean);
			ctx.mark(`busy-slides:${slide.number}`, slide, "slide");
			ctx.report("busy-slides", slide.number, {
				count: 1,
				severity: "suggestion",
				canFix: false,
				detail: `${parts.join("; ")}. Consider splitting this slide.`
			});
		}
	}
	var NUMBER_SHAPE_NAME = ADDED_SLIDE_NUMBER;
	/**
	* True when the slide already shows a slide number: a slide-number
	* placeholder, or a slide-number field typed into any text. (A number on the
	* layout or master only shows when the slide has its own placeholder.)
	*/
	function showsSlideNumber(slide) {
		if (shapes(slide.doc).some((s) => isAddedSlideNumber(s.name) || s.placeholder?.type === "sldNum")) return true;
		return desc(slide.doc, NS.a, "fld").some((f) => f.getAttribute("type") === "slidenum");
	}
	function checkSlideNumbers(ctx) {
		const reviewSlides = ctx.pkg.slides.filter(isReviewSlide).length;
		const shift = ctx.overview ? 1 : 0;
		const total = ctx.pkg.slides.length - reviewSlides + shift;
		for (const slide of ctx.slides()) {
			if (isReviewSlide(slide) || showsSlideNumber(slide)) continue;
			const shown = slide.number - reviewSlides + shift;
			if (!ctx.report("slide-numbers", slide.number, {
				count: 1,
				severity: "suggestion",
				detail: `Adds “Slide ${shown} of ${total}”.`
			})) continue;
			const tree = spTree(slide.doc);
			if (!tree) continue;
			const bg = slideBackground(slide).fill;
			const colour = bg.kind === "solid" ? bestTextColour(bg.rgb, ctx.contrastNeeded(true)) : DARK_TEXT;
			const inch = 914400 * ctx.pkg.scale;
			const cx = Math.round(2.6 * inch);
			const cy = Math.round(.5 * inch);
			const x = ctx.pkg.slideWidth - cx - Math.round(.2 * inch);
			const y = ctx.pkg.slideHeight - cy - Math.round(.1 * inch);
			const font = ctx.enabled("dyslexia-font") ? `<a:latin typeface="${escapeXml(ctx.settings.font)}"/>` : "";
			const rPr = `<a:rPr lang="${ENGINE_TEXT_LANGUAGE}" sz="${Math.round(1800 * ctx.pkg.scale)}" dirty="0"><a:solidFill><a:srgbClr val="000000"/></a:solidFill>${font}</a:rPr>`;
			const xml = `<p:sp xmlns:p="${NS.p}" xmlns:a="${NS.a}"><p:nvSpPr><p:cNvPr id="${maxShapeId(slide.doc) + 1}" name="${NUMBER_SHAPE_NAME}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="none" anchor="b"/><a:lstStyle/><a:p><a:pPr algn="r"/><a:r>${rPr}<a:t>Slide ${shown} of ${total}</a:t></a:r></a:p></p:txBody></p:sp>`;
			const el = slide.doc.importNode(parseFragment(xml), true);
			for (const props of desc(el, NS.a, "rPr")) props.replaceChild(solidFill(slide.doc, colour), kid(props, NS.a, "solidFill"));
			tree.appendChild(el);
			ctx.mark(`slide-numbers:${slide.number}`, slide, [el]);
			ctx.pkg.touch(slide.path);
		}
	}
	function checkNonTextContrast(ctx) {
		for (const slide of ctx.slides()) {
			const weak = [];
			let lowest = 21;
			for (const shape of shapes(slide.doc)) {
				if (shape.kind !== "sp" && shape.kind !== "cxnSp") continue;
				const spPr = kid(shape.el, NS.p, "spPr");
				if (!spPr) continue;
				const ln = kid(spPr, NS.a, "ln");
				let lineColour = null;
				const lineFill = ln ? fillOf(ln, slide) : void 0;
				if (lineFill?.kind === "solid") lineColour = lineFill.rgb;
				else if (!lineFill) {
					const lnRef = path(shape.el, NS.p, "style", "lnRef");
					if (lnRef && Number(lnRef.getAttribute("idx") ?? 0) > 0) lineColour = resolveColour(kids(lnRef, NS.a)[0], slide);
				}
				if (!lineColour) continue;
				const bg = fillBehind(shape, slide);
				if (bg.kind !== "solid") continue;
				const ownFill = fillOf(spPr, slide);
				if (ownFill?.kind === "solid" && contrast(ownFill.rgb, bg.rgb) >= 3) continue;
				if (ownFill?.kind === "complex") continue;
				if (!ownFill && shape.kind === "sp" && Number(path(shape.el, NS.p, "style", "fillRef")?.getAttribute("idx") ?? 0) > 0) continue;
				const ratio = contrast(lineColour, bg.rgb);
				if (ratio >= 3) continue;
				lowest = Math.min(lowest, ratio);
				weak.push({
					spPr,
					ln,
					colour: contrast(DARK_TEXT, bg.rgb) >= 3 ? DARK_TEXT : LIGHT_TEXT
				});
			}
			if (!weak.length) continue;
			ctx.mark(`non-text-contrast:${slide.number}`, slide, weak.map((w) => w.spPr));
			if (ctx.report("non-text-contrast", slide.number, {
				count: weak.length,
				severity: "fail",
				detail: `${plural(weak.length, "line or outline", "lines or outlines")} below 3:1. Lowest ratio ${lowest.toFixed(1)}:1.`
			})) {
				for (const { spPr, ln, colour } of weak) setFill(ln ?? insertOrdered(spPr, make(spPr.ownerDocument, NS.a, "a:ln"), SPPR_ORDER), colour, LN_ORDER);
				ctx.pkg.touch(slide.path);
			}
		}
	}
	var LN_ORDER = [
		[
			"noFill",
			"solidFill",
			"gradFill",
			"pattFill"
		],
		["prstDash", "custDash"],
		[
			"round",
			"bevel",
			"miter"
		],
		"headEnd",
		"tailEnd",
		"extLst"
	];
	// engine/src/checks-neuro.ts
	var commentDate = (ctx) => ctx.options.commentDate ?? "2026-01-01T00:00:00.000";
	function checkBackgroundColour(ctx) {
		const rgb = chosenBackground(ctx);
		if (!rgb) return;
		const choice = BACKGROUND_COLOURS[ctx.settings.backgroundColour];
		const hex = rgbToHex(rgb).toUpperCase();
		for (const group of backgroundSources(ctx, () => false)) {
			if (group.fill.kind === "complex") continue;
			if (group.fill.kind === "solid" && rgbToHex(group.fill.rgb).toUpperCase() === hex) continue;
			const slides = group.slides.filter((s) => !isAddedSlide(s));
			if (!slides.length) continue;
			const slideId = group.source === "slide" ? slides[0].number : 0;
			const detail = `Background on ${slides.length === 1 ? `slide ${slides[0].number}` : `${slides.length} slides`} set to ${choice.name} (#${hex}).`;
			ctx.markBackground("background-colour", slideId, slides);
			if (!ctx.report("background-colour", slideId, {
				count: slides.length,
				severity: "suggestion",
				detail
			})) continue;
			const kept = [];
			for (const slide of slides) {
				const cSld = kid(slide.doc.documentElement, NS.p, "cSld");
				const before = cSld ? kid(cSld, NS.p, "bg") : null;
				const saved = before ? before.cloneNode(true) : null;
				const harderToRead = watchContrast(ctx, slide);
				setBackground(slide.doc, rgb);
				if (!ctx.enabled("text-contrast") && harderToRead()) {
					const added = cSld ? kid(cSld, NS.p, "bg") : null;
					if (added) remove(added);
					if (saved && cSld) cSld.insertBefore(saved, cSld.firstChild);
					kept.push(slide.number);
					continue;
				}
				ctx.pkg.touch(slide.path);
			}
			if (kept.length) {
				const item = ctx.items.find((i) => i.id === `background-colour:${slideId}`);
				if (item) {
					item.detail += ` ${kept.length === 1 ? `Slide ${kept[0]}` : `Slides ${kept.join(", ")}`} kept ${kept.length === 1 ? "its" : "their"} background, because text would be hard to read on ${choice.name} and Text contrast is off.`;
					item.changed -= kept.length;
					if (!item.changed) ctx.flag(item);
				}
			}
		}
	}
	/** Abbreviations that end in a full stop without ending the sentence. */
	var ABBREVIATIONS = /* @__PURE__ */ new Set([
		"mr",
		"mrs",
		"ms",
		"mx",
		"dr",
		"prof",
		"sr",
		"jr",
		"st",
		"mt",
		"rev",
		"hon",
		"gen",
		"col",
		"lt",
		"sgt",
		"capt",
		"vs",
		"etc",
		"cf",
		"al",
		"fig",
		"figs",
		"no",
		"nos",
		"vol",
		"vols",
		"pp",
		"p",
		"ch",
		"sec",
		"approx",
		"dept",
		"est",
		"inc",
		"ltd",
		"co",
		"corp",
		"univ",
		"ed",
		"eds",
		"eq",
		"min",
		"max",
		"misc",
		"ref",
		"refs",
		"tel",
		"ext",
		"jan",
		"feb",
		"mar",
		"apr",
		"jun",
		"jul",
		"aug",
		"sep",
		"sept",
		"oct",
		"nov",
		"dec"
	]);
	/**
	* Character positions where a new sentence starts. A sentence ends at ., !,
	* ? or … (and any closing quote or bracket), followed by a space and then a
	* capital letter, a digit or an opening quote or bracket. Full stops after
	* abbreviations (Dr., e.g., etc.) and single initials (J. Smith) do not end
	* a sentence, and decimals (3.5) have no space after the point. When in
	* doubt, no split is made.
	*/
	function sentenceStarts(text) {
		const starts = [];
		const end = /([.!?…]+)["”’)\]]*(\s+)/gu;
		for (let m = end.exec(text); m; m = end.exec(text)) {
			const next = m.index + m[0].length;
			if (next >= text.length) break;
			if (!/^[\p{Lu}\p{N}"“‘(\[]/u.test(text.slice(next, next + 1))) continue;
			if (m[1] === ".") {
				const word = /([\p{L}.]+)$/u.exec(text.slice(0, m.index))?.[1] ?? "";
				const bare = word.replace(/\.$/, "").toLowerCase();
				if (ABBREVIATIONS.has(bare)) continue;
				if (/^\p{Lu}$/u.test(word)) continue;
				if (/^(\p{L}\.)+\p{L}$/u.test(word)) continue;
			}
			starts.push(next);
		}
		return starts;
	}
	/** The paragraph's sentences as [start, end) ranges of its text, without the spaces between them. */
	function sentenceRanges(text) {
		const starts = [0, ...sentenceStarts(text)];
		return starts.map((start, i) => {
			let stop = i + 1 < starts.length ? starts[i + 1] : text.length;
			while (stop > start && /\s/u.test(text[stop - 1])) stop--;
			return [start, stop];
		}).reduce((out, [a, b]) => {
			if (b <= a) return out;
			const previous = out[out.length - 1];
			const words = (from, to) => /\p{L}/u.test(text.slice(from, to));
			if (previous && (!words(a, b) || !words(...previous))) previous[1] = b;
			else out.push([a, b]);
			return out;
		}, []);
	}
	/** Paragraphs with only plain runs, no bullet or number of their own and three or more sentences. */
	function candidateParagraphs(ctx, slide, shape, body) {
		const out = [];
		for (const paragraph of kids(body, NS.a, "p")) {
			if (kids(paragraph, NS.a).some((k) => ![
				"pPr",
				"r",
				"endParaRPr"
			].includes(k.localName ?? ""))) continue;
			if (inheritedParagraph(ctx, slide, shape, paragraph, (pPr) => {
				if (kid(pPr, NS.a, "buAutoNum")) return "number";
				if (kid(pPr, NS.a, "buNone")) return "none";
				if (kid(pPr, NS.a, "buChar") || kid(pPr, NS.a, "buBlip")) return "bullet";
				return null;
			}) === "number") continue;
			const pPr = kid(paragraph, NS.a, "pPr");
			if (pPr && (kid(pPr, NS.a, "buChar") || kid(pPr, NS.a, "buBlip"))) continue;
			const ranges = sentenceRanges(paragraphText(paragraph));
			if (ranges.length >= 3) out.push({
				paragraph,
				ranges
			});
		}
		return out;
	}
	/** New paragraphs, one per sentence, with the original formatting and a bullet each. */
	function splitParagraph(ctx, slide, shape, paragraph, ranges) {
		const doc = paragraph.ownerDocument;
		const runEls = kids(paragraph, NS.a, "r");
		const offsets = [];
		let pos = 0;
		for (const run of runEls) {
			const len = (kid(run, NS.a, "t")?.textContent ?? "").length;
			offsets.push({
				run,
				start: pos,
				end: pos + len
			});
			pos += len;
		}
		const pPr = kid(paragraph, NS.a, "pPr");
		const endPr = kid(paragraph, NS.a, "endParaRPr");
		const inheritsBullet = inheritedParagraph(ctx, slide, shape, paragraph, (p) => {
			if (kid(p, NS.a, "buNone")) return "none";
			if (kid(p, NS.a, "buChar") || kid(p, NS.a, "buBlip")) return "bullet";
			return null;
		}) === "bullet" && !(pPr && kid(pPr, NS.a, "buNone"));
		return ranges.map(([start, end]) => {
			const p = make(doc, NS.a, "a:p");
			if (pPr) p.appendChild(pPr.cloneNode(true));
			if (!inheritsBullet) setBullet(ensureParagraphProps(p));
			for (const { run, start: rs, end: re } of offsets) {
				const a = Math.max(start, rs);
				const b = Math.min(end, re);
				if (b <= a) continue;
				const copy = run.cloneNode(true);
				const t = kid(copy, NS.a, "t");
				if (t) t.textContent = (kid(run, NS.a, "t")?.textContent ?? "").slice(a - rs, b - rs);
				p.appendChild(copy);
			}
			if (endPr) p.appendChild(endPr.cloneNode(true));
			return p;
		});
	}
	/** For each paragraph as it was, where its text is now that some became several bullet points. */
	function positionsNow(body, changes) {
		const out = [];
		kids(body, NS.a, "p").forEach((p, index) => {
			const parts = changes.find((c) => c.parts.includes(p))?.parts;
			if (parts && parts[0] !== p) out[out.length - 1].push(index);
			else out.push([index]);
		});
		return out;
	}
	/** Not `overlaps` in geometry.ts: a straight line has no width or height, and the text box may touch one. */
	var covers = (a, b) => Math.min(a.x + a.cx, b.x + b.cx) - Math.max(a.x, b.x) > 0 && Math.min(a.y + a.cy, b.y + b.cy) - Math.max(a.y, b.y) > 0;
	/**
	* Everything the text box must not touch: every other object on the slide
	* (text boxes, pictures, shapes, tables, groups, lines), except empty
	* placeholders, which do not show in the slide show, and the template's own
	* text and pictures (logos, footers).
	*/
	function obstaclesFor(shape, slide) {
		const out = [];
		for (const other of shapes(slide.doc, { intoGroups: false })) {
			if (other.el === shape.el) continue;
			if (other.placeholder && other.kind === "sp" && !desc(other.el, NS.a, "t").some((t) => (t.textContent ?? "").trim())) continue;
			out.push(shapeBox(other, slide));
		}
		for (const doc of [slide.layout, slide.master]) {
			if (!doc) continue;
			for (const other of shapes(doc, { intoGroups: false })) {
				if (other.placeholder) continue;
				if (other.kind === "sp" && !desc(other.el, NS.a, "t").length && !desc(other.el, NS.a, "blip").length) continue;
				out.push(shapeBox(other, slide));
			}
		}
		return out;
	}
	/**
	* Turns paragraphs of three or more sentences into bullet points, one
	* sentence each, but only where the text box, grown downwards if the list
	* needs more room, stays on the slide and touches no other object. Anything
	* else is left as it is, listed, and (when changes are made) given a
	* comment on the slide. Runs after the other text changes, so the room
	* needed is measured with the final font, size and spacing.
	*/
	function convertParagraphsToBullets(ctx) {
		const { slideWidth, slideHeight } = ctx.pkg;
		for (const slide of ctx.slides()) {
			if (isAddedSlide(slide)) continue;
			let converted = 0;
			const listed = [];
			const left = [];
			const applied = [];
			for (const { shape, body } of textBodies(slide.doc)) {
				if (shape.role !== "body" && shape.role !== "subtitle") continue;
				if (shape.kind !== "sp") continue;
				const found = candidateParagraphs(ctx, slide, shape, body);
				if (!found.length) continue;
				listed.push(shape.el);
				const box = shapeBox(shape, slide);
				if (inGroup(shape.el) || !isUpright(shape) || !box) {
					for (const f of found) left.push({
						sentences: f.ranges.length,
						reason: "its text box is grouped, rotated or has no known position, so there is no safe way to check that the list would fit"
					});
					continue;
				}
				const changes = found.map(({ paragraph, ranges }) => ({
					paragraph,
					parts: splitParagraph(ctx, slide, shape, paragraph, ranges)
				}));
				for (const { paragraph, parts } of changes) {
					for (const part of parts) body.insertBefore(part, paragraph);
					body.removeChild(paragraph);
				}
				const needed = measure(ctx, slide, shape, body, Math.max(1, box.cx - BULLET_INDENT)).height;
				const grown = {
					...box,
					cy: Math.max(box.cy, Math.ceil(needed))
				};
				const onSlide = grown.x >= 0 && grown.y >= 0 && grown.x + grown.cx <= slideWidth && grown.y + grown.cy <= slideHeight;
				const obstacles = obstaclesFor(shape, slide);
				const unknown = obstacles.some((o) => o === null);
				const touches = obstacles.some((o) => o !== null && covers(grown, o));
				if (!onSlide || unknown || touches) {
					for (const { paragraph, parts } of changes) {
						parts[0].parentNode.insertBefore(paragraph, parts[0]);
						for (const part of parts) body.removeChild(part);
					}
					const reason = !onSlide ? "the bullet points would not fit on the slide" : unknown ? "another object on the slide has no known position, so there is no safe way to check that the list would not overlap it" : "the bullet points would overlap another object on the slide";
					for (const f of found) left.push({
						sentences: f.ranges.length,
						reason
					});
					continue;
				}
				if (ctx.mode === "analyse") for (const { paragraph, parts } of changes) {
					parts[0].parentNode.insertBefore(paragraph, parts[0]);
					for (const part of parts) body.removeChild(part);
				}
				applied.push({
					shape,
					body,
					changes,
					box,
					grown
				});
				converted += changes.length;
			}
			if (!converted && !left.length) continue;
			const parts = [converted ? `${plural(converted, "paragraph")} of three or more sentences ${ctx.mode === "analyse" ? "can be turned" : "turned"} into bullet points, one sentence each.` : "", left.length ? `${plural(left.length, "paragraph")} of three or more sentences left as ${left.length === 1 ? "it is" : "they are"}: ${[...new Set(left.map((l) => l.reason))].join("; ")}.` : ""].filter(Boolean);
			ctx.mark(`paragraph-bullets:${slide.number}`, slide, listed);
			const fix = ctx.report("paragraph-bullets", slide.number, {
				count: converted + left.length,
				severity: "suggestion",
				canFix: converted > 0,
				changes: converted,
				detail: parts.join(" ")
			});
			if (ctx.mode !== "apply") continue;
			if (!fix) {
				for (const { body, changes } of applied) for (const { paragraph, parts: split } of changes) {
					split[0].parentNode.insertBefore(paragraph, split[0]);
					for (const part of split) body.removeChild(part);
				}
				if (!ctx.enabled("paragraph-bullets")) continue;
			} else {
				for (const { shape, body, changes, box, grown } of applied) {
					if (grown.cy > box.cy) setShapeBox(shape, grown);
					const timing = kid(slide.doc.documentElement, NS.p, "timing");
					if (animatesParagraphs(timing, shape.id)) moveParagraphAnimations(timing, shape.id, positionsNow(body, changes));
				}
				if (applied.length) ctx.pkg.touch(slide.path);
			}
			if (left.length && ctx.enabled("paragraph-bullets")) {
				const most = Math.max(...left.map((l) => l.sentences));
				addSlideComment(ctx.pkg, slide, `${left.length === 1 ? "A paragraph" : `${left.length} paragraphs`} on this slide ${left.length === 1 ? "has" : "have"} three or more sentences (up to ${most}). EverySlide did not turn ${left.length === 1 ? "it" : "them"} into bullet points, because ${left[0].reason}. For easier reading, consider one bullet point per sentence, and move some content to another slide if it does not fit.`, commentDate(ctx));
				ctx.pkg.touch(slide.path);
			}
		}
	}
	/** Characters that are often used as rewards. Coins (🪙) are left alone. */
	var REWARD_CHARACTERS = /[★☆⭐🌟✪✯✰🏆🥇🥈🥉🏅🎖🎁🎉🎊💎👑🏵]/u;
	/** Words in a picture's name or alt text that suggest a reward. */
	var REWARD_WORDS = /\b(trophy|trophies|medal|medals|rosette|award|reward|prize|gold star|star sticker|sticker|badge|gift ?box|treasure chest)\b/i;
	/** Preset shapes drawn as stars or awards. */
	var STAR_SHAPES = /^star\d+$/;
	var COIN_WORDS = /\bcoins?\b/i;
	function checkRewardSymbols(ctx) {
		for (const slide of ctx.slides()) {
			if (isAddedSlide(slide)) continue;
			const found = /* @__PURE__ */ new Set();
			const listed = [];
			let count = 0;
			for (const shape of shapes(slide.doc)) {
				const before = count;
				const cNvPr = desc(shape.el, NS.p, "cNvPr")[0];
				const label = `${cNvPr?.getAttribute("name") ?? ""} ${cNvPr?.getAttribute("descr") ?? ""} ${cNvPr?.getAttribute("title") ?? ""}`;
				const chars = [...desc(shape.el, NS.a, "t").map((t) => t.textContent ?? "").join(" ").matchAll(new RegExp(REWARD_CHARACTERS.source, "gu"))].map((m) => m[0]);
				for (const c of chars) found.add(c);
				count += chars.length;
				if ((shape.kind === "pic" || desc(shape.el, NS.a, "blip").length > 0) && REWARD_WORDS.test(label) && !COIN_WORDS.test(label)) {
					found.add(`a picture (“${(REWARD_WORDS.exec(label)?.[0] ?? "").toLowerCase()}”)`);
					count++;
				}
				const prst = desc(shape.el, NS.a, "prstGeom")[0]?.getAttribute("prst") ?? "";
				if (STAR_SHAPES.test(prst)) {
					found.add("a star shape");
					count++;
				}
				if (count > before) listed.push(shape.el);
			}
			if (!count) continue;
			const list = [...found];
			const what = list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}` : list[0];
			ctx.mark(`reward-symbols:${slide.number}`, slide, listed);
			ctx.report("reward-symbols", slide.number, {
				count,
				severity: "suggestion",
				canFix: false,
				detail: `Uses ${what}, which may be meant as a reward. If so, consider a gold coin instead.`
			});
			if (ctx.mode === "apply" && ctx.enabled("reward-symbols") && !ctx.options.excluded?.includes(`reward-symbols:${slide.number}`)) {
				addSlideComment(ctx.pkg, slide, `This slide uses ${what}. If ${list.length === 1 ? "it is" : "these are"} meant as a reward, consider using gold coins instead. In a survey of adults with ADHD, autism, or dyslexia, dyscalculia or dyspraxia, a gold coin was the most preferred reward icon in every group (Otermans et al., 2026).`, commentDate(ctx));
				ctx.pkg.touch(slide.path);
			}
		}
	}
	// engine/src/checks-level.ts
	var EMU_PER_POINT = 12700;
	/** A CSS pixel is 1/96 inch. A slide grows and shrinks with the screen, so on slides this is an approximation. */
	var EMU_PER_PIXEL = 9525;
	function checkMediaAlternatives(ctx) {
		const level = ctx.settings.wcagLevel;
		for (const slide of ownSlides(ctx)) {
			const media = ["videoFile", "audioFile"].map((name) => desc(slide.doc, NS.a, name));
			const [videos, sounds] = media.map((found) => found.length);
			if (!videos && !sounds) continue;
			const asks = [sounds ? `${plural(sounds, "sound")}: check for a transcript${level === "AAA" ? ", and that any speech has little or no background sound" : ""}.` : "", videos ? `${plural(videos, "video")}: check for ${{
				A: "a transcript or an audio description",
				AA: "an audio description of what is only shown",
				AAA: "a full text version, an audio description (with pauses long enough for it) and sign language"
			}[level]}.` : ""].filter(Boolean);
			ctx.mark(`media-alternatives:${slide.number}`, slide, media.flat());
			ctx.report("media-alternatives", slide.number, {
				count: videos + sounds,
				severity: "review",
				canFix: false,
				detail: asks.join(" ")
			});
		}
	}
	/** Fewer words than this are likely to be a logo or a label. */
	var PICTURE_WORDS = 5;
	/** Uses the words the Mac read in each picture. Without them (no Vision), nothing is listed. */
	function checkTextPictures(ctx) {
		const read = ctx.options.pictureText;
		if (!read) return;
		for (const slide of ownSlides(ctx)) {
			const found = slideImages(ctx, slide).filter(({ info: i }) => i.kind === "picture" && !i.decorative && i.mediaPath).map(({ info, shape }) => ({
				el: shape.el,
				text: (read[info.mediaPath] ?? "").replace(/\s+/g, " ").trim()
			})).filter(({ text }) => wordCount(text) >= PICTURE_WORDS);
			if (!found.length) continue;
			const examples = found.slice(0, 2).map(({ text: t }) => `“${t.length > 60 ? `${t.slice(0, 60).trimEnd()}…` : t}”`).join(", ");
			ctx.mark(`text-pictures:${slide.number}`, slide, found.map((f) => f.el));
			ctx.report("text-pictures", slide.number, {
				count: found.length,
				severity: "review",
				canFix: false,
				detail: `${plural(found.length, "picture")} with words in ${found.length === 1 ? "it" : "them"}: ${examples}. Use real text on the slide unless the picture is needed as it is, such as a logo.`
			});
		}
	}
	var right = (b) => b.x + b.cx;
	var bottom = (b) => b.y + b.cy;
	var centre = (b) => ({
		x: b.x + b.cx / 2,
		y: b.y + b.cy / 2
	});
	/** AA allows a small target when a 24 pixel circle around its middle touches no other target, or the circle of another small one. */
	function wellSpaced(target, others, least) {
		const c = centre(target);
		return others.every((o) => {
			const toBox = Math.hypot(c.x - Math.min(Math.max(c.x, o.x), right(o)), c.y - Math.min(Math.max(c.y, o.y), bottom(o)));
			const small = o.cx < least || o.cy < least;
			const d = centre(o);
			return toBox >= least / 2 && (!small || Math.hypot(c.x - d.x, c.y - d.y) >= least);
		});
	}
	function checkTargetSize(ctx) {
		const enhanced = ctx.settings.wcagLevel === "AAA";
		const pixels = enhanced ? 44 : 24;
		const least = pixels * EMU_PER_PIXEL;
		const slideBox = {
			x: 0,
			y: 0,
			cx: ctx.pkg.slideWidth,
			cy: ctx.pkg.slideHeight
		};
		for (const slide of ownSlides(ctx)) {
			const all = shapes(slide.doc).map((shape) => ({
				shape,
				box: drawnBox(shape, slide)
			}));
			const targets = all.filter((t) => !!t.box && !!kid(t.shape.cNvPr, NS.a, "hlinkClick"));
			const small = targets.filter(({ shape, box }) => (box.cx < least || box.cy < least) && !/^ppaction:\/\/media/.test(kid(shape.cNvPr, NS.a, "hlinkClick").getAttribute("action") ?? "") && (enhanced || !wellSpaced(box, targets.filter((t) => t.shape !== shape).map((t) => t.box), least)));
			if (!small.length) continue;
			const placed = new Map(all.flatMap(({ shape, box }) => box ? [[shape, box]] : []));
			const bigger = small.flatMap(({ shape }) => {
				const box = shapeBox(shape, slide);
				if (!box || !box.cx || !box.cy || shape.kind !== "sp" && shape.kind !== "pic") return [];
				const scale = shape.kind === "pic" ? Math.max(1, least / box.cx, least / box.cy) : 1;
				const cx = Math.max(least, box.cx * scale);
				const cy = Math.max(least, box.cy * scale);
				const grown = {
					x: Math.min(Math.max(0, box.x - (cx - box.cx) / 2), slideBox.cx - cx),
					y: Math.min(Math.max(0, box.y - (cy - box.cy) / 2), slideBox.cy - cy),
					cx,
					cy
				};
				if ([...placed].some(([other, b]) => other !== shape && overlaps(grown, b) && !overlaps(box, b))) return [];
				placed.set(shape, grown);
				return [{
					shape,
					grown
				}];
			});
			const left = small.length - bigger.length;
			ctx.mark(`target-size:${slide.number}`, slide, small.map((t) => t.shape.el));
			if (!ctx.report("target-size", slide.number, {
				count: small.length,
				severity: "fail",
				canFix: bigger.length > 0,
				changes: bigger.length,
				...left ? { reviewed: !!ctx.options.reviewed?.includes(`target-size:${slide.number}`) } : {},
				detail: `${plural(small.length, "button or linked shape", "buttons or linked shapes")} smaller than ${pixels} by ${pixels} pixels at the slide’s own size.` + (left ? ` ${left === 1 ? "1 has" : `${left} have`} no room to grow or ${left === 1 ? "is" : "are"} in a group, so enlarge ${left === 1 ? "it" : "them"} yourself.` : "")
			})) continue;
			for (const { shape, grown } of bigger) setShapeBox(shape, grown);
			ctx.pkg.touch(slide.path);
		}
	}
	var CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu;
	function checkLineLength(ctx) {
		for (const slide of ownSlides(ctx)) {
			const found = [];
			let long = 0;
			let close = 0;
			for (const { body, shape } of textBodies(slide.doc)) {
				const box = shape.kind === "sp" && shape.role !== "footer" ? shapeBox(shape, slide) : null;
				if (!box) continue;
				const bodyPr = kid(body, NS.a, "bodyPr");
				const inset = (side) => Number(bodyPr?.getAttribute(side) ?? 91440);
				const columns = Math.max(1, Number(bodyPr?.getAttribute("numCol") ?? 1));
				const room = (box.cx - inset("lIns") - inset("rIns")) / columns;
				let previous = null;
				for (const el of kids(body, NS.a, "p")) {
					const text = paragraphText(el);
					const first = runs(el)[0];
					if (!text.trim() || !first) {
						previous = null;
						continue;
					}
					const eastAsian = (text.match(CJK)?.length ?? 0) > text.length / 2;
					const limit = eastAsian ? 40 : 80;
					const size = (runStyle(first, el, shape, slide, ctx.presentation).sizeHundredths ?? 1800) / 100 * EMU_PER_POINT;
					const glyph = eastAsian ? 1 : averageGlyphWidth(runFont(first, el, shape, slide, ctx.presentation));
					const indent = Number(inheritedParagraph(ctx, slide, shape, el, (p) => p.getAttribute("marL")) ?? 0);
					const fits = bodyPr?.getAttribute("wrap") === "none" ? 1e400 : (room - indent) / (size * glyph);
					const longest = Math.max(...text.split(/[\n\v]/).map((line) => line.trim().length));
					if (Math.min(longest, fits) > limit) {
						long++;
						found.push(el);
					}
					const block = inheritedParagraph(ctx, slide, shape, el, (p) => kid(p, NS.a, "buNone") ? "no" : [
						"buChar",
						"buAutoNum",
						"buBlip"
					].some((b) => kid(p, NS.a, b)) ? "yes" : null) !== "yes" && longest > fits;
					if (block && previous?.block) {
						const spacing = lineSpacingOf(ctx, slide, shape, el, 1.2);
						if (paragraphGap(ctx, slide, shape, previous.el, "spcAft") + paragraphGap(ctx, slide, shape, el, "spcBef") < .5 * spacing * 1.2 * size * .99) {
							close++;
							found.push(el);
						}
					}
					previous = {
						el,
						block
					};
				}
			}
			if (!long && !close) continue;
			ctx.mark(`line-length:${slide.number}`, slide, found);
			ctx.report("line-length", slide.number, {
				count: long + close,
				severity: "fail",
				canFix: false,
				detail: [long ? `${plural(long, "paragraph")} with lines longer than 80 characters (40 in Chinese, Japanese and Korean). Make the text box narrower or the text larger.` : "", close ? `${plural(close, "paragraph")} too close to the one before. Add space between paragraphs, at least half the line spacing.` : ""].filter(Boolean).join(" ")
			});
		}
	}
	var ROMAN = /^X{0,3}(?:IX|IV|V?I{0,3})$/;
	var JOINING = /* @__PURE__ */ new Set([
		"of",
		"and",
		"the",
		"for",
		"in",
		"on",
		"to",
		"a",
		"&"
	]);
	/** A phrase in the deck whose capitals spell the abbreviation, such as “World Health Organization” for WHO. */
	function fullForm(abbreviation, text) {
		const words = text.split(/\s+/);
		for (let i = 0; i < words.length; i++) {
			let letters = "";
			for (let j = i; j < words.length && letters.length < abbreviation.length; j++) {
				const word = words[j].replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "");
				if (letters && JOINING.has(word.toLowerCase())) continue;
				if (!/^\p{Lu}\p{Ll}/u.test(word)) break;
				letters += word[0];
				if (letters === abbreviation) return words.slice(i, j + 1).join(" ").replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "");
				if (!abbreviation.startsWith(letters) || /[.,;:!?]$/.test(words[j])) break;
			}
		}
		return null;
	}
	function checkAbbreviations(ctx) {
		const seen = /* @__PURE__ */ new Set();
		const slides = [...ownSlides(ctx)].map((slide) => ({
			slide,
			text: slideParagraphs$1(slide).filter((p) => /\p{Ll}/u.test(p))
		}));
		const deck = slides.flatMap((s) => s.text).join("\n");
		const ordinary = new Set([...deck.matchAll(/(?<!\p{L})\p{L}?\p{Ll}+(?!\p{L})/gu)].map((m) => m[0].toUpperCase()));
		for (const { slide, text } of slides) {
			const found = [];
			const words = /* @__PURE__ */ new Set();
			for (const [, word] of text.join("\n").matchAll(/(?<![\p{L}\p{N}./@_-])(\p{Lu}[\p{Lu}&]{0,4}\p{Lu})(?:s|’s|'s)?(?![\p{L}\p{N}_@]|\.\p{L})/gu)) {
				if (seen.has(word) || word === "OK" || word.length > 2 && ordinary.has(word) || ROMAN.test(word)) continue;
				seen.add(word);
				if (new RegExp(`\\(${word}s?\\)|(?<!\\p{L})${word}s?\\s*(?:\\(\\p{L}+[\\s-]\\p{L}|stands for|means|[:=–—]\\s*\\p{Lu}\\p{Ll}+ \\p{L})`, "u").test(deck)) continue;
				const full = fullForm(word, deck);
				words.add(word);
				found.push(full ? `${word} (perhaps “${full}”)` : word);
			}
			if (!found.length) continue;
			markText(ctx, "abbreviations", slide, (t) => (t.match(/(?<!\p{L})\p{Lu}[\p{Lu}&]*\p{Lu}/gu) ?? []).some((w) => words.has(w)));
			ctx.report("abbreviations", slide.number, {
				count: found.length,
				severity: "review",
				canFix: false,
				detail: `Not explained: ${found.slice(0, 6).join(", ")}${found.length > 6 ? ` and ${found.length - 6} more` : ""}. Write the full form the first time, with the abbreviation in brackets.`
			});
		}
	}
	/** Too few words give a meaningless score. */
	var READING_WORDS = 30;
	function syllables(word) {
		const w = word.toLowerCase().replace(/[^a-z]/g, "").replace(/(?:[^laeiouy]es|[^aeiouytd]ed|[^laeiouy]e)$/, (end) => end[0]);
		return Math.max(1, w.match(/[aeiouy]+/g)?.length ?? 1);
	}
	/** Flesch–Kincaid grade level (Kincaid et al., 1975), in years of schooling. Null when there is too little text. */
	function readingYears(paragraphs) {
		const lines = paragraphs.flatMap(sentences).map((s) => s.split(/\s+/).filter((w, i) => /\p{L}/u.test(w) && !/:\/\/|^www\.|@/.test(w) && (i === 0 || !/^[^\p{L}]*\p{Lu}/u.test(w)))).filter((words) => words.length > 0);
		const words = lines.flat();
		if (words.length < READING_WORDS) return null;
		return .39 * (words.length / lines.length) + 11.8 * (words.reduce((n, w) => n + syllables(w), 0) / words.length) - 15.59;
	}
	function checkReadingLevel(ctx) {
		const limit = readingLimit(ctx.settings);
		const languages = slideLanguages(ctx);
		for (const slide of ownSlides(ctx)) {
			if (!/^en\b/i.test(languages[slide.number] || ctx.options.languageHints?.[String(slide.number)] || "")) continue;
			const years = readingYears(slideParagraphs$1(slide));
			if (years === null || years <= limit.years) continue;
			markText(ctx, "reading-level", slide, () => true);
			ctx.report("reading-level", slide.number, {
				count: 1,
				severity: "suggestion",
				canFix: false,
				detail: `Needs about ${limit.ielts ? years.toFixed(1) : Math.round(years)} years of schooling to read (estimate, Flesch–Kincaid). Use shorter sentences and words, or add a plain summary.${limit.ielts ? ` The limit chosen is ${limit.label}, a rough guide.` : ""}`
			});
		}
	}
	// engine/src/index.ts
	var VERSION = "0.1.0";
	/**
	* Order matters: timing before motion (so 2.2.2 is reported even when motion
	* is removed), backgrounds (including the colour chosen in Settings) before contrast, and new text (titles, slide
	* numbers) before language and contrast so that it is checked too.
	*/
	var PIPELINE = [
		checkTiming,
		checkMotion,
		checkSoundEffects,
		checkPlainBackgrounds,
		checkBackgroundColour,
		checkPatternFills,
		checkCalmColours,
		checkSoftBackground,
		checkFont,
		checkCapitals,
		checkEmphasis,
		checkAlignment,
		checkTypedBullets,
		checkTableHeaders,
		checkMergedCells,
		checkTextSize,
		checkLineSpacing,
		checkTitles,
		checkSectionNames,
		checkConsistentLayout,
		checkReadingOrder,
		checkAltText,
		checkLinkText,
		checkCharts,
		checkMedia,
		checkMediaAlternatives,
		checkTextPictures,
		checkTargetSize,
		checkBusySlides,
		checkLongSentences,
		checkAbbreviations,
		checkReadingLevel,
		checkFigurativeLanguage,
		checkRewardSymbols,
		checkLeftoverText,
		checkSpeakerNotes,
		checkSpeakingPrompts,
		checkOverviewSlide,
		checkSlideNumbers,
		checkLanguage,
		checkPanelColour,
		checkTextContrast,
		checkNonTextContrast,
		checkLineLength
	];
	function summarise(ctx) {
		const { items, checks } = ctx;
		const wcag = items.filter((i) => checks.get(i.checkId)?.standard === "wcag");
		return {
			wcagFail: new Set(wcag.filter((i) => i.severity === "fail").map((i) => i.checkId)).size,
			wcagReview: new Set(wcag.filter((i) => i.severity === "review").map((i) => i.checkId)).size,
			neurodivergent: new Set(items.filter((i) => !wcag.includes(i)).map((i) => i.checkId)).size,
			autoFixable: new Set(items.filter((i) => checks.get(i.checkId)?.behaviour === "auto").map((i) => i.checkId)).size,
			slidesWithIssues: new Set(items.filter((i) => i.slide > 0).map((i) => i.slide)).size
		};
	}
	function analyse(bytes, options = {}) {
		const pkg = new Package(bytes);
		const ctx = new Context(pkg, "analyse", options);
		ctx.steps = PIPELINE.length + 2;
		rememberImageKeys(ctx);
		checkHiddenText(ctx);
		PIPELINE.forEach((step, index) => {
			ctx.step = index + 1;
			ctx.pass = step.name.replace(/^check/, "").replace(/([A-Z])/g, " $1").trim().toLowerCase();
			step(ctx);
		});
		ctx.pass = "Final layout";
		ctx.step = PIPELINE.length + 1;
		convertParagraphsToBullets(ctx);
		const images = pkg.slides.flatMap((slide) => listImages(ctx, slide));
		const titles = ctx.items.filter((i) => i.checkId === "slide-titles").map((i) => {
			const slide = pkg.slides.find((s) => s.number === i.slide);
			return {
				slide: i.slide,
				current: "",
				suggestion: i.suggestion ?? suggestTitle(ctx, slide)
			};
		});
		const languages = slideLanguages(ctx);
		const slides = pkg.slides.map((slide) => ({
			slide: slide.number,
			title: textBodies(slide.doc).filter(({ shape }) => shape.role === "title").flatMap(({ body }) => kids(body, NS.a, "p").map(paragraphText)).join(" ").trim(),
			lang: languages[slide.number] ?? "",
			paragraphs: textBodies(slide.doc).filter(({ shape }) => !isAddedSlideNumber(shape.name)).flatMap(({ body }) => kids(body, NS.a, "p").map(paragraphText)).map((t) => t.trim()).filter(Boolean)
		}));
		return {
			slideCount: pkg.slides.length,
			items: ctx.items,
			images,
			titles,
			slides,
			headings: ctx.headings,
			backdrops: [...ctx.backdrops],
			summary: summarise(ctx)
		};
	}
	function apply(bytes, options = {}, names = {
		fileName: "presentation.pptx",
		outputName: "presentation-accessible.pptx",
		date: ""
	}) {
		const pkg = new Package(bytes);
		const ctx = new Context(pkg, "apply", options);
		ctx.steps = PIPELINE.length + 3;
		rememberImageKeys(ctx);
		for (const slide of pkg.slides) readingKeys(ctx, slide);
		checkHiddenText(ctx);
		const before = snapshotText(ctx);
		replaceWording(ctx);
		PIPELINE.forEach((step, index) => {
			ctx.step = index + 1;
			ctx.pass = step.name.replace(/^check/, "").replace(/([A-Z])/g, " $1").trim().toLowerCase();
			step(ctx);
		});
		ctx.pass = "Final layout";
		ctx.step = PIPELINE.length + 1;
		const plans = [];
		const commented = keepTextOnSlide(ctx, before, plans);
		recheckContrast(ctx);
		ctx.step = PIPELINE.length + 2;
		convertParagraphsToBullets(ctx);
		applyChosenOrder(ctx);
		pkg.saveAsPresentation();
		const { added, copies } = insertContinuations(pkg, plans, ENGINE_TEXT_LANGUAGE);
		const addedBefore = (slide) => [...added].reduce((n, [s, count]) => n + (s < slide ? count : 0), 0);
		for (const slide of pkg.slides) if (writeOutAutofit(slide, slide.doc, ctx.presentation)) pkg.touch(slide.path);
		for (const copy of copies) writeOutAutofit(copy.source, copy.doc, ctx.presentation);
		const numbered = ctx.items.some((i) => i.checkId === "slide-numbers" && (i.status === "fixed" || i.status === "needs-review"));
		const reviewSlides = pkg.slides.filter(isReviewSlide).length;
		const willAddOverview = !!(ctx.overview && pkg.slides[0]);
		if (numbered && copies.length) renumberAddedSlideNumbers(pkg, finalSlideOrder(pkg).filter((p) => !pkg.slides.some((s) => s.path === p && isReviewSlide(s))), willAddOverview ? 1 : 0);
		const overviewAdded = willAddOverview ? addOverviewSlide(pkg, ctx.overview, ctx.settings, mainLanguage(ctx, pkg.slides[0]) || "en-GB", numbered ? { total: pkg.slides.length + copies.length - reviewSlides + 1 } : null) : 0;
		const reviewAdded = commented.length ? addReviewSlide(pkg, commented.map((n) => n + addedBefore(n)), ctx.settings, overviewAdded) : 0;
		const slidesAddedAtStart = overviewAdded + reviewAdded;
		const slideMap = pkg.slides.map((s) => s.number + slidesAddedAtStart + addedBefore(s.number));
		const slideParts = pkg.slides.map((s) => 1 + (added.get(s.number) ?? 0));
		const addedSlides = [...reviewAdded ? ["review"] : [], ...overviewAdded ? ["overview"] : []];
		const output = pkg.save();
		const items = ctx.items;
		const report = {
			fileName: names.fileName,
			outputName: names.outputName,
			slideCount: pkg.slides.length + copies.length + slidesAddedAtStart,
			slidesAddedAtStart,
			slideParts,
			outputSlide: (slide) => slide + slidesAddedAtStart + addedBefore(slide),
			addedSlides,
			items,
			enabled: (id) => ctx.enabled(id),
			lists: (id) => ctx.lists(id),
			settings: ctx.settings,
			date: names.date,
			convertedFrom: names.convertedFrom
		};
		const altDecisions = Object.values(options.altText ?? {});
		const titleDecisions = Object.values(options.titles ?? {});
		return {
			bytes: output,
			items,
			reportHtml: buildReport(report),
			reportCsv: buildCsv(report),
			reading: pkg.slides.map((slide) => [slide, ...copies.filter((c) => c.source === slide).map((c) => ({
				...slide,
				doc: c.doc
			}))].map((s) => readingList(ctx, s))),
			slidesAddedAtStart,
			commentedSlides: commented,
			slideMap,
			slideParts,
			areas: markedAreas(ctx, copies),
			counts: {
				changesApplied: items.reduce((n, i) => n + i.changed, 0),
				altTextConfirmed: altDecisions.filter((d) => d.reviewed).length,
				titlesConfirmed: titleDecisions.filter((d) => d.reviewed).length,
				needsReview: leftToCheck(items),
				turnedOff: [...ctx.checks.values()].filter((c) => !ctx.enabled(c.id)).length,
				slidesChanged: new Set(items.filter((i) => i.changed > 0 && i.slide > 0).map((i) => i.slide)).size
			}
		};
	}
	/** Returns the bytes of one part of the package, for example an image. */
	function media(bytes, partPath) {
		return new Package(bytes).bytes(partPath) ?? null;
	}
	function wrap(fn) {
		try {
			return JSON.stringify({
				ok: true,
				value: fn()
			});
		} catch (error) {
			const code = error instanceof OpenError ? error.code : "internal";
			return JSON.stringify({
				ok: false,
				error: {
					code,
					message: error.message
				}
			});
		}
	}
	/**
	* Returns a copy of the deck that holds only slide `number` (1-based), for
	* previews that show one slide at a time. The slide keeps its own number
	* (firstSlideNum), so slide-number fields still read correctly. Other slide
	* parts stay in the package but are no longer listed, so viewers skip them.
	*/
	function singleSlide(bytes, number) {
		return new SlideCopier(bytes).copy(number);
	}
	var remembered = /* @__PURE__ */ new Map();
	var bridge = {
		version: VERSION,
		catalogue() {
			return wrap(() => ({
				checks: checksAt(DEFAULT_SETTINGS.wcagLevel),
				levels: Object.fromEntries(LEVELS.map((l) => [l, checksAt(l)])),
				groups: GROUPS,
				sources: SOURCES,
				settings: DEFAULT_SETTINGS,
				fonts: FONT_CHOICES,
				ieltsLimits: IELTS_LIMITS,
				presets: PRESETS
			}));
		},
		analyse(base64, optionsJson) {
			return wrap(() => analyse(decodeBase64(base64), JSON.parse(optionsJson || "{}")));
		},
		apply(base64, optionsJson, namesJson) {
			return wrap(() => {
				const result = apply(decodeBase64(base64), JSON.parse(optionsJson || "{}"), JSON.parse(namesJson));
				return {
					fileBase64: encodeBase64(result.bytes),
					items: result.items,
					reportHtml: result.reportHtml,
					reportCsv: result.reportCsv,
					reading: result.reading,
					counts: result.counts,
					slidesAddedAtStart: result.slidesAddedAtStart,
					commentedSlides: result.commentedSlides,
					slideMap: result.slideMap,
					slideParts: result.slideParts,
					areas: result.areas
				};
			});
		},
		/** Checks captions as they are written: how many can be used, and the line of the first that cannot. */
		captions(text) {
			return wrap(() => {
				const { cues, problem } = readCaptions(text);
				return {
					count: cues.length,
					problem
				};
			});
		},
		slide(base64, number) {
			return wrap(() => encodeBase64(singleSlide(decodeBase64(base64), number)));
		},
		/**
		* Keeps a deck in memory under a slot ('before' or 'after') so that slide
		* copies can be made without sending and decoding the whole file each time.
		*/
		remember(slot, version, base64) {
			return wrap(() => {
				remembered.set(slot, {
					version,
					deck: new SlideCopier(decodeBase64(base64))
				});
				return true;
			});
		},
		/** A one-slide copy of a remembered deck. */
		rememberedSlide(slot, version, number) {
			return wrap(() => {
				const kept = remembered.get(slot);
				if (!kept || kept.version !== version) throw new Error("The preview presentation is out of date.");
				return encodeBase64(kept.deck.copy(number));
			});
		},
		/** Returns several parts at once as { path: base64 }, opening the ZIP only once. */
		media(base64, pathsJson) {
			return wrap(() => {
				const pkg = new Package(decodeBase64(base64));
				const out = {};
				for (const partPath of JSON.parse(pathsJson)) {
					const data = pkg.bytes(partPath);
					if (data) out[partPath] = encodeBase64(data);
				}
				return out;
			});
		}
	};
	exports.CHECKS = CHECKS;
	exports.DEFAULT_SETTINGS = DEFAULT_SETTINGS;
	exports.GROUPS = GROUPS;
	exports.RUN_OPTIONS = RUN_OPTIONS;
	exports.SOURCES = SOURCES;
	exports.VERSION = VERSION;
	exports.analyse = analyse;
	exports.apply = apply;
	exports.bridge = bridge;
	exports.media = media;
	exports.sentenceStarts = sentenceStarts;
	exports.singleSlide = singleSlide;
	return exports;
})({});
