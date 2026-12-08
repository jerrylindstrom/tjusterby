// Sound: everything is synthesised with the Web Audio API (no audio files, no external requests).
// sfx(name) plays an effect. ambient(state, dt) is called by the game loop with what the camera hears
// (world/listen.js): beds of sea, leaves, crickets, road and data-centre hum that never start or stop, only
// glide up and down, and buses that gulls, birdsong, owls and passing cars play into, which glide the same
// way. So moving the camera crossfades the soundscape. Three volumes (master, effects, ambience) come from
// the settings. Nothing plays until the player has clicked or pressed a key (browsers require that), and
// nothing at all while muted.
let ctx = null, master = null, sfxBus = null, ambBus = null, ambDuck = null, radioBus = null, noiseBuf = null, brownBuf = null, on = true
const vol = { master: 1, sfx: 1, amb: 1, radio: .7 }
const MASTER = .55
// sliders are linear, ears are not
const curve = v => v * v
const now = () => ctx.currentTime

function init() {
  if (ctx) return true
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return false
  ctx = new AC()
  master = ctx.createGain()
  master.gain.value = on ? MASTER * curve(vol.master) : 0
  // a gentle limiter so stacked effects never clip
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -14; comp.ratio.value = 6
  master.connect(comp).connect(ctx.destination)
  sfxBus = ctx.createGain(); sfxBus.gain.value = curve(vol.sfx); sfxBus.connect(master)
  // the ambience goes down a little while Radio Tjusterby plays (duckAmb)
  ambDuck = ctx.createGain(); ambDuck.connect(master)
  ambBus = ctx.createGain(); ambBus.gain.value = curve(vol.amb); ambBus.connect(ambDuck)
  radioBus = ctx.createGain(); radioBus.gain.value = curve(vol.radio); radioBus.connect(master)
  // white noise, and brown noise (white, integrated) for the deep rumbles; long enough not to be heard looping
  const n = ctx.sampleRate * 7
  noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate); brownBuf = ctx.createBuffer(1, n, ctx.sampleRate)
  const d = noiseBuf.getChannelData(0), b = brownBuf.getChannelData(0)
  let y = 0
  for (let i = 0; i < n; i++) { d[i] = Math.random() * 2 - 1; y = (y + .02 * d[i]) / 1.02; b[i] = y * 3.5 }
  return true
}
// the first click or key press unlocks audio
const unlock = () => { if (init() && ctx.state === 'suspended') ctx.resume() }
addEventListener('pointerdown', unlock, { capture: true })
addEventListener('keydown', unlock, { capture: true })
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (on) ctx.resume() })

export function setSound(v) {
  on = !!v
  if (!ctx) return
  master.gain.setTargetAtTime(on ? MASTER * curve(vol.master) : 0, now(), .05)
  if (on && ctx.state === 'suspended' && !document.hidden) ctx.resume()
}
// v: any of { master, sfx, amb, radio }, each 0 to 1
export function setVolume(v) {
  Object.assign(vol, v)
  if (!ctx) return
  master.gain.setTargetAtTime(on ? MASTER * curve(vol.master) : 0, now(), .05)
  sfxBus.gain.setTargetAtTime(curve(vol.sfx), now(), .05)
  ambBus.gain.setTargetAtTime(curve(vol.amb), now(), .05)
  radioBus.gain.setTargetAtTime(curve(vol.radio), now(), .05)
}
const ready = () => on && ctx && ctx.state === 'running'
// for the radio (radio.js): the context, its bus and white noise while sound can play, else null; how loud the radio is
// overall (for the newsreader's voice, which does not go through Web Audio); and the ambience ducked or not
export const audio = () => ready() ? { ctx, out: radioBus, noise: noiseBuf } : null
export const radioLevel = () => on ? curve(vol.master) * curve(vol.radio) : 0
export function duckAmb(d) { if (ctx) ambDuck.gain.setTargetAtTime(d ? .45 : 1, now(), .6) }

