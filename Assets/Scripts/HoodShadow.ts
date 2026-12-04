// HoodShadow.ts — the Lens: mark the hood edge, see the front blind zone.
//
// Flow (devpost/design-brief.md):
//  1. Sitting in the driver's seat, pinch the hood-edge targets in order: left
//     corner, middle, right corner. Each pinch places a mark and its sightline.
//  2. After the third mark the card shrinks to the hidden depth for the chosen
//     child height, and Show what's hidden + the height buttons appear.
//  3. The number follows the head live within 30 cm of the seat position and
//     freezes beyond that. More than 1 m from the seat ("out of the car"), the red
//     zone and green marker appear on the ground, a chime plays, and an arrow at
//     the edge of view points at the zone until it is in view.
//  4. Standing in front of the bumper, a driver marker at the frozen eye turns red
//     ("Driver can't see you") below the sightline and green above it.
// All the maths lives in BlindZoneMath.ts; this file only places and animates things.
//
// Look: one colour per meaning, all bright (the display is additive, so dark is
// invisible). Cool white-blue for what the driver can see (marks, sightlines and the
// translucent sight sheet), amber for the child, red for the hidden zone, green for
// the first spot the driver can see. Things arrive with short animations (a ripple
// on each mark, the child rising into view, the zone sweeping out from the bumper)
// so each change is noticed without anything flashing.

import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import * as BZ from "./BlindZoneMath"
import * as MK from "./MeshKit"
import {DashPanel} from "./DashPanel"
import {StandInCar} from "./StandInCar"

const RED = new vec4(1, 0.2, 0.14, 1)
const RED_FILL = new vec4(1, 0.12, 0.08, 0.36)
const RED_STRIPE = new vec4(1, 0.2, 0.12, 0.22)
const RED_GLOW = new vec4(1, 0.2, 0.12, 0.28)
const AMBER = new vec4(1, 0.72, 0.12, 1)
const AMBER_DIM = new vec4(1, 0.72, 0.12, 0.35)
const AMBER_FILL = new vec4(1, 0.68, 0.1, 0.24)
const AMBER_GLOW = new vec4(1, 0.7, 0.12, 0.16)
const HOVER = new vec4(1, 0.95, 0.7, 1)
const GREEN = new vec4(0.25, 1, 0.45, 1)
const GREEN_GLOW = new vec4(0.25, 1, 0.45, 0.25)
const WHITE = new vec4(1, 1, 1, 1)
const SIGHT = new vec4(0.82, 0.95, 1, 0.95)
const SIGHT_GLOW = new vec4(0.6, 0.88, 1, 0.16)
const SIGHT_SHEET = new vec4(0.55, 0.85, 1, 0.13)
const LINE_WHITE = new vec4(1, 1, 1, 0.75)

/** Render order for things that must draw over the stand-in car. */
const ON_TOP = 200

/** The far-edge label lies on the ground with its centre this far beyond the far edge,
 *  in the gap between the red far-edge line and the green marker. */
const ZONE_LABEL_BEYOND_CM = 24
/** The label turns over only once the head is this far past it, so it never flickers. */
const ZONE_LABEL_FLIP_MARGIN_CM = 15

/** Animation lengths, seconds. */
const RIPPLE_S = 0.6
const RISE_S = 0.55
const SWEEP_S = 0.8

export const OBJECT_NAMES = {
  sightline: (i: number) => `Sightline_${i}`,
  markDot: (i: number) => `MarkDot_${i}`,
  sightSheet: "SightSheet",
  figure: "ChildFigure",
  zone: "BlindZone",
  zonePatch: "ZonePatch",
  zoneFarEdge: "ZoneFarEdge",
  zoneLabelGroup: "ZoneFarEdgeLabelGroup",
  zoneLabel: "ZoneFarEdgeLabel",
  zoneLabelWords: "ZoneFarEdgeLabelWords",
  greenMarker: "GreenMarker",
  greenLabel: "GreenMarkerLabel",
  driverMarker: "DriverMarker",
  driverMarkerText: "DriverMarkerText",
  arrow: "ZoneArrow",
}

type DriverMarkerState = "hidden" | "red" | "green"

/** Sound effects in Assets/GeneratedSFX, made with CLAD's build-sfx (algorithmic, no samples). */
const SOUNDS: {[name: string]: number} = {
  MarkPoint1: 0.7,
  MarkPoint2: 0.7,
  Measured: 0.8,
  Reveal: 0.75,
  Hide: 0.6,
  SelectHeight: 0.6,
  StartOver: 0.6,
  DriverCantSee: 0.65,
  DriverSees: 0.6,
}

function easeOut(t: number): number {
  const c = Math.min(1, Math.max(0, t))
  return 1 - (1 - c) * (1 - c) * (1 - c)
}

@component
export class HoodShadow extends BaseScriptComponent {
  @input
  @hint("The Camera Object (the wearer's head)")
  camera: SceneObject

  @input
  @hint("The stand-in car (preview only)")
  car: StandInCar

  @input
  glowMaterial: Material

  @input
  @allowUndefined
  @hint("Soft chime played when the zone appears")
  chime: AudioTrackAsset

  @input
  @hint("Dash panel: distance in front of the starting eye position, cm")
  panelForwardCm: number = 60

  @input
  @hint("Dash panel: centre this far left of straight ahead, cm")
  panelLeftCm: number = 8

  @input
  @hint("Dash panel: top edge this far below eye height, cm")
  panelTopBelowEyeCm: number = 14

  /**
   * Stand-in for the head position. Null means "use the camera". The brief lets the
   * LEAF tests set the head height directly; everything after this point runs the
   * same code as real head tracking.
   */
  public headOverride: vec3 | null = null

  private camT!: Transform
  private cam!: Camera
  private root!: SceneObject
  private panel!: DashPanel
  private audio: AudioComponent | null = null
  private sounds = new Map<string, AudioComponent>()
  private resetting = false
  /** Animation speed. 1 normally; the demo remote slows it down to film smooth slow motion. */
  private timeScale = 1

  // Measurement state.
  private marks: vec3[] = []
  private lastPinchHead: vec3 | null = null
  private seat: vec3 | null = null
  private eye: vec3 | null = null
  private frame: BZ.CarFrame | null = null
  private result: BZ.Measurement | null = null
  private childIndex = 0
  private figureShown = false
  private live = false
  private outside = false
  private markerState: DriverMarkerState = "hidden"
  private hovered = -1
  private pressing = -1
  private clock = 0
  private uiReady = false
  private drawnFigureHeight = -1
  private targetsBound = false

