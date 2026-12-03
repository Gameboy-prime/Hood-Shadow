// LeafIndex.ts — registers the Hood Shadow LEAF scenarios, one per done criterion
// in devpost/design-brief.md, plus Start over.

import {scenariosIndex} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import {ScenarioMetadata} from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata"
import {C1MarkHoodScenario} from "./C1MarkHoodScenario"
import {C2ShowHiddenScenario} from "./C2ShowHiddenScenario"
import {C3HeightButtonsScenario} from "./C3HeightButtonsScenario"
import {C4ZoneOnGroundScenario} from "./C4ZoneOnGroundScenario"
import {C5DriverMarkerScenario} from "./C5DriverMarkerScenario"
import {C6SitTallerScenario} from "./C6SitTallerScenario"
import {StartOverScenario} from "./StartOverScenario"
import {TargetHoverScenario} from "./TargetHoverScenario"

@component
export class LeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenariosIndex: ScenarioMetadata[] = [
    {id: "c1-mark-hood-sightlines", typename: C1MarkHoodScenario.getTypeName()},
    {id: "c2-show-hidden-toggle", typename: C2ShowHiddenScenario.getTypeName()},
    {id: "c3-height-buttons", typename: C3HeightButtonsScenario.getTypeName()},
    {id: "c4-zone-on-ground", typename: C4ZoneOnGroundScenario.getTypeName()},
    {id: "c5-driver-marker", typename: C5DriverMarkerScenario.getTypeName()},
    {id: "c6-sit-taller", typename: C6SitTallerScenario.getTypeName()},
    {id: "extra-start-over", typename: StartOverScenario.getTypeName()},
    {id: "extra-target-hover", typename: TargetHoverScenario.getTypeName()},
  ]
}
