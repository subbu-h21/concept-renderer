#!/usr/bin/env node
// Make a scene's narration clips with Kokoro (local TTS): one clip per step from scenes/<id>/narration.json.
//
//   node tools/voice.mjs <sceneId> [voice=af_heart] [speed=1]
//
// Kokoro is not a dependency of this project. Point it at an existing install:
//   CR_KOKORO_PY      a python.exe that has kokoro_onnx installed
//   CR_KOKORO_MODELS  a folder with kokoro-v1.0.onnx and voices-v1.0.bin
// (defaults: the install in D:\code_files\control computer).
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const [id, voice = 'af_heart', speed = '1'] = process.argv.slice(2);
if (!id || !existsSync(join(ROOT, 'scenes', id, 'narration.json'))) {
  console.error('usage: node tools/voice.mjs <sceneId> [voice] [speed]   (needs scenes/<id>/narration.json)');
  process.exit(2);
}
const py = process.env.CR_KOKORO_PY ?? 'D:/code_files/control computer/.venv/Scripts/python.exe';
const models = process.env.CR_KOKORO_MODELS ?? 'D:/code_files/control computer/models/kokoro';
const r = spawnSync(py, [join(ROOT, 'tools', 'voice.py'), id, voice, speed], {
  stdio: 'inherit',
  env: { ...process.env, CR_KOKORO_MODELS: models, PYTHONIOENCODING: 'utf-8' },
});
process.exit(r.status ?? 1);