  // Animation clocks (seconds since start; -1 = not running).
  private markTimes: number[] = [-1, -1, -1]
  private figureTime = -1
  private zoneTime = -1

  // Visuals.
  private sightlines: SceneObject[] = []
  private beams: SceneObject[] = []
  private markDots: SceneObject[] = []
  private ripples: SceneObject[] = []
  private rippleMats: Material[] = []
  private sheet!: SceneObject
  private sheetMesh!: MK.DynamicMesh
  private figure!: SceneObject
  private figureOutline!: RenderMeshVisual
  private figureFill!: RenderMeshVisual
  private figureHalo!: RenderMeshVisual
  private figureFillMat!: Material
  private figureTag!: Text
  private figureTagLine!: SceneObject
  private zone!: SceneObject
  private zonePatch!: SceneObject
  private zonePatchMat!: Material
  private zoneStripes!: SceneObject
  private zoneStripeMesh!: MK.DynamicMesh
  private stripesFor = ""
  private zoneLines: SceneObject[] = []
  private zoneTicks: Text[] = []
  private zoneRails: SceneObject[] = []
  private zoneFarEdge!: SceneObject
  private zoneEdgeGlow!: SceneObject
  private zoneSweep!: SceneObject
  private zoneLabelGroup!: SceneObject
  /** The distance, large: "2.0 m (6.6 ft)". */
  private zoneLabel!: Text
  /** The words under it, smaller: "a one-year-old is hidden up to here." */
  private zoneLabelWords!: Text
  /** True while the labels are turned to be read from beyond the zone, looking back at the car. */
  private zoneLabelReadFromBeyond = true
  private greenMarker!: SceneObject
  private greenGlow!: SceneObject
  private greenLabel!: Text
  private driverMarker!: SceneObject
  private driverEyeMats: Material[] = []
  private driverHaloMat!: Material
  private driverText!: Text
  private arrow!: SceneObject

  onAwake(): void {
    this.root = this.getSceneObject()
    this.camT = this.camera.getTransform()
    this.cam = this.camera.getComponent("Component.Camera") as Camera
    this.buildPanel()
    this.buildSightlines()
    this.buildFigure()
    this.buildZone()
    this.buildDriverMarker()
    this.buildArrow()
    if (this.chime) {
      this.audio = this.root.createComponent("Component.AudioComponent") as AudioComponent
      this.audio.audioTrack = this.chime
    }
    this.loadSounds()
    this.bindDemoRemote()
    // Interactables accept subscriptions any time; the car built them in its own onAwake.
    this.createEvent("OnStartEvent").bind(() => this.bindTargets())
    this.createEvent("UpdateEvent").bind(() => this.update())
  }

  // ─── Public state, read by the LEAF scenarios ─────────────────────────────

  public get marksPlaced(): number {
    return this.marks.length
  }
  public get isMeasured(): boolean {
    return this.result !== null
  }
  /** Worst-case hidden depth in front of the bumper, cm (0 before the third mark). */
  public get depthCm(): number {
    return this.result ? this.result.depthCm : 0
  }
  public get childHeightCm(): number {
    return BZ.CHILD_OPTIONS[this.childIndex].heightCm
  }
  public get isLive(): boolean {
    return this.live
  }
  public get isOutside(): boolean {
    return this.outside
  }
  public get eyePosition(): vec3 | null {
    return this.eye
  }
  public get seatPosition(): vec3 | null {
    return this.seat
  }
  public get carForward(): vec3 | null {
    return this.frame ? new vec3(this.frame.forward.x, this.frame.forward.y, this.frame.forward.z) : null
  }
  public get figureVisible(): boolean {
    return this.figure.enabled
  }
  public get driverMarkerState(): DriverMarkerState {
    return this.markerState
  }
  public get cardText(): string {
    return this.panel.cardString
  }
  public get groundY(): number {
    return this.car.groundY()
  }
  public get bumperPoint(): vec3 {
    return this.car.bumperFrontPoint()
  }

  // ─── Input ─────────────────────────────────────────────────────────────────

  private head(): vec3 {
    return this.headOverride ?? this.camT.getWorldPosition()
  }

  private bindTargets(): void {
    this.car.targetInteractables.forEach((it: Interactable, i: number) => {
      // onTriggerStart: a far-field release can drift off the collider and miss onTriggerEnd.
      it.onTriggerStart.add(() => {
        this.pressing = i
        this.pinch(i)
      })
      // Keep a just-pinched target interactable until its pinch is released, or the
      // release would never reach it.
      const released = () => {
        if (this.pressing !== i) return
        this.pressing = -1
        this.refreshTargets()
      }
      it.onTriggerEnd.add(released)
      it.onTriggerEndOutside.add(released)
      it.onTriggerCanceled.add(released)
      it.onHoverEnter.add(() => (this.hovered = i))
      it.onHoverExit.add(() => {
        if (this.hovered === i) this.hovered = -1
      })
    })
    this.targetsBound = true
    this.refreshTargets()
  }

  private pinch(i: number): void {
    if (i !== this.marks.length || this.marks.length >= 3) return // in order, once each
    const head = this.head()
    this.marks.push(this.car.hoodEdgePoint(i))
    this.markTimes[i] = this.clock
    this.play(i === 0 ? "MarkPoint1" : i === 1 ? "MarkPoint2" : "Measured")
    this.lastPinchHead = head
    if (this.marks.length === 3) {
      // The seat position is where the head was at the third pinch.
      this.seat = head
      this.eye = head
      this.frame = BZ.carFrameFromMarks(this.marks[0], this.marks[2], head)
      this.recompute()
    }
    this.refreshTargets()
    this.refreshPanel()
  }

  private selectHeight(index: number): void {
    if (index < 0 || index >= BZ.CHILD_OPTIONS.length) return
    if (this.uiReady && index !== this.childIndex) this.play("SelectHeight")
    this.childIndex = index
    this.recompute()
    this.refreshPanel()
  }

