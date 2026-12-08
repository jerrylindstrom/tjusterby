// Things that appear as the game goes on: data centres, the airport, Tjusterby C, the depot,
// the hockey rink, the swimming hall, bus stops, protesters, sausage parties, envelopes, golden bales.
import * as THREE from 'three'
import { AIR, KREPPELBY } from '../data.js'
import { rng, clamp, smooth, lerp } from './geo.js'
import { part, merge, box, cyl, cone, gable, MAT, mesh, instanced, signMesh, signTexture, twoSided, NIGHT_MATS } from './kit.js'
import { DC_SPOTS, SITES, fromRunway } from './land.js'
import { planeGeo, MODELS } from './vehicles.js'

const easeOutBack = t => { const c = 1.7; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2 }

// a thing that rises out of the ground when built
function riser(obj, dur = 2.2) {
  obj.userData.rise = { t: 0, dur }
  obj.scale.set(1, .001, 1)
  return obj
}
function updateRisers(list, dt) {
  for (const o of list) {
    const r = o.userData.rise
    if (!r || r.t >= r.dur) continue
    r.t = Math.min(r.dur, r.t + dt)
    const k = r.t / r.dur
    o.scale.set(1, Math.max(.001, easeOutBack(k)), 1)
  }
}

// ---------- data centre ----------
const ledMat2 = new THREE.MeshStandardMaterial({ color: 0x0f2030, emissive: 0x59b8ff, emissiveIntensity: 1.5 })
// GOOGOL on the side of every data centre: letters that stand a little out from the wall, each in its own colour
// (blue, red, yellow, blue, green, red). Drawn from arcs and bars, 2 units high (y −1…1), extruded `depth` along +z.
const dcLogoGeo = (() => {
  const ring = (a0, a1, R = 1, r = .58) => {
    const s = new THREE.Shape()
    s.absarc(0, 0, R, a0, a1, false)
    s.absarc(0, 0, r, a1, a0, true)
    return s
  }
  const rect = (x0, y0, x1, y1) => new THREE.Shape([new THREE.Vector2(x0, y0), new THREE.Vector2(x1, y0), new THREE.Vector2(x1, y1), new THREE.Vector2(x0, y1)])
  // each letter: its shapes (x from 0) and width
  const O = { shapes: [ring(0, Math.PI * 2)], w: 2 }
  const G = { shapes: [ring(.75, Math.PI * 2), rect(.1, -.2, 1, .2)], w: 2 }
  const L = { shapes: [rect(-1, -1, -.58, 1), rect(-1, -1, .3, -.6)], w: 1.3, x: 1 }
  const letters = [[G, 0x4285f4], [O, 0xea4335], [O, 0xfbbc05], [G, 0x4285f4], [O, 0x34a853], [L, 0xea4335]]
  const gap = .3, depth = .35, width = letters.reduce((w, [l]) => w + l.w, 0) + gap * (letters.length - 1)
  const parts = []
  let x = -width / 2
  for (const [l, color] of letters) {
    const geo = new THREE.ExtrudeGeometry(l.shapes, { depth, bevelEnabled: false, curveSegments: 10 })
    parts.push(part(geo, color, { x: x + (l.x ?? l.w / 2) }))
    x += l.w + gap
  }
  return merge(parts)
})()
// Microslop's logo: four raised squares (red, green, blue, yellow) and the name painted on the wall beside them
const msSquares = merge([[0xf25022, -1, 1], [0x7fba00, 1, 1], [0x00a4ef, -1, -1], [0xffb900, 1, -1]].map(([c, sx, sy]) =>
  part(new THREE.BoxGeometry(.95, .95, .35), c, { x: sx * .525, y: sy * .525, z: .175 })))
// drawn on first use, when Rubik has long since loaded
let msNameTex = null
const msName = () => msNameTex ??= (() => {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128
  const g = cv.getContext('2d')
  g.fillStyle = '#5e6266'; g.font = '600 92px Rubik, sans-serif'; g.textBaseline = 'middle'
  g.fillText('Microslop', 8, 68)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
})()
// brand: 'googol' or 'microslop' (the sign on the front; the building is the same)
function dataCentre(brand = 'googol') {
  const g = new THREE.Group()
  const wall = 0xd9dee2, dark = 0x8a949b, roof = 0xb8c0c5
  const body = [
    part(box(32, 7.5, 16), wall, { z: 5, y: -1 }), part(box(32.1, 1.6, 16.1), dark, { z: 5, y: -1 }),
    part(box(32.4, .5, 16.4), roof, { z: 5, y: 6.5 }),
    part(box(24, 6, 12), 0xcfd6db, { z: -11, x: 3, y: -1 }), part(box(24.4, .5, 12.4), roof, { z: -11, x: 3, y: 5 }),
    part(box(6, 3, 5), 0xe7eaec, { x: 13, y: 7, z: 9 }),
    ...[-9, -3, 3, 9].flatMap(x => [-1, 1].map(s => part(box(4.6, 1.6, 3.2), 0xaeb6bb, { x, y: 7, z: 5 + s * 4 }))),
    ...[-6, 0, 6, 12].map(x => part(box(4, 1.4, 3), 0xaeb6bb, { x: x - 1, y: 5.5, z: -11 })),
    // generators and a substation
    ...[0, 1, 2].map(k => part(box(5, 2.6, 2.6), 0x51606b, { x: -21, y: -.4, z: -8 + k * 4 })),
    ...[0, 1, 2].map(k => part(cyl(.25, .25, 2.5, 6), 0x333333, { x: -22.4, y: 2, z: -8 + k * 4 })),
    part(box(9, .4, 7), 0x9a9a95, { x: 19, y: -.2, z: -8 }),
    part(box(2.4, 3, 2.4), 0x6f7a80, { x: 17, y: 0, z: -9 }), part(box(2.4, 3, 2.4), 0x6f7a80, { x: 21, y: 0, z: -9 }),
    part(box(.25, 7, .25), 0x8d9396, { x: 16, y: 0, z: -5 }), part(box(.25, 7, .25), 0x8d9396, { x: 22, y: 0, z: -5 }), part(box(6.3, .25, .25), 0x8d9396, { x: 19, y: 6.8, z: -5 }),
  ]
  g.add(mesh(merge(body), MAT.vc))
  const fanGeo = merge([part(box(3.2, .12, .5), 0x2a2e31), part(box(.5, .12, 3.2), 0x2a2e31)])
  const fans = []
  for (const x of [-9, -3, 3, 9]) for (const s of [-1, 1]) {
    const f = new THREE.Mesh(fanGeo, MAT.vc)
    f.position.set(x, 8.75, 5 + s * 4)
    g.add(f); fans.push(f)
  }
  const led2 = new THREE.Mesh(new THREE.BoxGeometry(20, .3, .12), ledMat2); led2.position.set(3, 1.6, -4.94)
  g.add(led2)
  if (brand === 'microslop') {
    const sq = mesh(msSquares, MAT.vcShiny)
    sq.scale.setScalar(1.1)
    sq.position.set(-12, 4.4, 13.02)
    const name = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 2.4), new THREE.MeshStandardMaterial({ map: msName(), transparent: true, roughness: .6 }))
    name.position.set(-5.4, 4.35, 13.04)
    g.add(sq, name)
  } else {
    const logo = mesh(dcLogoGeo, MAT.vcShiny)
    logo.scale.setScalar(1.1)
    logo.position.set(-6, 4.4, 13.02)
    g.add(logo)
  }
  g.userData.fans = fans
  return g
}

