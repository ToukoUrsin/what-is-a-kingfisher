// data.js — every word, where it lives, how it is drawn, and the sources.
// The valley's words: words dropped from the Oxford Junior Dictionary (2007 edition onward).
// The town's words: words added. Sources below; nothing here is invented as fact.

export const SOURCES = [
  { id: 'macfarlane', text: 'Robert Macfarlane, "Saving the natural word", Adventure Journal', url: 'https://www.adventure-journal.com/saving-the-natural-word/',
    quote: 'The deletions included acorn, adder, ash, beech, bluebell, buttercup, catkin, conker, cowslip, cygnet, dandelion, fern, hazel, heather, heron, ivy, kingfisher, lark, mistletoe, nectar, newt, otter, pasture, and willow. The words introduced to the new edition included attachment, block-graph, blog, broadband, bullet-point, celebrity, chatroom, committee, cut-and-paste, MP3 player, and voice-mail.' },
  { id: 'csm', text: 'Christian Science Monitor, 9 Feb 2009', url: 'https://www.csmonitor.com/Environment/Bright-Green/2009/0209/oxford-junior-dictionary-dropping-nature-words',
    quote: '"Blackberry," the small purplish fruit, is out, and in its place is "BlackBerry," the wireless handheld device.' },
  { id: 'cbc', text: 'CBC As It Happens', url: 'https://www.cbc.ca/radio/asithappens/as-it-happens-friday-edition-1.4889158/the-lost-words-book-gives-new-life-to-nature-terms-cut-from-oxford-junior-dictionary-1.4889465',
    quote: 'the 2007 edition, which omitted words related to nature such as acorn, bluebell, kingfisher and wren' },
  { id: 'pratham', text: 'Pratham Books', url: 'https://prathambooks.org/nature-words-dropped-from-oxford-junior/', quote: 'heron, magpie, otter, acorn, clover, ivy, sycamore, willow and blackberry' },
  { id: 'bto', text: 'BTO, 73 million birds gone since 1970 (4 million skylarks)', url: 'https://bto.org/our-work/news/press/73-million-birds-gone-1970-which-have-vanished-near-you' },
  { id: 'otter', text: 'Yale e360: UK otter populations rebound (Environment Agency survey)', url: 'https://e360.yale.edu/digest/uk_otter_populations_rebound_two_decades_after_near_extinction' },
  { id: 'rspb', text: 'RSPB, kingfisher: threats', url: 'https://www.rspb.org.uk/birds-and-wildlife/kingfisher' },
  { id: 'adder', text: 'Gardner et al. 2019, "Make the Adder Count", Herpetological Journal', url: 'https://reading-9.eprints-hosting.org/82357/1/MTAC.pdf' },
  { id: 'pokemon', text: 'Balmford et al. 2002, "Why conservationists should heed Pokémon", Science 295:2367', url: 'https://doi.org/10.1126/science.295.5564.2367b' },
  { id: 'gizmodo', text: 'Gizmodo, 2015', url: 'https://gizmodo.com/removal-of-nature-words-from-childrens-dictionary-spark-1679420156', quote: 'blackberries, buttercup, minnows, and acorns' },
];