  private startOver(): void {
    this.play("StartOver")
    this.marks = []
    this.markTimes = [-1, -1, -1]
    this.lastPinchHead = null
    this.seat = null
    this.eye = null
    this.frame = null
    this.result = null
    this.live = false
    this.outside = false
    this.figureShown = false
    this.figureTime = -1
    this.zoneTime = -1
    this.resetting = true // no "hide" sound on top of the start-over click
    this.panel.resetShow()
    this.resetting = false
    this.sightlines.forEach((s) => (s.enabled = false))
    this.markDots.forEach((d) => (d.enabled = false))
    this.sheet.enabled = false
    this.figure.enabled = false
    this.zone.enabled = false
    this.zoneLabelGroup.enabled = false
    this.driverMarker.enabled = false
    this.markerState = "hidden"
    this.arrow.enabled = false
    this.refreshTargets()
    this.refreshPanel()
  }

  private recompute(): void {
    if (!this.eye || !this.frame || this.marks.length < 3) return
    this.result = BZ.measure({
      eye: this.eye,
      marks: this.marks,
      bumperPoint: this.car.bumperFrontPoint(),
      groundY: this.car.groundY(),
      forward: this.frame.forward,
      childHeightCm: this.childHeightCm,
    })
  }

  // ─── Per frame ─────────────────────────────────────────────────────────────

  private update(): void {
    this.clock += getDeltaTime() * this.timeScale
    if (!this.uiReady) {
      // Every UIKit element has run its OnStart by the first update; only now hide rows
      // and give the buttons the panel's colours.
      this.uiReady = true
      this.panel.applyTheme()
      this.refreshPanel()
      this.figure.enabled = false
      this.zone.enabled = false
      this.zoneLabelGroup.enabled = false
      this.sheet.enabled = false
      this.driverMarker.enabled = false
      this.arrow.enabled = false
    }
    const head = this.head()

    if (this.seat && this.eye) {
      const wasOutside = this.outside
      const t = BZ.trackSeat(this.seat, this.eye, head)
      this.eye = new vec3(t.eye.x, t.eye.y, t.eye.z)
      this.live = t.live
      this.outside = t.outside
      if (t.live) this.recompute()
      this.refreshPanel()
      if (this.outside && !wasOutside) {
        this.zoneTime = this.clock
        if (this.audio) this.audio.play(1)
      }
    } else {
      this.outside = this.lastPinchHead ? head.distance(this.lastPinchHead) > BZ.LEAVE_SEAT_RADIUS_CM : false
    }

    this.updateTargets()
    this.updateSightlines()
    this.updateFigure(head)
    this.updateZone(head)
    this.updateDriverMarker(head)
    this.updateArrow()
  }

  // ─── Panel ─────────────────────────────────────────────────────────────────

  private buildPanel(): void {
    const anchor = global.scene.createSceneObject("DashPanel")
    anchor.setParent(this.root)
    const top = new vec3(-this.panelLeftCm, -this.panelTopBelowEyeCm, -this.panelForwardCm)
    anchor.getTransform().setWorldPosition(top)
    // Face the starting eye position (the world origin): yaw, then tip the top back.
    const centre = top.add(new vec3(0, -13, 0))
    const d = vec3.zero().sub(centre).normalize()
    const yaw = Math.atan2(d.x, d.z)
    const pitch = -Math.asin(d.y)
    anchor.getTransform().setWorldRotation(
      quat.angleAxis(yaw, vec3.up()).multiply(quat.angleAxis(pitch, vec3.right())))
    this.panel = new DashPanel(anchor, this.childIndex,
      BZ.CHILD_OPTIONS.map((o) => ({label: o.label, cm: o.heightCm})), (c: vec4) => this.glow(c, false))
    this.panel.onShowToggled.add((on: boolean) => {
      if (on && !this.figureShown) this.figureTime = this.clock
      if (on !== this.figureShown && !this.resetting) this.play(on ? "Reveal" : "Hide")
      this.figureShown = on
    })
    this.panel.onHeightSelected.add((i: number) => this.selectHeight(i))
    this.panel.onStartOver.add(() => this.startOver())
  }

  private refreshPanel(): void {
    if (!this.uiReady) return
    const instruction = BZ.instructionFor(this.marks.length)
    if (instruction !== null || !this.result) {
      this.panel.showInstruction(instruction ?? "", this.marks.length, this.marks.length > 0)
    } else {
      const child = BZ.CHILD_OPTIONS[this.childIndex]
      const parts = BZ.metresFeetParts(this.result.depthCm)
      this.panel.showNumber({
        full: BZ.cardNumberText(this.result.depthCm, child),
        metres: parts.metres,
        feet: parts.feet,
        caption: BZ.cardCaption(child),
      })
    }
  }

  // ─── Targets ───────────────────────────────────────────────────────────────

  private refreshTargets(): void {
    this.car.targets.forEach((t: SceneObject, i: number) => {
      const done = i < this.marks.length
      this.car.showTarget(i, !done)
      // Only the next target accepts a pinch (pinch() also ignores any other).
      this.car.targetInteractables[i].enabled = i === this.marks.length || i === this.pressing
      if (this.markDots[i]) {
        this.markDots[i].enabled = done
        if (done) this.markDots[i].getTransform().setWorldPosition(this.marks[i])
      }
    })
  }

  private updateTargets(): void {
    const pulse = 1 + 0.12 * Math.sin(this.clock * 5)
    this.car.targets.forEach((t: SceneObject, i: number) => {
      if (i < this.marks.length || !this.targetsBound) return
      const next = i === this.marks.length
      const hover = next && this.hovered === i
      this.car.tintTarget(i, hover ? HOVER : next ? AMBER : AMBER_DIM)
      const r = this.car.targetDiameterCm / 2
      const s = r * (hover ? 1.35 : next ? pulse : 0.85)
      this.car.targetVisuals[i].getTransform().setLocalScale(new vec3(s, s, s))
    })
    // A ripple spreads out from each new mark and fades.
    for (let i = 0; i < 3; i++) {
      const age = this.markTimes[i] < 0 ? 99 : this.clock - this.markTimes[i]
      const on = i < this.marks.length && age < RIPPLE_S
      if (this.ripples[i].enabled !== on) this.ripples[i].enabled = on
      if (!on) continue
      const k = easeOut(age / RIPPLE_S)
      const s = 1 + 5 * k
      this.ripples[i].getTransform().setLocalScale(new vec3(s, s, s))
      this.rippleMats[i].mainPass.baseColor = new vec4(SIGHT.x, SIGHT.y, SIGHT.z, 0.9 * (1 - k))
      this.faceHead(this.ripples[i].getTransform(), this.head())
    }
  }

