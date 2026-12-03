// HoodShadowTestKit.ts — shared helpers for the Hood Shadow LEAF scenarios.
//
// Every scenario starts from a freshly reset Lens. The head is placed with the
// Lens's `headOverride` seam (the brief: "The LEAF test can set the head height
// directly"), starting at the brief's seat position, which is the preview camera's
// start (the world origin). Pinches and button presses go through LEAF's
// DefaultLeafInteractor, so they use the same Interactables as the mouse in the preview.

import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {findInteractableByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {DEFAULT_EVENT_TIMEOUT_MS, findSceneObjectByName, nextFrame, sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {HoodShadow} from "../Scripts/HoodShadow"
import {TARGET_NAMES} from "../Scripts/StandInCar"

/** The driver's eye in the brief: the preview camera's start position. */
export const SEAT = new vec3(0, 0, 0)

export class HoodShadowKit {
  readonly interactor = new DefaultLeafInteractor()
  readonly lens: HoodShadow

  private constructor(lens: HoodShadow) {
    this.lens = lens
    // Fail with the name of the event that never came, instead of hanging (default is -1, forever).
    this.interactor.eventTimeoutMs = DEFAULT_EVENT_TIMEOUT_MS
  }

  /** Wait for the Lens to finish building, find it, and sit in the driver's seat. */
  static async create(): Promise<HoodShadowKit> {
    await sleep(1200)
    const so = findSceneObjectByName("Hood Shadow")
    expect(so, "the 'Hood Shadow' scene object").toBeTruthy()
    const lens = so.getComponent(HoodShadow.getTypeName()) as HoodShadow
    expect(lens, "the HoodShadow component").toBeTruthy()
    const kit = new HoodShadowKit(lens)
    await kit.setHead(SEAT)
    return kit
  }

  async setHead(p: vec3): Promise<void> {
    this.lens.headOverride = p
    await nextFrame()
    await nextFrame()
  }

  /** Pinch one hood target and wait for its mark. */
  async pinchTarget(i: number): Promise<void> {
    const it = findInteractableByName(TARGET_NAMES[i], undefined, true)
    if (!it) throw new Error(`hood target ${TARGET_NAMES[i]} is not there or not enabled`)
    await this.interactor.trigger(it)
    await waitUntil(() => this.lens.marksPlaced >= i + 1, 3000,
      () => `after pinching ${TARGET_NAMES[i]}, marksPlaced = ${this.lens.marksPlaced}`)
    await nextFrame()
  }

  /** Pinch left corner, middle, right corner, in that order. */
  async markHood(): Promise<void> {
    for (let i = 0; i < 3; i++) await this.pinchTarget(i)
    await waitUntil(() => this.lens.isMeasured, 2000, () => "the measurement never completed")
  }

  /** Press a UIKit button by its scene object name once it is showing. */
  async tap(name: string): Promise<void> {
    await waitUntil(() => !!findInteractableByName(name, undefined, true), 3000,
      () => `button '${name}' never became enabled`)
    await this.interactor.trigger(findInteractableByName(name, undefined, true)!)
    await sleep(200)
  }

  obj(name: string): SceneObject {
    const so = findSceneObjectByName(name)
    if (!so) throw new Error(`scene object '${name}' not found`)
    return so
  }

  shown(name: string): boolean {
    const so = findSceneObjectByName(name)
    return !!so && so.isEnabledInHierarchy
  }

  worldPos(name: string): vec3 {
    return this.obj(name).getTransform().getWorldPosition()
  }

  /** The hood-edge point a target marks. */
  markPoint(i: number): vec3 {
    return this.worldPos(TARGET_NAMES[i])
  }

  /** Signed distance of a point in front of the bumper, along the car's forward direction. */
  beyondBumperCm(p: vec3): number {
    const f = this.lens.carForward
    if (!f) throw new Error("no car forward yet (hood not marked)")
    return p.sub(this.lens.bumperPoint).dot(f)
  }

  /** The metres figure at the start of the card, e.g. "2.0 m (6.6 ft) hidden (1 year)" -> 2.0. */
  cardMetres(): number {
    const m = /^(?:over )?([0-9.]+) m /.exec(this.lens.cardText)
    if (!m) throw new Error(`card does not start with a metres figure: '${this.lens.cardText}'`)
    return parseFloat(m[1])
  }

  /** A point at ground level + `heightCm`, `beyondBumper` cm in front of the bumper, on the car's centre line. */
  inFront(beyondBumper: number, heightCm: number): vec3 {
    const f = this.lens.carForward!
    const b = this.lens.bumperPoint.add(f.uniformScale(beyondBumper))
    return new vec3(b.x, this.lens.groundY + heightCm, b.z)
  }
}
