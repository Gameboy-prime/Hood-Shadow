// MeshKit.ts — small MeshBuilder helpers for Hood Shadow.
//
// Everything visible in the Lens is built from these at runtime: the stand-in
// car's boxes and wheels, the targets, the sightlines, the zone, the child
// outline, the driver's eye marker and the view arrow. No mesh assets needed.
//
// Vertex layout: position(3) normal(3) texture0(2). Faces wind counter-clockwise
// seen from the side their normal points to.

export type V2 = {x: number; y: number}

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

// ─── Rounded box ─────────────────────────────────────────────────────────────

/** Grid positions along one axis of a face: the flat middle plus tan-spaced margins. */
function axisCoords(h: number, r: number, seg: number): number[] {
  if (r <= 1e-6) return [-h, h]
  const inner = h - r
  const out: number[] = []
  for (let k = seg; k >= 0; k--) out.push(-(inner + r * Math.tan((k * Math.PI) / 4 / seg)))
  for (let k = 0; k <= seg; k++) out.push(inner + r * Math.tan((k * Math.PI) / 4 / seg))
  return out
}

const roundedBoxCache = new Map<string, RenderMesh>()
/**
 * A box of size sx x sy x sz (cm) centred on the origin, with every edge and corner
 * rounded to radius r and smooth normals. Built at its real size, so never scale it
 * unevenly (that would squash the rounding).
 */
export function roundedBox(sx: number, sy: number, sz: number, r: number, seg = 3): RenderMesh {
  const key = `${sx.toFixed(2)}|${sy.toFixed(2)}|${sz.toFixed(2)}|${r.toFixed(2)}|${seg}`
  const hit = roundedBoxCache.get(key)
  if (hit) return hit
  const half = [sx / 2, sy / 2, sz / 2]
  const rr = Math.max(0, Math.min(r, half[0], half[1], half[2]))
  const inner = half.map((h) => h - rr)
  const coords = half.map((h) => axisCoords(h, rr, seg))
  const b = newBuilder()
  const data: number[] = []
  const idx: number[] = []
  // [normal axis, sign, u axis, v axis] with u x v = the outward normal, so faces wind CCW.
  const faces: [number, number, number, number][] = [
    [2, 1, 0, 1],
    [2, -1, 1, 0],
    [0, 1, 1, 2],
    [0, -1, 2, 1],
    [1, 1, 2, 0],
    [1, -1, 0, 2],
  ]
  const p = [0, 0, 0]
  for (const [na, sign, ua, va] of faces) {
    const us = coords[ua]
    const vs = coords[va]
    const base = data.length / 8
    for (let j = 0; j < vs.length; j++) {
      for (let i = 0; i < us.length; i++) {
        p[na] = sign * half[na]
        p[ua] = us[i]
        p[va] = vs[j]
        const qx = Math.max(-inner[0], Math.min(inner[0], p[0]))
        const qy = Math.max(-inner[1], Math.min(inner[1], p[1]))
        const qz = Math.max(-inner[2], Math.min(inner[2], p[2]))
        let nx = p[0] - qx
        let ny = p[1] - qy
        let nz = p[2] - qz
        const len = Math.sqrt(nx * nx + ny * ny + nz * nz)
        if (len < 1e-9) {
          nx = na === 0 ? sign : 0
          ny = na === 1 ? sign : 0
          nz = na === 2 ? sign : 0
        } else {
          nx /= len
          ny /= len
          nz /= len
        }
        data.push(qx + nx * rr, qy + ny * rr, qz + nz * rr, nx, ny, nz,
          us[i] / (2 * half[ua]) + 0.5, vs[j] / (2 * half[va]) + 0.5)
      }
    }
    const nu = us.length
    for (let j = 0; j < vs.length - 1; j++) {
      for (let i = 0; i < nu - 1; i++) {
        const a = base + j * nu + i
        idx.push(a, a + 1, a + nu + 1, a, a + nu + 1, a + nu)
      }
    }
  }
  const mesh = finish(b, data, idx)
  roundedBoxCache.set(key, mesh)
  return mesh
}

// ─── Lathe ───────────────────────────────────────────────────────────────────

/** A rounded rectangle outline, counter-clockwise, `seg` points per corner. */
export function roundedRectPoints(x0: number, x1: number, y0: number, y1: number, r: number, seg = 5): V2[] {
  const rr = Math.max(0, Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2))
  const corners: [number, number, number][] = [
    [x1 - rr, y0 + rr, -Math.PI / 2],
    [x1 - rr, y1 - rr, 0],
    [x0 + rr, y1 - rr, Math.PI / 2],
    [x0 + rr, y0 + rr, Math.PI],
  ]
  const out: V2[] = []
  for (const [cx, cy, a0] of corners) {
    for (let k = 0; k <= seg; k++) {
      const a = a0 + ((Math.PI / 2) * k) / seg
      out.push({x: cx + rr * Math.cos(a), y: cy + rr * Math.sin(a)})
    }
  }
  return out
}

