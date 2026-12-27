/**
 * El Crupier que da el tutorial (`bg_crupier_guide`): el mismo gato de la mesa de Blackjack (`crupier.ts`), pero sin cara
 * de póquer: te mira con los ojos bien abiertos, inclina la cabeza y señala. Sobre el boceto del dueño. Cada fila de la hoja es
 * una pose y cada columna, una cara; el juego mueve la boca mientras se escribe el texto.
 */
import { defineBackground } from './canvas.ts';
import { PixelCanvas } from './canvas.ts';
import {
  CX,
  SATIN,
  WHITE,
  collar,
  head,
  paw,
  sleeve,
  torso,
  type Arm,
  type CrupierPose,
} from './crupier.ts';
import {
  GUIDE_FRAME,
  GUIDE_SHEET,
  guideFrames,
  type GuideBody,
  type GuideFace,
} from '../backgrounds/guideLayout.ts';
import { bowTie, dome, paint, part, tube, type P } from './sculpt.ts';

const { w: W, h: H } = GUIDE_FRAME;

/** Un brazo que señala: hacia dónde va el dedo (se normaliza). */
interface GuideArm extends Arm {
  finger?: P;
}

interface GuidePose extends Omit<CrupierPose, 'left' | 'right'> {
  left: GuideArm;
  right: GuideArm;
  /** La cabeza inclinada: cuántos px baja por cada px hacia tu derecha. */
  tilt?: number;
}

/** De cuerpo entero va más angosto que la cabeza, como en el boceto; de ahí salen los hombros. */
const BODY = { half: 36, pocket: 13 } as const;
const SHOULDER = 27;

/** El brazo que no hace nada: cuelga, con la pata abajo de todo. */
const HANG = {
  left: { elbow: [56, 126], paw: [62, 151] },
  right: { elbow: [144, 126], paw: [138, 151] },
} as const satisfies Record<string, GuideArm>;

const POSES: Record<GuideBody, GuidePose> = {
  talk: {
    left: HANG.left,
    right: { elbow: [146, 120], paw: [152, 98], palm: true },
    tilt: 0.05,
  },
  right: {
    left: HANG.left,
    right: { elbow: [143, 121], paw: [162, 106], finger: [1, -0.32] },
    tilt: 0.07,
    look: [2, 0],
  },
  up: {
    left: HANG.left,
    right: { elbow: [148, 113], paw: [159, 87], finger: [0.55, -0.85] },
    tilt: -0.07,
    look: [2, -2],
  },
  left: {
    left: { elbow: [57, 121], paw: [38, 106], finger: [-1, -0.32] },
    right: HANG.right,
    tilt: -0.07,
    look: [-2, 0],
  },
  worry: {
    left: { elbow: [61, 124], paw: [90, 131] },
    right: { elbow: [139, 124], paw: [110, 131] },
    eyes: 'worry',
    look: [-2, -1],
    twitch: true,
    tilt: 0.05,
  },
  cheer: {
    left: { elbow: [52, 111], paw: [43, 87], palm: true },
    right: { elbow: [148, 111], paw: [157, 87], palm: true },
    eyes: 'happy',
    blush: 'pink',
    hop: 2,
  },
  tip: {
    left: HANG.left,
    right: { elbow: [153, 90], paw: [146, 47] },
    eyes: 'wink',
    tilt: 0.06,
  },
};

const MOUTHS: Record<GuideFace, NonNullable<CrupierPose['mouth']>> = {
  rest: 'smile',
  say: 'say',
  shout: 'open',
  blink: 'smile',
};

/** La pata que señala: la palma con su almohadilla, dos deditos doblados y el índice estirado. */
function pointer(c: PixelCanvas, at: P, [fx, fy]: P): void {
  const len = Math.hypot(fx, fy);
  const [ux, uy] = [fx / len, fy / len];
  // Perpendicular al dedo, hacia abajo: de ese lado van los dedos doblados; del otro, el pulgar.
  const down = ux > 0 ? 1 : -1;
  const [px, py] = [-uy * down, ux * down];
  const go = (along: number, across: number): P => [
    at[0] + ux * along + px * across,
    at[1] + uy * along + py * across,
  ];
  part(c, (p) =>
    paint(
      p,
      tube([
        [...go(3, -3), 5],
        [...go(12, -5), 4.6],
        [...go(19, -6), 4.2],
      ]),
      { ramp: WHITE },
    ),
  );
  part(c, (p) => paint(p, dome(at[0], at[1], 10, 9.5, 2.3), { ramp: WHITE }));
  for (const [along, across] of [
    [8, 2],
    [6, 8],
  ] as const) {
    const [x, y] = go(along, across);
    part(c, (p) => paint(p, dome(x, y, 4.6, 4.2), { ramp: WHITE }), { fold: 'grey_1' });
  }
  const tip = go(19, -6);
  c.ellipse(tip[0], tip[1], 2.2, 2, 'pink');
  const pad = go(-1, 0);
  c.ellipse(pad[0], pad[1], 3.8, 3.2, 'pink');
  c.hline(Math.round(pad[0]) - 2, Math.round(pad[1]) + 2, 4, 'plum_3');
}

function hand(c: PixelCanvas, arm: GuideArm): void {
  if (arm.finger) pointer(c, arm.paw, arm.finger);
  else paw(c, arm);
}

/** La cabeza inclinada: cada columna baja un poco más que la anterior, en escalones enteros. */
function tiltedHead(c: PixelCanvas, pose: GuidePose, dy: number): void {
  const p = new PixelCanvas(W, H);
  head(p, pose, dy);
  p.forEach((x, y, color) => {
    if (color !== null) c.set(x, y + Math.round((x - CX) * (pose.tilt ?? 0)), color);
  });
}

function drawPose(c: PixelCanvas, body: GuideBody, face: GuideFace): void {
  const base = POSES[body];
  const worried = body === 'worry';
  const pose: GuidePose = {
    eyes: 'bright',
    ...base,
    ...(face === 'blink' ? { eyes: 'blink' as const } : {}),
    mouth: worried && (face === 'rest' || face === 'blink') ? 'wobble' : MOUTHS[face],
  };
  const dy = 4 - (pose.hop ?? 0);
  torso(c, dy, H, BODY);
  collar(c, dy);
  bowTie(c, CX, 91 + dy, SATIN, 14);
  tiltedHead(c, pose, dy);
  sleeve(c, [CX - SHOULDER, 103 + dy], base.left);
  sleeve(c, [CX + SHOULDER, 103 + dy], base.right);
  hand(c, base.left);
  hand(c, base.right);
}

export const crupierGuideSheet = defineBackground({
  id: 'bg_crupier_guide',
  size: [GUIDE_SHEET.w, GUIDE_SHEET.h],
  transparent: true,
  draw: (c) => {
    for (const { body, face, x, y } of guideFrames()) {
      const p = new PixelCanvas(W, H);
      drawPose(p, body, face);
      p.forEach((px, py, color) => {
        if (color !== null) c.set(x + px, y + py, color);
      });
    }
  },
});
