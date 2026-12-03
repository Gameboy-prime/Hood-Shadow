// Done criterion 5: Standing in the zone and lowering my head below the sightline
// turns the driver marker red, and raising it turns the marker green.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {OBJECT_NAMES} from "../Scripts/HoodShadow"
import {HoodShadowKit, SEAT} from "./HoodShadowTestKit"

@component
export class C5DriverMarkerScenario extends Scenario {
  async run(): Promise<void> {
    const kit = await HoodShadowKit.create()
    await kit.markHood()
    expect(kit.lens.driverMarkerState, "no driver marker while seated").toBe("hidden")

    // Standing in the zone, 1 m in front of the bumper. The sightline over the hood
    // there is 150 - (35/190) * 310 = 92.9 cm above the ground.
    await kit.setHead(kit.inFront(100, 80)) // crouched: head 80 cm up, below the sightline
    expect(kit.lens.driverMarkerState, "head below the sightline").toBe("red")
    expect(kit.shown(OBJECT_NAMES.driverMarker)).toBe(true)
    const text = kit.obj(OBJECT_NAMES.driverMarkerText).getComponent("Component.Text") as Text
    expect(text.text).toBe("Driver can't see you")
    expect(text.textFill.color.x > 0.9 && text.textFill.color.y < 0.3, "marker text is red").toBe(true)
    // The marker sits at the frozen eye position behind the windshield.
    expect(kit.worldPos(OBJECT_NAMES.driverMarker).distance(SEAT), "marker at the driver's eye").toBeLessThan(0.5)

    await kit.setHead(kit.inFront(100, 150)) // standing up: head 150 cm up, above the sightline
    expect(kit.lens.driverMarkerState, "head above the sightline").toBe("green")
    expect(text.text).toBe("Driver sees you")
    expect(text.textFill.color.y > 0.9 && text.textFill.color.x < 0.5, "marker text is green").toBe(true)

    await kit.setHead(kit.inFront(100, 85)) // just under the 92.9 cm line again
    expect(kit.lens.driverMarkerState, "lowering again turns it red").toBe("red")
    await kit.setHead(kit.inFront(100, 100)) // just over it
    expect(kit.lens.driverMarkerState, "raising again turns it green").toBe("green")

    // Walk off to the side of the car: the marker hides.
    const side = kit.inFront(100, 150).add(new vec3(250, 0, 0))
    await kit.setHead(side)
    expect(kit.lens.driverMarkerState, "beside the car, not in front of the bumper").toBe("hidden")
  }
}
