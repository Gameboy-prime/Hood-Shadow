// MeshKit.ts — small MeshBuilder helpers for Hood Shadow.
//
// Everything visible in the Lens is built from these at runtime: the stand-in
// car's boxes and wheels, the targets, the sightlines, the zone, the child
// outline, the driver's eye marker and the view arrow. No mesh assets needed.
//
// Vertex layout: position(3) normal(3) texture0(2). Faces wind counter-clockwise
// seen from the side their normal points to.

type V2 = {x: number; y: number}

function newBuilder(): MeshBuilder {
  const b = new MeshBuilder([
    {name: "position", components: 3},
    {name: "normal", components: 3, normalized: true},
    {name: "texture0", components: 2},
  ])
  b.topology = MeshTopology.Triangles
  b.indexType = MeshIndexType.UInt16
  return b
}

function finish(b: MeshBuilder, data: number[], indices: number[]): RenderMesh {
  b.appendVerticesInterleaved(data)
  b.appendIndices(indices)
  b.updateMesh()
  return b.getMesh()
}

function pushVertex(data: number[], p: vec3, n: vec3, u: number, v: number): void {
  data.push(p.x, p.y, p.z, n.x, n.y, n.z, u, v)
}

/** A quad centred on c, spanning +/-du and +/-dv, facing du x dv. */
function pushQuad(data: number[], indices: number[], c: vec3, du: vec3, dv: vec3): void {
  const n = du.cross(dv).normalize()
  const base = data.length / 8
  pushVertex(data, c.sub(du).sub(dv), n, 0, 0)
  pushVertex(data, c.add(du).sub(dv), n, 1, 0)
  pushVertex(data, c.add(du).add(dv), n, 1, 1)
  pushVertex(data, c.sub(du).add(dv), n, 0, 1)
  indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
}

let cachedBox: RenderMesh | null = null
/** A 1 x 1 x 1 cube centred on the origin. Scale the SceneObject to size it. */
export function unitBox(): RenderMesh {
  if (cachedBox) return cachedBox
  const b = newBuilder()
  const data: number[] = []
  const idx: number[] = []
  const h = 0.5
  const X = new vec3(h, 0, 0)
  const Y = new vec3(0, h, 0)
  const Z = new vec3(0, 0, h)
  pushQuad(data, idx, Z, X, Y) // +Z
  pushQuad(data, idx, Z.uniformScale(-1), Y, X) // -Z
  pushQuad(data, idx, X, Y, Z) // +X
  pushQuad(data, idx, X.uniformScale(-1), Z, Y) // -X
  pushQuad(data, idx, Y, Z, X) // +Y
  pushQuad(data, idx, Y.uniformScale(-1), X, Z) // -Y
  cachedBox = finish(b, data, idx)
  return cachedBox
}

let cachedGroundQuad: RenderMesh | null = null
/** A 1 x 1 quad in the XZ plane facing +Y, centred on the origin. For things on the ground. */
export function groundQuad(): RenderMesh {
  if (cachedGroundQuad) return cachedGroundQuad
  const b = newBuilder()
  const data: number[] = []
  const idx: number[] = []
  pushQuad(data, idx, vec3.zero(), new vec3(0, 0, 0.5), new vec3(0.5, 0, 0))
  cachedGroundQuad = finish(b, data, idx)
  return cachedGroundQuad
}

const sphereCache = new Map<number, RenderMesh>()
/** A UV sphere of radius 1. */
export function unitSphere(segments = 20): RenderMesh {
  const hit = sphereCache.get(segments)
  if (hit) return hit
  const b = newBuilder()
  const data: number[] = []
  const idx: number[] = []
  const rings = Math.max(6, Math.floor(segments / 2))
  for (let r = 0; r <= rings; r++) {
    const phi = (Math.PI * r) / rings
    for (let s = 0; s <= segments; s++) {
      const theta = (2 * Math.PI * s) / segments
      const n = new vec3(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta))
      pushVertex(data, n, n, s / segments, r / rings)
    }
  }
  const row = segments + 1
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segments; s++) {
      const a = r * row + s
      const c = a + row
      idx.push(a, a + 1, c, a + 1, c + 1, c)
    }
  }
  const mesh = finish(b, data, idx)
  sphereCache.set(segments, mesh)
  return mesh
}

