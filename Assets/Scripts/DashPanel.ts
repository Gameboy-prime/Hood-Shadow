// DashPanel.ts — the one panel on the dash: instruction card and buttons.
//
// Layout from devpost/design-brief.md (all cm, panel local space, top edge at y = 0,
// content hanging down, facing +Z toward the driver):
//   card               20 x 12 while marking, shrinks to 20 x 8 (just the number)
//   Show what's hidden 20 x 5.5, top row, toggles the figure
//   1 year / 2 years / 5 years   6 x 6 each, 1 cm gaps; the chosen one stays lit
//   Start over          8 x 3.5, on its own 2.5 cm below the height row
// The whole panel is about 20 x 27 cm.
//
// Look: a dark glass card with an amber "HOOD SHADOW" header and three step dots;
// one instruction at a time, then a big distance readout. Amber is the one accent
// colour (it is also the child's colour). The height buttons carry child silhouettes
// drawn to scale, so the three heights can be compared at a glance.
//
// Built with UIKit (Button, ToggleGroup, RoundedRectangle) so the buttons work with
// the mouse in Interactive Preview and with LEAF. Object names are stable because
// the LEAF scenarios look the buttons up by name.

import Event from "InteractionKit.lspkg/Utils/Event"
import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {ToggleGroup} from "UIKit.lspkg/Scripts/Components/Toggle/ToggleGroup"
import {ToggleSelectedArgs} from "UIKit.lspkg/Scripts/Components/Toggle/BaseToggleGroup"
import {GradientParameters, RoundedRectangle} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle"
import {RoundedRectangleVisual} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangleVisual"
import {System3} from "UIKit.lspkg/Scripts/Themes/System-3.0/System3"
import {ThemeService} from "UIKit.lspkg/Scripts/Themes/ThemeService"
import * as MK from "./MeshKit"

export const PANEL_NAMES = {
  card: "InstructionCard",
  cardText: "InstructionCardText",
  show: "ShowHiddenButton",
  heights: ["Height1YearButton", "Height2YearsButton", "Height5YearsButton"],
  heightRow: "HeightButtons",
  startOver: "StartOverButton",
}

/** What the card shows once the hood is measured. */
export interface NumberCard {
  /** The whole line, as the tests and the brief word it: "2.0 m (6.6 ft) hidden (1 year)". */
  full: string
  /** "2.0 m" */
  metres: string
  /** "6.6 ft" */
  feet: string
  /** "hidden in front of your bumper for a one-year-old" */
  caption: string
}

const WHITE = new vec4(1, 1, 1, 1)
const SOFT_WHITE = new vec4(1, 1, 1, 0.72)
const AMBER = new vec4(1, 0.72, 0.16, 1)
const AMBER_SOFT = new vec4(1, 0.72, 0.16, 0.35)

const PANEL_W = 20
const CARD_FULL_H = 12
const CARD_NUMBER_H = 8
const SHOW_H = 5.5
const HEIGHT_BTN = 6
const HEIGHT_GAP = 1
const START_W = 8
const START_H = 3.5

// Row centres (y, cm below the panel's top edge), derived so the rows never drift apart.
const SHOW_Y = -(CARD_NUMBER_H + 1 + SHOW_H / 2)
const HEIGHT_Y = SHOW_Y - SHOW_H / 2 - 1 - HEIGHT_BTN / 2
const START_Y = HEIGHT_Y - HEIGHT_BTN / 2 - 2.5 - START_H / 2
/** Total panel height: about 27 cm. */
export const PANEL_H = -(START_Y - START_H / 2)

const LIFT = 0.5 // labels sit this far in front of their button face
/** Child silhouettes on the height buttons: cm of icon per cm of real height. */
const ICON_SCALE = 2.0 / 74

function obj(parent: SceneObject, name: string, pos: vec3): SceneObject {
  const so = global.scene.createSceneObject(name)
  so.setParent(parent)
  so.getTransform().setLocalPosition(pos)
  return so
}

