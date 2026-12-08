// Vehicle models and the systems that drive them: tractors, trucks, buses, trains, cars, the plane.
import * as THREE from 'three'
import { AIR } from '../data.js'
import { rng, clamp, smooth, lerp } from './geo.js'
import { part, merge, box, cyl, cone, wheel, MAT, mesh, signTexture } from './kit.js'
import { fromRunway, SITES } from './land.js'

const BLACK = 0x1d1f21, GLASS = 0x2d4656, CHROME = 0xc9cdd0

// ---------- models (forward = +x, ground at y = 0) ----------
export const MODELS = {}
function wheels(xs, z, r, w, y = r) { return xs.flatMap(x => [part(wheel(r, w), BLACK, { x, y, z }), part(wheel(r, w), BLACK, { x, y, z: -z })]) }
function lamps(front, rear, z, y) {
  return {
    front: merge([part(box(.2, .45, .6), 0xffffff, { x: front, y, z }), part(box(.2, .45, .6), 0xffffff, { x: front, y, z: -z })]),
    rear: merge([part(box(.2, .4, .5), 0xffffff, { x: rear, y, z }), part(box(.2, .4, .5), 0xffffff, { x: rear, y, z: -z })]),
  }
}
function vehicle(body, l) {
  const g = new THREE.Group()
  g.add(mesh(body, MAT.vcShiny))
  if (l) {
    const f = new THREE.Mesh(l.front, MAT.lamp), r = new THREE.Mesh(l.rear, MAT.red)
    g.add(f, r)
  }
  g.rotation.order = 'YZX'
  return g
}
const tractorGeo = merge([
  part(box(3.2, 1.3, 1.5), 0xc8312a, { x: .5, y: 1.2 }),
  part(box(1.4, .5, 1.6), 0xb02820, { x: 1.7, y: 2.3, sz: 1 }),
  part(box(1.9, 1.9, 2.1), 0xc8312a, { x: -.9, y: 1.3 }),
  part(box(1.8, 1.6, 2), 0x9fd3ea, { x: -.9, y: 3.2 }),
  part(box(2, .2, 2.2), 0xc8312a, { x: -.9, y: 4.8 }),
  part(cyl(.12, .12, 1.6, 6), 0x333333, { x: 1.3, y: 2.4, z: .5 }),
  ...wheels([-1.2], 1.25, 1.25, .8), ...wheels([1.6], 1.05, .7, .45),
  part(wheel(.5, 2.55), 0xe4b45c, { x: -1.2, y: 1.25, sx: 1, sy: 1, sz: 1 }),
])
const tractorLamps = lamps(2.2, -2, .5, 1.5)
MODELS.traktor = () => vehicle(tractorGeo, tractorLamps)

function truckGeo(tanker, color) {
  return merge([
    part(box(2.6, 2.8, 2.5), color, { x: 3.8, y: .9 }), part(box(.2, 1.1, 2.2), GLASS, { x: 5.1, y: 2.3 }),
    part(box(2.4, .6, 2.4), color, { x: 3.7, y: 3.7 }), part(box(.25, .6, 2.6), CHROME, { x: 5.12, y: 1.1 }),
    part(box(9, .4, 1.6), 0x333333, { x: -.5, y: .7 }),
    ...(tanker ? [
      // tank centred over the trailer chassis (x -5 .. 2.3), not hanging off the back
      part(new THREE.CylinderGeometry(1.2, 1.2, 7, 16), 0xd7dbde, { x: -1.5, y: 2.35, rz: Math.PI / 2 }),
      part(box(6.2, .25, .6), 0x9aa0a3, { x: -1.5, y: 3.45 }),
      part(new THREE.CylinderGeometry(1.22, 1.22, .35, 16), 0x2f6fb3, { x: -4.9, y: 2.35, rz: Math.PI / 2 }),
      part(new THREE.CylinderGeometry(1.22, 1.22, .35, 16), 0x2f6fb3, { x: 1.9, y: 2.35, rz: Math.PI / 2 }),
      part(box(.5, .4, 1.5), 0x555555, { x: -3.4, y: 1.05 }), part(box(.5, .4, 1.5), 0x555555, { x: .4, y: 1.05 }),
    ] : [
      part(box(7.8, 3.2, 2.5), 0xf4f1ea, { x: -1.6, y: 1 }), part(box(7.82, .7, 2.52), 0xe98b2a, { x: -1.6, y: 2.2 }),
    ]),
    ...wheels([3.8, -2.6, -4], 1.05, .55, .5),
  ])
}
const truckLamps = lamps(5.15, -5.55, .85, 1.1)
// all tankers (diesel from Sköldvik), so they don't get mixed up with Box Schakt's dump trucks
const truckGeos = [truckGeo(true, 0xf4f4f2), truckGeo(true, 0x3a8a4a), truckGeo(true, 0x6a6e72), truckGeo(true, 0xe4b45c)]
MODELS.lastbil = i => vehicle(truckGeos[i % truckGeos.length], truckLamps)

// ---------- dump trucks (Box Schakt), with a hockey club's sticker on each side of the tipper ----------
// the tipper (bed) is its own group, hinged at its back edge (x -4.6) so it can tip; the gravel load sits in it
// two paint jobs: IFK's trucks blue, Jokerit's red and rusting (patches of rust on the cab and the tipper)
const RUST = [0x7a3e1c, 0x8f4f24, 0x5e3218]
const rustCab = [[3.9, 1.2, .5, .4], [2.6, 1.6, .4, .6], [4.3, 2.9, .3, .3]].flatMap(([x, y, w, h], i) => [1, -1].map(sd =>
  part(box(w, h, .06), RUST[(i + (sd > 0 ? 0 : 1)) % 3], { x: sd > 0 ? x : x - .3, y, z: sd * 1.31 })))
const rustBed = [[.5, .3, .7, .5], [5.4, .2, .5, .7], [.6, 2.1, .4, .3], [5.5, 2.2, .4, .3], [2.9, .1, .6, .3]].flatMap(([x, y, w, h], i) => [1, -1].map(sd =>
  part(box(w, h, .06), RUST[(i + (sd > 0 ? 1 : 2)) % 3], { x: sd > 0 ? x : 6 - x, y, z: sd * 1.36 })))