  // ─── Materials and meshes ──────────────────────────────────────────────────

  private glow(color: vec4, onTop: boolean): Material {
    const m = this.glowMaterial.clone()
    m.mainPass.baseColor = color
    m.mainPass.twoSided = true
    m.mainPass.depthWrite = false
    m.mainPass.depthTest = !onTop
    m.mainPass.blendMode = BlendMode.Normal
    return m
  }

  private visual(name: string, parent: SceneObject, mesh: RenderMesh, mat: Material, order = 0): RenderMeshVisual {
    const so = global.scene.createSceneObject(name)
    so.setParent(parent)
    const rmv = so.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
    rmv.mesh = mesh
    rmv.mainMaterial = mat
    if (order !== 0) rmv.setRenderOrder(order)
    return rmv
  }

  // ─── Sightlines ────────────────────────────────────────────────────────────

  private buildSightlines(): void {
    const lineMat = this.glow(SIGHT, false)
    const haloMat = this.glow(SIGHT_GLOW, false)
    const dotMat = this.glow(WHITE, true)
    const dotHaloMat = this.glow(new vec4(SIGHT.x, SIGHT.y, SIGHT.z, 0.3), true)
    for (let i = 0; i < 3; i++) {
      // The sightline object always spans its full length; the beam drawn inside it grows.
      const line = global.scene.createSceneObject(OBJECT_NAMES.sightline(i))
      line.setParent(this.root)
      const beam = this.visual("Beam", line, MK.unitBox(), lineMat, 20).getSceneObject()
      // A soft halo around the beam, four times its thickness.
      const halo = this.visual("Halo", beam, MK.unitBox(), haloMat, 19).getSceneObject()
      halo.getTransform().setLocalScale(new vec3(4, 1, 4))
      line.enabled = false
      this.sightlines.push(line)
      this.beams.push(beam)

      const dot = this.visual(OBJECT_NAMES.markDot(i), this.root, MK.unitSphere(16), dotMat, ON_TOP).getSceneObject()
      dot.getTransform().setLocalScale(new vec3(1.5, 1.5, 1.5))
      const dotHalo = this.visual("Halo", dot, MK.unitSphere(16), dotHaloMat, ON_TOP - 1).getSceneObject()
      dotHalo.getTransform().setLocalScale(new vec3(2.2, 2.2, 2.2))
      const rippleMat = this.glow(SIGHT, true)
      const ripple = this.visual("Ripple", dot, MK.ringMesh(0.85, 1, 40), rippleMat, ON_TOP + 2).getSceneObject()
      ripple.enabled = false
      dot.enabled = false
      this.markDots.push(dot)
      this.ripples.push(ripple)
      this.rippleMats.push(rippleMat)
    }
    // The sight sheet: the surface of the driver's view over the hood, down to the ground.
    // Everything under it is hidden. It is edge-on from the seat, so it only shows outside.
    this.sheetMesh = new MK.DynamicMesh()
    this.sheet = this.visual(OBJECT_NAMES.sightSheet, this.root, this.sheetMesh.mesh, this.glow(SIGHT_SHEET, false), 18)
      .getSceneObject()
    this.sheet.enabled = false
  }

  /** The eye the sightlines start from: the frozen/live eye once measured, else the last pinch. */
  private lineEye(): vec3 | null {
    return this.eye ?? this.lastPinchHead
  }

  private updateSightlines(): void {
    const eye = this.lineEye()
    const groundY = this.car.groundY()
    const grounds: vec3[] = []
    for (let i = 0; i < 3; i++) {
      const line = this.sightlines[i]
      if (!eye || i >= this.marks.length) {
        line.enabled = false
        continue
      }
      const mark = this.marks[i]
      // From the seat the line is seen end-on, so draw it from the mark (a dot on the
      // mark); from outside draw the full line from the eye over the mark to the ground.
      const drop = eye.y - mark.y
      const s = drop > 1e-3 ? (eye.y - groundY) / drop : 6
      const ground = eye.add(mark.sub(eye).uniformScale(s))
      grounds.push(ground)
      const start = this.outside ? eye : mark
      this.placeBeam(line, start, ground, 0.7)
      // Each new line grows out from its start, then stays.
      const age = this.markTimes[i] < 0 ? 99 : this.clock - this.markTimes[i]
      const grow = Math.max(0.02, easeOut(age / RIPPLE_S))
      this.beams[i].getTransform().setLocalScale(new vec3(1, grow, 1))
      this.beams[i].getTransform().setLocalPosition(new vec3(0, -0.5 + grow / 2, 0))
      line.enabled = true
    }
    const sheetOn = this.outside && !!eye && grounds.length === 3
    if (this.sheet.enabled !== sheetOn) this.sheet.enabled = sheetOn
    if (sheetOn && eye) this.drawSheet(eye, grounds)
  }

  /** Two triangles fanning from the eye to the three ground points, in world space. */
  private drawSheet(eye: vec3, g: vec3[]): void {
    const t = this.sheet.getTransform()
    t.setWorldPosition(vec3.zero())
    t.setWorldRotation(quat.quatIdentity())
    t.setWorldScale(vec3.one())
    const data: number[] = []
    for (const p of [eye, g[0], g[1], g[2]]) data.push(p.x, p.y, p.z, 0, 1, 0, 0, 0)
    this.sheetMesh.set(data, [0, 1, 2, 0, 2, 3])
  }

  private placeBeam(so: SceneObject, a: vec3, b: vec3, thickness: number): void {
    const t = so.getTransform()
    const d = b.sub(a)
    const len = Math.max(0.01, d.length)
    t.setWorldPosition(a.add(b).uniformScale(0.5))
    t.setWorldRotation(quat.rotationFromTo(vec3.up(), d.normalize()))
    t.setWorldScale(new vec3(thickness, len, thickness))
  }

  // ─── Child figure ──────────────────────────────────────────────────────────

