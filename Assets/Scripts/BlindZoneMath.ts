// BlindZoneMath.ts — the front blind-zone maths for Hood Shadow.
//
// Plain TypeScript on purpose: no Lens Studio API, no globals, no vec3. Points
// are plain {x, y, z} objects in centimetres, so a Lens `vec3` can be passed in
// directly and Node can run this file on its own (see tests/blind-zone-math.test.ts).
// Only erasable TypeScript syntax is used (no enums, namespaces or parameter
// properties) so Node's built-in type stripping can load it unchanged.
//
// The model (from devpost/design-brief.md, "How the number is made"):
//   E = eye height above the ground
//   H = hood-edge mark height above the ground
//   x = forward distance from the eye to the hood-edge mark
//   b = forward distance from the eye to the front bumper
//   h = child height
//   slope of the sightline      t = (E - H) / x
//   hidden depth past bumper    D = (E - h) / t - b      (0 if negative)
// Distances are measured along the car's forward direction. The worst case
// (largest D over the marks) drives the card, the zone and the label.

export interface Vec3Like {
  x: number
  y: number
  z: number
}

export interface ChildOption {
  /** Button text, also used in the card: "2.0 m (6.6 ft) hidden (1 year)". */
  label: string
  /** Real standing height in cm. */
  heightCm: number
  /** Words used in the far-edge label: "a one-year-old is hidden up to here." */
  ageWords: string
}

export const CHILD_OPTIONS: ChildOption[] = [
  {label: "1 year", heightCm: 74, ageWords: "one-year-old"},
  {label: "2 years", heightCm: 86, ageWords: "two-year-old"},
  {label: "5 years", heightCm: 110, ageWords: "five-year-old"},
]

/** The number updates live only while the head is within this of the seat position. */
export const SEAT_LIVE_RADIUS_CM = 30
/** The head counts as "out of the seat" beyond this distance from the seat position. */
export const LEAVE_SEAT_RADIUS_CM = 100
/** The green marker sits this far beyond the zone's far edge. */
export const GREEN_MARKER_BEYOND_CM = 50
/** The child figure stands this far in front of the bumper (or halfway into a shorter zone). */
export const FIGURE_DISTANCE_CM = 100
/** A line across the red zone every this many cm. */
export const ZONE_LINE_SPACING_CM = 50
/** Display and drawing cap, used when the eye is level with or below the hood edge. */
export const MAX_DEPTH_CM = 1000

const UP: Vec3Like = {x: 0, y: 1, z: 0}

// ─── Small vector helpers (plain objects, no allocation tricks) ─────────────

export function sub(a: Vec3Like, b: Vec3Like): Vec3Like {
  return {x: a.x - b.x, y: a.y - b.y, z: a.z - b.z}
}

export function add(a: Vec3Like, b: Vec3Like): Vec3Like {
  return {x: a.x + b.x, y: a.y + b.y, z: a.z + b.z}
}

export function scale(a: Vec3Like, s: number): Vec3Like {
  return {x: a.x * s, y: a.y * s, z: a.z * s}
}

export function dot(a: Vec3Like, b: Vec3Like): number {
  return a.x * b.x + a.y * b.y + a.z * b.z
}

export function cross(a: Vec3Like, b: Vec3Like): Vec3Like {
  return {x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x}
}

export function length(a: Vec3Like): number {
  return Math.sqrt(dot(a, a))
}

export function distance(a: Vec3Like, b: Vec3Like): number {
  return length(sub(a, b))
}

export function normalize(a: Vec3Like): Vec3Like {
  const len = length(a)
  return len > 1e-9 ? scale(a, 1 / len) : {x: 0, y: 0, z: 0}
}

// ─── The formula ─────────────────────────────────────────────────────────────

/** Slope of the sightline from the eye over a hood-edge mark: t = (E - H) / x. */
export function sightlineSlope(eyeHeightCm: number, edgeHeightCm: number, eyeToEdgeCm: number): number {
  return (eyeHeightCm - edgeHeightCm) / eyeToEdgeCm
}

/**
 * Hidden depth in front of the bumper for a child of height h: D = (E - h) / t - b, floored at 0.
 * If the eye is not above the hood edge (t <= 0), nothing in front is visible: returns MAX_DEPTH_CM.
 * A child at least as tall as the eye is never hidden: returns 0.
 */
export function hiddenDepthCm(
  eyeHeightCm: number,
  edgeHeightCm: number,
  eyeToEdgeCm: number,
  eyeToBumperCm: number,
  childHeightCm: number,
): number {
  if (childHeightCm >= eyeHeightCm) return 0
  if (eyeToEdgeCm <= 0) return MAX_DEPTH_CM
  const t = sightlineSlope(eyeHeightCm, edgeHeightCm, eyeToEdgeCm)
  if (t <= 0) return MAX_DEPTH_CM
  const d = (eyeHeightCm - childHeightCm) / t - eyeToBumperCm
  return Math.min(MAX_DEPTH_CM, Math.max(0, d))
}

