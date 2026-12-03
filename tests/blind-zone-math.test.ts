// Unit tests for Assets/Scripts/BlindZoneMath.ts, run with Node's built-in runner:
//   node --test tests/blind-zone-math.test.ts
// Node 23.6+ strips the TypeScript types itself; no build step or packages needed.
// These live outside Assets/ so Lens Studio never compiles them into the Lens.

import {test} from "node:test"
import assert from "node:assert/strict"
import {
  CHILD_OPTIONS,
  MAX_DEPTH_CM,
  cardNumberText,
  carFrameFromMarks,
  driverView,
  farEdgeLabel,
  farEdgeLabelParts,
  metresFeetParts,
  cardCaption,
  tickLabel,
  figureDistanceFromBumperCm,
  formatMetresFeet,
  hiddenDepthCm,
  instructionFor,
  measure,
  sightlineSlope,
  trackSeat,
  zoneLineOffsetsCm,
} from "../Assets/Scripts/BlindZoneMath.ts"

// The stand-in car, in the Lens's world frame: the driver's eye starts at the
// origin looking down -Z, the ground is 150 cm below, the car's centre line is
// 37 cm to the driver's right, the hood edge is 115 cm high and 190 cm ahead,
// and the bumper is 210 cm ahead.
const EYE = {x: 0, y: 0, z: 0}
const GROUND_Y = -150
const MARKS = [
  {x: -53, y: -35, z: -190},
  {x: 37, y: -35, z: -190},
  {x: 127, y: -35, z: -190},
]
const BUMPER = {x: 37, y: -100, z: -210}
const [ONE, TWO, FIVE] = CHILD_OPTIONS

function standIn(eye = EYE, childHeightCm = ONE.heightCm) {
  const frame = carFrameFromMarks(MARKS[0], MARKS[2], eye)
  return {frame, m: measure({eye, marks: MARKS, bumperPoint: BUMPER, groundY: GROUND_Y, forward: frame.forward, childHeightCm})}
}

test("the formula gives the brief's stand-in numbers", () => {
  assert.ok(Math.abs(sightlineSlope(150, 115, 190) - 35 / 190) < 1e-12)
  assert.ok(Math.abs(hiddenDepthCm(150, 115, 190, 210, 74) - 202.571) < 0.01)
  assert.ok(Math.abs(hiddenDepthCm(150, 115, 190, 210, 86) - 137.429) < 0.01)
  assert.ok(Math.abs(hiddenDepthCm(150, 115, 190, 210, 110) - 7.143) < 0.01)
  // Raising the eyes 5 cm cuts the one-year-old zone to about 1.75 m.
  assert.ok(Math.abs(hiddenDepthCm(155, 115, 190, 210, 74) - 174.75) < 0.01)
})

test("depth is floored at zero and capped when the eye is not above the hood", () => {
  assert.equal(hiddenDepthCm(150, 115, 190, 210, 140), 0)
  assert.equal(hiddenDepthCm(150, 115, 190, 210, 150), 0)
  assert.equal(hiddenDepthCm(110, 115, 190, 210, 74), MAX_DEPTH_CM)
})

test("the car frame comes from the marks: forward is -Z, right is +X, hood 180 cm wide", () => {
  const f = carFrameFromMarks(MARKS[0], MARKS[2], EYE)
  assert.deepEqual(
    [f.forward.x, f.forward.y, f.forward.z].map((v) => Math.round(v * 1e6) / 1e6 + 0),
    [0, 0, -1],
  )
  assert.deepEqual([f.right.x, f.right.y, f.right.z], [1, 0, 0])
  assert.equal(f.hoodWidthCm, 180)
  assert.deepEqual(f.hoodCentre, {x: 37, y: -35, z: -190})
})

test("measure uses forward distances and takes the worst mark", () => {
  const {m} = standIn()
  assert.equal(m.eyeHeightCm, 150)
  assert.equal(m.eyeToBumperCm, 210)
  assert.equal(m.perMark.length, 3)
  for (const r of m.perMark) {
    assert.equal(r.edgeHeightCm, 115)
    assert.equal(r.eyeToEdgeCm, 190)
  }
  assert.ok(Math.abs(m.depthCm - 202.571) < 0.01)
})

test("the worst case wins when one mark is lower", () => {
  const marks = [MARKS[0], {x: 37, y: -40, z: -190}, MARKS[2]] // middle mark 110 cm high
  const frame = carFrameFromMarks(marks[0], marks[2], EYE)
  const m = measure({eye: EYE, marks, bumperPoint: BUMPER, groundY: GROUND_Y, forward: frame.forward, childHeightCm: 74})
  // A lower hood edge means a steeper sightline and a SMALLER zone, so the
  // corners (115 cm) stay the worst case.
  assert.notEqual(m.worstIndex, 1)
  assert.ok(Math.abs(m.depthCm - 202.571) < 0.01)
})

test("criterion 3 numbers: 2.0 m, 1.4 m and 0.1 m on the stand-in car", () => {
  assert.equal((standIn(EYE, ONE.heightCm).m.depthCm / 100).toFixed(1), "2.0")
  assert.equal((standIn(EYE, TWO.heightCm).m.depthCm / 100).toFixed(1), "1.4")
  assert.equal((standIn(EYE, FIVE.heightCm).m.depthCm / 100).toFixed(1), "0.1")
})

