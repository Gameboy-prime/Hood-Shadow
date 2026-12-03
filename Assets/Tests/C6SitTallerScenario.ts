// Done criterion 6: Back in the seat, raising my head 5 cm shrinks the zone and the
// card shows the smaller number, about 1.75 m for the one-year-old.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {OBJECT_NAMES} from "../Scripts/HoodShadow"
import {HoodShadowKit, SEAT} from "./HoodShadowTestKit"

@component
export class C6SitTallerScenario extends Scenario {
  async run(): Promise<void> {
    const kit = await HoodShadowKit.create()
    await kit.markHood()
    expect(kit.lens.depthCm).toBeCloseTo(202.57, 1)
    expect(kit.lens.cardText).toBe("2.0 m (6.6 ft) hidden (1 year)")

    // Go out and come back in (the brief's "back in the seat"), then sit 5 cm taller.
    await kit.setHead(kit.inFront(200, 150))
    expect(kit.lens.isOutside).toBe(true)
    await kit.setHead(SEAT)
    expect(kit.lens.isLive, "live again back in the seat").toBe(true)
    await kit.setHead(SEAT.add(new vec3(0, 5, 0)))
    expect(kit.lens.depthCm, "zone with the eyes 5 cm higher, cm").toBeCloseTo(174.75, 1)
    expect(kit.lens.cardText, "card shows the smaller number").toBe("1.7 m (5.7 ft) hidden (1 year)")
    expect(kit.cardMetres()).toBeLessThan(2.0)

    // Leaning out of the 30 cm live radius freezes the number at the last value inside it.
    await kit.setHead(SEAT.add(new vec3(0, 5, -50)))
    expect(kit.lens.isLive, "50 cm forward is outside the live radius").toBe(false)
    expect(kit.lens.depthCm, "frozen at the sitting-taller value").toBeCloseTo(174.75, 1)

    // Stepping out shows the smaller zone on the ground.
    await kit.setHead(kit.inFront(250, 150))
    const farEdge = kit.beyondBumperCm(kit.worldPos(OBJECT_NAMES.zoneFarEdge))
    expect(farEdge, "far edge of the smaller zone, cm").toBeCloseTo(174.75, 0)
  }
}
