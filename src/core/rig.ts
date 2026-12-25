import { BONES, type BoneId, type Skeleton, type Vec } from './skeleton';

/** Afín 2D [a, b, c, d, e, f], igual que CanvasRenderingContext2D.setTransform. */
export type Matrix = readonly [number, number, number, number, number, number];

/** `swing` gira desde el reposo; `aim` apunta a un ángulo absoluto (0 = derecha, π/2 = abajo). */
export type BoneMotion = { swing: number } | { aim: number };

export interface Pose {
  /** Desplazamiento del cuerpo, en longitudes de torso. */
  root?: Vec;
  bones: Partial<Record<BoneId, BoneMotion>>;
}

const multiply = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];

const rotateAbout = (p: Vec, angle: number): Matrix => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return [c, s, -s, c, p.x - c * p.x + s * p.y, p.y - s * p.x - c * p.y];
};

const shortest = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Una matriz por hueso, en el orden de BONES. */
export function solve(skeleton: Skeleton, pose: Pose): Matrix[] {
  // Los movimientos se escriben mirando a cámara; si el personaje está de espaldas, se reflejan.
  const mirrored = skeleton.shoulderL.x < skeleton.shoulderR.x;
  const unit = Math.hypot(skeleton.neck.x - skeleton.hip.x, skeleton.neck.y - skeleton.hip.y);
  const rootX = (pose.root?.x ?? 0) * unit * (mirrored ? -1 : 1);
  const root: Matrix = [1, 0, 0, 1, rootX, (pose.root?.y ?? 0) * unit];
  const solved = new Map<BoneId, { matrix: Matrix; angle: number }>();

  return BONES.map((bone) => {
    const parent = bone.parent ? solved.get(bone.parent) : undefined;
    const [from, to] = [skeleton[bone.from], skeleton[bone.to]];
    const motion = pose.bones[bone.id];
    const inherited = parent?.angle ?? 0;
    let angle = 0;
    if (motion && 'aim' in motion) {
      const target = mirrored ? Math.PI - motion.aim : motion.aim;
      angle = shortest(target - Math.atan2(to.y - from.y, to.x - from.x) - inherited);
    } else if (motion) {
      angle = mirrored ? -motion.swing : motion.swing;
    }
    const matrix = multiply(parent?.matrix ?? root, rotateAbout(from, angle));
    solved.set(bone.id, { matrix, angle: inherited + angle });
    return matrix;
  });
}
