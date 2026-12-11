# Narration for a scene: one voice clip per step, made locally with Kokoro (kokoro-onnx).
#
#   <python with kokoro_onnx> tools/voice.py <sceneId> [voice=af_heart] [speed=1.0]
#
# Reads scenes/<id>/narration.json ({"steps": ["text for step 1", "text for step 2", ...]}, "" = silent step)
# and writes scenes/<id>/voice/step-NN.wav plus scenes/<id>/voice/index.json (durations in seconds),
# which the player uses to play each step's line and to give the step enough time.
#
# Kokoro isn't a dependency of this project: point CR_KOKORO_MODELS at a folder holding kokoro-v1.0.onnx and
# voices-v1.0.bin, and run this with a Python that has kokoro_onnx installed (tools/voice.mjs does both).
import json
import os
import sys
import wave
from pathlib import Path

import numpy as np
from kokoro_onnx import Kokoro

ROOT = Path(__file__).resolve().parents[1]
args = sys.argv[1:]
if not args:
    sys.exit("usage: voice.py <sceneId> [voice] [speed]")
scene = ROOT / "scenes" / args[0]
voice = args[1] if len(args) > 1 else "af_heart"
speed = float(args[2]) if len(args) > 2 else 1.0
models = Path(os.environ.get("CR_KOKORO_MODELS", ""))
spec = json.loads((scene / "narration.json").read_text(encoding="utf-8"))

tts = Kokoro(str(models / "kokoro-v1.0.onnx"), str(models / "voices-v1.0.bin"))
out = scene / "voice"
out.mkdir(exist_ok=True)
index = {"voice": voice, "speed": speed, "steps": []}
for i, text in enumerate(spec["steps"]):
    path = out / f"step-{i + 1:02d}.wav"
    if not text.strip():
        if path.exists():
            path.unlink()
        index["steps"].append(None)
        continue
    samples, rate = tts.create(text, voice=voice, speed=speed, lang="en-us")
    pcm = (np.clip(samples, -1, 1) * 32767).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(pcm.tobytes())
    secs = len(samples) / rate
    index["steps"].append({"file": path.name, "seconds": round(secs, 2), "text": text})
    print(f"step {i + 1}: {secs:.1f}s")
(out / "index.json").write_text(json.dumps(index, indent=2), encoding="utf-8")
print(f"wrote {out}")
