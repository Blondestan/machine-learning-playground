import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  Mesh,
  type Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { type Dot, type Figure, toShare } from '../lessons/figure';
import type { Point } from '../ml/statistics';
import type { Daylight } from '../daylight';
import type { Season } from '../season';
import type { Field, Share } from '../ui/field';
import { Player } from './characters';
import { type Copy, Copies } from './copies';
import { bakeLamps, halos, swarm } from './lamps';
import { moodFor } from './lighting';
import { MARKERS, pennant } from './markers';
import { Model, fieldMaterial, glowMaterial, groundMaterial, lampPower } from './model';
import { shortestTurn } from './movement';
import { NIGHTS, lightChain } from './night';
import { seededRandom } from './random';
import { type Scenery, buildScenery } from './scenery';
import { INKS, THEMES, type Theme, colorOf } from './themes';

/** Half the width and depth of the field that the numbers stand on. */
const HALF = { x: 5.2, z: 4.6 };
const RIM = 0.45;
const FIELD_TOP = 0.08;
const DRIFT_AREA = { width: 32, height: 12, depth: 28 };
const SPEED = 9;
const PLAYER_SIZE = 0.72;
const GROW_SECONDS = 0.5;
const MOST_DOTS = 1100;
const MOST_STROKES = 1700;
/** How much ground around the middle has to fit on the screen, labels included. */
const IN_VIEW = { x: 6.95, z: 6.2 };
/** Where the lanterns stand at night. */
const CORNERS = { x: HALF.x + 1.15, z: HALF.z + 1.05 };

