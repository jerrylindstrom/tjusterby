// Radio Tjusterby 98,7: plays while the camera follows a vehicle (main.js: followChip). Like every sound in the game it
// is synthesised (sound.js gives the audio context and the radio's bus): a little band plays made-up songs in the style
// of the vehicle (dansband for tractors and trucks, coffee-table jazz on the bus and the train, disco on the plane),
// through a filter that makes it sound like a car radio, with a station jingle between songs. radioNews(text) breaks in
// with the news; a Swedish voice reads it if the browser has one on the device (never a network voice), else the
// headline just shows. A Jokerit truck's radio is a wreck (radioPoor): thin, crackling, out of tune, cutting out.
// Songs, artists and the station are invented.
import { audio, radioLevel, duckAmb } from './sound.js'

export const STATION = 'Radio Tjusterby 98,7'
const STYLE_OF = { traktor: 'dans', bonde: 'dans', lastbil: 'dans', dumper: 'dans', buss: 'lugn', tag: 'lugn', gods: 'lugn', lovisaGods: 'lugn', flyg: 'disco' }
const SONGS = {
  dans: ['Grusvägens ros', 'Dumpern och jag', 'Diesel i blodet', 'Kärlek vid Kullo', 'Måndag i Box', 'Höbalsvalsen', 'Tankbil till Sköldvik', 'Gropig väg till Hax'],
  lugn: ['Sista tåget från Tjusterby', 'Regn över Borgå å', 'Pendeln hem', 'Kaffe på Biltema', 'Stilla kväll i Saxby', 'Perrong 2'],
  disco: ['Tel Aviv i natt', 'Landningsljus', 'Flygplatsfeber', 'Höjdskräck', 'Gate 7'],
}
const ARTISTS = {
  dans: ['Dansbandet Rostfritt', 'Kullberts kapell', 'Hindhår-Hasse & Grusgänget'],
  lugn: ['Duo Tyysteri', 'Borgå å-trion', 'Fröken Saxby'],
  disco: ['DJ Kreppelby', 'Saxby Sound System', 'Tjusterby Air Force'],
}
// tempo (quarter notes a minute), the bars' chords (degrees of the major scale) and how many times the song goes round
const STYLES = {
  dans: { bpm: 184, prog: [[0, 0, 4, 4, 0, 0, 4, 0], [0, 3, 0, 4, 0, 3, 4, 0]], rounds: 4 },
  lugn: { bpm: 84, prog: [[0, 5, 1, 4, 0, 5, 1, 4], [0, 3, 2, 5, 1, 4, 0, 0]], rounds: 2 },
  disco: { bpm: 118, prog: [[5, 3, 0, 4, 5, 3, 0, 4], [0, 4, 5, 3, 0, 4, 5, 3]], rounds: 3 },
}
const SCALE = [0, 2, 4, 5, 7, 9, 11]
const pick = a => a[Math.floor(Math.random() * a.length)]
const hz = m => 440 * 2 ** ((m - 69) / 12)

