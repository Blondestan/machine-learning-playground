import { Group } from 'three';
import type { Season } from '../season';
import { Model, fieldMaterial } from './model';

const HOODIE = '#3b3a40';
const HOODIE_SHADE = '#2d2c31';
const SKIN = '#e8b48c';
const HAIR = '#4a2f20';
const FRAME = '#17171a';

const HIP = 0.55;
const BOARDING_SECONDS = 0.35;

export interface Motion {
  speed: number;
  /** Seconds since the last frame. */
  delta: number;
  /** Seconds on a running clock, for swaying. */
  time: number;
  /** From 0 to 1. */
  cheer: number;
  ground: number;
  afloat: boolean;
}

/** Dave, after the profile picture: brown curls, dark glasses, a short beard and a charcoal hoodie. */
export class Player {
  readonly root = new Group();
  private readonly body = new Group();
  /** Everything above the hip, so that leaning forward never tips the legs and skis. */
  private readonly upper = new Group();
  private readonly legs: Group[] = [];
  private readonly arms: Group[] = [];
  private readonly boat: Group | null = null;
  private stride = 0;
  private height = 0;
  /** 1 when sitting in the boat, 0 when on foot, and in between during the hop. */
  private aboard = 0;

  constructor(private readonly season: Season) {
    const onSkis = season === 'winter';
    const chest = new Group();
    chest.add(torso(season).build(fieldMaterial), head().build(fieldMaterial));
    chest.position.y = -HIP;
    this.upper.position.y = HIP;
    this.upper.add(chest);
    this.body.add(this.upper);
    for (const side of [-1, 1]) {
      this.legs.push(attach(this.body, leg(onSkis), side * 0.16, HIP));
      this.arms.push(attach(chest, arm(onSkis), side * 0.37, 1.12));
    }
    this.root.add(this.body);
    if (season === 'summer') {
      this.boat = rowingBoat().build(fieldMaterial);
      this.root.add(this.boat);
      this.body.scale.setScalar(0.78);
      this.aboard = 1;
    }
  }

  get isInBoat(): boolean {
    return this.boat?.visible ?? false;
  }

  animate({ speed, delta, time, cheer, ground, afloat }: Motion): void {
    const effort = Math.min(speed / 4, 1);
    this.stride += speed * delta * 2.6;
    const swing = Math.sin(this.stride) * 0.75 * effort;
    // Climbing is quick and sinking is slower, so feet never dip into a step.
    this.height += (ground - this.height) * Math.min(1, delta * (ground > this.height ? 30 : 12));

    this.board(afloat, delta);
    if (this.season === 'winter') {
      this.upper.rotation.x = effort * 0.25;
      this.swing(this.arms, -0.5 + swing * 0.7, -0.5 + swing * 0.7);
    } else {
      const stepping = 1 - this.aboard;
      this.swing(this.legs, swing * stepping, -swing * stepping);
      this.swing(this.arms, -swing * stepping, swing * stepping);
    }
    this.arms.forEach((joint, index) => {
      joint.rotation.z = (index === 0 ? -1 : 1) * (0.12 + cheer * 2.5);
    });

    const bounce = Math.abs(Math.cos(this.stride)) * 0.05 * effort * (this.season === 'winter' ? 0 : 1 - this.aboard);
    const hop = Math.sin(this.aboard * Math.PI) * 0.45;
    this.body.position.set(0, 0.12 * this.aboard + bounce + hop, -0.1 * this.aboard);
    this.root.rotation.z = Math.sin(time * 1.7) * 0.05 * this.aboard;
    this.root.position.y =
      this.height + Math.sin(time * 2.1) * 0.05 * this.aboard + Math.abs(Math.sin(time * 8)) * 0.4 * cheer;
  }

  /** The boat shrinks away while the player hops out, and grows back for the hop in. */
  private board(afloat: boolean, delta: number): void {
    if (!this.boat) return;
    const step = delta / BOARDING_SECONDS;
    this.aboard = afloat ? Math.min(1, this.aboard + step) : Math.max(0, this.aboard - step);
    this.boat.visible = this.aboard > 0;
    this.boat.scale.setScalar(Math.max(this.aboard, 0.01));
  }

  private swing([left, right]: Group[], leftAngle: number, rightAngle: number): void {
    if (left) left.rotation.x = leftAngle;
    if (right) right.rotation.x = rightAngle;
  }
}

function attach(parent: Group, model: Model, x: number, y: number): Group {
  const joint = model.build(fieldMaterial);
  joint.position.set(x, y, 0);
  parent.add(joint);
  return joint;
}

