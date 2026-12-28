# Rules for one chapter agent

The main session copies this file to `<video>/RULES.md`, fills in the `<...>` parts and gives each agent one chapter.
Before that it has written `map.js` and `say.json`, finished chapter 0 as the example, and made the speech of the existing scripts.

`V=<absolute video folder>`, `KIT=~/.local/share/explainer-video`. Facts and evidence: `<plan or lab folder>`.

Read first: `~/.claude/skills/explainer-video/SKILL.md`, `references/api.md`, `$V/map.js`, `$V/ch0.js`, then your chapter.

## Edit only `$V/chN.txt` and `$V/chN.js`
Never the engine, `map.js`, `say.json` or another chapter. An engine bug: report it and work around it in your chapter.
Never invent output, numbers or quotes. Colours and shapes of recurring things: `<server K.sub, worker K.acc, ...>`.

## Done means
- `lint` is empty, or each finding is explained (`cut by screen` in a deliberate zoom; `crowded` for a plain list).
- `stills 4` is empty, except countdowns and code reads under 6 s.
- At least two of three scene changes carry something. Not into or out of the map.
- `check.py speech` shows only number formats and homophones.
- You looked at a contact sheet made after your last edit, and at two carries with `frame` (start -0.05, +0.1, +0.4, +0.9).

## Commands, from `$KIT`, always through the limiter
    SLOTS=3 python3 heavy.py venv/bin/python tts.py $V chN       # only after a change of chN.txt
    SLOTS=3 python3 heavy.py node render.mjs $V chN lint         # also: stills 4 | sheet 4 [from] [to] | frame 12 40
    SLOTS=3 python3 heavy.py venv/bin/python check.py speech $V chN
Temporary files get your chapter's name: agents share the scratch folder. zsh does not split `$VAR` into words.
No `final`, no `mix`: the main session renders when no agent is busy.

## Report, under 100 words
Length, carries (n of m), findings left and why, speech problems, engine bugs, what you did not check.
