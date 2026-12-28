---
name: explainer-video
description: >
  Make a narrated, animated explainer video (1080p mp4 + srt) that teaches a technical topic: moving
  diagrams, terminal and code scenes, predict questions, a map that fills up as ideas are learned.
  Use when the user asks for a video, animated explanation or video lesson on any topic, wants a section of a
  YouTube video re-explained as a video, or wants an existing explainer video improved. Triggers on: "make a video", "explainer video", "animate this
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
   Teach with the user's own systems when a repo or kubeconfig is given, with read-only checks. For a section of a YouTube video, get the transcript first
   (`fetch_transcript`, then `yt-dlp --skip-download --write-auto-subs`); if both fail, say so. Every video stands alone.
3. **Write `map.js`**: the 6-15 ideas in learning order, in 2-4 layers.
4. **Write one pilot chapter** (1-3 min) through the whole pipeline. Look at it, fix the style, then write the rest. With agents: one per chapter, five at once at most, with `references/chapter-agent.md` as their rules.
5. **Per chapter**: `chN.txt` → speech → `chN.js` → lint → stills → contact sheet → fix. The main session reads a fresh sheet of every chapter before the render.
6. **Speech check before the final render.** A changed word moves every later cue.
7. **Final render** in the background, then mix. Look at the finished file, above all at frames across scene changes.
8. **Report** length, checks with results, what was read but not run, and that nobody has listened to the voice yet.

## Commands

One folder per video holding `chN.txt`, `chN.js`, `map.js` and optional `say.json`. Output goes to `build/`.
`example/` is a small working video: copy it to start. Full scene API: `references/api.md`; read it before writing scenes.

    cd ~/.local/share/explainer-video; V=/abs/path/to/video
    venv/bin/python tts.py $V ch0 ch1            # speech + word times
    node render.mjs $V ch0 lint                  # overlaps, covered words, crowding, empty starts, cut text
    node render.mjs $V ch0 stills 4              # still stretches with what is said there, before any render
    node render.mjs $V ch0 sheet 4               # build/sheet-ch0-1.jpg ..., one frame every 4 s, read them
    node render.mjs $V ch0 frame 12.5 40         # single frames
    venv/bin/python check.py speech $V ch0
    node render.mjs $V ch0 final 8               # build/ch0.video.mp4, 8 Chrome workers
    venv/bin/python mix.py $V $V/../name.mp4     # joins all rendered chapters, adds effects and mp4 chapters, writes the .srt

Make the speech of all chapters before the first `final`: the progress bar needs every length. On a small or shared machine put
`python3 heavy.py` before heavy commands; it lets `SLOTS` (default 3) run at a time.

Render time: about 0.35 s per second of video with 4 workers on an 8-core, 16 GB Mac, one chapter at a time and no agent busy;
30 minutes took about 15 minutes with 16 workers on 32 cores. An engine or speech change means a new render, so collect fixes first.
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

## Style: always `style: 3` in `map.js`

New videos and rebuilds use style 3. Only videos made before it lack the line, and they render as they did. `example/` shows it.

**Silence points at what matters.** The engine leaves about 1.1 s after each paragraph and 2 s after each scene; `{pause 0.4}` adds to that.
- End a paragraph on its most important sentence: the silence after it is the emphasis. One idea per paragraph.
- In the silence the finished picture stays and nothing new starts. A silence over an empty screen is a mistake; a silence over the answer is not.
- `{speed 0.88}` on 2-4 surprise sentences per chapter. 4-6 s of `{pause}` after a question.
- About 140-155 words per minute including pauses. Short sentences, plain words, "you" and "I".

**Scenes flow.** `s.keep` / `s.carry` take the travelling object, or a server, into the next scene, in at least two of three scene changes. The main object is there 0.3 s after the start (`lint`: `empty start`).

**The picture follows the voice.** Something changes every 2-4 s of speech, on the word that names it. `stills 4` lists where it does not; only countdowns and code reads under 6 s may stay. Motion carries meaning: travel, order, waiting, failing. Fill a still with a better picture, never with decoration.

**One thought on screen.** At most 9 things at once; a row of equal blocks is one thing (`lint`: `crowded`). When the voice has finished with something, hide it or dim it to 0.3. Labels have 1-4 words and are never the narration as text. Nothing lies on somebody's words (`lint`: `covers`), and flying labels take a free path. If a scene needs more, split it.

**Things look like what they are.** `s.server`, `s.worker`, `s.browser`, `s.db`; boxes are for ideas. The same thing keeps its shape and colour in the whole video. Do not stretch a shape far beyond its content.

**Large and readable.** Use the whole frame, nothing under 24 px except the evidence line. The camera frames each scene by itself; `s.look` is for a deliberate zoom.

**Colour.** One meaning each: orange the travelling thing, green good or stored, blue servers or names, violet workers and identity, yellow waiting or warning, red failure. Each chapter has an accent colour.

**Sound and navigation.** Soft effects on events, well below the voice. Music only on chapter cards (`chapterCard()`, 3 s). Progress bar and mp4 chapters come by themselves.

Chapters of 2-6 min, scenes of 20-60 s. Let the topic decide the total; do not pad. Do not copy another creator's artwork, characters or story.

## Check with your own eyes

Lint does not see everything. On each contact sheet look for:
- an element that is visible from the start because it was never given a `show`
- a label hidden behind a box, text across a border, a travelling object under another one (created later = on top)
- a title or number that contradicts the narration order
- old elements still there in the next step: `hide` them
- a camera that zooms on one small thing in an empty scene: bring the second element earlier
- `mapStop` stands still when the closing words are long: move the traveller past the layers, or write that map scene by hand with `ideaMap`

`cut by screen` during a deliberate zoom and words that land inside slots are expected lint findings.
In the speech check, digits for numbers and homophones are fine; fix real mispronunciations in `say.json`.
