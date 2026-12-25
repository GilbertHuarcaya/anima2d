import type { Box, Skeleton } from './skeleton';

/** Máscara de un byte por píxel: 0 = fondo, 255 = personaje. */
export interface Mask {
  data: Uint8Array;
  width: number;
  height: number;
}

const OPAQUE = 128;

export function alphaMask(rgba: Uint8ClampedArray, width: number, height: number): Mask | null {
  const data = new Uint8Array(width * height);
  let transparent = 0;
  for (let i = 0; i < data.length; i++) {
    data[i] = rgba[i * 4 + 3];
    if (data[i] < OPAQUE) transparent++;
  }
  return transparent > data.length * 0.02 ? { data, width, height } : null;
}

/** Quita un fondo liso rellenando desde los bordes. Devuelve null si el borde no es uniforme. */
export function floodMask(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  tolerance = 40,
): Mask | null {
  const border: number[] = [];
  for (let x = 0; x < width; x++) border.push(x, (height - 1) * width + x);
  for (let y = 1; y < height - 1; y++) border.push(y * width, y * width + width - 1);

  const median = [0, 1, 2].map((c) => {
    const values = border.map((i) => rgba[i * 4 + c]).sort((a, b) => a - b);
    return values[values.length >> 1];
  });
  const isBackground = (i: number) =>
    Math.hypot(rgba[i * 4] - median[0], rgba[i * 4 + 1] - median[1], rgba[i * 4 + 2] - median[2]) <=
    tolerance;

  const stack = border.filter(isBackground);
  if (stack.length < border.length * 0.8) return null;

  const data = new Uint8Array(width * height).fill(255);
  for (const i of stack) data[i] = 0;
  while (stack.length > 0) {
    const i = stack.pop() as number;
    const x = i % width;
    const visit = (n: number) => {
      if (data[n] !== 0 && isBackground(n)) {
        data[n] = 0;
        stack.push(n);
      }
    };
    if (x > 0) visit(i - 1);
    if (x < width - 1) visit(i + 1);
    if (i >= width) visit(i - width);
    if (i < width * (height - 1)) visit(i + width);
  }
  return { data, width, height };
}

export function maskBounds(mask: Mask): Box | null {
  let [x0, y0, x1, y1] = [mask.width, mask.height, -1, -1];
  for (let y = 0; y < mask.height; y++) {
    for (let x = 0; x < mask.width; x++) {
      if (mask.data[y * mask.width + x] < OPAQUE) continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}

/** Fracción de articulaciones que caen dentro del personaje: sirve para descartar detecciones malas. */
export function jointsInside(skeleton: Skeleton, mask: Mask): number {
  const joints = Object.values(skeleton);
  const inside = joints.filter(({ x, y }) => {
    const [px, py] = [Math.round(x), Math.round(y)];
    if (px < 0 || py < 0 || px >= mask.width || py >= mask.height) return false;
    return mask.data[py * mask.width + px] >= OPAQUE;
  });
  return inside.length / joints.length;
}
