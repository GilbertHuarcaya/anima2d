import type { Mask } from './cutout';

export interface Mesh {
  /** x,y en píxeles de la imagen, en reposo. */
  positions: Float32Array;
  indices: Uint32Array;
  /** Tamaño de celda en píxeles. */
  cell: number;
}

/** Rejilla triangulada que solo conserva las celdas que tocan al personaje. */
export function buildMesh(mask: Mask, columns = 56): Mesh {
  const cell = Math.max(2, Math.max(mask.width, mask.height) / columns);
  const nx = Math.ceil(mask.width / cell);
  const ny = Math.ceil(mask.height / cell);
  const used = new Uint8Array(nx * ny);
  for (let y = 0; y < mask.height; y++) {
    const row = Math.min(ny - 1, Math.floor(y / cell)) * nx;
    for (let x = 0; x < mask.width; x++) {
      if (mask.data[y * mask.width + x] > 8) used[row + Math.min(nx - 1, Math.floor(x / cell))] = 1;
    }
  }

  const ids = new Map<number, number>();
  const positions: number[] = [];
  const indices: number[] = [];
  const vertex = (gx: number, gy: number): number => {
    const key = gy * (nx + 1) + gx;
    let id = ids.get(key);
    if (id === undefined) {
      id = positions.length / 2;
      ids.set(key, id);
      positions.push(Math.min(gx * cell, mask.width), Math.min(gy * cell, mask.height));
    }
    return id;
  };
  for (let gy = 0; gy < ny; gy++) {
    for (let gx = 0; gx < nx; gx++) {
      if (!used[gy * nx + gx]) continue;
      const [a, b] = [vertex(gx, gy), vertex(gx + 1, gy)];
      const [c, d] = [vertex(gx, gy + 1), vertex(gx + 1, gy + 1)];
      indices.push(a, b, c, b, d, c);
    }
  }
  return { positions: new Float32Array(positions), indices: new Uint32Array(indices), cell };
}
