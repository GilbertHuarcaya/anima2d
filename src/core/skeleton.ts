export interface Vec {
  x: number;
  y: number;
}

export const JOINTS = [
  'head',
  'neck',
  'hip',
  'shoulderL',
  'elbowL',
  'wristL',
  'shoulderR',
  'elbowR',
  'wristR',
  'hipL',
  'kneeL',
  'ankleL',
  'hipR',
  'kneeR',
  'ankleR',
] as const;
export type JointId = (typeof JOINTS)[number];
export type Skeleton = Record<JointId, Vec>;

export type BoneId =
  | 'torso'
  | 'head'
  | 'upperArmL'
  | 'foreArmL'
  | 'upperArmR'
  | 'foreArmR'
  | 'thighL'
  | 'shinL'
  | 'thighR'
  | 'shinR';

export interface Bone {
  id: BoneId;
  from: JointId;
  to: JointId;
  parent: BoneId | null;
  /** Orden de pintado: mayor = más cerca de la cámara. */
  z: number;
}

/** Los padres van siempre antes que sus hijos: el solver recorre la lista una sola vez. */
export const BONES: readonly Bone[] = [
  { id: 'torso', from: 'hip', to: 'neck', parent: null, z: 2 },
  { id: 'head', from: 'neck', to: 'head', parent: 'torso', z: 3 },
  { id: 'upperArmL', from: 'shoulderL', to: 'elbowL', parent: 'torso', z: 4 },
  { id: 'foreArmL', from: 'elbowL', to: 'wristL', parent: 'upperArmL', z: 5 },
  { id: 'upperArmR', from: 'shoulderR', to: 'elbowR', parent: 'torso', z: 4 },
  { id: 'foreArmR', from: 'elbowR', to: 'wristR', parent: 'upperArmR', z: 5 },
  { id: 'thighL', from: 'hipL', to: 'kneeL', parent: null, z: 1 },
  { id: 'shinL', from: 'kneeL', to: 'ankleL', parent: 'thighL', z: 0 },
  { id: 'thighR', from: 'hipR', to: 'kneeR', parent: null, z: 1 },
  { id: 'shinR', from: 'kneeR', to: 'ankleR', parent: 'thighR', z: 0 },
];

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** L es la izquierda del personaje: a la derecha de la imagen cuando mira a cámara. */
const TEMPLATE: Record<JointId, [number, number]> = {
  head: [0.5, 0.13],
  neck: [0.5, 0.3],
  hip: [0.5, 0.61],
  shoulderL: [0.65, 0.34],
  elbowL: [0.8, 0.46],
  wristL: [0.91, 0.57],
  shoulderR: [0.35, 0.34],
  elbowR: [0.2, 0.46],
  wristR: [0.09, 0.57],
  hipL: [0.59, 0.63],
  kneeL: [0.61, 0.78],
  ankleL: [0.62, 0.93],
  hipR: [0.41, 0.63],
  kneeR: [0.39, 0.78],
  ankleR: [0.38, 0.93],
};

export function templateSkeleton(box: Box): Skeleton {
  return Object.fromEntries(
    JOINTS.map((id) => {
      const [u, v] = TEMPLATE[id];
      return [id, { x: box.x + u * box.width, y: box.y + v * box.height }];
    }),
  ) as Skeleton;
}

const mid = (a: Vec, b: Vec): Vec => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** Convierte los 33 puntos de MediaPipe Pose, ya en píxeles, en nuestro esqueleto. */
export function skeletonFromLandmarks(p: readonly Vec[]): Skeleton {
  if (p.length < 29) throw new Error('Se esperaban los puntos de MediaPipe Pose');
  const neck = mid(p[11], p[12]);
  return {
    head: { x: neck.x + (p[0].x - neck.x) * 1.5, y: neck.y + (p[0].y - neck.y) * 1.5 },
    neck,
    hip: mid(p[23], p[24]),
    shoulderL: p[11],
    elbowL: p[13],
    wristL: p[15],
    shoulderR: p[12],
    elbowR: p[14],
    wristR: p[16],
    hipL: p[23],
    kneeL: p[25],
    ankleL: p[27],
    hipR: p[24],
    kneeR: p[26],
    ankleR: p[28],
  };
}