/**
 * Revolve a closed profile around the X axis: each point's x is its position along
 * the axis and its y is its radius. Smooth normals, pointing away from the profile's
 * centre, so the profile should be convex (a tyre or rim cross-section).
 */
export function latheX(profile: V2[], segments = 40): RenderMesh {
  const n = profile.length
  let cx = 0
  let cy = 0
  profile.forEach((p) => {
    cx += p.x / n
    cy += p.y / n
  })
  const norms: V2[] = profile.map((p, k) => {
    const a = profile[(k - 1 + n) % n]
    const c = profile[(k + 1) % n]
    let nx = -(c.y - a.y)
    let ny = c.x - a.x
    if (nx * (p.x - cx) + ny * (p.y - cy) < 0) {
      nx = -nx
      ny = -ny
    }
    const len = Math.sqrt(nx * nx + ny * ny) || 1
    return {x: nx / len, y: ny / len}
  })
  const b = newBuilder()
  const data: number[] = []
  const idx: number[] = []
  const pos = (k: number, s: number): vec3 => {
    const a = (2 * Math.PI * s) / segments
    return new vec3(profile[k].x, profile[k].y * Math.cos(a), profile[k].y * Math.sin(a))
  }
  const nor = (k: number, s: number): vec3 => {
    const a = (2 * Math.PI * s) / segments
    return new vec3(norms[k].x, norms[k].y * Math.cos(a), norms[k].y * Math.sin(a))
  }
  for (let k = 0; k < n; k++) {
    for (let s = 0; s <= segments; s++) {
      const p = pos(k, s)
      const q = nor(k, s)
      data.push(p.x, p.y, p.z, q.x, q.y, q.z, k / n, s / segments)
    }
  }
  const row = segments + 1
  for (let k = 0; k < n; k++) {
    const k2 = (k + 1) % n
    for (let s = 0; s < segments; s++) {
      const a = k * row + s
      const bb = k2 * row + s
      const c = k2 * row + s + 1
      const d = k * row + s + 1
      // Wind each quad so its face normal agrees with the smooth normals.
      const geo = pos(k2, s).sub(pos(k, s)).cross(pos(k, s + 1).sub(pos(k, s)))
      const ref = nor(k, s).add(nor(k2, s + 1))
      if (geo.dot(ref) >= 0) idx.push(a, bb, c, a, c, d)
      else idx.push(a, c, bb, a, d, c)
    }
  }
  return finish(b, data, idx)
}

// ─── Flat shapes ─────────────────────────────────────────────────────────────

function signedArea(poly: V2[]): number {
  let a = 0
  for (let p = poly.length - 1, q = 0; q < poly.length; p = q++) a += poly[p].x * poly[q].y - poly[q].x * poly[p].y
  return a * 0.5
}

function insideTriangle(a: V2, b: V2, c: V2, p: V2): boolean {
  const c1 = (c.x - b.x) * (p.y - b.y) - (c.y - b.y) * (p.x - b.x)
  const c2 = (a.x - c.x) * (p.y - c.y) - (a.y - c.y) * (p.x - c.x)
  const c3 = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)
  return c1 >= 0 && c2 >= 0 && c3 >= 0
}

/** Ear-clipping triangulation of a simple polygon (either winding). Triangles come out CCW. */
export function triangulate(poly: V2[]): number[] {
  const n = poly.length
  const out: number[] = []
  if (n < 3) return out
  const V: number[] = []
  const ccw = signedArea(poly) > 0
  for (let v = 0; v < n; v++) V.push(ccw ? v : n - 1 - v)
  let nv = n
  let guard = 2 * nv
  for (let v = nv - 1; nv > 2; ) {
    if (guard-- <= 0) break // not a simple polygon; keep what we have
    let u = v
    if (nv <= u) u = 0
    v = u + 1
    if (nv <= v) v = 0
    let w = v + 1
    if (nv <= w) w = 0
    const A = poly[V[u]]
    const B = poly[V[v]]
    const C = poly[V[w]]
    let ear = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x) > 1e-9
    for (let p = 0; ear && p < nv; p++) {
      if (p === u || p === v || p === w) continue
      if (insideTriangle(A, B, C, poly[V[p]])) ear = false
    }
    if (!ear) continue
    out.push(V[u], V[v], V[w])
    for (let s = v, t = v + 1; t < nv; s++, t++) V[s] = V[t]
    nv--
    guard = 2 * nv
  }
  return out
}

