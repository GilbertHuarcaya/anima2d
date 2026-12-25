import { describe, expect, it } from 'vitest';
import { alphaMask, floodMask, jointsInside, type Mask, maskBounds } from '../src/core/cutout';
import { buildMesh } from '../src/core/mesh';
import { MOTIONS } from '../src/core/motions';
import { solve } from '../src/core/rig';
import { BONES, type Skeleton, templateSkeleton, type Vec } from '../src/core/skeleton';
import { bindSkin, deform, segmentDistance } from '../src/core/skin';

const [W, H] = [120, 160];
const skeleton = templateSkeleton({ x: 0, y: 0, width: W, height: H });

/** Personaje sintético: píxeles a menos de 6 px de algún hueso. */
function figure(s: Skeleton): Mask {
  const data = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (BONES.some((b) => segmentDistance({ x, y }, s[b.from], s[b.to]) < 6)) {
        data[y * W + x] = 255;
      }
    }
  }
  return { data, width: W, height: H };
}
const apply = (m: readonly number[], p: Vec): Vec => ({
  x: m[0] * p.x + m[2] * p.y + m[4],
  y: m[1] * p.x + m[3] * p.y + m[5],
});
const index = (id: string) => BONES.findIndex((b) => b.id === id);

describe('recorte', () => {
  const paint = (background: (i: number) => number) => {
    const rgba = new Uint8ClampedArray(20 * 20 * 4).fill(255);
    for (let i = 0; i < 400; i++) rgba.fill(background(i), i * 4, i * 4 + 3);
    for (let y = 5; y < 15; y++) for (let x = 8; x < 12; x++) rgba[(y * 20 + x) * 4] = 0;
    return rgba;
  };

  it('quita un fondo liso y encuentra el contorno', () => {
    const mask = floodMask(
      paint(() => 250),
      20,
      20,
    );
    expect(mask && maskBounds(mask)).toEqual({ x: 8, y: 5, width: 4, height: 10 });
  });
  it('se abstiene si el borde no es uniforme', () => {
    expect(
      floodMask(
        paint((i) => (i * 97) % 256),
        20,
        20,
      ),
    ).toBeNull();
  });
  it('conserva el blanco encerrado dentro del personaje', () => {
    const rgba = paint(() => 250);
    rgba.fill(250, (10 * 20 + 10) * 4, (10 * 20 + 10) * 4 + 3);
    expect(floodMask(rgba, 20, 20)?.data[10 * 20 + 10]).toBe(255);
  });
  it('una imagen opaca no tiene máscara propia', () => {
    expect(
      alphaMask(
        paint(() => 250),
        20,
        20,
      ),
    ).toBeNull();
  });
  it('mide las articulaciones que caen dentro', () => {
    expect(jointsInside(skeleton, figure(skeleton))).toBe(1);
  });
});

describe('rig', () => {
  it('en reposo no mueve nada', () => {
    for (const m of solve(skeleton, { bones: {} })) expect(m).toEqual([1, 0, 0, 1, 0, 0]);
  });

  it('aim lleva el hueso al ángulo pedido aunque gire el padre', () => {
    const matrices = solve(skeleton, {
      bones: { torso: { swing: 0.3 }, upperArmL: { swing: -0.7 }, foreArmL: { aim: -1 } },
    });
    const m = matrices[index('foreArmL')];
    const [a, b] = [apply(m, skeleton.elbowL), apply(m, skeleton.wristL)];
    expect(Math.atan2(b.y - a.y, b.x - a.x)).toBeCloseTo(-1, 5);
  });

  it('padre e hijo comparten la articulación en todos los movimientos', () => {
    for (const motion of MOTIONS) {
      const matrices = solve(skeleton, motion.sample(0.37));
      for (const [i, bone] of BONES.entries()) {
        if (!bone.parent) continue;
        const p = apply(matrices[index(bone.parent)], skeleton[bone.from]);
        const q = apply(matrices[i], skeleton[bone.from]);
        expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeLessThan(1e-6);
      }
    }
  });
});

describe('piel', () => {
  const mesh = buildMesh(figure(skeleton), 40);
  const skin = bindSkin(mesh, skeleton);

  it('cada vértice reparte exactamente peso 1', () => {
    for (let v = 0; v < mesh.positions.length / 2; v++) {
      const row = skin.weights.subarray(v * BONES.length, (v + 1) * BONES.length);
      expect(row.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 4);
    }
  });
  it('conserva todos los triángulos al ordenarlos', () => {
    expect([...skin.indices].sort()).toEqual([...mesh.indices].sort());
  });
  it('levantar un brazo no arrastra la pierna', () => {
    const out = new Float32Array(mesh.positions.length);
    const matrices = solve(skeleton, { bones: { upperArmL: { aim: -1 } } });
    deform(mesh.positions, skin.weights, matrices, out);
    const moved = (p: Vec) => {
      let best = 0;
      const gap = (v: number) =>
        Math.hypot(mesh.positions[v * 2] - p.x, mesh.positions[v * 2 + 1] - p.y);
      for (let v = 0; v < out.length / 2; v++) if (gap(v) < gap(best)) best = v;
      return Math.hypot(
        out[best * 2] - mesh.positions[best * 2],
        out[best * 2 + 1] - mesh.positions[best * 2 + 1],
      );
    };
    expect(moved(skeleton.wristL)).toBeGreaterThan(20);
    expect(moved(skeleton.ankleL)).toBeLessThan(1);
  });
});

describe('calidad de la deformación', () => {
  it('levantar el brazo no estira el costado del torso', () => {
    const wide = new Uint8Array(W * H).fill(255);
    const mesh = buildMesh({ data: wide, width: W, height: H }, 40);
    const { weights } = bindSkin(mesh, skeleton);
    const side = {
      x: skeleton.hip.x + (skeleton.shoulderL.x - skeleton.hip.x) * 0.7,
      y: (skeleton.neck.y + skeleton.hip.y) / 2,
    };
    let v = 0;
    const gap = (i: number) =>
      Math.hypot(mesh.positions[i * 2] - side.x, mesh.positions[i * 2 + 1] - side.y);
    for (let i = 0; i < mesh.positions.length / 2; i++) if (gap(i) < gap(v)) v = i;
    expect(weights[v * BONES.length + index('torso')]).toBeGreaterThan(0.95);
  });

  it('al caminar los tobillos no se cruzan', () => {
    const walk = MOTIONS.find((m) => m.id === 'caminar');
    if (!walk) throw new Error('Falta caminar');
    for (let i = 0; i < 40; i++) {
      const matrices = solve(skeleton, walk.sample(i / 40));
      const left = apply(matrices[index('shinL')], skeleton.ankleL);
      const right = apply(matrices[index('shinR')], skeleton.ankleR);
      expect(left.x).toBeGreaterThan(right.x);
    }
  });
});

describe.each(MOTIONS)('movimiento $id', (motion) => {
  const flat = (t: number) => solve(skeleton, motion.sample(t)).flat();

  it('cierra el ciclo sin salto', () => {
    const end = flat(1);
    flat(0).forEach((value, i) => {
      expect(value).toBeCloseTo(end[i], 5);
    });
  });
  it('no da tirones entre fotogramas', () => {
    for (let i = 0; i < 100; i++) {
      const next = flat((i + 1) / 100);
      flat(i / 100).forEach((value, k) => {
        // Las cuatro primeras componentes son la rotación.
        if (k % 6 < 4) expect(Math.abs(value - next[k])).toBeLessThan(0.2);
      });
    }
  });
});
