import {
  BackSide,
  type Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Vector3,
} from 'three';

const UP = new Vector3(0, 1, 0);

/**
 * An arrow whose length means something, so nothing here stretches, cuts or hides it. The head is narrower than the ball it
 * starts from: pointing at the viewer it looks like a dot inside a ring, and pointing away it is hidden behind.
 */
export class Arrow extends Group {
  readonly tip = new Vector3();
  /** Makes the arrow thicker, never longer, so it can still be seen on a small screen. */
  thickness = 1;
  private readonly shaft: Mesh;
  private readonly head: Mesh;
  private readonly headLength: number;

  constructor(color: Color, headRadius: number) {
    super();
    this.headLength = headRadius * 3.6;
    // Lit a little, so the head reads as a cone. Mostly its own colour, so it still matches the key.
    const material = new MeshLambertMaterial({
      color: color.clone().multiplyScalar(0.45),
      emissive: color.clone().multiplyScalar(0.7),
    });
    this.shaft = new Mesh(new CylinderGeometry(headRadius * 0.36, headRadius * 0.36, 1, 12), material);
    this.head = new Mesh(new ConeGeometry(headRadius, this.headLength, 24), material);
    this.add(this.shaft, this.head);
  }

  /** A thin edge of another colour, so that the arrow stands out from whatever is behind it. */
  outline(color: Color, headRadius: number): void {
    const material = new MeshBasicMaterial({ color, side: BackSide, depthWrite: false });
    const edge = headRadius * 0.22;
    const shaft = new Mesh(new CylinderGeometry(headRadius * 0.36 + edge, headRadius * 0.36 + edge, 1, 12), material);
    const long = this.headLength + 4 * edge;
    const head = new Mesh(new ConeGeometry(headRadius + 1.6 * edge, long, 24).translate(0, edge * 0.9, 0), material);
    // After everything else that is solid, and then the arrow itself on top.
    shaft.renderOrder = head.renderOrder = 3;
    this.shaft.renderOrder = this.head.renderOrder = 4;
    this.shaft.add(shaft);
    this.head.add(head);
  }

  /** Starts at the surface of a ball, so all of its length can be seen. `direction` is a unit vector. A length of 0 hides it. */
  point(middle: Vector3, ballRadius: number, direction: Vector3, length: number): void {
    this.visible = length > 0;
    if (!this.visible) return;
    // A short arrow gets a smaller head, never a false length.
    const head = Math.min(this.headLength * this.thickness, length * 0.6);
    const shaft = length - head;
    this.head.scale.setScalar(head / this.headLength);
    this.head.position.y = shaft + head / 2;
    this.shaft.scale.set(this.thickness, shaft, this.thickness);
    this.shaft.position.y = shaft / 2;
    this.position.copy(middle).addScaledVector(direction, ballRadius);
    this.quaternion.setFromUnitVectors(UP, direction);
    this.tip.copy(this.position).addScaledVector(direction, length);
  }
}
