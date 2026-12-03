// Extra (not a numbered done criterion): Start over clears the marks, sightlines,
// figure and zone, and goes back to the first instruction.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {OBJECT_NAMES} from "../Scripts/HoodShadow"
import {HoodShadowKit, SEAT} from "./HoodShadowTestKit"

@component
export class StartOverScenario extends Scenario {
  async run(): Promise<void> {
    const kit = await HoodShadowKit.create()
    expect(kit.shown("StartOverButton"), "Start over hidden before the first mark").toBe(false)
    await kit.pinchTarget(0)
    expect(kit.shown("StartOverButton"), "Start over shows from the first mark").toBe(true)
    await kit.pinchTarget(1)
    await kit.pinchTarget(2)
    await kit.tap("ShowHiddenButton")
    expect(kit.lens.figureVisible).toBe(true)
    // Where to stand later; the car's forward direction is cleared by Start over.
    const outside = kit.inFront(250, 150)

    await kit.tap("StartOverButton")
    expect(kit.lens.marksPlaced).toBe(0)
    expect(kit.lens.isMeasured).toBe(false)
    expect(kit.lens.figureVisible).toBe(false)
    expect(kit.lens.cardText).toBe("Parked, engine off. Pinch the left corner of your hood.")
    for (let i = 0; i < 3; i++) {
      expect(kit.shown(OBJECT_NAMES.sightline(i)), `sightline ${i} cleared`).toBe(false)
      expect(kit.shown(OBJECT_NAMES.markDot(i)), `mark ${i} cleared`).toBe(false)
    }
    expect(kit.shown("ShowHiddenButton")).toBe(false)
    expect(kit.shown("StartOverButton")).toBe(false)
    await kit.setHead(outside)
    expect(kit.shown(OBJECT_NAMES.zone), "no zone after Start over").toBe(false)
    await kit.setHead(SEAT)

    // And it can be measured again.
    await kit.markHood()
    expect(kit.lens.depthCm).toBeCloseTo(202.57, 1)
  }
}