function text(parent: SceneObject, name: string, s: string, size: number, w: number, h: number,
    color: vec4, pos: vec3, align = HorizontalAlignment.Center): Text {
  const so = obj(parent, name, pos)
  const t = so.createComponent("Component.Text") as Text
  t.text = s
  t.size = size
  t.depthTest = true
  t.layoutRect = Rect.create(-w / 2, w / 2, -h / 2, h / 2)
  t.horizontalOverflow = HorizontalOverflow.Wrap
  t.horizontalAlignment = align
  t.verticalAlignment = VerticalAlignment.Center
  t.textFill.mode = TextFillMode.Solid
  t.textFill.color = color
  return t
}

function stop(color: vec4, percent: number, enabled = true): {enabled: boolean; color: vec4; percent: number} {
  return {enabled, color, percent}
}

/** A two-colour linear gradient, tilted like UIKit's own. */
function grad(c0: vec4, c1: vec4): GradientParameters {
  return {
    enabled: true,
    type: "Linear",
    start: new vec2(-1, 0.2),
    end: new vec2(1, -0.2),
    stop0: stop(c0, 0),
    stop1: stop(c1, 1),
    stop2: stop(c1, 1, false),
    stop3: stop(c1, 1, false),
    stop4: stop(c1, 1, false),
    stop5: stop(c1, 1, false),
    stop6: stop(c1, 1, false),
  }
}

export class DashPanel {
  public readonly root: SceneObject
  public readonly onShowToggled = new Event<boolean>()
  public readonly onHeightSelected = new Event<number>()
  public readonly onStartOver = new Event<void>()

  private mat: (color: vec4) => Material
  private cardObj: SceneObject
  private cardPlate: RoundedRectangle
  private accent: RoundedRectangle
  private brand: Text
  private dots: RenderMeshVisual[] = []
  private dotMats: Material[] = []
  private safetyText: Text
  private cardText: Text
  private bigText: Text
  private feetText: Text
  private captionText: Text
  private showObj: SceneObject
  private showButton: Button
  private showLabel: Text
  private eyeSlash: SceneObject
  private heightRow: SceneObject
  private heightButtons: Button[] = []
  private startObj: SceneObject
  private startButton: Button
  private lastCard = ""
  private numberMode: boolean | null = null
  private themed = false