let cachedCylinder: RenderMesh | null = null
/** A closed cylinder of radius 1 and height 1 along X (a wheel), centred on the origin. */
export function wheelCylinder(segments = 24): RenderMesh {
  if (cachedCylinder) return cachedCylinder
  const b = newBuilder()
  const data: number[] = []
  const idx: number[] = []
  // Side.
  for (let s = 0; s <= segments; s++) {
    const a = (2 * Math.PI * s) / segments
    const n = new vec3(0, Math.cos(a), Math.sin(a))
    pushVertex(data, new vec3(-0.5, n.y, n.z), n, 0, s / segments)
    pushVertex(data, new vec3(0.5, n.y, n.z), n, 1, s / segments)
  }
  for (let s = 0; s < segments; s++) {
    const a = s * 2
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
  }
  // Caps.
  for (const side of [-1, 1]) {
    const n = new vec3(side, 0, 0)
    const centre = data.length / 8
    pushVertex(data, new vec3(0.5 * side, 0, 0), n, 0.5, 0.5)
    for (let s = 0; s <= segments; s++) {
      const a = (2 * Math.PI * s) / segments
      pushVertex(data, new vec3(0.5 * side, Math.cos(a), Math.sin(a)), n, 0.5, 0.5)
    }
    for (let s = 0; s < segments; s++) {
      const i = centre + 1 + s
      if (side > 0) idx.push(centre, i, i + 1)
      else idx.push(centre, i + 1, i)
    }
  }
  cachedCylinder = finish(b, data, idx)
  return cachedCylinder
}

/**
 * A flat ribbon along a polyline in the XY plane, facing +Z. Each segment is its
 * own quad, extended by half the width at both ends so corners close up.
 */
export function ribbon(points: V2[], width: number, closed: boolean): RenderMesh {
  const b = newBuilder()
  const data: number[] = []
  const idx: number[] = []
  const n = new vec3(0, 0, 1)
  const count = closed ? points.length : points.length - 1
  const hw = width / 2
  for (let i = 0; i < count; i++) {
    const p = points[i]
    const q = points[(i + 1) % points.length]
    const dx = q.x - p.x
    const dy = q.y - p.y
    const len = Math.sqrt(dx * dx + dy * dy)
    if (len < 1e-6) continue
    const tx = dx / len
    const ty = dy / len
    const ox = -ty * hw
    const oy = tx * hw
    const ax = p.x - tx * hw
    const ay = p.y - ty * hw
    const bx = q.x + tx * hw
    const by = q.y + ty * hw
    const base = data.length / 8
    pushVertex(data, new vec3(ax - ox, ay - oy, 0), n, 0, 0)
    pushVertex(data, new vec3(bx - ox, by - oy, 0), n, 1, 0)
    pushVertex(data, new vec3(bx + ox, by + oy, 0), n, 1, 1)
    pushVertex(data, new vec3(ax + ox, ay + oy, 0), n, 0, 1)
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  return finish(b, data, idx)
}

/** Filled shapes in the XY plane, facing +Z: each entry is a convex polygon (fan-triangulated). */
export function filledPolygons(polygons: V2[][]): RenderMesh {
  const b = newBuilder()
  const data: number[] = []
  const idx: number[] = []
  const n = new vec3(0, 0, 1)
  for (const poly of polygons) {
    const base = data.length / 8
    for (const p of poly) pushVertex(data, new vec3(p.x, p.y, 0), n, 0, 0)
    for (let i = 1; i < poly.length - 1; i++) idx.push(base, base + i, base + i + 1)
  }
  return finish(b, data, idx)
}

/** Points on a circle in the XY plane. */
export function circlePoints(cx: number, cy: number, r: number, segments = 28): V2[] {
  const out: V2[] = []
  for (let i = 0; i < segments; i++) {
    const a = (2 * Math.PI * i) / segments
    out.push({x: cx + r * Math.cos(a), y: cy + r * Math.sin(a)})
  }
  return out
}

/** An arrowhead (chevron) in the XY plane pointing +Y, about 1 unit tall. */
export function chevron(): RenderMesh {
  return filledPolygons([
    [{x: 0, y: 0.5}, {x: -0.5, y: -0.1}, {x: -0.25, y: -0.1}, {x: 0, y: 0.2}],
    [{x: 0, y: 0.5}, {x: 0, y: 0.2}, {x: 0.25, y: -0.1}, {x: 0.5, y: -0.1}],
  ])
}
