# What Is a Kingfisher?

A browser game for Jam for the Planet IV (theme: "Everything has a cost!"). The valley is made of the nature words the Oxford Junior Dictionary dropped in 2007; the town on the hill can only spell the words it added (blog, broadband, chatroom...) by taking letters out of living words, which die when broken.

- Play: https://toukoursin.itch.io/what-is-a-kingfisher (itch.io, from the jam) · mirror: https://hk-jam-for-the-planet-4.fly.dev
- Video (83 s trailer): https://youtu.be/hiKrHbQHUF4

## The measured number
Two of the six requests offer a choice: the new houses want BROADBAND or the village fete wants a CELEBRITY, and the school wants an ATTACHMENT or the parish council a COMMITTEE. You make one; the other goes without. The best path the solver has found loses **9 of 31** words and keeps the kingfisher alive (with the first order every time, the best found is 11). A player who always takes from the living word with the most of the missing letters and always makes the first order loses 15 (the kingfisher on the first request: at that step KINGFISHER, MAGPIE and CYGNET each give the one missing G, and the solver breaks the tie in list order); the same player choosing the order that needs fewer missing letters loses 11; taking the cheapest word each time without looking ahead loses 12; 300 random players lose a median of 21 and keep the kingfisher 25% of the time. Output: `tools/solver2-output.txt`. Reproduce: `node tools/solver2.mjs '[["BLOG"],["CHATROOM"],["BROADBAND","CELEBRITY"],["VOICEMAIL"],["ATTACHMENT","COMMITTEE"],["BLACKBERRY"]]'` (for each request it lists every minimal set of words that pays it, then keeps the best 600 positions across the six requests: a beam search, so 9 is the best found, not a proven minimum). The fixed six-request version: `node tools/solver.mjs tools/config.json`.

Small valleys (puzzle mode): five small valleys with proven minimum losses 3, 3, 5, 5, 5 (found by `node tools/levels.cjs`, output `tools/levels-output.json`; proven by brute force in `node tools/levels-brute.mjs`, which lets the player kill any set of words before every order and finds no way to lose fewer, output `tools/levels-brute-output.txt`); the most-useful-letters player loses 5, 4, 6, 6, 8 (both checked in `tools/levels-brute-output.txt`).

Harder valley (seven requests with CELEBRITY): the best path found loses 12 and keeps the kingfisher; the most-useful-letters player loses 16 (P7c in `tools/solver-output.txt`; its field named "optimum" is the beam search's best, not a proof).

## How it works
- Plain ES modules and three.js (vendored in `vendor/`), no build step. `src/rules.js` holds the whole rule set and is shared by the game and the solver.
- `src/data.js`: every word, its habitat, its colour and its source; the six requests.
- `src/world.js`: the valley (height field, river, pond, town, light). `src/creatures.js`: a small model for every word, merged into one draw call each. `src/main.js`: tiles (one instanced mesh with a letter atlas), input, requests, the ending. `src/audio.js`: all sound made in code with WebAudio.

## What is real, what is simplified
- Real: the dropped and added word lists (every source with its exact words in `SOURCES.md`; also in `src/data.js` and the game's end screen).
- Simplified: the dependency web (a word dies when everything it needs is dead), the valley layout, the models.
- Limits: desktop browsers first; phones work with tap-to-preview and drag-to-pan.

Built by AI agents (Claude) run by Touko Ursin.
