import type { Pose } from './rig';

export interface Motion {
  id: string;
  name: string;
  /** Segundos por ciclo. */
  duration: number;
  /** `t` va de 0 a 1 y debe cerrar el ciclo: sample(0) equivale a sample(1). */
  sample(t: number): Pose;
}

const wave = (t: number, cycles = 1, phase = 0) => Math.sin(2 * Math.PI * (t * cycles + phase));
/** Sube y baja suavemente entre `start` y `end`; vale 0 fuera de ese tramo. */
const bump = (t: number, start: number, end: number) =>
  t <= start || t >= end ? 0 : Math.sin((Math.PI * (t - start)) / (end - start)) ** 2;

export const MOTIONS: readonly Motion[] = [
  {
    id: 'respirar',
    name: 'Respirar',
    duration: 3,
    sample: (t) => ({
      root: { x: 0, y: 0.012 * wave(t) },
      bones: {
        torso: { swing: 0.015 * wave(t) },
        head: { swing: 0.05 * wave(t, 1, 0.1) },
        upperArmL: { swing: -0.05 - 0.05 * wave(t) },
        upperArmR: { swing: 0.05 + 0.05 * wave(t) },
      },
    }),
  },
  {
    id: 'saludar',
    name: 'Saludar',
    duration: 2,
    sample: (t) => ({
      root: { x: 0, y: 0.01 * wave(t) },
      bones: {
        torso: { swing: -0.03 + 0.02 * wave(t) },
        head: { swing: 0.08 + 0.05 * wave(t, 1, 0.2) },
        upperArmL: { aim: -0.35 + 0.08 * wave(t, 2) },
        foreArmL: { aim: -1.35 + 0.45 * wave(t, 2) },
        upperArmR: { swing: 0.05 * wave(t) },
      },
    }),
  },
  {
    id: 'caminar',
    name: 'Caminar',
    duration: 1.1,
    // Paso visto de frente: cada pierna se levanta por turnos, sin cruzarse con la otra.
    sample: (t) => {
      const left = bump(t, 0, 0.5);
      const right = bump(t, 0.5, 1);
      return {
        root: { x: 0.05 * (right - left), y: -0.05 * (left + right) },
        bones: {
          torso: { swing: 0.05 * (right - left) },
          head: { swing: 0.04 * (left - right) },
          thighL: { swing: -0.35 * left },
          shinL: { swing: 0.6 * left },
          thighR: { swing: 0.35 * right },
          shinR: { swing: -0.6 * right },
          upperArmL: { swing: 0.25 * (left - right) },
          foreArmL: { swing: -0.3 * right },
          upperArmR: { swing: 0.25 * (left - right) },
          foreArmR: { swing: 0.3 * left },
        },
      };
    },
  },
  {
    id: 'bailar',
    name: 'Bailar',
    duration: 1.6,
    sample: (t) => ({
      root: { x: 0.12 * wave(t), y: 0.05 * wave(t, 2) },
      bones: {
        torso: { swing: 0.12 * wave(t) },
        head: { swing: -0.18 * wave(t) },
        upperArmL: { aim: -0.1 + 0.6 * wave(t) },
        foreArmL: { aim: -1.1 + 0.5 * wave(t, 1, 0.15) },
        upperArmR: { aim: Math.PI + 0.1 + 0.6 * wave(t) },
        foreArmR: { aim: Math.PI + 1.1 + 0.5 * wave(t, 1, 0.15) },
        thighL: { swing: -0.12 - 0.12 * wave(t) },
        shinL: { swing: 0.12 + 0.12 * wave(t) },
        thighR: { swing: 0.12 - 0.12 * wave(t) },
        shinR: { swing: -0.12 + 0.12 * wave(t) },
      },
    }),
  },
  {
    id: 'saltar',
    name: 'Saltar',
    duration: 1.4,
    sample: (t) => {
      const crouch = bump(t, 0, 0.3) + bump(t, 0.75, 1);
      const air = bump(t, 0.2, 0.85);
      return {
        root: { x: 0, y: 0.1 * crouch - 0.6 * air },
        bones: {
          thighL: { swing: -0.3 * crouch - 0.25 * air },
          shinL: { swing: 0.5 * crouch + 0.2 * air },
          thighR: { swing: 0.3 * crouch + 0.25 * air },
          shinR: { swing: -0.5 * crouch - 0.2 * air },
          upperArmL: { swing: 0.2 * crouch - 1.5 * air },
          upperArmR: { swing: -0.2 * crouch + 1.5 * air },
          head: { swing: 0.05 * wave(t) },
        },
      };
    },
  },
];