// ---------- building blocks ----------
function env(g, t, a, peak, d, end = .0001) {
  g.gain.setValueAtTime(.0001, t)
  g.gain.exponentialRampToValueAtTime(peak, t + a)
  g.gain.exponentialRampToValueAtTime(end, t + a + d)
}
function tone(freq, { type = 'sine', t = now(), a = .005, d = .3, vol = .3, to = null, glide = d, out = sfxBus, detune = 0 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type; o.frequency.setValueAtTime(freq, t); o.detune.value = detune
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + glide)
  env(g, t, a, vol, d)
  o.connect(g).connect(out)
  o.start(t); o.stop(t + a + d + .05)
  return o
}
function noise({ t = now(), a = .005, d = .2, vol = .3, type = 'bandpass', f = 2000, q = 1, to = null, out = sfxBus } = {}) {
  const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain()
  s.buffer = noiseBuf; s.loop = true
  fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q
  if (to) fl.frequency.exponentialRampToValueAtTime(to, t + a + d)
  env(g, t, a, vol, d)
  s.connect(fl).connect(g).connect(out)
  s.start(t, Math.random()); s.stop(t + a + d + .05)
}
function lowpass(f, out = sfxBus) { const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = f; l.connect(out); return l }

// ---------- effects ----------
const FX = {
  // a hay bale thrown on the pile
  bale() { tone(140, { to: 55, d: .14, vol: .5 }); noise({ f: 2400, q: .8, d: .09, vol: .12 }) },
  // a paperclip bent into shape
  clip() { const t = now(); tone(2600 + Math.random() * 300, { d: .12, vol: .08, t }); tone(3700, { d: .07, vol: .05, t: t + .01 }) },
  // the till
  buy() { const t = now(); noise({ type: 'highpass', f: 5000, d: .05, vol: .12, t }); tone(1320, { type: 'triangle', d: .18, vol: .16, t: t + .03 }); tone(1760, { type: 'triangle', d: .4, vol: .16, t: t + .1 }) },
  // a project goes through: a small major chord
  project() { const t = now();[523, 659, 784, 1047].forEach((f, i) => tone(f, { type: 'triangle', t: t + i * .07, d: .6, vol: .1 })) },
  // a brown envelope changes hands
  kuvert() { const t = now(); for (let i = 0; i < 4; i++) noise({ f: 3200 + Math.random() * 1500, q: 1.5, t: t + i * .06, d: .07, vol: .09 }); tone(220, { t: t + .28, d: .08, vol: .1 }) },
  // the newspaper lands on the doormat
  paper() { const t = now(); noise({ type: 'lowpass', f: 1800, to: 300, d: .22, vol: .3, t }); noise({ f: 4000, q: 1, d: .12, vol: .06, t: t + .02 }) },
  // the presses stop: the exposé
  expose() { FX.paper(); const t = now() + .15, l = lowpass(900);[98, 117, 147].forEach(f => tone(f, { type: 'sawtooth', t, a: .02, d: 1.4, vol: .09, out: l })) },
  golden() { const t = now();[1568, 2093, 2637, 3136, 4186].forEach((f, i) => tone(f, { t: t + i * .06, d: .5, vol: .07 })) },
  // lobster dinner: glasses clink
  dinner() { const t = now(); tone(2900, { t, d: .6, vol: .07 }); tone(3480, { t: t + .12, d: .7, vol: .06 }) },
  // sausage party: the grill sizzles
  party() { noise({ type: 'highpass', f: 3500, a: .1, d: 1.6, vol: .05 }) },
  // tractors honk at the blockade
  honk() {
    const t = now(), l = lowpass(1400)
    for (let i = 0; i < 3; i++) { tone(330, { type: 'square', t: t + i * .32, d: .2, vol: .07, out: l }); tone(415, { type: 'square', t: t + i * .32, d: .2, vol: .05, out: l }) }
    for (let i = 0; i < 2; i++) tone(262, { type: 'square', t: t + 1.2 + i * .45, d: .3, vol: .06, out: l })
  },
  // a train horn in the distance
  train(out = sfxBus) {
    const t = now(), l = lowpass(1300, out);[311, 370, 466].forEach(f => tone(f, { type: 'sawtooth', t, a: .08, d: 1.1, vol: .05, out: l }))
    ;[311, 370, 466].forEach(f => tone(f * .89, { type: 'sawtooth', t: t + 1.35, a: .06, d: .8, vol: .045, out: l }))
  },
  // the sea comes in over Hammars
  flood() {
    const t = now()
    noise({ type: 'lowpass', f: 300, to: 900, a: 2.5, d: 5, vol: .22, t })
    for (let i = 0; i < 14; i++) { const s = t + 1 + Math.random() * 5, f = 300 + Math.random() * 500; tone(f, { t: s, d: .08, vol: .05, to: f * 1.8, glide: .08 }) }
  },
  // GEM-1 wakes up
  gem() { const t = now(), l = lowpass(2500);[880, 660, 990, 440, 1320, 220].forEach((f, i) => tone(f, { type: 'square', t: t + i * .09, d: .08, vol: .05, out: l })) },
  // the police arrive
  siren() {
    const t = now(), l = lowpass(2200)
    for (let i = 0; i < 4; i++) { tone(650, { type: 'triangle', t: t + i * .9, d: .42, vol: .08, out: l }); tone(870, { type: 'triangle', t: t + i * .9 + .45, d: .42, vol: .08, out: l }) }
  },
  // the cell door
  clang() {
    const t = now()
    noise({ type: 'lowpass', f: 2500, d: .08, vol: .3, t });[180, 461, 757, 1103, 1520].forEach((f, i) => tone(f, { t, d: 2.4 - i * .3, vol: .12 / (i + 1) }))
    noise({ f: 5000, q: 3, d: .03, vol: .1, t: t + 1.1 }); noise({ f: 4200, q: 3, d: .03, vol: .1, t: t + 1.25 })
  },
  // the brass compass landing or hitting a wall: a knock and a ring, louder the harder (k, 0 to 1)
  thunk(k = .5) {
    const t = now(), v = .15 + .85 * k
    tone(170, { t, to: 70, d: .12, vol: .35 * v }); noise({ type: 'lowpass', f: 900, d: .06, vol: .15 * v, t })
    ;[1180, 2730, 4110].forEach((f, i) => tone(f * (.97 + Math.random() * .06), { t, d: .5 - i * .12, vol: .035 * v / (i + 1) }))
  },
  // the compass landing in the water: a plop and a spray, bigger the harder (k, 0 to 1)
  splash(k = .5) {
    const t = now(), v = .2 + .8 * k
    tone(420, { t, to: 160, d: .12, vol: .18 * v }); noise({ type: 'lowpass', f: 1400, to: 400, d: .35 + .3 * k, vol: .22 * v, t })
    noise({ f: 3800, q: .7, d: .25 + .3 * k, vol: .08 * v, t: t + .03 })
  },
  // a dump truck in the ditch: a thud, scraping metal and gravel
  crash() { const t = now(); tone(70, { to: 35, d: .5, vol: .5, t }); noise({ type: 'lowpass', f: 900, to: 200, d: .9, vol: .35, t }); noise({ f: 2600, q: 2, d: .4, vol: .08, t: t + .05 }) },
  win() { const t = now();[523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, { type: 'triangle', t: t + i * .14, d: i === 5 ? 1.2 : .25, vol: .12 })) },
}
export function sfx(name, ...args) { if (ready() && FX[name]) FX[name](...args) }

