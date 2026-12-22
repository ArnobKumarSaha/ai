import json, re, sys
import numpy as np
import soundfile as sf
from kokoro import KPipeline

SAY = {r"\bgRPC-Web\b": "G R P C web", r"\bgRPC\b": "G R P C", r"\bprotobuf\b": "proto buff", r"\bProtobuf\b": "Proto buff", r"\bprotoc\b": "proto C", r"\bCORS\b": "cors", r"\bapierr\b": "A P I err", r"\bHTTP/2\b": "H T T P two", r"\bHTTP/1\.1\b": "H T T P one point one", r"\bprotovalidate\b": "proto validate", r"\bconnecthttp\b": "connect H T T P", r"\bkubectl\b": "kube control", r"\bUUIDs?\b": "U U I D", r"\bNATS\b": "nats", r"\bSET N X\b": "set N X",
       r"\bplatform API\b": "platform A P I", r"\bDB\b": "database", r"\b429\b": "four twenty nine",
       r"\bOpenFGA\b": "Open F G A", r"\bpgoutbox\b": "P G outbox", r"\bpgoutput\b": "P G output", r"\bb3\b": "B three",
       r"\bAKP\b": "A K P", r"\bReBAC\b": "ree back", r"\bWAL\b": "wall", r"\bCDC\b": "C D C", r"\bjsonb\b": "JSON B",
       r"\bv1_only\b": "v one only", r"\bv2_only\b": "v two only", r"\bv1\b": "v one", r"\bv2\b": "v two",
       r"\biam\b": "I A M", r"\bac_": "A C ", r"\bauthz\b": "auth Z", r"\bauthn\b": "auth N", r"\bfga\b": "F G A",
       r"\bOCM\b": "O C M", r"\bConnectRPC\b": "Connect R P C", r"\bRPCs?\b": "R P C", r"\bXORM\b": "zorm", r"\bBadgerDB\b": "Badger D B", r"\bCSRF\b": "C surf", r"\bSSO\b": "S S O", r"\bLDAP\b": "L dap", r"\bOAuth2\b": "oh auth two", r"\bKubeDB\b": "kube D B", r"\bkitadapter\b": "kit adapter", r"\bvcluster\b": "V cluster", r"\bCRUD\b": "crud", r"\bACE\b": "ace", r"\bCRs?\b": "C R", r"(\w)_(\w)": r"\1 \2"}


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