  /**
   * @param material makes an unlit material of a colour, for the panel's drawn icons
   */
  constructor(root: SceneObject, initialHeightIndex: number, heightLabels: {label: string; cm: number}[],
      material: (color: vec4) => Material) {
    this.root = root
    this.mat = material
    // Select the theme before creating UIKit components: they read it as they build.
    ThemeService.getInstance().setTheme(System3)
    root.createComponent("Component.Canvas")

    // Card: dark glass with a thin amber accent along the top.
    this.cardObj = obj(root, PANEL_NAMES.card, new vec3(0, -CARD_FULL_H / 2, 0))
    this.cardPlate = this.cardObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    this.cardPlate.size = new vec2(PANEL_W, CARD_FULL_H)
    this.cardPlate.cornerRadius = 1.2
    // Dark plates add no light on Specs (black is transparent), so the plate only
    // helps contrast in the preview; the bright text, border and accent carry the card.
    this.cardPlate.backgroundColor = new vec4(0.05, 0.065, 0.1, 0.88)
    this.cardPlate.border = true
    this.cardPlate.borderSize = 0.12
    this.cardPlate.borderColor = new vec4(1, 1, 1, 0.28)
    const accentObj = obj(this.cardObj, "Accent", new vec3(0, 0, 0.05))
    this.accent = accentObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    this.accent.size = new vec2(4, 0.3)
    this.accent.cornerRadius = 0.15
    this.accent.backgroundColor = AMBER

    this.brand = text(this.cardObj, "Brand", "HOOD SHADOW", 32, 12, 1.4, AMBER, vec3.zero(), HorizontalAlignment.Left)
    this.brand.horizontalOverflow = HorizontalOverflow.Overflow
    this.brand.letterSpacing = 0.6
    const dotMesh = MK.discMesh(0.24, 20)
    for (let i = 0; i < 3; i++) {
      const m = this.mat(AMBER_SOFT)
      const d = obj(this.cardObj, `StepDot_${i}`, vec3.zero())
      const rmv = d.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
      rmv.mesh = dotMesh
      rmv.mainMaterial = m
      this.dots.push(rmv)
      this.dotMats.push(m)
    }
    this.safetyText = text(this.cardObj, "InstructionCardSafety", "", 42, PANEL_W - 3, 1.6, AMBER,
      new vec3(0, 2.4, LIFT))
    this.cardText = text(this.cardObj, PANEL_NAMES.cardText, "", 70, PANEL_W - 3, 6, WHITE, new vec3(0, -1.4, LIFT))
    this.bigText = text(this.cardObj, "NumberMetres", "", 140, 11, 3.6, WHITE, vec3.zero(), HorizontalAlignment.Right)
    this.feetText = text(this.cardObj, "NumberFeet", "", 64, 7, 2.2, SOFT_WHITE, vec3.zero(), HorizontalAlignment.Left)
    this.captionText = text(this.cardObj, "NumberCaption", "", 34, PANEL_W - 3, 1.4, AMBER, vec3.zero())
    this.captionText.horizontalOverflow = HorizontalOverflow.Shrink

    // Show what's hidden: one wide toggle with an eye icon. Lit while the figure is shown.
    this.showObj = obj(root, PANEL_NAMES.show, new vec3(0, SHOW_Y, 0))
    this.showButton = this.showObj.createComponent(Button.getTypeName()) as Button
    this.showButton.size = new vec3(PANEL_W, SHOW_H, 1)
    this.showButton.setIsToggleable(true)
    const eye = obj(this.showObj, "EyeIcon", new vec3(-6.2, 0, LIFT))
    this.drawEye(eye)
    this.eyeSlash = obj(eye, "Slash", vec3.zero())
    this.drawn(this.eyeSlash, MK.ribbon([{x: -1.15, y: -0.75}, {x: 1.15, y: 0.75}], 0.22, false), WHITE)
    this.eyeSlash.enabled = false
    this.showLabel = text(this.showObj, "Label", "Show what's hidden", 62, PANEL_W - 6, SHOW_H - 1, WHITE,
      new vec3(1.6, 0, LIFT))
    this.showButton.onValueChange.add((v: number) => this.applyShow(v === 1))

    // Height buttons: a radio group, one always on, each with a to-scale child silhouette.
    this.heightRow = obj(root, PANEL_NAMES.heightRow, new vec3(0, HEIGHT_Y, 0))
    const group = this.heightRow.createComponent(ToggleGroup.getTypeName()) as ToggleGroup
    group.allowAllTogglesOff = false
    group.firstOnToggle = initialHeightIndex
    const step = HEIGHT_BTN + HEIGHT_GAP
    heightLabels.forEach((h, i) => {
      const bo = obj(this.heightRow, PANEL_NAMES.heights[i], new vec3((i - 1) * step, 0, 0))
      const b = bo.createComponent(Button.getTypeName()) as Button
      b.size = new vec3(HEIGHT_BTN, HEIGHT_BTN, 1)
      b.setIsToggleable(true)
      b.isOn = i === initialHeightIndex
      const icon = obj(bo, "Silhouette", new vec3(0, 0.15, LIFT))
      icon.getTransform().setLocalScale(new vec3(ICON_SCALE, ICON_SCALE, 1))
      this.drawn(icon, MK.filledShape(MK.childOutline(h.cm)), new vec4(1, 1, 1, 0.85))
      text(bo, "Label", h.label, 44, HEIGHT_BTN - 0.4, 1.4, WHITE, new vec3(0, -1.2, LIFT))
      text(bo, "Height", `${h.cm} cm`, 34, HEIGHT_BTN - 0.4, 1.2, SOFT_WHITE, new vec3(0, -2.3, LIFT))
      group.registerToggleable(b, i)
      this.heightButtons.push(b)
    })
    group.onToggleSelected.add((args: ToggleSelectedArgs) => this.onHeightSelected.invoke(args.value as number))

    // Start over: small, on its own, so it is hard to hit by accident.
    this.startObj = obj(root, PANEL_NAMES.startOver, new vec3(0, START_Y, 0))
    this.startButton = this.startObj.createComponent(Button.getTypeName()) as Button
    this.startButton.size = new vec3(START_W, START_H, 1)
    const restart = obj(this.startObj, "RestartIcon", new vec3(-2.6, 0, LIFT))
    this.drawRestart(restart)
    text(this.startObj, "Label", "Start over", 44, START_W - 2.4, START_H - 0.5, WHITE, new vec3(0.8, 0, LIFT))
    this.startButton.onTriggerUp.add(() => this.onStartOver.invoke())
  }

