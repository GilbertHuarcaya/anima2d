import './style.css';
import { recordCanvas } from './adapters/exporter';
import { detectPose } from './adapters/poseDetector';
import { PADDING, Renderer } from './adapters/renderer';
import { alphaMask, floodMask, jointsInside, type Mask, maskBounds } from './core/cutout';
import { buildMesh, type Mesh } from './core/mesh';
import { MOTIONS, type Motion } from './core/motions';
import { solve } from './core/rig';
import { BONES, JOINTS, type JointId, type Skeleton, templateSkeleton } from './core/skeleton';
import { bindSkin, deform, type Skin } from './core/skin';

const MAX_SIDE = 1024;
const SVG = 'http://www.w3.org/2000/svg';
const $ = <T extends Element>(selector: string) => document.querySelector(selector) as T;

const canvas = $<HTMLCanvasElement>('#stage');
const overlay = $<SVGSVGElement>('#joints');
const status = $<HTMLElement>('#status');
const fileInput = $<HTMLInputElement>('#file');
const speed = $<HTMLInputElement>('#speed');
const background = $<HTMLInputElement>('#background');
const adjust = $<HTMLButtonElement>('#adjust');
const exportButton = $<HTMLButtonElement>('#export');
const result = $<HTMLElement>('#result');

interface Scene {
  image: ImageData;
  mesh: Mesh;
  skeleton: Skeleton;
  skin: Skin;
  frame: Float32Array;
}

const renderer = new Renderer(canvas);
let scene: Scene | undefined;
let motion: Motion = MOTIONS[0];
let phase = 0;
let last = 0;
let editing = false;
let request = 0;
let resultUrl = '';

const say = (text: string) => {
  status.textContent = text;
};

function draw(now: number): void {
  requestAnimationFrame(draw);
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!scene) return;
  phase = (phase + (elapsed * Number(speed.value)) / motion.duration) % 1;
  const pose = editing ? { bones: {} } : motion.sample(phase);
  deform(scene.mesh.positions, scene.skin.weights, solve(scene.skeleton, pose), scene.frame);
  renderer.draw(scene.frame, background.value);
}

function bind(): void {
  if (!scene) return;
  scene.skin = bindSkin(scene.mesh, scene.skeleton);
  renderer.load(scene.image, scene.mesh, scene.skin.indices);
}

function drawJoints(): void {
  if (!scene) return;
  const { image, skeleton } = scene;
  const [px, py] = [image.width * PADDING, image.height * PADDING];
  overlay.setAttribute('viewBox', `${-px} ${-py} ${canvas.width} ${canvas.height}`);
  overlay.replaceChildren();
  for (const bone of BONES) {
    const line = document.createElementNS(SVG, 'line');
    const [a, b] = [skeleton[bone.from], skeleton[bone.to]];
    for (const [key, value] of Object.entries({ x1: a.x, y1: a.y, x2: b.x, y2: b.y })) {
      line.setAttribute(key, String(value));
    }
    overlay.append(line);
  }
  const radius = Math.max(canvas.width, canvas.height) / 60;
  for (const id of JOINTS) {
    const circle = document.createElementNS(SVG, 'circle');
    circle.setAttribute('cx', String(skeleton[id].x));
    circle.setAttribute('cy', String(skeleton[id].y));
    circle.setAttribute('r', String(radius));
    circle.dataset.joint = id;
    overlay.append(circle);
  }
}

function setEditing(value: boolean): void {
  if (editing && !value) bind();
  editing = value;
  overlay.toggleAttribute('hidden', !value);
  adjust.textContent = value ? 'Listo, animar' : 'Ajustar puntos';
  adjust.setAttribute('aria-pressed', String(value));
  exportButton.disabled = value || !scene;
  if (value) drawJoints();
}

/** Radio táctil en píxeles de pantalla: da 48 px de diámetro, cómodo para el dedo. */
const TOUCH_RADIUS = 24;
let dragged: JointId | undefined;

function pointerPosition(event: PointerEvent): { x: number; y: number; scale: number } | null {
  const matrix = overlay.getScreenCTM();
  if (!matrix) return null;
  const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  return { x, y, scale: matrix.a };
}

overlay.addEventListener('pointerdown', (event) => {
  const point = pointerPosition(event);
  if (!point || !scene) return;
  const { skeleton } = scene;
  const gap = (id: JointId) => Math.hypot(skeleton[id].x - point.x, skeleton[id].y - point.y);
  const nearest = JOINTS.reduce((a, b) => (gap(b) < gap(a) ? b : a));
  if (gap(nearest) * point.scale > TOUCH_RADIUS) return;
  dragged = nearest;
  overlay.setPointerCapture(event.pointerId);
});
overlay.addEventListener('pointermove', (event) => {
  const point = dragged && pointerPosition(event);
  if (!dragged || !scene || !point) return;
  scene.skeleton[dragged] = { x: point.x, y: point.y };
  drawJoints();
});
for (const type of ['pointerup', 'pointercancel'] as const) {
  overlay.addEventListener(type, () => {
    dragged = undefined;
  });
}

