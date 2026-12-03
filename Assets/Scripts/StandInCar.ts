// StandInCar.ts — the preview-only stand-in SUV from devpost/design-brief.md.
//
// The real Lens senses nothing about the car: the driver marks the hood edge by
// pinching. In Lens Studio's preview there is no real car, so this component
// builds a simple, real-size SUV from plain light shapes around the preview
// camera's start position, which is the driver's eye:
//   eyes 150 cm above the ground, hood edge 115 cm high and 190 cm ahead,
//   bumper 210 cm ahead, hood 180 cm wide, driver 37 cm left of the centre line.
// Windshield and the driver's side window are open, so the hood edge is visible
// from the seat and the driver marker is visible from outside.
//
// The object's local origin is the driver's eye; local -Z is the car's forward.
// Disable the "Stand-in Car (preview only)" object to remove it.

import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import * as MK from "./MeshKit"

const LABEL_AMBER = new vec4(1, 0.72, 0.12, 1)
const TARGET_AMBER = new vec4(1, 0.72, 0.12, 0.95)

export const TARGET_NAMES = ["HoodTarget_Left", "HoodTarget_Middle", "HoodTarget_Right"]

@component
export class StandInCar extends BaseScriptComponent {
  @input
  @hint("Driver's eye height above the car's ground, cm")
  eyeHeightCm: number = 150

  @input
  @hint("Hood-edge height above the ground, cm")
  hoodEdgeHeightCm: number = 115

  @input
  @hint("Forward distance from the driver's eye to the hood edge, cm")
  eyeToHoodEdgeCm: number = 190

  @input
  @hint("Forward distance from the driver's eye to the front bumper, cm")
  eyeToBumperCm: number = 210

  @input
  @hint("Hood width, cm")
  hoodWidthCm: number = 180

  @input
  @hint("How far the driver sits left of the car's centre line, cm")
  driverLeftOfCentreCm: number = 37

  @input
  @hint("Diameter of each glowing hood target, cm")
  targetDiameterCm: number = 10

  @input
  @hint("Thickness of the stand-in driveway slab under the car; 0 to hide it. The preview's plaza floor is ~170 cm below the starting eye, so 20 cm puts the slab on it.")
  drivewayThicknessCm: number = 20

  @input
  carMaterial: Material

  @input
  glowMaterial: Material

  /** The three pinch targets, left corner, middle, right corner of the hood edge. */
  public targets: SceneObject[] = []
  /** The Interactable on each target, same order as `targets`. */
  public targetInteractables: Interactable[] = []
  /** The glowing sphere under each target (its material is a per-target clone). */
  public targetVisuals: SceneObject[] = []

  private root!: SceneObject

  onAwake(): void {
    this.root = this.getSceneObject()
    this.buildBody()
    this.buildTargets()
    this.buildLabels()
  }

  /** World height of the car's ground. */
  public groundY(): number {
    return this.toWorld(new vec3(0, -this.eyeHeightCm, 0)).y
  }

  /** A world point on the front face of the bumper, on the car's centre line. */
  public bumperFrontPoint(): vec3 {
    const g = -this.eyeHeightCm
    return this.toWorld(new vec3(this.driverLeftOfCentreCm, g + 36, -this.eyeToBumperCm))
  }

  /** The exact hood-edge point each target marks (the target's centre). */
  public hoodEdgePoint(index: number): vec3 {
    return this.targets[index].getTransform().getWorldPosition()
  }

  private toWorld(local: vec3): vec3 {
    return this.root.getTransform().getWorldTransform().multiplyPoint(local)
  }

  private part(name: string, mesh: RenderMesh, pos: vec3, size: vec3, rotXDeg = 0, material?: Material): SceneObject {
    const so = global.scene.createSceneObject(name)
    so.setParent(this.root)
    const t = so.getTransform()
    t.setLocalPosition(pos)
    t.setLocalScale(size)
    if (rotXDeg !== 0) t.setLocalRotation(quat.angleAxis(rotXDeg * MathUtils.DegToRad, vec3.right()))
    const rmv = so.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
    rmv.mesh = mesh
    rmv.mainMaterial = material ?? this.carMaterial
    return so
  }

