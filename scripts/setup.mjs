// Prepara la copia local de MediaPipe (la app no depende de ningún CDN) y los hooks de git.
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, stat, writeFile } from 'node:fs/promises';

const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const OUT = 'public/mediapipe';

await mkdir(OUT, { recursive: true });
for (const file of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) {
  await copyFile(`node_modules/@mediapipe/tasks-vision/wasm/${file}`, `${OUT}/${file}`);
}

const model = `${OUT}/pose_landmarker_lite.task`;
if (!(await stat(model).catch(() => null))) {
  const response = await fetch(MODEL_URL);
  if (!response.ok) throw new Error(`No se pudo descargar el modelo: HTTP ${response.status}`);
  await writeFile(model, Buffer.from(await response.arrayBuffer()));
}

if (await stat('.git').catch(() => null)) {
  execFileSync('git', ['config', '--local', 'core.hooksPath', '.githooks']);
}
console.log('Listo: MediaPipe en public/mediapipe');
