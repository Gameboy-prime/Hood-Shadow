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
// All the maths lives in BlindZoneMath.ts; this file only places things.

import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import * as BZ from "./BlindZoneMath"
import * as MK from "./MeshKit"
import {DashPanel} from "./DashPanel"
import {StandInCar} from "./StandInCar"

const RED = new vec4(1, 0.18, 0.12, 1)
const RED_FILL = new vec4(1, 0.12, 0.08, 0.42)
const AMBER = new vec4(1, 0.72, 0.12, 1)
const AMBER_DIM = new vec4(1, 0.72, 0.12, 0.35)
const AMBER_FILL = new vec4(1, 0.72, 0.12, 0.22)
const HOVER = new vec4(1, 0.95, 0.7, 1)
const GREEN = new vec4(0.25, 1, 0.4, 1)
const WHITE = new vec4(1, 1, 1, 1)
const LINE_WHITE = new vec4(1, 1, 1, 0.9)

/** Render order for things that must draw over the stand-in car. */
const ON_TOP = 200

/** The far-edge label lies on the ground with its centre this far beyond the far edge,
 *  in the gap between the red far-edge line and the green marker. */
const ZONE_LABEL_BEYOND_CM = 24
/** The label turns over only once the head is this far past it, so it never flickers. */
const ZONE_LABEL_FLIP_MARGIN_CM = 15

export const OBJECT_NAMES = {
  sightline: (i: number) => `Sightline_${i}`,
  markDot: (i: number) => `MarkDot_${i}`,
  figure: "ChildFigure",
  zone: "BlindZone",
  zonePatch: "ZonePatch",
  zoneFarEdge: "ZoneFarEdge",
  zoneLabelGroup: "ZoneFarEdgeLabelGroup",
  zoneLabel: "ZoneFarEdgeLabel",
  zoneLabelWords: "ZoneFarEdgeLabelWords",
  greenMarker: "GreenMarker",
  driverMarker: "DriverMarker",
  driverMarkerText: "DriverMarkerText",
  arrow: "ZoneArrow",
}

