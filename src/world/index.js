// The 3D world: builds the diorama and exposes a small API to the game UI.
import * as THREE from 'three'
import { MapControls } from 'three/addons/controls/MapControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { AIR, KREPPELBY } from '../data.js'
import { BOARD, BW, BD, clamp, lerp, smooth, rng } from './geo.js'
import { buildLand, SITES, DC_SPOTS, TJ } from './land.js'
import { buildListener } from './listen.js'
import { buildTerrain } from './terrain.js'
import { buildTabletop } from './tabletop.js'
import { planTrees, buildTrees, buildBoats, buildGulls, wind } from './nature.js'
import { buildTowns, buildBales, windowMats } from './towns.js'
import { buildRoads, buildRail } from './infra.js'
import { buildVehicles } from './vehicles.js'
import { buildSites } from './sites.js'
import { buildParticles } from './particles.js'
import { buildOverlay } from './overlay.js'
import { buildGem, gemifyScene, inGem, STAGE_VIEW } from './gem.js'
import { NIGHT_MATS } from './kit.js'
import { buildWinter, snowifyScene, snowSpot } from './winter.js'
import { buildFlood, HAMMARS } from './flood.js'

const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
// how long (s) the dump trucks drive to a big project's building site after it is bought, before going back to the towns
const JOB_TIME = 480

