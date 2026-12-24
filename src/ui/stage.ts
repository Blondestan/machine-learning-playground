import { atTime, daylightAt, lightName } from '../daylight';
import { type Figure, fromShare, toShare } from '../lessons/figure';
import type { Point } from '../ml/statistics';
import type { Setting } from '../season';
import { World } from '../world/world';
import { find } from './dom';
import type { Field, Share } from './field';
import { FlatField } from './flat-field';

/** How often the light follows the clock. */
const CLOCK_MILLISECONDS = 10_000;
const KEY_STEP = 0.05;
const KEYS: Readonly<Record<string, Share>> = {
  ArrowLeft: { x: -KEY_STEP, y: 0 },
  ArrowRight: { x: KEY_STEP, y: 0 },
  ArrowUp: { x: 0, y: KEY_STEP },
  ArrowDown: { x: 0, y: -KEY_STEP },
};

/** The field with its labels, and the player who follows the pointer or the arrow keys. */
export class Stage {
  private readonly element = find('#stage', HTMLElement);
  private readonly labels = find('#labels', HTMLElement);
  private field: Field;
  private figure: Figure | null = null;
  private here: Share = { x: 0.5, y: 0 };

  constructor(
    { season, seasonAt, layout, time }: Setting,
    calm: boolean,
    private readonly onMove: () => void,
  ) {
    const goFlat = (): Field => {
      document.documentElement.classList.add('flat');
      return new FlatField(find('#flat', SVGSVGElement), season);
    };
    const canvas = find('#world', HTMLCanvasElement);
    try {
      const world = new World(canvas, season, layout, calm);
      world.start();
      this.field = world;
      canvas.addEventListener('webglcontextlost', () => {
        world.dispose();
        this.field = goFlat();
        this.redraw();
      });
    } catch {
      this.field = goFlat();
    }
    this.listen();
    const followClock = (): void => {
      const now = new Date();
      const light = daylightAt(time === null ? now : atTime(now, time), seasonAt(now));
      document.documentElement.dataset.light = lightName(light);
      this.field.light?.(light);
    };
    followClock();
    window.setInterval(followClock, CLOCK_MILLISECONDS);
  }

  /** The spot where the player stands, in the units of the figure. */
  get spot(): Point {
    if (!this.figure) return { x: 0, y: 0 };
    return { x: fromShare(this.here.x, this.figure.x), y: fromShare(this.here.y, this.figure.y) };
  }

  show(figure: Figure): void {
    this.figure = figure;
    this.redraw();
  }

  private redraw(): void {
    if (!this.figure) return;
    this.field.show(this.figure);
    this.label(this.figure);
  }

  private listen(): void {
    const follow = ({ clientX, clientY }: PointerEvent): void => this.moveTo(this.field.fromScreen(clientX, clientY));
    this.element.addEventListener('pointermove', follow);
    this.element.addEventListener('pointerdown', follow);
    this.element.addEventListener('keydown', (event) => {
      const step = KEYS[event.key];
      if (!step) return;
      event.preventDefault();
      this.moveTo({ x: this.here.x + step.x, y: this.here.y + step.y });
    });
    new ResizeObserver(() => {
      this.field.resize();
      if (this.figure) this.label(this.figure);
    }).observe(this.element);
  }

  private moveTo({ x, y }: Share): void {
    this.here = { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) };
    this.field.moveTo(this.here);
    this.onMove();
  }

  private label({ x, y, centres }: Figure): void {
    this.labels.replaceChildren(
      ...x.ticks.map(({ at, text }) => this.tag(text, { x: toShare(at, x), y: -0.075 })),
      ...y.ticks.map(({ at, text }) => this.tag(text, { x: -0.07, y: toShare(at, y) })),
      this.tag(x.title, { x: 0.5, y: -0.15 }, 'title'),
      this.tag(y.title, { x: -0.15, y: 0.5 }, 'title', 'sideways'),
      ...centres.map((centre, group) => this.tag(String(group + 1), { x: toShare(centre.x, x), y: toShare(centre.y, y) }, 'group')),
    );
  }

  private tag(text: string, share: Share, ...looks: string[]): HTMLElement {
    const tag = document.createElement('span');
    tag.classList.add('label', ...looks);
    tag.textContent = text;
    const { left, top } = this.field.toScreen(share);
    // Set from script, which a strict style policy allows, unlike a style attribute in the page.
    tag.style.left = `${left}px`;
    tag.style.top = `${top}px`;
    return tag;
  }
}