  /**
   * Give the buttons the panel's amber theme. Call once every UIKit component has
   * initialised (the first frame), or the theme's own style would overwrite it.
   */
  public applyTheme(): void {
    if (this.themed) return
    this.themed = true
    const amberIdle = grad(new vec4(0.62, 0.36, 0.06, 1), new vec4(0.85, 0.52, 0.1, 1))
    const amberHover = grad(new vec4(0.78, 0.46, 0.08, 1), new vec4(1, 0.64, 0.16, 1))
    const amberOn = grad(new vec4(1, 0.55, 0.08, 1), new vec4(1, 0.78, 0.24, 1))
    const amberOnHover = grad(new vec4(1, 0.62, 0.14, 1), new vec4(1, 0.86, 0.36, 1))
    const amberPress = grad(new vec4(1, 0.7, 0.2, 1), new vec4(1, 0.9, 0.5, 1))
    const edge = grad(new vec4(1, 0.82, 0.4, 1), new vec4(1, 0.7, 0.2, 1))
    const show = this.showButton.visual as RoundedRectangleVisual
    if (show) {
      show.defaultGradient = amberIdle
      show.hoveredGradient = amberHover
      show.triggeredGradient = amberPress
      show.toggledDefaultGradient = amberOn
      show.toggledHoveredGradient = amberOnHover
      show.toggledTriggeredGradient = amberPress
      show.borderDefaultGradient = edge
      show.borderHoveredGradient = edge
      show.borderToggledDefaultGradient = edge
      show.borderToggledHoveredGradient = edge
    }
    this.heightButtons.forEach((b) => {
      const v = b.visual as RoundedRectangleVisual
      if (!v) return
      v.toggledDefaultGradient = amberOn
      v.toggledHoveredGradient = amberOnHover
      v.toggledTriggeredGradient = amberPress
      v.borderToggledDefaultGradient = edge
      v.borderToggledHoveredGradient = edge
    })
  }

  /** One instruction at a time while marking; the full-size card, no Show or height buttons. */
  public showInstruction(instruction: string, step: number, startOverVisible: boolean): void {
    this.setCardMode(false)
    if (instruction !== this.lastCard) {
      this.lastCard = instruction
      // "Parked, engine off." is a safety line of its own, in amber, above the step.
      const safety = "Parked, engine off. "
      const hasSafety = instruction.startsWith(safety)
      this.safetyText.text = hasSafety ? safety.trim() : ""
      this.cardText.text = hasSafety ? instruction.substring(safety.length) : instruction
      this.cardText.getSceneObject().getTransform().setLocalPosition(new vec3(0, hasSafety ? -1.4 : -0.4, LIFT))
    }
    this.setDots(step)
    this.setRows(false, startOverVisible)
  }

  /** After the third mark: the card shrinks to the number and every button shows. */
  public showNumber(card: NumberCard): void {
    this.setCardMode(true)
    if (card.full !== this.lastCard) {
      this.lastCard = card.full
      this.bigText.text = card.metres
      this.feetText.text = card.feet
      this.captionText.text = card.caption
    }
    this.setDots(3)
    this.setRows(true, true)
  }

  /** Show or hide the button rows, touching the scene only when something changes. */
  private setRows(measuredRows: boolean, startOver: boolean): void {
    if (this.showObj.enabled !== measuredRows) this.showObj.enabled = measuredRows
    if (this.heightRow.enabled !== measuredRows) this.heightRow.enabled = measuredRows
    if (this.startObj.enabled !== startOver) this.startObj.enabled = startOver
  }

  /** Turn the Show what's hidden toggle off (Start over). Fires onShowToggled(false) if it was on. */
  public resetShow(): void {
    if (this.showButton.isOn) this.showButton.isOn = false
  }

  /** Press Show what's hidden on or off from code, exactly as a pinch would (used by the demo remote). */
  public setShow(on: boolean): void {
    if (this.showButton.isOn !== on) this.showButton.isOn = on
    if (this.showOn !== on) this.applyShow(on)
  }

