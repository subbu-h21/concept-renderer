#!/usr/bin/env node
// Make a scene's narration clips with Kokoro (local TTS): one clip per step from scenes/<id>/narration.json.
//
//   node tools/voice.mjs <sceneId> [voice=af_heart] [speed=1]
//
// Kokoro is not an npm dependency of this project. It needs:
//   - a Python with kokoro-onnx installed            (pip install kokoro-onnx)
//   - a folder with kokoro-v1.0.onnx and voices-v1.0.bin (from the kokoro-onnx releases on GitHub)
// Tell this script where they are, in this order of preference:
//   1. environment variables CR_KOKORO_PY (python executable) and CR_KOKORO_MODELS (model folder)
//   2. voice.config.json in the project root (not committed): { "python": "...", "models": "..." }
//   3. defaults: `python` on PATH, models in ./models/kokoro
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const [id, voice = 'af_heart', speed = '1'] = process.argv.slice(2);
if (!id || !existsSync(join(ROOT, 'scenes', id, 'narration.json'))) {
  console.error('usage: node tools/voice.mjs <sceneId> [voice] [speed]   (needs scenes/<id>/narration.json)');
  process.exit(2);
}
let cfg = {};
const cfgPath = join(ROOT, 'voice.config.json');
if (existsSync(cfgPath)) {
  try {
    cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
  } catch (e) {
    console.error(`voice.config.json is not valid JSON: ${e.message}`);
    process.exit(2);
  }
}
const py = process.env.CR_KOKORO_PY ?? cfg.python ?? 'python';
const models = process.env.CR_KOKORO_MODELS ?? cfg.models ?? join(ROOT, 'models', 'kokoro');
if (!existsSync(join(models, 'kokoro-v1.0.onnx')) || !existsSync(join(models, 'voices-v1.0.bin'))) {
  console.error(`Kokoro model files not found in ${models}.\nPut kokoro-v1.0.onnx and voices-v1.0.bin there, or set CR_KOKORO_MODELS (see the README, "Narration").`);
  process.exit(2);
}
const r = spawnSync(py, [join(ROOT, 'tools', 'voice.py'), id, voice, speed], {
  stdio: 'inherit',
  env: { ...process.env, CR_KOKORO_MODELS: models, PYTHONIOENCODING: 'utf-8' },
});
if (r.error) console.error(`Could not run ${py}: ${r.error.message}`);
process.exit(r.status ?? 1);