  private buildFigure(): void {
    this.figure = global.scene.createSceneObject(OBJECT_NAMES.figure)
    this.figure.setParent(this.root)
    // Drawn through the hood: no depth test, and after the car.
    // Child 0 is the fill (its mesh is exactly the child's height), child 1 the outline.
    this.figureFillMat = this.glow(AMBER_FILL, true)
    this.figureFill = this.visual("Fill", this.figure, MK.unitBox(), this.figureFillMat, ON_TOP)
    this.figureOutline = this.visual("Outline", this.figure, MK.unitBox(), this.glow(AMBER, true), ON_TOP + 2)
    this.figureHalo = this.visual("Halo", this.figure, MK.unitBox(), this.glow(AMBER_GLOW, true), ON_TOP + 1)
    // Footprint ring on the ground, so the figure is clearly standing there.
    const foot = this.visual("Footprint", this.figure, MK.ringMesh(15, 16.4, 48), this.glow(AMBER, true), ON_TOP + 1)
    foot.getSceneObject().getTransform().setLocalRotation(quat.angleAxis(-Math.PI / 2, vec3.right()))
    const footFill = this.visual("FootprintFill", this.figure, MK.discMesh(15, 48), this.glow(AMBER_GLOW, true), ON_TOP)
    footFill.getSceneObject().getTransform().setLocalRotation(quat.angleAxis(-Math.PI / 2, vec3.right()))
    // Height tag: a tick at the top of the head and the height beside it.
    this.figureTagLine = this.visual("HeightTick", this.figure, MK.unitBox(), this.glow(AMBER, true), ON_TOP + 2)
      .getSceneObject()
    const tagObj = global.scene.createSceneObject("HeightTag")
    tagObj.setParent(this.figure)
    this.figureTag = tagObj.createComponent("Component.Text") as Text
    this.figureTag.size = 300
    this.figureTag.depthTest = false
    this.figureTag.layoutRect = Rect.create(0, 40, -5, 5) // left edge at the object's origin
    this.figureTag.horizontalOverflow = HorizontalOverflow.Overflow
    this.figureTag.horizontalAlignment = HorizontalAlignment.Left
    this.figureTag.verticalAlignment = VerticalAlignment.Center
    this.figureTag.textFill.mode = TextFillMode.Solid
    this.figureTag.textFill.color = AMBER
    this.figure.enabled = false
  }

  /** A child-shaped silhouette standing on y = 0, exactly `h` cm tall. */
  private drawFigure(h: number): void {
    const outline = MK.childOutline(h)
    this.figureFill.mesh = MK.filledShape(outline)
    this.figureOutline.mesh = MK.ribbon(outline, 1.4, true)
    this.figureHalo.mesh = MK.ribbon(outline, 5, true)
    this.figureTagLine.getTransform().setLocalPosition(new vec3(14, h, 0))
    this.figureTagLine.getTransform().setLocalScale(new vec3(10, 0.7, 0.7))
    this.figureTag.getSceneObject().getTransform().setLocalPosition(new vec3(21, h, 0))
    this.figureTag.text = `${h} cm`
  }

  private updateFigure(head: vec3): void {
    const show = this.figureShown && this.result !== null && this.frame !== null
    this.figure.enabled = show
    if (!show || !this.result || !this.frame) return
    const h = this.childHeightCm
    if (h !== this.drawnFigureHeight) {
      this.drawFigure(h)
      this.drawnFigureHeight = h
    }
    const base = this.zoneOrigin()
    const f = this.forwardVec()
    const pos = base.add(f.uniformScale(BZ.figureDistanceFromBumperCm(this.result.depthCm)))
    const t = this.figure.getTransform()
    t.setWorldPosition(new vec3(pos.x, this.car.groundY(), pos.z))
    this.faceYaw(t, head)
    // It rises out of the ground when revealed, then breathes gently.
    const rise = easeOut((this.clock - this.figureTime) / RISE_S)
    t.setWorldScale(new vec3(1, Math.max(0.02, rise), 1))
    const breathe = 0.05 * Math.sin(this.clock * 2.2)
    this.figureFillMat.mainPass.baseColor = new vec4(AMBER_FILL.x, AMBER_FILL.y, AMBER_FILL.z,
      (AMBER_FILL.w + breathe) * rise)
  }

  // ─── Zone, far-edge label, green marker ───────────────────────────────────

  private forwardVec(): vec3 {
    const f = this.frame!.forward
    return new vec3(f.x, f.y, f.z)
  }

  /** On the ground, on the bumper line, in front of the hood's centre. */
  private zoneOrigin(): vec3 {
    const f = this.forwardVec()
    const c = this.frame!.hoodCentre
    const centre = new vec3(c.x, c.y, c.z)
    const along = this.car.bumperFrontPoint().sub(centre).dot(f)
    const p = centre.add(f.uniformScale(along))
    return new vec3(p.x, this.car.groundY(), p.z)
  }

  private buildZone(): void {
    this.zone = global.scene.createSceneObject(OBJECT_NAMES.zone)
    this.zone.setParent(this.root)
    this.zonePatchMat = this.glow(RED_FILL, false)
    this.zonePatch = this.visual(OBJECT_NAMES.zonePatch, this.zone, MK.groundQuad(), this.zonePatchMat, 10)
      .getSceneObject()
    // Hazard stripes over the patch, rebuilt only when the zone changes size.
    this.zoneStripeMesh = new MK.DynamicMesh()
    this.zoneStripes = this.visual("ZoneStripes", this.zone, this.zoneStripeMesh.mesh, this.glow(RED_STRIPE, false), 11)
      .getSceneObject()
    this.zoneStripes.getTransform().setLocalRotation(quat.angleAxis(Math.PI / 2, vec3.right())) // XY plane -> ground
    this.zoneStripes.getTransform().setLocalPosition(new vec3(0, 0.15, 0))
    const lineMat = this.glow(LINE_WHITE, false)
    for (let k = 0; k < 20; k++) {
      const l = this.visual(`ZoneLine_${k}`, this.zone, MK.unitBox(), lineMat, 12).getSceneObject()
      l.enabled = false
      this.zoneLines.push(l)
      const tick = this.groundText(`ZoneTick_${k}`, this.zone, 420, 22, 5, 0, new vec4(1, 1, 1, 0.85))
      tick.getSceneObject().enabled = false
      this.zoneTicks.push(tick)
    }
    for (let s = 0; s < 2; s++) {
      this.zoneRails.push(this.visual(`ZoneRail_${s}`, this.zone, MK.unitBox(), this.glow(RED, false), 13)
        .getSceneObject())
    }
    this.zoneFarEdge = this.visual(OBJECT_NAMES.zoneFarEdge, this.zone, MK.unitBox(), this.glow(RED, false), 14)
      .getSceneObject()
    this.zoneEdgeGlow = this.visual("ZoneEdgeGlow", this.zone, MK.unitBox(), this.glow(RED_GLOW, false), 12)
      .getSceneObject()
    this.zoneSweep = this.visual("ZoneSweep", this.zone, MK.unitBox(), this.glow(new vec4(1, 0.6, 0.5, 0.9), false), 15)
      .getSceneObject()
    this.greenMarker = this.visual(OBJECT_NAMES.greenMarker, this.zone, MK.unitBox(), this.glow(GREEN, false), 14)
      .getSceneObject()
    this.greenGlow = this.visual("GreenGlow", this.zone, MK.unitBox(), this.glow(GREEN_GLOW, false), 12)
      .getSceneObject()

    // Far-edge label: a large distance over a smaller line of words, lying on the ground.
    // Both lines stay about 1.2 m wide so they fit the glasses' narrow view from 2.5 m away.
    this.zoneLabelGroup = global.scene.createSceneObject(OBJECT_NAMES.zoneLabelGroup)
    this.zoneLabelGroup.setParent(this.root)
    this.zoneLabel = this.groundText(OBJECT_NAMES.zoneLabel, this.zoneLabelGroup, 760, 60, 11, 5.5, WHITE)
    this.zoneLabelWords = this.groundText(OBJECT_NAMES.zoneLabelWords, this.zoneLabelGroup, 360, 62, 6, -10.5, WHITE)
    // Beyond the green line: where the child first comes into view.
    this.greenLabel = this.groundText(OBJECT_NAMES.greenLabel, this.zoneLabelGroup, 330, 60, 6, 0, GREEN)
    this.greenLabel.text = "The driver can see a child from here"
    this.zoneLabelGroup.enabled = false
    this.zone.enabled = false
  }