// ---------- instruments: each plays one note at time t into out ----------
function voice(A, out, t, f, { type = 'sine', a = .01, d = .3, vol = .1, lp = 0, detune = 0, release = .08 }) {
  const { ctx } = A, o = ctx.createOscillator(), g = ctx.createGain()
  // the Jokerit truck's radio: every note a bit out of tune
  o.type = type; o.frequency.value = f; o.detune.value = detune + (R?.poor ? (Math.random() - .5) * 60 : 0)
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a)
  g.gain.setValueAtTime(vol, t + Math.max(a, d - release)); g.gain.exponentialRampToValueAtTime(.0001, t + d + release)
  if (lp) { const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = lp; o.connect(l).connect(g) } else o.connect(g)
  g.connect(out); o.start(t); o.stop(t + d + release + .05)
}
function hit(A, out, t, { f = 7000, type = 'highpass', d = .04, vol = .04 }) {
  const { ctx } = A, s = ctx.createBufferSource(), l = ctx.createBiquadFilter(), g = ctx.createGain()
  s.buffer = A.noise; l.type = type; l.frequency.value = f
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + d)
  s.connect(l).connect(g).connect(out); s.start(t, Math.random() * 5); s.stop(t + d + .02)
}
function kick(A, out, t) {
  const { ctx } = A, o = ctx.createOscillator(), g = ctx.createGain()
  o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + .12)
  g.gain.setValueAtTime(.32, t); g.gain.exponentialRampToValueAtTime(.0001, t + .25)
  o.connect(g).connect(out); o.start(t); o.stop(t + .3)
}
const accordion = (A, out, t, f, d) => { for (const dt of [-8, 8]) voice(A, out, t, f, { type: 'sawtooth', a: .02, d, vol: .035, lp: 2600, detune: dt }) }
const bell = (A, out, t, f, vol = .07) => { voice(A, out, t, f, { a: .003, d: .7, vol, release: .5 }); voice(A, out, t, f * 2.76, { a: .003, d: .25, vol: vol * .3, release: .2 }) }

// ---------- a song: a key, a chord progression, and a tune made of two phrases (A A B A) ----------
function makeSong(style) {
  const S = STYLES[style], key = 55 + Math.floor(Math.random() * 7), prog = pick(S.prog)
  const phrase = () => {
    const notes = []
    let deg = pick([0, 2, 4])
    for (let i = 0; i < 16; i++) {
      // longer notes in the slow songs, more rests in the disco
      const rest = Math.random() < (style === 'disco' ? .35 : style === 'lugn' ? .3 : .15)
      if (i % 2 && style === 'lugn' && Math.random() < .6) { notes.push(null); continue }
      if (rest) { notes.push(null); continue }
      deg = Math.max(-2, Math.min(9, deg + pick([-2, -1, -1, 1, 1, 2, 0])))
      notes.push(deg)
    }
    return notes
  }
  const a = phrase(), b = phrase()
  return { style, key, prog, tune: [a, a, b, a], title: pick(SONGS[style]), artist: pick(ARTISTS[style]), bars: 8 * S.rounds }
}
const scaleNote = (key, deg) => key + 12 * Math.floor(deg / 7) + SCALE[((deg % 7) + 7) % 7]
// the chord on a degree: root, third, fifth (in the scale, so minor where the scale says so)
const chord = (key, deg) => [0, 2, 4].map(k => scaleNote(key, deg + k))

// one eighth note of the song
function play(A, out, song, bar, step, t, e) {
  const S = STYLES[song.style], deg = song.prog[bar % 8], ch = chord(song.key, deg), root = ch[0] - 12
  const ph = song.tune[Math.floor((bar % 8) / 2)], m = ph[(bar % 2) * 8 + step]
  if (song.style === 'dans') {
    // oom-pah: bass on the beats (root, then fifth), the chord on the off-beats
    if (step % 2 === 0) voice(A, out, t, hz(step % 4 ? ch[2] - 12 : root), { type: 'triangle', d: e * .9, vol: .16 })
    else { for (const n of ch) voice(A, out, t, hz(n), { type: 'square', d: e * .5, vol: .018, lp: 1800 }); hit(A, out, t, { d: .03, vol: .025 }) }
    if (m != null) accordion(A, out, t, hz(scaleNote(song.key, m) + 12), e * .95)
  } else if (song.style === 'lugn') {
    // brushes, a soft piano on the one and the and-of-two, a walking bass
    if (step === 0 || step === 3) for (const n of ch) voice(A, out, t, hz(n), { a: .01, d: e * 3, vol: .03, release: .4 })
    if (step % 2 === 0) voice(A, out, t, hz(step === 6 ? scaleNote(song.key, deg + 1) - 12 : root + (step === 4 ? 7 : 0)), { type: 'triangle', d: e * 1.6, vol: .12 })
    hit(A, out, t, { type: 'bandpass', f: 4500, d: .1, vol: step % 2 ? .012 : .02 })
    if (m != null) voice(A, out, t, hz(scaleNote(song.key, m) + 12), { type: 'triangle', a: .05, d: e * 1.8, vol: .06, release: .2 })
  } else {
    // four on the floor, open hi-hats on the off-beats, an octave bass and a pad
    if (step % 2 === 0) kick(A, out, t); else hit(A, out, t, { d: .09, vol: .03 })
    voice(A, out, t, hz(root + (step % 2 ? 12 : 0)), { type: 'sawtooth', d: e * .6, vol: .05, lp: 900 })
    if (step === 0) for (const n of ch) voice(A, out, t, hz(n), { type: 'sawtooth', a: .3, d: e * 7, vol: .012, lp: 1200, release: .3 })
    if (m != null) voice(A, out, t, hz(scaleNote(song.key, m) + 24), { type: 'square', d: e * .7, vol: .03, lp: 3000 })
  }
}

