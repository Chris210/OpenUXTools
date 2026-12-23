// SPDX-License-Identifier: GPL-3.0-or-later
// Common idioms and figures of speech in UK English that may be read
// literally, each with a plainer alternative. Autistic readers, and people
// reading in a second language, may take them literally (Home Office
// "Designing for users on the autistic spectrum" poster: "Don't use figures
// of speech and idioms"; W3C COGA 4.4.4 Use Literal Language).
//
// The list is this tool's own, kept short on purpose: everyday phrases that
// are clearly figurative. Ordinary words used in their usual sense ("user
// journey", "pain point") are left out. Matching ignores case and simple
// word-form changes where a pattern allows them. Nothing is ever rewritten.

export interface Idiom {
  /** Regular expression source, matched against lower-case text with straight apostrophes. */
  pattern: string;
  /** The phrase as shown to the person. */
  phrase: string;
  /** A plainer way to say it. */
  plain: string;
  /** A word every match contains, so that most text is ruled out without running the pattern. */
  word?: string;
}

const P = (phrase: string, plain: string, pattern?: string): Idiom => ({
  phrase,
  plain,
  // Only where the pattern is the phrase itself: others allow different words.
  ...(pattern ? {} : { word: phrase.toLowerCase().split(/[^a-z]+/).reduce((a, b) => (b.length > a.length ? b : a)) }),
  pattern: pattern ?? phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+'),
});