/** Any simple polygon, filled, in the XY plane facing +Z. UVs span its bounding box. */
export function filledShape(poly: V2[]): RenderMesh {
  let x0 = Infinity
  let x1 = -Infinity
  let y0 = Infinity
  let y1 = -Infinity
  poly.forEach((p) => {
    x0 = Math.min(x0, p.x)
    x1 = Math.max(x1, p.x)
    y0 = Math.min(y0, p.y)
    y1 = Math.max(y1, p.y)
  })
  const b = newBuilder()
  const data: number[] = []
  poly.forEach((p) => data.push(p.x, p.y, 0, 0, 0, 1, (p.x - x0) / (x1 - x0 || 1), (p.y - y0) / (y1 - y0 || 1)))
  return finish(b, data, triangulate(poly))
}

/** A flat ring (or arc of one) in the XY plane facing +Z. */
export function ringMesh(rIn: number, rOut: number, segments = 48, a0 = 0, a1 = 2 * Math.PI): RenderMesh {
  const b = newBuilder()
  const data: number[] = []
  const idx: number[] = []
  for (let s = 0; s <= segments; s++) {
    const a = a0 + ((a1 - a0) * s) / segments
    const c = Math.cos(a)
    const sn = Math.sin(a)
    data.push(rIn * c, rIn * sn, 0, 0, 0, 1, s / segments, 0)
    data.push(rOut * c, rOut * sn, 0, 0, 0, 1, s / segments, 1)
  }
  for (let s = 0; s < segments; s++) {
    const i = s * 2
    idx.push(i, i + 1, i + 3, i, i + 3, i + 2)
  }
  return finish(b, data, idx)
}

/** A filled disc in the XY plane facing +Z. */
export function discMesh(r: number, segments = 40): RenderMesh {
  return filledShape(circlePoints(0, 0, r, segments))
}

/** A simple polygon in the XY plane extruded along Z, centred, `depth` thick, flat-shaded walls. */
export function extrudeShape(polygon: V2[], depth: number): RenderMesh {
  const poly = signedArea(polygon) > 0 ? polygon : polygon.slice().reverse()
  const tris = triangulate(poly)
  const h = depth / 2
  const b = newBuilder()
  const data: number[] = []
  const idx: number[] = []
  // Front (+Z) and back (-Z) caps.
  let base = 0
  poly.forEach((p) => data.push(p.x, p.y, h, 0, 0, 1, 0, 0))
  for (let i = 0; i < tris.length; i += 3) idx.push(base + tris[i], base + tris[i + 1], base + tris[i + 2])
  base = data.length / 8
  poly.forEach((p) => data.push(p.x, p.y, -h, 0, 0, -1, 0, 0))
  for (let i = 0; i < tris.length; i += 3) idx.push(base + tris[i], base + tris[i + 2], base + tris[i + 1])
  // Walls, outward for a CCW outline.
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]
    const q = poly[(i + 1) % poly.length]
    const nx = q.y - p.y
    const ny = -(q.x - p.x)
    const len = Math.sqrt(nx * nx + ny * ny) || 1
    const n = new vec3(nx / len, ny / len, 0)
    // du x dv = (dy, -dx): outward for a CCW outline, so the quad winds CCW from outside.
    pushQuad(data, idx, new vec3((p.x + q.x) / 2, (p.y + q.y) / 2, 0),
      new vec3((q.x - p.x) / 2, (q.y - p.y) / 2, 0), new vec3(0, 0, h))
    const last = data.length / 8 - 4
    for (let k = 0; k < 4; k++) {
      data[(last + k) * 8 + 3] = n.x
      data[(last + k) * 8 + 4] = n.y
      data[(last + k) * 8 + 5] = n.z
    }
  }
  return finish(b, data, idx)
}

/** Clip a convex polygon to the rectangle [x0, x1] x [y0, y1] (Sutherland-Hodgman). */
export function clipToRect(poly: V2[], x0: number, x1: number, y0: number, y1: number): V2[] {
  const edges: [(p: V2) => number][] = [[(p) => p.x - x0], [(p) => x1 - p.x], [(p) => p.y - y0], [(p) => y1 - p.y]]
  let out = poly
  for (const [inside] of edges) {
    const input = out
    out = []
    for (let i = 0; i < input.length; i++) {
      const a = input[i]
      const b = input[(i + 1) % input.length]
      const da = inside(a)
      const db = inside(b)
      if (da >= 0) out.push(a)
      if (da >= 0 !== db >= 0) {
        const t = da / (da - db)
        out.push({x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t})
      }
    }
    if (out.length === 0) break
  }
  return out
}