// ---------- ambience ----------
const rand = (a, b) => a + Math.random() * (b - a)
function filter(type, f, q = .7) { const l = ctx.createBiquadFilter(); l.type = type; l.frequency.value = f; l.Q.value = q; return l }
function gain(v) { const g = ctx.createGain(); g.gain.value = v; return g }
// a looping noise source that never stops
function loop(buf) { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random() * 6); return s }
// a slow wobble added to a parameter (around the value the parameter has)
function wobble(param, rate, depth, type = 'sine') { const o = ctx.createOscillator(), g = gain(depth); o.type = type; o.frequency.value = rate; o.connect(g).connect(param); o.start(); return o }
// a bed: a gain that starts silent and a stereo pan, into the ambience bus; fill(input) wires its sources
function bed(fill) {
  const g = gain(0), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null
  if (p) g.connect(p).connect(ambBus); else g.connect(ambBus)
  fill?.(g)
  return { g, p, v: 0, pan: 0 }
}
const panner = (v, out) => { if (!ctx.createStereoPanner) return out; const p = ctx.createStereoPanner(); p.pan.value = v; p.connect(out); return p }

let B = null
function buildBeds() {
  B = {
    // waves: a deep swell and a brighter wash on the shore, each rising and falling on its own slow cycle
    sea: bed(g => {
      const swell = gain(.6), wash = gain(.22)
      wobble(swell.gain, .085, .4); wobble(wash.gain, .13, .2)
      loop(brownBuf).connect(filter('lowpass', 480)).connect(swell).connect(g)
      const bp = filter('bandpass', 950, .5); wobble(bp.frequency, .13, 350)
      loop(noiseBuf).connect(bp).connect(wash).connect(g)
    }),
    // wind in the leaves
    leaves: bed(g => {
      const bp = filter('bandpass', 2600, .45), k = gain(.5)
      wobble(bp.frequency, .05, 700); wobble(k.gain, .07, .35)
      loop(noiseBuf).connect(bp).connect(k).connect(g)
    }),
    // crickets in the fields on a summer night: two of them, pulsing, slightly out of step
    crickets: bed(g => {
      for (const [f, r, pan] of [[4300, 15.5, -.4], [4720, 17.2, .4]]) {
        const o = ctx.createOscillator(), chirp = gain(.5), group = gain(.5)
        o.frequency.value = f; o.start()
        wobble(chirp.gain, r, .5, 'square'); wobble(group.gain, rand(.6, .9), .5)
        o.connect(chirp).connect(group).connect(filter('lowpass', 6000)).connect(panner(pan, g))
      }
    }),
    // the E18: a low rumble under the cars that pass (passing cars play into this bus as well)
    road: bed(g => { loop(brownBuf).connect(filter('lowpass', 200)).connect(gain(.35)).connect(g) }),
    // a data centre: mains hum and cooling fans; GEM-1 opens the filter into a whine
    dc: bed(g => {
      const l = filter('lowpass', 260), a = ctx.createOscillator(), b = ctx.createOscillator()
      a.type = 'sawtooth'; a.frequency.value = 50; b.type = 'sawtooth'; b.frequency.value = 100.6
      a.connect(l); b.connect(l); a.start(); b.start(); l.connect(g)
      const fan = filter('bandpass', 1400, 1.2); loop(noiseBuf).connect(fan).connect(gain(.35)).connect(g)
      B_dcFilter = l; B_dcFan = fan
    }),
    // wind over the whole board: a breath from far away, and a cold wind in winter
    wind: bed(g => {
      const lp = filter('lowpass', 650), k = gain(.6)
      wobble(lp.frequency, .045, 300); wobble(k.gain, .06, .4)
      loop(noiseBuf).connect(lp).connect(k).connect(g)
    }),
    // buses for single calls
    gulls: bed(), birds: bed(), owls: bed(), horns: bed(),
  }
}
let B_dcFilter = null, B_dcFan = null
// glide a bed towards a level and a pan; never a jump
function set(b, v, pan = 0) {
  const t = now()
  if (Math.abs(v - b.v) > 1e-4) { b.g.gain.setTargetAtTime(v, t, .7); b.v = v }
  if (b.p && Math.abs(pan - b.pan) > .01) { b.p.pan.setTargetAtTime(pan, t, .5); b.pan = pan }
}

