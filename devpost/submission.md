# Devpost submission: Hood Shadow

Paste each section into the matching field on the Devpost project page.

---

## Project name

Hood Shadow

## Tagline (one line)

See the blind zone in front of your own car, measured from your own seat.

## Video

YouTube link (public): https://youtu.be/sqXSNNlqd3A

## Repository

https://github.com/Gameboy-prime/Hood-Shadow

---

## About the project

### What it does

Hood Shadow is a Lens for Snap Specs that shows a driver how much ground in front of their own car they cannot see, and then shows them what could be standing there.

Sitting in the driver's seat, you pinch three points along the edge of your hood. The Lens measures the blind zone for a small child: on the stand-in SUV, a one-year-old (74 cm) is hidden up to **2.0 m (6.6 ft)** in front of the bumper. Press **Show what's hidden**, and a life-size, glowing child appears exactly where they would vanish behind the hood. The height buttons compare a one-year-old (2.0 m), a two-year-old (1.4 m) and a five-year-old (0.1 m).

Step out of the car and the zone is painted on the ground at real size, with a line every 50 cm and a green line where a child first comes into view. Crouch to toddler height inside it, and an eye at the driver's seat turns red: *Driver can't see you*. Stand up, and it turns green. Back in the seat, sitting just 5 cm taller shrinks the zone from 2.0 m to 1.7 m, live.

### Who it's for

Parents and carers who drive SUVs, vans and pickups, and driving instructors. Front blind zones on tall vehicles run from about 3 to 15 feet in Consumer Reports' tests, and most children killed in frontovers are 12 to 23 months old. The usual way to find your own blind zone is the cone test, which takes two people, so almost nobody does it. Glasses already sit at the driver's eyes, so one person can do it alone, in a minute.

### How it works

- **Mark the hood.** From the driver's seat, pinch three points along the edge of the hood. The glasses already know where your eyes are, so those three pinches are all the Lens needs.
- **See the number.** The panel shows how far in front of the bumper a child is hidden, in metres and feet, for a one-year-old, a two-year-old or a five-year-old.
- **Show what's hidden.** A life-size, glowing child appears exactly where they would disappear behind the hood.
- **Step out.** Leave the seat and the zone is painted on the ground at real size, with a line every 50 cm and a green line where a child first comes into view.
- **Crouch inside it.** An eye at the driver's seat turns red at toddler height ("Driver can't see you") and green when you stand up.
- **Sit taller.** Back in the seat, the number follows your head live: 5 cm taller shrinks the zone from 2.0 m to 1.7 m.
- **Start over** clears everything for the next car or the next driver.

I planned it with the Devpost Learn skill pack (the approved design brief is in `devpost/design-brief.md`), and built it with Snap's CLAD plugin, Lens Studio and the Lens Studio MCP.

The maths is simple and honest. For each marked point, the sightline slope is `t = (E − H) / x`, and the hidden depth in front of the bumper is `D = (E − h) / t − b`, where `E` is eye height, `H` is hood-edge height, `x` and `b` are the forward distances to the hood edge and bumper, and `h` is the child's height. The car's forward direction comes from the marks themselves, so the Lens never needs to recognise the car.

### What I learned

- **On additive glasses, dark disappears.** My first stand-in car had a black roof and black tyres, and they simply vanished in the preview. Everything in the Lens is now made of light: white-blue for what the driver can see, amber for the child, red for the hidden zone, green for the first visible spot.
- **The best AR shows you something that was there all along.** The strongest moment isn't a number, it's the reveal: an empty road, and then a child where the road looked clear.
- **Decide the details up front.** Choosing the sizes, positions and what "working" means before building made every step clearer.
- **Design for how people actually move.** Freezing the measurement once you leave the seat, and keeping the panel away from the child, came from thinking about how someone would really walk around their car.

### Challenges

- Making a stand-in car that reads as a car on an additive display, with exact dimensions so the maths matches what you see.
- Showing everything in the preview with no glasses: every feature had to work by walking and clicking in the preview, so the stand-in car is labelled "STAND-IN" and the limits are written down.

### What's next

Testing on real Specs: whether floor height can be found reliably from inside a car, whether tracking holds up in a car, and how precisely a pinch can mark a real hood edge. Then rear and side blind zones.

### Honest limits

Shown in Lens Studio's preview with a stand-in car; the numbers are an example, not a measurement of any real vehicle. Use only when parked with the engine off.

---

## Built with

Lens Studio · Snap Specs · CLAD · Lens Studio MCP · TypeScript · Spectacles Interaction Kit · UI Kit

## Pre-existing code

The project starts from Lens Studio's SPECS Base Template and uses Snap's packages unchanged (InteractionKit, UIKit, Motion, Icons, LEAF, AiPreviewAgent). Everything in `Assets/Scripts`, `Assets/Tests`, `Assets/GeneratedSFX`, `tests` and `devpost` was made for this project during the submission period.