// kind decides the model; area places it; colour tints its tiles' band.
// src: which source lists the word as dropped.
export const WORDS = [
  // woodland, back right
  { w: 'ASH', kind: 'tree-ash', x: 9.3, z: -7.6, col: '#7fa35a', src: 'macfarlane' },
  { w: 'BEECH', kind: 'tree-beech', x: 13.7, z: -5.7, col: '#a8743a', src: 'macfarlane' },
  { w: 'SYCAMORE', kind: 'tree-sycamore', x: 4.2, z: -8.6, col: '#4f8f3f', src: 'csm' },
  { w: 'HAZEL', kind: 'tree-hazel', x: 13.4, z: -2.4, col: '#8b7a3c', src: 'macfarlane' },
  { w: 'CATKIN', kind: 'catkin', x: 10.4, z: -3.6, col: '#c9b850', src: 'macfarlane' },
  { w: 'ACORN', kind: 'tree-oak', x: 16.2, z: -8.4, col: '#8a6a2a', src: 'macfarlane' },
  { w: 'CONKER', kind: 'tree-chestnut', x: 0.6, z: -9.4, col: '#8a3a1a', src: 'macfarlane' },
  { w: 'MISTLETOE', kind: 'mistletoe', x: 10.0, z: -11.2, col: '#c2d08a', src: 'macfarlane' },
  { w: 'IVY', kind: 'ivy', x: 17.2, z: -4.4, col: '#2f6f3a', src: 'macfarlane' },
  { w: 'FERN', kind: 'fern', x: 16.4, z: -0.6, col: '#5c9a46', src: 'macfarlane' },
  { w: 'BLUEBELL', kind: 'flower-bluebell', x: 4.0, z: -4.8, col: '#5a6ad8', src: 'macfarlane' },
  { w: 'WREN', kind: 'bird-wren', x: 12.8, z: 1.4, col: '#8a5a32', src: 'cbc' },
  { w: 'MAGPIE', kind: 'bird-magpie', x: 3.0, z: -12.2, col: '#3a4a6a', src: 'pratham' },
  // river and pond, centre
  { w: 'WILLOW', kind: 'tree-willow', x: -3.4, z: -5.4, col: '#8fb05a', src: 'macfarlane' },
  { w: 'KINGFISHER', kind: 'bird-kingfisher', x: -2.2, z: -1.0, col: '#1aa0d8', src: 'macfarlane' },
  { w: 'HERON', kind: 'bird-heron', x: -9.6, z: 1.6, col: '#8a96a8', src: 'macfarlane' },
  { w: 'OTTER', kind: 'otter', x: 2.6, z: 1.8, col: '#6a4a2a', src: 'macfarlane' },
  { w: 'MINNOW', kind: 'fish', x: -4.8, z: 3.6, col: '#7aa0a0', src: 'gizmodo' },
  { w: 'NEWT', kind: 'newt', x: -12.8, z: -2.2, col: '#d06a2a', src: 'macfarlane' },
  { w: 'CYGNET', kind: 'cygnet', x: -8.2, z: -3.2, col: '#a49e92', src: 'macfarlane' },
  // meadow and pasture, front
  { w: 'PASTURE', kind: 'pasture', x: -12.6, z: 6.4, col: '#7fae46', src: 'macfarlane' },
  { w: 'LARK', kind: 'bird-lark', x: -15.4, z: 2.6, col: '#a8865a', src: 'macfarlane' },
  { w: 'BUTTERCUP', kind: 'flower-buttercup', x: -6.4, z: 8.6, col: '#f2cc10', src: 'macfarlane' },
  { w: 'COWSLIP', kind: 'flower-cowslip', x: 0.4, z: 9.6, col: '#e8b83a', src: 'macfarlane' },
  { w: 'DANDELION', kind: 'flower-dandelion', x: 6.4, z: 7.2, col: '#f0b020', src: 'macfarlane' },
  { w: 'CLOVER', kind: 'flower-clover', x: -1.6, z: 6.0, col: '#d0607f', src: 'pratham' },
  { w: 'VIOLET', kind: 'flower-violet', x: 2.8, z: 4.8, col: '#8a4fc8', src: 'csm' },
  { w: 'NECTAR', kind: 'nectar', x: -8.4, z: 11.0, col: '#f29b38', src: 'macfarlane' },
  { w: 'BLACKBERRY', kind: 'bramble', x: 13.2, z: 9.6, col: '#5a2a5a', src: 'csm' },
  // heath, right
  { w: 'HEATHER', kind: 'flower-heather', x: 13.8, z: 5.0, col: '#b25aa8', src: 'macfarlane' },
  { w: 'ADDER', kind: 'adder', x: 8.8, z: 3.6, col: '#6a6a3a', src: 'macfarlane' },
];

// Why each dependency is there (shown when you hover a word). Simplified real ecology.
export const NEEDS_WHY = {
  CATKIN: 'Catkins are the flowers of hazel and willow.',
  NECTAR: 'Nectar comes from the flowers.',
  HERON: 'Herons eat small fish and newts.',
  KINGFISHER: 'Kingfishers hunt fish from riverside perches (RSPB). Here the minnow and the newt stand for the small life in the river.',
  OTTER: 'Otters eat fish and amphibians.',
  ADDER: 'Adders live on heath and rough grassland.',
  LARK: 'Skylarks nest on the ground in open grassland.',
  MISTLETOE: 'Mistletoe grows on trees like willow, maple (sycamore) and ash.',
  WREN: 'Wrens hide and nest in ivy, bramble and fern.',
};

// The town's requests: words added to the dictionary. 'say' is the town's line when it is done.
export const REQUESTS = [
  { word: 'BLOG', who: 'The parish council', want: 'wants a BLOG.', done: 'The parish blog is live.' },
  { word: 'CHATROOM', who: 'The youth club', want: 'wants a CHATROOM.', done: 'Everyone is in the chatroom.' },
  { word: 'BROADBAND', who: 'The new houses', want: 'need BROADBAND.', done: 'Broadband reaches the lane.' },
  { word: 'VOICEMAIL', who: 'The surgery', want: 'needs VOICEMAIL.', done: 'Leave a message after the tone.' },
  { word: 'ATTACHMENT', who: 'The school', want: 'needs an ATTACHMENT.', done: 'Please see attachment.' },
  { word: 'BLACKBERRY', who: 'The vicar', want: 'wants a BLACKBERRY.', done: 'The vicar has a BlackBerry.', note: '2009: "Blackberry," the small purplish fruit, is out, and in its place is "BlackBerry," the wireless handheld device. (Christian Science Monitor)' },
];

