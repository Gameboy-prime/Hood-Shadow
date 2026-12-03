// Done criterion 1: From the seat, pinching the three hood-edge targets draws three
// sightlines, and the card shows the front blind zone in metres for the chosen height.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {OBJECT_NAMES} from "../Scripts/HoodShadow"
import {HoodShadowKit, SEAT} from "./HoodShadowTestKit"

@component
export class C1MarkHoodScenario extends Scenario {
  async run(): Promise<void> {
    const kit = await HoodShadowKit.create()
    expect(kit.lens.marksPlaced, "no marks at the start").toBe(0)
    expect(kit.lens.cardText).toBe("Parked, engine off. Pinch the left corner of your hood.")

    const instructions = ["Pinch the middle of your hood edge.", "Pinch the right corner of your hood."]
    for (let i = 0; i < 3; i++) {
      await kit.pinchTarget(i)
      expect(kit.lens.marksPlaced, `marks after pinch ${i + 1}`).toBe(i + 1)
      expect(kit.shown(OBJECT_NAMES.sightline(i)), `sightline ${i} drawn`).toBe(true)
      expect(kit.shown(OBJECT_NAMES.markDot(i)), `bright dot on mark ${i}`).toBe(true)
      // The dot sits exactly on the hood-edge mark.
      expect(kit.worldPos(OBJECT_NAMES.markDot(i)).distance(kit.markPoint(i)), `dot ${i} on its mark`).toBeLessThan(0.5)
      // The sightline runs along eye -> mark (seen end-on from the seat).
      const line = kit.obj(OBJECT_NAMES.sightline(i)).getTransform()
      const along = line.getWorldRotation().multiplyVec3(vec3.up()).normalize()
      const expected = kit.markPoint(i).sub(SEAT).normalize()
      expect(along.dot(expected), `sightline ${i} points from the eye over its mark`).toBeGreaterThan(0.999)
      if (i < 2) expect(kit.lens.cardText, `instruction after mark ${i + 1}`).toBe(instructions[i])
    }

    // After the third mark the card shrinks to the number for the chosen height (1 year by default).
    expect(kit.lens.isMeasured).toBe(true)
    expect(kit.lens.childHeightCm, "1 year is selected at the start").toBe(74)
    expect(kit.lens.cardText).toBe("2.0 m (6.6 ft) hidden (1 year)")
    expect(kit.lens.depthCm, "hidden depth, cm").toBeCloseTo(202.57, 1)
    expect(kit.shown("ShowHiddenButton"), "Show what's hidden appears after three marks").toBe(true)
    expect(kit.shown("HeightButtons"), "height buttons appear after three marks").toBe(true)
  }
}
