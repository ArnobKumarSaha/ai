"""python heavy.py <command ...>: run a heavy command (speech, render, build), at most SLOTS (default 3) at a time on this machine."""
import fcntl, os, subprocess, sys, time
slots = int(os.environ.get("SLOTS", "3"))
files = [open(f"/tmp/explainer-heavy-{os.getuid()}-{i}.lock", "w") for i in range(slots)]
while True:
    for f in files:
        try:
            fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            continue
        sys.exit(subprocess.run(sys.argv[1:]).returncode)
    time.sleep(.5)
