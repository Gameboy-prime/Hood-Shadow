// Done criterion 4: When I walk to the front of the car, the red zone is on the ground
// at real size, its far edge is at the distance shown on the card, and the green
// marker is 50 cm beyond it.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {OBJECT_NAMES} from "../Scripts/HoodShadow"
import {HoodShadowKit, SEAT} from "./HoodShadowTestKit"

@component
export class C4ZoneOnGroundScenario extends Scenario {
  async run(): Promise<void> {
    const kit = await HoodShadowKit.create()
    await kit.markHood()
    const seatedDepth = kit.lens.depthCm
    const cardMetres = kit.cardMetres()
    expect(kit.shown(OBJECT_NAMES.zone), "no zone while seated").toBe(false)
    const chime = kit.obj("Hood Shadow").getComponent("Component.AudioComponent") as AudioComponent
    expect(chime, "chime audio component").toBeTruthy()
    expect(!!chime.audioTrack && chime.audioTrack.name.includes("ZoneChime"), "chime track wired").toBe(true)
    expect(chime.isPlaying(), "no chime while seated").toBe(false)

    // Walk out and stand 2.5 m in front of the bumper, head 150 cm up.
    await kit.setHead(kit.inFront(250, 150))
    expect(kit.lens.isOutside, "the Lens knows I left the seat").toBe(true)
    expect(chime.isPlaying(), "a soft chime plays as the zone appears").toBe(true)
    expect(kit.shown(OBJECT_NAMES.zone), "red zone shows outside").toBe(true)
    expect(kit.shown(OBJECT_NAMES.greenMarker), "green marker shows outside").toBe(true)
    expect(kit.lens.depthCm, "walking away does not change the measurement").toBeCloseTo(seatedDepth, 2)

    // On the ground, as wide as the hood, as deep as the hidden zone.
    const patch = kit.obj(OBJECT_NAMES.zonePatch).getTransform()
    expect(patch.getWorldPosition().y - kit.lens.groundY, "zone height above the ground, cm").toBeLessThan(1.5)
    expect(patch.getWorldScale().x, "zone width = hood width, cm").toBeCloseTo(180, 0)
    expect(patch.getWorldScale().z, "zone depth, cm").toBeCloseTo(seatedDepth, 0)
    expect(kit.beyondBumperCm(patch.getWorldPosition()), "zone starts at the bumper").toBeCloseTo(seatedDepth / 2, 0)

    // The far edge is at the distance on the card.
    const farEdge = kit.beyondBumperCm(kit.worldPos(OBJECT_NAMES.zoneFarEdge))
    expect(farEdge, "far edge from the bumper, cm").toBeCloseTo(seatedDepth, 0)
    expect(Math.abs(farEdge / 100 - cardMetres), `far edge ${farEdge} cm vs card ${cardMetres} m`).toBeLessThan(0.051)
    // The label lies on the ground just beyond the far edge: the distance, then the words.
    const label = kit.obj(OBJECT_NAMES.zoneLabel).getComponent("Component.Text") as Text
    expect(label.text).toBe("2.0 m (6.6 ft)")
    const words = kit.obj(OBJECT_NAMES.zoneLabelWords).getComponent("Component.Text") as Text
    expect(words.text).toBe("a one-year-old is hidden up to here.")
    const labelBeyond = kit.beyondBumperCm(kit.worldPos(OBJECT_NAMES.zoneLabelGroup))
    expect(labelBeyond > farEdge && labelBeyond < farEdge + 50, "label sits between the far edge and the green marker").toBe(true)

    // The green marker is 50 cm beyond the far edge.
    const green = kit.beyondBumperCm(kit.worldPos(OBJECT_NAMES.greenMarker))
    expect(green - farEdge, "green marker beyond the far edge, cm").toBeCloseTo(50, 0)

    // From outside, the sightlines are full lines from the frozen eye down to the ground.
    const line = kit.obj(OBJECT_NAMES.sightline(1)).getTransform()
    const mid = line.getWorldPosition()
    const half = line.getWorldRotation().multiplyVec3(vec3.up()).uniformScale(line.getWorldScale().y / 2)
    expect(mid.sub(half).distance(SEAT), "sightline starts at the frozen eye").toBeLessThan(1)
    expect(mid.add(half).y - kit.lens.groundY, "sightline ends on the ground").toBeLessThan(1)

    // Sitting back down hides the zone again.
    await kit.setHead(SEAT)
    expect(kit.shown(OBJECT_NAMES.zone), "zone hides back in the seat").toBe(false)
  }
}
