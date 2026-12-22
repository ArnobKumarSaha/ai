import json, os, re, subprocess, textwrap
from xml.sax.saxutils import escape

W, H = 1920, 1080
BG, FG, MUTED, ACC, GOOD, BAD, BLUE = "#0f172a", "#f1f5f9", "#94a3b8", "#f59e0b", "#22c55e", "#ef4444", "#38bdf8"
SANS, MONO = "Helvetica Neue", "Menlo"
KVENV = os.path.expanduser("~/.local/share/kokoro-venv/bin/python")
TTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "tts.py")


def text(x, y, s, size=40, color=FG, weight="normal", anchor="start", font=SANS):
    return f'<text x="{x}" y="{y}" font-family="{font}" font-size="{size}" fill="{color}" font-weight="{weight}" text-anchor="{anchor}">{escape(s)}</text>'


def box(x, y, w, h, label, color=BLUE, size=36, fill="#1e293b", sub=None):
    s = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="18" fill="{fill}" stroke="{color}" stroke-width="4"/>'
    cy = y + h / 2 + size / 3 - (size * 0.4 if sub else 0)
    s += text(x + w / 2, cy, label, size, FG, "bold", "middle")
    if sub:
        s += text(x + w / 2, cy + size * 1.1, sub, int(size * 0.7), MUTED, "normal", "middle")
    return s


