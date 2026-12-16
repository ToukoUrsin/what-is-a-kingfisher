# What Is a Kingfisher?

**In 2007 the Oxford Junior Dictionary, a dictionary for children of about seven, dropped words like acorn, bluebell, heron, kingfisher and otter. It added blog, broadband, chatroom and voice-mail.**

Why it matters: in a 2002 study in Science, children up to age eight could identify nearly 80% of Pokémon species but only about half of common wildlife types (Balmford et al.). Balmford urged conservationists to remember that "people care about what they know" (as The Escapist reported his words); this game bets on the same thing.

This game is a valley made of the nature words reported dropped. Every plant and animal stands in the grass as its own name: BLUEBELL is eight tiles with bluebells nodding over them, KINGFISHER waits on a branch over the river.

The town on the hill wants the words that were added. The only letters are in the valley.

## How to play
- The town asks for a word (BLOG, CHATROOM, BROADBAND or CELEBRITY, VOICEMAIL, ATTACHMENT or COMMITTEE, BLACKBERRY). Twice two asks come at once: you make one, and the other goes without.
- Hover a letter to see what it costs: red threads run to every word that would die with it. Click to take it. You see every order the town will make, and you can undo the current one.
- Take one letter from a living word and the whole word dies: the flowers wilt, the bird leaves. Its other letters stay behind, loose, and fly into this order or later ones by themselves.
- The valley depends on itself. Take the minnow and the newt (here they stand for the small life in the river), and the kingfisher, the otter and the heron starve. Take the heather and the pasture (here: the heath and the rough grass at its edge), and the adder has nowhere to live.
- Six requests. Then a child at the school asks one question, and you have to show them the answer: click the kingfisher, if it is still there. If it is, they ask about one thing you did spend.

You start with **five small valleys** that teach the rules: in each one the fewest possible loss is proven by brute force (tools/levels-brute.mjs tries every set of words you could kill before every order, more than the game even allows, and finds no way to lose fewer), and always taking the word with the most letters you need loses more. Then the whole valley (short on time? "Skip to the whole valley" on the title card goes straight there and reaches the ending in a few minutes). Afterwards, the **Harder valley**: seven requests and no choices (CELEBRITY joins them).

Mouse or touch (tap a letter to see its cost, tap again to take it). Loose letters fly into the order by themselves, so every click is a choice of which word to spend. Drag to turn the valley (on a phone, drag to move it). Sound on.

## What is real
- 24 of the valley's words are the ones Robert Macfarlane lists as dropped from the 2007 Oxford Junior Dictionary; the other 7 (blackberry, sycamore, violet, clover, magpie, minnow, wren) were reported gone in later coverage (Christian Science Monitor 2009; Pratham Books; Gizmodo 2015; CBC, which names wren). The town's words were reported added. The junior dictionary's 10,000 words were chosen partly by how often young children would use them (as Pratham Books reported).
- Why words had to go: "We are limited by how big the dictionary can be – little hands must be able to handle it" (Vineeta Gupta, head of children's dictionaries at Oxford University Press, to the Daily Telegraph, as quoted by the Christian Science Monitor in 2009). The game reads this as: every word in costs a word out. That is the rule it runs on.
- The best-known answer to the cull is Robert Macfarlane and Jackie Morris's book The Lost Words (2017), a book of spell-poems and paintings for the dropped names. This game answers differently: it turns the dictionary's own trade (a word in costs a word out) into the rule you play by, and makes the words depend on one another.
- What does take them is real: kingfishers are vulnerable to hard winters and to polluted or badly managed rivers (RSPB); about four million skylarks have been lost in the UK since 1970 (BTO); 90% of the UK adder sites surveyed hold small populations, on average declining (Gardner et al. 2019). When those words die in the game, the game says so.
- A dictionary can't kill a kingfisher. The game turns Macfarlane's worry (children losing the names, and with them the noticing) into a valley where the cost is literal.
- Who depends on whom is a simplified game rule drawn from real ecology (kingfishers "hunt fish from riverside perches", RSPB; here the minnow and the newt stand for everything small in the river that the kingfisher, the heron and the otter live on; catkins are the flowers of hazel and willow).
- Two requests offer a choice of two asks; you make one and the other goes without. The best path we have found loses 9 words and keeps the kingfisher (a search over every minimal way to pay each request and every choice, keeping the best 600 positions; not a proof). A player who always takes from the word with the most useful letters and makes the first ask each time can lose 15 (in our solver, which breaks ties in list order, the kingfisher goes first).

Made for Jam for the Planet IV, theme: Everything has a cost.

Built by AI agents (Claude) run by Touko Ursin. The trailer has no narration: its words are captions. The music and sound effects are made in code.

## Sources (exact quotes in SOURCES.md in the repository)
- Robert Macfarlane, "Saving the natural word" (the 24 dropped words and the words added): https://www.adventure-journal.com/saving-the-natural-word/
- Christian Science Monitor, 9 Feb 2009 (blackberry and BlackBerry; Vineeta Gupta's "little hands" quote from the Daily Telegraph): https://www.csmonitor.com/Environment/Bright-Green/2009/0209/oxford-junior-dictionary-dropping-nature-words
- CBC As It Happens on The Lost Words (names wren among the dropped words): https://www.cbc.ca/radio/asithappens/as-it-happens-friday-edition-1.4889158/the-lost-words-book-gives-new-life-to-nature-terms-cut-from-oxford-junior-dictionary-1.4889465
- Pratham Books: https://prathambooks.org/nature-words-dropped-from-oxford-junior/
- Gizmodo, 2015: https://gizmodo.com/removal-of-nature-words-from-childrens-dictionary-spark-1679420156
- Balmford et al. 2002, "Why conservationists should heed Pokémon", Science 295:2367: https://doi.org/10.1126/science.295.5564.2367b (reported by The Escapist: https://escapistmagazine.com/?p=52987)
- RSPB, kingfisher: https://www.rspb.org.uk/birds-and-wildlife/kingfisher
- BTO, "73 million birds gone since 1970" (4 million skylarks): https://bto.org/our-work/news/press/73-million-birds-gone-1970-which-have-vanished-near-you
- Yale e360 on the Environment Agency otter survey: https://e360.yale.edu/digest/uk_otter_populations_rebound_two_decades_after_near_extinction
- Gardner et al. 2019, "Make the Adder Count", Herpetological Journal: https://reading-9.eprints-hosting.org/82357/1/MTAC.pdf (University of Reading release: https://archive.reading.ac.uk/news-events/2019/March/pr794608.html)
