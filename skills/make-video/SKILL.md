---
name: make-video
description: Make a narrated explainer video (MP4, slides + natural voice + subtitles) that teaches a concept. Use when the user asks to "make a video", "explain X as a video", or re-explain a section of a YouTube video they didn't understand.
---

# make-video

## Content
- Source is a YouTube section: get the transcript first (`fetch_transcript`, then `yt-dlp --skip-download --write-auto-subs`). If both fail, say so up front and work from the chapter list. Don't try to get around rate limits.
- Teach with the user's real systems when a kubeconfig or repo is given. Read-only checks only (kubectl get/describe/logs, /jsz, CLI list). Put real names and values on the slides (e.g. `natjobs ack_wait=120s`). Mark anything unverified as unverified, on the slide and in the narration.
- Check doc-based claims (API fields, error names, defaults) against the official docs before rendering.
- Beginner order: each slide builds on the previous one, with one concrete example per concept. Prefer kubectl/helm/Go analogies.
- Every video stands alone: its own intro and summary, no "see the previous video".
- Cite sources on the last slide (docs URL, RFC).

## Style (user preferences)
- **Middle ground: explain, don't read, don't ramble.** Narration walks the viewer through each slide: what it shows, why, what happens next (e.g. trace the timeline, the code path, the failure case). About 60–110 words per slide, never just a one-line teaser. `render()` refuses anything under 30 or over 130 words. Slides stay light: diagram, config or code plus one takeaway line, not paragraphs.
- Natural voice only: Kokoro `af_heart`. Never macOS `say`.
- Length: whatever the user asks for. Otherwise aim for 8–12 min, 15–22 slides.
- 1920×1080, dark theme, progress bar, slide counter, footer with the topic.
- Hold each slide 1.5 s after the narration. Subtitles as a separate .srt only; never embed them in the mp4.

## Pipeline
1. Write `~/Movies/<topic>/videos.py`. Put this skill's folder on `sys.path`, `from render import *`, then define slides as `(section, title, svg_body, narration)` and call `render(slides, out_dir, name, footer)`.
2. TTS runs through `tts.py` in `~/.local/share/kokoro-venv`. If that venv is missing: `python3.12 -m venv` it, then `pip install kokoro soundfile` plus the `en_core_web_sm` 3.8.0 wheel. In `tts.py`'s `SAY` map, rewrite jargon into speakable words (kubectl→"kube control").
3. `render()` encodes once: one audio track and one video track, H.264 Main profile, no B-frames, a keyframe every second, faststart. Don't change these: stream-copy concat, High profile with B-frames, and embedded subtitles froze the user's player. It fails if the video and audio lengths differ or there is a long silence. Read the contact sheet it prints, and grab a few frames at different timestamps to confirm the slides advance.
4. Report the path, duration, and any claims that weren't verified.