/** Height above the ground of a sightline at a forward distance from the eye: E - t * d. */
export function sightlineHeightAtCm(eyeHeightCm: number, slope: number, forwardFromEyeCm: number): number {
  return eyeHeightCm - slope * forwardFromEyeCm
}

// ─── The car's frame, from the three marks ──────────────────────────────────

export interface CarFrame {
  /** Unit, horizontal, pointing from the driver out over the hood. */
  forward: Vec3Like
  /** Unit, horizontal, from the left hood corner toward the right hood corner. */
  right: Vec3Like
  /** Midpoint of the left and right hood corners. */
  hoodCentre: Vec3Like
  /** Distance between the left and right hood corners (the hood width). */
  hoodWidthCm: number
}

/**
 * The car's forward direction is horizontal and perpendicular to the hood edge,
 * pointing away from the eye. The real version senses nothing about the car, so
 * the marks are the only source of its orientation.
 */
export function carFrameFromMarks(leftMark: Vec3Like, rightMark: Vec3Like, eye: Vec3Like): CarFrame {
  const edge = sub(rightMark, leftMark)
  const right = normalize({x: edge.x, y: 0, z: edge.z})
  let forward = normalize(cross(UP, right))
  const hoodCentre = scale(add(leftMark, rightMark), 0.5)
  if (dot(sub(hoodCentre, eye), forward) < 0) forward = scale(forward, -1)
  return {forward, right, hoodCentre, hoodWidthCm: length({x: edge.x, y: 0, z: edge.z})}
}

/** Signed distance from `from` to `to` along `forward` (a unit vector). */
export function forwardDistanceCm(from: Vec3Like, to: Vec3Like, forward: Vec3Like): number {
  return dot(sub(to, from), forward)
}

// ─── A full measurement ─────────────────────────────────────────────────────

export interface MeasureInput {
  eye: Vec3Like
  marks: Vec3Like[]
  /** Any point on the front face of the bumper. */
  bumperPoint: Vec3Like
  /** World height of the ground. */
  groundY: number
  forward: Vec3Like
  childHeightCm: number
}

export interface MarkResult {
  edgeHeightCm: number
  eyeToEdgeCm: number
  slope: number
  depthCm: number
}

export interface Measurement {
  eyeHeightCm: number
  eyeToBumperCm: number
  perMark: MarkResult[]
  /** Index of the mark with the largest hidden depth. */
  worstIndex: number
  /** Worst-case hidden depth in front of the bumper, in cm. */
  depthCm: number
  /** Slope of the worst-case sightline. */
  slope: number
}

export function measure(input: MeasureInput): Measurement {
  const eyeHeightCm = input.eye.y - input.groundY
  const eyeToBumperCm = forwardDistanceCm(input.eye, input.bumperPoint, input.forward)
  const perMark: MarkResult[] = input.marks.map((mark) => {
    const edgeHeightCm = mark.y - input.groundY
    const eyeToEdgeCm = forwardDistanceCm(input.eye, mark, input.forward)
    return {
      edgeHeightCm,
      eyeToEdgeCm,
      slope: sightlineSlope(eyeHeightCm, edgeHeightCm, eyeToEdgeCm),
      depthCm: hiddenDepthCm(eyeHeightCm, edgeHeightCm, eyeToEdgeCm, eyeToBumperCm, input.childHeightCm),
    }
  })
  let worstIndex = 0
  for (let i = 1; i < perMark.length; i++) {
    if (perMark[i].depthCm > perMark[worstIndex].depthCm) worstIndex = i
  }
  const worst = perMark[worstIndex]
  return {
    eyeHeightCm,
    eyeToBumperCm,
    perMark,
    worstIndex,
    depthCm: worst ? worst.depthCm : 0,
    slope: worst ? worst.slope : 0,
  }
}

// ─── Seat position, live updates and freezing ───────────────────────────────

export interface SeatTracking {
  /** The eye position the measurement uses: live inside the seat radius, frozen outside it. */
  eye: Vec3Like
  /** True while the head is within SEAT_LIVE_RADIUS_CM of the seat position. */
  live: boolean
  /** True while the head is more than LEAVE_SEAT_RADIUS_CM from the seat position. */
  outside: boolean
}

/**
 * The seat position is where the head was at the third pinch. The eye follows the
 * head while it stays within 30 cm of the seat; beyond that it keeps the last value
 * from inside, so walking away cannot change the measurement.
 */
export function trackSeat(seat: Vec3Like, previousEye: Vec3Like, head: Vec3Like): SeatTracking {
  const d = distance(head, seat)
  const live = d <= SEAT_LIVE_RADIUS_CM
  return {
    eye: live ? {x: head.x, y: head.y, z: head.z} : previousEye,
    live,
    outside: d > LEAVE_SEAT_RADIUS_CM,
  }
}

