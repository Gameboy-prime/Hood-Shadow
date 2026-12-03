// StandInCar.ts — the preview-only stand-in SUV from devpost/design-brief.md.
//
// The real Lens senses nothing about the car: the driver marks the hood edge by
// pinching. In Lens Studio's preview there is no real car, so this component builds
// a real-size SUV around the preview camera's start position, which is the driver's eye:
//   eyes 150 cm above the ground, hood edge 115 cm high and 190 cm ahead,
//   bumper 210 cm ahead, hood 180 cm wide, driver 37 cm left of the centre line.
// It is styled like a design-studio model (pearl paint, gloss-black roof and pillars,
// tinted glass, alloy wheels) so the preview reads as a real car, and it says
// "STAND-IN" on both number plates and on the hood. Nothing but the hood's top
// surface reaches the hood-edge height, so the hood edge is the one occluder the
// maths uses. The glass is see-through, so the hood edge is visible from the seat and
// the driver marker is visible from outside.
//
// The object's local origin is the driver's eye; local -Z is the car's forward.
// Disable the "Stand-in Car (preview only)" object to remove it.

import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import * as MK from "./MeshKit"

export const TARGET_NAMES = ["HoodTarget_Left", "HoodTarget_Middle", "HoodTarget_Right"]

const DEG = MathUtils.DegToRad
const TARGET_AMBER = new vec4(1, 0.72, 0.12, 0.95)
const WHITE = new vec4(1, 1, 1, 1)
/** The glowing pin head floats this far above the hood-edge point it marks, on a thin stem. */
const PIN_LIFT_CM = 8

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
  /** The glowing pin head of each target (child 0; its material is a per-target clone). */
  public targetVisuals: SceneObject[] = []

  private targetDecor: SceneObject[][] = []
  private targetHaloMats: Material[] = []
  private root!: SceneObject

  // Key dimensions in the car's local space (cm), from the inputs.
  private c = 0 // car centre line, x
  private g = 0 // ground, y
  private H = 0 // hood top, y
  private xe = 0 // hood edge, z
  private xb = 0 // front bumper face, z
  private W = 0 // hood width
  private hw = 0 // body half-width
  private ws = 0 // windshield base (hood rear), z
  private zf = 0 // front axle, z
  private zr = 0 // rear axle, z
  private rear = 0 // tailgate face, z
  private belt = 0 // window sill, y
  private roof = 0 // roof top, y
  private bottom = 0 // body underside, y
  private wheelR = 37

  // Materials.
  private paint!: Material
  private gloss!: Material
  private trim!: Material
  private rubber!: Material
  private alloy!: Material
  private cabin!: Material
  private well!: Material
  private concrete!: Material
  private plate!: Material
  private glassFront!: Material
  private glassSide!: Material
  private lampWhite!: Material
  private lampRed!: Material

  // The sloped front face, for placing lamps and the grille on it.
  private faceMid = vec3.zero()
  private faceUp = vec3.up()
  private faceOut = vec3.forward()
  private faceTilt = 0
  private faceLen = 0

  onAwake(): void {
    this.root = this.getSceneObject()
    this.dims()
    this.makeMaterials()
    this.buildGround()
    this.buildBody()
    this.buildGreenhouse()
    this.buildCabin()
    this.buildWheels()
    this.buildLamps()
    this.buildLabels()
    this.buildTargets()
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

  /** Show or hide everything drawn for one target (pin head, stem, edge dot, number). */
  public showTarget(index: number, on: boolean): void {
    if (this.targetVisuals[index].enabled !== on) this.targetVisuals[index].enabled = on
    this.targetDecor[index].forEach((so) => {
      if (so.enabled !== on) so.enabled = on
    })
  }

  /** Colour one target's pin head; its soft halo follows at a fifth of the opacity. */
  public tintTarget(index: number, color: vec4): void {
    const rmv = this.targetVisuals[index].getComponent("Component.RenderMeshVisual") as RenderMeshVisual
    rmv.mainMaterial.mainPass.baseColor = color
    this.targetHaloMats[index].mainPass.baseColor = new vec4(color.x, color.y, color.z, color.w * 0.2)
  }

  private toWorld(local: vec3): vec3 {
    return this.root.getTransform().getWorldTransform().multiplyPoint(local)
  }

  // ─── Setup ─────────────────────────────────────────────────────────────────

  private dims(): void {
    this.c = this.driverLeftOfCentreCm
    this.g = -this.eyeHeightCm
    this.H = this.g + this.hoodEdgeHeightCm
    this.xe = -this.eyeToHoodEdgeCm
    this.xb = -this.eyeToBumperCm
    this.W = this.hoodWidthCm
    this.hw = this.W / 2 + 5 // the hood sits between the front fenders
    this.ws = this.xe + 102
    this.zf = this.xb + 90
    this.zr = this.zf + 280
    this.rear = this.zr + 72
    this.belt = this.H - 12
    this.roof = this.g + 179
    this.bottom = this.g + 24
  }

  private pbr(color: vec4, metallic: number, roughness: number): Material {
    const m = this.carMaterial.clone()
    m.mainPass.baseColor = color
    m.mainPass.metallic = metallic
    m.mainPass.roughness = roughness
    return m
  }

  private flat(color: vec4): Material {
    const m = this.glowMaterial.clone()
    m.mainPass.baseColor = color
    m.mainPass.twoSided = true
    if (color.w < 1) {
      m.mainPass.blendMode = BlendMode.Normal
      m.mainPass.depthWrite = false
    }
    return m
  }

  private makeMaterials(): void {
    // The preview simulates the glasses' additive display: dark colours turn see-through.
    // So the "dark" parts are mid greys and blue-greys that still read as darker trim,
    // and the wheel wells are the darkest, letting the background show through as shadow.
    this.paint = this.pbr(new vec4(0.92, 0.93, 0.95, 1), 0.3, 0.24)
    this.gloss = this.pbr(new vec4(0.5, 0.56, 0.64, 1), 0.55, 0.2) // roof and pillars: titanium blue-grey
    this.trim = this.pbr(new vec4(0.3, 0.32, 0.35, 1), 0.1, 0.55)
    this.rubber = this.pbr(new vec4(0.27, 0.27, 0.29, 1), 0, 0.85)
    this.alloy = this.pbr(new vec4(0.86, 0.88, 0.91, 1), 0.9, 0.2)
    this.cabin = this.pbr(new vec4(0.2, 0.21, 0.23, 1), 0, 0.8)
    this.well = this.pbr(new vec4(0.06, 0.06, 0.07, 1), 0, 0.9)
    this.concrete = this.pbr(new vec4(0.5, 0.5, 0.51, 1), 0, 0.95)
    this.plate = this.pbr(new vec4(0.97, 0.97, 0.96, 1), 0, 0.45)
    this.glassFront = this.flat(new vec4(0.66, 0.8, 0.95, 0.07))
    this.glassSide = this.flat(new vec4(0.6, 0.72, 0.86, 0.16))
    this.lampWhite = this.flat(new vec4(0.93, 0.97, 1, 1))
    this.lampRed = this.flat(new vec4(1, 0.16, 0.12, 1))
  }

  private part(name: string, mesh: RenderMesh, pos: vec3, mat: Material, rot?: quat, parent?: SceneObject,
      order = 0): SceneObject {
    const so = global.scene.createSceneObject(name)
    so.setParent(parent ?? this.root)
    const t = so.getTransform()
    t.setLocalPosition(pos)
    if (rot) t.setLocalRotation(rot)
    const rmv = so.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
    rmv.mesh = mesh
    rmv.mainMaterial = mat
    if (order !== 0) rmv.setRenderOrder(order)
    return so
  }

  /** A rounded box spanning [x0, x1] x [y0, y1] x [z0, z1]. */
  private block(name: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r: number,
      mat: Material, parent?: SceneObject): SceneObject {
    return this.part(name, MK.roundedBox(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), r),
      new vec3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat, undefined, parent)
  }

  /** A rounded box joining two points in a side view (y, z) at x, `w` wide and `t` thick. */
  private strut(name: string, x: number, from: vec2, to: vec2, w: number, t: number, r: number, mat: Material,
      order = 0): SceneObject {
    const dy = to.x - from.x
    const dz = to.y - from.y
    const len = Math.sqrt(dy * dy + dz * dz)
    const tilt = Math.atan2(dz, dy) // + tips the top toward +Z (backward)
    return this.part(name, MK.roundedBox(w, len, t, r), new vec3(x, (from.x + to.x) / 2, (from.y + to.y) / 2), mat,
      quat.angleAxis(tilt, vec3.right()), undefined, order)
  }

  /** A point on the sloped front face: `u` across from the centre line, `v` up the face, `out` off it. */
  private onFace(u: number, v: number, out: number): vec3 {
    return new vec3(this.c + u, 0, 0).add(this.faceMid).add(this.faceUp.uniformScale(v)).add(this.faceOut.uniformScale(out))
  }

  // ─── Ground ────────────────────────────────────────────────────────────────

  private buildGround(): void {
    // Stand-in driveway. The Evening Outdoor preview's plaza floor is about 170 cm below
    // the preview's starting eye, but the brief puts the eyes 150 cm above the car's
    // ground. This slab is that ground: the car stands on it and the zone is drawn on it.
    if (this.drivewayThicknessCm <= 0) return
    const t = this.drivewayThicknessCm
    this.block("Driveway (stand-in ground)", this.c - 300, this.c + 300, this.g - t, this.g, this.xb - 690,
      this.rear + 70, 3, this.concrete)
  }

  // ─── Body ──────────────────────────────────────────────────────────────────

  private buildBody(): void {
    const {c, g, H, xe, xb, hw, W, ws, rear, belt, bottom} = this

    // Lower body from behind the front fascia to the tailgate, up to the window sill.
    this.block("Body", c - hw, c + hw, bottom, belt, xb + 44, rear, 10, this.paint)
    // Front fenders: their tops sit a hood's thickness under the hood, either side of it.
    this.block("Front Fenders", c - hw, c + hw, belt - 2, H - 6, xb + 44, ws + 2, 4, this.paint)
    // The hood: its top surface is the hood-edge height and its front is the hood edge.
    this.block("Hood", c - W / 2, c + W / 2, H - 6, H, xe, ws, 3, this.paint)

    // Sloped front face, from just under and ahead of the hood edge down to the bumper.
    const top = new vec2(H - 7, xe - 2) // (y, z)
    const bot = new vec2(g + 50, xb + 3)
    const dy = top.x - bot.x
    const dz = top.y - bot.y
    this.faceLen = Math.sqrt(dy * dy + dz * dz)
    this.faceTilt = Math.atan2(dz, dy)
    this.faceUp = new vec3(0, Math.cos(this.faceTilt), Math.sin(this.faceTilt))
    this.faceOut = new vec3(0, Math.sin(this.faceTilt), -Math.cos(this.faceTilt))
    this.faceMid = new vec3(0, (top.x + bot.x) / 2, (top.y + bot.y) / 2)
    const depth = 40
    const centre = this.faceMid.add(this.faceOut.uniformScale(-depth / 2)).add(new vec3(c, 0, 0))
    this.part("Front Fascia", MK.roundedBox(2 * hw - 4, this.faceLen, depth, 4), centre, this.paint,
      quat.angleAxis(this.faceTilt, vec3.right()))

    // Bumper (its face is the bumper distance), skid plate and fog-lamp housings.
    this.block("Front Bumper", c - hw + 2, c + hw - 2, bottom - 2, g + 50, xb, xb + 38, 7, this.paint)
    this.block("Front Skid Plate", c - 60, c + 60, bottom - 2, bottom + 5, xb - 0.8, xb + 8, 2, this.alloy)
    for (const s of [-1, 1]) {
      this.block(`Fog Housing ${s < 0 ? "Left" : "Right"}`, c + s * 74 - 13, c + s * 74 + 13, bottom + 8, bottom + 20,
        xb - 0.7, xb + 6, 3, this.trim)
    }

    // Rear bumper and skid plate.
    this.block("Rear Bumper", c - hw + 2, c + hw - 2, bottom - 2, bottom + 28, rear - 24, rear + 5, 7, this.paint)
    this.block("Rear Skid Plate", c - 55, c + 55, bottom - 2, bottom + 4, rear + 1, rear + 5.8, 2, this.alloy)

    // Wheel wells, arch flares, rocker trim, door seams, handles and mirrors on both sides.
    const wheelY = g + this.wheelR
    const below = bottom - wheelY
    const well: MK.V2[] = [{x: 44, y: below}]
    for (let i = 0; i <= 24; i++) {
      const a = (Math.PI * i) / 24
      well.push({x: 44 * Math.cos(a), y: 44 * Math.sin(a)})
    }
    well.push({x: -44, y: below})
    const flare: MK.V2[] = []
    const a0 = -10 * DEG
    const a1 = 190 * DEG
    for (let i = 0; i <= 28; i++) {
      const a = a0 + ((a1 - a0) * i) / 28
      flare.push({x: 49 * Math.cos(a), y: 49 * Math.sin(a)})
    }
    for (let i = 28; i >= 0; i--) {
      const a = a0 + ((a1 - a0) * i) / 28
      flare.push({x: 43.5 * Math.cos(a), y: 43.5 * Math.sin(a)})
    }
    const wellMesh = MK.filledShape(well)
    const flareMesh = MK.extrudeShape(flare, 6)
    for (const s of [-1, 1]) {
      const side = s < 0 ? "Left" : "Right"
      const face = quat.angleAxis(s * 90 * DEG, vec3.up()) // local +Z points out of this side
      for (const [axle, z] of [["Front", this.zf], ["Rear", this.zr]] as [string, number][]) {
        this.part(`Wheel Well ${axle} ${side}`, wellMesh, new vec3(c + s * (hw + 0.15), wheelY, z), this.well, face)
        this.part(`Arch Flare ${axle} ${side}`, flareMesh, new vec3(c + s * (hw + 1.6), wheelY, z), this.trim, face)
      }
      this.block(`Rocker ${side}`, c + s * hw - 2, c + s * hw + 2, bottom, bottom + 12, this.zf + 50, this.zr - 50, 2,
        this.trim)
      for (const z of [ws + 8, 60, this.zr - 48]) {
        this.block(`Door Seam ${side} ${z.toFixed(0)}`, c + s * hw - 0.3, c + s * hw + 0.35, bottom + 6, belt - 2,
          z - 0.3, z + 0.3, 0.15, this.cabin)
      }
      for (const z of [30, this.zr - 70]) {
        this.block(`Door Handle ${side} ${z.toFixed(0)}`, c + s * (hw - 0.5), c + s * (hw + 1.4), belt - 14,
          belt - 10.5, z - 7, z + 7, 1.2, this.alloy)
      }
      // Mirror on a short arm at the base of the A-pillar.
      this.block(`Mirror Arm ${side}`, c + s * hw - 1, c + s * hw + s * 8, belt + 4, belt + 8, ws + 12, ws + 20, 1.5,
        this.gloss)
      this.block(`Mirror ${side}`, c + s * (hw + 6) - 9, c + s * (hw + 6) + 9, belt + 3, belt + 15, ws + 10, ws + 20,
        4, this.gloss)
    }
  }

  // ─── Pillars, roof and glass ───────────────────────────────────────────────

  private buildGreenhouse(): void {
    const {c, H, hw, W, ws, rear, belt, roof} = this
    const base = new vec2(H - 2, ws) // windshield base (y, z)
    const top = new vec2(roof - 7, ws + 56) // windshield top
    const dTop = new vec2(roof - 7, rear - 36) // rear glass top
    const dBase = new vec2(belt, rear - 8) // rear glass base

    for (const s of [-1, 1]) {
      const side = s < 0 ? "Left" : "Right"
      const x = c + s * (hw - 5)
      this.strut(`A-Pillar ${side}`, x, base, top, 7, 7, 3, this.gloss)
      this.block(`B-Pillar ${side}`, x - 3.5, x + 3.5, belt, roof - 7, 56, 66, 2, this.gloss)
      this.block(`C-Pillar ${side}`, x - 3.5, x + 3.5, belt, roof - 7, this.zr - 14, this.zr - 6, 2, this.gloss)
      this.strut(`D-Pillar ${side}`, x, dBase, dTop, 7, 9, 3, this.gloss)
      // Side glass: a flat outline in the side view, turned to face out of this side.
      const outline: MK.V2[] = [
        {x: -(ws + 3), y: belt + 1},
        {x: -(ws + 55), y: roof - 8},
        {x: -(rear - 37), y: roof - 8},
        {x: -(rear - 9), y: belt + 1},
      ]
      this.part(`Side Glass ${side}`, MK.filledShape(outline), new vec3(c + s * (hw - 4.5), 0, 0), this.glassSide,
        quat.angleAxis(90 * DEG, vec3.up()), undefined, 5)
    }

    this.block("Roof", c - hw + 4, c + hw - 4, roof - 8, roof, ws + 50, rear - 30, 4, this.gloss)
    for (const s of [-1, 1]) {
      this.block(`Roof Rail ${s < 0 ? "Left" : "Right"}`, c + s * (hw - 22) - 1.6, c + s * (hw - 22) + 1.6, roof,
        roof + 3.5, ws + 78, rear - 52, 1.5, this.alloy)
    }
    // Windshield: nearly clear, so the hood edge is easy to see from the seat.
    this.strut("Windshield", c, base, top, W - 6, 0.6, 0.3, this.glassFront, 5)
    this.strut("Rear Glass", c, new vec2(dBase.x, dBase.y - 1), new vec2(dTop.x, dTop.y - 1), 2 * hw - 16, 0.6, 0.3,
      this.glassSide, 5)
  }

  // ─── Inside ────────────────────────────────────────────────────────────────

  private buildCabin(): void {
    const {c, hw, ws, rear, belt} = this
    // Dash: its top stays under the panel, well below the line from the eye to the hood edge.
    this.block("Dash", c - hw + 8, c + hw - 8, belt - 14, belt - 1, ws, ws + 26, 5, this.cabin)
    this.block("Cabin Floor", c - hw + 6, c + hw - 6, belt - 0.5, belt + 0.8, ws + 26, rear - 12, 0.5, this.cabin)
    for (const [name, x] of [["Driver", 0], ["Passenger", 2 * c]] as [string, number][]) {
      this.strut(`${name} Seat Back`, x, new vec2(belt + 1, 18), new vec2(belt + 49, 30), 50, 12, 6, this.cabin)
      this.block(`${name} Headrest`, x - 13, x + 13, belt + 52, belt + 64, 27, 37, 4, this.cabin)
      this.block(`${name} Seat Cushion`, x - 25, x + 25, belt, belt + 10, -18, 20, 5, this.cabin)
    }
    this.strut("Rear Bench", c, new vec2(belt + 1, this.zr - 34), new vec2(belt + 44, this.zr - 26), 2 * hw - 28,
      12, 6, this.cabin)
  }

  // ─── Wheels ────────────────────────────────────────────────────────────────

  private buildWheels(): void {
    const R = this.wheelR
    const tyre = MK.latheX(MK.roundedRectPoints(-13, 13, R - 13.5, R, 5.5, 6), 56)
    const barrel = MK.latheX(MK.roundedRectPoints(-11, 9.5, R - 16.5, R - 12.8, 1.2, 3), 56)
    const face = MK.discMesh(R - 15.5, 48)
    const hub = MK.latheX([{x: 8.5, y: 0}, {x: 8.5, y: 5.6}, {x: 10.6, y: 5.2}, {x: 12.1, y: 3.4}, {x: 12.6, y: 0.01}],
      32)
    const spoke = MK.roundedBox(3, R - 19, 4.6, 1.2)
    const y = this.g + R
    for (const [axle, z] of [["Front", this.zf], ["Rear", this.zr]] as [string, number][]) {
      for (const s of [-1, 1]) {
        const wheel = global.scene.createSceneObject(`Wheel ${axle} ${s < 0 ? "Left" : "Right"}`)
        wheel.setParent(this.root)
        wheel.getTransform().setLocalPosition(new vec3(this.c + s * (this.hw - 10.5), y, z))
        // Local +X is the wheel's outer face; turn the left wheels around.
        if (s < 0) wheel.getTransform().setLocalRotation(quat.angleAxis(Math.PI, vec3.up()))
        this.part("Tyre", tyre, vec3.zero(), this.rubber, undefined, wheel)
        this.part("Rim", barrel, vec3.zero(), this.alloy, undefined, wheel)
        this.part("Rim Face", face, new vec3(8.6, 0, 0), this.cabin, quat.angleAxis(90 * DEG, vec3.up()), wheel)
        this.part("Hub", hub, vec3.zero(), this.alloy, undefined, wheel)
        for (let k = 0; k < 5; k++) {
          const a = (2 * Math.PI * k) / 5 + 0.3
          const r = (R - 19) / 2 + 3.5
          // Turning about X by `a` points the spoke's long (Y) axis along (cos a, sin a).
          this.part(`Spoke ${k}`, spoke, new vec3(9.6, r * Math.cos(a), r * Math.sin(a)), this.alloy,
            quat.angleAxis(a, vec3.right()), wheel)
        }
      }
    }
  }

  // ─── Lamps and grille ──────────────────────────────────────────────────────

  private buildLamps(): void {
    const {c, hw, W, xb, rear, belt, bottom} = this
    const tilt = quat.angleAxis(this.faceTilt, vec3.right())
    const half = this.faceLen / 2
    for (const s of [-1, 1]) {
      const side = s < 0 ? "Left" : "Right"
      this.part(`Headlight ${side}`, MK.roundedBox(36, 5, 1.6, 1.2), this.onFace(s * (W / 2 - 22), half - 11, 0.5),
        this.lampWhite, tilt)
      this.part(`Headlight Surround ${side}`, MK.roundedBox(42, 10, 1.2, 2.5), this.onFace(s * (W / 2 - 22), half - 11,
        0.1), this.trim, tilt)
      this.part(`Fog Lamp ${side}`, MK.discMesh(3.4, 28), new vec3(c + s * 74, bottom + 14, xb - 0.9), this.lampWhite,
        quat.angleAxis(Math.PI, vec3.up()))
      this.block(`Tail Light ${side}`, c + s * (hw - 18) - 13, c + s * (hw - 18) + 13, belt - 14, belt - 7, rear - 1,
        rear + 0.8, 1.5, this.lampRed)
    }
    this.part("Daytime Light Bar", MK.roundedBox(W - 46, 1.1, 1.2, 0.5), this.onFace(0, half - 4.5, 0.5), this.lampWhite,
      tilt)
    this.block("Rear Light Bar", c - hw + 40, c + hw - 40, belt - 6, belt - 4.8, rear - 1, rear + 0.8, 0.5, this.lampRed)
    this.part("Grille", MK.roundedBox(112, 26, 2, 3), this.onFace(0, -5, 0.6), this.trim, tilt)
    for (let k = 0; k < 4; k++) {
      this.part(`Grille Slat ${k}`, MK.roundedBox(104, 1.3, 1.2, 0.5), this.onFace(0, -14 + 6 * k, 1.8), this.alloy,
        tilt)
    }
  }

  // ─── Stand-in labels ───────────────────────────────────────────────────────

  private text(name: string, s: string, size: number, color: vec4, pos: vec3, rot: quat): Text {
    const so = global.scene.createSceneObject(name)
    so.setParent(this.root)
    so.getTransform().setLocalPosition(pos)
    so.getTransform().setLocalRotation(rot)
    const t = so.createComponent("Component.Text") as Text
    t.text = s
    t.size = size
    t.depthTest = true
    t.horizontalAlignment = HorizontalAlignment.Center
    t.verticalAlignment = VerticalAlignment.Center
    t.textFill.mode = TextFillMode.Solid
    t.textFill.color = color
    return t
  }

  private buildLabels(): void {
    const {c, H, ws, xb, rear, belt, bottom} = this
    const ink = new vec4(0.08, 0.12, 0.3, 1)
    // Number plates that say what this is.
    this.block("Front Plate", c - 26, c + 26, bottom + 8.5, bottom + 20, xb - 1.2, xb - 0.2, 1, this.plate)
    this.text("Front Plate Text", "STAND-IN", 260, ink, new vec3(c, bottom + 14.25, xb - 1.4),
      quat.angleAxis(Math.PI, vec3.up()))
    this.block("Rear Plate", c - 26, c + 26, belt - 32, belt - 20.5, rear + 0.2, rear + 1.2, 1, this.plate)
    this.text("Rear Plate Text", "STAND-IN", 260, ink, new vec3(c, belt - 26.25, rear + 1.4), quat.quatIdentity())
    // A quiet note on the hood, near the windshield, for the seat view.
    this.text("Stand-in car label (seat)", "STAND-IN CAR  ·  PREVIEW ONLY", 64, new vec4(1, 1, 1, 0.42),
      new vec3(c, H + 0.4, ws - 16), quat.angleAxis(-66 * DEG, vec3.right()))
  }

  // ─── Hood targets ──────────────────────────────────────────────────────────

  private buildTargets(): void {
    const {c, H, xe, W} = this
    const xs = [c - W / 2, c, c + W / 2]
    const r = this.targetDiameterCm / 2
    const head = MK.filledShape(MK.circlePoints(0, 0, 0.42, 28))
    const ring = MK.ringMesh(0.74, 1, 48)
    const halo = MK.discMesh(1.75, 40)
    const stem = MK.roundedBox(0.45, PIN_LIFT_CM - r, 0.45, 0.2)
    const dot = MK.unitSphere(14)
    const stemMat = this.flat(new vec4(1, 1, 1, 0.65))
    const dotMat = this.flat(WHITE)
    for (let i = 0; i < 3; i++) {
      const target = global.scene.createSceneObject(TARGET_NAMES[i])
      target.setParent(this.root)
      const edge = new vec3(xs[i], H, xe)
      target.getTransform().setLocalPosition(edge)

      // Child 0: the pin head, a glowing ring around a bright core, turned to face the driver.
      const pinPos = new vec3(0, PIN_LIFT_CM, 0)
      const toEye = edge.add(pinPos).uniformScale(-1).normalize()
      const facing = quat.angleAxis(Math.atan2(toEye.x, toEye.z), vec3.up())
        .multiply(quat.angleAxis(-Math.asin(toEye.y), vec3.right()))
      const mat = this.flat(TARGET_AMBER)
      mat.mainPass.blendMode = BlendMode.Normal
      const visual = this.part("Glow", ring, pinPos, mat, facing, target, 30)
      visual.getTransform().setLocalScale(new vec3(r, r, r))
      this.part("Core", head, new vec3(0, 0, 0.02), mat, undefined, visual, 31)
      const haloMat = this.flat(new vec4(1, 0.72, 0.12, 0.19))
      this.part("Halo", halo, new vec3(0, 0, -0.02), haloMat, undefined, visual, 29)

      // Children 1-3: the stem down to the exact edge point, a dot on it, and the pinch order.
      const stemObj = this.part("Stem", stem, new vec3(0, (PIN_LIFT_CM - r) / 2, 0), stemMat, undefined, target, 30)
      const dotObj = this.part("Edge Dot", dot, vec3.zero(), dotMat, undefined, target, 30)
      dotObj.getTransform().setLocalScale(new vec3(1.1, 1.1, 1.1))
      const num = global.scene.createSceneObject("Order")
      num.setParent(target)
      num.getTransform().setLocalPosition(new vec3(0, PIN_LIFT_CM + r + 4.5, 0))
      num.getTransform().setLocalRotation(facing)
      const t = num.createComponent("Component.Text") as Text
      t.text = `${i + 1}`
      t.size = 170
      t.depthTest = true
      t.horizontalAlignment = HorizontalAlignment.Center
      t.verticalAlignment = VerticalAlignment.Center
      t.textFill.mode = TextFillMode.Solid
      t.textFill.color = new vec4(1, 1, 1, 0.9)

      // A generous collider so the targets are easy to hit, as the brief asks; it covers the pin head too.
      const collider = target.createComponent("Physics.ColliderComponent") as ColliderComponent
      const shape = Shape.createSphereShape()
      shape.radius = r * 2.6
      collider.shape = shape
      const interactable = target.createComponent(Interactable.getTypeName()) as Interactable

      this.targets.push(target)
      this.targetVisuals.push(visual)
      this.targetDecor.push([stemObj, dotObj, num])
      this.targetHaloMats.push(haloMat)
      this.targetInteractables.push(interactable)
    }
  }
}

