---
name: explainer-video
description: >
  Make a narrated, animated explainer video (1080p mp4 + srt) that teaches a technical topic: moving
  diagrams, terminal and code scenes, predict questions, a map that fills up as ideas are learned.
  Use when the user asks for a video, animated explanation or video lesson on any topic, or wants an
  existing explainer video improved. Triggers on: "make a video", "explainer video", "animate this
  topic", "video on X", "improve this video". Not for summarising someone else's video.
---

# Explainer video

The picture must change on the spoken word. Speech is made first, its word times drive the animation,
and headless Chrome captures every frame. Nothing is recorded in real time, so any fix can be re-rendered.

## Tools

| Job | Tool |
|---|---|
| Voice with word times | Kokoro 0.9 on CPU, voice `am_michael`, speed 0.97 (`VOICE`, `SPEED` env) |
| Drawing and motion | HTML, SVG, CSS 3D on one paused GSAP timeline |
| Frame capture | puppeteer-core + installed Chrome, 1920x1080, 30 fps |
| Encoding, loudness | ffmpeg, about -16 LUFS |
| Speech check | faster-whisper `base.en` |

Setup, once per machine (safe to run again; it also refreshes the engine):

    bash ~/.claude/skills/explainer-video/engine/setup.sh      # installs to ~/.local/share/explainer-video

It downloads packages and a voice model, so say so before the first run. Needs node, ffmpeg, Chrome, Python 3.10-3.12.

## Workflow

1. **Agree on scope.** Topic, viewer, length. Write `plan.md` (hook, idea list, chapters, evidence) and get approval.
2. **Collect facts first.** Read the docs and code. Run small labs and keep the real output. Never invent output, numbers or quotes.
3. **Write `map.js`**: the 6-15 ideas in learning order, in 2-4 layers.
4. **Write one pilot chapter** (1-3 min) through the whole pipeline. Look at it, fix the style, then write the rest.
5. **Per chapter**: `chN.txt` → speech → `chN.js` → lint → contact sheet → fix.
6. **Speech check before the final render.** A changed word moves every later cue.
7. **Final render** in the background, then stills check, mix, and a look at the finished file.
8. **Report** length, checks with results, and what was read but not run.

## Commands

One folder per video holding `chN.txt`, `chN.js`, `map.js` and optional `say.json`. Output goes to `build/`.
`example/` is a small working video: copy it to start. Full scene API: `references/api.md`; read it before writing scenes.

    cd ~/.local/share/explainer-video; V=/abs/path/to/video
    venv/bin/python tts.py $V ch0 ch1            # speech + word times
    node render.mjs $V ch0 lint                  # overlaps, text wider than its box, cut by the screen
    node render.mjs $V ch0 sheet 4               # build/sheet-ch0-1.jpg ..., one frame every 4 s, read them
    node render.mjs $V ch0 frame 12.5 40         # single frames
    venv/bin/python check.py speech $V ch0
    node render.mjs $V ch0 final 8               # build/ch0.video.mp4, 8 Chrome workers
    venv/bin/python check.py stills $V ch0
    venv/bin/python mix.py $V $V/../name.mp4     # joins all rendered chapters, adds effects, writes the .srt

Rendering reached roughly 65 frames/s in total with 16 workers on 32 cores and used about 15 GB of memory: 30 minutes of video took
about 15 minutes. Run two groups of chapters in parallel at most; use fewer workers on a smaller machine.
Lint, sheets and speech checks of different chapters can run side by side.

## What makes it teach well

- **Hook in the first 20 s**: something surprising that really happens (a command succeeds, the result is missing). No agenda, no greeting.
- **A new word appears only when something breaks.** Show the problem, then name the fix. No forward references.
- **One object for the whole video.** Here a message with a face: it travels, gets lost, waits, comes back. Use one that fits the topic, and return to the opening scene at the end, now solved.
- **The map** comes in the first 1-2 minutes, returns after each chapter with new ticks, and is full at the end.
- **Predict, then answer**: a question panel with a 4-6 s countdown before a surprising result, about once per chapter.
- **Failures are shown, not listed**: clocks run out, workers crash, the same input goes through competing strategies and the score is counted.
- **From idea to reality**: simple picture, then a lab result, then the user's own code or system.
- **Code line by line**: 4-9 real lines, highlight on the word that explains the line, its meaning beside it.
- **Evidence badge on each scene**: lab output, code, docs, live, or idea drawing, with file:line or page. Say aloud what was not run.
- **End** with five sentences to remember, one thing to try, and the sources.

## Pace and voice

- About 140-155 words per minute including pauses. Short sentences, one idea each, plain words, "you" and "I".
- Something new on screen every 2-4 s; no still longer than 7 s unless it is a question or a code read. Aim for 40-50% moving samples in `check.py stills`.
- Motion must carry meaning: travel, order, waiting, failing. Fill a still with a better picture, never with decoration.
- Chapters of 2-6 min, scenes of 20-60 s. Let the topic decide the total; do not pad.
- Leave `{pause 0.5}` after a surprise, 4-6 s after a question.

## Look

- Dark blue-green background with faint dots; Inter for text, Bricolage Grotesque for headings, JetBrains Mono for code.
- One colour, one meaning, for the whole video: orange the travelling thing, green good or stored, blue names or servers, violet identity, yellow waiting or warning, red failure.
- Few words: labels of 1-4 words, never the narration as text. Nothing under 24 px except the evidence line.
- Large elements that use the whole frame. The camera frames each scene by itself; call `s.look` only for a deliberate zoom.
- Soft effects (pop, whoosh, ding, thud, typing) on events, well below the voice. No music.
- Do not copy another creator's artwork, characters or story. Learn the pacing, draw your own.

## Check with your own eyes

Lint does not see everything. On each contact sheet look for:
- an empty scene in its first seconds: show the first element at 0.2-0.5 s, not at a late cue
- an element that is visible from the start because it was never given a `show`
- a label hidden behind a box, text across a border, a travelling object under another one (created later = on top)
- a title or number that contradicts the narration order
- old elements still there in the next step: `hide` them

`cut by screen` during a deliberate zoom and words that land inside slots are expected lint findings.
In the speech check, digits for numbers and homophones are fine; fix real mispronunciations in `say.json`.