// ─── Placement of the figure, the zone lines and the driver marker ──────────

/** 1 m in front of the bumper, or halfway into the zone if the zone is shorter than 1 m. */
export function figureDistanceFromBumperCm(depthCm: number): number {
  return depthCm >= FIGURE_DISTANCE_CM ? FIGURE_DISTANCE_CM : depthCm / 2
}

/** Distances from the bumper of the lines drawn across the zone (every 50 cm, inside the zone). */
export function zoneLineOffsetsCm(depthCm: number): number[] {
  const out: number[] = []
  for (let d = ZONE_LINE_SPACING_CM; d < depthCm - 0.5; d += ZONE_LINE_SPACING_CM) out.push(d)
  return out
}

export interface DriverView {
  /** The head is in front of the bumper and across the hood's width (with a margin). */
  inFront: boolean
  /** The head is above the worst-case sightline, so the driver can see it. */
  seen: boolean
  /** Height of the sightline above the ground where the head is. */
  sightlineHeightCm: number
  /** Height of the head above the ground. */
  headHeightCm: number
}

export const IN_FRONT_SIDE_MARGIN_CM = 30

export function driverView(
  head: Vec3Like,
  eye: Vec3Like,
  frame: CarFrame,
  eyeToBumperCm: number,
  slope: number,
  groundY: number,
): DriverView {
  const forwardFromEye = forwardDistanceCm(eye, head, frame.forward)
  const lateral = dot(sub(head, frame.hoodCentre), frame.right)
  const inFront =
    forwardFromEye > eyeToBumperCm && Math.abs(lateral) <= frame.hoodWidthCm / 2 + IN_FRONT_SIDE_MARGIN_CM
  const eyeHeightCm = eye.y - groundY
  const sightlineHeightCm = sightlineHeightAtCm(eyeHeightCm, slope, forwardFromEye)
  const headHeightCm = head.y - groundY
  return {inFront, seen: headHeightCm > sightlineHeightCm, sightlineHeightCm, headHeightCm}
}

// ─── Words on the card and the far-edge label ───────────────────────────────

/** "2.0 m (6.6 ft)" — both rounded to one decimal from the same measured value. */
export function formatMetresFeet(cm: number): string {
  const metres = (cm / 100).toFixed(1)
  const feet = (cm / 30.48).toFixed(1)
  return cm >= MAX_DEPTH_CM ? `over ${metres} m (${feet} ft)` : `${metres} m (${feet} ft)`
}

/** The two halves of formatMetresFeet, for drawing the metres large: {"2.0 m", "6.6 ft"}. */
export function metresFeetParts(cm: number): {metres: string; feet: string} {
  const over = cm >= MAX_DEPTH_CM ? "over " : ""
  return {metres: `${over}${(cm / 100).toFixed(1)} m`, feet: `${(cm / 30.48).toFixed(1)} ft`}
}

/** The line under the number on the card: "hidden in front of your bumper for a one-year-old". */
export function cardCaption(child: ChildOption): string {
  return `hidden in front of your bumper for a ${child.ageWords}`
}

/** A distance along the zone for its 50 cm ticks: "50 cm", "1 m", "1.5 m". */
export function tickLabel(cm: number): string {
  if (cm < 100) return `${Math.round(cm)} cm`
  const m = cm / 100
  return Number.isInteger(m) ? `${m} m` : `${m.toFixed(1)} m`
}

/** The shrunken card after the third mark: "2.0 m (6.6 ft) hidden (1 year)". */
export function cardNumberText(depthCm: number, child: ChildOption): string {
  return `${formatMetresFeet(depthCm)} hidden (${child.label})`
}

/** The far-edge label in two parts, drawn as a large distance over a smaller line of words. */
export interface FarEdgeLabelParts {
  /** "2.0 m (6.6 ft)" */
  distance: string
  /** "a one-year-old is hidden up to here." */
  words: string
}

export function farEdgeLabelParts(depthCm: number, child: ChildOption): FarEdgeLabelParts {
  return {distance: formatMetresFeet(depthCm), words: `a ${child.ageWords} is hidden up to here.`}
}

/** The label at the zone's far edge: "2.0 m (6.6 ft): a one-year-old is hidden up to here." */
export function farEdgeLabel(depthCm: number, child: ChildOption): string {
  const parts = farEdgeLabelParts(depthCm, child)
  return `${parts.distance}: ${parts.words}`
}

export const INSTRUCTIONS: string[] = [
  "Parked, engine off. Pinch the left corner of your hood.",
  "Pinch the middle of your hood edge.",
  "Pinch the right corner of your hood.",
]

/** One instruction at a time while marking; null once the three marks are done. */
export function instructionFor(marksPlaced: number): string | null {
  return marksPlaced < INSTRUCTIONS.length ? INSTRUCTIONS[marksPlaced] : null
}