async function rasterize(source: Blob): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(source);
  try {
    // <img> y no createImageBitmap: también acepta SVG y respeta la rotación EXIF.
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const target = document.createElement('canvas');
    target.width = Math.round(img.naturalWidth * scale);
    target.height = Math.round(img.naturalHeight * scale);
    target.getContext('2d')?.drawImage(img, 0, 0, target.width, target.height);
    return target;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function open(source: Blob): Promise<void> {
  const current = ++request;
  const stale = () => current !== request;
  say('Preparando la imagen…');
  const picture = await rasterize(source);
  if (stale()) return;
  const { width, height } = picture;
  const context = picture.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('No se pudo leer la imagen');
  const image = context.getImageData(0, 0, width, height);

  say('Buscando la pose… (la primera vez descarga unos 20 MB)');
  const detection = await detectPose(picture).catch((error) => {
    console.warn('Detección no disponible, se usa la plantilla', error);
    return null;
  });
  if (stale()) return;

  const own = alphaMask(image.data, width, height);
  const full: Mask = { data: new Uint8Array(width * height).fill(255), width, height };
  const mask = own ?? floodMask(image.data, width, height) ?? detection?.mask ?? full;
  const bounds = maskBounds(mask);
  if (!bounds) throw new Error('No encontré ningún personaje en la imagen');
  if (!own) for (let i = 0; i < mask.data.length; i++) image.data[i * 4 + 3] = mask.data[i];

  const found = detection !== null && jointsInside(detection.skeleton, mask) >= 0.7;
  const skeleton = found && detection ? detection.skeleton : templateSkeleton(bounds);
  const mesh = buildMesh(mask);
  scene = {
    image,
    mesh,
    skeleton,
    skin: bindSkin(mesh, skeleton),
    frame: new Float32Array(mesh.positions.length),
  };
  bind();
  $<HTMLElement>('#frame').style.aspectRatio = `${canvas.width} / ${canvas.height}`;
  document.body.classList.add('ready');
  adjust.disabled = false;
  setEditing(!found);
  say(
    found
      ? 'Pose detectada. Elige un movimiento.'
      : 'No reconocí la pose: arrastra los puntos a su sitio y pulsa «Listo, animar».',
  );
}

const safely = (task: Promise<void>) =>
  task.catch((error) => {
    console.error(error);
    say(error instanceof Error ? error.message : 'Algo salió mal');
  });

fileInput.addEventListener('change', () => {
  const file = fileInput.files?.[0];
  fileInput.value = '';
  if (file) safely(open(file));
});
$('#sample').addEventListener('click', () => {
  safely(
    fetch('ejemplo.svg')
      .then((response) => response.blob())
      .then(open),
  );
});
adjust.addEventListener('click', () => {
  setEditing(!editing);
  say(editing ? 'Arrastra cada punto a su articulación.' : 'Elige un movimiento.');
});

const list = $<HTMLElement>('#motions');
for (const item of MOTIONS) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = item.name;
  button.setAttribute('aria-pressed', String(item === motion));
  button.addEventListener('click', () => {
    motion = item;
    phase = 0;
    for (const other of list.children) {
      other.setAttribute('aria-pressed', String(other === button));
    }
    if (editing) setEditing(false);
  });
  list.append(button);
}

async function exportVideo(): Promise<void> {
  const cycle = motion.duration / Number(speed.value);
  const seconds = cycle * Math.ceil(3 / cycle); // ciclos completos: el vídeo se repite sin salto
  const controls = document.querySelectorAll<HTMLInputElement>('button, input');
  const before = [...controls].map((control) => control.disabled);
  for (const control of controls) control.disabled = true;
  say(`Grabando ${seconds.toFixed(1)} s…`);
  phase = 0;
  try {
    const file = await recordCanvas(canvas, seconds);
    URL.revokeObjectURL(resultUrl);
    resultUrl = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = resultUrl;
    link.download = file.name;
    link.textContent = `Descargar ${file.name} (${(file.size / 1e6).toFixed(1)} MB)`;
    result.replaceChildren(link);
    if (navigator.canShare?.({ files: [file] })) {
      const share = document.createElement('button');
      share.type = 'button';
      share.textContent = 'Compartir';
      share.addEventListener('click', () => {
        navigator.share({ files: [file] }).catch(() => {}); // cancelar no es un error
      });
      result.append(share);
    }
    say('Vídeo listo.');
  } finally {
    controls.forEach((control, i) => {
      control.disabled = before[i];
    });
  }
}
exportButton.addEventListener('click', () => safely(exportVideo()));

requestAnimationFrame(draw);
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch((error) => console.warn(error));
}