export const IDIOMS: Idiom[] = [
  P('piece of cake', 'easy'),
  P('a walk in the park', 'easy'),
  P('not rocket science', 'not difficult', "(?:not|isn't|is not|it's not) rocket science"),
  P('raining cats and dogs', 'raining heavily'),
  P('under the weather', 'unwell'),
  P('break the ice', 'help people start talking', 'break(?:s|ing)?\\s+the\\s+ice'),
  P('icebreaker', 'starter activity', 'ice-?\\s?breakers?'),
  P('hit the ground running', 'start quickly and well'),
  P('hit the nail on the head', 'be exactly right'),
  P('think outside the box', 'think in new ways', '(?:think(?:ing)?\\s+)?outside\\s+the\\s+box'),
  P('low-hanging fruit', 'quick, easy wins', 'low[-\\s]hanging\\s+fruit'),
  P('on the same page', 'in agreement'),
  P('ballpark figure', 'rough estimate', 'ball\\s?park(?:\\s+figures?)?'),
  P('the big picture', 'the overall view', 'the\\s+bigger?\\s+picture'),
  P('deep dive', 'detailed look', 'deep[-\\s]dives?'),
  P('drill down', 'look in more detail', 'drill(?:s|ing)?\\s+down'),
  P('touch base', 'contact', 'touch(?:ing)?\\s+base'),
  P('circle back', 'come back to', 'circl(?:e|ing)\\s+back'),
  P('rule of thumb', 'general guide'),
  P('food for thought', 'something to think about'),
  P('in a nutshell', 'in short'),
  P('tip of the iceberg', 'a small part of a bigger problem'),
  P('level playing field', 'fair situation'),
  P('move the goalposts', 'change the rules', 'mov(?:e|es|ed|ing)\\s+the\\s+goal\\s?posts'),
  P('back to the drawing board', 'start again'),
  P('can of worms', 'set of new problems'),
  P('the ball is in your court', 'it is your decision', 'the\\s+ball\\s+is\\s+in\\s+(?:your|their|our|his|her)\\s+court'),
  P('get the ball rolling', 'start', 'get(?:ting)?\\s+the\\s+ball\\s+rolling'),
  P('on the ball', 'alert and quick'),
  P('up in the air', 'not decided yet'),
  P('jump on the bandwagon', 'follow a trend', 'jump(?:s|ed|ing)?\\s+on\\s+the\\s+bandwagon'),
  P('kill two birds with one stone', 'do two things at once'),
  P('learn the ropes', 'learn how things work', 'learn(?:s|ed|t|ing)?\\s+the\\s+ropes'),
  P('cut corners', 'do less than needed', 'cut(?:s|ting)?\\s+corners'),
  P('go the extra mile', 'do more than expected', 'go(?:es|ing)?\\s+the\\s+extra\\s+mile'),
  P('pull your socks up', 'try harder', 'pull\\s+(?:your|their|our|his|her)\\s+socks\\s+up'),
  P('silver bullet', 'simple complete solution', 'silver\\s+bullets?'),
  P('double-edged sword', 'something with good and bad effects', 'double[-\\s]edged\\s+sword'),
  P('red tape', 'rules and paperwork'),
  P('red flag', 'warning sign', 'red\\s+flags?'),
  P('in the same boat', 'in the same situation'),
  P('barking up the wrong tree', 'looking in the wrong place'),
  P('beat around the bush', 'avoid the main point', 'beat(?:ing)?\\s+(?:around|about)\\s+the\\s+bush'),
  P('burn the midnight oil', 'work late', 'burn(?:ing|t|ed)?\\s+the\\s+midnight\\s+oil'),
  P('call it a day', 'stop for today', 'call(?:ing)?\\s+it\\s+a\\s+day'),
  P('jump the gun', 'act too early', 'jump(?:s|ed|ing)?\\s+the\\s+gun'),
  P('miss the boat', 'miss the chance', 'miss(?:es|ed|ing)?\\s+the\\s+boat'),
  P('on thin ice', 'at risk'),
  P('out of the woods', 'safe now'),
  P('over the moon', 'very happy'),
  P('the last straw', 'the final problem'),
  P('blessing in disguise', 'good thing that first seemed bad'),
  P('best of both worlds', 'the benefits of both'),
  P('by the skin of your teeth', 'only just', 'by\\s+the\\s+skin\\s+of\\s+(?:your|my|our|their|his|her)\\s+teeth'),
  P('costs an arm and a leg', 'is very expensive', 'cost(?:s|ing)?\\s+an\\s+arm\\s+and\\s+a\\s+leg'),
  P('once in a blue moon', 'rarely'),
  P('spill the beans', 'tell a secret', 'spill(?:s|ed|t|ing)?\\s+the\\s+beans'),
  P('let the cat out of the bag', 'tell a secret', 'let(?:s|ting)?\\s+the\\s+cat\\s+out\\s+of\\s+the\\s+bag'),
  P('bite the bullet', 'do the hard thing now', 'bit(?:e|es|ing)\\s+the\\s+bullet'),
  P('bite off more than you can chew', 'take on too much', 'bit(?:e|es|ing)\\s+off\\s+more\\s+than\\s+\\w+\\s+can\\s+chew'),
  P('storm in a teacup', 'fuss about nothing'),
  P('a different kettle of fish', 'a different matter', 'different\\s+kettle\\s+of\\s+fish'),
  P("Bob's your uncle", 'and that is it', "bob's\\s+your\\s+uncle"),
  P('sticky wicket', 'difficult situation'),
  P('the devil is in the detail', 'the details matter', 'the\\s+devil\\s+is\\s+in\\s+the\\s+details?'),
  P('sweet spot', 'best point', 'sweet\\s+spots?'),
  P('wear many hats', 'have many roles', 'wear(?:s|ing)?\\s+(?:many|lots\\s+of|several|different)\\s+hats'),
  P('pick your brains', 'ask for your ideas', "pick(?:ing)?\\s+(?:your|my|our|their|his|her|someone's)\\s+brains?"),
  P('tie up loose ends', 'finish the last tasks', 'tie\\s+up\\s+(?:the\\s+|any\\s+)?loose\\s+ends'),
  P("the lion's share", 'most', "the\\s+lion'?s\\s+share"),
  P('sit on the fence', 'avoid choosing', 'sit(?:s|ting)?\\s+on\\s+the\\s+fence'),
  P('throw under the bus', 'blame unfairly', 'thr(?:o|e)w(?:n|s|ing)?\\s+\\w+\\s+under\\s+the\\s+bus'),
  P('elbow grease', 'hard work'),
  P('rings a bell', 'sounds familiar', 'ring(?:s)?\\s+a\\s+bell'),
  P('get to grips with', 'learn how to deal with', 'get(?:ting)?\\s+to\\s+grips\\s+with'),
  P('keep an eye on', 'watch', 'keep(?:ing)?\\s+(?:an|your|a\\s+close)\\s+eye\\s+on'),
  P('a tall order', 'hard to do', 'tall\\s+order'),
  P('the bottom line', 'the main point'),
  P('cutting edge', 'newest', 'cutting[-\\s]edge'),
  P('game changer', 'big change', 'game[-\\s]?changers?'),
  P('move the needle', 'make a real difference', 'mov(?:e|es|ing)\\s+the\\s+needle'),
  P('boil the ocean', 'try to do too much', 'boil(?:ing)?\\s+the\\s+ocean'),
  P('skin in the game', 'a personal stake'),
  P('on the back burner', 'paused for now'),
  P('nip it in the bud', 'stop it early', 'nip(?:ped|ping)?\\s+\\w+\\s+in\\s+the\\s+bud'),
  P('the elephant in the room', 'the obvious problem nobody mentions', 'elephant\\s+in\\s+the\\s+room'),
];

const COMPILED = IDIOMS.map((idiom) => ({ idiom, re: new RegExp(`(?<![\\p{L}\\p{N}])${idiom.pattern}(?![\\p{L}\\p{N}])`, 'iu') }));

/** Idioms found in the text, each listed once, in list order. */
export function findIdioms(text: string): Idiom[] {
  const plain = text.replace(/[‘’ʼ]/g, "'").replace(/\s+/g, ' ');
  const lower = plain.toLowerCase();
  return COMPILED.filter(({ idiom, re }) => (!idiom.word || lower.includes(idiom.word)) && re.test(plain)).map(({ idiom }) => idiom);
}
