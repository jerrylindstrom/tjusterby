// Simulates a reasonably active player to tune pacing: bun run sim [clicksPerSecond] [ostbanan|googol]
import {
  fresh, tick, click, buy, project, bribe, party, dinner, aiStep, gemProject, BUILD, buildCost, unitRate, unlocked,
  visibleProjects, visibleGem, canGem, stopped, rate, gemRate, dcInfl, projInfl, blocked, councilOn, GEM_PROJECTS,
  moodAvg, yesCount, takesKuvert, advertise, exposeDue, COUNCIL, SUSP_CLOSE, MOOD_YES, talking, answer, SUSP_KUVERT, contractStep, acceptOffer, digShort, stromOn, toggleStrom, haulShort, jokeritStep, laxfest, gravelStep, acceptGravel,
} from '../src/game.js'

const cps = +(process.argv[2] ?? 4), route = process.argv[3] === 'googol' ? 'googol' : 'ostbanan'
const S = fresh(), log = []
let contractsPaid = 0
let acc = 0, maxAng = 0, gemAt = 0, approveIn = 0, talkIn = 0, minMood = 100, boycott = 0, electedAt = 0, maxSusp = 0
const fmt = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`
const big = n => n >= 1e6 ? n.toExponential(2) : Math.round(n)
for (let step = 0; step < 36000 && !S.won && !S.lost && !S.jailed; step++) {
  // like the game: the reporter publishes the moment suspicion hits 100, before it sinks again
  if (exposeDue(S)) log.push(`${fmt(S.t)} !! Borgåbladet avslöjar kuverten`)
  tick(S, 0.1)
  acc += cps * 0.1
  while (acc >= 1) { click(S); acc-- }
  maxAng = Math.max(maxAng, S.ang); maxSusp = Math.max(maxSusp, S.susp)
  if (S.council && !electedAt) { electedAt = S.t; log.push(`${fmt(S.t)} == Kommunalvalet: fullmäktige tar över`) }
  if (councilOn(S) && !S.gemOn) { minMood = Math.min(minMood, moodAvg(S)); if (blocked(S)) boycott += 0.1 }
  if (S.gemOn) {
    // the player approves GEM-1's proposals a few seconds after they become affordable
    const { built, did } = aiStep(S, 0.1)
    if (did) log.push(`${fmt(S.t)} [AI] ${GEM_PROJECTS.find(p => p.id === did).n}  (${big(gemRate(S))} gem/s, ${S.own.dc} dc)`)
    if (built && step % 50 === 0) log.push(`${fmt(S.t)}   AI built data centres: ${S.own.dc}`)
    // the player reads each of GEM-Ω's questions and answers in about 8 seconds
    if (talking(S) && (talkIn += 0.1) > 8) { answer(S, 0); talkIn = 0; if (!talking(S)) log.push(`${fmt(S.t)}   talked with GEM-Ω`) }
    const g = visibleGem(S)[0]
    if (g && canGem(S, g)) {
      approveIn += 0.1
      if (approveIn > 3 && gemProject(S, g.id)) { approveIn = 0; log.push(`${fmt(S.t)} ${g.n}  (${big(gemRate(S))} gem/s, ${S.own.dc} dc)`) }
    } else approveIn = 0
    continue
  }
  // Neste's contracts: taken a few seconds after they are offered
  const jc = jokeritStep(S, 0.1).crash
  if (jc) log.push(`${fmt(S.t)} !! Pedro saboterar en Jokerit-dumper (−1 dumper, −${jc.infl} inflytande). Jokerit går i konkurs.`)
  const hx = gravelStep(S, 0.1)
  if (hx.broke) log.push(`${fmt(S.t)}   dumpern blev skrot på Haxvägen`)
  if (S.gravel.offer) acceptGravel(S)
  const cs = contractStep(S, 0.1)
  if (cs.paid) contractsPaid = (contractsPaid || 0) + cs.paid
  if (S.offer && S.offer.left < 26 && (process.argv[4] !== 'nocontracts')) acceptOffer(S)
  if (step % 5) continue
  const vis = visibleProjects(S).filter(p => !p.fork || p.fork === route).filter(p => !p.useless).sort((a, b) => a.m - b.m)
  // the big projects need excavators: buy the ones missing for the next of them, once it is in reach
  const dig = vis.filter(p => digShort(S, p)).sort((a, b) => a.m - b.m)[0]
  if (dig && dig.m < rate(S) * 400 + S.money) while (digShort(S, dig) && buy(S, 'grav')) {}
  const haul = vis.filter(p => haulShort(S, p)).sort((a, b) => a.m - b.m)[0]
  if (haul && haul.m < rate(S) * 400 + S.money) while (haulShort(S, haul) && buy(S, 'dumper')) {}
  // a shady project would finish the reporter's story: buy an ad first
  if (vis.some(p => S.susp + (p.fx?.susp || 0) >= 100)) advertise(S)
  for (const p of vis) if (project(S, p.id)) {
    log.push(`${fmt(S.t)} ${p.n}  (${Math.round(rate(S))} €/s, infl ${Math.floor(S.infl)}, humör ${S.cm.map(Math.round).join('/')}, granskning ${Math.round(S.susp)})`)
    if (p.gem) gemAt = S.t
    if (exposeDue(S)) log.push(`${fmt(S.t)} !! Borgåbladet avslöjar kuverten`)
  }
  const target = visibleProjects(S).filter(p => !p.fork || p.fork === route).filter(p => !p.useless).sort((a, b) => a.m - b.m)[0]
  // influence: for the next project, and on the Googol route for the next data centre
  const needInfl = Math.max(target ? projInfl(S, target) : 0, unlocked(S, 'dc') ? dcInfl(S) : 0)
  // Strömsberg's upkeep is paid only while influence is short
  if (S.done.p_strom && stromOn(S) !== (S.infl < needInfl + 5)) toggleStrom(S)
  // the envelope goes to the sourest councillor who takes them
  const to = COUNCIL.map((_, i) => i).filter(i => takesKuvert(S, i)).sort((a, b) => S.cm[a] - S.cm[b])[0]
  // a careful player never hands over the envelope that would finish the reporter's story: an ad first, or wait
  const careful = () => S.susp + SUSP_KUVERT * 2 < 100 || (advertise(S), S.susp + SUSP_KUVERT * 2 < 100)
  if (S.infl < needInfl && careful()) bribe(S, to)
  // after the election: keep the council in a good enough mood not to cost income, and a majority voting yes
  if (councilOn(S) && (moodAvg(S) < 50 || yesCount(S) < 3)) dinner(S)
  else if (councilOn(S) && S.cm[to] < MOOD_YES + 5 && careful()) bribe(S, to)
  // the reporter is close: buy an ad
  if (S.susp >= SUSP_CLOSE) advertise(S)
  if (unlocked(S, 'dc')) while (buy(S, 'dc')) log.push(`${fmt(S.t)}   datacenter ${S.own.dc}`)
  if (laxfest(S)) log.push(`${fmt(S.t)}   Laxfest i Saxby (${Math.floor(S.lax)} laxar)`)
  if (S.ang > 40) party(S)
  // save up for a project that costs under ~5 minutes of income
  if (target && target.m > S.money && target.m < rate(S) * 300) continue
  for (;;) {
    const best = BUILD.filter(b => unlocked(S, b.id) && !stopped(S, b.id) && b.cost).sort((a, b) => buildCost(S, a.id) / unitRate(S, a.id) - buildCost(S, b.id) / unitRate(S, b.id))[0]
    if (!buy(S, best.id)) break
  }
}
console.log(log.join('\n'))
const end = S.jailed ? 'JAILED (second exposé)' : S.won ? 'WON (airport)' : S.lost ? `LOST (paperclips: GEM-1 phase took ${fmt(S.t - gemAt)})` : 'not finished'
console.log(`\n${route}: ${end} at ${fmt(S.t)} · owned ${JSON.stringify(S.own)} · kuvert ${S.kuvert} · fester ${S.fest} · middagar ${S.dinner} · annonser ${S.ads} · avslöjanden ${S.exposed} · granskning max ${Math.round(maxSusp)} · ilska max ${Math.round(maxAng)} · grus ${S.gravel.jobs}/${S.gravel.broke} · kontrakt ${S.contracts} (${Math.round(contractsPaid / 1000)}k €) · val ${fmt(electedAt)} · humör min ${Math.round(minMood)}, bojkott ${Math.round(boycott)} s`)