  /** One centred line of text lying on the ground. It shrinks to stay inside its width. */
  private groundText(name: string, parent: SceneObject, size: number, halfWidthCm: number, halfHeightCm: number,
      yCm: number, color: vec4): Text {
    const so = global.scene.createSceneObject(name)
    so.setParent(parent)
    so.getTransform().setLocalPosition(new vec3(0, yCm, 0))
    const t = so.createComponent("Component.Text") as Text
    t.size = size
    t.depthTest = true
    t.layoutRect = Rect.create(-halfWidthCm, halfWidthCm, -halfHeightCm, halfHeightCm)
    t.horizontalOverflow = HorizontalOverflow.Shrink
    t.verticalOverflow = VerticalOverflow.Overflow
    t.horizontalAlignment = HorizontalAlignment.Center
    t.verticalAlignment = VerticalAlignment.Center
    t.textFill.mode = TextFillMode.Solid
    t.textFill.color = color
    return t
  }

  private updateZone(head: vec3): void {
    const show = this.result !== null && this.frame !== null && this.outside
    this.zone.enabled = show
    this.zoneLabelGroup.enabled = show
    if (!show || !this.result || !this.frame) return
    const D = Math.max(this.result.depthCm, 0.5)
    const W = this.frame.hoodWidthCm
    const f = this.forwardVec()
    const zt = this.zone.getTransform()
    zt.setWorldPosition(this.zoneOrigin().add(new vec3(0, 0.6, 0)))
    zt.setWorldRotation(quat.angleAxis(Math.atan2(f.x, f.z), vec3.up())) // local +Z = car forward
    zt.setWorldScale(vec3.one())
    // The zone sweeps out from the bumper when it first appears.
    const sweep = easeOut((this.clock - this.zoneTime) / SWEEP_S)

    const p = this.zonePatch.getTransform()
    p.setLocalPosition(new vec3(0, 0, D / 2))
    p.setLocalScale(new vec3(W, 1, D))
    this.zonePatchMat.mainPass.baseColor = new vec4(RED_FILL.x, RED_FILL.y, RED_FILL.z, RED_FILL.w * sweep)

    const key = `${D.toFixed(1)}|${W.toFixed(1)}`
    if (key !== this.stripesFor) {
      this.stripesFor = key
      const st = MK.stripesInRect(-W / 2, W / 2, 0, D, 22, 7)
      this.zoneStripeMesh.set(st.data, st.indices)
    }
    this.zoneStripes.enabled = sweep > 0.98

    // Lines and distance ticks every 50 cm, with the ticks along the driver's side.
    const offsets = BZ.zoneLineOffsetsCm(D)
    const flip = this.labelsFaceBeyond(head, D)
    this.zoneLines.forEach((l, k) => {
      const on = k < offsets.length && offsets[k] < D * sweep
      l.enabled = on
      const tick = this.zoneTicks[k]
      tick.getSceneObject().enabled = on
      if (!on) return
      l.getTransform().setLocalPosition(new vec3(0, 0.25, offsets[k]))
      l.getTransform().setLocalScale(new vec3(W, 0.4, 1))
      const label = BZ.tickLabel(offsets[k])
      if (tick.text !== label) tick.text = label
      const tt = tick.getSceneObject().getTransform()
      // Just inside the driver's-side rail, on the car's side of its line as seen by the reader.
      tt.setLocalPosition(new vec3(-W / 2 + 24, 0.4, offsets[k] + (flip ? -7 : 7)))
      tt.setLocalRotation(this.flatOnGround(flip))
    })
    this.zoneRails.forEach((r, s) => {
      r.getTransform().setLocalPosition(new vec3((s === 0 ? -1 : 1) * W / 2, 0.3, (D * sweep) / 2))
      r.getTransform().setLocalScale(new vec3(1.2, 0.6, Math.max(0.5, D * sweep)))
    })
    this.zoneFarEdge.getTransform().setLocalPosition(new vec3(0, 0.3, D))
    this.zoneFarEdge.getTransform().setLocalScale(new vec3(W, 0.6, 2.5))
    this.zoneEdgeGlow.getTransform().setLocalPosition(new vec3(0, 0.2, D))
    this.zoneEdgeGlow.getTransform().setLocalScale(new vec3(W + 6, 0.4, 16))
    this.zoneSweep.enabled = sweep < 1
    this.zoneSweep.getTransform().setLocalPosition(new vec3(0, 0.5, D * sweep))
    this.zoneSweep.getTransform().setLocalScale(new vec3(W + 4, 0.8, 3))
    const g = D + BZ.GREEN_MARKER_BEYOND_CM
    this.greenMarker.getTransform().setLocalPosition(new vec3(0, 0.3, g))
    this.greenMarker.getTransform().setLocalScale(new vec3(W, 0.6, 5))
    this.greenGlow.getTransform().setLocalPosition(new vec3(0, 0.2, g))
    this.greenGlow.getTransform().setLocalScale(new vec3(W + 6, 0.4, 18))

    const parts = BZ.farEdgeLabelParts(this.result.depthCm, BZ.CHILD_OPTIONS[this.childIndex])
    if (this.zoneLabel.text !== parts.distance) this.zoneLabel.text = parts.distance
    if (this.zoneLabelWords.text !== parts.words) this.zoneLabelWords.text = parts.words
    // Painted flat on the ground just beyond the far edge, between the red line and the
    // green marker, at real size, so it never crosses the child figure. It turns over to
    // read the right way up from whichever side of it the head is on.
    const lt = this.zoneLabelGroup.getTransform()
    lt.setWorldPosition(zt.getWorldTransform().multiplyPoint(new vec3(0, 1, D + ZONE_LABEL_BEYOND_CM)))
    lt.setWorldRotation(zt.getWorldRotation().multiply(this.flatOnGround(flip)))
    lt.setWorldScale(vec3.one())
    // The green label sits just beyond the green line, in the same orientation.
    const gl = this.greenLabel.getSceneObject().getTransform()
    // The group's +Y points back at the car when read from beyond, away from it otherwise.
    gl.setLocalPosition(new vec3(0, (flip ? -1 : 1) * (BZ.GREEN_MARKER_BEYOND_CM - ZONE_LABEL_BEYOND_CM + 12), 0))
    this.greenLabel.getSceneObject().enabled = sweep >= 1
  }

