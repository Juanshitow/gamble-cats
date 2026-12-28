/**
 * Página 7: el contrato. La cámara baja por el papel, de la garra del Barón a la línea vacía; tu patita entra con la
 * pluma y firma. Al pasar se apaga la vela: la última página empieza a oscuras.
 */
import { sfx } from '../../audio';
import { effectsReduced } from '../../fx/effects';
import { between, easeInOut, easeOut, fade, progress, type StoryPageDef, type View } from './page';

const TABLE: View = { x: 840, y: 420, zoom: 1.02 };
const PAPER: View = { x: 880, y: 560, zoom: 1.3 };
const SIGN: View = { x: 900, y: 640, zoom: 1.5 };
const DOWN = { at: 900, ms: 1900 } as const;

/** Dónde está la punta de la pluma en la capa (tools/intro/contract.ts). */
const NIB = { x: 700, y: 735 } as const;
const ARRIVE = { at: 350, ms: 900 } as const;
const WRITE = { at: 1450, ms: 2300 } as const;
const LIFT = { at: 3900, ms: 700 } as const;
const QUILL_EVERY = 240;
const SNUFF_MS = 420;
const LEAVE_MS = 950;

/** La firma: unas orejitas, garabatos de apuro y una rúbrica por debajo. */
const SIGNATURE =
  'M662 730C668 704 676 676 684 662C690 684 698 694 712 695C726 694 734 684 742 662C750 682 754 706 750 724' +
  'C762 706 784 698 786 714C788 732 766 734 770 716C776 696 806 700 808 716C810 732 822 724 828 710' +
  'C834 696 850 700 848 716C850 732 866 724 874 706C884 682 898 660 890 654C878 652 872 700 882 722' +
  'C894 738 914 712 934 710C954 710 946 734 968 724C1000 708 1050 700 1092 676' +
  'C1066 716 940 744 800 748C760 749 740 744 736 740';

const FLAME = { x: 315, y: 190 } as const;

export const contract: StoryPageDef<'contract'> = {
  settle: [2900, 4500],
  build(stage) {
    stage.layer('table');
    const glow = stage.light(
      { ...FLAME, rx: 620, ry: 620 },
      'rgba(255,196,90,.34), rgba(255,160,60,.1) 50%, transparent',
    );
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 1792 1008');
    svg.style.cssText = 'position:absolute;left:0;top:0;width:1792px;height:1008px';
    const ink = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    ink.setAttribute('d', SIGNATURE);
    ink.setAttribute(
      'style',
      'fill:none;stroke:#2c1733;stroke-width:5.5;stroke-linecap:round;stroke-linejoin:round',
    );
    svg.append(ink);
    stage.add(svg);
    const length = ink.getTotalLength();
    ink.style.strokeDasharray = `${length} ${length}`;
    const paw = stage.layer('paw', 'will-change:transform');
    const night = stage.box('will-change:opacity,transform;opacity:0;background:#090616');

    let clock = 0;
    let leftAt: number | null = null;
    let nextQuill = 0;

    return {
      update(now, _delta, step, since) {
        clock = now;
        const signing = step === 1 ? since : -1;
        // La luz de la vela nunca está quieta.
        const breeze = effectsReduced()
          ? 0
          : Math.sin(now / 130) * 0.08 + Math.sin(now / 53) * 0.05 + Math.sin(now / 410) * 0.12;
        glow.style.opacity = String(0.75 + breeze);

        const t = progress(signing, WRITE.at, WRITE.ms);
        const drawn = easeInOut(t) * 0.25 + t * 0.75;
        ink.style.strokeDashoffset = String(length * (1 - drawn));
        ink.style.visibility = t > 0 ? 'visible' : 'hidden';
        const nib = ink.getPointAtLength(length * drawn);
        const away = 1 - easeOut(progress(signing, ARRIVE.at, ARRIVE.ms));
        // Duda un momento antes de apoyar la pluma.
        const doubt = t > 0 ? 0 : Math.sin(now / 45) * 1.6 * (1 - away);
        const lift = easeInOut(progress(signing, LIFT.at, LIFT.ms));
        paw.style.transform = `translate(${nib.x - NIB.x + away * 760 + lift * 420}px, ${nib.y - NIB.y + away * 520 + lift * 330 + doubt - (t > 0 ? 0 : 10)}px)`;
        paw.style.visibility = signing >= ARRIVE.at ? 'visible' : 'hidden';
        if (t > 0 && t < 1 && now >= nextQuill) {
          nextQuill = now + QUILL_EVERY;
          sfx().play('quill');
        }

        fade(night, leftAt === null ? 0 : progress(now, leftAt + 60, SNUFF_MS));
        let view = between(
          TABLE,
          PAPER,
          easeInOut(progress(step ? Infinity : since, DOWN.at, DOWN.ms)),
        );
        view = between(view, SIGN, easeInOut(progress(signing, 0, 1100)));
        if (effectsReduced()) view = step ? SIGN : PAPER;
        stage.look(view);
      },
      leave() {
        leftAt = clock;
        sfx().play('candle_out', { vary: false });
        return LEAVE_MS;
      },
    };
  },
};