// ----- the calls -----
function gull(out) {
  const t = now(), n = 2 + Math.floor(Math.random() * 3), base = 1500 + Math.random() * 400, p = panner(rand(-.5, .5), out)
  for (let i = 0; i < n; i++) {
    const s = t + i * (.28 + Math.random() * .1), o = tone(base, { t: s, a: .02, d: .24, vol: .05, to: base * .62, glide: .24, out: p })
    const lfo = ctx.createOscillator(), lg = gain(70)
    lfo.frequency.value = 38; lfo.connect(lg).connect(o.frequency); lfo.start(s); lfo.stop(s + .3)
  }
}
function owl(out) { const t = now(), p = panner(rand(-.5, .5), out); tone(385, { t, a: .06, d: .35, vol: .06, to: 360, out: p }); tone(385, { t: t + .55, a: .08, d: .7, vol: .07, to: 350, out: p }) }
// three songbirds: a tit's "ti-tu", a finch's falling trill with a flourish, and a thrush's fluting
function bird(out) {
  const t = now() + .02, k = Math.floor(Math.random() * 3), q = rand(.88, 1.12), p = panner(rand(-.6, .6), out)
  if (k === 0) {
    const n = 2 + Math.floor(Math.random() * 3)
    for (let i = 0; i < n; i++) {
      tone(5200 * q, { t: t + i * .32, a: .01, d: .09, vol: .03, to: 4900 * q, glide: .08, out: p })
      tone(3600 * q, { t: t + i * .32 + .13, a: .01, d: .11, vol: .026, out: p })
    }
  } else if (k === 1) {
    const n = 8 + Math.floor(Math.random() * 5)
    for (let i = 0; i < n; i++) { const f = (4800 - i * 120) * q; tone(f, { t: t + i * .075, a: .005, d: .05, vol: .022, to: f * .8, glide: .05, out: p }) }
    tone(3200 * q, { t: t + n * .075 + .04, a: .01, d: .25, vol: .026, to: 4400 * q, glide: .12, out: p })
  } else {
    let s = t
    for (let i = 0, n = 3 + Math.floor(Math.random() * 3); i < n; i++) {
      const f = rand(1800, 3200) * q, d = rand(.12, .32)
      tone(f, { t: s, a: .03, d, vol: .028, to: f * rand(.8, 1.3), glide: d, out: p }); s += d + .05
    }
  }
}
// winter birds, fewer and quieter: a tit's thin "si-si-si", a bullfinch's soft piping, a hooded crow's caw
function winterBird(out) {
  const t = now() + .02, k = Math.floor(Math.random() * 3), q = rand(.9, 1.1), p = panner(rand(-.6, .6), out)
  if (k === 0) {
    for (let i = 0, n = 3 + Math.floor(Math.random() * 3); i < n; i++) tone(7400 * q, { t: t + i * .16, a: .005, d: .06, vol: .016, to: 7000 * q, glide: .05, out: p })
  } else if (k === 1) {
    for (let i = 0, n = 1 + Math.floor(Math.random() * 2); i < n; i++) tone(1050 * q, { t: t + i * .9, a: .05, d: .35, vol: .03, to: 920 * q, glide: .35, out: p })
  } else {
    const bp = filter('bandpass', 1300, 1.4); bp.connect(gain(.6)).connect(p)
    for (let i = 0, n = 2 + Math.floor(Math.random() * 3); i < n; i++) tone(560 * q, { type: 'sawtooth', t: t + i * .55, a: .02, d: .3, vol: .05, to: 430 * q, glide: .3, out: bp })
  }
}
// a car on the E18: it swells and fades as it passes from one side to the other, its pitch rising and falling
function car(out) {
  const t = now(), d = rand(2.2, 4), dir = Math.random() < .5 ? -1 : 1
  const s = ctx.createBufferSource(), f = filter('bandpass', 350, .8), g = gain(.0001), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null
  s.buffer = brownBuf; s.loop = true
  f.frequency.setValueAtTime(320, t); f.frequency.linearRampToValueAtTime(rand(600, 760), t + d * .5); f.frequency.linearRampToValueAtTime(300, t + d)
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(rand(.5, .9), t + d * .5); g.gain.exponentialRampToValueAtTime(.0001, t + d)
  s.connect(f).connect(g)
  if (p) { p.pan.setValueAtTime(-.8 * dir, t); p.pan.linearRampToValueAtTime(.8 * dir, t + d); g.connect(p).connect(out) } else g.connect(out)
  s.start(t, Math.random() * 6); s.stop(t + d + .05)
}

