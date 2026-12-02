---
status: approved
---

# Design brief: Hood Shadow

<!-- Filled in by plan-lens from the learner's interview. Use the learner's words. Mark any value they didn't choose as (default). -->

## The one spatial moment
I'm parked in my driveway with the engine off, sitting in the driver's seat. I pinch the far edge of my hood in three places, and the view ahead looks empty. Then I press **Show what's hidden**, and a glowing figure the height of a one-year-old appears through the hood, standing one metre from my bumper. It was there the whole time and I could not see it. Then I step out, and the hidden zone is painted on the ground at real size, so I can walk into it.

Hood Shadow shows a driver the blind zone in front of their own car, measured from their own seat. It replaces the two-person cone test (one person in the seat, one moving a cone forward until the driver sees it) with something one person can do alone. It's for parents who drive a tall vehicle (SUV, van, pickup) and for driving instructors.

## Why it belongs on glasses
- Uses: all three. **Shares your view:** my own eye position is the measurement. **Draws in the world:** the zone is drawn on my real driveway at real size, and the figure is real height. **Leaves your body free:** I walk around the car and crouch with my hands free.
- Why it's better than the phone or laptop version: a phone is not at my eyes. The U.S. DOT's phone method needs a photo from the seat and a five-foot pole to calibrate it. The glasses already sit at the driver's eyes.

## Product or overlay
- Type: overlay on a real car.
- What the real version would sense: only where my head is and where I'm pointing when I pinch. It does not recognise the car; I mark the hood edge myself by pinching.
- Stand-in for the preview: a simple real-size SUV made of plain shapes, with a label that says **Stand-in car** and three glowing targets on its hood edge to pinch. The Lens starts with me sitting in the driver's seat.
  - Stand-in sizes: my eyes 150 cm above the ground; hood edge 115 cm high and 190 cm ahead of my eyes; front bumper 210 cm ahead of my eyes; hood about 180 cm wide.
  - Place the car so the preview camera's start position is the driver's eye: 150 cm above the car's ground, behind the steering wheel. The driver sits on the left side of the car, about 37 cm left of the car's centre line (default).
  - Body, roof and pillars in plain light shapes (white or pale grey) (default). The windshield and side window next to the driver are open or see-through, so the hood edge is visible from the seat and the driver marker is visible from outside (default).
  - Targets: three glowing spheres 10 cm across, at the left corner, middle and right corner of the hood edge.

## Where things live
- Where the user is looking during the main task: in the seat, forward and a little down at the hood edge. The view is narrow (about 32° wide), and the 180 cm hood is wider than that from the seat, so I turn my head to pinch each corner. Outside, I look down at the ground in front of the bumper.
- **Instruction card and buttons (one panel):** on the dash above the steering wheel, about 60 cm from my eyes, facing me. Its centre is 8 cm to the left of my straight-ahead line, and its top edge is about 14 cm below my eye height, so it sits under the line from my eyes to the hood edge and to the left of the figure. Seen from the seat, the panel must never cover the three hood targets or the figure. If it does, move the panel, not the figure. The card is about 20 cm wide and 12 cm tall. The whole panel stays about 20 cm wide and about 26 cm tall. It stays fixed on the dash when I step out (default).
  - Top row: one wide **Show what's hidden** button, 20 cm wide and 6 cm tall, because it is the main one.
  - Second row: three height buttons, **1 year**, **2 years**, **5 years**, each about 6 x 6 cm with 1 cm gaps. The chosen one stays lit.
  - Below, on its own with a 3 cm gap: a smaller **Start over** button, about 8 x 4 cm, so I can't hit it by accident.
- **Sightlines:** from the seat a sightline is seen end-on, so each one shows as a bright dot on its hood mark. The full lines are what I see from outside: thin light lines (white) running from the frozen eye position over each hood-edge mark down to the ground.
- **Child figure:** a glowing outline at real height (74, 86 or 110 cm depending on the chosen height), about 30 cm wide, standing on the ground 1 m in front of the bumper, or halfway into the zone if the zone is shorter than 1 m. Centred in front of the hood (default).
- **Blind zone:** a red patch on the ground, as wide as the hood (about 1.8 m), from the bumper to the far edge of the zone. A line across it every 50 cm. A label at the far edge, like: **"2.0 m (6.6 ft): a one-year-old is hidden up to here."**
- **Green marker:** on the ground, 50 cm beyond the far edge of the zone, as wide as the hood (default). It is the first spot where the child becomes visible.
- **Driver marker:** a small eye icon at the driver's eye position behind the windshield, seen from outside. Red with **"Driver can't see you"** or green with **"Driver sees you."**
- **Arrow:** small, at the edge of my view, pointing toward the zone.
- Colours: everything is bright red, amber, green or white. Nothing dark.

## How the number is made
For each hood-edge mark, with eye height `E`, hood-edge height `H`, forward distance from eye to hood edge `x`, forward distance from eye to bumper `b`, and child height `h`:

- slope of the sightline: `t = (E - H) / x`
- hidden depth in front of the bumper: `D = (E - h) / t - b` (zero if negative)

Measure `x` and `b` along the car's forward direction. The card, the zone's far edge and the label use the largest `D` of the three marks, the worst case (default).

