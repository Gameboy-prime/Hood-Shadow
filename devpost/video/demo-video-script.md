# Hood Shadow: demo video

**Target length:** 2:45 (the hard limit is 3:00).
**Format:** 1080p, public on YouTube.
**Required by Devpost:** a screen recording of the Lens running in Lens Studio's preview. Most of this video is exactly that.

The story in one line: *the road looks clear, it isn't, here's how far, here's why, and here's how I built it.*

Every shot below was rehearsed in the preview, and the pictures are real frames from it.

---

## The script

The narration is about 360 words. At a calm pace that is about 2:30, which leaves room for pauses. Read it slowly. The **On screen** lines are captions or title cards to add in the editor.

### 1. Cold open (0:00–0:14)

| Before | After |
|---|---|
| ![Empty road from the seat](storyboard/01-empty-road.jpg) | ![The hidden child revealed](storyboard/02-reveal.jpg) |

**Picture:** the driver's-seat view. The road looks empty. Then "Show what's hidden" is pressed, the bell shimmer plays, and the child rises through the hood.

**Say:**
> This is the view from my driver's seat. The road ahead looks clear.
> *(pause, reveal)*
> It isn't. There's a one-year-old standing one metre from my bumper, and I can't see them at all.

**On screen:** nothing. Let the reveal speak.

### 2. The problem (0:14–0:34)

![Side profile: the sightline passes over the child](storyboard/08-side-profile.jpg)

**Picture:** the side profile. The driver's line of sight clears the hood and passes over the child's head.

**Say:**
> Tall hoods on SUVs, vans and pickups hide the ground in front of the bumper. Three to fifteen feet, in Consumer Reports' tests. Most children killed this way are just one year old. Checking your own car takes a cone and a second person, so almost nobody does it.

**On screen** (two captions, one after the other):
- *Front blind zones: about 3–15 ft — Consumer Reports*
- *Most frontover victims are 12–23 months old — Kids and Car Safety*

### 3. The idea (0:34–0:44)

![The stand-in car](storyboard/03-stand-in-car.jpg)

**Picture:** title card, then the stand-in car.

**Say:**
> Glasses already sit at the driver's eyes. Hood Shadow is a Lens for Snap Specs that finds your blind zone from your own seat, on your own, in a minute.

**On screen:** title card *HOOD SHADOW: see what your hood hides*. Over the car: *Stand-in car for the preview. On real Specs, it's your own car.*

### 4. Mark the hood (0:44–1:04)

| | |
|---|---|
| ![Numbered pins on the hood edge](storyboard/04-pins.jpg) | ![The panel with the number](storyboard/05-panel.jpg) |

**Picture:** the seat view with the three numbered pins. Pinch 1, 2, 3 (blip, blip, success chord), then the card switches to **2.0 m**.

**Say:**
> Parked, engine off, I pinch three points along the edge of my hood. That's all it needs: where my eyes are, and where the hood ends.
> Two metres. That's how far in front of my bumper a one-year-old is still hidden.

### 5. The reveal and the ages (1:04–1:22)

**Picture:** "Show what's hidden" and the child rises. Press 2 years (1.4 m), 5 years (0.1 m), then back to 1 year.

**Say:**
> Show what's hidden puts a life-size child right there, behind the hood. A two-year-old is hidden up to one point four metres. A five-year-old, just ten centimetres.

### 6. Step out (1:22–1:48)

| Stepping out | From the front |
|---|---|
| ![The zone sweeps out](storyboard/06-step-out.jpg) | ![The zone from the front](storyboard/07-front.jpg) |

**Picture:** stepping out of the car. The chime plays and the red zone sweeps out from the bumper. Cut to the front view (stripes, child, "Driver sees you"), then the side profile again.

**Say:**
> When I step out, the zone is painted on the ground at real size: a line every fifty centimetres, and a green line where a child first comes into view. From the side you can see why. My line of sight clears the hood and passes right over the child's head.

### 7. Crouch (1:48–2:02)