type DriverMarkerState = "hidden" | "red" | "green"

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

  // Visuals.
  private sightlines: SceneObject[] = []
  private markDots: SceneObject[] = []
  private figure!: SceneObject
  private figureOutline!: RenderMeshVisual
  private figureFill!: RenderMeshVisual
  private zone!: SceneObject
  private zonePatch!: SceneObject
  private zoneLines: SceneObject[] = []
  private zoneFarEdge!: SceneObject
  private zoneLabelGroup!: SceneObject
  /** The distance, large: "2.0 m (6.6 ft)". */
  private zoneLabel!: Text
  /** The words under it, smaller: "a one-year-old is hidden up to here." */
  private zoneLabelWords!: Text
  /** True while the label is turned to be read from beyond the zone, looking back at the car. */
  private zoneLabelReadFromBeyond = true
  private greenMarker!: SceneObject
  private driverMarker!: SceneObject
  private driverEyeMats: Material[] = []
  private driverText!: Text
  private arrow!: SceneObject
  private targetMats: Material[] = []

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
      const rmv = this.car.targetVisuals[i].getComponent("Component.RenderMeshVisual") as RenderMeshVisual
      this.targetMats.push(rmv.mainMaterial)
    })
    this.refreshTargets()
  }

  private pinch(i: number): void {
    if (i !== this.marks.length || this.marks.length >= 3) return // in order, once each
    const head = this.head()
    this.marks.push(this.car.hoodEdgePoint(i))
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
    this.childIndex = index
    this.recompute()
    this.refreshPanel()
  }

  private startOver(): void {
    this.marks = []
    this.lastPinchHead = null
    this.seat = null
    this.eye = null
    this.frame = null
    this.result = null
    this.live = false
    this.outside = false
    this.figureShown = false
    this.panel.resetShow()
    this.sightlines.forEach((s) => (s.enabled = false))
    this.markDots.forEach((d) => (d.enabled = false))
    this.figure.enabled = false
    this.zone.enabled = false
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
    this.clock += getDeltaTime()
    if (!this.uiReady) {
      // Every UIKit element has run its OnStart by the first update; only now hide rows.
      this.uiReady = true
      this.refreshPanel()
      this.figure.enabled = false
      this.zone.enabled = false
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
      if (this.outside && !wasOutside && this.audio) this.audio.play(1)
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
      BZ.CHILD_OPTIONS.map((o) => ({label: o.label, cm: o.heightCm})))
    this.panel.onShowToggled.add((on: boolean) => {
      this.figureShown = on
    })
    this.panel.onHeightSelected.add((i: number) => this.selectHeight(i))
    this.panel.onStartOver.add(() => this.startOver())
  }

  private refreshPanel(): void {
    if (!this.uiReady) return
    const instruction = BZ.instructionFor(this.marks.length)
    if (instruction !== null || !this.result) {
      this.panel.showInstruction(instruction ?? "", this.marks.length > 0)
    } else {
      this.panel.showNumber(BZ.cardNumberText(this.result.depthCm, BZ.CHILD_OPTIONS[this.childIndex]))
    }
  }

  // ─── Targets ───────────────────────────────────────────────────────────────

  private refreshTargets(): void {
    this.car.targets.forEach((t: SceneObject, i: number) => {
      const done = i < this.marks.length
      this.car.targetVisuals[i].enabled = !done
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
      if (i < this.marks.length || !this.targetMats[i]) return
      const next = i === this.marks.length
      const hover = next && this.hovered === i
      this.targetMats[i].mainPass.baseColor = hover ? HOVER : next ? AMBER : AMBER_DIM
      const r = this.car.targetDiameterCm / 2
      const s = r * (hover ? 1.35 : next ? pulse : 0.85)
      this.car.targetVisuals[i].getTransform().setLocalScale(new vec3(s, s, s))
    })
  }

  // ─── Sightlines ────────────────────────────────────────────────────────────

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

  private buildSightlines(): void {
    const lineMat = this.glow(LINE_WHITE, false)
    const dotMat = this.glow(WHITE, true)
    for (let i = 0; i < 3; i++) {
      const line = this.visual(OBJECT_NAMES.sightline(i), this.root, MK.unitBox(), lineMat).getSceneObject()
      line.enabled = false
      this.sightlines.push(line)
      const dot = this.visual(OBJECT_NAMES.markDot(i), this.root, MK.unitSphere(16), dotMat, ON_TOP).getSceneObject()
      dot.getTransform().setLocalScale(new vec3(1.6, 1.6, 1.6))
      dot.enabled = false
      this.markDots.push(dot)
    }
  }

  /** The eye the sightlines start from: the frozen/live eye once measured, else the last pinch. */
  private lineEye(): vec3 | null {
    return this.eye ?? this.lastPinchHead
  }

  private updateSightlines(): void {
    const eye = this.lineEye()
    const groundY = this.car.groundY()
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
      const start = this.outside ? eye : mark
      this.placeBeam(line, start, ground, 0.8)
      line.enabled = true
    }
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
    this.figureFill = this.visual("Fill", this.figure, MK.unitBox(), this.glow(AMBER_FILL, true), ON_TOP)
    this.figureOutline = this.visual("Outline", this.figure, MK.unitBox(), this.glow(AMBER, true), ON_TOP + 1)
    this.figure.enabled = false
  }

  /** A toddler-shaped outline, standing on y = 0, about 30 cm wide, `h` cm tall. */
  private drawFigure(h: number): void {
    const r = 0.115 * h // head radius
    const neck = h - 2 * r
    const shoulder = neck - 0.03 * h
    const hip = 0.42 * h
    const hand = hip + 0.03 * h
    const crotch = hip - 0.04 * h
    const right = [
      {x: 4, y: neck},
      {x: 11, y: shoulder},
      {x: 15, y: shoulder - 5},
      {x: 14.5, y: hand},
      {x: 11.5, y: hand},
      {x: 11.5, y: shoulder - 9},
      {x: 10, y: shoulder - 9},
      {x: 10, y: hip},
      {x: 9.5, y: 0},
      {x: 1.5, y: 0},
    ]
    const body = [...right, {x: 0, y: crotch}, ...right.slice().reverse().map((p) => ({x: -p.x, y: p.y}))]
    this.figureOutline.mesh = MK.ribbon(body, 1.6, true)
    const fill: {x: number; y: number}[][] = [MK.circlePoints(0, h - r, r, 28)]
    fill.push([{x: -10, y: hip}, {x: 10, y: hip}, {x: 11, y: shoulder}, {x: -11, y: shoulder}])
    fill.push([{x: -9.5, y: 0}, {x: -1.5, y: 0}, {x: 0, y: crotch}, {x: -10, y: hip}])
    fill.push([{x: 1.5, y: 0}, {x: 9.5, y: 0}, {x: 10, y: hip}, {x: 0, y: crotch}])
    this.figureFill.mesh = MK.filledPolygons(fill)
    this.headOutline(h, r)
  }

  private headRing: RenderMeshVisual | null = null
  private headOutline(h: number, r: number): void {
    if (!this.headRing) {
      this.headRing = this.visual("HeadOutline", this.figure, MK.unitBox(), this.glow(AMBER, true), ON_TOP + 1)
    }
    this.headRing.mesh = MK.ribbon(MK.circlePoints(0, h - r, r, 28), 1.6, true)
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
    this.zonePatch = this.visual(OBJECT_NAMES.zonePatch, this.zone, MK.groundQuad(), this.glow(RED_FILL, false), 10)
      .getSceneObject()
    const lineMat = this.glow(LINE_WHITE, false)
    for (let k = 0; k < 20; k++) {
      const l = this.visual(`ZoneLine_${k}`, this.zone, MK.unitBox(), lineMat, 11).getSceneObject()
      l.enabled = false
      this.zoneLines.push(l)
    }
    this.zoneFarEdge = this.visual(OBJECT_NAMES.zoneFarEdge, this.zone, MK.unitBox(), this.glow(RED, false), 12)
      .getSceneObject()
    this.greenMarker = this.visual(OBJECT_NAMES.greenMarker, this.zone, MK.unitBox(), this.glow(GREEN, false), 12)
      .getSceneObject()

    // Far-edge label: a large distance over a smaller line of words, lying on the ground.
    // Both lines stay about 1.2 m wide so they fit the glasses' narrow view from 2.5 m away.
    this.zoneLabelGroup = global.scene.createSceneObject(OBJECT_NAMES.zoneLabelGroup)
    this.zoneLabelGroup.setParent(this.root)
    this.zoneLabel = this.groundText(OBJECT_NAMES.zoneLabel, this.zoneLabelGroup, 760, 60, 11, 5.5)
    this.zoneLabelWords = this.groundText(OBJECT_NAMES.zoneLabelWords, this.zoneLabelGroup, 360, 62, 6, -10.5)
    this.zoneLabelGroup.enabled = false
    this.zone.enabled = false
  }

  /** One centred line of white text for the ground label. It shrinks to stay inside its width. */
  private groundText(
    name: string,
    parent: SceneObject,
    size: number,
    halfWidthCm: number,
    halfHeightCm: number,
    yCm: number,
  ): Text {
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
    t.textFill.color = WHITE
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

    const p = this.zonePatch.getTransform()
    p.setLocalPosition(new vec3(0, 0, D / 2))
    p.setLocalScale(new vec3(W, 1, D))

    const offsets = BZ.zoneLineOffsetsCm(D)
    this.zoneLines.forEach((l, k) => {
      const on = k < offsets.length
      l.enabled = on
      if (!on) return
      l.getTransform().setLocalPosition(new vec3(0, 0.2, offsets[k]))
      l.getTransform().setLocalScale(new vec3(W, 0.4, 1.2))
    })
    this.zoneFarEdge.getTransform().setLocalPosition(new vec3(0, 0.3, D))
    this.zoneFarEdge.getTransform().setLocalScale(new vec3(W, 0.6, 2.5))
    this.greenMarker.getTransform().setLocalPosition(new vec3(0, 0.3, D + BZ.GREEN_MARKER_BEYOND_CM))
    this.greenMarker.getTransform().setLocalScale(new vec3(W, 0.6, 8))

    const parts = BZ.farEdgeLabelParts(this.result.depthCm, BZ.CHILD_OPTIONS[this.childIndex])
    if (this.zoneLabel.text !== parts.distance) this.zoneLabel.text = parts.distance
    if (this.zoneLabelWords.text !== parts.words) this.zoneLabelWords.text = parts.words
    // Painted flat on the ground just beyond the far edge, between the red line and the
    // green marker, at real size, so it never crosses the child figure. It turns over to
    // read the right way up from whichever side of it the head is on.
    const lt = this.zoneLabelGroup.getTransform()
    const labelZ = D + ZONE_LABEL_BEYOND_CM
    const headZ = zt.getInvertedWorldTransform().multiplyPoint(head).z
    if (headZ > labelZ + ZONE_LABEL_FLIP_MARGIN_CM) this.zoneLabelReadFromBeyond = true
    else if (headZ < labelZ - ZONE_LABEL_FLIP_MARGIN_CM) this.zoneLabelReadFromBeyond = false
    lt.setWorldPosition(zt.getWorldTransform().multiplyPoint(new vec3(0, 1, labelZ)))
    const flat = quat.angleAxis(-Math.PI / 2, vec3.right()) // text faces up, its top toward the car
    const turn = this.zoneLabelReadFromBeyond ? quat.quatIdentity() : quat.angleAxis(Math.PI, vec3.up())
    lt.setWorldRotation(zt.getWorldRotation().multiply(turn).multiply(flat))
    lt.setWorldScale(vec3.one())
  }

  // ─── Driver marker ─────────────────────────────────────────────────────────

  private buildDriverMarker(): void {
    this.driverMarker = global.scene.createSceneObject(OBJECT_NAMES.driverMarker)
    this.driverMarker.setParent(this.root)
    const almond: {x: number; y: number}[] = []
    const n = 16
    for (let i = 0; i <= n; i++) almond.push({x: -9 + (18 * i) / n, y: 5 * Math.sin((Math.PI * i) / n)})
    for (let i = n - 1; i > 0; i--) almond.push({x: -9 + (18 * i) / n, y: -5 * Math.sin((Math.PI * i) / n)})
    const outlineMat = this.glow(RED, true)
    const pupilMat = this.glow(RED, true)
    this.visual("EyeOutline", this.driverMarker, MK.ribbon(almond, 1.4, true), outlineMat, ON_TOP)
    this.visual("Pupil", this.driverMarker, MK.filledPolygons([MK.circlePoints(0, 0, 3, 20)]), pupilMat, ON_TOP)
    this.driverEyeMats = [outlineMat, pupilMat]
    const textObj = global.scene.createSceneObject(OBJECT_NAMES.driverMarkerText)
    textObj.setParent(this.driverMarker)
    textObj.getTransform().setLocalPosition(new vec3(0, -12, 0))
    this.driverText = textObj.createComponent("Component.Text") as Text
    this.driverText.size = 200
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
    this.markerState = state
    this.driverMarker.enabled = state !== "hidden"
    if (state === "hidden" || !this.eye) return
    const color = state === "green" ? GREEN : RED
    this.driverEyeMats.forEach((m) => (m.mainPass.baseColor = color))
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
    // An ellipse just inside the view: wider than it is tall.
    const pos = new vec3(ux * Math.tan(12 * MathUtils.DegToRad) * depth, uy * Math.tan(8 * MathUtils.DegToRad) * depth,
      -depth)
    const spin = quat.angleAxis(Math.atan2(-ux, uy), vec3.forward())
    const t = this.arrow.getTransform()
    t.setWorldPosition(this.camT.getWorldTransform().multiplyPoint(pos))
    t.setWorldRotation(this.camT.getWorldRotation().multiply(spin))
    t.setWorldScale(new vec3(4, 4, 4))
    this.arrow.enabled = true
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
}
