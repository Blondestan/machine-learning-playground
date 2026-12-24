import { type Dot, type Figure, toShare } from '../lessons/figure';
import type { Point } from '../ml/statistics';
import type { Season } from '../season';
import { INKS, THEMES, colorOf } from '../world/themes';
import type { Field, Share } from './field';

const SVG = 'http://www.w3.org/2000/svg';
/** Room for the labels around the chart, in pixels. */
const MARGIN = { left: 64, right: 24, top: 24, bottom: 56 };

/** The same figures as a plain chart, for devices without 3D. */
export class FlatField implements Field {
  private figure: Figure | null = null;
  private here: Share = { x: 0.5, y: 0 };

  constructor(
    private readonly drawing: SVGSVGElement,
    private readonly season: Season,
  ) {}

  show(figure: Figure): void {
    this.figure = figure;
    this.draw();
  }

  resize(): void {
    this.draw();
  }

  moveTo(share: Share): void {
    this.here = share;
    this.draw();
  }

  toScreen({ x, y }: Share): { left: number; top: number } {
    const { width, height } = this.size();
    return { left: MARGIN.left + x * width, top: MARGIN.top + (1 - y) * height };
  }

  fromScreen(clientX: number, clientY: number): Share {
    const box = this.drawing.getBoundingClientRect();
    const { width, height } = this.size();
    return { x: (clientX - box.left - MARGIN.left) / width, y: 1 - (clientY - box.top - MARGIN.top) / height };
  }

  private size(): { width: number; height: number } {
    const { clientWidth, clientHeight } = this.drawing;
    return {
      width: Math.max(1, clientWidth - MARGIN.left - MARGIN.right),
      height: Math.max(1, clientHeight - MARGIN.top - MARGIN.bottom),
    };
  }

  private draw(): void {
    const { figure } = this;
    if (!figure) return;
    const theme = THEMES[this.season];
    const { field } = theme;
    const at = (point: Point) => this.toScreen({ x: toShare(point.x, figure.x), y: toShare(point.y, figure.y) });
    const line = (from: Point, to: Point, color: string, width: number): SVGElement => {
      const [start, end] = [at(from), at(to)];
      return shape('line', { x1: start.left, y1: start.top, x2: end.left, y2: end.top, stroke: color, 'stroke-width': width });
    };
    const circle = (centre: { left: number; top: number }, radius: number, look: Record<string, string | number>): SVGElement =>
      shape('circle', { cx: centre.left, cy: centre.top, r: radius, ...look });

    const { x, y } = figure;
    const { width, height } = this.size();
    this.drawing.replaceChildren(
      shape('rect', { x: MARGIN.left, y: MARGIN.top, width, height, fill: field.top }),
      ...figure.bands.map((band) => {
        const corner = at({ x: band.x - 0.44, y: band.high });
        const opposite = at({ x: band.x + 0.44, y: band.low });
        return shape('rect', { x: corner.left, y: corner.top, width: opposite.left - corner.left, height: opposite.top - corner.top, fill: field.band });
      }),
      ...x.ticks.map((tick) => line({ x: tick.at, y: y.min }, { x: tick.at, y: y.max }, field.grid, 1)),
      ...y.ticks.map((tick) => line({ x: x.min, y: tick.at }, { x: x.max, y: tick.at }, field.grid, 1)),
      ...figure.strokes.map(({ from, to, kind }) => line(from, to, INKS[kind], kind === 'line' ? 3 : 1)),
      ...figure.dots.map((dot) => circle(at(dot), radiusOf(dot), { fill: colorOf(dot.look, theme), stroke: field.top, 'stroke-width': 1 })),
      ...figure.dots.filter(({ look }) => look === 'odd').map((dot) => circle(at(dot), 11, { fill: 'none', stroke: INKS.odd, 'stroke-width': 2 })),
      ...figure.dots.filter(({ isMine }) => isMine).map((dot) => circle(at(dot), 14, { fill: 'none', stroke: INKS.line, 'stroke-width': 3 })),
      ...figure.centres.map((centre, group) => circle(at(centre), 18, { fill: 'none', stroke: colorOf(group, theme), 'stroke-width': 3 })),
      circle(this.toScreen(this.here), 5, { fill: 'none', stroke: INKS.line, 'stroke-width': 2 }),
    );
  }
}

function radiusOf({ look, isMine }: Dot): number {
  return look === 'odd' || isMine ? 6 : 5;
}

function shape(name: string, attributes: Record<string, string | number>): SVGElement {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
}