// ---------- the station ----------
let R = null, onNow = null, readingUntil = 0
// fn({ title, artist } or { news } or null): what the radio is playing now, for the follow chip
export function radioListener(fn) { onNow = fn }
function build(A) {
  const { ctx } = A
  // a car radio: no deep bass, no shine, a bit of hiss
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 100
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4800
  const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 1400; pk.gain.value = 4
  const all = ctx.createGain(); all.gain.value = .0001
  // the bad radio's distortion (a clipping curve, or none) and its dropouts (drop dips)
  const ws = ctx.createWaveShaper(), drop = ctx.createGain()
  hp.connect(pk).connect(lp).connect(ws).connect(drop).connect(all).connect(A.out)
  const music = ctx.createGain(); music.connect(hp)
  const hiss = ctx.createBufferSource(), hf = ctx.createBiquadFilter(), hg = ctx.createGain()
  hiss.buffer = A.noise; hiss.loop = true; hf.type = 'bandpass'; hf.frequency.value = 3000; hg.gain.value = .006
  hiss.connect(hf).connect(hg).connect(hp); hiss.start()
  // tuning in: a sweep of static
  const t = ctx.currentTime
  hit(A, hp, t, { type: 'bandpass', f: 2500, d: .5, vol: .08 })
  all.gain.setTargetAtTime(1, t + .2, .3)
  const nodes = { ctx, music, all, hiss, hp, lp, hg, ws, drop }
  setPoor(nodes, R.poor)
  return nodes
}
// overdriven: quiet notes pushed up into a crunchy ceiling
const CLIP = (() => { const c = new Float32Array(1024); for (let i = 0; i < 1024; i++) c[i] = Math.tanh((i / 511.5 - 1) * 12) * .15; return c })()
function setPoor(n, poor) {
  const t = n.ctx.currentTime
  n.hp.frequency.setTargetAtTime(poor ? 450 : 100, t, .1); n.lp.frequency.setTargetAtTime(poor ? 2200 : 4800, t, .1)
  n.hg.gain.setTargetAtTime(poor ? .035 : .006, t, .1); n.ws.curve = poor ? CLIP : null
  if (!poor) n.drop.gain.setTargetAtTime(1, t, .05)
}
// the followed truck's radio is Jokerit's (bad) or not; its sticker can change while it is followed
export function radioPoor(poor) {
  if (!R || !!R.poor === !!poor) return
  R.poor = !!poor
  if (R.nodes) setPoor(R.nodes, R.poor)
  if (R.song && !R.reading) onNow?.({ title: R.song.title, artist: R.song.artist, poor: R.poor })
}
function jingle(A, out, t) {
  // the station's call sign: a bell arpeggio over a chord
  ;[72, 76, 79, 84].forEach((n, i) => bell(A, out, t + i * .14, hz(n)))
  for (const n of [60, 64, 67]) voice(A, out, t + .56, hz(n), { type: 'triangle', a: .02, d: .9, vol: .05, release: .4 })
  return 1.8
}
function nextSong() {
  R.song = makeSong(R.style); R.bar = 0; R.step = 0
  if (!R.reading) onNow?.({ title: R.song.title, artist: R.song.artist, poor: R.poor })
}
setInterval(() => {
  const A = audio()
  if (!R || !A) return
  if (!R.nodes) { R.nodes = build(A); R.t = A.ctx.currentTime + .5; R.t += jingle(A, R.nodes.music, R.t); nextSong() }
  const ctx = A.ctx
  if (R.t < ctx.currentTime) R.t = ctx.currentTime + .05 // after a long stall: start again from now
  const e = 30 / STYLES[R.style].bpm
  // notes are queued 1.2 s ahead, so a busy frame or two doesn't leave a gap
  while (R.t < ctx.currentTime + 1.2) {
    if (R.bar >= R.song.bars) { R.t += jingle(A, R.nodes.music, R.t + e); nextSong(); continue }
    play(A, R.nodes.music, R.song, R.bar, R.step, R.t, e)
    if (R.poor) {
      // crackles, and now and then the signal all but goes
      if (Math.random() < .35) hit(A, R.nodes.hp, R.t + Math.random() * e, { f: 2500, d: .012, vol: .12 })
      if (Math.random() < .02) { const g = R.nodes.drop.gain, d = .2 + Math.random() * .6; g.setTargetAtTime(.08, R.t, .02); g.setTargetAtTime(1, R.t + d, .05) }
    }
    R.t += e
    if (++R.step === 8) { R.step = 0; R.bar++ }
  }
  if (R.reading && performance.now() > readingUntil) endNews()
}, 60)

