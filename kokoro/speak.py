"""Speaks text from stdin with Kokoro, offline.

Usage: python speak.py [voice] [speed]
Text is split into sentence groups; the next group is generated while the
current one plays, so speech starts quickly. Killing the process stops it.
"""
import io
import os
import queue
import re
import sys
import threading
import wave
import winsound

import numpy as np
from kokoro_onnx import Kokoro

HERE = os.path.dirname(os.path.abspath(__file__))
voice = sys.argv[1] if len(sys.argv) > 1 else "af_heart"
speed = float(sys.argv[2]) if len(sys.argv) > 2 else 1.0
speed = max(0.5, min(2.5, speed))

text = sys.stdin.buffer.read().decode("utf-8", "replace").strip()
if not text:
    sys.exit(0)

# Group sentences into chunks of about 300 characters.
sentences = re.split(r"(?<=[.!?;:])\s+", text)
chunks, cur = [], ""
for s in sentences:
    if cur and len(cur) + len(s) > 300:
        chunks.append(cur)
        cur = s
    else:
        cur = f"{cur} {s}".strip()
if cur:
    chunks.append(cur)

kokoro = Kokoro(os.path.join(HERE, "kokoro-v1.0.int8.onnx"), os.path.join(HERE, "voices-v1.0.bin"))


def to_wav(samples: np.ndarray, rate: int) -> bytes:
    pcm = (np.clip(samples, -1, 1) * 32767).astype("<i2").tobytes()
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(pcm)
    return buf.getvalue()


ready: "queue.Queue[bytes | None]" = queue.Queue(maxsize=2)


def produce() -> None:
    for chunk in chunks:
        samples, rate = kokoro.create(chunk, voice=voice, speed=speed, lang="en-us")
        ready.put(to_wav(samples, rate))
    ready.put(None)


threading.Thread(target=produce, daemon=True).start()
while (wav := ready.get()) is not None:
    winsound.PlaySound(wav, winsound.SND_MEMORY)