const dumperGeo = (cab, rust) => merge([
  part(box(2.6, 2.6, 2.6), cab, { x: 3.4, y: .9 }), part(box(.2, 1.1, 2.3), GLASS, { x: 4.72, y: 2.2 }),
  part(box(.12, .9, .9), GLASS, { x: 3.4, y: 2.3, z: 1.31 }), part(box(.12, .9, .9), GLASS, { x: 3.4, y: 2.3, z: -1.31 }),
  part(box(.5, .3, 2.2), CHROME, { x: 4.75, y: 1 }),
  part(box(1, .3, .5), 0xff8a1a, { x: 3.2, y: 3.5 }), // the beacon on the cab roof
  part(box(.3, 2.2, .3), 0x444444, { x: 2, y: 2.2, z: -1.05 }), // the exhaust stack
  part(box(9, .4, 1.8), 0x333333, { x: -.2, y: .7 }),
  ...[-4.7, 2.2].flatMap(x => [part(box(.1, .8, .7), BLACK, { x, y: .3, z: 1.1 }), part(box(.1, .8, .7), BLACK, { x, y: .3, z: -1.1 })]), // mudflaps
  ...wheels([3.4, -2.6, -4], 1.1, .6, .55),
  ...(rust ? rustCab : []),
])
const bedGeo = ([body, rim, rib], rust) => merge([
  part(box(6, 2.6, 2.7), body, { x: 3 }), part(box(6.2, .3, 2.9), rim, { x: 3, y: 2.6 }),
  part(box(.3, 1.4, 2.7), body, { x: 6.1, y: 2.6 }), // the cab guard over the front
  ...[1, 2.6, 4.2].flatMap(x => [part(box(.18, 2.4, .1), rib, { x, y: .1, z: 1.37 }), part(box(.18, 2.4, .1), rib, { x, y: .1, z: -1.37 })]),
  ...(rust ? rustBed : []),
])
const PAINT = {
  ifk: { cab: dumperGeo(0x2a66b8), bed: bedGeo([0x2f6fbf, 0x1d4f8f, 0x24589e]) },
  jok: { cab: dumperGeo(0xb8322a, true), bed: bedGeo([0xa82c24, 0x6e1c17, 0x8a241d], true) },
}
// the load: a heap of crushed rock that shows over the sides
const loadGeo = merge([part(box(5.6, .4, 2.3), 0x8f7a5a, { x: 3, y: 2.5 }), part(cone(1.6, 1.1, 7), 0x9a8566, { x: 3, y: 2.85, sx: 1.6, sz: .7 })])
const dumperLamps = lamps(4.75, -4.65, .85, 1.1)
// stickers: badges painted here in the clubs' colours (not their real logos). IFK: a red and blue shield on white;
// Jokerit: a round black badge with a red rim and a jester's cap, the jokers being the club's name
const STICKERS = {}
function badge(k) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256
  const g = cv.getContext('2d')
  const round = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r) }
  if (k === 'ifk') {
    g.fillStyle = '#f6f4ee'; round(6, 6, 500, 244, 28); g.fill()
    g.lineWidth = 10; g.strokeStyle = '#1d4f9a'; g.stroke()
    // the shield: blue, a white diagonal band and a red field below it
    const shield = () => { g.beginPath(); g.moveTo(40, 40); g.lineTo(196, 40); g.lineTo(196, 130); g.quadraticCurveTo(196, 200, 118, 226); g.quadraticCurveTo(40, 200, 40, 130); g.closePath() }
    shield(); g.fillStyle = '#1d4f9a'; g.fill()
    g.save(); shield(); g.clip()
    g.fillStyle = '#c8312a'; g.beginPath(); g.moveTo(40, 226); g.lineTo(40, 150); g.lineTo(196, 80); g.lineTo(196, 226); g.fill()
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(40, 132); g.lineTo(196, 62); g.lineTo(196, 92); g.lineTo(40, 162); g.fill()
    g.restore()
    shield(); g.lineWidth = 8; g.strokeStyle = '#f2c230'; g.stroke()
    g.fillStyle = '#f2c230'; g.font = '800 40px Rubik, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('★', 118, 90)
    g.fillStyle = '#1d4f9a'; g.font = '900 120px Rubik, sans-serif'; g.textAlign = 'center'; g.fillText('IFK', 352, 112)
    g.fillStyle = '#c8312a'; g.font = '700 30px Rubik, sans-serif'; g.fillText('HELSINGFORS', 352, 196)
  } else {
    g.fillStyle = '#121212'; round(6, 6, 500, 244, 28); g.fill()
    g.lineWidth = 10; g.strokeStyle = '#d63f2e'; g.stroke()
    // the badge: a red ring, a black disc, a jester's cap with three points and bells
    g.fillStyle = '#d63f2e'; g.beginPath(); g.arc(128, 128, 104, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#121212'; g.beginPath(); g.arc(128, 128, 86, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#f4f4f2'; g.fillRect(70, 150, 116, 26)
    const point = (x1, tx, ty, x2, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x1, 152); g.quadraticCurveTo((x1 + tx) / 2, ty + 40, tx, ty); g.quadraticCurveTo((x2 + tx) / 2, ty + 50, x2, 152); g.fill() }
    point(72, 58, 72, 118, '#d63f2e'); point(104, 128, 54, 152, '#f4f4f2'); point(138, 198, 72, 184, '#d63f2e')
    g.fillStyle = '#f2c230'; for (const [x, y] of [[58, 72], [128, 54], [198, 72]]) { g.beginPath(); g.arc(x, y, 10, 0, Math.PI * 2); g.fill() }
    g.fillStyle = '#f4f4f2'; g.font = '800 76px Rubik, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('JOKERIT', 362, 112)
    g.fillStyle = '#d63f2e'; g.font = '700 28px Rubik, sans-serif'; g.fillText('HELSINKI', 362, 186)
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}
const sticker = k => STICKERS[k] ??= new THREE.MeshStandardMaterial({ roughness: .6, map: badge(k) })
MODELS.dumper = () => {
  const g = vehicle(PAINT.ifk.cab, dumperLamps), plane = new THREE.PlaneGeometry(3.4, 1.7), body = g.children[0]
  const bed = new THREE.Group(); bed.position.set(-4.6, 1.1, 0); g.add(bed)
  const bedMesh = mesh(PAINT.ifk.bed, MAT.vcShiny); bed.add(bedMesh)
  const load = mesh(loadGeo, MAT.vc); bed.add(load)
  const sides = [1, -1].map(sd => { const m = new THREE.Mesh(plane, sticker('ifk')); m.position.set(3, 1.3, sd * 1.43); if (sd < 0) m.rotation.y = Math.PI; bed.add(m); return m })
  g.userData.setSponsor = jok => {
    const k = jok ? 'jok' : 'ifk'
    sides.forEach(m => { m.material = sticker(k) }); body.geometry = PAINT[k].cab; bedMesh.geometry = PAINT[k].bed; g.userData.jokerit = !!jok
  }
  g.userData.bed = bed; g.userData.load = load
  return g
}

const busGeo = merge([
  part(box(10.4, 2.6, 2.6), 0x2f6fb3, { y: .55 }),
  part(box(10.42, 1.1, 2.62), GLASS, { y: 1.9 }),
  part(box(10.4, .35, 2.6), 0xf4f4f2, { y: 3.1 }),
  part(box(.12, 1.7, 2.3), GLASS, { x: 5.2, y: 1.4 }),
  part(box(.12, .4, 1.6), 0xffb02e, { x: 5.22, y: 2.85 }),
  part(box(6, .25, 1.8), 0xd9dcde, { x: -1, y: 3.4 }),
  ...wheels([3.4, -3.2], 1.2, .55, .5),
])
MODELS.buss = () => vehicle(busGeo, lamps(5.25, -5.25, .95, .95))

function trainCarGeo(front) {
  const parts = [
    part(box(12.6, 3.3, 3.1), 0xf4f4f2, { y: .75 }),
    part(box(12.62, 1.1, 3.12), 0x24313a, { y: 2.2 }),
    part(box(12.62, .5, 3.12), 0xd63f2e, { y: 1.25 }),
    part(box(12.2, .5, 2.8), 0x9ba2a6, { y: 4.05 }),
    part(box(2.4, .7, 2.6), 0x333333, { x: 4.4, y: .1 }), part(box(2.4, .7, 2.6), 0x333333, { x: -4.4, y: .1 }),
  ]
  if (front) {
    parts.push(part(box(1.8, 2.6, 3.0), 0xf4f4f2, { x: 7, y: .75, sy: 1 }))
    parts.push(part(box(1.2, 1.2, 2.6), 0x24313a, { x: 7.1, y: 2.5, rz: -.5 }))
    parts.push(part(box(1.82, .5, 3.02), 0xd63f2e, { x: 7, y: 1.25 }))
    parts.push(part(box(.2, 1.4, .2), 0x444444, { x: 1, y: 4.3, rz: .6 }), part(box(.2, 1.4, .2), 0x444444, { x: 1.6, y: 4.3, rz: -.6 }), part(box(.3, .1, 2), 0x444444, { x: 1.3, y: 4.9 }))
  }
  return merge(parts)
}
const locoGeo = trainCarGeo(true), midGeo = trainCarGeo(false)
MODELS.tagCar = front => {
  const g = vehicle(front ? locoGeo : midGeo, front ? lamps(7.95, -6.35, 1, 1.1) : null)
  return g
}