function torso(season: Season): Model {
  const model = new Model()
    .box([0.62, 0.66, 0.36], HOODIE, { at: [0, 0.86, 0] })
    .box([0.22, 0.4, 0.02], '#8b8783', { at: [0, 1, 0.185] })
    .box([0.03, 0.26, 0.03], '#d9d4cc', { at: [-0.13, 0.98, 0.2] })
    .box([0.03, 0.26, 0.03], '#d9d4cc', { at: [0.13, 0.98, 0.2] })
    .box([0.07, 0.07, 0.02], '#3f78a8', { at: [0.21, 1.02, 0.19] })
    .box([0.07, 0.07, 0.02], '#f2c63d', { at: [0.25, 0.97, 0.195] })
    .ball(0.26, HOODIE_SHADE, { at: [0, 1.16, -0.2], size: [1.2, 0.7, 0.7] });
  if (season === 'winter') {
    model
      .ring(0.2, 0.08, '#b0232c', { at: [0, 1.24, 0], turn: [Math.PI / 2, 0, 0] }, 10)
      .box([0.13, 0.42, 0.06], '#b0232c', { at: [-0.14, 1.02, 0.23], turn: [0, 0, 0.1] });
  }
  return model;
}

function head(): Model {
  const model = new Model()
    .ball(0.36, SKIN, { at: [0, 1.56, 0], size: [0.95, 1.05, 0.95] }, 2)
    .ball(0.33, '#6b4632', { at: [0, 1.43, 0.045], size: [0.98, 0.72, 0.98] }, 2)
    .box([0.2, 0.05, 0.05], '#c98574', { at: [0, 1.42, 0.345] })
    .box([0.08, 0.12, 0.08], SKIN, { at: [0, 1.55, 0.36] });
  for (const side of [-1, 1]) {
    model
      .box([0.1, 0.1, 0.03], '#fffaf0', { at: [side * 0.14, 1.62, 0.32] })
      .box([0.06, 0.08, 0.03], '#3a2316', { at: [side * 0.14, 1.62, 0.34] })
      .ring(0.115, 0.024, FRAME, { at: [side * 0.145, 1.62, 0.365] }, 8)
      .box([0.03, 0.03, 0.34], FRAME, { at: [side * 0.31, 1.64, 0.2] })
      .box([0.16, 0.035, 0.04], HAIR, { at: [side * 0.145, 1.78, 0.33], turn: [0, 0, -side * 0.1] })
      .ball(0.08, SKIN, { at: [side * 0.35, 1.56, 0] });
  }
  model.box([0.07, 0.03, 0.03], FRAME, { at: [0, 1.64, 0.375] });
  for (let i = 0; i < 26; i++) {
    // A spiral over the top and back of the head, open at the face.
    const drop = i / 26;
    const angle = i * 2.4;
    const reach = 0.12 + drop * 0.24;
    const z = Math.sin(angle) * reach;
    const y = 2 - drop * 0.4;
    if (z > 0.12 && y < 1.86) continue;
    model.ball(0.14, i % 3 ? HAIR : '#5c3c29', { at: [Math.cos(angle) * reach, y, z - 0.03] });
  }
  return model;
}

function leg(onSki: boolean): Model {
  const model = new Model()
    .box([0.22, 0.46, 0.24], '#34507a', { at: [0, -0.22, 0] })
    .box([0.24, 0.13, 0.36], '#f4efe6', { at: [0, onSki ? -0.42 : -0.48, 0.05] });
  if (onSki) {
    model
      .box([0.19, 0.06, 1.45], '#b0232c', { at: [0, -0.51, 0.02] })
      .box([0.19, 0.06, 0.28], '#b0232c', { at: [0, -0.45, 0.85], turn: [-0.5, 0, 0] });
  }
  return model;
}

function arm(withPole: boolean): Model {
  const model = new Model()
    .box([0.17, 0.5, 0.2], HOODIE_SHADE, { at: [0, -0.22, 0] })
    .ball(0.1, withPole ? '#b0232c' : SKIN, { at: [0, -0.51, 0] });
  if (withPole) model.tube(0.02, 0.02, 1.05, '#26303a', { at: [0, -0.54, -0.18], turn: [0.45, 0, 0] }, 5);
  return model;
}

function rowingBoat(): Model {
  return new Model()
    .tube(0.5, 0.34, 0.36, '#7a4a28', { at: [0, 0.1, 0], size: [0.85, 1, 1.7] }, 10)
    .ring(0.5, 0.05, '#e3b04b', { at: [0, 0.28, 0], turn: [Math.PI / 2, 0, 0], size: [0.85, 1.7, 1] }, 12)
    .tube(0.04, 0.05, 1.9, '#4f3421', { at: [0, 1.1, -0.5] }, 6)
    .box([0.95, 0.95, 0.05], '#fbf3df', { at: [0, 1.4, -0.44], turn: [-0.08, 0, 0] })
    .box([0.36, 0.22, 0.03], '#b2362a', { at: [0.2, 2.02, -0.5] });
}
