# Scene API

## Script: `chN.txt`

    # scene-id
    Ask the {db}database. It {slow}takes a while.
    {pause 1.5}

`{cue}` marks the next word and must be unique in its scene. A blank line is a short paragraph pause.
Text before the first `#` line is ignored. `say.json`: `{"kubectl": "cube control", "nginx": "engine x"}`;
Kokoro phonemes also work: `"[word](/wˈɜɹd/)"`.

Style 3 only: `{speed 0.88}` changes the pace until the next blank line or `{speed 1}`; put it at the start of a sentence.
Style 3 makes the silences: about 1.1 s after a paragraph, 2 s after a scene. `{pause 0.4}` is added on top. A scene without words, like the card, gets none.

## Scene: `chN.js`

    scene('scene-id', s => { ... });

Canvas 1920x1080; x, y are the centre of an element. **When** (`c` below) is a cue name, `['cue', offset]`,
seconds from the scene start, or `'end'`. `s.start`, `s.end`, and `s.at(c)` are absolute chapter times. For raw GSAP
use `tl.to(e, {...}, s.at(c))`. The engine seeks to any time in any order: no CSS animation, `setTimeout`, `Math.random` or `Date`.

Colours `K`: `msg` orange, `ok` green, `sub` blue, `acc` violet, `warn` yellow, `bad` red, `fg`, `mut` grey, `line`.

### Elements

| Call | Notes |
|---|---|
| `s.title(text, sub)` | top left, shown at once |
| `s.evidence(kind, cite)` | kind: `lab` `code` `docs` `live` `idea` |
| `s.text(str, x, y, {size, color, head, mono, a, weight, html})` | `a: 'l'` makes x the left edge |
| `s.box(label, x, y, w, h, color, {sub, size, ss, dash, mono})` | `sub` = second line, `ss` its size |
| `s.chip(str, x, y, color, {size})` | outlined mono label |
| `s.tag(str, x, y, color, {size})` | filled label |
| `s.el(cls, html, x, y, {w, h, c, css, a, p})` | anything else; `p: s.hud` ignores the camera |
| `s.msg(x, y, label, {c, size, lc})` | envelope with a face; `.face(c, true)` = dead eyes |
| `s.log(x, y, name, note, slots, {sw, h, c})` | strip of slots; `.pos(i)` gives `[x, y]` of a slot |
| `s.term(x, y, w, lines, {size, go, name})` | line = text or `[text, color]`; `go` colours Go-like code |
| `s.clock(x, y, r, color)` | `.run(c, seconds, from, to, format)`, several runs allowed |
| `s.predict(q1, q2, c, countCue, seconds)` | question panel at the bottom; keep y above 760 free |
| `s.wire([[x, y], ...], c, {color, dash, noarrow, arc, d})` | draws itself; solid wires get a dot that shows direction |
| `s.tick(x, y, c, {no, size})` | check mark, or a cross with `no: 1` |

Terminal lines are hidden until `.type(i, c, seconds)` or `.out(i, c)`; pass `{shown: 1}` for code that is there at once.
`.hl(i, c, n)` highlights n lines and dims the others, `.unhl(c)` clears it.

### Style 3: shapes, carrying, cards

| Call | Notes |
|---|---|
| `s.server(label, x, y, w, h, color, {sub, size, ss})` | rack; also `s.worker` (robot, `.face(c, true)` = dead), `s.browser`, `s.db`. Behave like `box`: `color`, `shake`, `dim`, `pulse` |
| `s.keep('job', e)` | in the old scene: this element goes on into the next one; it must still be visible at the scene's end |
| `s.carry('job', e2, {d, quiet})` | in the next scene: `e2` starts where the kept element was and glides to its own x, y. Do not `show` it, do not move it before `d` (0.8 s) is over. Centred elements only. Keeps itself for the following scene |
| `chapterCard()` | first scene of a chapter; the script starts with `# card` and `{pause 2}`. Keeps the traveller as `'job'` |

### Motion

| Call | Effect |
|---|---|
| `s.show(e, c, 'up' / 'down' / 'left' / 'right' / 'pop' / 'fade')` | hidden before, then appears; arrays are staggered |
| `s.hide(e, c)`, `s.dim(e, c, opacity)` | |
| `s.to(e, c, {x, y, scale}, seconds)` | |
| `s.fly(e, c, [[x, y], ...], seconds, {arc, from, quiet})` | travel; `arc` needs `from: [x, y]` |
| `s.pulse(e, c, scale)`, `s.shake(e, c)`, `s.color(e, c, color)` | attention, failure, change of state |
| `s.die(e, c)`, `s.poof(e, c)` | falls with dead eyes; dissolves |
| `s.look(c, x, y, scale, seconds)` | manual camera; switches off automatic framing for the scene |
| `s.fn(c, seconds, (p, sec) => ...)` | your own function of progress 0..1, for counters |
| `s.sfx(name, c, gain)` | `pop` `thud` `ding` `no` `beat` `whoosh` |

To make an element appear exactly where it starts to travel:

    const m = s.msg(260, 380, 'job'); gsap.set(m, {autoAlpha: 0});
    tl.to(m, {autoAlpha: 1, duration: .1}, s.at('go')); s.fly(m, ['go', .1], [[960, 380]], 1);

Do not name a property `slot` on an element: the browser already uses it.

## Map: `map.js`

    window.MAP = {title: 'Caching, the map',
      layers: [{name: 'reading', note: 'get an answer faster', color: 'sub', ideas: ['hit', 'miss']}],
      ends: [['client', 'l', 0], ['database', 'r', 0]]};      // name, side, row

For style 3 add to `MAP`: `style: 3`, `chapters: [{title, color}]` (index = chapter number, color = a name from `K`) and
`traveller: (s, x, y) => element`, the travelling object for the chapter cards.

2-4 layers, top to bottom. Ideas are numbered in layer order; set `first` on a layer when the learning order differs.

- `mapStop('scene-id', learnedBefore, learnedNow, nextLayerIndexes)`: whole scene; needs the cues `tick` and `next`.
- `const m = ideaMap(s)` inside a scene: `m.learned(names, c)`, `m.focus(c, layerIndexes, endNames)`, `m.all(c)`, `m.chips[name]`, `m.ends[name]`, `m.P[layerIndex]`. Good for walking one real request through all ideas with `s.look`.

## Easy mistakes
- `s.to(e, cue, {x})` takes the absolute x. With 0 the element leaves the screen.
- `term.hl()` before `.out()` shows lines that should still be hidden.
- An empty next-list in `mapStop` dims the whole map; give all layer indexes instead.
- `s.pulse` resets the scale to 1. Do not name a cue `end`: it means the end of the scene.
- After a change in `say.json`, make the speech of the affected chapters again.