  /** Choose a child height from code, exactly as a pinch would (used by the demo remote). */
  public pressHeight(index: number): void {
    this.heightButtons.forEach((b, i) => {
      if (b.isOn !== (i === index)) b.isOn = i === index
    })
    this.onHeightSelected.invoke(index)
  }

  private showOn = false

  private applyShow(on: boolean): void {
    this.showOn = on
    this.showLabel.text = on ? "Hide what's hidden" : "Show what's hidden"
    this.eyeSlash.enabled = on
    this.onShowToggled.invoke(on)
  }

  /** The card's words, whichever layout they are drawn in. */
  public get cardString(): string {
    return this.lastCard
  }

  private setDots(done: number): void {
    this.dotMats.forEach((m, i) => {
      const c = i < done ? AMBER : i === done ? WHITE : AMBER_SOFT
      m.mainPass.baseColor = c
    })
  }

  private setCardMode(number: boolean): void {
    if (number === this.numberMode) return
    this.numberMode = number
    const h = number ? CARD_NUMBER_H : CARD_FULL_H
    this.cardPlate.size = new vec2(PANEL_W, h)
    this.cardObj.getTransform().setLocalPosition(new vec3(0, -h / 2, 0))
    const top = h / 2
    // Header row: the brand on the left, the step dots on the right, an accent above.
    this.accent.getSceneObject().getTransform().setLocalPosition(new vec3(-PANEL_W / 2 + 3.2, top - 0.02, 0.06))
    this.brand.getSceneObject().getTransform().setLocalPosition(new vec3(-PANEL_W / 2 + 1.2 + 6, top - 1.5, LIFT))
    this.dots.forEach((d, i) => d.getSceneObject().getTransform().setLocalPosition(
      new vec3(PANEL_W / 2 - 3.1 + i * 0.9, top - 1.5, LIFT)))
    this.safetyText.enabled = !number
    this.cardText.enabled = !number
    this.bigText.enabled = number
    this.feetText.enabled = number
    this.captionText.enabled = number
    if (number) {
      this.bigText.getSceneObject().getTransform().setLocalPosition(new vec3(-3.9, 0.1, LIFT))
      this.feetText.getSceneObject().getTransform().setLocalPosition(new vec3(6.4, -0.3, LIFT))
      this.captionText.getSceneObject().getTransform().setLocalPosition(new vec3(0, -2.75, LIFT))
    }
  }

  // ─── Drawn icons ───────────────────────────────────────────────────────────

  private drawn(parent: SceneObject, mesh: RenderMesh, color: vec4): RenderMeshVisual {
    const rmv = parent.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
    rmv.mesh = mesh
    rmv.mainMaterial = this.mat(color)
    return rmv
  }

  /** An open eye, about 2.4 x 1.4 cm. */
  private drawEye(parent: SceneObject): void {
    const almond: MK.V2[] = []
    const n = 14
    for (let i = 0; i <= n; i++) almond.push({x: -1.2 + (2.4 * i) / n, y: 0.62 * Math.sin((Math.PI * i) / n)})
    for (let i = n - 1; i > 0; i--) almond.push({x: -1.2 + (2.4 * i) / n, y: -0.62 * Math.sin((Math.PI * i) / n)})
    this.drawn(parent, MK.ribbon(almond, 0.2, true), WHITE)
    const pupil = obj(parent, "Pupil", vec3.zero())
    this.drawn(pupil, MK.discMesh(0.36, 20), WHITE)
  }

  /** A circular arrow, about 1.6 cm across. */
  private drawRestart(parent: SceneObject): void {
    const a0 = 0.35
    const a1 = 2 * Math.PI - 0.35
    this.drawn(parent, MK.ringMesh(0.58, 0.8, 32, a0, a1), WHITE)
    // Arrowhead at the arc's start, pointing along the direction of travel.
    const tip = obj(parent, "Arrowhead", new vec3(0.69 * Math.cos(a0), 0.69 * Math.sin(a0), 0))
    tip.getTransform().setLocalRotation(quat.angleAxis(a0 + Math.PI, vec3.forward()))
    tip.getTransform().setLocalScale(new vec3(0.75, 0.75, 1))
    this.drawn(tip, MK.chevron(), WHITE)
  }
}