Stand-in values: `E` = 150 cm, `H` = 115 cm, `x` = 190 cm, `b` = 210 cm. Expected results: about 2.0 m (6.6 ft) for a one-year-old (74 cm), 1.4 m (4.6 ft) for a two-year-old (86 cm), 0.1 m (0.3 ft) for a five-year-old (110 cm). Raising the eyes 5 cm (`E` = 155 cm) cuts the one-year-old zone to about 1.75 m (5.7 ft).

The card and the far-edge label show metres and feet, for example 2.0 m (6.6 ft).

## Hands and input
- Pinch: the three glowing targets on the hood edge, in order (left corner, middle, right corner). Each pinch places a mark and its sightline.
- Button: **Show what's hidden** toggles the figure. Press once to show it through the hood, press again to hide it.
- Buttons: **1 year (74 cm)**, **2 years (86 cm)**, **5 years (110 cm)** pick the child's height. 1 year is selected at the start (default).
- Button: **Start over** clears the marks, sightlines, figure and zone, and goes back to the first instruction.
- Head position: the Lens follows where my head is for everything else (live number in the seat, leaving the seat, the driver marker outside).
- Targets are big and highlight when aimed at.
- Voice (if any) and the button that does the same job: no voice and no special gestures.

## When things show
- **Instruction card:** shows one instruction at a time while marking (for example "Parked, engine off. Pinch the left corner of your hood." then the middle, then the right corner) (default wording). After the third mark it shrinks to just the number, for example **"2.0 m (6.6 ft) hidden (1 year)"** (default wording).
- **Show what's hidden and height buttons:** appear only after the three marks are done, when the card has shrunk to the number.
- **Start over:** shows from the first mark onward.
- **Sightlines:** each appears as its mark is pinched (a dot from the seat, a full line from outside); cleared by Start over.
- **Seat position and freezing:** the seat position is where my head was when I pinched the third mark. The number updates live only while my head is within 30 cm of that spot, so it shrinks as I sit taller or lean forward. If I move further away, the number freezes at the last value from inside that 30 cm, and that frozen eye position is what the zone, the green marker, the sightlines and the driver marker use outside. Live updates start again when my head comes back inside that 30 cm. This way walking away, or walking forward through the stand-in car in the preview, cannot change the measurement.
- **Child figure:** shows when I press Show what's hidden. It is drawn through the hood so I can see it. Hides when I press it again or press Start over.
- **Red zone and green marker:** appear when I leave the seat, meaning my head is more than about 1 m from the seat position. They hide again when I sit back down, because from the seat the hood covers that ground anyway and I only need the number. While I'm outside, they use the frozen eye position.
- **Driver marker:** appears only while I'm standing in front of the bumper. Hides when I walk to the side or get back in. Red with "Driver can't see you" when my head is below the sightline, green with "Driver sees you" when my head is above it. Uses the frozen eye position from the seat.
- If something needs attention out of view: when I step out, a soft chime plays as the zone appears, and a small arrow at the edge of my view points toward it. The arrow disappears as soon as the zone is in view.

## Done criteria
Each one can be checked in Lens Studio's preview.
1. From the seat, pinching the three hood-edge targets draws three sightlines, and the card shows the front blind zone in metres for the chosen height.
2. Pressing **Show what's hidden** shows the child-height figure through the hood, and pressing it again hides it.
3. Pressing 1 year, 2 years and 5 years changes the figure's height and the zone depth: about 2.0 m, 1.4 m and 0.1 m on the stand-in car.
4. When I walk to the front of the car, the red zone is on the ground at real size, its far edge is at the distance shown on the card, and the green marker is 50 cm beyond it.
5. Standing in the zone and lowering my head below the sightline turns the driver marker red, and raising it turns the marker green.
6. Back in the seat, raising my head 5 cm shrinks the zone and the card shows the smaller number, about 1.75 m for the one-year-old.

## Out of scope
- Recognising the car. I mark the hood edge myself by pinching.
- Voice and special gestures.
- Any use except parked with the engine off.
- Rear and side blind zones, pillars, mirrors and cameras.
- Remembering the measurement between sessions (default). Start over is the only reset.

## Risks and open questions
- **Only real glasses can answer (feel unproven):** whether the floor height can be found from inside a car, whether tracking holds up inside a car, and how precisely a pinch can mark a real hood edge.
- **Hiding the figure on real glasses:** in the preview the stand-in hood is virtual, so it can hide the figure. On real glasses the real hood won't hide a virtual figure, so the Lens itself has to hide the part below the sightline until Show what's hidden is pressed.
- **The stand-in numbers are an example**, not a measurement of any real vehicle.
- **Panel height:** at about 26 cm tall, 60 cm away, with its top 14 cm below eye height, the full panel reaches well below where I look at the hood edge, so I look down to reach the lower buttons, especially Start over. Kept on purpose, so the panel stays clear of the hood targets and figure and Start over is hard to hit by accident.
- **Criterion 6 in the preview:** Q and E move the head in steps, so a 5 cm rise may be hard to do by hand. The LEAF test can set the head height directly.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 3 minutes of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources
