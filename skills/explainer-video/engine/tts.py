"""python tts.py <videoDir> ch0 [ch1 ...] : speech + word times. Writes build/chN.wav and build/chN.json.
Pronunciations: <videoDir>/say.json, {"written word": "how to say it"}.

Script syntax:  '# scene-id' starts a scene, '{cue}' marks the next word, '{pause 1.5}' is silence, blank line = paragraph.
"""
import hashlib, json, os, re, sys
import numpy as np, soundfile as sf

SR, VOICE, SPEED = 24000, os.environ.get("VOICE", "am_michael"), float(os.environ.get("SPEED", "0.97"))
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


def synth(words):
    say, spans, plain = [], [], 0
    for w in words:
        s = spoken(w); vis = re.sub(r"\[([^\]]+)\]\(/[^)]*/\)", r"\1", s)
        spans.append(plain); plain += len(vis) + 1; say.append(s)
    text = " ".join(say)
    key = os.path.join(CACHE, hashlib.sha1(f"{VOICE}|{SPEED}|{text}".encode()).hexdigest())
    if not os.path.exists(key + ".json"):
        vis = re.sub(r"\[([^\]]+)\]\(/[^)]*/\)", r"\1", text)
        audio, toks, off, pos = [], [], 0.0, 0
        for r in pipe()(text, voice=VOICE, speed=SPEED):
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
    return a, times, toks[-1][2]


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
        sil(0.5)
        for part in re.split(r"(\{pause [\d.]+\}|\n\s*\n)", body):
            if part is None: continue
            if m := re.match(r"\{pause ([\d.]+)\}", part): sil(float(m[1])); continue
            if not part.strip():
                if audio: sil(0.12)
                continue
            words, cues = [], []
            for tk in re.findall(r"\{[\w-]+\}|[^\s{]+", part):
                if tk[0] == "{": cues.append((tk[1:-1], len(words)))
                else: words.append(tk)
            if not words:
                for c, _ in cues: sc["cues"][c] = t
                continue
            a, times, end = synth(words)
            for c, i in cues:
                assert c not in sc["cues"], f"cue twice: {sid}/{c}"
                sc["cues"][c] = t + (times[i] if i < len(words) else end)
            s0 = 0
            for i, w in enumerate(words):
                if re.search(r"[.?!:][\"']?$", w) or i == len(words) - 1 or (i - s0 >= 13 and w.endswith(",")):
                    sents.append([t + times[s0], t + (times[i + 1] if i + 1 < len(words) else end), " ".join(words[s0:i + 1])]); s0 = i + 1
            audio.append(a); t += len(a) / SR
        sil(0.35); sc["end"] = t; res.append(sc)
    sf.write(out + ".wav", np.concatenate(audio), SR)
    json.dump({"dur": t, "scenes": res, "sents": sents}, open(out + ".json", "w"), indent=1)
    print(f"{src}: {t:.1f}s, {len(res)} scenes")


V = os.path.abspath(sys.argv[1]); os.makedirs(V + "/build", exist_ok=True)
if os.path.exists(V + "/say.json"): SAY.update({k.lower(): v for k, v in json.load(open(V + "/say.json")).items()})
for a in sys.argv[2:]: main(f"{V}/{a}.txt", f"{V}/build/{a}")