/**
 * Diagonal hazard stripes filling the rectangle [x0, x1] x [y0, y1] in the XY plane,
 * facing +Z: bands `width` wide, every `spacing`, at 45 degrees.
 */
export function stripesInRect(x0: number, x1: number, y0: number, y1: number, spacing: number,
    width: number): {data: number[]; indices: number[]} {
  const data: number[] = []
  const indices: number[] = []
  const span = (x1 - x0) + (y1 - y0)
  for (let s = -span; s < span; s += spacing) {
    // A band between the lines x - y = s and x - y = s + width.
    const band: V2[] = [
      {x: x0 + s, y: y0},
      {x: x0 + s + width, y: y0},
      {x: x0 + s + width + (y1 - y0), y: y1},
      {x: x0 + s + (y1 - y0), y: y1},
    ]
    const piece = clipToRect(band, x0, x1, y0, y1)
    if (piece.length < 3) continue
    const base = data.length / 8
    piece.forEach((p) => data.push(p.x, p.y, 0, 0, 0, 1, 0, 0))
    for (let i = 1; i < piece.length - 1; i++) indices.push(base, base + i, base + i + 1)
  }
  return {data, indices}
}

// ─── The child silhouette ────────────────────────────────────────────────────

/**
 * Front-view outline of a small child standing on y = 0, exactly `h` cm tall.
 * Proportions move from a one-year-old (74 cm: big head, short legs) to a
 * five-year-old (110 cm). Clockwise, starting at the top of the head.
 */
export function childOutline(h: number): V2[] {
  const k = Math.min(1, Math.max(0, (h - 74) / (110 - 74)))
  const lerp = (a: number, b: number): number => a + (b - a) * k
  const R = lerp(8.4, 9.4) // head radius
  const sw = lerp(10.4, 12.2) // shoulder half-width
  const neckW = lerp(3.3, 3.7)
  const headC = h - R
  const ySh = h - 2 * R - lerp(1.6, 3.4)
  const yHand = 0.4 * h
  const crotch = lerp(0.36, 0.45) * h
  const yHip = crotch + lerp(5, 7)
  const right: V2[] = []
  const aN = -Math.acos(neckW / R)
  const steps = 16
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI / 2 + ((aN - Math.PI / 2) * i) / steps
    right.push({x: R * Math.cos(a), y: headC + R * Math.sin(a)})
  }
  right.push(
    {x: neckW, y: ySh + 1.4},
    {x: neckW + 2.6, y: ySh + 0.5},
    {x: sw - 2.2, y: ySh},
    {x: sw - 0.2, y: ySh - 1.1},
    {x: sw + 1.3, y: ySh - 3.4},
    {x: sw + 2.1, y: ySh - 9},
    {x: sw + 2.5, y: yHand + 4},
    {x: sw + 2.3, y: yHand + 1},
    {x: sw + 1.2, y: yHand - 0.5},
    {x: sw - 0.5, y: yHand - 0.4},
    {x: sw - 1.8, y: yHand + 1.3},
    {x: sw - 2.3, y: ySh - 6.5}, // inner arm up to the armpit
    {x: sw - 3.2, y: (ySh - 6.5 + yHip) / 2}, // torso, a little apart from the arm
    {x: sw - 3.0, y: yHip},
    {x: sw - 3.5, y: crotch - 2},
    {x: lerp(6.7, 7.3), y: lerp(10, 16)},
    {x: lerp(6.3, 6.9), y: 3.2},
    {x: lerp(8.0, 8.6), y: 1.6},
    {x: lerp(8.0, 8.6), y: 0},
    {x: 1.8, y: 0},
    {x: 1.4, y: 3.2},
    {x: 1.0, y: crotch - 3},
  )
  const left = right.slice(1).reverse().map((p) => ({x: -p.x, y: p.y}))
  return [...right, {x: 0, y: crotch}, ...left]
}

// ─── A mesh rebuilt in place ─────────────────────────────────────────────────

/** A mesh whose triangles can be replaced every frame without making a new asset. */
export class DynamicMesh {
  private b: MeshBuilder
  readonly mesh: RenderMesh

  constructor() {
    this.b = newBuilder()
    this.b.appendVerticesInterleaved([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0])
    this.b.appendIndices([0, 1, 2])
    this.b.updateMesh()
    this.mesh = this.b.getMesh()
  }

  set(data: number[], indices: number[]): void {
    this.b.eraseIndices(0, this.b.getIndicesCount())
    this.b.eraseVertices(0, this.b.getVerticesCount())
    this.b.appendVerticesInterleaved(data)
    this.b.appendIndices(indices)
    this.b.updateMesh()
  }
}
