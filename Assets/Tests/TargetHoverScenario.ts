// Extra (brief, "Hands and input"): the targets are big and highlight when aimed at,
// and only the next target in order (left, middle, right) accepts a pinch.

import {findInteractableByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {HoodShadowKit} from "./HoodShadowTestKit"

@component
export class TargetHoverScenario extends Scenario {
  async run(): Promise<void> {
    const kit = await HoodShadowKit.create()
    const glow = kit.obj("HoodTarget_Left").getChild(0)
    const mat = (glow.getComponent("Component.RenderMeshVisual") as RenderMeshVisual).mainMaterial
    const radius = 5 // 10 cm across

    // Not aimed at: amber, gently pulsing around its 10 cm size.
    expect(glow.getTransform().getLocalScale().x, "resting size").toBeLessThan(radius * 1.2)
    expect(mat.mainPass.baseColor.z, "resting colour is amber").toBeLessThan(0.3)

    // Aimed at: it grows and turns pale.
    const target = findInteractableByName("HoodTarget_Left", undefined, true)!
    const hovering = kit.interactor.hover(target, 800)
    await sleep(400)
    expect(glow.getTransform().getLocalScale().x, "size while aimed at").toBeGreaterThan(radius * 1.3)
    expect(mat.mainPass.baseColor.z, "highlight colour while aimed at").toBeGreaterThan(0.6)
    await hovering
    await sleep(200)
    expect(glow.getTransform().getLocalScale().x, "back to resting size").toBeLessThan(radius * 1.2)

    // Out of order: the middle and right targets are dim and not pinchable yet.
    expect(findInteractableByName("HoodTarget_Middle", undefined, true), "middle not pinchable first").toBeFalsy()
    expect(findInteractableByName("HoodTarget_Right", undefined, true), "right not pinchable first").toBeFalsy()
    const midMat = (kit.obj("HoodTarget_Middle").getChild(0).getComponent("Component.RenderMeshVisual") as RenderMeshVisual)
      .mainMaterial
    expect(midMat.mainPass.baseColor.w, "later targets are dimmed").toBeLessThan(0.5)
  }
}