// ---------- airport ----------
function runwayTexture() {
  const W = 2048, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const g = cv.getContext('2d'), r = rng(4)
  g.fillStyle = '#45494d'; g.fillRect(0, 0, W, H)
  for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(${r() < .5 ? '255,255,255' : '0,0,0'},${r.range(.02, .07)})`; g.fillRect(r() * W, r() * H, 3, 3) }
  g.fillStyle = 'rgba(0,0,0,.25)'
  for (let i = 0; i < 40; i++) g.fillRect(r.range(60, 400), H / 2 - 30 + r.range(-10, 10), r.range(30, 120), 6)
  g.fillStyle = '#f4f4ee'
  g.fillRect(0, 10, W, 5); g.fillRect(0, H - 15, W, 5)
  for (let x = 240; x < W - 240; x += 90) g.fillRect(x, H / 2 - 3, 50, 6)
  for (const x0 of [24, W - 84]) for (let k = 0; k < 8; k++) g.fillRect(x0, 30 + k * 26, 60, 12)
  g.font = '700 80px Rubik, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.save(); g.translate(150, H / 2); g.rotate(Math.PI / 2); g.fillText('08', 0, 0); g.restore()
  g.save(); g.translate(W - 150, H / 2); g.rotate(-Math.PI / 2); g.fillText('26', 0, 0); g.restore()
  for (const x0 of [300, W - 360]) { g.fillRect(x0, 70, 60, 22); g.fillRect(x0, H - 92, 60, 22) }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}
function airport(L) {
  const g = new THREE.Group()
  const len = AIR.len, y0 = L.airH
  g.position.set(AIR.x, y0, AIR.y)
  g.rotation.y = -AIR.a * Math.PI / 180
  const flat = (w, d, mat, x, z, y = .1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat)
    m.position.set(x, y, z); m.receiveShadow = true
    return m
  }
  const concrete = new THREE.MeshStandardMaterial({ color: 0xb9bab4, roughness: .9, polygonOffset: true, polygonOffsetFactor: -1 })
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x55595c, roughness: .9, polygonOffset: true, polygonOffsetFactor: -1 })
  const dirt = flat(len + 40, 112, new THREE.MeshStandardMaterial({ color: 0x9c7b52, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 }), 0, -28, .05)
  const runwayMat = new THREE.MeshStandardMaterial({ map: runwayTexture(), roughness: .85, polygonOffset: true, polygonOffsetFactor: -2 })
  const runway = flat(len, 22, runwayMat, 0, 0, .16)
  const done = new THREE.Group()
  const lawn = flat(len + 24, 104, new THREE.MeshStandardMaterial({ color: 0x9ec46e, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 }), 0, -28, .06)
  const apron = new THREE.Group()
  apron.add(flat(150, 8, asphalt, -15, -24, .14), flat(8, 24, asphalt, -88, -12, .14), flat(8, 24, asphalt, 50, -12, .14))
  apron.add(flat(110, 18, concrete, 0, -40, .15))
  done.add(lawn, apron)
  // terminal
  const term = new THREE.Group()
  term.add(mesh(merge([
    part(box(92, 2, 16), 0x76797b, { y: 0 }),
    part(box(92, 7, 15), 0xeef1f3, { y: 2, z: -.5 }),
    part(box(94, .8, 17.6), 0xdfe3e6, { y: 9 }),
    part(box(92.2, 1, 15.2), 0x2f6fb3, { y: 7.6, z: -.5 }),
    part(box(8, 10, 8), 0xeef1f3, { x: -50, y: 0, z: -2 }),
    part(cyl(.6, .6, 5, 6), 0x9aa0a3, { x: -12, y: 0, z: 9.5 }), part(box(4, 3, 8), 0xdfe3e6, { x: -12, y: 4, z: 12 }),
    part(cyl(.6, .6, 5, 6), 0x9aa0a3, { x: 16, y: 0, z: 9.5 }), part(box(4, 3, 8), 0xdfe3e6, { x: 16, y: 4, z: 12 }),
  ])))
  const glass = new THREE.Mesh(new THREE.BoxGeometry(88, 4.6, .3).translate(0, 2.3, 0), MAT.glass)
  glass.position.set(0, 2.4, 7.1)
  term.add(glass)
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(56, 3.2), new THREE.MeshStandardMaterial({ map: signTexture('HELSINGFORS–TJUSTERBY FLYGPLATS', { w: 1024, h: 64, bg: '#2f6fb3', fg: '#fff', font: '700 40px Rubik, sans-serif' }) }))
  sign.position.set(0, 8.1, 7.42)
  term.add(sign)
  term.position.set(2, 0, -58)
  done.add(term)
  // tower and hangar
  const tower = mesh(merge([
    part(cyl(1.8, 2.4, 24, 12), 0xe6e9eb), part(cyl(4.4, 3.4, 1.4, 12), 0xdfe3e6, { y: 24 }),
    part(cyl(4.2, 4.2, 3.6, 12), 0x5aa9d6, { y: 25.4 }), part(cyl(4.8, 4.6, 1, 12), 0xdfe3e6, { y: 29 }),
    part(cyl(.15, .15, 4, 4), 0x555555, { y: 30 }),
  ]))
  tower.position.set(58, 0, -64)
  done.add(tower)
  const hangar = mesh(merge([
    part(new THREE.CylinderGeometry(11, 11, 30, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), 0xb8c0c5, { y: 0 }),
    part(box(22, 10.5, .4), 0x8a949b, { z: 15 }),
  ]))
  hangar.position.set(-78, 0, -62); hangar.rotation.y = Math.PI / 2
  done.add(hangar)
  // parked planes at the gates
  const pg = planeGeo(), parked = new THREE.Group()
  for (const [x, z] of [[-14, -38], [18, -38]]) {
    const p = mesh(pg, MAT.vcShiny); p.position.set(x, 2.35, z); p.rotation.y = Math.PI / 2; p.scale.setScalar(.85)
    parked.add(p)
  }
  done.add(parked)
  // runway edge lights and windsock
  const lights = []
  for (let u = -len / 2; u <= len / 2; u += 8) for (const v of [-11.5, 11.5]) lights.push({ x: u, y: .1, z: v })
  const lightMesh = instanced(box(.5, .4, .5), MAT.lamp, lights, { shadow: false })
  done.add(lightMesh)
  const sock = mesh(merge([part(cyl(.15, .15, 7, 5), 0xdddddd), part(cone(.8, 4, 8).rotateZ(-Math.PI / 2), 0xff7a2a, { y: 6.5, x: 0 })]))
  sock.position.set(60, 0, 18)
  done.add(sock)
  // construction kit
  const build = new THREE.Group()
  build.add(dirt)
  const cranes = []
  for (const [x, z] of [[30, -44], [-40, -66]]) {
    const c = crane(); c.position.set(x, 0, z); build.add(c); cranes.push(c)
  }
  for (const [x, z, a] of [[-60, 8, .6], [10, 14, 2.2], [70, -30, -1]]) { const e = excavator(); e.position.set(x, 0, z); e.rotation.y = a; build.add(e) }
  g.add(build, runway, done)
  return {
    group: g, runway, done, build, term, cranes, sock,
    // the airport is built in stages; x runs from 0 (nothing) to 5 (open): 1 the earthworks, 2 the runway,
    // 3 the terminal, 4 the tower and hangar, 5 the first flight (lawn, parked planes, windsock, no more cranes)
    setLevel(x) {
      g.visible = x > 0
      build.visible = x > 0 && x < 5
      const k = clamp(x - 1, 0, 1)
      runway.visible = k > 0; runway.scale.x = Math.max(.001, k); runway.position.x = -len / 2 * (1 - k)
      lightMesh.visible = x >= 2
      apron.visible = x >= 2.4
      term.visible = x > 2; term.scale.y = Math.max(.001, smooth(0, 1, x - 2))
      tower.visible = hangar.visible = x > 3; tower.scale.y = hangar.scale.y = Math.max(.001, smooth(0, 1, x - 3))
      lawn.visible = parked.visible = sock.visible = x >= 5
    },
    // stage 0: nothing, 1: building (p: 0…1 of the whole thing), 2: open
    setStage(stage, p = 1) { this.setLevel(stage === 0 ? 0 : stage === 2 ? 5 : 5 * p) },
  }
}
function crane() {
  const g = new THREE.Group()
  g.add(mesh(merge([part(box(1.4, 34, 1.4), 0xf2c230), part(box(4, 1, 4), 0x777777)])))
  const jib = mesh(merge([part(box(34, 1, 1.2), 0xf2c230, { x: 8, y: 34 }), part(box(5, 2.2, 2.2), 0x666666, { x: -8, y: 33 }), part(box(2.4, 2.4, 2), 0xf2c230, { x: 0, y: 35 }), part(box(.15, 12, .15), 0x333333, { x: 18, y: 22 }), part(box(1.6, 1, 1.6), 0xd63f2e, { x: 18, y: 21.5 })]))
  g.add(jib)
  g.userData.jib = jib
  return g
}
function excavator() {
  return mesh(merge([
    part(box(5, 1.2, 3.4), 0x2b2b2b), part(box(4.2, 2.2, 3), 0xf2b630, { y: 1.2 }), part(box(1.8, 1.8, 1.6), 0x9fd3ea, { x: 1.1, y: 3.4, z: .6 }),
    part(box(5, .6, .6), 0xf2b630, { x: 4, y: 4.2, rz: .5 }), part(box(4, .5, .5), 0xf2b630, { x: 7.4, y: 3.2, rz: -1 }), part(box(1.4, 1.2, 1.6), 0x444444, { x: 8.4, y: .6 }),
  ]))
}

// ---------- Kreppelby's skyscrapers (the side quest) ----------
// glass that lights up at night (registered with the day cycle through NIGHT_MATS)
const towerGlass = new THREE.MeshStandardMaterial({ color: 0x7fa6c2, metalness: .45, roughness: .18, emissive: 0xffd58a, emissiveIntensity: 0 })
NIGHT_MATS.push([towerGlass, 0, .55])
// a block of glass with white floor bands every 3.2 units, standing on y = 0 at (x, z)
function slab(w, d, h, { x = 0, y = 0, z = 0, band = 0xf2f2ee } = {}) {
  const parts = [part(box(w + .3, .6, d + .3), band, { x, y, z })]
  for (let f = 3.2; f < h - .5; f += 3.2) parts.push(part(box(w + .2, .35, d + .2), band, { x, y: y + f, z }))
  parts.push(part(box(w + .5, .8, d + .5), band, { x, y: y + h, z }))
  return parts
}
const glass = (w, d, h, x = 0, z = 0, y = 0) => { const m = new THREE.Mesh(box(w, h, d), towerGlass); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m }
function towerModel(k) {
  const g = new THREE.Group(), lamp = (h, x = 0) => { const l = new THREE.Mesh(new THREE.BoxGeometry(.8, .8, .8), MAT.red); l.position.set(x, h, 0); g.add(l) }
  if (k === 0) {
    // Kreppelby Tower: a plain glass box, 22 floors
    g.add(glass(9, 9, 70), mesh(merge([...slab(9, 9, 70), part(box(4, 3, 4), 0x9aa3a8, { y: 70.8 })])))
    lamp(74.5)
  } else if (k === 1) {
    // Jackarby Trade Center: two towers
    for (const x of [-6.5, 6.5]) g.add(glass(8, 8, 84, x), mesh(merge(slab(8, 8, 84, { x }))))
    g.add(mesh(merge([part(box(.3, 9, .3), 0x777777, { x: -6.5, y: 84.8 })])))
    lamp(94.2, -6.5) // on top of the antenna, which stands on the west tower
  } else if (k === 2) {
    // Kreppelby Heights: stepped, with a golden crown
    g.add(glass(12, 10, 52), glass(9, 8, 26, 0, 0, 52), mesh(merge([...slab(12, 10, 52, { band: 0xe9dcc4 }), ...slab(9, 8, 26, { y: 52, band: 0xe9dcc4 }), part(cone(4.6, 9, 4), 0xe4b45c, { y: 78.8, ry: Math.PI / 4 })])))
    lamp(88.5)
  } else {
    // Burj Kreppelby: tapering tiers and a spire, the tallest thing on the board
    const tiers = [[13, 40], [10, 34], [7.5, 28], [5, 20], [3, 14]]
    let y = 0
    const parts = []
    for (const [w, h] of tiers) { g.add(glass(w, w, h, 0, 0, y)); parts.push(...slab(w, w, h, { y })); y += h }
    parts.push(part(cyl(.25, 1, 26, 8), 0xdfe4e6, { y }))
    g.add(mesh(merge(parts)))
    lamp(y + 26.5)
  }
  return g
}

// ---------- stations on Östbanan (Tjusterby C, Borgå) ----------
export function station(L, rail, site, name, wall) {
  // nearest point on the rail line
  let best = 0, bd = 1e9
  rail.S.forEach((p, i) => { const d = Math.hypot(p.x - site[0], p.z - site[1]); if (d < bd) { bd = d; best = i } })
  const p = rail.S[best], s = p.s
  const g = new THREE.Group()
  g.position.set(p.x, p.y - .55, p.z)
  // the building (local +z) goes on the side of the line the site is on
  const flip = (site[0] - p.x) * p.rx + (site[1] - p.z) * p.rz < 0 ? Math.PI : 0
  g.rotation.y = -Math.atan2(-p.rx, p.rz) + flip
  const parts = [
    part(box(56, 1.1, 3), 0xbdb8ac, { y: 0, z: 5.7 }), part(box(56, 1.1, 3), 0xbdb8ac, { y: 0, z: -5.7 }),
    part(box(56, .12, .35), 0xf2d64a, { y: 1.1, z: 4.4 }), part(box(56, .12, .35), 0xf2d64a, { y: 1.1, z: -4.4 }),
    // canopies
    ...[-1, 1].flatMap(sd => [part(box(30, .4, 3.6), 0x7a2f2a, { y: 4.6, z: sd * 5.9 }), ...[-12, -4, 4, 12].map(x => part(box(.3, 3.6, .3), 0x5d6468, { x, y: 1.1, z: sd * 6.2 }))]),
    // footbridge
    part(box(3, .6, 22), 0x9aa0a3, { x: 22, y: 8.4 }), part(box(3.2, 1.2, .2), 0x9aa0a3, { x: 22, y: 9, z: 11 }),
    part(box(3, 9, 3), 0xbdb8ac, { x: 22, y: 0, z: 9.8 }), part(box(3, 9, 3), 0xbdb8ac, { x: 22, y: 0, z: -9.8 }),
    // station building on the south side
    part(box(16, 5.5, 8), wall, { y: 0, z: 13.5 }),
    part(box(.5, 5.5, 8.2), 0xfbf8ef, { x: -8, y: 0, z: 13.5 }), part(box(.5, 5.5, 8.2), 0xfbf8ef, { x: 8, y: 0, z: 13.5 }),
    part(gable(16, 8, 3.6, .8), 0x7a2f2a, { y: 5.5, z: 13.5 }),
    part(box(3, 3, 3), wall, { y: 8, z: 13.5 }), part(cone(2.4, 3.2, 4), 0x7a2f2a, { y: 11, z: 13.5, ry: Math.PI / 4 }),
    ...[-5, -1.8, 1.8, 5].map(x => part(box(1.4, 2.2, .2), 0x3b4a55, { x, y: 1.6, z: 9.4 })),
    part(box(2, 3, .2), 0x6a5040, { x: 0, y: 0, z: 17.6 }),
  ]
  g.add(mesh(merge(parts)))
  const clock = new THREE.Mesh(new THREE.CircleGeometry(1.1, 20), new THREE.MeshStandardMaterial({ map: signTexture('🕓', { w: 64, h: 64, bg: '#fff', font: '48px sans-serif' }) }))
  clock.position.set(0, 9.6, 11.95)
  const s1 = signMesh(name, 10, 1.6, { w: 512, h: 80, bg: '#1d5fa8', fg: '#fff', font: '700 52px Rubik, sans-serif', double: true })
  s1.position.set(0, 7, 9.35)
  const s2 = s1.clone(); s2.position.set(-14, 3.2, -6.2)
  const s3 = s1.clone(); s3.position.set(-14, 3.2, 6.2)
  g.add(clock, s1, s2, s3)
  return { group: g, s }
}

function depot() {
  const g = new THREE.Group()
  g.add(mesh(merge([
    part(box(26, 8, 15), 0x2f6fb3), part(gable(26, 15, 2.4, .4), 0x5d6468, { y: 8 }),
    ...[-8, 0, 8].map(x => part(box(6, 5.6, .2), 0x9aa3a8, { x, y: 0, z: 7.55 })),
    part(box(30, .2, 12), 0x8f8a7a, { y: 0, z: 12 }),
    part(box(.4, 6, .4), 0x777777, { x: 15, z: 18 }),
  ])))
  const sign = signMesh('KULLO ÅKERI', 12, 2, { w: 512, h: 80, bg: '#fff', fg: '#2f6fb3', font: '800 56px Rubik, sans-serif' })
  sign.position.set(0, 9.2, 7.65)
  g.add(sign)
  for (const [x, z, a] of [[-6, 14, 0], [6, 15, .1]]) { const t = MODELS.lastbil(x > 0 ? 1 : 0); t.position.set(x, 0, z); t.rotation.y = a + Math.PI / 2; g.add(t) }
  return g
}

// Box Schakt: a gravel yard with heaps, a site hut and room for SCHAKT_MAX excavators (shown: one per machine bought);
// with the rock crusher (p_kross) a crusher and its conveyor stand at the back
const SCHAKT_MAX = 6
function schakt() {
  const g = new THREE.Group()
  g.add(mesh(merge([
    part(box(34, .3, 26), 0xb59a6a), part(cone(5, 4.5, 9), 0xa08960, { x: -11, z: -8 }), part(cone(3.6, 3.2, 8), 0x8f8a7a, { x: -4, z: -10 }),
    part(box(7, 3, 3.4), 0xf2b630, { x: 11, z: -10 }), part(box(7.4, .3, 3.8), 0x5d6468, { x: 11, y: 3, z: -10 }),
    ...[-16.5, 16.5].map(x => part(box(.3, 1.4, 26), 0xd9573f, { x })), part(box(33, 1.4, .3), 0xd9573f, { z: -13 }),
  ])))
  const sign = signMesh('BOX SCHAKT', 10, 1.7, { w: 512, h: 80, bg: '#f2b630', fg: '#2b2b2b', font: '800 54px Rubik, sans-serif', double: true })
  sign.position.set(11, 4.6, -8.2)
  g.add(sign)
  const machines = [[-6, 4, .5], [4, 6, 2.4], [-12, 9, -.3], [12, 2, 1.2], [-1, -3, -1.1], [9, 10, 2.9]].map(([x, z, a]) => {
    const e = excavator(); e.position.set(x, .2, z); e.rotation.y = a; e.scale.setScalar(.8); e.visible = false; g.add(e); return e
  })
  const crusher = mesh(merge([
    part(box(6, 5, 5), 0x5d6468, { x: 2, z: -8 }), part(cone(3, 3, 4), 0x777777, { x: 2, y: 5, z: -8, ry: Math.PI / 4 }),
    part(box(12, .5, 1.4), 0x333333, { x: -6, y: 4, z: -8, rz: -.35 }), part(cone(4, 3.6, 9), 0x9a9a92, { x: -12, z: -1 }),
  ]))
  crusher.visible = false
  g.add(crusher)
  return { group: g, set(n, kross) { machines.forEach((m, i) => { m.visible = i < n }); crusher.visible = !!kross } }
}

// Biltema by Kungsporten (p_biltema): a big blue shed with a car park in front (local +z), where the dump trucks park
// for their coffee break (vehicles.dumpers, BILTEMA_LOT)
function biltema() {
  const g = new THREE.Group()
  g.add(mesh(merge([
    part(box(30, .2, 26), 0x55595b, { z: 1 }),
    part(box(24, 7, 11), 0x1f5fae, { z: -6 }), part(box(24.4, .4, 11.4), 0x7c7f80, { y: 7, z: -6 }),
    part(box(6, 3.2, .2), 0x9fc3dc, { y: .2, z: -.45 }),
    ...[-10, -6.4, -2.8, .8, 4.4, 8, 11.6].map(x => part(box(.2, .05, 5), 0xeeeeee, { x: x + 1.8, y: .2, z: 6 })),
  ])))
  const sign = signMesh('BILTEMA', 12, 2.2, { w: 512, h: 96, bg: '#1f5fae', fg: '#ffffff', font: '800 66px Rubik, sans-serif' })
  sign.position.set(0, 5.2, -.38)
  g.add(sign)
  return g
}

// the Benkku statue (p_benkku): a gold man on a stone plinth, arms out. fall(): pulled over onto its back (local -z)
function benkku() {
  const g = new THREE.Group()
  const gold = new THREE.MeshStandardMaterial({ color: 0xe2b43c, metalness: .85, roughness: .3 })
  g.add(mesh(merge([part(box(6, 1.6, 6), 0x8d8b84, { y: 0 }), part(box(4.6, .4, 4.6), 0xa9a69c, { y: 1.6 })])))
  const man = new THREE.Group()
  const p = (geo, x, y, z, rz = 0) => { const m = new THREE.Mesh(geo, gold); m.position.set(x, y, z); m.rotation.z = rz; m.castShadow = true; man.add(m) }
  p(box(.9, 3.4, .9), -.7, 1.7, 0); p(box(.9, 3.4, .9), .7, 1.7, 0) // legs
  p(box(2.6, 3.6, 1.4), 0, 5.2, 0) // body
  p(box(.8, 3, .8), -1.9, 6, 0, -.9); p(box(.8, 3, .8), 1.9, 6, 0, .9) // arms, raised
  p(new THREE.SphereGeometry(1, 14, 10), 0, 8, 0) // head
  man.position.y = 1.8
  // it falls about its base: a pivot at the back edge of the plinth
  const pivot = new THREE.Group(); pivot.position.set(0, 1.8, -1.2); man.position.set(0, 0, 1.2); pivot.add(man); g.add(pivot)
  let k = 0, target = 0
  return {
    group: g,
    // sync calls this on every change: only a change of state moves it (so a fall under way isn't cut short)
    set(down, animate) {
      if ((down ? 1 : 0) === target) return
      target = down ? 1 : 0; if (!animate) k = target; pivot.rotation.x = -(k * k) * Math.PI / 2
    },
    update(dt) { if (k === target) return; k = Math.min(target, k + dt / 1.4); pivot.rotation.x = -(k * k) * Math.PI / 2 },
  }
}

// Strömsbergs kraftverk by Borgå å in Saxby: a red-brick power station, always there; the fish ladder (p_strom)
// is a row of pools stepping down the bank to the river (local -x), each a little lower than the last
function strom() {
  const g = new THREE.Group()
  g.add(mesh(merge([
    part(box(12, 7, 8), 0x9b4a35, { x: 2 }), part(gable(12, 8, 2.6, .5), 0x3f4446, { x: 2, y: 7 }),
    ...[-1.5, 2, 5.5].map(x => part(box(1.4, 2.2, .2), 0x3b4a55, { x, y: 1.4, z: 4.05 })),
    part(box(1.2, 9, 1.2), 0x7a3b2b, { x: 6.5, z: -2.5 }),
  ])))
  const sign = signMesh('STRÖMSBERG', 7, 1.2, { w: 512, h: 80, bg: '#fbf8ef', fg: '#7a2f2a', font: '800 54px Rubik, sans-serif' })
  sign.position.set(2, 5.2, 4.15)
  g.add(sign)
  const water = new THREE.MeshStandardMaterial({ color: 0x5aa9d6, roughness: .2 })
  water.userData.noSnow = true
  const ladder = new THREE.Group()
  for (let i = 0; i < 6; i++) {
    const y = 1.6 - i * .28
    ladder.add(mesh(merge([part(box(2.4, .5, 3.2), 0x9a9a92, { x: -5 - i * 2.2, y: y - .5, z: 2 })])))
    const w = new THREE.Mesh(box(2, .12, 2.6), water); w.position.set(-5 - i * 2.2, y, 2); ladder.add(w)
  }
  ladder.visible = false
  g.add(ladder)
  return { group: g, set(on) { ladder.visible = !!on } }
}

function rink() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256
  const c = cv.getContext('2d')
  c.fillStyle = '#eef6fa'; c.fillRect(0, 0, 512, 256)
  c.fillStyle = '#d63f2e'; c.fillRect(253, 0, 6, 256)
  c.fillStyle = '#2f6fb3'; c.fillRect(170, 0, 8, 256); c.fillRect(334, 0, 8, 256)
  c.strokeStyle = '#2f6fb3'; c.lineWidth = 3; c.beginPath(); c.arc(256, 128, 36, 0, 7); c.stroke()
  c.strokeStyle = '#d63f2e'; for (const [x, y] of [[90, 70], [90, 186], [422, 70], [422, 186]]) { c.beginPath(); c.arc(x, y, 26, 0, 7); c.stroke() }
  c.fillStyle = 'rgba(0,0,0,.6)'; c.font = '700 28px Rubik, sans-serif'; c.textAlign = 'center'; c.fillText('TJUSTERBY HÖ', 256, 138)
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace
  const g = new THREE.Group()
  const ice = new THREE.Mesh(new THREE.PlaneGeometry(28, 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: .15, metalness: .1 }))
  ice.position.y = .3; ice.receiveShadow = true
  g.add(ice)
  const boards = []
  for (const s of [-1, 1]) { boards.push(part(box(28.4, 1.1, .3), 0xf4f4f2, { z: s * 7.1 }), part(box(.3, 1.1, 14.4), 0xf4f4f2, { x: s * 14.1 }), part(box(28.4, .2, .32), 0x2f6fb3, { z: s * 7.1, y: 1.1 }), part(box(.32, .2, 14.4), 0x2f6fb3, { x: s * 14.1, y: 1.1 })) }
  for (const [x, z] of [[-15, -8], [15, -8], [-15, 8], [15, 8]]) boards.push(part(box(.35, 11, .35), 0x777777, { x, z }), part(box(2, .8, .6), 0x444444, { x, z, y: 11 }))
  boards.push(part(box(16, 1.2, 3), 0x7a5a3a, { z: 10 }), part(box(16, 1.2, 1.5), 0x7a5a3a, { z: 11, y: 1.2 }))
  g.add(mesh(merge(boards)))
  const lampGeo = box(1.6, .4, .5)
  for (const [x, z] of [[-15, -8], [15, -8], [-15, 8], [15, 8]]) { const l = new THREE.Mesh(lampGeo, MAT.lamp); l.position.set(x, 11.6, z); g.add(l) }
  // a few players
  const players = []
  for (let k = 0; k < 6; k++) {
    const p = mesh(merge([part(cyl(.45, .5, 1.4, 6), k < 3 ? 0xd63f2e : 0x2f6fb3, { y: .2 }), part(new THREE.SphereGeometry(.38, 8, 6), 0xf4f4f2, { y: 1.9 }), part(box(.12, .1, 1.6), 0x333333, { x: .4, y: .2, z: .5, ry: .4 })]))
    p.position.y = .3
    g.add(p); players.push({ p, ph: k * 1.1, r: 3 + k % 3 * 2.2 })
  }
  g.userData.players = players
  return g
}

function swimHall() {
  const g = new THREE.Group()
  g.add(mesh(merge([
    part(box(24, 6, 15), 0xe9e4da),
    part(new THREE.CylinderGeometry(9, 9, 24, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).rotateY(Math.PI / 2).scale(1, .45, .85), 0x6aa6c8, { y: 6 }),
  ])))
  const glass = new THREE.Mesh(new THREE.BoxGeometry(20, 3.6, .3).translate(0, 1.8, 0), MAT.glass)
  glass.position.set(0, 1, 7.6)
  g.add(glass)
  const sign = signMesh('SIMHALL 31°', 9, 1.6, { w: 512, h: 90, bg: '#2f8fae', fg: '#fff', font: '700 56px Rubik, sans-serif' })
  sign.position.set(0, 5.2, 7.62)
  g.add(sign)
  return g
}

function busStop() {
  const g = new THREE.Group()
  g.add(mesh(merge([
    part(box(5, .3, 2), 0x5d6468, { y: 3 }), part(box(.2, 3, 2), 0x5d6468, { x: -2.4 }), part(box(4.8, 3, .1), 0x9fd3ea, { z: -1 }),
    part(box(3, .4, .8), 0x7a5a3a, { y: .9, z: -.4 }), part(cyl(.1, .1, 4, 6), 0x777777, { x: 3.4 }),
  ])))
  const s = signMesh('🚌 BUSS', 1.6, 1.1, { w: 128, h: 88, bg: '#1d5fa8', fg: '#fff', font: '700 26px Rubik, sans-serif', double: true })
  s.position.set(3.4, 3.6, 0)
  g.add(s)
  return g
}

// ---------- people ----------
const SIGN_TEXTS = ['NEJ!', 'VÅR BY!', 'EI!', 'STOPP!', 'HÖ > MOLN', 'RÄDDA\nTJUSTERBY', 'BORT MED\nKUVERTEN', 'TYST!']
const signTex = SIGN_TEXTS.map(t => signTexture(t, { w: 128, h: 96, bg: '#fbfaf4', fg: '#c8312a', font: '800 30px Rubik, sans-serif', border: '#16221d' }))
const skin = [0xf0c6a4, 0xe0b08a, 0xf3d2b8]
const shirts = [0x3c5a99, 0xd6862e, 0x7b3f8f, 0x2f8a5a, 0xc8312a, 0xe4b45c, 0x2b2b2b]
function person(i, sign = true) {
  const g = new THREE.Group()
  const body = mesh(merge([
    part(cyl(.35, .45, 1.1, 6), 0x2b3a55, { y: 0 }),
    part(cyl(.55, .5, 1.6, 8), shirts[i % shirts.length], { y: 1.1 }),
    part(new THREE.SphereGeometry(.48, 10, 8), skin[i % 3], { y: 3.1 }),
    part(new THREE.SphereGeometry(.5, 10, 6, 0, 6.3, 0, 1.4), i % 2 ? 0x6b4a2a : 0xe9d9a0, { y: 3.15 }),
  ]))
  g.add(body)
  if (sign) {
    if (i % 4 === 3) {
      g.add(mesh(merge([part(cyl(.07, .07, 4, 4), 0x6b4a2a, { x: .7, y: .8 }), part(box(.8, .08, .08), 0x777777, { x: .7, y: 4.8 }), ...[-.3, 0, .3].map(x => part(box(.06, .8, .06), 0x777777, { x: .7 + x, y: 4.8 }))])))
    } else {
      const stick = mesh(part(cyl(.07, .07, 3.4, 4), 0x6b4a2a, { x: .7, y: 1.2 }))
      const plate = new THREE.Mesh(twoSided(2.4, 1.8), new THREE.MeshStandardMaterial({ map: signTex[i % signTex.length] }))
      plate.position.set(.7, 4.8, .05)
      plate.castShadow = true
      g.add(stick, plate)
    }
  }
  return g
}

// ---------- envelope ----------
function envelope() {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 90
  const c = cv.getContext('2d')
  c.fillStyle = '#d9a95a'; c.fillRect(0, 0, 128, 90)
  c.strokeStyle = '#8a6420'; c.lineWidth = 4; c.beginPath(); c.moveTo(2, 4); c.lineTo(64, 52); c.lineTo(126, 4); c.stroke()
  c.fillStyle = '#b8862e'; c.fillRect(54, 44, 20, 14)
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace
  const m = new THREE.Mesh(new THREE.BoxGeometry(6, .3, 4.2), [
    new THREE.MeshStandardMaterial({ color: 0xc89a4c }), new THREE.MeshStandardMaterial({ color: 0xc89a4c }),
    new THREE.MeshStandardMaterial({ map: t }), new THREE.MeshStandardMaterial({ color: 0xc89a4c }),
    new THREE.MeshStandardMaterial({ color: 0xc89a4c }), new THREE.MeshStandardMaterial({ color: 0xc89a4c }),
  ])
  m.castShadow = true
  return m
}

// ---------- the whole set of sites ----------
export function buildSites(L, scene, rail, emit, vehicles) {
  const risers = [], anims = []
  const at = (obj, x, z, a = 0, dy = 0) => { obj.position.set(x, L.height(x, z) + dy, z); obj.rotation.y = a; scene.add(obj); return obj }
  const W = { dc: 0, rail: 0, station: false, air: null }

  // data centres
  const dcs = []
  const dcEmit = []
  function setDC(n) {
    n = Math.min(n, DC_SPOTS.length)
    while (dcs.length < n) {
      // every third one is Microslop's: Googol rents out the space it doesn't need
      const brand = dcs.length % 3 === 2 ? 'microslop' : 'googol'
      const [x, z, a] = DC_SPOTS[dcs.length], d = dataCentre(brand)
      d.userData.kind = 'dc'; d.userData.brand = brand
      at(d, x, z, a)
      if (W.ready) { riser(d); risers.push(d); emit.burst(x, L.height(x, z) + 2, z, 40, { color: 0xa88a62, size: 6, grow: 14, life: 2.4, rise: 2, speed: 14 }) }
      dcs.push(d)
      const c = Math.cos(a), s = Math.sin(a)
      dcEmit.push(emit.add({ x: x + 13 * c + 9 * s, y: L.height(x, z) + 10.5, z: z - 13 * s + 9 * c, rate: 1.6, size: 4, grow: 12, life: 3.5, color: 0xffffff, rise: 4, drift: 1.5, alpha: .6 }))
    }
    while (dcs.length > n) { scene.remove(dcs.pop()); emit.remove(dcEmit.pop()) }
  }

  // airport
  const air = airport(L)
  air.setStage(0)
  scene.add(air.group)
  const airStakes = instanced(merge([part(box(.4, 2.6, .4), 0xf4f1ea), part(box(.45, .6, .45), 0xd63f2e, { y: 2.2 })]), MAT.vc, (() => {
    const out = []
    for (let u = -AIR.len / 2 - 10; u <= AIR.len / 2 + 10; u += 12) for (const v of [-74, 22]) { const [x, z] = fromRunway(u, v); out.push({ x, y: L.height(x, z), z }) }
    for (let v = -74; v <= 22; v += 12) for (const u of [-AIR.len / 2 - 10, AIR.len / 2 + 10]) { const [x, z] = fromRunway(u, v); out.push({ x, y: L.height(x, z), z }) }
    return out
  })(), { shadow: false })
  airStakes.visible = false
  scene.add(airStakes)
  let airBuild = null, airLevel = 0

  // Tjusterby C is bought; Borgå station comes with the line
  const st = station(L, rail, SITES.station, 'TJUSTERBY C', 0xe5b94e)
  st.group.visible = false
  scene.add(st.group)
  const bst = station(L, rail, SITES.borgaSt, 'BORGÅ', 0xc96f4a)
  bst.group.visible = false
  scene.add(bst.group)
  // Kreppelby station: a side quest on Östbanan
  const kst = station(L, rail, SITES.krepSt, 'KREPPELBY', 0x8fa9bf)
  kst.group.visible = false
  scene.add(kst.group)

  // one-off sites
  const depotObj = at(depot(), ...SITES.depot, -.4); depotObj.visible = false
  const rinkObj = at(rink(), ...SITES.rink, .1, .05); rinkObj.visible = false
  const yard = schakt(), schaktObj = at(yard.group, ...SITES.schakt, .5); schaktObj.visible = false
  const plant = strom(), stromObj = at(plant.group, ...SITES.strom, -.15)
  const biltemaObj = at(biltema(), ...SITES.biltema); biltemaObj.visible = false
  const statue = benkku(), benkkuObj = at(statue.group, ...SITES.benkku, .4); benkkuObj.visible = false
  // the salmon jumping in Borgå å below the fish ladder, while its upkeep is paid
  const salmon = emit.add({ x: 491, y: .2, z: -10, rate: 2.5, size: .9, grow: 0, life: .55, color: 0xe9b8a8, rise: 9, speed: 2.5, alpha: 1, on: false })
  // Googol's dam across Borgå å (p_damm), and Saxby protesting beside it
  const damm = new THREE.Group()
  damm.add(mesh(merge([part(box(26, 7, 3.4), 0xa7a7a0, { y: -3 }), part(box(26.4, .5, 3.8), 0x8a8a84, { y: 4 }), part(box(3, 9, 4.4), 0x95958e, { x: 0, y: -3 })])))
  const protest = new THREE.Group()
  for (let k = 0; k < 6; k++) { const p = person(k + 4, true); p.position.set(18 + (k % 3) * 2.4, 0, -6 + Math.floor(k / 3) * 2.6); p.rotation.y = -Math.PI / 2 + (k - 2.5) * .15; protest.add(p) }
  damm.add(protest)
  at(damm, ...SITES.damm, 0, 0); damm.visible = false
  const swimObj = at(swimHall(), ...SITES.swim, .3); swimObj.visible = false
  const swimSteam = emit.add({ x: SITES.swim[0], y: L.height(...SITES.swim) + 11, z: SITES.swim[1], rate: 1.4, size: 4, grow: 14, life: 4, color: 0xffffff, rise: 4, drift: 1.5, alpha: .55, on: false })
  const stops = [at(busStop(), ...SITES.busA, Math.PI / 2 + .3), at(busStop(), ...SITES.busB, .1)]
  stops.forEach(s => { s.visible = false })

  // protesters
  const SPOTS = [[262, 196], [272, 206], [258, 214], [316, 160], [310, 150], [324, 196], [270, 188], [304, 172], [252, 205], [318, 238], [276, 232], [248, 222], [328, 214], [266, 222]]
  const people = SPOTS.map(([x, z], i) => {
    for (let k = 0; k < 30 && (L.roadD(x, z) < 1.5 || L.railD(x, z) < 8); k++) { x += Math.cos(k) * 2; z += Math.sin(k) * 2 }
    const p = person(i)
    at(p, x, z, (Math.random() - .5) * .7)
    p.visible = false
    return { p, y: p.position.y, ph: i * .7 }
  })
  // E18 blockade: the villagers' tractors drive in from the fields and park across the E18 south-west of
  // Tjusterby (by the fields at Blinkon), more of them the angrier the village is. Traffic queues up behind them (vehicles.setGate).
  const block = new THREE.Group()
  const e18 = L.roads.find(r => r.id === 'e18').line
  const bi = e18.reduce((b, p, i) => Math.hypot(p[0] - 270, p[1] - 319) < Math.hypot(e18[b][0] - 270, e18[b][1] - 319) ? i : b, 0)
  const [bx, bz] = e18[bi]
  const ad = [e18[bi + 3][0] - e18[bi - 3][0], e18[bi + 3][1] - e18[bi - 3][1]], al = Math.hypot(...ad)
  const ux = ad[0] / al, uz = ad[1] / al, px = -uz, pz = ux // along the road, and across it
  const roadA = Math.atan2(uz, ux)
  const groundY = (x, z) => L.roadD(x, z) < 7 ? Math.max(L.roadY(x, z, 'e18'), L.height(x, z)) : L.height(x, z)
  // where each tractor parks: [along, across, twist]. Three herringbone across the road, then the verges
  const SLOTS = [[-1.6, -3.7, .65], [1.4, 0, -.65], [-1.6, 3.7, .65], [1.2, 8.2, -.3], [-9, -9.5, .9], [9, 9.5, -.8], [-15, 10, .4], [15, -10, -.5]]
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff9a1a, emissive: 0xff8a00, emissiveIntensity: 0 })
  beaconMat.userData.noSnow = true
  const blockers = SLOTS.map(([a, c, tw], i) => {
    const t = MODELS.traktor()
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(.5, .35, .5), beaconMat)
    lamp.position.set(-.3, 3.85, 0)
    t.add(lamp)
    t.visible = false
    block.add(t)
    const x = bx + ux * a + px * c, z = bz + uz * a + pz * c
    // they come across the fields from either side of the road
    const side = c < 0 ? -1 : 1, fx = x + px * side * (48 + i * 6) - ux * (10 + i * 4), fz = z + pz * side * (48 + i * 6) - uz * (10 + i * 4)
    return { t, x, z, fx, fz, a: -(roadA + Math.PI / 2 * side) + tw, k: 0, delay: i * .7 }
  })
  const banner = signMesh('TJUSTERBY ÄR INTE\nTILL SALU!', 14, 4, { w: 512, h: 160, bg: '#fbfaf4', fg: '#c8312a', font: '800 52px Rubik, sans-serif', border: '#16221d', double: true, shadow: true })
  const bpx = bx - ux * 7 - px * 1, bpz = bz - uz * 7 - pz * 1
  banner.position.set(bpx, groundY(bpx, bpz) + 5, bpz); banner.rotation.y = -roadA + Math.PI / 2
  const poles = mesh(merge([part(cyl(.15, .15, 7, 5), 0x6b4a2a, { x: -7 }), part(cyl(.15, .15, 7, 5), 0x6b4a2a, { x: 7 })]))
  poles.position.set(bpx, groundY(bpx, bpz), bpz); poles.rotation.y = banner.rotation.y
  const pul = [bx - ux * 6 + px * 14, bz - uz * 6 + pz * 14]
  const pulla = mesh(merge([part(box(4, 1.8, 2), 0x8a5a3a), part(box(4.2, .1, 2.2), 0xf4f1ea, { y: 1.8 }), ...[-1.2, 0, 1.2].map(x => part(new THREE.SphereGeometry(.45, 8, 6), 0xc98a3c, { x, y: 2.1 }))]))
  pulla.position.set(pul[0], groundY(...pul), pul[1])
  // a few villagers with placards at the barricade
  const crowd = [[-6, -4], [-5, 0], [-6.5, 4], [-4, 9], [-8, 12]].map(([a, c], i) => {
    const p = person(i + 3), x = bx + ux * a + px * c, z = bz + uz * a + pz * c
    p.position.set(x, groundY(x, z), z); p.rotation.y = -roadA + Math.PI + (Math.random() - .5) * .6
    return p
  })
  const extras = new THREE.Group()
  extras.add(banner, poles, pulla, ...crowd)
  extras.visible = false
  block.add(extras)
  scene.add(block)
  let blockWant = 0, blockT = 0
  function updateBlock(t, dt, reduce) {
    blockT += dt
    let any = false
    blockers.forEach((b, i) => {
      const want = i < blockWant
      // the first ones set off one after another; later ones come as the anger grows
      if (want && b.k === 0 && b.start == null) b.start = blockT + (i < 4 ? i * .8 : 0)
      if (!want) b.start = null
      if (reduce) b.k = +want
      else if (want) { if (blockT >= b.start) b.k = Math.min(1, b.k + dt / 6.5) }
      else b.k = Math.max(0, b.k - dt / 5)
      b.t.visible = b.k > 0
      if (!b.t.visible) return
      any = true
      const e = b.k * b.k * (3 - 2 * b.k)
      const x = lerp(b.fx, b.x, e), z = lerp(b.fz, b.z, e)
      b.t.position.set(x, groundY(x, z), z)
      // drive to the road and turn across it; drive home again facing away
      const drive = -Math.atan2(b.z - b.fz, b.x - b.fx)
      b.t.rotation.set(0, !want ? drive + Math.PI : b.k < .85 ? drive : lerp(drive, b.a, smooth(.85, 1, b.k)), 0)
    })
    extras.visible = blockWant > 0 && blockers[0].k > .9
    beaconMat.emissiveIntensity = any ? (Math.sin(t * 9) > 0 ? 2.2 : .1) : 0
    vehicles.setGate(blockWant > 0 ? { x: bx, z: bz } : null)
  }

  // the police come for you: two cars with blue lights at the manor (the prison ending)
  const police = new THREE.Group()
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x2a6bff, emissive: 0x2a6bff, emissiveIntensity: 0 })
  blueMat.userData.noSnow = true
  for (const [dx, dz, a] of [[-12, 10, .6], [-4, 16, -.3]]) {
    const car = new THREE.Group()
    car.add(mesh(merge([
      part(box(5.2, 1.3, 2.3), 0xf4f4f2, { y: .5 }), part(box(3, 1, 2.1), 0xf4f4f2, { x: -.3, y: 1.8 }),
      part(box(3.1, .7, 2.15), 0x2d4656, { x: -.3, y: 2 }),
      part(box(5.25, .4, 2.35), 0x1d4fb3, { y: 1.05 }),
      ...[-1.7, 1.7].flatMap(x => [part(cyl(.5, .5, .4, 10).rotateX(Math.PI / 2), 0x1d1f21, { x, y: .5, z: 1.15 }), part(cyl(.5, .5, .4, 10).rotateX(Math.PI / 2), 0x1d1f21, { x, y: .5, z: -1.15 })]),
    ])))
    const bar = new THREE.Mesh(new THREE.BoxGeometry(.5, .3, 1.6), blueMat)
    bar.position.set(-.3, 2.95, 0)
    car.add(bar)
    const x = SITES.manor[0] + dx, z = SITES.manor[1] + dz
    car.position.set(x, L.height(x, z), z); car.rotation.y = a
    police.add(car)
  }
  police.visible = false
  scene.add(police)

  // Kreppelby: four skyscrapers, built one at a time with a crane and dust, like the airport
  const [kx, kz] = KREPPELBY, ky = L.height(kx, kz)
  const KSPOTS = [[-13, 9], [9, 12], [-10, -12], [11, -9]]
  const towers = KSPOTS.map(([dx, dz], k) => {
    const t = towerModel(k)
    t.position.set(kx + dx, ky - .3, kz + dz); t.rotation.y = .35
    // a diorama skyscraper: tall next to the farms, not taller than the board is wide
    t.scale.setScalar(.6); t.userData.s = .6
    t.visible = false
    scene.add(t)
    return t
  })
  // the headquarters that starts it all: a low glass office with the company's name, and a bale by the door
  const hq = new THREE.Group()
  hq.add(glass(12, 8, 9.6), mesh(merge([...slab(12, 8, 9.6), part(box(13, .5, 9), 0x9aa3a8, { y: 10.2 }),
    part(new THREE.CylinderGeometry(1.4, 1.4, 2, 16).rotateX(Math.PI / 2), 0xd8bf6a, { x: -3, y: 1.4, z: 6 })])))
  const hqSign = signMesh('TJUSTERBY HÖ', 10, 1.6, { w: 512, h: 80, bg: '#2f6b3a', fg: '#f4f1ea', font: '800 46px Rubik, sans-serif' })
  hqSign.position.set(0, 12, 0)
  hq.add(hqSign)
  hq.position.set(kx + 1, ky - .2, kz); hq.rotation.y = .35
  hq.visible = false
  hq.userData.kind = 'hq'
  scene.add(hq)
  let hqShown = false

  const kcrane = crane()
  kcrane.scale.setScalar(1.9)
  kcrane.visible = false
  scene.add(kcrane)
  let krepShown = 0, krepBuild = null
  function setKrep(n, animate, reduce) {
    if (n < krepShown || !animate) {
      towers.forEach((t, i) => { t.visible = i < n; t.scale.y = t.userData.s })
      krepShown = n; krepBuild = null; kcrane.visible = false
      return
    }
    if (n > krepShown && !krepBuild) {
      const i = krepShown, t = towers[i]
      t.visible = true; t.scale.y = .001
      kcrane.position.set(t.position.x + 9, ky, t.position.z - 7); kcrane.visible = true
      krepBuild = { i, t: 0, dur: reduce ? .3 : 8 }
    }
  }
  let krepWant = 0
  function updateKrep(t, dt, reduce) {
    if (!krepBuild) { if (krepWant > krepShown) setKrep(krepWant, true, reduce); return }
    const b = krepBuild, tw = towers[b.i]
    b.t += dt
    const p = Math.min(1, b.t / b.dur)
    tw.scale.y = Math.max(.001, smooth(0, 1, p) * tw.userData.s)
    kcrane.userData.jib.rotation.y = t * .5
    if (!reduce && Math.random() < dt * 12) emit.puff(tw.position.x + (Math.random() - .5) * 14, ky + 1, tw.position.z + (Math.random() - .5) * 14, { color: 0xa88a62, size: 5, grow: 12, life: 2, rise: 2, drift: 3 })
    if (p >= 1) {
      krepShown = b.i + 1; krepBuild = null; kcrane.visible = false
      if (!reduce) emit.burst(tw.position.x, ky + 20, tw.position.z, 40, { color: 0xffd35a, size: 2, grow: 1, life: 1.4, rise: 8, speed: 16, bright: true, alpha: 1 })
    }
  }

  // sausage party
  const party = new THREE.Group()
  party.add(mesh(merge([
    part(cyl(1.3, 1.1, .8, 12), 0x222222, { y: 2.2 }), ...[0, 1, 2].map(k => part(cyl(.08, .08, 2.2, 4), 0x333333, { x: Math.cos(k * 2.1), z: Math.sin(k * 2.1) })),
    ...[-.6, -.2, .2, .6].map(z => part(cyl(.18, .18, 1.6, 6).rotateZ(Math.PI / 2), 0xb5452e, { y: 3.1, z })),
    part(box(6, .2, 2.4), 0xa87a4a, { x: 5, y: 2 }), part(box(.2, 2, 2), 0x7a5a3a, { x: 2.4 }), part(box(.2, 2, 2), 0x7a5a3a, { x: 7.6 }),
    part(cyl(.1, .1, 8, 4), 0xdddddd, { x: -4, z: -3 }),
  ])))
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2), new THREE.MeshStandardMaterial({ map: signTexture('KORV', { w: 128, h: 80, bg: '#e4b45c', fg: '#6a2a10', font: '800 40px Rubik, sans-serif' }), side: THREE.DoubleSide }))
  flag.position.set(-2.4, 7, -3)
  party.add(flag)
  const guests = []
  // in a ring round the grill (at 0, 0) and the table (x 2 to 8, z ±1.2)
  for (let k = 0; k < 8; k++) { const p = person(k + 2, false); const a = k / 8 * 6.28; p.position.set(Math.cos(a) * 7 + 3.5, 0, Math.sin(a) * 4); p.rotation.y = -a - Math.PI / 2; party.add(p); guests.push(p) }
  at(party, ...SITES.party, .2)
  party.visible = false
  const smoke = emit.add({ x: SITES.party[0], y: L.height(...SITES.party) + 4, z: SITES.party[1], rate: 4, size: 2.4, grow: 9, life: 3, color: 0xcfcfcf, rise: 3.5, drift: 1, on: false })
  let partyT = 0

  // envelopes in flight and golden bales
  const flights = []
  let golden = null
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: .9, roughness: .25, emissive: 0x7a5200, emissiveIntensity: .6 })

  // pulse rings that point at something new
  const rings = []
  function beacon(x, z, color = 0xe4b45c) {
    const m = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }))
    m.position.set(x, L.height(x, z) + 1.2, z)
    m.renderOrder = 4
    scene.add(m)
    rings.push({ m, t: 0 })
  }

  return {
    towers, hq, kreppelby: KREPPELBY, krepStGroup: kst.group,
    risers, dcs, depotObj, schaktObj, stromObj, biltemaObj, benkkuObj, rinkObj, swimObj, stationGroup: st.group, borgaStGroup: bst.group,
    airport: air,
    station: st,
    sync(S) {
      setDC(S.dc)
      const rp = S.railProgress
      rail.show(rp)
      rail.plan(S.railPlan && rp === 0)
      airStakes.visible = !!S.airPlan && !S.air && airLevel === 0
      st.group.visible = !!S.station
      bst.group.visible = rp >= 1
      kst.group.visible = !!S.krepSt && rp >= 1
      vehicles.trains.setStops([bst.s, S.station ? st.s : null, S.krepSt ? kst.s : null].filter(s => s !== null))
      depotObj.visible = !!S.depot
      plant.set(S.strom)
      biltemaObj.visible = !!S.biltema
      benkkuObj.visible = !!S.benkku; statue.set(S.benkku === 'down', false)
      salmon.on = !!S.lax && !S.damm
      damm.visible = !!S.damm
      schaktObj.visible = S.grav > 0; yard.set(Math.min(S.grav || 0, SCHAKT_MAX), S.kross)
      rinkObj.visible = !!S.rink
      swimObj.visible = !!S.swim; swimSteam.on = !!S.swim
      stops.forEach(s => { s.visible = !!S.busStops })
      const n = Math.min(people.length, Math.round(S.ang / 7))
      people.forEach((p, i) => { p.p.visible = i < n })
      // 3 tractors at the start of the blockade, one more for every 10 % of anger above it, up to 8
      blockWant = S.blockade ? Math.min(blockers.length, 3 + Math.floor(Math.max(0, S.ang - 30) / 10)) : 0
      police.visible = !!S.police
      if (!!S.hq !== hqShown) {
        hqShown = !!S.hq; hq.visible = hqShown
        if (hqShown && S.animate) { riser(hq, 2.4); risers.push(hq); emit.burst(kx, ky + 2, kz, 40, { color: 0xa88a62, size: 6, grow: 14, life: 2.4, rise: 2, speed: 14 }) }
        else hq.scale.set(1, 1, 1)
      }
      krepWant = S.krep || 0
      if (!S.animate || krepWant < krepShown) setKrep(krepWant, false)
      W.ready = true
    },
    // airport build animation to the end (the first flight); resolves when finished
    buildAirport(dur) {
      return new Promise(res => { airBuild = { t: 0, dur, from: airLevel, to: 5, res } })
    },
    setAirport(stage) { airBuild = null; airLevel = stage === 2 ? 5 : 0; air.setStage(stage) },
    // the airport's stages: level 0…4 as the stages are bought; animate: build up to it, else jump there
    airLevel(level, animate, dur = 6) {
      if (level === airLevel && !airBuild) return
      if (!animate || level < airLevel) { airBuild = null; airLevel = level; air.setLevel(level); return }
      airBuild = { t: 0, dur, from: airLevel, to: level }
    },
    // where: the school (a sausage party) by default, or the Laxfest in Saxby
    party(dur = 28, where = SITES.party) {
      const [x, z] = where, y = L.height(x, z)
      party.position.set(x, y + .2, z); smoke.x = x; smoke.y = y + 4; smoke.z = z
      partyT = dur; party.visible = true; smoke.on = true
    },
    envelope(from = SITES.manor, to = SITES.townhall) {
      return new Promise(res => {
        const m = envelope(); scene.add(m)
        const a = new THREE.Vector3(from[0], L.height(...from) + 8, from[1]), b = new THREE.Vector3(to[0], L.height(...to) + 14, to[1])
        flights.push({ m, a, b, t: 0, dur: 2.4, res })
      })
    },
    spawnGolden() {
      const r = Math.random, cand = L.fields.filter(f => f.x > 40 && f.x < 960 && f.z > -20 && f.z < 700)
      const f = cand[Math.floor(r() * cand.length)]
      const g = new THREE.Group()
      const bale = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 4, 24).rotateX(Math.PI / 2), goldMat)
      bale.castShadow = true
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.6, 90, 16, 1, true).translate(0, 45, 0), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: .3, depthWrite: false, side: THREE.DoubleSide }))
      g.add(bale, beam)
      g.position.set(f.x, L.height(f.x, f.z) + 3.6, f.z)
      g.userData.kind = 'golden'
      scene.add(g)
      golden = { g, bale, t: 0, life: 22 }
      return { x: f.x, z: f.z }
    },
    get golden() { return golden?.g },
    takeGolden() {
      if (!golden) return null
      const p = golden.g.position.clone()
      emit.burst(p.x, p.y, p.z, 50, { color: 0xffd35a, size: 2, grow: 1, life: 1.4, rise: 8, speed: 16, bright: true, alpha: 1 })
      scene.remove(golden.g); golden = null
      return p
    },
    beacon,
    // the end of the bad ending: the data centres sink into the ground (k: 0 … 1)
    sinkDCs(k) {
      for (const d of dcs) { d.scale.y = Math.max(.001, 1 - k); d.visible = k < 1 }
      for (const e of dcEmit) e.on = k < .2
    },
    // the villagers pull Benkku over (sync puts it straight on its back; this lets it fall)
    benkkuFall() {
      statue.set(true, true)
      const [x, z] = SITES.benkku
      emit.burst(x, L.height(x, z) + 1, z - 6, 30, { color: 0xc9b99a, size: 3, grow: 8, life: 2, rise: 3, speed: 10, alpha: .7 })
    },
    update(t, dt, night, still) {
      statue.update(dt)
      updateRisers(risers, dt)
      updateBlock(t, dt, still)
      updateKrep(t, dt, still)
      if (police.visible) blueMat.emissiveIntensity = Math.sin(t * 12) > 0 ? 3 : .2
      for (const p of crowd) if (extras.visible && !still) p.position.y = groundY(p.position.x, p.position.z) + Math.max(0, Math.sin(t * 5 + p.id)) * .5
      for (const d of dcs) for (const f of d.userData.fans) f.rotation.y += dt * 9
      ledMat2.emissiveIntensity = 1.2 + Math.sin(t * 7 + 1) * .4 + night * 1.5
      for (const p of people) if (p.p.visible && !still) {
        p.p.position.y = p.y + Math.max(0, Math.sin(t * 6 + p.ph)) * .7
        p.p.rotation.z = Math.sin(t * 3 + p.ph) * .08
      }
      if (rinkObj.visible) for (const k of rinkObj.userData.players) {
        const a = t * .9 + k.ph
        k.p.position.set(Math.sin(a) * k.r * 1.6, .3, Math.sin(a * 2) * k.r * .5)
        k.p.rotation.y = -Math.atan2(Math.cos(a * 2) * k.r, Math.cos(a) * k.r * 1.6)
      }
      if (partyT > 0) {
        partyT -= dt
        guests.forEach((g, i) => { g.position.y = Math.max(0, Math.sin(t * 5 + i)) * .3 })
        if (partyT <= 0) { party.visible = false; smoke.on = false }
      }
      for (let i = flights.length - 1; i >= 0; i--) {
        const f = flights[i]
        f.t += dt
        const k = Math.min(1, f.t / f.dur), e = k * k * (3 - 2 * k)
        f.m.position.lerpVectors(f.a, f.b, e)
        f.m.position.y += Math.sin(Math.PI * e) * 70
        f.m.rotation.set(Math.sin(t * 5) * .3, t * 6, Math.cos(t * 4) * .2)
        if (k >= 1) { scene.remove(f.m); emit.burst(f.b.x, f.b.y, f.b.z, 18, { color: 0xe4b45c, size: 1.6, life: 1.2, rise: 5, speed: 8, bright: true, alpha: 1 }); f.res(f.b); flights.splice(i, 1) }
      }
      if (golden) {
        golden.t += dt
        golden.bale.rotation.y = t * 1.6
        golden.bale.position.y = Math.sin(t * 2.5) * .6
        if (Math.random() < dt * 8) emit.puff(golden.g.position.x + (Math.random() - .5) * 5, golden.g.position.y + Math.random() * 3, golden.g.position.z + (Math.random() - .5) * 5, { color: 0xffe08a, size: 1.1, grow: 0, life: 1.2, rise: 4, bright: true, alpha: 1 })
        if (golden.t > golden.life) { scene.remove(golden.g); golden = null }
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i]
        r.t += dt
        const k = (r.t % 1.2) / 1.2
        r.m.scale.setScalar(4 + k * 34)
        r.m.material.opacity = (1 - k) * .9
        if (r.t > 3.6) { scene.remove(r.m); rings.splice(i, 1) }
      }
      if (airBuild) {
        airBuild.t += dt
        const p = Math.min(1, airBuild.t / airBuild.dur), x = lerp(airBuild.from, airBuild.to, smooth(0, 1, p))
        air.setLevel(x); airLevel = x
        for (const c of air.cranes) c.userData.jib.rotation.y = t * .4
        if (!still && Math.random() < dt * 14) { const [px, pz] = fromRunway(-AIR.len / 2 + AIR.len * clamp(x - 1, 0, 1), (Math.random() - .5) * 20 - (x > 2 ? 50 : 0)); emit.puff(px, L.airH + 1, pz, { color: 0xa88a62, size: 5, grow: 12, life: 2, rise: 2, drift: 3 }) }
        if (p >= 1) { const r = airBuild.res; airBuild = null; r?.() }
      }
      if (air.done.visible) air.sock.rotation.y = Math.sin(t * .3) * .4
    },
  }
}