  private buildBody(): void {
    const box = MK.unitBox()
    // Stand-in driveway. The Evening Outdoor preview's plaza floor is about 170 cm below
    // the preview's starting eye, but the brief puts the eyes 150 cm above the car's
    // ground. This slab is that ground: the car stands on it and the zone is drawn on it.
    if (this.drivewayThicknessCm > 0) {
      const slab = this.carMaterial.clone()
      slab.mainPass.baseColor = new vec4(0.42, 0.43, 0.45, 1)
      this.part("Driveway (stand-in ground)", box,
        new vec3(this.driverLeftOfCentreCm, -this.eyeHeightCm - this.drivewayThicknessCm / 2, -300),
        new vec3(600, this.drivewayThicknessCm, 1200), 0, slab)
    }
    const c = this.driverLeftOfCentreCm // car centre line, x
    const g = -this.eyeHeightCm // ground, y
    const H = g + this.hoodEdgeHeightCm // hood top, y
    const xe = -this.eyeToHoodEdgeCm // hood edge, z
    const xb = -this.eyeToBumperCm // bumper front, z
    const W = this.hoodWidthCm
    const L = c - W / 2
    const R = c + W / 2
    const ws = xe + 100 // windshield base, z
    const clearance = 25
    const belt = g + 95 // door top
    const roofY = g + 178
    const rear = ws + 240

    // Engine block with a flat hood at the hood-edge height, ending exactly at the hood edge.
    this.part("Hood", box, new vec3(c, (g + clearance + H) / 2, (xe + ws) / 2), new vec3(W, H - (g + clearance), ws - xe))
    // Grille, kept below the hood edge so the edge stays the only occluder.
    this.part("Grille", box, new vec3(c, (g + clearance + H - 10) / 2, xe - 5), new vec3(W - 4, H - 10 - (g + clearance), 10))
    // Bumper, its front face at the bumper distance.
    this.part("Front Bumper", box, new vec3(c, g + 36, (xe - 5 + xb) / 2), new vec3(W + 4, 28, xe - 5 - xb))
    // Cabin: floor, door panels up to the belt line, dash, back wall. No glass anywhere.
    this.part("Floor", box, new vec3(c, g + clearance - 2.5, (ws + rear) / 2), new vec3(W, 5, rear - ws))
    this.part("Door Left (driver)", box, new vec3(L + 2, (g + clearance + belt) / 2, (ws + rear) / 2), new vec3(4, belt - g - clearance, rear - ws))
    this.part("Door Right", box, new vec3(R - 2, (g + clearance + belt) / 2, (ws + rear) / 2), new vec3(4, belt - g - clearance, rear - ws))
    this.part("Dash", box, new vec3(c, g + 88.5, ws + 10), new vec3(W - 8, 27, 20))
    this.part("Back Wall", box, new vec3(c, (g + clearance + belt) / 2, rear - 2.5), new vec3(W, belt - g - clearance, 5))
    // Roof and pillars.
    this.part("Roof", box, new vec3(c, roofY + 2, (ws + 50 + rear) / 2), new vec3(W, 4, rear - ws - 50))
    const dz = 50
    const dy = roofY - H
    const len = Math.sqrt(dz * dz + dy * dy)
    const tilt = Math.atan2(dz, dy) * MathUtils.RadToDeg
    this.part("A-Pillar Left", box, new vec3(L + 3, (H + roofY) / 2, ws + dz / 2), new vec3(6, len, 6), tilt)
    this.part("A-Pillar Right", box, new vec3(R - 3, (H + roofY) / 2, ws + dz / 2), new vec3(6, len, 6), tilt)
    for (const [side, x] of [["Left", L + 3], ["Right", R - 3]] as [string, number][]) {
      this.part(`B-Pillar ${side}`, box, new vec3(x, (belt + roofY) / 2, ws + 130), new vec3(6, roofY - belt, 8))
      this.part(`C-Pillar ${side}`, box, new vec3(x, (belt + roofY) / 2, rear - 3), new vec3(6, roofY - belt, 6))
    }
    // Wheels, radius 38 cm.
    const wheel = MK.wheelCylinder()
    for (const [name, x, z] of [
      ["Wheel Front Left", L + 12, xe + 40],
      ["Wheel Front Right", R - 12, xe + 40],
      ["Wheel Rear Left", L + 12, ws + 200],
      ["Wheel Rear Right", R - 12, ws + 200],
    ] as [string, number, number][]) {
      this.part(name, wheel, new vec3(x, g + 38, z), new vec3(24, 38, 38))
    }
  }

  private buildTargets(): void {
    const c = this.driverLeftOfCentreCm
    const H = -this.eyeHeightCm + this.hoodEdgeHeightCm
    const xe = -this.eyeToHoodEdgeCm
    const W = this.hoodWidthCm
    const xs = [c - W / 2, c, c + W / 2]
    const sphere = MK.unitSphere(24)
    const r = this.targetDiameterCm / 2
    for (let i = 0; i < 3; i++) {
      const target = global.scene.createSceneObject(TARGET_NAMES[i])
      target.setParent(this.root)
      target.getTransform().setLocalPosition(new vec3(xs[i], H, xe))

      const visual = global.scene.createSceneObject("Glow")
      visual.setParent(target)
      visual.getTransform().setLocalScale(new vec3(r, r, r))
      const rmv = visual.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
      rmv.mesh = sphere
      const mat = this.glowMaterial.clone()
      mat.mainPass.baseColor = TARGET_AMBER
      rmv.mainMaterial = mat

      // A generous collider (1.8x the visual) so the targets are easy to hit, as the brief asks.
      const collider = target.createComponent("Physics.ColliderComponent") as ColliderComponent
      const shape = Shape.createSphereShape()
      shape.radius = r * 1.8
      collider.shape = shape
      const interactable = target.createComponent(Interactable.getTypeName()) as Interactable

      this.targets.push(target)
      this.targetVisuals.push(visual)
      this.targetInteractables.push(interactable)
    }
  }

  private label(name: string, text: string, size: number, pos: vec3, rot: quat): void {
    const so = global.scene.createSceneObject(name)
    so.setParent(this.root)
    so.getTransform().setLocalPosition(pos)
    so.getTransform().setLocalRotation(rot)
    const t = so.createComponent("Component.Text") as Text
    t.text = text
    t.size = size
    t.depthTest = true
    t.horizontalAlignment = HorizontalAlignment.Center
    t.verticalAlignment = VerticalAlignment.Center
    t.textFill.mode = TextFillMode.Solid
    t.textFill.color = LABEL_AMBER
  }

  private buildLabels(): void {
    const c = this.driverLeftOfCentreCm
    const g = -this.eyeHeightCm
    const H = g + this.hoodEdgeHeightCm
    const xe = -this.eyeToHoodEdgeCm
    // On the hood near the windshield, tilted back to face the driver.
    this.label("Stand-in car label (seat)", "Stand-in car", 120, new vec3(c, H + 0.6, xe + 75),
      quat.angleAxis(-70 * MathUtils.DegToRad, vec3.right()))
    // On the grille, facing forward, for when you are standing in front.
    this.label("Stand-in car label (front)", "Stand-in car", 200, new vec3(c, g + 72, xe - 10.6),
      quat.angleAxis(Math.PI, vec3.up()))
  }
}