![Driver can't see you](storyboard/09-crouch.jpg)

**Picture:** crouched in the zone, the eye turns red with the warning tone. Standing up, it turns green with a blip.

**Say:**
> Crouch to toddler height inside the zone, and the driver's eye turns red. Stand up, and it turns green.

### 8. Sit taller (2:02–2:14)

![Sitting 5 cm taller: 1.7 m](storyboard/10-sit-taller.jpg)

**Picture:** back in the seat. The head rises 5 cm and the card changes from 2.0 m to 1.7 m.

**Say:**
> Back in the seat, sitting just five centimetres taller shrinks the zone from two metres to one point seven. The number follows me live.

### 9. How it's built (2:14–2:36)

**Picture:** a fast montage of 3–5 seconds per clip:
1. `devpost/design-brief.md` scrolling.
2. The Claude Code terminal running CLAD.
3. Lens Studio's LEAF panel turning green, scenario by scenario.
4. `BlindZoneMath.ts`.
5. The GitHub repository page.

**Say:**
> I planned it with Devpost's plan-lens interview, and a coding agent built it through Snap's CLAD and the Lens Studio MCP server. Every done criterion has a LEAF test, and all eight pass. Everything you see, even the sounds, is generated in code.

**On screen:** *8/8 LEAF tests passing · maths unit-tested · built with CLAD + Lens Studio MCP*

### 10. What I learned, and the close (2:36–2:50)

**Picture:** the front hero shot (7), then the end card.

**Say:**
> What I learned: on additive glasses, dark disappears, so everything here is made of light. And the best AR shows you something that was there all along.
> One person. One minute. Measured from your own seat.

**End card:** *HOOD SHADOW · Learn AR with SPECS · github.com/Gameboy-prime/Hood-Shadow*

---

## How to record it

### Part A: the Lens, in one take (I drive, you record)

1. **Make the preview big.** In Lens Studio, drag the Preview panel's edges so it fills as much of the screen as possible.
2. **Choose how to record:**
   - **Best:** the record button at the bottom of the Preview panel (the red circle). It saves just the Lens view, with no editor around it. Do a 5-second test first to see where the file lands and whether it has sound.
   - **Otherwise:** press **Cmd+Shift+5**, choose **Record Selected Portion**, draw the box around the Preview, and click Record. This captures no Mac sound, which is fine: you add narration and music later.
3. **Start recording, then type "recording" in our chat.** Don't touch Lens Studio. I play every shot above in order, holding each for about 6–8 seconds, and tell you when to stop.
4. You'll get 3–5 minutes of raw footage with some dead time between shots. That gets trimmed in editing.

### Part B: the "how it's built" clips (you record, about 5 seconds each)

Use **Cmd+Shift+5** and **Record Entire Screen**, one short clip per item in scene 9. For the LEAF clip, open the **LEAF** tab in Lens Studio and tell me "record LEAF". I run all eight tests while you film them turning green.

### Part C: editing in iMovie (free on every Mac)

1. **New Movie**, then import all the clips.
2. Lay the clips in the order of the script and trim the dead time. Keep each moment short.
3. **Narration:** use **Record Voiceover** (the microphone button under the viewer) and read one scene at a time. A quiet room and a phone-style headset mic both sound better than the laptop mic.
4. **Captions and cards:** in **Titles**, use *Centered* for the title and end cards and *Lower Third* for the source captions.
5. **Music:** in **Audio & Video → Soundtracks**, pick something calm and set it to about 10–15% volume under the voice.
6. **Sound effects (optional):** if the Lens clip has no sound, drag the files from `Assets/GeneratedSFX/` onto the timeline at the pinches and the reveal.
7. **Check the length is under 3:00**, then **Share → File** at 1080p.

## YouTube upload

- **Visibility:** Public.
- **"Is it made for kids?"** No. It's a safety tool for drivers and parents.
- **Title:** Hood Shadow: see the blind zone in front of your car (Snap Specs Lens)
- **Description:**

> Hood Shadow is a Lens for Snap Specs that shows a driver the blind zone in front of their own car, measured from their own seat. Pinch three points on your hood edge, see how far in front of your bumper a small child is hidden, then see the child.
>
> Built for Learn AR with SPECS on Devpost. Planned with the plan-lens interview, built with Snap's CLAD and the Lens Studio MCP server, and tested with LEAF.
>
> Code: https://github.com/Gameboy-prime/Hood-Shadow
>
> Shown in Lens Studio's preview with a stand-in car. Use only when parked with the engine off.
>
> Sources: Consumer Reports via CBS News, https://www.cbsnews.com/news/suv-blind-zone-deaths-consumer-reports-safety ; Kids and Car Safety, https://www.kidsandcars.org/news/frontover-deaths-involving-kids-skyrocketing-with-truck-and-suv-popularity

---

## Shot list for the preview (camera positions in cm, Preview 1)

The driver's eye is at the origin. The car points along −Z, the hood edge is 190 cm ahead and the ground is at y = −150.

| # | Shot | Camera position | Looks at | Action |
|---|---|---|---|---|
| 1 | Empty road, then reveal | (0, 0, 0) | (32, −70, −300) | Mark the 3 pins off camera first; hold; press Show what's hidden |
| 2 | Pins | (0, 0, 0) | (20, −30, −190) | Start over; hold on the pulsing pins |
| 3 | Pinches | same | same | Pinch 1, 2, 3, about 1.5 s apart |
| 4 | Panel | (0, 0, 0) | (−6, −29, −62) | Hold on 2.0 m |
| 5 | Reveal and ages | (0, 0, 0) | (10, −38, −110) | Show what's hidden; 2 years; 5 years; 1 year |
| 6 | Step out | (−260, 15, −640) | (37, −125, −290) | The zone sweeps out with the chime |
| 7 | Front | (37, 5, −560) | (37, −110, −280) | Hold: stripes, child, "Driver sees you" |
| 8 | Side profile | (−820, −40, −190) | (37, −78, −215) | Hold |
| 9 | Crouch, then stand | (70, −95, −340) → (70, 0, −340) | (10, −25, 0) | Red with warning tone, then green |
| 10 | Sit taller | (0, 0, 0) → (0, 5, 0) | (−4, −26, −62) | The card goes from 2.0 m to 1.7 m |
| 11 | Stand-in car | (−330, −10, −600) | (37, −95, −20) | Hold, for the title card |
