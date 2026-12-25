import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import type { Mask } from '../core/cutout';
import { type Skeleton, skeletonFromLandmarks } from '../core/skeleton';

export interface Detection {
  skeleton: Skeleton;
  mask: Mask | null;
}

const ASSETS = new URL('mediapipe/', document.baseURI).href;
let landmarker: Promise<PoseLandmarker> | undefined;

async function load(): Promise<PoseLandmarker> {
  // Carga diferida: la interfaz aparece sin esperar al modelo.
  const { PoseLandmarker } = await import('@mediapipe/tasks-vision');
  return PoseLandmarker.createFromOptions(
    {
      wasmLoaderPath: `${ASSETS}vision_wasm_internal.js`,
      wasmBinaryPath: `${ASSETS}vision_wasm_internal.wasm`,
    },
    {
      // Es una sola imagen: la CPU basta y evita fallos de GPU en móviles.
      baseOptions: { modelAssetPath: `${ASSETS}pose_landmarker_lite.task`, delegate: 'CPU' },
      runningMode: 'IMAGE',
      numPoses: 1,
      outputSegmentationMasks: true,
    },
  );
}

export async function detectPose(image: HTMLCanvasElement): Promise<Detection | null> {
  landmarker ??= load();
  let detector: PoseLandmarker;
  try {
    detector = await landmarker;
  } catch (error) {
    landmarker = undefined; // permite reintentar si falló la red
    throw error;
  }
  const result = detector.detect(image);
  try {
    const points = result.landmarks[0];
    if (!points) return null;
    const { width, height } = image;
    const skeleton = skeletonFromLandmarks(
      points.map((p) => ({ x: p.x * width, y: p.y * height })),
    );
    const source = result.segmentationMasks?.[0];
    if (!source) return { skeleton, mask: null };
    const values = source.getAsFloat32Array();
    const data = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      const sy = Math.floor((y * source.height) / height) * source.width;
      for (let x = 0; x < width; x++) {
        const v = values[sy + Math.floor((x * source.width) / width)];
        data[y * width + x] = Math.max(0, Math.min(1, (v - 0.35) / 0.3)) * 255;
      }
    }
    return { skeleton, mask: { data, width, height } };
  } finally {
    result.close();
  }
}