// Two orders offer a choice: the town asks for one thing or another, and you can only make one.
// The fewest words lost on the best path tools/solver2.mjs has found (orders 3 and 5 offer a choice) (beam search, not a proof); that path keeps the kingfisher.
// Without the choices (always the first order) the best found is 11.
export const PAR = 9;
// words lost so far on that best path after each order (tools/solver2-output.txt; harder valley: tools/solver-output.txt P7c)
export const BEST_CUM = [3, 5, 6, 7, 8, 9];
export const BEST_CUM_HARD = [3, 5, 7, 8, 9, 10, 12];
// Harder valley: the same six plus CELEBRITY, and no "fewest it can cost" hints. Best path found: 12 (tools/solver-output.txt, P7c).
export const CELEBRITY_REQ = { word: 'CELEBRITY', who: 'The village fete', want: 'needs a CELEBRITY.', done: 'A celebrity opens the fete.' };
export const PAR_HARD = 12;
REQUESTS[2].alt = CELEBRITY_REQ;
REQUESTS[4].alt = { word: 'COMMITTEE', who: 'The parish council', want: 'wants a COMMITTEE.', done: 'The committee meets on Tuesdays.' };

// Small valleys (puzzle mode). par = the fewest words any order can lose, found by trying every minimal way to pay
// every order in turn (tools/levels.cjs, exhaustive). greedy = a player who always takes from the word with the most
// of the missing letters.
export const LEVELS = [
 {
  "name": "The pond",
  "reqs": [
   "BLOG"
  ],
  "pool": [
   "MAGPIE",
   "BLUEBELL",
   "MINNOW",
   "OTTER",
   "KINGFISHER"
  ],
  "par": 3,
  "greedy": 5,
  "hint": "Some words feed others. Hover before you take. Loose letters fly in by themselves."
 },
 {
  "name": "The copse",
  "reqs": [
   "CHATROOM"
  ],
  "pool": [
   "HAZEL",
   "CATKIN",
   "WILLOW",
   "MISTLETOE",
   "CLOVER",
   "MAGPIE"
  ],
  "par": 3,
  "greedy": 4,
  "hint": "Catkins are hazel and willow flowers. Mistletoe needs a tree."
 },
 {
  "name": "Two orders",
  "reqs": [
   "BLOG",
   "CHATROOM"
  ],
  "pool": [
   "MAGPIE",
   "COWSLIP",
   "CONKER",
   "MINNOW",
   "MISTLETOE",
   "BUTTERCUP",
   "BEECH"
  ],
  "par": 5,
  "greedy": 6,
  "hint": "A dead word leaves its letters in the grass. Plan for the next order."
 },
 {
  "name": "The meadow",
  "reqs": [
   "BROADBAND",
   "BLOG"
  ],
  "pool": [
   "NECTAR",
   "BLUEBELL",
   "DANDELION",
   "BLACKBERRY",
   "COWSLIP",
   "WILLOW",
   "ASH",
   "MAGPIE"
  ],
  "par": 5,
  "greedy": 6,
  "hint": "Nectar comes from every flower. Which ones can you spare?"
 },
 {
  "name": "The heath",
  "reqs": [
   "ATTACHMENT",
   "CHATROOM"
  ],
  "pool": [
   "HEATHER",
   "ADDER",
   "PASTURE",
   "MAGPIE",
   "CYGNET",
   "LARK",
   "MISTLETOE",
   "ACORN",
   "ASH"
  ],
  "par": 5,
  "greedy": 8,
  "hint": ""
 }
];
export const EXTRA_REQ = {
  CHATROOM: { word: 'CHATROOM', who: 'The youth club', want: 'wants a CHATROOM.', done: 'Everyone is in the chatroom.' },
};
// "We are limited by how big the dictionary can be – little hands must be able to handle it." Vineeta Gupta, head of
// children's dictionaries at OUP, quoted in the Daily Telegraph via the Christian Science Monitor, 9 Feb 2009.
export const GUPTA = 'We are limited by how big the dictionary can be – little hands must be able to handle it.';

// Real field notes, shown when a word dies (sources in SOURCES).
export const FIELD = {
  LARK: 'In the UK about four million skylarks have been lost since 1970 (BTO).',
  ADDER: '90% of the UK adder sites surveyed hold small populations, and on average they are declining (Gardner et al. 2019).',
  KINGFISHER: 'Kingfishers hunt fish from riverside perches. They are vulnerable to hard winters and to polluted or badly managed rivers (RSPB).',
  OTTER: 'Otters began to vanish from England in the 1950s, most likely poisoned by pesticides washing into rivers. An Environment Agency survey has since found them back in every county in England.',
};
// What saying no costs the town.
export const REFUSE = {
  BLOG: 'The parish news stays on the noticeboard.',
  CHATROOM: 'The youth club meets in the hall instead.',
  BROADBAND: 'Two families decide not to move to the new houses.',
  VOICEMAIL: 'The surgery misses calls.',
  ATTACHMENT: 'The school posts its letters.',
  BLACKBERRY: 'The vicar keeps his old phone.',
  CELEBRITY: 'The fete opens without one.',
};