def arrow(x1, y1, x2, y2, label="", color=FG, size=30, dash=False, lx=None, ly=None):
    d = ' stroke-dasharray="14 10"' if dash else ""
    s = f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{color}" stroke-width="5" marker-end="url(#ah)"{d}/>'
    if label:
        s += text(lx if lx is not None else (x1 + x2) / 2, ly if ly is not None else (y1 + y2) / 2 - 16, label, size, color, "normal", "middle")
    return s


def bullets(items, x=140, y=300, size=44, width=62, gap=1.55):
    out = []
    for it in items:
        it, color = it if isinstance(it, tuple) else (it, FG)
        out.append(f'<circle cx="{x - 40}" cy="{y - size * 0.35}" r="10" fill="{ACC}"/>')
        for ln in textwrap.wrap(it, width):
            out.append(text(x, y, ln, size, color))
            y += size * 1.25
        y += size * (gap - 1.25)
    return "".join(out)


def code(lines, x=140, y=300, size=34, w=1640):
    h = len(lines) * size * 1.45 + 60
    s = f'<rect x="{x - 30}" y="{y - size - 20}" width="{w}" height="{h}" rx="16" fill="#020617" stroke="#334155" stroke-width="3"/>'
    for ln in lines:
        ln, color = ln if isinstance(ln, tuple) else (ln, FG)
        s += f'<text x="{x}" y="{y}" font-family="{MONO}" font-size="{size}" fill="{color}" xml:space="preserve">{escape(ln)}</text>'
        y += size * 1.45
    return s


def frame(idx, total, section, title, body, footer):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="context-stroke"/></marker></defs>
<rect width="{W}" height="{H}" fill="{BG}"/>
<rect width="{W * (idx + 1) / total}" height="10" fill="{ACC}"/>
{text(100, 90, section.upper(), 28, ACC, "bold")}
{text(100, 175, title, 66, FG, "bold")}
<line x1="100" y1="210" x2="1820" y2="210" stroke="#334155" stroke-width="3"/>
{body}
{text(1820, 1045, f"{idx + 1} / {total}", 26, MUTED, "normal", "end")}
{text(100, 1045, footer, 26, MUTED)}
</svg>'''


def sentences(s):
    return [x for x in re.split(r"(?<=[.?!])\s+", " ".join(s.split())) if x]


def _dur(p):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p]).strip())


def _ts(t):
    h, r = divmod(t, 3600); m, s = divmod(r, 60)
    return f"{int(h):02}:{int(m):02}:{int(s):02},{int((s % 1) * 1000):03}"


def render(slides, out_dir, name, footer, voice="af_heart", speed=1.0, hold=1.5, min_words=30, max_words=130):
    """slides: list of (section, title, svg_body, narration)."""
    bad = [(i + 1, len(n.split())) for i, (_, _, _, n) in enumerate(slides) if not min_words <= len(n.split()) <= max_words]
    if bad:
        raise SystemExit(f"narration outside {min_words}-{max_words} words on slides (slide, words): {bad}")
    work = os.path.join(out_dir, f".build-{name}"); os.makedirs(work, exist_ok=True)
    total = len(slides)
    jobs = [{"text": " ".join(n.split()), "out": os.path.join(work, f"s{i:02}.wav")} for i, (_, _, _, n) in enumerate(slides)]
    jp = os.path.join(work, "jobs.json"); json.dump(jobs, open(jp, "w"))
    subprocess.run([KVENV, "-I", TTS, jp, voice, str(speed)], check=True)
    imgs, wavs, srt, t0, n = [], [], [], 0.0, 1
    for i, (sec, title, body, narr) in enumerate(slides):
        svg, png, wav, padded = (os.path.join(work, f"s{i:02}{e}") for e in (".svg", ".png", ".wav", "-pad.wav"))
        open(svg, "w").write(frame(i, total, sec, title, body, footer))
        subprocess.run(["rsvg-convert", "-w", str(W), "-h", str(H), "-o", png, svg], check=True)
        a = _dur(wav); seg = round(0.4 + a + hold, 3)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-af", "adelay=400:all=1,apad",
                        "-t", f"{seg:.3f}", "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", padded], check=True)
        imgs.append((png, seg)); wavs.append(padded)
        sents = sentences(narr); chars = sum(map(len, sents)); t = t0 + 0.4
        for s in sents:
            dt = a * len(s) / chars
            for part in textwrap.wrap(s, 90):
                pd = dt * len(part) / len(s)
                srt.append(f"{n}\n{_ts(t)} --> {_ts(t + pd)}\n{part}\n"); n += 1; t += pd
        t0 += seg
    il = os.path.join(work, "images.txt")
    open(il, "w").write("".join(f"file '{p}'\nduration {d}\n" for p, d in imgs) + f"file '{imgs[-1][0]}'\n")
    al = os.path.join(work, "audio.txt"); open(al, "w").write("".join(f"file '{p}'\n" for p in wavs))
    audio = os.path.join(work, "narration.wav")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", al, "-c", "copy", audio], check=True)
    srtp = os.path.join(out_dir, f"{name}.srt"); open(srtp, "w").write("\n".join(srt))
    final = os.path.join(out_dir, f"{name}.mp4")
    # single encode, Main profile, no B-frames, 1s GOP, no embedded subtitle track (.srt sidecar):
    # stream-copy concat and High+B-frames+mov_text both stalled the user's player mid-video
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", il, "-i", audio,
                    # trim in the filter, not -t: output -t ended the video ~4s before the audio on a 13 min render
                    "-map", "0:v", "-map", "1:a", "-vf", f"fps=24,trim=duration={t0:.3f},setpts=PTS-STARTPTS",
                    "-fps_mode", "cfr", "-r", "24", "-c:v", "libx264", "-profile:v", "main",
                    "-level", "4.0", "-bf", "0", "-g", "24", "-keyint_min", "24", "-sc_threshold", "0", "-crf", "20",
                    "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", final], check=True)
    vd = float(subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=duration", "-of", "csv=p=0", final]).strip())
    sil = subprocess.run(["ffmpeg", "-hide_banner", "-i", final, "-af", f"silencedetect=n=-45dB:d={hold + 3}", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    gaps = re.findall(r"silence_start: ([\d.]+)", sil)
    if abs(vd - t0) > 1 or gaps:
        raise SystemExit(f"bad output: video {vd:.1f}s vs audio {t0:.1f}s, long silences at {gaps}")
    sheet = os.path.join(work, "contact.png")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-pattern_type", "glob", "-i", os.path.join(work, "s*.png"),
                    "-vf", "scale=960:-1,tile=4x6", "-frames:v", "1", sheet], check=True)
    words = sum(len(n.split()) for _, _, _, n in slides)
    print(json.dumps({"file": final, "slides": total, "words": words, "minutes": round(t0 / 60, 1), "contact_sheet": sheet}))
