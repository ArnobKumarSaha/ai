"""python check.py stills <videoDir> ch0 ... : moving share and still stretches of 7 s or more, with what is said there
python check.py speech <videoDir> ch0 ... : transcribe the voice and list differences from the script"""
import difflib, json, re, subprocess, sys
from pathlib import Path
import numpy as np
mode, B = sys.argv[1], Path(sys.argv[2]) / 'build'
def pcm(*a): return subprocess.run(['ffmpeg', '-v', 'error', '-threads', '4', *map(str, a), '-'], capture_output=True, check=True).stdout
def stills(c):
    a = np.frombuffer(pcm('-i', B / f'{c}.video.mp4', '-vf', 'fps=5,scale=320:180,format=gray', '-f', 'rawvideo'), np.uint8).reshape(-1, 180, 320).astype(np.int16)
    m = (np.abs(np.diff(a, axis=0)) > 12).mean(axis=(1, 2)) > .0005; J = json.loads((B / f'{c}.json').read_text()); r = 0; print(c, f'moving {m.mean():.0%}')
    for i, x in enumerate([*m, True]):
        if not x: r += 1; continue
        if r >= 35:
            t = (i - r) / 5; sc = [q for q in J['scenes'] if q['start'] <= t + .5][-1]['id']; said = ' '.join(z[2] for z in J['sents'] if z[1] > t and z[0] < i / 5); print(f'  still {r / 5:.1f}s at {t:.1f} [{sc}] {said[:160]}')
        r = 0
def speech(c):
    from faster_whisper import WhisperModel
    a = np.frombuffer(pcm('-i', B / f'{c}.wav', '-ac', 1, '-ar', 16000, '-f', 's16le'), np.int16).astype(np.float32) / 32768
    n = lambda s: re.sub(r"[^a-z0-9' ]", ' ', s.lower()).split(); want = n(' '.join(z[2] for z in json.loads((B / f'{c}.json').read_text())['sents']))
    got = n(' '.join(s.text for s in WhisperModel('base.en', compute_type='int8', cpu_threads=4).transcribe(a, beam_size=1, vad_filter=True)[0]))
    d = [f"{' '.join(want[i:j])} => {' '.join(got[k:l])}" for op, i, j, k, l in difflib.SequenceMatcher(None, want, got, False).get_opcodes() if op != 'equal']; print(c, f'{len(d)} differences:', ' | '.join(d))
for c in sys.argv[3:]: {'stills': stills, 'speech': speech}[mode](c)
