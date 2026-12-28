"""python mix.py <videoDir> <out.mp4>: voice + effects per chapter, then one file with subtitles."""
import json, subprocess, sys
from pathlib import Path
import numpy as np, soundfile as sf
V, OUT = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve(); B, SR = V / 'build', 48000
rng = np.random.default_rng(7)
def run(*a, **k): return subprocess.run([str(x) for x in a], check=True, **k)
def env(d, a=.004, k=6.): t = np.arange(int(d * SR)) / SR; return t, np.minimum(t / a, 1) * np.exp(-k * t / d)
def tone(f, d, k=6., f2=None): t, e = env(d, k=k); fr = f if f2 is None else np.linspace(f, f2, len(t)); return np.sin(2 * np.pi * np.cumsum(np.broadcast_to(fr, t.shape)) / SR) * e
def soft(x, n): return np.convolve(x, np.ones(n) / n, 'same')
def mk(name, g):
    if name == 'pop': return tone(420, .09, f2=680) * .10 * g
    if name == 'thud': return tone(130, .28, f2=55) * .32 * g
    if name == 'ding':
        x = np.zeros(int(.9 * SR)); 
        for f, o, a in ((880, 0, .07), (1320, .07, .05)): y = tone(f, .75, 7) * a; i = int(o * SR); x[i:i + len(y)] += y
        return x * g
    if name == 'no': return np.concatenate([tone(196, .12, 3), tone(147, .24, 5)]) * .13 * g
    if name == 'beat': return tone(90, .14, f2=60) * .22 * g
    if name == 'whoosh':
        n = int(.45 * SR); return soft(rng.normal(size=n), 28) * np.sin(np.linspace(0, np.pi, n)) ** 2 * .16 * g
    if name == 'sting':
        x = np.zeros(int(3.4 * SR)); t = np.arange(len(x)) / SR
        for f, o, a in ((130.81, 0, .030), (196, .0, .026), (261.63, .22, .024), (329.63, .44, .022), (392, .66, .020), (493.88, .88, .013)):
            u = np.clip(t - o, 0, None); x += a * (np.sin(2 * np.pi * f * u) + .35 * np.sin(4 * np.pi * f * u) * np.exp(-3 * u)) * np.minimum(u / .05, 1) * np.exp(-1.1 * u)
        return x * np.clip((3.4 - t) / 1.2, 0, 1) * g
    if name == 'type':
        x = np.zeros(int((g + .1) * SR)); t = 0.
        while t < g: y = soft(rng.normal(size=int(.018 * SR)), 5) * np.exp(-np.linspace(0, 6, int(.018 * SR))) * .07; i = int(t * SR); x[i:i + len(y)] += y; t += rng.uniform(.045, .085)
        return x
    raise SystemExit('unknown effect ' + name)
def stamp(t): ms = round(t * 1000); return f'{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02},{ms % 1000:03}'
chs = sorted((p.stem.split('.')[0] for p in B.glob('ch*.video.mp4')), key=lambda c: int(c[2:])); off, srt, starts = 0., [], []
for c in chs:
    J = json.loads((B / f'{c}.json').read_text()); vid = B / f'{c}.video.mp4'
    dur = float(run('ffprobe', '-v', 'error', '-show_entries', 'stream=duration', '-of', 'csv=p=0', vid, capture_output=True, text=True).stdout.strip().rstrip(','))
    raw = run('ffmpeg', '-v', 'error', '-i', B / f'{c}.wav', '-ar', SR, '-ac', 1, '-f', 'f32le', '-', capture_output=True).stdout
    x = np.zeros(round(dur * SR)); v = np.frombuffer(raw, np.float32)[:len(x)]; x[:len(v)] += v
    voiced = np.sqrt(np.mean(v[np.abs(v) > .02] ** 2)); fx = np.zeros(len(x))
    last = {}
    for name, t, g in sorted(json.loads((B / f'{c}.sfx.json').read_text()), key=lambda e: e[1]):
        if name != 'type' and t - last.get(name, -9) < .09: continue
        last[name] = t; y = mk(name, g or 1); i = max(0, int(t * SR)); y = y[:max(0, len(x) - i)]; fx[i:i + len(y)] += y
    sf.write(B / f'{c}.mix.wav', np.clip(x + np.clip(fx, -.35, .35) * voiced / .12, -1, 1), SR)
    for i, (a, b, s) in enumerate(J['sents']): srt.append((off + a, off + b, s))
    starts.append((off, c, [(round(off + s['start'], 1), s['id']) for s in J['scenes']])); off += dur
(B / 'v.txt').write_text('\n'.join(f"file '{B}/{c}.video.mp4'" for c in chs)); (B / 'a.txt').write_text('\n'.join(f"file '{B}/{c}.mix.wav'" for c in chs))
def label(c):
    m = B / f'{c}.meta.json'; return (json.loads(m.read_text()) if m.exists() else {}).get('title') or c
ends = [s[0] for s in starts[1:]] + [off]
(B / 'chapters.txt').write_text(';FFMETADATA1\n' + ''.join(f'[CHAPTER]\nTIMEBASE=1/1000\nSTART={round(s[0] * 1000)}\nEND={round(e * 1000)}\ntitle={label(s[1])}\n' for s, e in zip(starts, ends)))
run('ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', 0, '-i', B / 'v.txt', '-f', 'concat', '-safe', 0, '-i', B / 'a.txt', '-i', B / 'chapters.txt', '-map', '0:v', '-map', '1:a', '-map_metadata', 2, '-map_chapters', 2, '-c:v', 'copy', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', SR, '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', OUT)
OUT.with_suffix('.srt').write_text('\n'.join(f'{i + 1}\n{stamp(a)} --> {stamp(b)}\n{s}\n' for i, (a, b, s) in enumerate(srt)))
for t, c, sc in starts: print(c, f'{int(t // 60)}:{t % 60:04.1f}', ' '.join(f'{n}@{int(q // 60)}:{int(q % 60):02}' for q, n in sc))
print('total', f'{int(off // 60)}:{off % 60:04.1f}')