// Neste's freight: a dark diesel loco and tank wagons
const freightLocoGeo = merge([
  part(box(12.6, 3.2, 3.1), 0x2b3a2f, { y: .75 }), part(box(4, 1.2, 3.12), 0x24313a, { x: 4.2, y: 2.4 }),
  part(box(12.62, .45, 3.12), 0xe4b45c, { y: 1.2 }), part(box(2.4, .7, 2.6), 0x333333, { x: 4.4, y: .1 }), part(box(2.4, .7, 2.6), 0x333333, { x: -4.4, y: .1 }),
])
const tankGeo = merge([
  part(box(12.4, .5, 2.6), 0x333333, { y: .55 }),
  part(new THREE.CylinderGeometry(1.45, 1.45, 11.6, 14).rotateZ(Math.PI / 2), 0x3b4a52, { y: 2.45 }),
  part(new THREE.CylinderGeometry(1.47, 1.47, 1.2, 14).rotateZ(Math.PI / 2), 0xe4b45c, { y: 2.45 }),
  part(cyl(.5, .5, .5, 8), 0x2a2f33, { y: 3.9 }),
  part(box(2.4, .7, 2.6), 0x333333, { x: 4.4, y: .1 }), part(box(2.4, .7, 2.6), 0x333333, { x: -4.4, y: .1 }),
])
MODELS.freight = loco => vehicle(loco ? freightLocoGeo : tankGeo, loco ? lamps(6.35, -6.35, 1, 1.1) : null)

// the cars on the roads, also parked at Kungsporten (towns.js)
export const carGeo = merge([
  part(box(4.2, .9, 1.9), 0xffffff, { y: .35 }),
  part(box(2.3, .75, 1.75), 0xffffff, { x: -.3, y: 1.25 }),
  part(box(2.35, .55, 1.78), 0x22303a, { x: -.3, y: 1.33 }),
  ...wheels([1.3, -1.3], .85, .42, .3),
])
const carLamps = lamps(2.12, -2.12, .65, .7)

// lift a centred x-axis piece more towards -x: 0 at x = +half, `lift` at x = -half
function shearUp(g, half, lift) {
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + (half - p.getX(i)) / (2 * half) * lift)
  g.computeVertexNormals(); return g
}
export function planeGeo() {
  const C = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg).rotateZ(Math.PI / 2) // centred, along x (rt at -x)
  return merge([
    part(C(1.5, 1.5, 17), 0xf6f7f8, { x: 0 }),                                   // fuselage x -8.5 .. 8.5
    part(new THREE.SphereGeometry(1.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2).scale(1.8, 1, 1), 0xf6f7f8, { x: 8.5 }),
    part(shearUp(C(.45, 1.5, 6), 3, .95), 0xf6f7f8, { x: -11.5, y: 0 }),            // tail tapers up and back, flush with the fuselage
    part(box(15.5, .45, .1), 0x2f6fb3, { x: 0, y: .05, z: 1.47 }), part(box(15.5, .45, .1), 0x2f6fb3, { x: 0, y: .05, z: -1.47 }),
    part(box(1.1, .32, 1.7), 0x23313a, { x: 9.7, y: .85 }),                      // cockpit windows sit in the nose
    part(box(4.2, .3, 22), 0xe9ecee, { x: .5, y: -.6 }),
    part(box(2.4, .25, 7), 0xe9ecee, { x: -13, y: .6 }),                      // tailplane on the tail cone
    part(new THREE.BoxGeometry(3.2, 4.6, .3).translate(0, 2.3, 0), 0x2f6fb3, { x: -11.9, y: .75, rz: .38 }), // fin swept back, rooted in the tail
    part(C(.65, .75, 3.2, 12), 0xb8bec2, { x: 2.4, y: -1.25, z: 4.6 }), part(C(.65, .75, 3.2, 12), 0xb8bec2, { x: 2.4, y: -1.25, z: -4.6 }),
    part(box(.5, .7, .3), 0xb8bec2, { x: 2.4, y: -.9, z: 4.6 }), part(box(.5, .7, .3), 0xb8bec2, { x: 2.4, y: -.9, z: -4.6 }),
    part(box(.6, 1.2, .5), 0x333333, { x: 6, y: -2.2 }), part(box(.8, 1.2, .5), 0x333333, { x: -.5, y: -2.2, z: 1.4 }), part(box(.8, 1.2, .5), 0x333333, { x: -.5, y: -2.2, z: -1.4 }),
  ])
}

// trapezoid speed profile: distance covered after time t over a leg of length D
function legTime(D, V, A) { const ta = V / A; return D > V * ta ? D / V + ta : 2 * Math.sqrt(D / A) }
function legPos(D, V, A, t) {
  const T = legTime(D, V, A), ta = Math.min(V / A, T / 2), vm = A * ta
  if (t <= 0) return 0
  if (t >= T) return D
  if (t < ta) return .5 * A * t * t
  if (t > T - ta) return D - .5 * A * (T - t) ** 2
  return .5 * A * ta * ta + vm * (t - ta)
}

const _p = [0, 0, 0], _q = [0, 0, 0]
// put obj between two points on a path at s±wb/2, offset sideways
export function poseOnPath(obj, path, s, off, wb, dir) {
  path.side(s - dir * wb / 2, off, _p); path.side(s + dir * wb / 2, off, _q)
  obj.position.set((_p[0] + _q[0]) / 2, (_p[1] + _q[1]) / 2, (_p[2] + _q[2]) / 2)
  const dx = _q[0] - _p[0], dy = _q[1] - _p[1], dz = _q[2] - _p[2]
  obj.rotation.set(0, -Math.atan2(dz, dx), Math.atan2(dy, Math.hypot(dx, dz)))
}

