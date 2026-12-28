"""python tts.py <videoDir> ch0 [ch1 ...] : speech + word times. Writes build/chN.wav and build/chN.json.
Pronunciations: <videoDir>/say.json, {"written word": "how to say it"}.

Script syntax:  '# scene-id' starts a scene, '{cue}' marks the next word, '{pause 1.5}' is silence, blank line = paragraph.
'{speed 0.88}' changes the pace until the next blank line or {speed 1}. Style 3 (map.js): about 1.1 s of silence after a paragraph, 2 s after a scene; a pause comes on top.
"""
import hashlib, json, os, re, sys
import numpy as np, soundfile as sf

SR, VOICE, SPEED = 24000, os.environ.get("VOICE", "am_michael"), float(os.environ.get("SPEED", "0.97"))
V3 = False
# style 3 silences, heard about 0.17 s longer: they tell the viewer what was important. The picture stays.
IDEA, SCENE, LEAD, EXTRA = .95, 1.7, .35, .6
CACHE = os.path.expanduser("~/.cache/ace-anim-tts"); os.makedirs(CACHE, exist_ok=True)
SAY = {}
_pipe = None


def pipe():
    global _pipe
    if _pipe is None:
        import torch; torch.set_num_threads(5)
        from kokoro import KPipeline
        _pipe = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M")
    return _pipe


def spoken(word):
    m = re.match(r"^([\"'(]*)(.*?)([\"').,:;?!]*)$", word)
    pre, core, post = m.groups()
    return pre + SAY.get(core.lower(), core) + post


def edges(a, times, end):
    """Cut the silence the voice model adds around a part."""
    loud = np.flatnonzero(np.abs(a) > .012)
    if not len(loud): return a, times, end
    i, j = max(0, loud[0] - int(.05 * SR)), min(len(a), loud[-1] + int(.12 * SR)); n = (j - i) / SR
    return a[i:j], [min(n, max(0., x - i / SR)) for x in times], min(n, max(0., end - i / SR))


def synth(words, speed):
    say, spans, plain = [], [], 0
    for w in words:
        s = spoken(w); vis = re.sub(r"\[([^\]]+)\]\(/[^)]*/\)", r"\1", s)
        spans.append(plain); plain += len(vis) + 1; say.append(s)
    text = " ".join(say)
    key = os.path.join(CACHE, hashlib.sha1(f"{VOICE}|{speed}|{text}".encode()).hexdigest())
    if not os.path.exists(key + ".json"):
        vis = re.sub(r"\[([^\]]+)\]\(/[^)]*/\)", r"\1", text)
        audio, toks, off, pos = [], [], 0.0, 0
        for r in pipe()(text, voice=VOICE, speed=speed):
            a = r.audio.numpy()
            for k in r.tokens:
                i = vis.find(k.text, pos)
                if i < 0: continue
                pos = i + len(k.text)
                if k.start_ts is not None: toks.append((i, off + k.start_ts, off + (k.end_ts or k.start_ts)))
            audio.append(a); off += len(a) / SR
        sf.write(key + ".wav", np.concatenate(audio), SR); json.dump(toks, open(key + ".json", "w"))
    a, _ = sf.read(key + ".wav", dtype="float32"); toks = json.load(open(key + ".json"))
    times = []
    for p in spans:
        c = [t for t in toks if t[0] >= p]
        times.append(c[0][1] if c else toks[-1][2])
    return edges(a, times, toks[-1][2]) if V3 else (a, times, toks[-1][2])


def main(src, out):
    scenes, cur = [], None
    for line in open(src).read().split("\n"):
        if line.startswith("# "): cur = [line[2:].strip(), ""]; scenes.append(cur)
        elif cur: cur[1] += line + "\n"
    audio, t, res, sents = [], 0.0, [], []

    def sil(d):
        nonlocal t
        n = int(d * SR); audio.append(np.zeros(n, "float32")); t += n / SR
    for sid, body in scenes:
        sc = {"id": sid, "start": t, "cues": {}}; pend = []
        if V3: body = body.rstrip()  # else the pause after a paragraph adds to the one after the scene
        spoken_scene = bool(re.sub(r"\{[^}]*\}", "", body).strip()); sil((LEAD if spoken_scene else .2) if V3 else 0.5); speed, glue = SPEED, False
        for part in re.split(r"(\{pause [\d.]+\}|\{speed [\d.]+\}|\n\s*\n)", body):
            if part is None: continue
            if m := re.match(r"\{pause ([\d.]+)\}", part): sil(float(m[1]) + (EXTRA if V3 and glue else 0)); glue = False; continue
            if m := re.match(r"\{speed ([\d.]+)\}", part): speed = round(SPEED * float(m[1]), 3); continue
            if not part.strip():
                if V3:
                    if "\n" in part[1:] or part == "\n\n": speed = SPEED
                    if glue: sil(IDEA); glue = False
                elif audio: sil(0.12)
                continue
            words, cues = [], []
            for tk in re.findall(r"\{[\w-]+\}|[^\s{]+", part):
                if tk[0] == "{": cues.append((tk[1:-1], len(words)))
                else: words.append(tk)
            if not words:
                for c, _ in cues: sc["cues"][c] = t
                continue
            if V3 and glue: sil(0.25)
            a, times, end = synth(words, speed); glue = True
            for c, i in cues:
                assert c not in sc["cues"], f"cue twice: {sid}/{c}"
                sc["cues"][c] = t + (times[i] if i < len(words) else end)
            s0 = 0
            for i, w in enumerate(words):
                if re.search(r"[.?!:][\"']?$", w) or i == len(words) - 1 or (i - s0 >= 13 and w.endswith(",")):
                    sents.append([t + times[s0], t + (times[i + 1] if i + 1 < len(words) else end), " ".join(words[s0:i + 1])]); s0 = i + 1
            audio.append(a); t += len(a) / SR
        sil((SCENE if spoken_scene else .3) if V3 else 0.35); sc["end"] = t; res.append(sc)
    sf.write(out + ".wav", np.concatenate(audio), SR)
    json.dump({"dur": t, "scenes": res, "sents": sents}, open(out + ".json", "w"), indent=1)
    print(f"{src}: {t:.1f}s, {len(res)} scenes")


V = os.path.abspath(sys.argv[1]); os.makedirs(V + "/build", exist_ok=True)
if os.path.exists(V + "/say.json"): SAY.update({k.lower(): v for k, v in json.load(open(V + "/say.json")).items()})
V3 = os.path.exists(V + "/map.js") and bool(re.search(r"\bstyle:\s*3\b", open(V + "/map.js").read()))
for a in sys.argv[2:]: main(f"{V}/{a}.txt", f"{V}/build/{a}")
