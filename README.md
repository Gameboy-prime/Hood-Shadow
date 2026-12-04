# Hood Shadow

**See the blind zone in front of your own car, measured from your own seat.**

A Lens for Snap SPECS. Sit in the driver's seat, pinch three points on the edge of your hood, and Hood Shadow shows how far in front of your bumper a small child is completely hidden from you. Then it shows you the child.

![The zone and the hidden child, seen from in front of the car](devpost/frames/05-zone-from-the-front.jpg)

**Demo video (1:48):** https://youtu.be/sqXSNNlqd3A

Made for [Learn AR with SPECS](https://learn-specs.devpost.com/), Round 2.

## The problem

Tall hoods on SUVs, vans and pickups hide the ground right in front of the bumper. [Consumer Reports' measurements](https://www.cbsnews.com/news/suv-blind-zone-deaths-consumer-reports-safety) put front blind zones at roughly 3 to 15 feet depending on the vehicle, and [Kids and Car Safety](https://www.kidsandcars.org/news/frontover-deaths-involving-kids-skyrocketing-with-truck-and-suv-popularity) reports that most children killed in frontovers are 12 to 23 months old.

The usual way to find your own blind zone is the cone test. One person sits in the driver's seat, and a second person moves a cone forward until the driver can see it. It needs two people, so almost nobody does it. The U.S. DOT's [VIEW tool](https://www.volpe.dot.gov/news/VIEW) needs a photo from the driver's seat and a five-foot pole to calibrate it.

Glasses already sit at the driver's eyes, so one person can do it alone, in a minute.

## What it does

1. **Mark the hood.** From the driver's seat, pinch the left corner, the middle and the right corner of the hood edge. Each pinch places a mark and a sightline.
2. **Read the number.** The card shows the hidden depth for the chosen child: *2.0 m (6.6 ft) hidden in front of your bumper for a one-year-old*.
3. **Show what's hidden.** A glowing, life-size child appears through the hood, standing 1 m from the bumper. It was there the whole time.
4. **Compare ages.** 1 year (74 cm), 2 years (86 cm) and 5 years (110 cm) change the figure and the number.
5. **Step out.** The hidden zone is painted on the ground at real size, with a line every 50 cm and a green line where a child first becomes visible.
6. **Crouch in the zone.** An eye at the driver's seat turns red, "Driver can't see you", and green again when you stand up.

Back in the seat, the number updates live as you sit taller or lean forward, and freezes once you move away, so walking around the car never changes the measurement.

| Seat view after the reveal | Outside, side view |
|---|---|
| ![Dash panel and the hidden child](devpost/frames/03-show-whats-hidden.jpg) | ![Zone, sightlines and child from the side](devpost/frames/04-zone-from-the-side.jpg) |

## How the number is made

For each marked point, with eye height `E`, hood-edge height `H`, forward distance from eye to hood edge `x`, forward distance from eye to bumper `b`, and child height `h`:

- slope of the sightline: `t = (E - H) / x`
- hidden depth in front of the bumper: `D = (E - h) / t - b` (zero if negative)

The card uses the worst of the three points. The car's forward direction comes from the marks themselves, perpendicular to the hood edge, so the Lens never needs to recognise the car.

With the stand-in car (`E` = 150 cm, `H` = 115 cm, `x` = 190 cm, `b` = 210 cm):

| Child | Height | Hidden in front of the bumper |
|---|---|---|
| 1 year | 74 cm | 2.0 m (6.6 ft) |
| 2 years | 86 cm | 1.4 m (4.5 ft) |
| 5 years | 110 cm | 0.1 m (0.2 ft) |
| 1 year, driver sitting 5 cm taller | 74 cm | 1.7 m (5.7 ft) |

All of the maths is plain TypeScript in [`Assets/Scripts/BlindZoneMath.ts`](Assets/Scripts/BlindZoneMath.ts), with no Lens Studio API, so it is unit-tested on its own.

## Try it

1. Open `HoodShadow.esproj` in **Lens Studio 5.25** or later.
2. In the Preview panel (Interactive, Evening Outdoor), you start in the driver's seat of the stand-in car.
3. Click is a pinch. Click the three amber pins on the hood edge in order (1, 2, 3).
4. Click **Show what's hidden**, then try the height buttons.
5. Walk with **W A S D**, crouch and stand with **Q** and **E**, and look around with the right mouse button. Walk forward through the car to the front and look down.

The stand-in car exists only for the preview. On real glasses you sit in your own car and pinch your own hood.

## Tests

**LEAF scenarios** in [`Assets/Tests/`](Assets/Tests/), one per done criterion in the design brief, plus two extras. All eight pass in the Lens Studio preview.

| Scenario | Checks |
|---|---|
| `c1-mark-hood-sightlines` | Three pinches draw three sightlines; the card shows 2.0 m |
| `c2-show-hidden-toggle` | The child appears through the hood and hides again |
| `c3-height-buttons` | 1, 2 and 5 years change the figure height and the depth |
| `c4-zone-on-ground` | Real-size zone, far edge at the card's distance, green line 50 cm beyond |
| `c5-driver-marker` | Below the sightline the marker is red; above it, green |
| `c6-sit-taller` | Sitting 5 cm taller shrinks the zone to about 1.75 m |
| `extra-start-over` | Start over clears everything |
| `extra-target-hover` | Targets grow and brighten when aimed at; only the next one is pinchable |

**Unit tests** for the maths, with Node's built-in test runner (Node 23.6 or later):

```bash
node --test tests/blind-zone-math.test.ts
```

## How it was built

- **Planned** with the Devpost Learn skill pack's `plan-lens` interview, which wrote the approved [design brief](devpost/design-brief.md).
- **Built** by a coding agent (Claude Code) through Snap's **CLAD** plugin and the **Lens Studio MCP** server, from the brief.
- **Tested** with LEAF scenarios written and run through the MCP server, and Node unit tests for the maths.
- **Polished** in a second pass: the stand-in car, the dash panel, the animations and the sounds.

Everything visible is generated at runtime in TypeScript from meshes built with `MeshBuilder` in [`MeshKit.ts`](Assets/Scripts/MeshKit.ts): the car, the pins, the child silhouette, the zone and the icons. The nine sound effects were synthesised with CLAD's `build-sfx` engine (algorithmic, no samples).

The SPECS display is additive, so black is invisible. Every element is bright, with one colour per meaning: white-blue for what the driver can see, amber for the child, red for the hidden zone, green for the first visible spot.

| File | What it does |
|---|---|
| [`HoodShadow.ts`](Assets/Scripts/HoodShadow.ts) | The Lens: input, state, visuals, animations and sounds |
| [`BlindZoneMath.ts`](Assets/Scripts/BlindZoneMath.ts) | All the maths and the words on screen |
| [`DashPanel.ts`](Assets/Scripts/DashPanel.ts) | The instruction card and buttons (UIKit) |
| [`StandInCar.ts`](Assets/Scripts/StandInCar.ts) | The preview-only stand-in SUV and its hood targets |
| [`MeshKit.ts`](Assets/Scripts/MeshKit.ts) | Mesh helpers: rounded boxes, lathe, shapes, the child outline |

## What only real glasses can answer

These parts are proven in the preview but unproven on glasses:

- Whether the floor height can be found reliably from inside a car.
- Whether head tracking holds up inside a car.
- How precisely a pinch can mark a real hood edge.
- On glasses the real hood won't hide a virtual figure, so the Lens draws the figure as if seen through the hood.

The stand-in car's numbers are an example, not a measurement of any real vehicle. Use the Lens only when parked with the engine off.

## Pre-existing code and assets

- The project starts from Lens Studio's **SPECS Base Template**.
- Snap packages, used unchanged: InteractionKit, UIKit, Motion, Icons, LEAF, and the AiPreviewAgent preview helpers.
- The `plan-lens` skill in `.claude/skills/` is from the Devpost Learn skill pack.
- Everything in `Assets/Scripts`, `Assets/Tests`, `Assets/GeneratedSFX`, `tests` and `devpost` was made for this project during the submission period.