// state: { night, winter (both 0 to 1, eased), gemK (how much of Tjusterby is paperclips, 0 to 1), gem (GEM-1 is on),
// trains, scape (what the camera hears, from world.hear: near, sea, forest, field, road, dc and their pans; null without the map) }
const NOTHING = { near: 0, sea: 0, forest: 0, field: 0, road: 0, dc: 0, pan: {} }
let gullIn = 3, birdIn = 1, owlIn = 6, carIn = 2, trainIn = 15
export function ambient(st, dt) {
  if (!ctx || !on || document.hidden) return
  if (ctx.state !== 'running') return
  if (!B) buildBeds()
  const S = st.scape || NOTHING, P = S.pan, night = st.night, day = 1 - night, winter = st.winter, summer = 1 - winter
  // nature goes quiet as the paperclips take over
  const nat = 1 - (st.gemK || 0), far = 1 - S.near
  // the sea freezes in winter
  set(B.sea, .12 * S.sea * summer * nat, P.sea)
  set(B.gulls, Math.min(1, S.sea * 1.6) * day * summer * nat, P.sea)
  set(B.leaves, .05 * S.forest * (.8 * summer + .35 * winter) * nat, P.forest)
  set(B.birds, Math.min(1, S.forest * 1.4) * day * (summer + .5 * winter) * nat, P.forest)
  set(B.owls, Math.min(1, S.forest * 1.4) * night * nat, P.forest)
  set(B.crickets, .012 * S.field * night * summer * nat, P.field)
  set(B.road, .06 * S.road * (1 - .6 * night), P.road)
  set(B.dc, .09 * S.dc, P.dc)
  B_dcFilter.frequency.setTargetAtTime(st.gem ? 900 : 260, now(), 2)
  B_dcFan.frequency.setTargetAtTime(st.gem ? 3200 : 1400, now(), 2)
  set(B.wind, .02 * far + winter * (.012 + .03 * far), 0)
  set(B.horns, 1)
  // single calls, more often the louder their bus; none while it is near silent
  const every = (lvl, a, b) => rand(a, b) / (.3 + lvl)
  if (B.gulls.v > .03 && (gullIn -= dt) <= 0) { gullIn = every(B.gulls.v, 3, 10); gull(B.gulls.g) }
  if (B.birds.v > .03 && (birdIn -= dt) <= 0) { birdIn = every(B.birds.v, .5, 2.6) * (1 + 2 * winter); (Math.random() < winter ? winterBird : bird)(B.birds.g) }
  if (B.owls.v > .03 && (owlIn -= dt) <= 0) { owlIn = every(B.owls.v, 7, 18); owl(B.owls.g) }
  if (B.road.v > .003 && (carIn -= dt) <= 0) { carIn = every(B.road.v * 15, 1.2, 5) * (1 + 2 * night); car(B.road.g) }
  if (st.trains && !st.gem && (trainIn -= dt) <= 0) { trainIn = 30 + Math.random() * 40; FX.train(B.horns.g) }
}

// for checking the mix from the console on the dev server (window.__sound): each bed's gain right now
export const bedLevels = () => B && Object.fromEntries(Object.entries(B).map(([k, b]) => [k, +b.g.gain.value.toFixed(4)]))