test("criterion 6: sitting 5 cm taller shrinks the zone to about 1.75 m", () => {
  const {m} = standIn({x: 0, y: 5, z: 0})
  assert.ok(Math.abs(m.depthCm - 174.75) < 0.01)
  const {m: leaning} = standIn({x: 0, y: 0, z: -10}) // leaning forward also shrinks it
  assert.ok(leaning.depthCm < 202.571)
})

test("the seat tracks live within 30 cm and freezes beyond it", () => {
  const seat = {x: 0, y: 0, z: 0}
  const inside = trackSeat(seat, seat, {x: 0, y: 5, z: 0})
  assert.equal(inside.live, true)
  assert.equal(inside.outside, false)
  assert.deepEqual(inside.eye, {x: 0, y: 5, z: 0})

  const leaving = trackSeat(seat, inside.eye, {x: 0, y: 5, z: -50})
  assert.equal(leaving.live, false)
  assert.equal(leaving.outside, false)
  assert.deepEqual(leaving.eye, {x: 0, y: 5, z: 0}) // frozen at the last inside value

  const out = trackSeat(seat, leaving.eye, {x: 37, y: 10, z: -330})
  assert.equal(out.outside, true)
  assert.deepEqual(out.eye, {x: 0, y: 5, z: 0})

  const back = trackSeat(seat, out.eye, {x: 0, y: 2, z: 0})
  assert.equal(back.live, true)
  assert.deepEqual(back.eye, {x: 0, y: 2, z: 0})
})

test("the figure stands 1 m out, or halfway into a shorter zone", () => {
  assert.equal(figureDistanceFromBumperCm(202.6), 100)
  assert.equal(figureDistanceFromBumperCm(100), 100)
  assert.ok(Math.abs(figureDistanceFromBumperCm(7.143) - 3.5715) < 1e-3)
})

test("zone lines every 50 cm inside the zone", () => {
  assert.deepEqual(zoneLineOffsetsCm(202.6), [50, 100, 150, 200])
  assert.deepEqual(zoneLineOffsetsCm(137.4), [50, 100])
  assert.deepEqual(zoneLineOffsetsCm(7.1), [])
})

test("criterion 5: driver marker is red below the sightline and green above it", () => {
  const {frame, m} = standIn()
  // Standing 1 m in front of the bumper (310 cm from the eye) on the centre line.
  // The worst sightline there is 150 - (35/190)*310 = 92.9 cm above the ground.
  const crouched = driverView({x: 37, y: GROUND_Y + 80, z: -310}, EYE, frame, m.eyeToBumperCm, m.slope, GROUND_Y)
  assert.equal(crouched.inFront, true)
  assert.ok(Math.abs(crouched.sightlineHeightCm - 92.895) < 0.01)
  assert.equal(crouched.seen, false)
  const standing = driverView({x: 37, y: GROUND_Y + 160, z: -310}, EYE, frame, m.eyeToBumperCm, m.slope, GROUND_Y)
  assert.equal(standing.seen, true)
  // Off to the side of the car, or behind the bumper, the marker hides.
  assert.equal(driverView({x: 300, y: -70, z: -310}, EYE, frame, m.eyeToBumperCm, m.slope, GROUND_Y).inFront, false)
  assert.equal(driverView({x: 37, y: 0, z: -150}, EYE, frame, m.eyeToBumperCm, m.slope, GROUND_Y).inFront, false)
})

test("words on the card and the far-edge label", () => {
  assert.equal(formatMetresFeet(202.571), "2.0 m (6.6 ft)")
  assert.equal(formatMetresFeet(174.75), "1.7 m (5.7 ft)")
  assert.equal(cardNumberText(202.571, ONE), "2.0 m (6.6 ft) hidden (1 year)")
  assert.equal(farEdgeLabel(202.571, ONE), "2.0 m (6.6 ft): a one-year-old is hidden up to here.")
  assert.equal(farEdgeLabel(137.429, TWO), "1.4 m (4.5 ft): a two-year-old is hidden up to here.")
  assert.deepEqual(farEdgeLabelParts(202.571, ONE), {
    distance: "2.0 m (6.6 ft)",
    words: "a one-year-old is hidden up to here.",
  })
  // The card draws the metres large and the feet small, from the same numbers.
  assert.deepEqual(metresFeetParts(202.571), {metres: "2.0 m", feet: "6.6 ft"})
  assert.equal(metresFeetParts(MAX_DEPTH_CM).metres, "over 10.0 m")
  assert.equal(cardCaption(ONE), "hidden in front of your bumper for a one-year-old")
  // The 50 cm ticks along the zone.
  assert.deepEqual([50, 100, 150, 200].map(tickLabel), ["50 cm", "1 m", "1.5 m", "2 m"])
  assert.equal(instructionFor(0), "Parked, engine off. Pinch the left corner of your hood.")
  assert.equal(instructionFor(3), null)
})