const GOLD = .6180339887
export function buildVehicles(L, scene, infra, rail, emit, hooks) {
  const root = new THREE.Group()
  scene.add(root)
  const all = [] // pickable { obj, kind }
  // blocked(x, z): has this spot turned to paperclips? A vehicle that gets there is stuck for good, knocked askew
  let blocked = null, calm = false
  const stuckAt = (o, v) => {
    if (v.stuck || !blocked?.(o.position.x, o.position.z)) return !!v.stuck
    v.stuck = true
    o.rotation.x += (Math.random() - .5) * .9; o.rotation.z += (Math.random() - .5) * .7; o.rotation.y += (Math.random() - .5) * 1.4
    if (!calm) emit.burst(o.position.x, o.position.y + 2, o.position.z, 10, { color: 0xffe08a, size: 1.2, life: .7, rise: 6, speed: 10, bright: true, alpha: 1 })
    return true
  }

  // ----- the E18 blockade: traffic queues up behind it -----
  // gate: { x, z } of the blockade while it stands, else null. Every vehicle keeps a clock of its own (tc):
  // a held vehicle's clock stops, and once the road is open it runs a little fast until it is back on time,
  // so the queue spreads out again without anyone overtaking anyone.
  let gate = null
  const gateS = new Map()
  const sOnPath = path => {
    if (!gate || !path.e18) return null
    const key = path.id ?? path
    if (!gateS.has(key)) {
      let bi = 0, bd = 1e9
      for (let i = 0; i < path.n; i++) { const d = Math.hypot(path.x[i] - gate.x, path.z[i] - gate.z); if (d < bd) { bd = d; bi = i } }
      gateS.set(key, bd < 14 ? path.s[bi] : null)
    }
    return gateS.get(key)
  }
  // items: { s, sN, dir } now and where they would go this frame; sets hold on those that must wait
  function queue(path, items, stop, gap) {
    const sB = sOnPath(path)
    if (sB == null) return
    for (const dir of [1, -1]) {
      const q = items.filter(it => it.dir === dir && (sB - it.s) * dir > -1 && (sB - it.s) * dir < 700).sort((a, b) => (sB - a.s) * dir - (sB - b.s) * dir)
      let min = stop
      for (const it of q) {
        const d = (sB - it.s) * dir, dN = (sB - it.sN) * dir
        // one that was already past the stop line when the tractors came drives on
        if (dN < min && d >= min - 1.5) it.hold = true
        min = Math.max(stop, (it.hold ? d : dN) + gap)
      }
    }
  }
  const catchUp = (tc, t, dt) => Math.min(t, tc + dt * (1 + clamp((t - tc) * .05, 0, .45)))

  // ----- road fleets that shuttle back and forth -----
  // back: a different way home (the trucks leave the E18 by an off-ramp); without it they drive back the same way
  function shuttle(kind, path, make, { speed, dwell, wb, max }, back = null) {
    const list = []
    let lastT = null
    const T = path.len / speed + dwell, T1 = back ? back.len / speed + dwell : T
    const A = .08
    const ease = u => u < A ? u * u / (2 * A) / (1 - A) : u > 1 - A ? 1 - (1 - u) ** 2 / (2 * A) / (1 - A) : (u - A / 2) / (1 - A)
    return {
      kind, list,
      set(n) {
        n = Math.min(n, max)
        while (list.length < n) {
          const i = list.length, obj = make(i)
          Object.assign(obj.userData, { kind, born: performance.now() / 1000 })
          root.add(obj); all.push(obj)
          list.push({ obj, off: ((i * GOLD) % 1) * (T + T1), leg: -1 })
        }
        while (list.length > n) { const v = list.pop(); root.remove(v.obj); all.splice(all.indexOf(v.obj), 1) }
      },
      update(t, still) {
        const dt = Math.max(0, t - (lastT ?? t)); lastT = t
        const sAt = (v, tc) => {
          const tau = still ? v.off : (tc + v.off) % (T + T1), leg = tau < T ? 0 : 1, tl = leg ? tau - T : tau, TL = leg ? T1 : T
          const u = ease(clamp((tl - dwell) / (TL - dwell), 0, 1))
          if (back) return leg ? { s: u * back.len, dir: 1, leg, P: back } : { s: u * path.len, dir: 1, leg, P: path }
          return { s: leg ? (1 - u) * path.len : u * path.len, dir: leg ? -1 : 1, leg, P: path }
        }
        const items = []
        for (const v of list) {
          if (v.stuck) continue
          v.tc ??= t
          const tcN = catchUp(v.tc, t, dt), a = sAt(v, v.tc), b = sAt(v, tcN)
          items.push({ v, tcN, s: a.s, sN: a.P === b.P ? b.s : a.s, dir: a.dir, P: a.P, hold: false })
        }
        if (gate && !still) for (const P of back ? [path, back] : [path]) queue(P, items.filter(it => it.P === P), 16, wb + 4)
        for (const it of items) {
          const v = it.v
          if (!it.hold) v.tc = it.tcN
          const { s, dir, leg, P } = sAt(v, v.tc)
          poseOnPath(v.obj, P, s, P.laneAt(s) * dir, wb, dir)
          const age = t - v.obj.userData.born
          v.obj.scale.setScalar(age < .6 ? smooth(0, .6, age) : 1)
          if (stuckAt(v.obj, v)) continue
          if (v.leg !== -1 && v.leg !== leg && !still) hooks.onTrip(kind, v.obj.position)
          v.leg = leg
        }
      },
    }
  }
  // ----- a fleet that goes somewhere different every trip -----
  // paths: { name: Path } that all start at the same place (home). Each vehicle drives out along one, turns round at
  // the end (a loop over the verge), tips its load, drives back, loads up and picks another at random. It slows down near
  // either end, on bends and behind another one. coffee: one path per parking bay at Biltema; in 'break' mode each
  // drives there (turning back to where its way branches off if it must) and parks, and back to work afterwards.
  // onHome(v): called each time one is home.
  const TURN = 2.4, TIP = 3, LOADING = 1.6, GAP = 10
  function roam(kind, paths, make, { speed, dwell, wb, max, onHome, coffee = [] }) {
    const list = [], all_ = Object.values(paths)
    let jobP = null, jobT = 0, mode = 'work'
    const pick = () => jobP || all_[Math.floor(Math.random() * all_.length)]
    // how far two paths from home run together
    const shared = new Map()
    const prefix = (P, Q) => {
      if (P === Q) return P.len
      let m = shared.get(P); if (!m) shared.set(P, m = new Map())
      if (!m.has(Q)) {
        let s = 0
        for (let i = 0; i < Q.n && Q.s[i] <= P.len; i++) { P.at(Q.s[i], _p); if (Math.hypot(_p[0] - Q.x[i], _p[2] - Q.z[i]) > 2.5) break; s = Q.s[i] }
        m.set(Q, s)
      }
      return m.get(Q)
    }
    const dummy = new THREE.Object3D(); dummy.rotation.order = 'YZX'
    const target = (P, s, dir) => { poseOnPath(dummy, P, s, P.laneAt(s) * dir, wb, dir); return dummy }
    const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))
    // a turn: from where it is now to (P2, s2, dir2), driving a loop beyond the end (back: reversing out of a bay)
    function turn(v, P2, s2, dir2, back = false) {
      if (v.fresh) { v.P = P2; v.s = s2; v.dir = dir2; return } // not on the map yet: no turn to show
      const o = v.obj, B = target(P2, s2, dir2)
      const A = { x: o.position.x, y: o.position.y, z: o.position.z, yaw: o.rotation.y }
      const lx = -Math.sin(A.yaw), lz = -Math.cos(A.yaw) // the truck's left
      let d = wrap(B.rotation.y - A.yaw)
      const left = (B.position.x - A.x) * lx + (B.position.z - A.z) * lz >= 0
      if (Math.abs(d) > 2.6) d = left ? Math.abs(d) : -Math.abs(d) // a U-turn: round towards the other lane
      v.turn = { A, B: { x: B.position.x, y: B.position.y, z: B.position.z, yaw: A.yaw + d, pitch: B.rotation.z }, t: 0, bulge: (back ? -5 : 4) * Math.abs(d) / Math.PI }
      v.P = P2; v.s = s2; v.dir = dir2
    }
    // send v along Q: straight on if it is on the part Q shares with its path, else back to where Q branches off
    function reroute(v, Q) {
      const sh = prefix(v.P, Q)
      v.parked = false; v.wait = 0; v.pending = null
      if (v.tip) { v.tip = false; v.obj.userData.bed.rotation.z = 0 }
      if (v.s <= sh + .5) { if (v.dir > 0) v.P = Q; else turn(v, Q, v.s, 1) }
      else { v.pending = Q; if (v.dir > 0) turn(v, v.P, v.s, -1, !!v.P.coffee) }
    }
    const bay = v => coffee.find(Q => !list.some(u => u !== v && (u.P === Q || u.pending === Q))) || coffee[0]
    return {
      kind, list,
      // job(P, secs): every trip goes along P for that long (a building site), then back to random ones
      job(P, secs) { jobP = P; jobT = secs },
      // back to work: one at a time out of the car park, the bay nearest the road first
      mode(m) { if (m === 'work' && mode === 'break') for (const v of list) v.leave = v.parked ? coffee.indexOf(v.P) * 2.5 : 0; mode = m },
      set(n) {
        n = Math.min(n, max)
        while (list.length < n) {
          const obj = make(), P = pick()
          Object.assign(obj.userData, { kind, born: performance.now() / 1000 })
          root.add(obj); all.push(obj)
          list.push({ obj, P, s: Math.random() * P.len, dir: Math.random() < .5 ? 1 : -1, wait: 0, fresh: true })
        }
        while (list.length > n) { const v = list.pop(); root.remove(v.obj); all.splice(all.indexOf(v.obj), 1) }
      },
      update(t, still, dt) {
        if (jobP && !still && (jobT -= dt) <= 0) jobP = null
        const k = 1 - Math.exp(-dt * 10)
        list.forEach(v => {
          if (v.stuck) return
          const o = v.obj, ud = o.userData
          const age = t - ud.born
          o.scale.setScalar(age < .6 ? smooth(0, .6, age) : 1)
          if (!still && mode !== 'tired') {
            // where to: coffee in the break, back to work after it
            if (!v.turn) {
              if (mode === 'break' && !v.P.coffee && !v.pending?.coffee && coffee.length) reroute(v, bay(v))
              else if (mode === 'work' && (v.P.coffee || v.pending?.coffee) && !((v.leave -= dt) > 0)) reroute(v, pick())
            }
            if (v.turn) { if ((v.turn.t += dt) >= TURN) v.turn = null }
            else if (v.wait > 0) {
              v.wait -= dt
              if (v.tip) {
                const f = 1 - v.wait / TIP
                ud.bed.rotation.z = Math.sin(Math.PI * clamp(f, 0, 1)) * .8
                if (f > .4 && ud.load.visible) {
                  ud.load.visible = false
                  const bx = o.position.x - Math.cos(o.rotation.y) * 6, bz = o.position.z + Math.sin(o.rotation.y) * 6
                  if (!calm) emit.burst(bx, o.position.y + 1, bz, 14, { color: 0x9a8a6a, size: 1.6, grow: 3, life: 1.1, rise: 3, speed: 6, alpha: .85 })
                }
                if (v.wait <= 0) { v.tip = false; ud.bed.rotation.z = 0 }
              } else if (v.wait < LOADING / 2) ud.load.visible = true
            } else if (!v.parked) {
              const P = v.P, ends = Math.min(v.s, P.len - v.s)
              // slower on bends: how much the road turns over the next 12 units
              const d0 = P.dir(v.s, 3, _d0), d1 = P.dir(v.s + v.dir * 12, 3, _d1)
              const bend = Math.acos(clamp(d0[0] * d1[0] + d0[1] * d1[1], -1, 1))
              // and behind another truck going the same way
              const fx = Math.cos(o.rotation.y), fz = -Math.sin(o.rotation.y)
              let follow = 1
              for (const u of list) {
                if (u === v || u.parked) continue
                const dx = u.obj.position.x - o.position.x, dz = u.obj.position.z - o.position.z
                const along = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx)
                if (along > 0 && along < GAP + 8 && lat < 2.4 && Math.cos(u.obj.rotation.y - o.rotation.y) > .3) follow = Math.min(follow, clamp((along - GAP) / 8, 0, 1))
              }
              const hurry = mode === 'break' || P.coffee ? 1.8 : 1
              v.s += v.dir * speed * hurry * dt * clamp(ends / 14, .3, 1) * clamp(1 - bend * .45, .4, 1) * follow
              if (v.pending && v.dir < 0 && v.s <= prefix(P, v.pending)) { v.P = v.pending; v.pending = null; v.dir = 1 }
              else if (v.dir > 0 && v.s >= P.len) {
                v.s = P.len
                if (P.coffee) v.parked = true
                else { hooks.onTrip(kind, o.position); turn(v, P, P.len, -1); v.wait = ud.load.visible ? TIP : dwell * .3; v.tip = ud.load.visible }
              } else if (v.dir < 0 && v.s <= 0) {
                const Q = v.pending || pick(); v.pending = null
                onHome?.(v); turn(v, Q, 0, 1); v.wait = LOADING; v.tip = false
              }
            }
          }
          // the pose: along a turn, else easing towards its place on the path
          const tn = v.turn
          if (tn) {
            const f = smooth(0, 1, tn.t / TURN), c = Math.cos(Math.PI * f), sn = Math.sin(Math.PI * f)
            const mx = (tn.A.x + tn.B.x) / 2, mz = (tn.A.z + tn.B.z) / 2
            const fx = Math.cos(tn.A.yaw), fz = -Math.sin(tn.A.yaw)
            const x = mx + (tn.A.x - mx) * c + fx * sn * tn.bulge, z = mz + (tn.A.z - mz) * c + fz * sn * tn.bulge
            o.position.set(x, Math.max(lerp(tn.A.y, tn.B.y, f), L.height(x, z) + .1), z)
            o.rotation.set(0, tn.A.yaw + (tn.B.yaw - tn.A.yaw) * f, 0)
          } else {
            const T = target(v.P, v.s, v.dir)
            if (v.fresh) { o.position.copy(T.position); o.rotation.copy(T.rotation); v.fresh = false }
            else {
              o.position.lerp(T.position, k)
              o.rotation.set(0, o.rotation.y + wrap(T.rotation.y - o.rotation.y) * k, lerp(o.rotation.z, T.rotation.z, k))
            }
          }
          stuckAt(o, v)
        })
      },
    }
  }
  const _d0 = [0, 0], _d1 = [0, 0]
  // a fleet with no route on this map (Lovisa has no depot, Box Schakt or bus line): never drives
  const idle = kind => ({ kind, list: [], set() {}, update() {}, job() {}, mode() {} })
  const trucks = infra.routes.lastbil ? shuttle('lastbil', infra.routes.lastbil, i => MODELS.lastbil(i), { speed: 24, dwell: 3, wb: 7, max: 14 }, infra.routes.lastbilHem) : idle('lastbil')
  // Box Schakt's dump trucks. jok: which of them (by purchase order) carry Jokerit's sticker; once Jokerit is bankrupt
  // (bust) they keep it until they are next back at the yard. destroy(i): Pedro sabotages truck i: it leaves the fleet
  // at once (game.js has already taken it off the count, and moved the later ones up), burns where it stands for
  // WRECK seconds and is gone.
  let jokBust = false
  const WRECK = 14, wrecks = []
  const dumpers = infra.routes.dumpers ? roam('dumper', infra.routes.dumpers, () => MODELS.dumper(), {
    speed: 20, dwell: 5, wb: 6, max: 8, coffee: infra.routes.coffee,
    // back at the yard: Jokerit's sticker comes off once the club is gone
    onHome(v) { if (jokBust && v.obj.userData.jokerit) v.obj.userData.setSponsor(false) },
  }) : idle('dumper')
  dumpers.sponsors = (jok, bust) => {
    jokBust = !!bust
    dumpers.list.forEach((v, i) => {
      const ud = v.obj.userData
      if (!v.sponsored) { v.sponsored = true; ud.setSponsor(jok.includes(i) && !bust) }
      else if (!bust && jok.includes(i) && !ud.jokerit) ud.setSponsor(true)
    })
  }
  const charred = new THREE.MeshStandardMaterial({ color: 0x2a2624, roughness: 1 })
  dumpers.destroy = i => {
    const v = dumpers.list[i]
    if (!v) return null
    dumpers.list.splice(i, 1); all.splice(all.indexOf(v.obj), 1)
    const o = v.obj
    // pushed onto the verge, out of the other trucks' way
    o.position.x += Math.sin(o.rotation.y) * 6; o.position.z += Math.cos(o.rotation.y) * 6; o.position.y -= .3
    const { x, y, z } = o.position
    o.traverse(m => { if (m.isMesh) m.material = charred })
    o.rotation.z += .12
    emit.burst(x, y + 2, z, 26, { color: 0xff8a2a, size: 2.4, grow: 5, life: 1.2, rise: 8, speed: 12, bright: true, alpha: 1 })
    const fire = emit.add({ x, y: y + 3, z, rate: 10, size: 2, grow: 3, life: .9, color: 0xff9a3a, rise: 6, drift: 1, alpha: .9, bright: true, on: true })
    const smoke = emit.add({ x, y: y + 4, z, rate: 6, size: 3, grow: 12, life: 3.5, color: 0x3a3532, rise: 5, drift: 2, alpha: .6, on: true })
    wrecks.push({ o, fire, smoke, t: 0 })
    return o.position
  }
  const updateWrecks = dt => {
    for (let k = wrecks.length - 1; k >= 0; k--) {
      const w = wrecks[k]
      w.t += dt
      if (w.t > WRECK * .6) w.fire.on = false
      if (w.t > WRECK) { emit.remove(w.fire); emit.remove(w.smoke); root.remove(w.o); wrecks.splice(k, 1) }
    }
  }
  const buses = infra.routes.buss ? shuttle('buss', infra.routes.buss, () => MODELS.buss(), { speed: 20, dwell: 4, wb: 6.6, max: 8 }) : idle('buss')

  // ----- tractors working the fields around Tjusterby (or round the map's home) -----
  const [hx0, hz0] = L.map.home
  const fields = L.fields.filter(f => f.w > 28 && f.d > 20).sort((a, b) => Math.hypot(a.x - hx0, a.z - hz0) - Math.hypot(b.x - hx0, b.z - hz0))
  const tractors = []
  let turbo = false
  const tractorFleet = {
    set(n) {
      n = Math.min(n, 18, fields.length)
      while (tractors.length < n) {
        const i = tractors.length, f = fields[i], obj = MODELS.traktor()
        obj.userData = { kind: 'traktor', born: performance.now() / 1000 }
        root.add(obj); all.push(obj)
        const a = f.w / 2 - 5, b = f.d / 2 - 4
        tractors.push({ obj, f, a, b, w: 3.2 / Math.sqrt((a * a + b * b) / 2), ph: i * 1.7, puff: 0 })
      }
      while (tractors.length > n) { const v = tractors.pop(); root.remove(v.obj); all.splice(all.indexOf(v.obj), 1) }
    },
    update(t, still, dt) {
      for (const v of tractors) {
        if (v.stuck) continue
        const th = v.ph + (still ? 0 : t * v.w), c = Math.cos(v.f.a), s = Math.sin(v.f.a)
        const u = Math.cos(th) * v.a, w = Math.sin(th) * v.b, du = -Math.sin(th) * v.a, dw = Math.cos(th) * v.b
        const x = v.f.x + u * c - w * s, z = v.f.z + u * s + w * c, dx = du * c - dw * s, dz = du * s + dw * c
        const l = Math.hypot(dx, dz), fx = dx / l * 1.6, fz = dz / l * 1.6
        const yf = L.height(x + fx, z + fz), yr = L.height(x - fx, z - fz)
        v.obj.position.set(x, (yf + yr) / 2, z)
        v.obj.rotation.set(0, -Math.atan2(dz, dx), Math.atan2(yf - yr, 3.2))
        if (stuckAt(v.obj, v)) continue
        const age = t - v.obj.userData.born
        v.obj.scale.setScalar(age < .6 ? smooth(0, .6, age) : 1)
        if (!still && (v.puff -= dt) < 0) {
          v.puff = turbo ? .25 : .9
          emit.puff(x + fx * .8, v.obj.position.y + 4.2, z + fz * .8, { size: turbo ? 2.4 : 1.4, grow: 5, life: 1.6, color: turbo ? 0x555555 : 0x9a9a9a, rise: 3 })
        }
      }
    },
    setTurbo(on) { turbo = on },
  }

  // ----- background traffic (instanced) -----
  const r = rng(99), cars = []
  // same speed for everyone on one lane, evenly spaced, so nobody drives through anybody
  infra.routes.cars.forEach((path, k) => {
    for (const dir of [1, -1]) {
      // the E18 (route 0) is busy, the rest get a car every 200 units or so
      const n = Math.ceil((k ? Math.max(2, path.len / 200) : 14) / 2), v = (k ? 15 : 26) + (dir > 0 ? 0 : 1.5), ph = r()
      for (let i = 0; i < n; i++) cars.push({ path, s0: ((i + ph + r() * .3) / n) * path.len, dir, v })
    }
  })
  // at night only the cars with k below the night's share drive (see updateCars)
  const rk = rng(101)
  for (const c of cars) c.k = rk()
  const carMesh = new THREE.InstancedMesh(carGeo, MAT.vcShiny, cars.length)
  const carLampF = new THREE.InstancedMesh(carLamps.front, MAT.lamp, cars.length)
  const carLampR = new THREE.InstancedMesh(carLamps.rear, MAT.red, cars.length)
  const palette = [0xc8312a, 0xf4f4f2, 0x2f6fb3, 0x1d1f21, 0x9aa3a8, 0xe4b45c, 0x3d7a4d, 0x7a2f5a, 0xdfe4e6]
  cars.forEach((c, i) => carMesh.setColorAt(i, new THREE.Color(r.pick(palette))))
  carMesh.castShadow = true
  // these move every frame: nothing else (the flood in Hammars) should touch their instances
  carMesh.userData.dynamic = carLampF.userData.dynamic = carLampR.userData.dynamic = true
  root.add(carMesh, carLampF, carLampR)
  const dummy = new THREE.Object3D(); dummy.rotation.order = 'YZX'
  // share: how many of the cars are out (1 by day, fewer at night). A car only comes or goes where nobody sees it:
  // at the end of its route, where it has shrunk to nothing, or where unseen(position) says so
  let carT = null
  function updateCars(t, share, still, unseen) {
    const dt = Math.max(0, t - (carT ?? t)); carT = t
    const sAt = (c, tc) => { const L0 = c.path.len; return (((c.s0 + c.dir * c.v * tc) % L0) + L0) % L0 }
    for (const c of cars) { c.tc ??= t; c.tcN = still ? 0 : catchUp(c.tc, t, dt); c.hold = false }
    if (gate && !still) {
      for (const path of infra.routes.cars) if (path.e18) {
        const items = cars.filter(c => c.path === path && c.on && !c.stuck).map(c => ({ c, s: sAt(c, c.tc), sN: sAt(c, c.tcN), dir: c.dir, hold: false }))
        queue(path, items, 15, 6.5)
        for (const it of items) it.c.hold = it.hold
      }
    }
    cars.forEach((c, i) => {
      if (c.stuck) return
      if (!c.hold) c.tc = still ? 0 : c.tcN
      const L0 = c.path.len, s = sAt(c, c.tc)
      poseOnPath(dummy, c.path, s, c.path.laneAt(s) * (c.dir > 0 ? 1 : -1), 2.6, c.dir)
      const size = smooth(0, 8, s) * smooth(0, 8, L0 - s)
      if (c.on !== (c.k < share) && (c.on === undefined || still || size < .15 || unseen?.(dummy.position))) c.on = c.k < share
      dummy.scale.setScalar(c.on ? size : 0)
      if (c.on) stuckAt(dummy, c)
      dummy.updateMatrix()
      carMesh.setMatrixAt(i, dummy.matrix); carLampF.setMatrixAt(i, dummy.matrix); carLampR.setMatrixAt(i, dummy.matrix)
    })
    carMesh.instanceMatrix.needsUpdate = carLampF.instanceMatrix.needsUpdate = carLampR.instanceMatrix.needsUpdate = true
  }

  // ----- trains on Östbanan -----
  const trains = []
  const CAR = 13.2, V = 38, ACC = 7, HID = 7
  let stops = [] // arc lengths of the platform centres: Borgå, and Tjusterby C once it exists
  let schedule = null
  function makeSchedule(nCars) {
    const P = rail.path, Lr = P.len, ps = rail.portalS, len = nCars * CAR
    const start = ps - HID - 1, end = Lr - ps + HID + len + 1
    const legs = [] // each { from, to, T } or { wait }
    const run = (a, b) => legs.push({ from: a, to: b, T: legTime(Math.abs(b - a), V, ACC) })
    const wait = (T, at, event) => legs.push({ wait: T, at, event })
    // eastbound, the front leads; arc length refers to the front of the train
    const east = stops.toSorted((a, b) => a - b)
    let at = start
    for (const s of east) { run(at, s + len / 2); wait(5, s + len / 2, 'station'); at = s + len / 2 }
    run(at, end)
    wait(2.5, end, 'east')
    // westbound
    const startW = Lr - start, endW = Lr - end
    at = startW
    for (const s of east.toReversed()) { run(at, s - len / 2); wait(5, s - len / 2, 'station'); at = s - len / 2 }
    run(at, endW)
    wait(2.5, endW, 'west')
    let T = 0
    for (const l of legs) { l.t0 = T; T += l.wait ?? l.T }
    return { legs, T, len, nCars, half: legs.length / 2 }
  }
  function trainState(tt) {
    const S = schedule, tau = ((tt % S.T) + S.T) % S.T
    for (let i = 0; i < S.legs.length; i++) {
      const l = S.legs[i]
      if (tau < l.t0 + (l.wait ?? l.T)) {
        const east = i < S.half
        if (l.wait !== undefined) return { s: l.at, east, leg: i }
        const d = legPos(Math.abs(l.to - l.from), V, ACC, tau - l.t0)
        return { s: l.from + Math.sign(l.to - l.from) * d, east, leg: i }
      }
    }
    return { s: 0, east: true, leg: 0 }
  }
  const trainFleet = {
    set(n, nCars = 3) {
      n = Math.min(n, 4)
      if (!schedule || schedule.nCars !== nCars) schedule = makeSchedule(nCars)
      while (trains.length < n) {
        const i = trains.length, cars = []
        for (let k = 0; k < nCars; k++) {
          const front = k === 0 || k === nCars - 1, o = MODELS.tagCar(front)
          if (k === nCars - 1) o.children.forEach(c => { c.rotation.y = Math.PI })
          o.userData = { kind: 'tag', train: i }
          root.add(o); all.push(o); cars.push(o)
        }
        trains.push({ cars, off: ((i * GOLD) % 1) * schedule.T, leg: -1 })
      }
      while (trains.length > n) { const tr = trains.pop(); tr.cars.forEach(o => { root.remove(o); all.splice(all.indexOf(o), 1) }) }
    },
    // Neste's contracts: the first n trains run as freight (a diesel loco and tank wagons) on the same timetable
    setFreight(n) {
      trains.forEach((tr, i) => {
        const f = i < n
        if (!!tr.freight === f) return
        tr.freight = f
        tr.cars.forEach((o, k) => {
          const front = k === 0 || k === tr.cars.length - 1
          o.children[0].geometry = f ? (k === 0 ? freightLocoGeo : tankGeo) : front ? locoGeo : midGeo
          o.userData.kind = f ? 'gods' : 'tag'
        })
      })
    },
    setStops(s) { if (s.join() === stops.join()) return; stops = s; if (schedule) schedule = makeSchedule(schedule.nCars) },
    update(t, still) {
      if (!schedule) return
      const P = rail.path, Lr = P.len, ps = rail.portalS
      for (const tr of trains) {
        if (tr.stuck) continue
        const st = trainState(still ? tr.off + 12 : t + tr.off)
        const dir = st.east ? 1 : -1, off = 2.4 * dir
        tr.cars.forEach((o, k) => {
          const sc = st.s - dir * (k + .5) * CAR
          o.visible = sc > ps - HID && sc < Lr - ps + HID
          if (o.visible) poseOnPath(o, P, sc, off, CAR * .68, dir)
        })
        // a train that runs into the paperclips derails: every car stays where it is, askew
        if (tr.cars.some(o => o.visible && blocked?.(o.position.x, o.position.z))) { tr.stuck = true; tr.cars.forEach(o => { if (o.visible) stuckAt(o, { stuck: false }) || (o.rotation.y += (Math.random() - .5) * .6) }); continue }
        if (tr.leg !== st.leg && tr.leg !== -1 && !still) {
          const l = schedule.legs[st.leg]
          if (l.wait !== undefined && l.event === 'station') hooks.onTrip('tag', tr.cars[1].position)
          else if (l.wait !== undefined) { const q = P.at(l.event === 'east' ? Lr - ps : ps); hooks.onTrip('tag', { x: q[0], y: q[1] + 6, z: q[2] }) }
        }
        tr.leg = st.leg
      }
    },
  }

  // ----- the plane -----
  let plane = null
  function buildPlaneRoute() {
    const g = L.airH + 2.3
    const R = (u, alt, v = 0) => { const [x, z] = fromRunway(u, v); return [x, g + alt, z] }
    const W = (x, alt, z) => [x, g + alt, z]
    // [point, speed]
    const K = [
      [R(-86, 0), 3], [R(-60, 0), 14], [R(0, 0), 34], [R(40, 0), 42], [R(90, 6), 46], [R(170, 22), 48],
      [W(500, 50, 70), 50], [W(660, 66, 220), 52], [W(720, 74, 420), 54], [W(600, 72, 650), 54], [W(380, 70, 760), 54],
      [W(140, 66, 700), 54], [W(-20, 60, 520), 52], [W(-90, 54, 260), 50], [R(-330, 44), 46], [R(-230, 26), 40], [R(-150, 10), 36],
      [R(-95, 1.5), 32], [R(-70, 0), 28], [R(-20, 0), 16], [R(30, 0), 8], [R(52, 0, -6), 6], [R(46, 0, -18), 6],
      [R(20, 0, -24), 7], [R(-60, 0, -24), 7], [R(-88, 0, -18), 5], [R(-96, 0, -6), 4],
    ].map(k => Array.isArray(k[0]) ? k : [k, 50])
    const curve = new THREE.CatmullRomCurve3(K.map(([p]) => new THREE.Vector3(...p)), true, 'centripetal')
    const N = 3000, pts = curve.getSpacedPoints(N)
    // speed per sample: from the nearest control point, smoothed
    const ctrlIdx = K.map(([p]) => { let bi = 0, bd = 1e18; pts.forEach((q, i) => { const d = q.distanceToSquared(new THREE.Vector3(...p)); if (d < bd) { bd = d; bi = i } }); return bi })
    const spd = new Float32Array(N + 1)
    for (let c = 0; c < K.length; c++) {
      const i0 = ctrlIdx[c], i1 = c + 1 < K.length ? ctrlIdx[c + 1] : N, v0 = K[c][1], v1 = K[(c + 1) % K.length][1]
      for (let i = i0; i <= i1 && i <= N; i++) spd[i] = lerp(v0, v1, i1 > i0 ? (i - i0) / (i1 - i0) : 0)
    }
    const time = new Float32Array(N + 1)
    for (let i = 1; i <= N; i++) time[i] = time[i - 1] + pts[i].distanceTo(pts[i - 1]) / Math.max(2, (spd[i] + spd[i - 1]) / 2)
    return { pts, time, T: time[N] + 3, N }
  }
  const planeFleet = {
    show(on) {
      if (on && !plane) {
        const obj = vehicle(planeGeo(), null)
        obj.userData = { kind: 'flyg' }
        const strobe = new THREE.Mesh(new THREE.SphereGeometry(.4, 6, 4), MAT.red)
        strobe.position.set(-14, 6, 0)
        obj.add(strobe)
        root.add(obj); all.push(obj)
        plane = { obj, route: buildPlaneRoute(), yaw: 0, t0: null }
      }
      if (!on && plane) { root.remove(plane.obj); all.splice(all.indexOf(plane.obj), 1); plane = null }
    },
    // seconds since the start of the current take-off roll
    update(t, still) {
      if (!plane) return
      const R = plane.route
      if (plane.t0 === null) plane.t0 = t
      let tau = still ? R.time[Math.floor(R.N * .3)] : (t - plane.t0) % R.T
      tau = Math.min(tau, R.time[R.N])
      let lo = 0, hi = R.N
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (R.time[m] <= tau) lo = m; else hi = m }
      const a = R.pts[lo], b = R.pts[Math.min(R.N, lo + 1)], f = (tau - R.time[lo]) / Math.max(1e-6, R.time[hi] - R.time[lo])
      plane.obj.position.lerpVectors(a, b, clamp(f, 0, 1))
      const c = R.pts[Math.min(R.N, lo + 8)], d = R.pts[Math.max(0, lo - 8)]
      const dx = c.x - d.x, dy = c.y - d.y, dz = c.z - d.z
      const yaw = -Math.atan2(dz, dx)
      let dyaw = yaw - plane.yaw
      while (dyaw > Math.PI) dyaw -= Math.PI * 2
      while (dyaw < -Math.PI) dyaw += Math.PI * 2
      plane.yaw = yaw
      const air = plane.obj.position.y - (L.airH + 2.3) > 1
      plane.bank = lerp(plane.bank || 0, air ? clamp(-dyaw * 22, -.6, .6) : 0, .08)
      plane.obj.rotation.set(plane.bank, yaw, Math.atan2(dy, Math.hypot(dx, dz)))
    },
    get obj() { return plane?.obj },
  }

  // ----- the gravel run to Hax (go): one dump truck out along routes.hax and back in `dur` seconds, bouncing on the
  // unpaved Hax road; break(): it breaks down where it is, smokes, and is towed away (hidden) after BROKEN seconds
  const BROKEN = 20
  const hx = { obj: null, P: infra.routes.hax, t0: 0, dur: 0, broke: 0, smoke: null, paved: false }
  // where it breaks down: well along the Hax road itself, whatever the clock says
  const brokeS = hx.P ? (() => { const i = hx.P.ids.indexOf('r12'), s0 = i < 0 ? 0 : hx.P.s[i]; return s0 + (hx.P.len - s0) * .6 })() : 0
  const hax = {
    go(dur) {
      if (!hx.P) return
      if (!hx.obj) {
        hx.obj = MODELS.dumper(); hx.obj.userData.setSponsor?.(false)
        Object.assign(hx.obj.userData, { kind: 'dumper', born: -10 })
        root.add(hx.obj); all.push(hx.obj)
      }
      if (hx.smoke) { emit.remove(hx.smoke); hx.smoke = null }
      hx.obj.visible = true; hx.t0 = performance.now() / 1000; hx.dur = dur; hx.broke = 0
    },
    break() {
      if (!hx.obj?.visible || hx.broke) return null
      hx.broke = BROKEN
      poseOnPath(hx.obj, hx.P, brokeS, hx.P.laneAt(brokeS), 6, 1)
      const { x, y, z } = hx.obj.position
      emit.burst(x, y + 1, z, 16, { color: 0x6a6158, size: 2, grow: 4, life: 1, rise: 4, speed: 8, alpha: .8 })
      hx.smoke = emit.add({ x, y: y + 3, z, rate: 5, size: 2.4, grow: 9, life: 3, color: 0x57524c, rise: 4, drift: 1.5, alpha: .55, on: true })
      hx.obj.rotation.z += .14; hx.obj.position.y -= .35
      return hx.obj.position
    },
    pave(on) { hx.paved = !!on },
    update(t, dt, still) {
      const o = hx.obj
      if (!o?.visible) return
      if (hx.broke) {
        if (!still && (hx.broke -= dt) <= 0) { emit.remove(hx.smoke); hx.smoke = null; o.visible = false; hx.broke = 0; hx.dur = 0 }
        return
      }
      // timed by the clock, like the job itself in game.js, so a slow frame rate doesn't leave it behind
      const tt = performance.now() / 1000 - hx.t0
      if (tt >= hx.dur) { o.visible = false; hx.dur = 0; return }
      const half = hx.dur / 2, out = tt < half, u = out ? tt / half : (tt - half) / half
      const s = hx.P.len * (out ? smooth(0, 1, u) : 1 - smooth(0, 1, u)), dir = out ? 1 : -1
      poseOnPath(o, hx.P, s, hx.P.laneAt(s) * dir, 6, dir)
      // the potholes
      if (!hx.paved && hx.P.ids[hx.P.index(s)] === 'r12') {
        o.position.y += Math.abs(Math.sin(t * 14)) * .4
        o.rotation.z += Math.sin(t * 9) * .08; o.rotation.x += Math.sin(t * 11.5) * .05
      }
    },
  }

  return {
    all, trucks, buses, dumpers, hax, tractors: tractorFleet, trains: trainFleet, plane: planeFleet,
    // blocked(x, z): where vehicles get stuck (the paperclip front), or null
    // night: 0 by day, 1 at night; it thins out the background traffic (unseen: see updateCars)
    update(t, dt, still, blockedAt = null, night = 0, unseen = null) {
      blocked = blockedAt; calm = still
      trucks.update(t, still); buses.update(t, still); dumpers.update(t, still, dt); hax.update(t, dt, still); updateWrecks(dt); tractorFleet.update(t, still, dt); trainFleet.update(t, still)
      updateCars(still ? 0 : t, lerp(1, .3, night), still, unseen); planeFleet.update(t, still)
    },
    // the E18 blockade: { x, z } while it stands, null when the road is open
    setGate(g) {
      if (g && gate && g.x === gate.x && g.z === gate.z) return
      gate = g; gateS.clear()
    },
    // a new game: everything drives again
    unstick() {
      for (const v of [...trucks.list, ...buses.list, ...dumpers.list, ...tractors, ...cars, ...trains]) v.stuck = false
    },
  }
}