export async function createWorld(container, hooks, opts = {}) {
  const reduce = !!opts.reduceMotion
  // Lovisa (lovisa.js): built the first time the player goes there; where: the board on show, 'main' or 'lovisa'
  let lv = null, where = 'main'
  const quality = opts.quality === 'low' ? 'low' : 'high'
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(devicePixelRatio, quality === 'high' ? 2 : 1))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.info.autoReset = false
  renderer.domElement.className = 'gl3d'
  renderer.domElement.tabIndex = 0
  renderer.domElement.setAttribute('aria-label', '3D-modell av Tjusterby, Borgå och Sköldvik. Dra för att panorera, högerklicka och dra för att vrida, scrolla för att zooma.')
  container.prepend(renderer.domElement)

  const scene = new THREE.Scene()
  const bg = new THREE.Color(0x15382b)
  scene.background = bg
  scene.fog = new THREE.Fog(bg, 2100, 5000)
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture
  scene.environmentIntensity = .5

  const camera = new THREE.PerspectiveCamera(36, 1, 3, 9000)
  const controls = new MapControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = .09
  controls.minDistance = 28
  controls.maxDistance = 1950
  controls.maxPolarAngle = 1.36
  controls.minPolarAngle = .1
  controls.zoomToCursor = true
  controls.zoomSpeed = 1.2
  controls.listenToKeyEvents(renderer.domElement)
  controls.keyPanSpeed = 22

  // lights
  const hemi = new THREE.HemisphereLight(0xcfe6ff, 0x5d6b3a, .9)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight(0xfff4e0, 3)
  sun.castShadow = true
  const sc = sun.shadow.camera
  sc.left = -780; sc.right = 780; sc.top = 780; sc.bottom = -780; sc.near = 50; sc.far = 2800
  sun.shadow.mapSize.set(quality === 'high' ? 4096 : 2048, quality === 'high' ? 4096 : 2048)
  sun.shadow.bias = -.0004
  sun.shadow.normalBias = .6
  const C = new THREE.Vector3(BOARD.x0 + BW / 2, 0, BOARD.z0 + BD / 2)
  sun.target.position.copy(C)
  scene.add(sun, sun.target)
  const moon = new THREE.DirectionalLight(0x8fb0ff, 0)
  moon.position.set(C.x - 400, 700, C.z + 300); moon.target.position.copy(C)
  scene.add(moon, moon.target)

  // ---------- build the world ----------
  const step = async () => new Promise(r => setTimeout(r, 0))
  const progress = opts.onProgress || (() => {})
  progress('Mäter upp landskapet…')
  await step()
  const L = buildLand()
  const plan = planTrees(L)
  const listen = buildListener(L, plan.trees)
  progress('Målar åkrarna…')
  await step()
  const terrain = buildTerrain(L, scene, { clusters: plan.clusters }, { low: quality === 'low' })
  const emit = buildParticles(scene)
  // dice, play money, spare houses and the compass you can throw (tabletop.js)
  const tabletop = buildTabletop(L, scene, { renderer, emit, top: terrain.top, table: terrain.tableY, low: quality === 'low', reduce })
  tabletop.onHit = (k, kind) => hooks.onCompassHit?.(k, kind)
  progress('Planterar granskogen…')
  await step()
  buildTrees(L, plan, scene)
  progress('Bygger Borgå…')
  await step()
  const towns = buildTowns(L, scene, emit)
  const bales = buildBales(L, scene)
  const infra = buildRoads(L, scene)
  const rail = buildRail(L, scene)
  progress('Tankar traktorerna…')
  await step()
  const tripHooks = {
    onTrip: (kind, pos) => { const t = hooks.tripText?.(kind); if (t) overlay.pop(pos, t) },
  }
  const vehicles = buildVehicles(L, scene, infra, rail, emit, tripHooks)
  // unseen(p): off-screen, or too far away to notice a car coming or going (used to thin the traffic at night)
  const frustum = new THREE.Frustum(), viewProj = new THREE.Matrix4()
  const unseen = p => p.distanceTo(camera.position) > 600 || !frustum.containsPoint(p)
  const sites = buildSites(L, scene, rail, emit, vehicles)
  const boats = buildBoats(L, scene)
  const gulls = buildGulls(scene)
  const overlay = buildOverlay(container, L)
  const gem = buildGem(L, scene, emit, { low: quality === 'low' })
  const winter = buildWinter(scene, { water: terrain.water, boats: boats.objects, quality, reduce })
  winter.set(opts.winter, true)
  // after everything else is built: it collects what stands in Hammars
  const flood = buildFlood(L, scene, { terrain: terrain.terrain, groundCanvas: terrain.groundCanvas, groundTex: terrain.groundTex, texScale: terrain.texScale, board: BOARD, emit })
  // snow first: its patch has to sit inside gemify's (see winter.js)
  snowifyScene(scene); gemifyScene(scene)

  // ---------- size ----------
  let W = 1, H = 1, pxScale = 1
  function resize() {
    W = Math.max(1, container.clientWidth); H = Math.max(1, container.clientHeight)
    renderer.setSize(W, H, false)
    camera.aspect = W / H
    camera.updateProjectionMatrix()
    pxScale = H * renderer.getPixelRatio() / (2 * Math.tan(camera.fov * Math.PI / 360))
    emit.setScale(pxScale)
    lv?.emit.setScale(pxScale)
  }
  new ResizeObserver(resize).observe(container)
  resize()

  // ---------- camera moves ----------
  const home = () => {
    const narrow = W / H < 1.1
    return narrow ? { target: [330, 0, 250], dist: 560, phi: .95, theta: 0 } : { target: [520, 0, 410], dist: 1620, phi: .8, theta: 0 }
  }
  function setView(v) {
    controls.target.set(...v.target)
    camera.position.setFromSpherical(new THREE.Spherical(v.dist, v.phi, v.theta)).add(controls.target)
    controls.update()
  }
  setView(home())
  let fly = null, follow = null, cine = null
  // map: the board the view is on; a flight meant for the main map does nothing while the player is in Lovisa
  function flyTo(v, dur = 2.4, map = 'main') {
    if (map !== where) return
    if (reduce) { setView(v); return }
    follow = null
    const off = new THREE.Vector3().subVectors(camera.position, controls.target)
    const sph = new THREE.Spherical().setFromVector3(off)
    let dTheta = v.theta - sph.theta
    while (dTheta > Math.PI) dTheta -= Math.PI * 2
    while (dTheta < -Math.PI) dTheta += Math.PI * 2
    fly = { t: 0, dur, from: { target: controls.target.clone(), dist: sph.radius, phi: sph.phi, theta: sph.theta }, to: { target: new THREE.Vector3(...v.target), dist: v.dist, phi: v.phi, theta: sph.theta + dTheta } }
  }
  // grabbing the map stops a flight; a followed vehicle stays followed while the view turns or zooms, and is let go
  // only when the map is dragged sideways (a pan: the left button or one finger; with Ctrl, Shift or Cmd MapControls
  // turns the left button into a rotation and the right one into a pan) by more than a click's worth
  controls.addEventListener('start', () => { fly = null })
  let panFrom = null
  renderer.domElement.addEventListener('pointerdown', e => {
    const mod = e.ctrlKey || e.metaKey || e.shiftKey
    const pan = e.pointerType === 'touch' ? e.isPrimary : (e.button === 0 && !mod) || (e.button === 2 && mod)
    panFrom = pan ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null
  })
  renderer.domElement.addEventListener('pointermove', e => {
    if (!panFrom || !follow || e.pointerId !== panFrom.id || Math.hypot(e.clientX - panFrom.x, e.clientY - panFrom.y) < 6) return
    panFrom = null; follow = null; hooks.onFollow?.(null)
  })
  addEventListener('pointerup', () => { panFrom = null })
  const view = (x, z, dist = 260, phi = .9, theta = 0) => ({ target: [x, Math.max(0, (where === 'lovisa' ? lv.L : L).height(x, z)), z], dist, phi, theta })

  // ---------- day and night ----------
  // tod: .34 is midday, .85 midnight; switching eases forward through dusk or dawn
  const DAY_T = .34, NIGHT_T = .85
  let tod = opts.night ? NIGHT_T : DAY_T, todTo = tod
  const sunCol = new THREE.Color(), tmp = new THREE.Color(), lightTint = new THREE.Color()
  const C_DAY = new THREE.Color(), C_NIGHT = new THREE.Color(), C_DUSK = new THREE.Color()
  // the colour theme (main.js) sets what surrounds the board: the sky by day, at night and at dusk, and the table.
  // OLED has no table at all, so the board stands in a black void (and no snow or paperclips land around it)
  const THEMES = {
    green: [0x15382b, 0x07140f, 0x3a2f2a, 0x173d2f],
    light: [0xd8dbcf, 0x07140f, 0x8a7a6a, 0xc4c6b6],
    oled: [0x000000, 0x000000, 0x000000, null],
  }
  let themeTable = null
  function applyTable() {
    for (const t of [terrain, lv?.terrain]) if (t) { t.table.visible = themeTable != null; if (themeTable != null) t.table.material.color.set(themeTable) }
    tabletop.props.visible = themeTable != null
  }
  function setTheme(name) {
    const [d, n, k, tb] = THEMES[name] || THEMES.green
    C_DAY.set(d); C_NIGHT.set(n); C_DUSK.set(k)
    themeTable = tb
    applyTable()
  }
  setTheme(opts.theme)
  let night = 0, winterK = 0

  // stars: a dome of points that travels with the camera, so they sit at infinity; they fade in with the night
  // and are seen above the horizon behind the table, when the camera tilts up
  const stars = (() => {
    const n = quality === 'high' ? 1600 : 800, r = rng(77), R = 5000
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const y = r.range(-.04, 1), a = r() * Math.PI * 2, h = Math.sqrt(1 - y * y)
      pos.set([Math.cos(a) * h * R, y * R, Math.sin(a) * h * R], i * 3)
      // mostly faint, a few bright; a little warm or cool
      const b = .25 + .75 * r() ** 3, w = r.range(-.08, .08)
      col.set([b * (1 + w), b, b * (1 - w)], i * 3)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
    const cv = document.createElement('canvas'); cv.width = cv.height = 32
    const g = cv.getContext('2d'), grad = g.createRadialGradient(16, 16, 0, 16, 16, 16)
    grad.addColorStop(0, '#fff'); grad.addColorStop(.35, 'rgba(255,255,255,.7)'); grad.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grad; g.fillRect(0, 0, 32, 32)
    const mat = new THREE.PointsMaterial({
      size: 3.2 * renderer.getPixelRatio(), sizeAttenuation: false, map: new THREE.CanvasTexture(cv), vertexColors: true,
      transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false,
    })
    mat.userData.noGem = true
    const pts = new THREE.Points(geo, mat)
    pts.frustumCulled = false; pts.visible = false
    scene.add(pts)
    return pts
  })()

  function applyTime() {
    // the sun is up for ~70 % of the cycle
    const day = tod < .7, sa = day ? tod / .7 * Math.PI : Math.PI + (tod - .7) / .3 * Math.PI
    const sinE = day ? Math.sin(sa) * .82 + .1 : Math.sin(sa) * .5 + .1
    const e = Math.asin(clamp(sinE, -1, 1)), ce = Math.cos(Math.max(e, .1))
    const dir = new THREE.Vector3(Math.cos(sa) * ce, Math.max(Math.sin(e), .12), Math.abs(Math.sin(sa)) * ce * .9 + .25).normalize()
    sun.position.copy(C).addScaledVector(dir, 1400)
    const up = smooth(-.04, .16, sinE)
    night = 1 - smooth(-.1, .08, sinE)
    sunCol.set(0xffa860).lerp(tmp.set(0xfff3e2), smooth(.08, .5, sinE))
    sun.color.copy(sunCol)
    sun.intensity = 3.1 * up
    moon.intensity = .7 * night
    hemi.color.set(0xcfe6ff).lerp(tmp.set(0x33457a), night)
    hemi.groundColor.set(0x5d6b3a).lerp(tmp.set(0xa9b4bf), winterK).lerp(tmp.set(0x0e1622), night)
    hemi.intensity = lerp(.95, .45, night)
    scene.environmentIntensity = lerp(.5, .14, night)
    if (lv) lv.scene.environmentIntensity = scene.environmentIntensity
    const dusk = (1 - Math.abs(smooth(-.1, .3, sinE) * 2 - 1)) * (1 - night * .6)
    bg.copy(C_DAY).lerp(C_NIGHT, night).lerp(C_DUSK, dusk * .35)
    scene.fog.color.copy(bg)
    stars.material.opacity = smooth(.3, 1, night)
    stars.visible = stars.material.opacity > .01
    for (const m of windowMats) m.emissiveIntensity = night * 1.15
    for (const [m, d, n] of NIGHT_MATS) m.emissiveIntensity = lerp(d, n, night)
    lightTint.setRGB(1, 1, 1).lerp(tmp.setRGB(.32, .38, .55), night)
    emit.setLight(lightTint)
    lv?.emit.setLight(lightTint)
  }
  applyTime()

  // ---------- picking ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2()
  let hover = null, mouse = null, down = null
  const pickables = () => where === 'lovisa' ? lv.pickables() : [bales.mesh, sites.golden, ...vehicles.all, ...sites.dcs, ...sites.towers, sites.hq, sites.depotObj, sites.schaktObj, sites.stromObj, sites.biltemaObj, sites.benkkuObj, sites.rinkObj, sites.swimObj, sites.stationGroup, sites.borgaStGroup, sites.krepStGroup, sites.airport.done, towns.kungsObj].filter(o => o && o.visible !== false)
  function pick(x, y) {
    const r = renderer.domElement.getBoundingClientRect()
    ndc.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const hit = ray.intersectObjects(pickables(), true)[0]
    if (!hit) return null
    if (hit.object === bales.mesh) return { kind: 'bale', index: hit.instanceId, point: hit.point }
    let o = hit.object
    while (o && !o.userData.kind) o = o.parent
    if (!o) {
      if (sites.airport.done.visible) { let p = hit.object; while (p) { if (p === sites.airport.done) return { kind: 'airport', obj: p, point: hit.point }; p = p.parent } }
      return null
    }
    return { kind: o.userData.kind, obj: o, point: hit.point }
  }
  for (const t of sites.towers) t.userData.kind = 'krep'
  for (const [obj, kind] of [[sites.depotObj, 'depot'], [sites.schaktObj, 'schakt'], [sites.stromObj, 'strom'], [sites.biltemaObj, 'biltema'], [sites.benkkuObj, 'benkku'], [sites.rinkObj, 'rink'], [sites.swimObj, 'swim'], [sites.stationGroup, 'station'], [sites.borgaStGroup, 'borgaSt'], [sites.krepStGroup, 'krepSt'], [towns.kungsObj, 'kungsporten']]) obj.userData.kind = kind
  const el = renderer.domElement
  el.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() } })
  el.addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY }; overlay.moveTip(e.clientX, e.clientY) })
  el.addEventListener('pointerleave', () => { mouse = null; overlay.tip(null); el.style.cursor = '' })
  el.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6 || performance.now() - down.t > 600 || e.button !== 0) return
    const h = pick(e.clientX, e.clientY)
    if (!h) return
    if (h.kind === 'bale') {
      bales.hit(h.index)
      const p = bales.spots[h.index]
      const text = hooks.onBale?.()
      if (text) overlay.pop({ x: p.x, y: p.y + 2, z: p.z }, text)
      emit.burst(p.x, p.y + 2.5, p.z, 6, { color: 0xd9c77b, size: 1, grow: 1, life: .8, rise: 4, speed: 5, alpha: .9 })
    } else if (h.kind === 'golden') {
      const pos = sites.takeGolden()
      const text = hooks.onGolden?.()
      if (pos && text) overlay.pop(pos, text, 'big gold')
    } else if (h.kind === 'borgaSt') travel('lovisa')
    else if (h.kind === 'lovisaSt') travel('main')
    else if (['lastbil', 'dumper', 'buss', 'tag', 'traktor', 'flyg', 'gods', 'bonde', 'lovisaGods'].includes(h.kind)) {
      follow = h.kind === 'tag' ? h.obj : h.obj
      fly = null
      hooks.onFollow?.(h.kind)
    } else {
      const p = h.obj.position
      flyTo(view(p.x, p.z, 150, .85, 0), 2.4, where)
    }
  })
  el.addEventListener('dblclick', e => {
    const r = el.getBoundingClientRect()
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const hit = ray.intersectObject((where === 'lovisa' ? lv.terrain : terrain).terrain)[0]
    if (hit) { const sph = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)); flyTo({ target: hit.point.toArray(), dist: Math.max(70, sph.radius * .45), phi: sph.phi, theta: sph.theta }, 1.2, where) }
  })
  // the compass: grabbed before the map controls see the press (capture phase), dragged and thrown (tabletop.js)
  let tossing = null
  const tossRay = e => {
    const r = el.getBoundingClientRect()
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1)
    ray.setFromCamera(ndc, camera)
    return ray
  }
  container.addEventListener('pointerdown', e => {
    if (e.target !== el || e.button !== 0 || tossing != null || where !== 'main' || !tabletop.grab(tossRay(e))) return
    e.stopPropagation(); e.preventDefault()
    tossing = e.pointerId; down = null
    el.style.cursor = 'grabbing'; overlay.tip(null)
  }, true)
  addEventListener('pointermove', e => { if (e.pointerId === tossing) tabletop.drag(tossRay(e)) })
  const letGo = e => { if (e.pointerId !== tossing) return; tossing = null; tabletop.release(); el.style.cursor = '' }
  addEventListener('pointerup', letGo)
  addEventListener('pointercancel', letGo)
  function updateHover() {
    if (!mouse || tossing != null) return
    {
      const r = el.getBoundingClientRect()
      ndc.set((mouse.x - r.left) / r.width * 2 - 1, -(mouse.y - r.top) / r.height * 2 + 1)
      ray.setFromCamera(ndc, camera)
      if (where === 'main' && tabletop.hit(ray)) { hover = 'kompass'; el.style.cursor = 'grab'; overlay.tip(hooks.tip?.('kompass') || null, mouse.x, mouse.y); return }
    }
    const h = pick(mouse.x, mouse.y)
    const key = h ? h.kind + (h.index ?? '') + (h.obj?.id ?? '') : null
    el.style.cursor = h ? 'pointer' : ''
    if (!h) { overlay.tip(null); hover = null; return }
    hover = key
    overlay.tip(hooks.tip?.(h.kind, h) || null, mouse.x, mouse.y)
  }

  // ---------- state sync ----------
  const state = { dc: 0, rail: false, railP: 0, station: false, air: null, end: null }
  let frozen = false, endAnim = null
  let railAnim = null
  const shown = {}
  function sync(G) {
    vehicles.tractors.set(G.traktor)
    vehicles.tractors.setTurbo(!!G.turbo)
    vehicles.trucks.set(G.lastbil)
    vehicles.hax.pave(G.haxPaved); infra.pave(G.haxPaved)
    vehicles.dumpers.set(G.dumper || 0); vehicles.dumpers.sponsors(G.jok || [], G.jokBust); vehicles.dumpers.mode(G.dumpMode || 'work')
    vehicles.buses.set(G.buss)
    if (G.rail && !state.rail) {
      state.rail = true
      if (G.animate && !reduce) { railAnim = { t: 0, dur: 7 }; flyTo(view(520, 190, 820, .78, 0), 2.6) }
      else state.railP = 1
    }
    if (!G.rail) { state.rail = false; state.railP = 0 }
    vehicles.trains.set(state.railP >= 1 ? G.tag : 0, 3)
    vehicles.trains.setFreight(G.freight || 0)
    // the airport, stage by stage: go and watch each one being built
    if ((G.airLevel || 0) !== (state.airLevel || 0) && G.air !== 'done' && G.air !== 'building') {
      sites.airLevel(G.airLevel || 0, G.animate && !reduce)
      if ((G.airLevel || 0) > (state.airLevel || 0) && G.animate && !reduce) flyTo(view(AIR.x, AIR.y - 20, 330, .88, 0), 2.4)
    }
    state.airLevel = G.airLevel || 0
    if (G.station && !state.station) overlay.label('station', 'Tjusterby C', SITES.station[0], SITES.station[1] + 14)
    if (!G.station) overlay.unlabel('station')
    if (!G.air) overlay.unlabel('air')
    state.station = G.station
    sites.sync({
      dc: G.dc, railProgress: state.railP, railPlan: G.railPlan, airPlan: G.airPlan, air: G.air, station: G.station && state.railP >= 1,
      depot: G.depot, grav: G.grav, kross: G.kross, strom: G.strom, biltema: G.biltema, benkku: G.benkku, lax: G.lax, damm: G.damm, schakt: G.grav > 0, rink: G.rink, swim: G.swim, busStops: G.busStops, krepSt: G.krepSt, ang: G.ang, blockade: G.blockade, police: G.police, krep: G.krep, hq: G.hq, animate: G.animate,
    })
    // the sea rises in Hammars; the first time, the camera goes to have a look
    if (!!G.flood !== flood.on) {
      flood.set(G.flood, !G.animate || reduce)
      if (G.flood && G.animate && !reduce) flyTo(view(HAMMARS[0], HAMMARS[1] + 6, 240, .8, 0), 2.6)
    }
    // the blockade: have a look when it starts
    if (G.blockade && !state.blockade && G.animate && !reduce) flyTo(view(268, 322, 170, .9, .35), 2.4)
    state.blockade = G.blockade
    if (G.police && !state.police && G.animate) flyTo(view(SITES.manor[0] - 6, SITES.manor[1] + 10, 120, .9, 0), 2.4)
    state.police = G.police
    // Kreppelby: go and watch each skyscraper go up; with all four it is a metropolis, and labelled like one
    if ((G.krep || 0) > (state.krep || 0) && G.animate && !reduce) { const v = view(KREPPELBY[0], KREPPELBY[1], 330, 1.08, 0); v.target[1] += 28; flyTo(v, 2.6) }
    if ((G.krep >= 4) !== (state.krep >= 4)) {
      if (G.krep >= 4) overlay.label('krepbig', 'Metropolen Kreppelby', KREPPELBY[0] - 10, KREPPELBY[1] + 44, 'big')
      else overlay.unlabel('krepbig')
    }
    state.krep = G.krep || 0
    if (G.hq && !state.hq && G.animate && !reduce) flyTo(view(KREPPELBY[0], KREPPELBY[1], 200, .9, 0), 2.4)
    state.hq = !!G.hq
    if (G.air === 'done' && state.air !== 'done') { sites.setAirport(2); vehicles.plane.show(true); overlay.label('air', 'Helsingfors-Tjusterby flygplats', AIR.x, AIR.y - 70, 'big') }
    if (!G.air && state.air) { sites.setAirport(0); vehicles.plane.show(false) }
    state.air = G.air
    for (const k of ['depot', 'schakt', 'biltema', 'rink', 'swim', 'station', 'busStops', 'krepSt']) {
      const on = k === 'schakt' ? G.grav > 0 : G[k]
      if (on && shown[k] === false && G.animate) {
        const p = { depot: SITES.depot, schakt: SITES.schakt, biltema: SITES.biltema, rink: SITES.rink, swim: SITES.swim, station: SITES.station, busStops: SITES.busA, krepSt: SITES.krepSt }[k]
        sites.beacon(p[0], p[1])
        if (!reduce) flyTo(view(p[0], p[1], 210, .88, 0), 2.2)
      }
      shown[k] = !!on
    }
    // GEM-1: the paperclip front, frozen traffic once the board is gone, the end
    const gst = G.gem ?? null
    if (gst !== gem.stage) {
      gem.set(gst, !G.animate || reduce)
      if (gst == null) vehicles.unstick()
      const v = gst === -1 ? [DC_SPOTS[0][0], DC_SPOTS[0][1] - 10, 330] : STAGE_VIEW[gst]
      if (v && G.animate && !reduce) flyTo(view(v[0], v[1], v[2], gst >= 4 ? .8 : .88, 0), 2.6)
    }
    frozen = gst != null && gst >= 5
    container.classList.toggle('gemworld', frozen)
    if (G.end === 'done') { gem.show(true); sites.sinkDCs(1) }
    if (!G.end && state.end) { gem.show(false); endAnim = null }
    state.end = G.end
    if (G.dc > state.dc && G.animate) { const [x, z] = DC_SPOTS[Math.min(G.dc, DC_SPOTS.length) - 1]; sites.beacon(x, z, 0x3ee08f) }
    state.dc = G.dc
    // Lovisa runs the same trains; without Östbanan (a new game) there is no way there, and the player comes home
    lastG = G
    lv?.sync(G, railDone())
    if (where === 'lovisa' && !railDone()) travel('main', true)
  }

  // ---------- travel between the boards ----------
  // Lights, stars and the sky go with the player to the scene on show; the camera keeps a view for each board.
  let lastG = null, travelling = null
  const railDone = () => !!lastG?.rail && state.railP >= 1
  const views = {}
  const fade = document.createElement('div')
  fade.className = 'mapfade'
  fade.innerHTML = '<p role="status"></p>'
  container.append(fade)
  // Lovisa from the town's side, the station across the tracks
  const lovisaView = () => view(600, 140, 330, .92, 0)
  function travel(to, now = false) {
    if (to === where) return Promise.resolve()
    if (travelling) return travelling
    travelling = (async () => {
      const say = t => { fade.firstChild.textContent = t }
      say(to === 'lovisa' ? 'Tåget går till Lovisa…' : 'Tåget går till Borgå…')
      if (!now) hooks.onTravel?.(to)
      fade.classList.add('on')
      if (!reduce && !now) await new Promise(r => setTimeout(r, 450))
      if (to === 'lovisa' && !lv) {
        const { buildLovisa } = await import('./lovisa.js')
        lv = await buildLovisa(container, { quality, reduce, winter: winter.on, step, progress: say, hooks })
        lv.scene.background = bg; lv.scene.fog = scene.fog; lv.scene.environment = scene.environment
        lv.emit.setScale(pxScale)
        applyTable()
        if (lastG) lv.sync(lastG, railDone())
      }
      views[where] = { target: controls.target.clone(), pos: camera.position.clone() }
      fly = cine = null
      if (follow) { follow = null; hooks.onFollow?.(null) }
      where = to
      const sc = to === 'lovisa' ? lv.scene : scene
      sc.add(hemi, sun, sun.target, moon, moon.target, stars)
      overlay.show(to === 'main'); lv?.overlay.show(to === 'lovisa')
      snowSpot(to === 'main')
      const v = views[to]
      if (v) { controls.target.copy(v.target); camera.position.copy(v.pos); controls.update() } else setView(lovisaView())
      hover = null
      hooks.onMap?.(to)
      fade.classList.remove('on')
      travelling = null
    })()
    return travelling
  }

  // ---------- loop ----------
  let last = performance.now(), t = 0, wt = 0, frames = 0, hoverAcc = 0, patchAcc = 0, fpsT = performance.now()
  function frame(now) {
    const dt = Math.min(.1, (now - last) / 1000)
    last = now
    t += dt
    if (tod !== todTo) {
      const left = (todTo - tod + 1) % 1, step = reduce ? 1 : dt * .28
      tod = step >= left ? todTo : (tod + step) % 1
    }
    renderer.info.reset()
    applyTime()
    // world time stops when everything has become paperclips
    if (!frozen) wt += dt
    wind.value = wt
    patchAcc += dt
    if (patchAcc > 1.5) { patchAcc = 0; snowifyScene(scene); gemifyScene(scene) }
    gem.update(dt, reduce)
    flood.update(wt, frozen ? 0 : dt, reduce, winterK > .5)
    if (endAnim) { endAnim.t += dt; sites.sinkDCs(smooth(.5, 3.5, endAnim.t)) }
    if (railAnim) {
      railAnim.t += dt
      state.railP = Math.min(1, railAnim.t / railAnim.dur)
      rail.show(state.railP)
      const f = rail.frontAt(state.railP)
      if (Math.random() < dt * 30) emit.puff(f.x, f.y + 1, f.z, { color: 0xa88a62, size: 4, grow: 10, life: 1.8, rise: 2, drift: 3 })
      if (state.railP >= 1) { railAnim = null; hooks.onRailDone?.() }
    }
    frustum.setFromProjectionMatrix(viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    // only the board on show is animated: the traffic runs on the world clock, so it is where it should be on the way
    // back. The main board's sites keep their timers (parties, beacons) going while the player is away.
    if (where === 'lovisa') lv.update(t, wt, frozen ? 0 : dt, night, reduce, unseen)
    else {
      vehicles.update(wt, frozen ? 0 : dt, reduce, gem.stage != null ? inGem : null, night, unseen)
      bales.update(dt)
      terrain.update(t)
      tabletop.setIce(winterK)
      tabletop.update(t)
      towns.ref.update(wt, night, gem.stage != null && gem.stage >= 3)
      if (!reduce && !frozen) { boats(wt, gem.stage != null ? inGem : null); gulls(wt) }
      emit.update(dt, reduce)
    }
    sites.update(t, dt, night, reduce)
    // camera: a scripted camera (cinematic) overrides flights and following
    if (cine) { fly = follow = null; setView(cine(dt)) } else if (fly) {
      fly.t += dt
      const k = easeInOut(Math.min(1, fly.t / fly.dur))
      controls.target.lerpVectors(fly.from.target, fly.to.target, k)
      camera.position.setFromSpherical(new THREE.Spherical(lerp(fly.from.dist, fly.to.dist, k), lerp(fly.from.phi, fly.to.phi, k), lerp(fly.from.theta, fly.to.theta, k))).add(controls.target)
      if (fly.t >= fly.dur) fly = null
    } else if (follow) {
      if (!follow.parent || follow.visible === false && follow.userData.kind !== 'tag') { follow = null; hooks.onFollow?.(null) }
      else {
        const p = new THREE.Vector3(); follow.getWorldPosition(p)
        const d = p.sub(controls.target).multiplyScalar(Math.min(1, dt * 4))
        controls.target.add(d); camera.position.add(d)
      }
    }
    controls.target.x = clamp(controls.target.x, BOARD.x0 - 60, BOARD.x1 + 60)
    controls.target.z = clamp(controls.target.z, BOARD.z0 - 60, BOARD.z1 + 60)
    controls.update()
    // the camera shudders while the paperclip front spreads
    const quake = reduce ? 0 : gem.shake, shakeOff = new THREE.Vector3()
    if (quake > .02) {
      const k = quake * camera.position.distanceTo(controls.target) * .0035
      shakeOff.set((Math.random() - .5) * k, (Math.random() - .5) * k, (Math.random() - .5) * k)
      camera.position.add(shakeOff)
    }
    stars.position.copy(camera.position)
    // both boards' seasons ease along (they share the snow), the one on show last
    const camD = camera.position.distanceTo(controls.target)
    if (where === 'lovisa') { winter.update(dt, camera, camD, pxScale, night, gem.stage != null && gem.stage >= 4); winterK = lv.winter.update(dt, camera, camD, pxScale, night) }
    else { lv?.winter.update(dt, camera, camD, pxScale, night); winterK = winter.update(dt, camera, camD, pxScale, night, gem.stage != null && gem.stage >= 4) }
    renderer.render(where === 'lovisa' ? lv.scene : scene, camera)
    camera.position.sub(shakeOff)
    ;(where === 'lovisa' ? lv.overlay : overlay).update(camera, W, H, dt)
    hoverAcc += dt
    if (hoverAcc > .08) { hoverAcc = 0; updateHover() }
    frames++
    if (now - fpsT > 2000) { api.fps = Math.round(frames * 1000 / (now - fpsT)); frames = 0; fpsT = now }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)

  const api = {
    sync,
    setView,
    screen(x, y, z) { const v = new THREE.Vector3(x, y, z).project(camera), r = el.getBoundingClientRect(); return { x: r.left + (v.x * .5 + .5) * r.width, y: r.top + (-v.y * .5 + .5) * r.height } },
    debugBale(i) { const p = bales.spots[i]; return { x: p.x, y: p.y + 1.4, z: p.z } },
    debugVehicle(k) { const o = vehicles.all.find(o => o.userData.kind === k && o.visible); if (!o) return null; const p = new THREE.Vector3(); o.getWorldPosition(p); return { x: p.x, y: p.y + 1.5, z: p.z } },
    fps: 0,
    get info() { return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, tex: renderer.info.memory.textures } },
    pop: (pos, text, cls) => overlay.pop(pos, text, cls),
    home: () => flyTo(home(), 1.8, where),
    // a place on the main map (a golden bale): from Lovisa the player is taken home first
    flyTo: async (x, z, dist, phi, theta) => { await travel('main'); flyTo(view(x, z, dist, phi, theta)) },
    // go to the other board: 'main' or 'lovisa'
    travel: to => travel(to),
    get where() { return where },
    // Pedro sabotages Jokerit's dump truck i (game.js decides it): it burns where it is, and the camera goes to look
    // a Laxfest in Saxby, by the rapids below Strömsberg
    laxfest() {
      sites.party(28, SITES.laxfest)
      sites.beacon(...SITES.laxfest, 0xe9b8a8)
      if (!reduce) flyTo(view(SITES.laxfest[0] - 12, SITES.laxfest[1], 110, .85, .3), 2)
    },
    benkkuFall: () => { sites.benkkuFall(); if (!reduce) flyTo(view(SITES.benkku[0], SITES.benkku[1], 80, .85, .3), 2) },
    // a gravel run to Hax, and the truck breaking down on the way
    haxGo: dur => vehicles.hax.go(dur),
    haxBreak: () => { const p = vehicles.hax.break(); if (p && !reduce) flyTo(view(p.x, p.z, 90, .9, .3), 2) },
    jokeritCrash: i => { const p = vehicles.dumpers.destroy(i); if (p && !reduce) flyTo(view(p.x, p.z, 90, .9, .3), 2) },
    stopFollow() { follow = null },
    setNight(on) { todTo = on ? NIGHT_T : DAY_T },
    setWinter(on) { winter.set(on); lv?.winter.set(on) },
    // where the compass is (for checking from the console)
    compassAt: () => tabletop.object.position.toArray().map(v => +v.toFixed(1)),
    dropCompass: (x, z) => tabletop.drop(x, z),
    setTheme,
    // graphics quality: resolution and shadows change now; terrain detail, snowfall and stars only on the next load
    setQuality(q) {
      const hi = q === 'high', s = hi ? 4096 : 2048
      renderer.setPixelRatio(Math.min(devicePixelRatio, hi ? 2 : 1))
      resize()
      stars.material.size = 3.2 * renderer.getPixelRatio()
      if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); sun.shadow.map?.dispose(); sun.shadow.map = null }
    },
    // what the camera hears (listen.js), with the eased night and winter so the sound crossfades with the light
    hear(dc) {
      const r = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), l = Math.hypot(r.x, r.z) || 1, p = camera.position
      const out = (where === 'lovisa' ? lv.listen : listen)(controls.target.x, controls.target.z, p.distanceTo(controls.target), r.x / l, r.z / l, [p.x, p.y, p.z], where === 'lovisa' ? 0 : dc)
      out.night = night; out.winter = winterK
      return out
    },
    // for scripted footage: fn(dt) returns a view { target, dist, phi, theta } every frame; null hands the camera back
    cinematic(fn) { cine = fn },
    setTimeOfDay(v) { tod = todTo = v },
    get night() { return night },
    async kuvert() {
      const p = await sites.envelope()
      return p
    },
    party() {
      sites.party()
      sites.beacon(...SITES.party, 0xff7a5c)
    },
    // a lobster dinner with the council at the town hall
    dinner() { sites.beacon(...SITES.townhall, 0xe4b45c) },
    spawnGolden() { return sites.spawnGolden() },
    get hasGolden() { return !!sites.golden },
    async buildAirport() {
      await travel('main', true)
      flyTo(view(AIR.x, AIR.y - 20, 330, .88, 0), 2.4)
      await sites.buildAirport(reduce ? .3 : 7)
      vehicles.plane.show(true)
      overlay.label('air', 'Helsingfors-Tjusterby flygplats', AIR.x, AIR.y - 70, 'big')
      state.air = 'done'
      if (!reduce) { follow = vehicles.plane.obj; hooks.onFollow?.('flyg') }
    },
    // the bad ending: the camera pulls back, the data centres sink and a giant paperclip rises
    async endGem() {
      await travel('main', true)
      follow = null; hooks.onFollow?.(null)
      flyTo(view(DC_SPOTS[0][0], DC_SPOTS[0][1] + 10, 520, .92, 0), 2.4)
      endAnim = { t: 0 }
      gem.rise(reduce ? .1 : 5.5)
      return new Promise(res => setTimeout(res, reduce ? 300 : 6500))
    },
    project(id) {
      const job = infra.routes.jobs[id]
      if (job) vehicles.dumpers.job(job, JOB_TIME)
      if (id === 'p_ostbanan') return
      const at = {
        p_lastbil: SITES.depot, p_kross: SITES.schakt, p_strom: SITES.strom, p_biltema: SITES.biltema, p_benkku: SITES.benkku, p_damm: SITES.damm, p_haxvag: [392, 34], p_hockey: SITES.rink, p_varme: SITES.swim, p_station: SITES.station, p_buss: SITES.busA, p_press: TJ, p_turbo: TJ,
        p_googol: DC_SPOTS[0], p_marbella: SITES.townhall, p_styrelse: SITES.townhall, p_lobby: SITES.townhall, p_pendel: SITES.station, p_kiosk: SITES.station, p_arskort: SITES.station,
        p_ensilage: TJ, p_plog: SITES.depot, p_nattbuss: SITES.busB, p_godstag: SITES.station, p_dubbel: SITES.station, p_snabb: SITES.station,
        p_bastu: SITES.townhall, p_kylning: DC_SPOTS[0], p_val: SITES.townhall, p_hk: KREPPELBY, p_krepst: SITES.krepSt,
        p_air1: [AIR.x, AIR.y], p_air2: [AIR.x, AIR.y], p_air3: [AIR.x, AIR.y - 58], p_air4: [AIR.x + 58, AIR.y - 64],
      }[id]
      if (at) sites.beacon(at[0], at[1])
    },
  }
  return api
}
