import { type BufferGeometry, Color, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { solidMaterial } from './model';

type Triple = readonly [number, number, number];

export interface Copy {
  at: Triple;
  color: string;
  size?: number | Triple;
  /** Radians around the upright axis. */
  turn?: number;
}

/** Many copies of one shape in a single draw call. Showing new copies reuses the same memory. */
export class Copies {
  readonly mesh: InstancedMesh;
  private readonly matrix = new Matrix4();
  private readonly color = new Color();
  private shown: readonly Copy[] = [];

  constructor(geometry: BufferGeometry, private readonly most: number, castShadow: boolean) {
    this.mesh = new InstancedMesh(geometry, solidMaterial, most);
    this.mesh.castShadow = castShadow;
    this.mesh.receiveShadow = !castShadow;
    // The copies move around, and all of them are always in view anyway.
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  show(copies: readonly Copy[]): void {
    this.shown = copies.slice(0, this.most);
    this.mesh.count = this.shown.length;
    this.shown.forEach(({ color }, index) => this.mesh.setColorAt(index, this.color.set(color)));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.grow(1);
  }

  /** Scales every copy, from 0 to its full size at 1. */
  grow(part: number): void {
    const upright = new Vector3(0, 1, 0);
    this.shown.forEach(({ at, size = 1, turn = 0 }, index) => {
      const scale = typeof size === 'number' ? new Vector3(size, size, size) : new Vector3(...size);
      const facing = new Quaternion().setFromAxisAngle(upright, turn);
      this.mesh.setMatrixAt(index, this.matrix.compose(new Vector3(...at), facing, scale.multiplyScalar(Math.max(part, 0.001))));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
