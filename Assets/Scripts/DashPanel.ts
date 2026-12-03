// DashPanel.ts — the one panel on the dash: instruction card and buttons.
//
// Layout from devpost/design-brief.md (all cm, panel local space, top edge at y = 0,
// content hanging down, facing +Z toward the driver):
//   card               20 x 12 while marking, shrinks to 20 x 5 (just the number)
//   Show what's hidden 20 x 6, top row, toggles the figure
//   1 year / 2 years / 5 years   6 x 6 each, 1 cm gaps; the chosen one stays lit
//   Start over          8 x 4, on its own 3 cm below the height row
// The whole panel is about 20 x 26 cm.
//
// Built with UIKit (Button, ToggleGroup, RoundedRectangle) so the buttons work with
// the mouse in Interactive Preview and with LEAF. Object names are stable because
// the LEAF scenarios look the buttons up by name.

import Event from "InteractionKit.lspkg/Utils/Event"
import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {ToggleGroup} from "UIKit.lspkg/Scripts/Components/Toggle/ToggleGroup"
import {ToggleSelectedArgs} from "UIKit.lspkg/Scripts/Components/Toggle/BaseToggleGroup"
import {RoundedRectangle} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle"
import {System3} from "UIKit.lspkg/Scripts/Themes/System-3.0/System3"
import {ThemeService} from "UIKit.lspkg/Scripts/Themes/ThemeService"

export const PANEL_NAMES = {
  card: "InstructionCard",
  cardText: "InstructionCardText",
  show: "ShowHiddenButton",
  heights: ["Height1YearButton", "Height2YearsButton", "Height5YearsButton"],
  heightRow: "HeightButtons",
  startOver: "StartOverButton",
}

const WHITE = new vec4(1, 1, 1, 1)
const SOFT_WHITE = new vec4(1, 1, 1, 0.75)

const PANEL_W = 20
const CARD_FULL_H = 12
const CARD_NUMBER_H = 5
const SHOW_H = 6
const HEIGHT_BTN = 6
const HEIGHT_GAP = 1
const START_W = 8
const START_H = 4

// Row centres (y, cm below the panel's top edge), derived so the rows never drift apart.
const SHOW_Y = -(CARD_NUMBER_H + 1 + SHOW_H / 2)
const HEIGHT_Y = SHOW_Y - SHOW_H / 2 - 1 - HEIGHT_BTN / 2
const START_Y = HEIGHT_Y - HEIGHT_BTN / 2 - 3 - START_H / 2
/** Total panel height: about 26 cm, as in the brief. */
export const PANEL_H = -(START_Y - START_H / 2)

const LIFT = 0.5 // labels sit this far in front of their button face

function obj(parent: SceneObject, name: string, pos: vec3): SceneObject {
  const so = global.scene.createSceneObject(name)
  so.setParent(parent)
  so.getTransform().setLocalPosition(pos)
  return so
}

function text(parent: SceneObject, name: string, s: string, size: number, w: number, h: number,
    color: vec4, pos: vec3): Text {
  const so = obj(parent, name, pos)
  const t = so.createComponent("Component.Text") as Text
  t.text = s
  t.size = size
  t.depthTest = true
  t.layoutRect = Rect.create(-w / 2, w / 2, -h / 2, h / 2)
  t.horizontalOverflow = HorizontalOverflow.Wrap
  t.horizontalAlignment = HorizontalAlignment.Center
  t.verticalAlignment = VerticalAlignment.Center
  t.textFill.mode = TextFillMode.Solid
  t.textFill.color = color
  return t
}

export class DashPanel {
  public readonly root: SceneObject
  public readonly onShowToggled = new Event<boolean>()
  public readonly onHeightSelected = new Event<number>()
  public readonly onStartOver = new Event<void>()

  private cardObj: SceneObject
  private cardPlate: RoundedRectangle
  private cardText: Text
  private showObj: SceneObject
  private showButton: Button
  private heightRow: SceneObject
  private heightButtons: Button[] = []
  private startObj: SceneObject
  private lastCard = ""
  private numberMode = false

