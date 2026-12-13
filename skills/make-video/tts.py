import json, re, sys
import numpy as np
import soundfile as sf
from kokoro import KPipeline

SAY = {r"\bkubectl\b": "kube control", r"\bUUIDs?\b": "U U I D", r"\bNATS\b": "nats", r"\bSET N X\b": "set N X",
       r"\bplatform API\b": "platform A P I", r"\bDB\b": "database", r"\b429\b": "four twenty nine"}


def speakable(s):
    for k, v in SAY.items():
        s = re.sub(k, v, s)
    return s


def main(jobs_path, voice, speed):
    pipe = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M")
    for job in json.load(open(jobs_path)):
        chunks = [a.numpy() if hasattr(a, "numpy") else a for _, _, a in pipe(speakable(job["text"]), voice=voice, speed=speed)]
        gap = np.zeros(int(24000 * 0.25), dtype=np.float32)
        audio = np.concatenate([np.concatenate([c, gap]) for c in chunks])
        sf.write(job["out"], audio, 24000)
        print("tts", job["out"], flush=True)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], float(sys.argv[3]))