/** The 3D landscape with the field of numbers. It draws figures but knows nothing about the lessons. */
export class World implements Field {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(36, 1, 1, 90);
  private readonly theme: Theme;
  private readonly player: Player;
  private readonly water: Mesh | null;
  private readonly drift: Points<BufferGeometry, PointsMaterial> | null;
  private readonly ground: Mesh;
  private readonly scenery: Scenery;
  private readonly sky = new Color();
  private readonly fog = new Fog(0);
  private readonly sun = new DirectionalLight();
  private readonly ambient = new HemisphereLight();
  /** Everything that shows only after dark. Made when it first gets dark. */
  private night: { parts: Object3D[]; shines: PointsMaterial[]; animate: ((time: number) => void) | null } | null = null;
  private readonly colored: Copies;
  private readonly fixed: Copies;
  private readonly strokes: Copies;
  private readonly rings: Copies;
  private readonly flag: Copies;
  private readonly target = new Vector3(0, 0, HALF.z);
  private readonly raycaster = new Raycaster();
  private lastFrame = 0;
  private grown = 1;
  private shownDots = '';

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly season: Season,
    layout: number,
    private readonly calm: boolean,
  ) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.theme = THEMES[season];

    this.scene.background = this.sky;
    this.scene.fog = this.fog;
    this.addLights();

    this.ground = this.buildGround();
    this.water = season === 'summer' ? this.ground : null;
    this.scenery = buildScenery(season, layout);
    this.scene.add(this.ground, this.buildField().build(fieldMaterial), this.scenery.day);

    const marker = MARKERS[season]();
    this.colored = new Copies(marker.colored.bake(), MOST_DOTS, true);
    this.fixed = new Copies(marker.fixed.bake(), MOST_DOTS, true);
    this.strokes = new Copies(new Model().box([1, 1, 1], '#ffffff').bake(), MOST_STROKES, false);
    this.rings = new Copies(new Model().ring(1, 0.14, '#ffffff', { turn: [Math.PI / 2, 0, 0] }, 24).bake(), MOST_DOTS, false);
    this.flag = new Copies(pennant(INKS.mine, INKS.line).bake(), 1, true);
    for (const { mesh } of [this.colored, this.fixed, this.strokes, this.rings, this.flag]) this.scene.add(mesh);

    this.player = new Player(season);
    this.player.root.position.copy(this.target);
    this.player.root.scale.setScalar(PLAYER_SIZE);
    this.scene.add(this.player.root);

    this.drift = calm ? null : this.buildDrift();
    if (this.drift) this.scene.add(this.drift);
    this.resize();
  }

  start(): void {
    this.renderer.setAnimationLoop((now) => this.frame(now / 1000));
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null);
    this.renderer.dispose();
  }

  resize(): void {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (width === 0 || height === 0) return;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.setSize(width, height, false);

    this.camera.aspect = width / height;
    const reach = Math.tan((this.camera.fov / 2) * (Math.PI / 180));
    const distance = Math.max(IN_VIEW.z / reach, IN_VIEW.x / (reach * this.camera.aspect) + 1.5);
    this.camera.position.set(0, distance * 0.79, distance * 0.61);
    this.camera.lookAt(0, 0, 0.1);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();

    this.fog.near = distance + 5;
    this.fog.far = distance + 30;
  }

  toScreen({ x, y }: Share): { left: number; top: number } {
    const point = new Vector3(...onGround({ x, y }, FIELD_TOP)).project(this.camera);
    const { clientWidth, clientHeight } = this.canvas;
    return { left: ((point.x + 1) / 2) * clientWidth, top: ((1 - point.y) / 2) * clientHeight };
  }

  fromScreen(clientX: number, clientY: number): Share {
    const box = this.canvas.getBoundingClientRect();
    const pointer = new Vector2(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2);
    this.raycaster.setFromCamera(pointer, this.camera);
    const hit = this.raycaster.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -FIELD_TOP), new Vector3());
    if (!hit) return { x: 0.5, y: 1 };
    return { x: (hit.x / HALF.x + 1) / 2, y: (1 - hit.z / HALF.z) / 2 };
  }

  moveTo(share: Share): void {
    this.target.set(...onGround(share, 0));
  }

  show(figure: Figure): void {
    const place = (point: Point, height: number): [number, number, number] =>
      onGround({ x: toShare(point.x, figure.x), y: toShare(point.y, figure.y) }, height);
    const ground = FIELD_TOP + 0.01;

    const dots = figure.dots.map((dot) => ({ dot, at: place(dot, FIELD_TOP) }));
    this.colored.show(dots.map(({ dot, at }) => ({ at, color: colorOf(dot.look, this.theme), size: sizeOf(dot) })));
    this.fixed.show(dots.map(({ dot, at }) => ({ at, color: '#ffffff', size: sizeOf(dot) })));
    this.flag.show(dots.filter(({ dot }) => dot.isMine).map(({ at }) => ({ at, color: '#ffffff' })));
    this.rings.show([
      ...dots.filter(({ dot }) => dot.look === 'odd').map(({ at }) => ({ at, color: INKS.odd, size: 0.34 })),
      ...figure.centres.map((centre, group) => ({ at: place(centre, ground), color: colorOf(group, this.theme), size: 0.62 })),
    ]);

    const { grid, band } = this.theme.field;
    this.strokes.show([
      ...figure.bands.map(({ x, low, high }) => {
        const [left, , bottom] = place({ x: x - 0.44, y: low }, 0);
        const [right, , top] = place({ x: x + 0.44, y: high }, 0);
        const middle: [number, number, number] = [(left + right) / 2, FIELD_TOP + 0.004, (bottom + top) / 2];
        return { at: middle, color: band, size: [right - left, 0.02, bottom - top] as const };
      }),
      ...figure.x.ticks.map(({ at }) => ({ at: place({ x: at, y: (figure.y.min + figure.y.max) / 2 }, FIELD_TOP), color: grid, size: [0.035, 0.012, HALF.z * 2] as const })),
      ...figure.y.ticks.map(({ at }) => ({ at: place({ x: (figure.x.min + figure.x.max) / 2, y: at }, FIELD_TOP), color: grid, size: [HALF.x * 2, 0.012, 0.035] as const })),
      ...figure.strokes.map(({ from, to, kind }) => {
        const isLine = kind === 'line';
        return beam(place(from, ground), place(to, ground), isLine ? INKS.line : INKS.miss, isLine ? 0.11 : 0.035);
      }),
    ]);

    // Only new numbers grow out of the ground. A changed colour or line does not replant the field.
    const key = JSON.stringify(dots.map(({ at }) => at));
    if (key !== this.shownDots && !this.calm) this.grown = 0;
    this.shownDots = key;
  }

  light(light: Daylight): void {
    const mood = moodFor(this.theme, light);
    this.sky.copy(mood.sky);
    this.fog.color.copy(mood.sky);
    this.sun.color.copy(mood.sun);
    this.sun.intensity = mood.sunPower;
    this.ambient.color.copy(mood.above);
    this.ambient.groundColor.copy(mood.below);
    this.ambient.intensity = mood.ambient;
    const { hasDrift, groundTint } = NIGHTS[this.season];
    groundMaterial.color.set('#ffffff');
    if (groundTint) groundMaterial.color.lerp(new Color(groundTint), 1 - light.day);
    if (this.drift) {
      const { material } = this.drift;
      material.color.set(this.theme.drift.color).multiply(mood.shade.lerp(new Color('#ffffff'), 0.5));
      material.opacity = hasDrift ? 1 : 1 - light.lamps;
    }

    lampPower.value = light.lamps;
    if (light.lamps > 0) this.night ??= this.addNight();
    if (!this.night) return;
    for (const part of this.night.parts) part.visible = light.lamps > 0;
    for (const shine of this.night.shines) shine.opacity = light.lamps;
  }

  /** Lanterns around the field, lights on the scenery, a light for the player, and fireflies. */
  private addNight(): NonNullable<World['night']> {
    const { lantern, carried, flies, hasLightChain } = NIGHTS[this.season];
    const stands = [-1, 1].flatMap((x) =>
      [-1, 1].map((z) => new Model().include(lantern(), { at: [x * CORNERS.x, 0, z * CORNERS.z], turn: [0, x > 0 ? 0 : 0.3, 0] })),
    );
    const chain = hasLightChain ? lightChain({ x: HALF.x + RIM + 0.08, z: HALF.z + RIM + 0.08 }) : new Model();
    const torch = carried?.() ?? new Model();

    const fixed = [this.scenery.night, ...[...stands, chain].map((model) => model.build())];
    const nearby = stands.map(({ lamps }) => lamps);
    const groups = [...this.scenery.lamps, ...nearby, chain.lamps];
    for (const shape of [this.ground, ...[this.scenery.day, ...fixed].flatMap(({ children }) => children)]) {
      if (shape instanceof Mesh && shape.material !== glowMaterial) bakeLamps(shape.geometry, groups);
    }

    const shines = [halos(this.scenery.lamps.flat(), 2.4), halos(nearby.flatMap((lamps) => lamps.slice(0, 1)), 3.4), halos(chain.lamps, 1.2)];
    const swarming = flies && !this.calm ? swarm(flies, HALF, seededRandom(5)) : null;
    if (swarming) shines.push(swarming.points);
    this.scene.add(...fixed, ...shines);

    const onPlayer = [torch.build(fieldMaterial), halos(torch.lamps, 2.4)];
    this.player.root.add(...onPlayer);
    return {
      parts: [...fixed, ...shines, ...onPlayer],
      shines: [...shines, ...onPlayer.filter((part) => part instanceof Points)].map(({ material }) => material as PointsMaterial),
      animate: swarming?.animate ?? null,
    };
  }

  private frame(time: number): void {
    const delta = Math.min(time - this.lastFrame, 0.05);
    this.lastFrame = time;
    this.movePlayer(delta, time);
    if (this.grown < 1) {
      this.grown = Math.min(1, this.grown + delta / GROW_SECONDS);
      for (const copies of [this.colored, this.fixed]) copies.grow(1 + 2.7 * (this.grown - 1) ** 3 + 1.7 * (this.grown - 1) ** 2);
    }
    if (!this.calm) {
      if (this.water) this.animateWater(this.water, time);
      if (this.drift) this.animateDrift(this.drift, delta, time);
      if (lampPower.value > 0) this.night?.animate?.(time);
    }
    this.renderer.render(this.scene, this.camera);
  }

  private movePlayer(delta: number, time: number): void {
    const { root } = this.player;
    const gap = { x: this.target.x - root.position.x, z: this.target.z - root.position.z };
    const distance = Math.hypot(gap.x, gap.z);
    const step = distance > 0.03 ? Math.min(distance, SPEED * delta * Math.min(1, 0.25 + distance / 2)) : 0;
    if (step > 0) {
      root.position.x += (gap.x / distance) * step;
      root.position.z += (gap.z / distance) * step;
    }
    const speed = delta > 0 ? step / delta : 0;
    const heading = speed > 0.4 ? Math.atan2(gap.x, gap.z) : 0;
    root.rotation.y += shortestTurn(root.rotation.y, heading) * Math.min(1, delta * 9);
    const afloat = this.season === 'summer';
    this.player.animate({ speed, delta, time: this.calm ? 0 : time, cheer: 0, ground: afloat ? 0 : FIELD_TOP, afloat });
  }

  private animateWater(water: Mesh, time: number): void {
    const position = water.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const z = position.getZ(i);
      position.setY(i, Math.sin(x * 0.7 + time * 1.1) * 0.07 + Math.cos(z * 0.9 + x * 0.3 + time * 0.8) * 0.07 - 0.16);
    }
    position.needsUpdate = true;
    water.geometry.computeVertexNormals();
  }

  private animateDrift(drift: Points, delta: number, time: number): void {
    const { fall, sway } = this.theme.drift;
    const position = drift.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i) - fall * delta;
      position.setX(i, position.getX(i) + Math.sin(time + i) * sway * delta);
      position.setY(i, y < 0 ? DRIFT_AREA.height : y);
    }
    position.needsUpdate = true;
  }

  private addLights(): void {
    const { sun: light } = this;
    light.position.set(...this.theme.sun.from);
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    light.shadow.radius = 3;
    light.shadow.normalBias = 0.04;
    Object.assign(light.shadow.camera, { left: -19, right: 19, top: 19, bottom: -15, near: 1, far: 50 });
    this.scene.add(light, this.ambient);
  }

  private buildGround(): Mesh {
    const plane = new PlaneGeometry(76, 76, 44, 44);
    plane.rotateX(-Math.PI / 2);
    const random = seededRandom(7);
    const position = plane.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const fromField = Math.max(Math.abs(position.getX(i)), Math.abs(position.getZ(i)));
      const bump = fromField > 9 && this.season !== 'summer' ? random() * 0.3 - 0.2 : 0;
      position.setXYZ(i, position.getX(i) + random() * 0.7, bump, position.getZ(i) + random() * 0.7);
    }

    const geometry = plane.toNonIndexed();
    const shades = this.theme.ground.map((color) => new Color(color));
    const colors = new Float32Array(geometry.getAttribute('position').count * 3);
    for (let i = 0; i < colors.length; i += 9) {
      const shade = shades[random() > 0.5 ? 1 : 0] ?? new Color();
      for (let corner = 0; corner < 9; corner += 3) shade.toArray(colors, i + corner);
    }
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    geometry.computeVertexNormals();

    const ground = new Mesh(geometry, groundMaterial);
    ground.receiveShadow = true;
    return ground;
  }

  private buildField(): Model {
    const { rim, top } = this.theme.field;
    const width = (HALF.x + RIM) * 2;
    const depth = (HALF.z + RIM) * 2;
    return new Model()
      .box([width + 0.3, 0.1, depth + 0.3], rim, { at: [0, FIELD_TOP - 0.07, 0] })
      .box([width, 0.1, depth], top, { at: [0, FIELD_TOP - 0.05, 0] });
  }

  private buildDrift(): Points<BufferGeometry, PointsMaterial> {
    const { color, count, size } = this.theme.drift;
    const random = seededRandom(11);
    const spots = new Float32Array(count * 3);
    for (let i = 0; i < spots.length; i += 3) {
      spots[i] = (random() - 0.5) * DRIFT_AREA.width;
      spots[i + 1] = random() * DRIFT_AREA.height;
      spots[i + 2] = (random() - 0.5) * DRIFT_AREA.depth;
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(spots, 3));
    return new Points(geometry, new PointsMaterial({ color, size, transparent: true }));
  }
}

function onGround({ x, y }: Share, height: number): [number, number, number] {
  return [(x * 2 - 1) * HALF.x, height, (1 - y * 2) * HALF.z];
}

function sizeOf({ look, isMine }: Dot): number {
  return look === 'odd' || isMine ? 1.25 : 0.9;
}

function beam(from: readonly [number, number, number], to: readonly [number, number, number], color: string, width: number): Copy {
  const across = { x: to[0] - from[0], z: to[2] - from[2] };
  return {
    at: [(from[0] + to[0]) / 2, from[1] + width / 2, (from[2] + to[2]) / 2],
    color,
    size: [width, width, Math.hypot(across.x, across.z)],
    turn: Math.atan2(across.x, across.z),
  };
}
