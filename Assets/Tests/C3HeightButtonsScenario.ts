// Done criterion 3: Pressing 1 year, 2 years and 5 years changes the figure's height
// and the zone depth: about 2.0 m, 1.4 m and 0.1 m on the stand-in car.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {PANEL_NAMES} from "../Scripts/DashPanel"
import {OBJECT_NAMES} from "../Scripts/HoodShadow"
import {HoodShadowKit} from "./HoodShadowTestKit"

const CASES = [
  // Pressed out of order so both growing and shrinking are covered.
  {button: 1, heightCm: 86, depthCm: 137.43, card: "1.4 m (4.5 ft) hidden (2 years)"},
  {button: 2, heightCm: 110, depthCm: 7.14, card: "0.1 m (0.2 ft) hidden (5 years)"},
  {button: 0, heightCm: 74, depthCm: 202.57, card: "2.0 m (6.6 ft) hidden (1 year)"},
]

@component
export class C3HeightButtonsScenario extends Scenario {
  async run(): Promise<void> {
    const kit = await HoodShadowKit.create()
    await kit.markHood()
    await kit.tap("ShowHiddenButton")
    expect(kit.lens.figureVisible).toBe(true)

    for (const c of CASES) {
      await kit.tap(PANEL_NAMES.heights[c.button])
      expect(kit.lens.childHeightCm, `height after pressing ${PANEL_NAMES.heights[c.button]}`).toBe(c.heightCm)
      expect(kit.lens.depthCm, `zone depth for ${c.heightCm} cm, cm`).toBeCloseTo(c.depthCm, 1)
      expect(kit.lens.cardText).toBe(c.card)
      // The figure is redrawn at the new height.
      const fill = kit.obj(OBJECT_NAMES.figure).getChild(0).getComponent("Component.RenderMeshVisual") as RenderMeshVisual
      expect(fill.mesh.aabbMax.y, `drawn figure height for ${c.heightCm} cm`).toBeCloseTo(c.heightCm, 0)
      // The chosen button stays lit, the others go off.
      PANEL_NAMES.heights.forEach((name, i) => {
        const b = kit.obj(name).getComponent(Button.getTypeName()) as Button
        expect(b.isOn, `${name} lit`).toBe(i === c.button)
      })
    }
  }
}
