// Done criterion 2: Pressing Show what's hidden shows the child-height figure through
// the hood, and pressing it again hides it.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {OBJECT_NAMES} from "../Scripts/HoodShadow"
import {HoodShadowKit} from "./HoodShadowTestKit"

@component
export class C2ShowHiddenScenario extends Scenario {
  async run(): Promise<void> {
    const kit = await HoodShadowKit.create()
    await kit.markHood()
    expect(kit.shown(OBJECT_NAMES.figure), "figure hidden before pressing").toBe(false)

    await kit.tap("ShowHiddenButton")
    expect(kit.lens.figureVisible, "figure shows after the first press").toBe(true)
    expect(kit.shown(OBJECT_NAMES.figure)).toBe(true)

    // It stands on the ground, 1 m in front of the bumper (the zone is longer than 1 m).
    const base = kit.worldPos(OBJECT_NAMES.figure)
    expect(base.y, "figure stands on the ground").toBeCloseTo(kit.lens.groundY, 0)
    expect(kit.beyondBumperCm(base), "figure distance in front of the bumper, cm").toBeCloseTo(100, 0)
    // It is child height, and the hood really hides it: its top is under the sightline.
    const fill = kit.obj(OBJECT_NAMES.figure).getChild(0).getComponent("Component.RenderMeshVisual") as RenderMeshVisual
    expect(fill.mesh.aabbMax.y, "figure height, cm").toBeCloseTo(74, 0)
    const sightlineAtFigure = 150 - (35 / 190) * (210 + 100)
    expect(74, "figure top is below the sightline, so the hood hides it").toBeLessThan(sightlineAtFigure)
    // So it is drawn through the hood: its outline ignores depth and renders after the car.
    const outline = kit.obj(OBJECT_NAMES.figure).getChild(1).getComponent("Component.RenderMeshVisual") as RenderMeshVisual
    expect(outline.mainMaterial.mainPass.depthTest, "figure drawn through the hood (no depth test)").toBe(false)

    await kit.tap("ShowHiddenButton")
    expect(kit.lens.figureVisible, "figure hides after the second press").toBe(false)
    expect(kit.shown(OBJECT_NAMES.figure)).toBe(false)
  }
}