  /** True while the head is beyond the far-edge label, so ground text reads back toward the car. */
  private labelsFaceBeyond(head: vec3, D: number): boolean {
    const labelZ = D + ZONE_LABEL_BEYOND_CM
    const headZ = this.zone.getTransform().getInvertedWorldTransform().multiplyPoint(head).z
    if (headZ > labelZ + ZONE_LABEL_FLIP_MARGIN_CM) this.zoneLabelReadFromBeyond = true
    else if (headZ < labelZ - ZONE_LABEL_FLIP_MARGIN_CM) this.zoneLabelReadFromBeyond = false
    return this.zoneLabelReadFromBeyond
  }

  /** Lying flat in the zone's space: text faces up, its top toward the car (or away, when flipped). */
  private flatOnGround(readFromBeyond: boolean): quat {
    const flat = quat.angleAxis(-Math.PI / 2, vec3.right())
    return readFromBeyond ? flat : quat.angleAxis(Math.PI, vec3.up()).multiply(flat)
  }

  // ─── Driver marker ─────────────────────────────────────────────────────────

  private buildDriverMarker(): void {
    this.driverMarker = global.scene.createSceneObject(OBJECT_NAMES.driverMarker)
    this.driverMarker.setParent(this.root)
    const almond: MK.V2[] = []
    const n = 16
    for (let i = 0; i <= n; i++) almond.push({x: -9 + (18 * i) / n, y: 5 * Math.sin((Math.PI * i) / n)})
    for (let i = n - 1; i > 0; i--) almond.push({x: -9 + (18 * i) / n, y: -5 * Math.sin((Math.PI * i) / n)})
    this.driverHaloMat = this.glow(new vec4(RED.x, RED.y, RED.z, 0.14), true)
    this.visual("Halo", this.driverMarker, MK.discMesh(13, 40), this.driverHaloMat, ON_TOP - 1)
    const outlineMat = this.glow(RED, true)
    const pupilMat = this.glow(RED, true)
    this.visual("EyeOutline", this.driverMarker, MK.ribbon(almond, 1.4, true), outlineMat, ON_TOP)
    this.visual("Pupil", this.driverMarker, MK.discMesh(3, 24), pupilMat, ON_TOP)
    this.driverEyeMats = [outlineMat, pupilMat]
    const textObj = global.scene.createSceneObject(OBJECT_NAMES.driverMarkerText)
    textObj.setParent(this.driverMarker)
    textObj.getTransform().setLocalPosition(new vec3(0, -18, 0))
    this.driverText = textObj.createComponent("Component.Text") as Text
    this.driverText.size = 220
    this.driverText.depthTest = false
    this.driverText.horizontalAlignment = HorizontalAlignment.Center
    this.driverText.verticalAlignment = VerticalAlignment.Center
    this.driverText.textFill.mode = TextFillMode.Solid
    this.driverText.textFill.color = RED
    this.driverMarker.enabled = false
  }

  private updateDriverMarker(head: vec3): void {
    let state: DriverMarkerState = "hidden"
    if (this.result && this.frame && this.eye && this.outside) {
      const v = BZ.driverView(head, this.eye, this.frame, this.result.eyeToBumperCm, this.result.slope,
        this.car.groundY())
      if (v.inFront) state = v.seen ? "green" : "red"
    }
    // A gentle warning when you drop out of the driver's sight, a blip when you rise back.
    if (state === "red" && this.markerState !== "red") this.play("DriverCantSee")
    else if (state === "green" && this.markerState === "red") this.play("DriverSees")
    this.markerState = state
    this.driverMarker.enabled = state !== "hidden"
    if (state === "hidden" || !this.eye) return
    const color = state === "green" ? GREEN : RED
    this.driverEyeMats.forEach((m) => (m.mainPass.baseColor = color))
    // The halo pulses while the driver cannot see you.
    const pulse = state === "red" ? 0.12 + 0.08 * Math.sin(this.clock * 6) : 0.12
    this.driverHaloMat.mainPass.baseColor = new vec4(color.x, color.y, color.z, pulse)
    const words = state === "green" ? "Driver sees you" : "Driver can't see you"
    if (this.driverText.text !== words) this.driverText.text = words
    this.driverText.textFill.color = color
    const t = this.driverMarker.getTransform()
    t.setWorldPosition(this.eye)
    this.faceYaw(t, head)
    this.keepReadable(t, head, 200)
  }

  // ─── Arrow at the edge of view ────────────────────────────────────────────

  private buildArrow(): void {
    const v = this.visual(OBJECT_NAMES.arrow, this.root, MK.chevron(), this.glow(AMBER, true), ON_TOP + 5)
    this.arrow = v.getSceneObject()
    this.arrow.enabled = false
  }