// kind: the followed vehicle's kind, or null to switch off. A vehicle of the same style keeps the song going.
// poor: the vehicle's radio is a Jokerit truck's (see radioPoor)
export function radio(kind, poor = false) {
  const style = kind && STYLE_OF[kind]
  if (R && R.style === style) { radioPoor(poor); return }
  if (R?.nodes) {
    const { ctx, all, hiss } = R.nodes
    all.gain.setTargetAtTime(.0001, ctx.currentTime, .15); hiss.stop(ctx.currentTime + 1)
    setTimeout(() => all.disconnect(), 1200)
  }
  if (R?.reading) { window.speechSynthesis?.cancel(); R.reading = false }
  R = style ? { style, poor: !!poor } : null
  duckAmb(!!R)
  if (!R) onNow?.(null)
}

// ---------- the news ----------
let voices = []
const loadVoices = () => { voices = (window.speechSynthesis?.getVoices() || []).filter(v => /^sv/i.test(v.lang) && v.localService) }
if (window.speechSynthesis) { loadVoices(); speechSynthesis.addEventListener?.('voiceschanged', loadVoices) }
function endNews() {
  if (!R?.reading) return
  R.reading = false
  if (R.nodes) R.nodes.music.gain.setTargetAtTime(1, R.nodes.ctx.currentTime, .4)
  if (R.song) onNow?.({ title: R.song.title, artist: R.song.artist, poor: R.poor })
}
// text: a headline (plain text). Returns false if the radio is off or already reading.
export function radioNews(text) {
  const A = audio()
  if (!R?.nodes || !A || R.reading) return false
  R.reading = true
  const ctx = A.ctx, t = ctx.currentTime
  R.nodes.music.gain.setTargetAtTime(.12, t, .3)
  // the news signature: two pips
  bell(A, R.nodes.all, t + .1, hz(88), .05); bell(A, R.nodes.all, t + .35, hz(88), .05)
  onNow?.({ news: text, poor: R.poor })
  const level = radioLevel()
  readingUntil = performance.now() + 7000
  if (voices.length && level > .01) {
    const u = new SpeechSynthesisUtterance(`${STATION.replace(',', ' komma ')}. Nyheter. ${text}`)
    u.voice = voices[0]; u.lang = voices[0].lang; u.rate = 1.05; u.volume = Math.min(1, level * 1.4)
    u.onend = u.onerror = () => { readingUntil = performance.now() + 600 }
    readingUntil = performance.now() + 30000
    setTimeout(() => speechSynthesis.speak(u), 700)
  }
  return true
}