  constructor(root: SceneObject, initialHeightIndex: number, heightLabels: {label: string; cm: number}[]) {
    this.root = root
    // Select the theme before creating UIKit components: they read it as they build.
    ThemeService.getInstance().setTheme(System3)
    root.createComponent("Component.Canvas")

    // Card: a plate with the instruction or the number on it.
    this.cardObj = obj(root, PANEL_NAMES.card, new vec3(0, -CARD_FULL_H / 2, 0))
    this.cardPlate = this.cardObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    this.cardPlate.size = new vec2(PANEL_W, CARD_FULL_H)
    this.cardPlate.cornerRadius = 1
    // Dark plates add no light on Specs (black is transparent), so the plate only
    // helps contrast in the preview; the white text and border carry the card.
    this.cardPlate.backgroundColor = new vec4(0.08, 0.08, 0.1, 0.85)
    this.cardPlate.border = true
    this.cardPlate.borderSize = 0.15
    this.cardPlate.borderColor = SOFT_WHITE
    this.cardText = text(this.cardObj, PANEL_NAMES.cardText, "", 72, PANEL_W - 2, CARD_FULL_H - 1.5, WHITE,
      new vec3(0, 0, LIFT))

    // Show what's hidden: one wide toggle. Lit while the figure is shown.
    this.showObj = obj(root, PANEL_NAMES.show, new vec3(0, SHOW_Y, 0))
    this.showButton = this.showObj.createComponent(Button.getTypeName()) as Button
    this.showButton.size = new vec3(PANEL_W, SHOW_H, 1)
    this.showButton.setIsToggleable(true)
    text(this.showObj, "Label", "Show what's hidden", 64, PANEL_W - 1, SHOW_H - 1, WHITE, new vec3(0, 0, LIFT))
    this.showButton.onValueChange.add((v: number) => this.onShowToggled.invoke(v === 1))

    // Height buttons: a radio group, one always on.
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
      text(bo, "Label", h.label, 50, HEIGHT_BTN - 0.4, 2.4, WHITE, new vec3(0, 0.9, LIFT))
      text(bo, "Height", `${h.cm} cm`, 40, HEIGHT_BTN - 0.4, 2, SOFT_WHITE, new vec3(0, -1.4, LIFT))
      group.registerToggleable(b, i)
      this.heightButtons.push(b)
    })
    group.onToggleSelected.add((args: ToggleSelectedArgs) => this.onHeightSelected.invoke(args.value as number))

    // Start over: small, on its own, so it is hard to hit by accident.
    this.startObj = obj(root, PANEL_NAMES.startOver, new vec3(0, START_Y, 0))
    const start = this.startObj.createComponent(Button.getTypeName()) as Button
    start.size = new vec3(START_W, START_H, 1)
    text(this.startObj, "Label", "Start over", 50, START_W - 0.5, START_H - 0.5, WHITE, new vec3(0, 0, LIFT))
    start.onTriggerUp.add(() => this.onStartOver.invoke())
  }

  /** One instruction at a time while marking; the full-size card, no Show or height buttons. */
  public showInstruction(instruction: string, startOverVisible: boolean): void {
    this.setCardMode(false)
    this.setCard(instruction)
    this.setRows(false, startOverVisible)
  }

  /** After the third mark: the card shrinks to just the number and every button shows. */
  public showNumber(numberText: string): void {
    this.setCardMode(true)
    this.setCard(numberText)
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

  public get cardString(): string {
    return this.cardText.text
  }

  private setCard(s: string): void {
    if (s === this.lastCard) return // a Text write rebuilds the glyphs
    this.lastCard = s
    this.cardText.text = s
  }

  private setCardMode(number: boolean): void {
    if (number === this.numberMode) return
    this.numberMode = number
    const h = number ? CARD_NUMBER_H : CARD_FULL_H
    this.cardPlate.size = new vec2(PANEL_W, h)
    this.cardObj.getTransform().setLocalPosition(new vec3(0, -h / 2, 0))
    this.cardText.size = number ? 62 : 72
    this.cardText.layoutRect = Rect.create(-(PANEL_W - 1) / 2, (PANEL_W - 1) / 2, -(h - 1) / 2, (h - 1) / 2)
  }
}