  private updateArrow(): void {
    const zoneOn = this.zone.enabled && this.result !== null && this.frame !== null
    if (!zoneOn) {
      this.arrow.enabled = false
      return
    }
    const target = this.zonePatch.getTransform().getWorldPosition()
    const radius = Math.max(20, this.result!.depthCm / 2)
    if (this.cam.isSphereVisible(target, radius)) {
      this.arrow.enabled = false // the zone is in view
      return
    }
    // Direction to the zone in camera space (the camera looks down its -Z).
    const local = this.camT.getInvertedWorldTransform().multiplyPoint(target)
    const dir = new vec2(local.x, local.y)
    const len = Math.max(1e-4, dir.length)
    const ux = dir.x / len
    const uy = dir.y / len
    const depth = 70
    // An ellipse just inside the view, wider than it is tall; the arrow nudges toward the zone.
    const nudge = 1 + 0.06 * Math.sin(this.clock * 7)
    const pos = new vec3(ux * Math.tan(12 * MathUtils.DegToRad) * depth * nudge,
      uy * Math.tan(8 * MathUtils.DegToRad) * depth * nudge, -depth)
    const spin = quat.angleAxis(Math.atan2(-ux, uy), vec3.forward())
    const t = this.arrow.getTransform()
    t.setWorldPosition(this.camT.getWorldTransform().multiplyPoint(pos))
    t.setWorldRotation(this.camT.getWorldRotation().multiply(spin))
    t.setWorldScale(new vec3(4, 4, 4))
    this.arrow.enabled = true
  }

  // ─── Demo remote (editor only) ─────────────────────────────────────────────

  /**
   * Lets an editor script film the demo video: it moves the preview camera itself and
   * sends these messages (LensPreview.postMessage) to press things the way a pinch
   * would. Only listens inside Lens Studio; does nothing on glasses.
   */
  private bindDemoRemote(): void {
    if (!global.deviceInfoSystem.isEditor()) return
    const ev = this.createEvent("MessageEvent" as unknown as "SceneEvent") as SceneEvent
    ev.bind((e: any) => {
      const m = e && e.data
      if (m && typeof m.hoodDemo === "string") this.onDemoMessage(m)
    })
  }

  private onDemoMessage(m: {hoodDemo: string; i?: number; on?: boolean; interval?: number; value?: number}): void {
    switch (m.hoodDemo) {
      case "timeScale":
        this.timeScale = Math.max(0.01, m.value ?? 1)
        break
      case "at": {
        // Run another remote message after `t` seconds of Lens time (scripts can't wait while filming).
        const later = (m as any).msg
        const d = this.createEvent("DelayedCallbackEvent")
        d.bind(() => this.onDemoMessage(later))
        d.reset(Math.max(0, (m as any).t ?? 0) / this.timeScale)
        break
      }
      case "markAll":
        for (let i = this.marks.length; i < 3; i++) this.pinch(i)
        break
      case "pinch":
        this.pinch(m.i ?? this.marks.length)
        break
      case "pinchSequence": {
        // The remaining pinches, `interval` seconds of Lens time apart, starting now.
        const interval = (m.interval ?? 1.5) / this.timeScale
        for (let k = 0; k < 3 - this.marks.length; k++) {
          const d = this.createEvent("DelayedCallbackEvent")
          d.bind(() => this.pinch(this.marks.length))
          d.reset(k * interval)
        }
        break
      }
      case "show":
        this.panel.setShow(!!m.on)
        break
      case "height":
        this.panel.pressHeight(m.i ?? 0)
        break
      case "startOver":
        this.startOver()
        break
    }
  }

  // ─── Sound ─────────────────────────────────────────────────────────────────

  /** One AudioComponent per effect, so a short sound never cuts off a longer one. */
  private loadSounds(): void {
    // requireAsset only resolves string literals, so each path is written out.
    const loaders: {[name: string]: () => Asset} = {
      MarkPoint1: () => requireAsset("../GeneratedSFX/MarkPoint1.wav"),
      MarkPoint2: () => requireAsset("../GeneratedSFX/MarkPoint2.wav"),
      Measured: () => requireAsset("../GeneratedSFX/Measured.wav"),
      Reveal: () => requireAsset("../GeneratedSFX/Reveal.wav"),
      Hide: () => requireAsset("../GeneratedSFX/Hide.wav"),
      SelectHeight: () => requireAsset("../GeneratedSFX/SelectHeight.wav"),
      StartOver: () => requireAsset("../GeneratedSFX/StartOver.wav"),
      DriverCantSee: () => requireAsset("../GeneratedSFX/DriverCantSee.wav"),
      DriverSees: () => requireAsset("../GeneratedSFX/DriverSees.wav"),
    }
    for (const name of Object.keys(SOUNDS)) {
      try {
        const track = loaders[name]() as AudioTrackAsset
        if (!track) continue
        const a = this.root.createComponent("Component.AudioComponent") as AudioComponent
        a.audioTrack = track
        a.volume = SOUNDS[name]
        this.sounds.set(name, a)
      } catch (e) {
        print(`Hood Shadow: sound ${name} is missing (${e})`)
      }
    }
  }

  private play(name: string): void {
    const a = this.sounds.get(name)
    if (!a) return
    if (a.isPlaying()) a.stop(false)
    a.play(1)
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────

  /** Grow a label with distance beyond `baseCm`, so it stays readable from across the driveway. */
  private keepReadable(t: Transform, head: vec3, baseCm: number): void {
    const s = Math.min(4, Math.max(1, t.getWorldPosition().distance(head) / baseCm))
    t.setWorldScale(new vec3(s, s, s))
  }

  /** Turn a vertical, +Z-facing thing about the vertical axis to face the head. */
  private faceYaw(t: Transform, head: vec3): void {
    const p = t.getWorldPosition()
    const dx = head.x - p.x
    const dz = head.z - p.z
    if (dx * dx + dz * dz < 1e-4) return
    t.setWorldRotation(quat.angleAxis(Math.atan2(dx, dz), vec3.up()))
  }

  /** Turn a +Z-facing thing to face the head fully (yaw and pitch). */
  private faceHead(t: Transform, head: vec3): void {
    const d = head.sub(t.getWorldPosition())
    if (d.length < 1e-3) return
    const n = d.normalize()
    t.setWorldRotation(quat.angleAxis(Math.atan2(n.x, n.z), vec3.up())
      .multiply(quat.angleAxis(-Math.asin(n.y), vec3.right())))
  }
}
