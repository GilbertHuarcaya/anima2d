import type { Mesh } from './mesh';
import type { Matrix } from './rig';
import { BONES, type Skeleton, type Vec } from './skeleton';

export interface Skin {
  /** Un peso por vértice y hueso; cada vértice suma 1. */
  weights: Float32Array;
  /** Triángulos ordenados de atrás hacia delante. */
  indices: Uint32Array;
}

export function segmentDistance(p: Vec, a: Vec, b: Vec): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const length2 = dx * dx + dy * dy;
  const t = length2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / length2 : 0;
  const k = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - a.x - k * dx, p.y - a.y - k * dy);
}

/** Distancia a un polígono convexo; 0 si el punto está dentro. */
export function polygonDistance(p: Vec, corners: readonly Vec[]): number {
  let [positive, negative] = [false, false];
  let distance = Number.POSITIVE_INFINITY;
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length];
    const cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    if (cross > 0) positive = true;
    if (cross < 0) negative = true;
    distance = Math.min(distance, segmentDistance(p, a, b));
  });
  return positive && negative ? distance : 0;
}

function neighbours(mesh: Mesh): number[][] {
  const sets = Array.from({ length: mesh.positions.length / 2 }, () => new Set<number>());
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const tri = [mesh.indices[i], mesh.indices[i + 1], mesh.indices[i + 2]];
    for (const a of tri) for (const b of tri) if (a !== b) sets[a].add(b);
  }
  return sets.map((s) => [...s]);
}

/**
 * La distancia se mide caminando por la malla, no en línea recta: así una mano
 * cercana a la cadera, pero separada de ella, no arrastra la pierna.
 */
export function bindSkin(mesh: Mesh, skeleton: Skeleton): Skin {
  const { positions, cell } = mesh;
  const count = positions.length / 2;
  const links = neighbours(mesh);
  const weights = new Float32Array(count * BONES.length);

  BONES.forEach((bone, b) => {
    const [from, to] = [skeleton[bone.from], skeleton[bone.to]];
    // El torso es una superficie, no una línea: si no, los brazos tiran de los costados.
    const { shoulderL, shoulderR, hipR, hipL } = skeleton;
    const measure = (p: Vec) =>
      bone.id === 'torso'
        ? polygonDistance(p, [shoulderL, shoulderR, hipR, hipL])
        : segmentDistance(p, from, to);
    const straight = new Float32Array(count);
    let nearest = 0;
    for (let v = 0; v < count; v++) {
      straight[v] = measure({ x: positions[v * 2], y: positions[v * 2 + 1] });
      if (straight[v] < straight[nearest]) nearest = v;
    }
    const distance = new Float32Array(count).fill(Number.POSITIVE_INFINITY);
    const queue: number[] = [];
    for (let v = 0; v < count; v++) {
      if (straight[v] <= cell || v === nearest) {
        distance[v] = straight[v];
        queue.push(v);
      }
    }
    for (let head = 0; head < queue.length; head++) {
      const v = queue[head];
      for (const n of links[v]) {
        const step = Math.hypot(
          positions[n * 2] - positions[v * 2],
          positions[n * 2 + 1] - positions[v * 2 + 1],
        );
        if (distance[v] + step < distance[n] - 1e-3) {
          distance[n] = distance[v] + step;
          queue.push(n);
        }
      }
    }
    for (let v = 0; v < count; v++) {
      // Piezas sueltas (un sombrero flotante) siguen al hueso más cercano en línea recta.
      const d = Number.isFinite(distance[v]) ? distance[v] : straight[v] * 4;
      weights[v * BONES.length + b] = (d / cell + 0.75) ** -4;
    }
  });

  const depth = new Float32Array(count);
  for (let v = 0; v < count; v++) {
    const row = weights.subarray(v * BONES.length, (v + 1) * BONES.length);
    const total = row.reduce((sum, w) => sum + w, 0);
    let strongest = 0;
    for (let b = 0; b < row.length; b++) {
      row[b] /= total;
      if (row[b] > row[strongest]) strongest = b;
    }
    depth[v] = BONES[strongest].z;
  }

  const triangles = Array.from({ length: mesh.indices.length / 3 }, (_, i) => i);
  const z = triangles.map(
    (i) =>
      depth[mesh.indices[i * 3]] + depth[mesh.indices[i * 3 + 1]] + depth[mesh.indices[i * 3 + 2]],
  );
  triangles.sort((a, b) => z[a] - z[b] || a - b);
  const indices = new Uint32Array(mesh.indices.length);
  triangles.forEach((t, i) => {
    indices.set(mesh.indices.subarray(t * 3, t * 3 + 3), i * 3);
  });
  return { weights, indices };
}

/** Deforma la malla: media ponderada de las matrices de cada hueso. */
export function deform(
  rest: Float32Array,
  weights: Float32Array,
  matrices: readonly Matrix[],
  out: Float32Array,
): void {
  const bones = matrices.length;
  for (let v = 0; v < rest.length / 2; v++) {
    const [x, y] = [rest[v * 2], rest[v * 2 + 1]];
    let [ox, oy] = [0, 0];
    for (let b = 0; b < bones; b++) {
      const w = weights[v * bones + b];
      if (w < 0.001) continue;
      const m = matrices[b];
      ox += w * (m[0] * x + m[2] * y + m[4]);
      oy += w * (m[1] * x + m[3] * y + m[5]);
    }
    out[v * 2] = ox;
    out[v * 2 + 1] = oy;
  }
}
