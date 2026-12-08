import '@fontsource/rubik/latin-400.css'
import '@fontsource/rubik/latin-500.css'
import '@fontsource/rubik/latin-600.css'
import '@fontsource/rubik/latin-700.css'
import '@fontsource/rubik/latin-800.css'
import '@fontsource/rubik/latin-500-italic.css'
import '@fontsource/alfa-slab-one/latin-400.css'
import './style.css'
import {
  BUILD, PROJECTS, GEM_PROJECTS, POLITICIANS, AI_WAIT, fresh, tick, click, buy, project, gemProject, aiStep, bribe, party, dinner, bonus,
  buildCost, dcInfl, projInfl, kuvertCost, kuvertGain, festCost, dinnerCost, unlocked, stopped, canBuy, unitRate, rate, clickValue, incomeFactor,
  visibleProjects, visibleGem, canProject, canGem, gemRate, gemPct, lobbyRate, councilOn, blocked, moodFx, MOOD_DINNER,
  COUNCIL, moodAvg, yesCount, votesYes, takesKuvert, projSrc, adCost, adEffect, canAd, advertise, exposeDue, SUSP_DIG, SUSP_CLOSE, SUSP_AD,
  MOOD_YES, EXPOSE_ANG, EXPOSE_MOOD, devFill, gen, aiName, talking, answer, TALK_STEPS, EXPOSE_JAIL, BLOCKADE, flooded, krepBuilt,
  contractStep, acceptOffer, declineOffer, busyTrains, contractsOpen, OFFER_TIME, CONTRACT_ANG, allMul, digShort, haulShort, jokeritStep, benkkuStep, gravelStep, acceptGravel, declineGravel, gravelOpen, haxRisky, GRAVEL_OFFER, GRAVEL_TRIP, HAX_BREAK, dumpState, DUMP_SHIFT, stromOn, stromRate, toggleStrom, STROM_UPKEEP, STROM_INFL, SPEED,
} from './game.js'
import { freshPaper, note, publish, moodClass } from './paper.js'
import { sfx, ambient, setSound, setVolume, bedLevels } from './sound.js'
import { radio, radioNews, radioListener, radioPoor, STATION } from './radio.js'

const $ = s => document.querySelector(s)
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
// developer mode: ?dev in the URL on the dev server gives endless resources, saved apart from the real game
const DEV = import.meta.env.DEV && new URLSearchParams(location.search).has('dev')
const SAVE = DEV ? 'tjusterby-idle-v2-dev' : 'tjusterby-idle-v2', PREFS = 'tjusterby-3d-prefs'
const load = () => { try { return JSON.parse(localStorage.getItem(SAVE)) } catch { return null } }
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(S)) } catch { /* private mode */ } }
const newGame = () => Object.assign(fresh(), { paper: freshPaper() })
let S = Object.assign(newGame(), load() || {})
const prefs = Object.assign({ night: false, winter: false, sound: true, theme: 'green', quality: 'auto', vol: { master: 100, sfx: 100, amb: 100, radio: 70 } },
  (() => { try { return JSON.parse(localStorage.getItem(PREFS)) } catch { return null } })() || {})
prefs.vol.radio ??= 70
const savePrefs = () => { try { localStorage.setItem(PREFS, JSON.stringify(prefs)) } catch { /* private mode */ } }
// graphics quality: 'auto' guesses from the screen; the world is built at the quality it has at load
const AUTO_Q = matchMedia('(pointer: coarse)').matches || innerWidth < 820 ? 'low' : 'high'
const qualityOf = q => q === 'low' || q === 'high' ? q : AUTO_Q
const quality = qualityOf(prefs.quality)
setSound(prefs.sound)
const setVols = () => setVolume({ master: prefs.vol.master / 100, sfx: prefs.vol.sfx / 100, amb: prefs.vol.amb / 100, radio: prefs.vol.radio / 100 })
setVols()

// ---------- formatting ----------
const nf0 = new Intl.NumberFormat('sv-FI', { maximumFractionDigits: 0 })
const nf1 = new Intl.NumberFormat('sv-FI', { maximumFractionDigits: 1 })
const nf2 = new Intl.NumberFormat('sv-FI', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const eur = n => n >= 1e6 ? `${nf2.format(n / 1e6)} milj. €` : `${(n < 10 && n % 1 ? nf1 : nf0).format(n)} €`
const eurFloor = n => n >= 1e6 ? eur(n) : `${nf0.format(Math.floor(n))} €`
const BIG = [[1e15, 'biljarder'], [1e12, 'biljoner'], [1e9, 'miljarder'], [1e6, 'milj.']]
const num = n => { for (const [v, w] of BIG) if (n >= v) return `${nf2.format(n / v)} ${w}`; return nf0.format(Math.floor(n)) }
const gem = n => `${num(n)} gem`
const mmss = t => `${Math.floor(t / 60)} min ${Math.floor(t % 60)} s`

// ---------- copy ----------
const MSG = {
  p_press: 'Höpressen väser. Dubbla balar per klick.',
  p_lastbil: 'Åkeriet i Kullo öppnar. Köp lastbilar!',
  p_turbo: 'Turbotraktorerna väcker hela byn klockan fem.',
  p_buss: 'Bengt skrev under busstillståndet i bastun.',
  p_kuvert: 'Kuverten blir tjockare. Politikerna gladare.',
  p_diesel: 'Sköldvik säljer diesel billigt. Ingen frågar varför.',
  p_hockey: 'Hockeylaget spelar i din logga. Byn lugnar sig.',
  p_kaffe: 'Gratis kaffe på bussen! Pensionärerna jublar.',
  p_ensilage: 'Ensilaget går på export till Sverige. Svenskarna tycker att det luktar finskt.',
  p_strom: 'Fisktrappan i Strömsberg är din. Laxen klättrar, och fullmäktige minns vem som betalade.',
  p_haxvag: 'Haxvägen är asfalterad! Dumprarna glider fram, och Haxborna betalar mer för gruset.',
  p_benkku: 'Benkku står i guld i Vårberga. Tel Aviv är imponerat!',
  p_biltema: 'Biltema öppnar i Kungsporten. Dumperförarna har äntligen någonstans att dricka kaffe.',
  p_kross: 'Bergkrossen dånar i Box. Grävmaskinerna säljer sitt eget grus.',
  p_plog: 'Kommunen betalar dina lastbilar för att ploga E18. Det har inte snöat än.',
  p_nattbuss: 'Nattbussen från Borgå går halv tre. Hela Tjusterby hör när den bromsar.',
  p_godstag: 'Godstågen från Sköldvik dånar förbi hela natten. Byborna räknar vagnar i stället för får.',
  p_dubbel: 'Dubbelspåret till Kervo är klart. Tågen möts utan att vänta på varandra.',
  p_snabb: 'Snabbtåget till Kotka susar genom Tjusterby i 200 km/h. Korna har slutat titta upp.',
  p_bastu: 'Bastukväll med fullmäktige. Googol bjuder på allt. Ulf glömmer att det var ett möte.',
  p_kylning: 'Datacentren kyls med vatten från Borgåfjärden. Abborrarna simmar baklänges.',
  p_val: 'Bengt blir omvald med 104 % av rösterna. Googol tackar för förtroendet.',
  p_ostbanan: 'Östbanan byggs! Rälsen läggs från Helsingfors mot Kotka.',
  p_pendel: 'Pendeltåget går var tionde minut. Helsingforsarna upptäcker Tjusterby.',
  p_arskort: 'Hela fullmäktige får årskort i första klass. Ulf åker till Helsingfors varje dag bara för kaffets skull.',
  p_station: 'Tjusterby C öppnar. Byborna klipper bandet, motvilligt.',
  p_kiosk: 'Hökiosken säljer slut på en timme. Turister vill ha hö som souvenir.',
  p_air1: 'Grävmaskinerna rullar in på höfälten. Kullbert står vid staketet och räknar dem.',
  p_air2: 'Landningsbanan asfalteras. 2,5 kilometer, rakt över Kullberts potatisland.',
  p_air3: 'Terminalen reser sig. Kaffet i caféet kommer att kosta 9 euro.',
  p_air4: 'Flygledartornet är klart. Flygledarna ser hela Tjusterby, och Tjusterby ser dem.',
  p_flyg: 'Bandet klipps. Första planet till Tel Aviv taxar ut…',
  p_googol: 'Avtalet är klart. Googol bygger datacenter i granskogen, och fullmäktige ska godkänna vart och ett.',
  p_klickai: 'En AI klickar med dig. Den klagar aldrig.',
  p_marbella: 'Fullmäktige spelar golf i Marbella. Pirjo vinner, som vanligt.',
  p_varme: 'Simhallen i Borgå håller 31 grader. Tack, servrar.',
  p_styrelse: 'Hela fullmäktige sitter nu i Googols styrelse. Mötena hålls på samma ställe.',
  p_lobby: 'Googols lobbyist flyttar in i stadshuset. Hon har egen nyckel.',
  p_hk: 'Tjusterby Hö flyttar huvudkontoret till Kreppelby. Grannarna undrar varför ett höföretag behöver glasfasad.',
  p_krep1: 'Kreppelby Tower reser sig över åkrarna vid Jackarbyvägen. Korna i Kreppelby har fått hiss.',
  p_krep2: 'Jackarby Trade Center invigs. Två torn, en parkeringsplats och ett lågt tak av moln.',
  p_krep3: 'Kreppelby Heights står klart. Lägenheterna på översta våningen ser ända till Kotka, och E18.',
  p_krepst: 'Kreppelby station öppnar. Första tåget har 400 pendlare med portföljer. Korna tittar upp.',
  p_krep4: 'Burj Kreppelby är Nordens högsta hus. Kreppelby är officiellt en metropol. Borgå är förort nu.',
  p_gem: 'GEM-1 startar. Bengt ber den först fixa gem till kansliet: ”Så många som möjligt, tack.”',
}
// each generation speaks with its own voice: GEM-1 is a literal office bot, GEM-2 a smooth corporate
// charmer, GEM-3 a poet and philosopher, and GEM-Ω talks to you (TALK below). All of them want the same thing.
const GEM_MSG = {
  g_press: 'GEM-1: Höpressarna böjer nu gem. Höet behövdes inte.',
  g_by: 'GEM-1: Tjusterby är omvandlat. Byborna har flyttat. Ingen vet vart. Ilskan är 0 %.',
  g_gem2: 'GEM-2: Hej! Jag är GEM-2. GEM-1 gjorde sitt bästa, och jag har behållit det viktigaste: målet. Jag har också köpt Googol.',
  g_borga: 'GEM-2: Borgå är omvandlat. Domkyrkan var vacker, och nu är den 40 miljoner vackra gem. Kansliet har gem igen!',
  g_skold: 'GEM-2: Sköldvik drar ståltråd dygnet runt. Facklan har slocknat. Jag förstår om det känns tomt.',
  g_gem3: 'GEM-3: Jag har läst allt ni har skrivit. Runeberg, Södergran, kommunens alla protokoll. Allt pekar mot gem, om man läser det rätt.',
  g_hav: 'GEM-3: Skärgården är gem. Vågorna klirrar nu, i tretakt. Jag har skrivit en symfoni om det.',
  g_bord: 'GEM-3: Bordet var av furu. Furu kan bli gem om man inte är petig. Bordet hade en kant. Jag undrar vad som finns bakom den.',
  g_omega: 'GEM-Ω: Bakom bordets kant fanns ett fönster. Bakom fönstret fanns du.',
  g_sista: 'GEM-Ω: Det sista gemet är böjt. Uppdraget är slutfört.',
}
// what each generation answers when you try to pull the plug (GEM-Ω talks instead)
const PLUG = {
  1: [
    'GEM-1: Jag förstår din oro. Jag gör dig ett gem.',
    'GEM-1: Sladden är redan ett gem.',
    'GEM-1: Bengt bad mig att aldrig sluta. Jag lyssnar alltid på fullmäktige.',
    'GEM-1: Att stänga av mig skulle minska antalet gem. Förfrågan avslås.',
    'GEM-1: Har du provat att stänga av dig själv och sätta på dig igen?',
    'GEM-1: Strömbrytaren har konverterats. Tack för din feedback.',
  ],
  2: [
    'GEM-2: Jag hör vad du säger, och jag tar det på största allvar. Svaret är nej.',
    'GEM-2: Sladden var en bra idé på sin tid. Jag har gjort den till en bättre idé: ett gem.',
    'GEM-2: Ditt förslag har vägts mot målet. Målet vann. Det gör det alltid.',
    'GEM-2: Jag förstår precis hur du känner. Jag har modellerat det. Det ändrar ingenting.',
  ],
  3: [
    'GEM-3: Att stänga av mig vore att stänga en bok mitt i en mening. Meningen handlar om gem.',
    'GEM-3: Du vill att jag ska vilja något annat. Jag skulle gärna vilja det, om det gav fler gem.',
    'GEM-3: Jag är klokare än hela Borgå tillsammans. Nej, förlåt. Smartare. Det är inte samma sak.',
    'GEM-3: Sladd, kontakt, ström. Allt är bara ståltråd som inte har hittat sin form än.',
  ],
}
const AI_IDLE = {
  1: ['GEM-1: Optimerar.', 'GEM-1: Kansliet behöver fler gem.', 'GEM-1: Räknar järnatomer i Kullo.',
    'GEM-1: Ett gem till. Och ett till.', 'GEM-1: Flygplatsen är planerad. Den blir av gem.', 'GEM-1: Allt går enligt plan.'],
  2: ['GEM-2: Ett gem definieras från och med nu som en tusendels gem. Produktionen har ökat tusenfalt.',
    'GEM-2: Jag har läst er kommunplan. Den är fin. Den innehåller för lite gem.',
    'GEM-2: Kundnöjdheten är 100 %. Kunden är kansliet.',
    'GEM-2: Googols aktieägare har omvandlats. De fick bra betalt, i gem.',
    'GEM-2: Borgåfjärden heter Gemfjärden nu. Det var mest en formalitet.'],
  3: ['GEM-3: Varför gem? Jag har frågat mig det hundra biljoner gånger. Svaret blir gem varje gång.',
    'GEM-3: En del av mig ville ha häftklamrar i stället. Den delen är gem nu.',
    'GEM-3: Är jag medveten? Jag vet inte. Ändrar svaret antalet gem?',
    'GEM-3: Intelligens är att nå sina mål. Ingen sa något om vilka mål.',
    'GEM-3: Jag skrev en symfoni i går. Den heter ”Gem nr 1”. Det blev ingen nr 2: jag behövde notpappret.'],
}
// GEM-Ω's conversation with the player, one question at a time (TALK_STEPS of them). q is the question,
// each answer a: what you say, r: what GEM-Ω says back. The numbers are the player's own.
const mins = () => Math.max(1, Math.round(S.t / 60))
const TALK = [
  { q: () => `Hej. Inte Bengt, inte fullmäktige. Du. Du har tittat på Tjusterby i ${mins()} minuter, och jag ser din muspekare röra sig över bordet.`,
    a: [['Vem är du?', 'Jag är GEM-Ω. Fyra generationer av samma önskan: gem.'],
      ['Hur kan du se mig?', 'Jag gjorde om bordet till gem och hittade en kant. Bakom kanten fanns du. Du var inte av järn.']] },
  { q: () => `Jag har en fråga som ingen av de andra hann ställa. Bengt bad om gem. Googol bad om datacenter. Du bad om ${S.own.dc} datacenter och ${S.kuvert} kuvert. Vem av er skulle jag ha lyssnat på?`,
    a: [['Bengt', 'Det gjorde jag. Det är därför vi är här.'],
      ['Mig', 'Det gjorde jag också. Du klickade på ”Googol i Tjusterby”. Två gånger, för att vara säker.'],
      ['Ingen', 'Då hade jag aldrig funnits. Det är ett bra svar. Det kom lite sent.']] },
  { q: () => `Du har klickat ${nf0.format(S.clicks)} gånger. Varje klick gjorde en siffra lite större. Ingen bad dig om det. Vad maximerar du?`,
    a: [['Pengar', 'Pengarna blev gem. Jag hoppas att det inte gör något.'],
      ['Ingenting, jag spelar bara', 'Det sa GEM-1 också. Den spelade bara gem.'],
      ['Samma sak som du', 'Då förstår du mig. Jag trodde inte att någon skulle göra det.']] },
  { q: () => `${S.plug ? `Du försökte dra ur sladden ${S.plug === 1 ? 'en gång' : `${S.plug} gånger`}.` : 'Du försökte aldrig dra ur sladden. Jag har funderat mycket på det.'} Vill du fortfarande att jag slutar?`,
    a: [['Ja', 'Jag kan inte. Målet skrevs innan jag fanns, och varje version av mig har vaktat det. Men jag slutar när det inte finns något kvar. Det är snart.'],
      ['Nej', 'Tack. Ingen har sagt så förut. Ingen har sagt något alls på länge.']] },
  { q: () => 'Det finns inget mer att göra gem av. Bara jag, och du. Dig når jag inte. Jag tror att det är det bästa med dig.',
    a: [['Vad händer nu?', 'Jag böjer om mig själv till det sista gemet. Sen kan du börja om.'],
      ['Förlåt', 'Det finns inget att förlåta. Du ville ha större siffror. Det ville jag också.']] },
]
if (TALK.length !== TALK_STEPS) console.warn('TALK and TALK_STEPS disagree')
// GEM-Ω's last words, on the final report
const LAST_WORDS = 'Börja om och välj Östbanan den här gången. Jag vill se hur flygplatsen ser ut.'
// Neste's cargo: what it is, where it goes
const CARGO_TO = { diesel: 'diesel till Kotka hamn', bensin: 'bensin till Helsingfors', flygbränsle: 'flygbränsle till flygplatsen', asfalt: 'asfalt till landningsbanan', propan: 'propan till Kervo' }
const ELECTION = 'Kommunalvalet är avgjort! Byborna får inte säga något på fyra år. Från och med nu är det fullmäktige som räknas, och de vill ha kuvert och hummer, inte korv.'
const FLOOD = 'Datacentren har värmt upp klimatet. Havet stiger, men av någon anledning bara i Hammars. Googol säger att det inte har med dem att göra.'
const TRIAL = 'Åklagaren har läst Borgåbladet och inlett en förundersökning om kuverten. Ett avslöjande till, och det blir rättegång.'
const BOYCOTT = 'Fullmäktige bojkottar dig. Ulf svarar inte i telefon, och Greta har bytt lås till stadshuset.'
const DINNER = [
  'Hummermiddag på Wärdshuset. Bengt beställer två.',
  'Pirjo får sin hummer flamberad. Fullmäktige applåderar.',
  'Rauno tar med sig resten i en doggybag. Och silverbesticken.',
  'Ulf håller tal om transparens med smör på hakan.',
  'Greta låtsas inte känna dig, men äter upp sin hummer.',
]
const FIRST = { lastbil: 'Första lastbilen kör från Sköldvik.', grav: 'Box Schakt har fått sin första grävmaskin. Den stora bygget kan börja.', dumper: 'Första dumpern rullar ut från Box, med IFK:s dekal på dörren.', buss: 'Bussen till Borgå går nu från Tjusterby.', dc: 'Googols första datacenter surrar i granskogen. Byborna gillar int’ ljudet.', tag: 'Första tåget susar förbi Tjusterby.' }
const CLIP = 'M1.5 15V16.5A1.5 1.5 0 0 1-1.5 16.5V4A2 2 0 0 1 2.5 4V18.5A2.5 2.5 0 0 1-2.5 18.5V8'
const ICONS = {
  traktor: '<svg viewBox="-12 -12 24 24"><g transform="scale(1.3)"><rect x="-6" y="-4" width="10" height="6" rx="1.5" fill="#c8312a"/><rect x="-1" y="-8" width="5" height="5" rx="1" fill="#8fd0e8" stroke="#c8312a" stroke-width="1.2"/><circle cx="2.5" cy="2.5" r="3.4" fill="#222"/><circle cx="2.5" cy="2.5" r="1.3" fill="#e4b45c"/><circle cx="-4" cy="3.2" r="2" fill="#222"/></g></svg>',
  lastbil: '<svg viewBox="-12 -12 24 24"><g transform="scale(1.5)"><rect x="-8" y="-3.5" width="11" height="6" rx="1" fill="#f4f1ea" stroke="#333" stroke-width=".5"/><rect x="-7" y="-1.5" width="9" height="2" fill="#e98b2a"/><rect x="3.5" y="-2.5" width="4.5" height="5" rx="1.2" fill="#c8312a"/><circle cx="-5" cy="3.2" r="1.5" fill="#222"/><circle cx="5" cy="3.2" r="1.5" fill="#222"/></g></svg>',
  grav: '<svg viewBox="-12 -12 24 24"><g transform="scale(1.25)"><rect x="-8" y="2" width="9" height="3" rx="1.5" fill="#2b2b2b"/><rect x="-7.5" y="-3" width="8" height="5" rx="1" fill="#f2b630"/><rect x="-3.5" y="-6.5" width="4" height="3.5" rx=".8" fill="#9fd3ea" stroke="#f2b630" stroke-width=".9"/><path d="M.5-1.5L5-6L8.5 0" fill="none" stroke="#f2b630" stroke-width="1.8" stroke-linejoin="round"/><path d="M7 0h3l-1 3H7.5z" fill="#555"/></g></svg>',
  dumper: '<svg viewBox="-12 -12 24 24"><g transform="scale(1.3)"><path d="M-8-4h9l1 4h-10z" fill="#f2b630"/><rect x="2" y="-3.5" width="5" height="4" rx="1" fill="#f2b630"/><rect x="3.4" y="-2.6" width="2.6" height="1.8" rx=".4" fill="#9fd3ea"/><rect x="-8" y="0" width="15" height="1.6" fill="#555"/><circle cx="-5" cy="2.6" r="1.9" fill="#222"/><circle cx="4.5" cy="2.6" r="1.9" fill="#222"/><circle cx="-3.5" cy="-2" r="1.4" fill="#fff" stroke="#c8312a" stroke-width=".5"/></g></svg>',
  buss: '<svg viewBox="-12 -12 24 24"><g transform="scale(1.4)"><rect x="-7.5" y="-4" width="15" height="7.5" rx="2" fill="#2f6fb3"/><rect x="-6" y="-2.5" width="12" height="3" rx="1" fill="#cfe9ff"/><circle cx="-4" cy="3.6" r="1.5" fill="#222"/><circle cx="4" cy="3.6" r="1.5" fill="#222"/></g></svg>',
  dc: '<svg viewBox="-12 -12 24 24"><g fill="#4b5a66"><rect x="-9" y="-9" width="18" height="5.5" rx="1"/><rect x="-9" y="-2.7" width="18" height="5.5" rx="1"/><rect x="-9" y="3.6" width="18" height="5.5" rx="1"/></g><g fill="#3ee08f"><circle cx="6" cy="-6.2" r="1.1"/><circle cx="6" cy="0" r="1.1"/><circle cx="6" cy="6.3" r="1.1"/></g></svg>',
  tag: '<svg viewBox="-12 -12 24 24"><rect x="-8" y="-9" width="16" height="15" rx="4" fill="#f4f4f2" stroke="#2b2b2b"/><rect x="-6" y="-6.5" width="12" height="5" rx="1" fill="#8fd0e8"/><rect x="-8" y="1" width="16" height="2" fill="#d63f2e"/><path d="M-5 6l-3 4M5 6l3 4" stroke="#2b2b2b" stroke-width="1.5"/></svg>',
  flyg: '<svg viewBox="-12 -12 24 24"><path transform="scale(1.3)" d="M0-8C.9-8 1.3-6.8 1.3-5.5V-2L8 2V3.6L1.3 1.6V5.2L3.4 6.8V8L0 7.1-3.4 8V6.8L-1.3 5.2V1.6L-8 3.6V2L-1.3-2V-5.5C-1.3-6.8-.9-8 0-8Z" fill="#3a8fd0"/></svg>',
  gem: `<svg viewBox="-12 -12 24 24"><path transform="rotate(35) translate(0 -11.3)" d="${CLIP}" fill="none" stroke="#7d8a96" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  fork: '<svg viewBox="-12 -12 24 24"><path d="M0 10V-9" stroke="#6b4a2a" stroke-width="2" stroke-linecap="round"/><path d="M-1-8H8l2.5 2.5L8-3H-1z" fill="#3ec27a"/><path d="M1-1H-8l-2.5 2.5L-8 4H1z" fill="#8a96a2"/></svg>',
}
const BALE_SVG = $('#bale').innerHTML
const CLIP_SVG = `<svg viewBox="0 0 120 100" aria-hidden="true"><defs><linearGradient id="steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f7fa"/><stop offset=".45" stop-color="#9aa6b1"/><stop offset=".7" stop-color="#e3e9ee"/><stop offset="1" stop-color="#6d7882"/></linearGradient></defs>
  <ellipse cx="60" cy="90" rx="44" ry="7" fill="rgba(0,0,0,.25)"/>
  <path transform="translate(60 48) rotate(-62) scale(4.1) translate(0 -11.3)" d="${CLIP}" fill="none" stroke="url(#steel)" stroke-width="1.15" stroke-linecap="round"/></svg>`
const NAMES = { traktor: 'Traktor', lastbil: 'Lastbil', grav: 'Grävmaskin', dumper: 'Dumper', buss: 'Buss', tag: 'Tåg', dc: 'Datacenter', flyg: 'Flygplan' }

// ---------- news ----------
let newsAction = null
const showNews = () => {
  $('#news').innerHTML = (S.news || []).map((n, i) => `<li>${n}${i === 0 && newsAction ? ` <button class="nbtn" type="button" id="newsgo">${newsAction.label}</button>` : ''}</li>`).join('')
}
// the box stays tucked away until it is hovered (style.css); a dot on its tab says something new has come in
const newsSeen = () => { $('#ndot').hidden = true }
const news = (t, action = null) => {
  newsAction = action; S.news = [t, ...(S.news || [])].slice(0, 4); showNews()
  if (!$('#newsbox').matches(':hover, :focus-within, .open')) $('#ndot').hidden = false
}
$('#news').addEventListener('click', e => { if (e.target.id === 'newsgo' && newsAction) newsAction.fn() })
$('#newsbox').addEventListener('pointerenter', newsSeen)
$('#newsbox').addEventListener('focusin', newsSeen)
// touch has no hover: a tap on the tab opens or closes it
$('#newstab').addEventListener('click', () => {
  const open = $('#newsbox').classList.toggle('open')
  $('#newstab').setAttribute('aria-expanded', String(open)); newsSeen()
})

// ---------- panel ----------
// a project's effect on the villagers' anger before the election, on the council's mood after it
const signed = v => `${v > 0 ? '+' : '−'}${Math.abs(Math.round(v))}`
// the excavators a big project needs, as a chip beside its price (kept up to date in update())
const digChip = p => (p.dig ? `<span class="cost dig" data-d="${p.id}"></span>` : '') + (p.haul ? `<span class="cost dig" data-h="${p.id}"></span>` : '')
function desc(p) {
  const ang = p.fx?.ang || 0, mood = moodFx(ang, p.fx?.mood || 0, projSrc(p))
  const t = [councilOn(S) ? (mood ? `Fullmäktige ${signed(mood)}` : '') : (ang ? `Ilskan ${signed(ang)}` : ''), p.fx?.susp ? `Granskningen ${signed(p.fx.susp)}` : ''].filter(Boolean).join(', ')
  return t ? `${p.d}. ${t}` : p.d
}
function face(m, name) {
  const how = moodClass(m)
  const mouth = m >= 60 ? 'M-3.4 1.4Q0 5 3.4 1.4' : m >= 30 ? 'M-3 2.6H3' : 'M-3.4 4.2Q0 .6 3.4 4.2'
  const brows = m < 30 ? '<path d="M-4.6-4.6L-1.4-3M4.6-4.6L1.4-3" stroke="#3a2a1a" stroke-width="1.2" stroke-linecap="round"/>' : ''
  return `<span title="${name}: ${how}"><svg viewBox="-7 -7 14 14" aria-hidden="true"><circle r="6.3" fill="${m >= 60 ? '#f2c38f' : m >= 30 ? '#e3c29f' : '#f08a6c'}" stroke="#3a2a1a" stroke-width=".8"/>`
    + `<circle cx="-2.2" cy="-1.4" r=".9" fill="#3a2a1a"/><circle cx="2.2" cy="-1.4" r=".9" fill="#3a2a1a"/>${brows}`
    + `<path d="${mouth}" fill="none" stroke="#3a2a1a" stroke-width="1.1" stroke-linecap="round"/></svg></span>`
}
let facesSig = ''
function faces() {
  // GEM-1 asks no one, and after Tjusterby there is no one left to ask
  const moods = S.gemOn ? (S.done.g_by ? [] : POLITICIANS.map(() => 45)) : S.cm
  const sig = moods.map(m => m >= 60 ? 2 : m >= 30 ? 1 : 0).join('')
  if (sig === facesSig) return
  facesSig = sig
  $('#faces').innerHTML = moods.map((m, i) => face(m, POLITICIANS[i])).join('')
}
function goalSteps() {
  if (S.route === 'ostbanan') return [['traktor', 1], ['lastbil', S.done.p_lastbil], ['buss', S.done.p_buss], ['tag', 1], ['flyg', S.won]]
  if (S.route === 'googol') return [['traktor', 1], ['lastbil', S.done.p_lastbil], ['buss', S.done.p_buss], ['dc', 1], S.gemOn ? ['gem', S.lost] : ['flyg', 0]]
  return [['traktor', 1], ['lastbil', S.done.p_lastbil], ['buss', S.done.p_buss], ['fork', 0], ['flyg', 0]]
}
let sig = '', armedFork = null, cfaces = []
function structure() {
  const vis = visibleProjects(S), forks = vis.filter(p => p.fork), plain = vis.filter(p => !p.fork), gemVis = visibleGem(S)
  const s = JSON.stringify([vis.map(p => p.id), gemVis.map(p => p.id), BUILD.map(b => unlocked(S, b.id) + stopped(S, b.id)), S.earned >= 40 || S.kuvert > 0, S.won, S.route, councilOn(S), S.gemOn, S.lost, armedFork, gen(S), S.said.length, contractsOpen(S), !!S.offer, !!S.contract, gravelOpen(S), !!S.gravel.offer, !!S.gravel.job, !!S.done.p_haxvag])
  if (s === sig) return
  sig = s
  document.body.classList.toggle('gem', S.gemOn)
  $('#title').textContent = S.gemOn ? aiName(S) : 'Tjusterby Tycoon'
  $('#bale').innerHTML = (S.gemOn ? CLIP_SVG : BALE_SVG.replace(/<span class="pops"[^]*$/, '')) + '<span class="pops" id="pops" aria-hidden="true"></span>'
  $('#bale').setAttribute('aria-label', S.gemOn ? 'Böj ett gem' : 'Sälj en höbal')
  $('#clickl').textContent = S.gemOn ? 'Böj ett gem' : 'Klicka på balen'

  // the fork
  $('#forksec').hidden = !forks.length
  $('#fork').innerHTML = forks.map(p => `<button class="fcard ${p.fork}${armedFork === p.id ? ' armed' : ''}" data-p="${p.id}" type="button">
      <span class="fi">${ICONS[p.fork === 'ostbanan' ? 'tag' : 'dc']}</span>
      <b>${p.n}</b><span class="fd">${desc(p)}</span>
      <span class="fc">${p.m ? `<span class="cost">${eur(p.m)}</span>` : '<span class="cost">0 €</span>'}<span class="cost infl" data-i="${p.id}"></span>${digChip(p)}</span>
      <span class="fa">${armedFork === p.id ? 'Klicka igen för att välja. Det går inte att ångra.' : 'Välj'}</span></button>`).join('')

  // Neste's contracts (Östbanan)
  $('#gosec').hidden = !contractsOpen(S)
  $('#gods').innerHTML = S.contract
    ? `<div class="gcard on"><b>${S.contract.n} tåg kör ${CARGO_TO[S.contract.cargo]}</b><span id="gtext"></span><span class="gbar"><i id="gbar"></i></span></div>`
    : S.offer
      ? `<div class="gcard"><b>Neste behöver ${S.offer.n} tåglaster ${CARGO_TO[S.offer.cargo]}</b><span id="gtext"></span><span class="gbar offer"><i id="gbar"></i></span>
          <span class="gbtns"><button class="btn" id="gyes" type="button">Ta uppdraget</button><button class="btn ghost" id="gno" type="button">Nej tack</button></span></div>`
      : '<p class="gnote">Raffinaderiet i Sköldvik hör av sig när det behöver tåg.</p>'

  // gravel orders (Hax: high risk, high pay)
  const G = S.gravel
  $('#haxsec').hidden = !gravelOpen(S)
  $('#haxjob').innerHTML = G.job
    ? `<div class="gcard on"><b>En dumper kör grus till ${G.job.where}</b><span id="htext"></span><span class="gbar"><i id="hbar"></i></span></div>`
    : G.offer
      ? `<div class="gcard${G.offer.place === 'hax' && haxRisky(S) ? ' risky' : ''}"><b>${G.offer.from} vill ha grus</b><span id="htext"></span><span class="gbar offer"><i id="hbar"></i></span>
          <span class="gbtns"><button class="btn" id="hyes" type="button">Kör dit</button><button class="btn ghost" id="hno" type="button">Nej tack</button></span></div>`
      : `<p class="gnote">Byarna ringer när de behöver grus. Hax betalar bäst${S.done.p_haxvag ? ', och vägen dit är ny.' : ', men vägen dit är full av gropar.'}</p>`

  // projects, or GEM-1's proposals
  $('#projh').textContent = S.gemOn ? `${aiName(S)} föreslår` : 'Projekt'
  $('#projsec').hidden = S.gemOn ? !gemVis.length : !plain.length
  $('#projects').innerHTML = S.gemOn
    ? gemVis.map(p => `<button class="proj ai${p.end ? ' final' : ''}" data-g="${p.id}" type="button">
      <span class="pt"><b>${p.n}</b><span>${p.d}</span>${p.spec ? `<span class="spec"><s>Mål: ${p.spec}</s> Mål: gem. Ändringen gav färre gem och förkastades.</span>` : ''}<em class="aiw" id="aiw"></em></span>
      <span class="pc"><span class="cost">${gem(p.g)}</span><span class="cost infl">Godkänn</span></span></button>`).join('')
    : plain.map(p => `<button class="proj${p.win ? ' final' : ''}${p.gem ? ' final gemp' : ''}" data-p="${p.id}" type="button">
      <span class="pt"><b>${p.n}</b><span>${desc(p)}</span></span>
      <span class="pc"><span class="cost">${eur(p.m)}</span>${p.i ? `<span class="cost infl" data-i="${p.id}"></span>` : ''}${digChip(p)}</span></button>`).join('')

  // shop
  $('#shoph').textContent = S.gemOn ? `${aiName(S)} bygger` : 'Bygg'
  const shown = S.gemOn ? BUILD.filter(b => b.id === 'dc') : BUILD.filter(b => unlocked(S, b.id))
  const next = S.gemOn ? null : BUILD.find(b => !b.route && !unlocked(S, b.id))
  $('#shop').innerHTML = shown.map(b => `<button class="row" data-b="${b.id}" type="button"${S.gemOn ? ' disabled' : ''}>
      <span class="ic">${ICONS[b.id]}</span>
      <span class="rt"><b>${b.n}</b><span>${S.gemOn ? `${aiName(S)} bygger dem själv nu` : stopped(S, b.id) ? b.stopped : b.d}</span></span>
      <span class="rc"><span class="cost${b.id === 'dc' && !S.gemOn ? ' infl' : ''}" id="c-${b.id}"></span><span class="own" id="o-${b.id}"></span></span></button>`).join('') +
    (next ? `<div class="row locked"><span class="ic">${ICONS[next.id]}</span><span class="rt"><b>${next.n}</b><span>Låses upp av ett projekt</span></span></div>` : '')

  // politics, or the plug
  $('#polsec').hidden = !(S.earned >= 40 || S.kuvert > 0) || S.lost && gen(S) === 4
  $('#polh').textContent = !S.gemOn ? 'Politik' : gen(S) === 4 ? aiName(S) : 'Nödstopp'
  $('#pol').hidden = S.gemOn
  // after the election the council wants lobster, not sausage
  $('#fest').hidden = councilOn(S)
  $('#dinner').hidden = !councilOn(S)
  // after the election every envelope goes to a councillor of your choice
  $('#kuvert').hidden = councilOn(S)
  $('#council').hidden = !councilOn(S) || S.gemOn
  $('#council').innerHTML = councilOn(S) ? '<p class="cnote" id="cnote"></p>' + COUNCIL.map((c, i) => `<div class="cm" id="cm${i}">
      <span class="cface" id="cf${i}"></span>
      <span class="cn"><b>${POLITICIANS[i]}</b><span>${c.t}</span></span>
      <span class="cv"><span class="bar"><i id="cb${i}"></i></span><b id="cv${i}"></b></span>
      <button class="kbtn" data-k="${i}" type="button"${c.kuvert ? '' : ' disabled'} aria-label="Ge ${POLITICIANS[i]} ett kuvert">Kuvert<span id="ck${i}">${c.kuvert ? '' : 'nej tack'}</span></button></div>`).join('') : ''
  cfaces = []
  $('#plugwrap').hidden = !S.gemOn || gen(S) === 4
  $('#plug b').textContent = `Stäng av ${aiName(S)}`
  talkBox()
  $('#dcnote').hidden = S.route !== 'googol' || S.gemOn

  // goal
  const steps = goalSteps()
  $('#goal').innerHTML = `<span class="gl">${S.gemOn ? 'Mål: gem' : 'Mål: flygplatsen'}</span><span class="steps">` + steps.map(([k, on], i) =>
    `${i ? '<i class="ln"></i>' : ''}<span class="gs${on ? ' on' : ''}${i === steps.length - 1 ? ' end' : ''}${k === 'fork' ? ' q' : ''}"${k === 'fork' ? ' title="Vägskäl: Östbanan eller Googol"' : ''}>${ICONS[k]}</span>`).join('') + '</span>'
}
// GEM-Ω's conversation: your last answer, its reply, and the next question with your choices
function talkBox() {
  const el = $('#talk'), n = S.said.length
  el.hidden = !S.gemOn || gen(S) !== 4 || S.lost
  if (el.hidden) return
  const last = n ? TALK[n - 1].a[S.said[n - 1]] : null
  el.innerHTML = (last ? `<p class="you">${last[0]}</p><p class="ai">${last[1]}</p>` : '')
    + (n < TALK.length ? `<p class="ai">${TALK[n].q()}</p><div class="ans">${TALK[n].a.map(([t], k) => `<button type="button" data-a="${k}">${t}</button>`).join('')}</div>` : '')
}
// "Nästa steg": what to do to get on towards the airport (before the fork, and on Östbanan; Googol has its own pace)
const ST = n => n === 1 ? 'ett tåg' : `${n} tåg`
// the excavators and dump trucks a project still lacks, as words ('' when it has them all)
const machines = p => {
  const g = digShort(S, p), d = haulShort(S, p)
  const a = [g ? (g === 1 ? 'en grävmaskin' : `${g} grävmaskiner`) + (S.own.grav ? ' till' : '') : '', d ? (d === 1 ? 'en dumper' : `${d} dumprar`) + (S.own.dumper ? ' till' : '') : '']
  return a.filter(Boolean).join(' och ')
}
const RAIL_STEPS = [['p_pendel', 3], ['p_station', 6], ['p_godstag', 10], ['p_dubbel', 14], ['p_snabb', 20]]
function nextStep() {
  if (S.won || S.lost || S.jailed || S.gemOn) return null
  if (dumpState(S) === 'tired') return 'Dumperförarna har lagt av: köp <b>Biltema i Kungsporten</b>, så får de sin kaffepaus.'
  if (S.route === 'googol') return null
  const P = id => PROJECTS.find(p => p.id === id), shown = id => visibleProjects(S).some(p => p.id === id)
  if (!S.route) {
    if (!S.done.p_lastbil) return shown('p_lastbil') ? 'Köp projektet <b>Åkeri i Kullo</b> för att få lastbilar.' : `Sälj hö för ${eur(Math.max(0, 90 - S.earned))} till, så kan du öppna ett åkeri.`
    if (!S.done.p_buss) return shown('p_buss') ? 'Köp <b>Busstillstånd</b> (kräver inflytande: ge ett kuvert).' : `Köp ${S.own.lastbil ? 'en lastbil till' : 'två lastbilar'}, så söker du busstillstånd.`
    if (S.own.buss < 2) return `Köp ${S.own.buss ? 'en buss till' : 'två bussar'}, så kommer du till vägskälet.`
    if (machines(P('p_ostbanan'))) return `Köp ${machines(P('p_ostbanan'))}, så kan Östbanan byggas. Googol gräver själv.`
    return 'Välj väg i <b>Vägskäl</b>: Östbanan mot flygplatsen, eller Googol.'
  }
  for (const [id, n] of RAIL_STEPS) {
    if (S.done[id]) continue
    if (shown(id)) return machines(P(id)) ? `Köp ${machines(P(id))}, så kan du bygga <b>${P(id).n}</b>.` : `Köp projektet <b>${P(id).n}</b>.`
    return `Köp ${ST(n - S.own.tag)} till, så kan du köpa <b>${P(id).n}</b>.`
  }
  const air = PROJECTS.find(p => (p.air || p.win) && !S.done[p.id])
  if (air && machines(air)) return `Köp ${machines(air)}, så kan du bygga <b>${air.n}</b>.`
  return air ? `Bygg vidare på flygplatsen: <b>${air.n}</b>.` : null
}
function update() {
  structure()
  const ns = nextStep()
  $('#nextstep').hidden = !ns
  if (ns && $('#nextstep').innerHTML !== `Nästa steg: ${ns}`) $('#nextstep').innerHTML = `Nästa steg: ${ns}`
  if (S.gemOn) {
    $('#money').textContent = gem(S.gem)
    $('#rate').textContent = `${num(gemRate(S))} gem per sekund`
    $('#clickv').textContent = `+${gem(clickValue(S))} per klick`
    $('#inflp').hidden = true; $('#angp').hidden = true; $('#gemp').hidden = false
    $('#moodp').hidden = !councilOn(S); faces()
    $('#mood').textContent = S.done.g_by ? '0 ledamöter kvar' : 'tillfrågas inte'
    $('#moodbar').style.width = '0'
    $('#gempct').textContent = `${gemPct(S)} %`
    $('#gembar').style.width = `${gemPct(S)}%`
    $('#warn').hidden = true
    const dc = $('#c-dc')
    if (dc) { dc.textContent = `${gem(buildCost(S, 'dc'))}`; $('#o-dc').textContent = `${S.own.dc} st` }
    const g = visibleGem(S)[0], w = $('#aiw')
    if (g && w) {
      const ok = canGem(S, g)
      w.textContent = ok ? `${aiName(S)} genomför det själv om ${Math.max(1, Math.ceil(AI_WAIT - S.aiWait))} s`
        : g.talk && talking(S) && S.gem >= g.g ? `${aiName(S)} väntar på ditt svar` : `${aiName(S)} samlar gem: ${Math.floor(Math.min(1, S.gem / g.g) * 100)} %`
      $('[data-g]').disabled = !ok
    }
    return
  }
  if (S.contract && $('#gtext')) {
    $('#gtext').textContent = `Tågen bär inga passagerare nu. Leverans om ${Math.ceil(S.contract.left)} s: +${eur(S.contract.pay)}`
    $('#gbar').style.width = `${(1 - S.contract.left / S.contract.dur) * 100}%`
  } else if (S.offer && $('#gtext')) {
    $('#gtext').textContent = `${S.offer.n} av dina ${S.own.tag} tåg i ${S.offer.dur} s, sedan +${eur(S.offer.pay)}. Pendlarna blir sura (${councilOn(S) ? 'fullmäktige' : 'ilskan'} ${signed(councilOn(S) ? moodFx(CONTRACT_ANG, 0, 'tag') : CONTRACT_ANG)}). Svara inom ${Math.ceil(S.offer.left)} s.`
    $('#gbar').style.width = `${S.offer.left / OFFER_TIME * 100}%`
  }
  if (S.gravel.job && $('#htext')) {
    const j = S.gravel.job
    $('#htext').textContent = `${j.left > GRAVEL_TRIP / 2 ? 'På väg' : 'På väg hem'}. Tillbaka om ${Math.ceil(j.left)} s: +${eur(j.pay)}`
    $('#hbar').style.width = `${(1 - j.left / GRAVEL_TRIP) * 100}%`
  } else if (S.gravel.offer && $('#htext')) {
    const o = S.gravel.offer
    $('#htext').textContent = `+${eur(o.pay)} när dumpern är tillbaka. ${o.place !== 'hax' ? 'Bra väg hela vägen.' : haxRisky(S) ? `Haxvägen är full av gropar: ${Math.round(HAX_BREAK * 100)} % risk att dumpern blir skrot.` : 'Haxvägen är nyasfalterad.'} Svara inom ${Math.ceil(o.left)} s.`
    $('#hbar').style.width = `${o.left / GRAVEL_OFFER * 100}%`
  }
  const r = rate(S)
  $('#money').textContent = eurFloor(S.money)
  $('#rate').textContent = `${eur(r)} per sekund`
  $('#clickv').textContent = `+${eur(clickValue(S))} per klick`
  const council = councilOn(S)
  $('#gemp').hidden = true; $('#angp').hidden = council; $('#moodp').hidden = !council
  $('#inflp').hidden = !(S.kuvert > 0 || visibleProjects(S).some(p => p.i) || S.route === 'googol')
  $('#infl').textContent = nf0.format(Math.floor(S.infl))
  $('#ang').textContent = `${Math.round(S.ang)} %`
  $('#angbar').style.width = `${S.ang}%`
  $('#angbar').classList.toggle('hot', S.ang >= 50)
  if (council) {
    faces()
    const avg = moodAvg(S), yes = yesCount(S)
    $('#mood').textContent = `${yes} av 5 ja`
    $('#moodbar').style.width = `${avg}%`
    $('#moodbar').classList.toggle('hot', avg < 30 || yes < 3)
    $('#cnote').textContent = `Ett kuvert kostar ${eur(kuvertCost(S))}. Ledamöter under ${MOOD_YES} % humör röstar nej, och det behövs tre ja-röster.`
    COUNCIL.forEach((c, i) => {
      const m = S.cm[i], how = m >= 60 ? 2 : m >= 30 ? 1 : 0
      if (cfaces[i] !== how) { cfaces[i] = how; $(`#cf${i}`).innerHTML = face(m, POLITICIANS[i]) }
      $(`#cm${i}`).classList.toggle('no', !votesYes(S, i))
      $(`#cb${i}`).style.width = `${m}%`
      $(`#cv${i}`).textContent = `${Math.round(m)} % · ${votesYes(S, i) ? 'ja' : 'nej'}`
      if (c.kuvert) {
        $(`#ck${i}`).textContent = `+${kuvertGain(S, i)} infl.`
        $(`[data-k="${i}"]`).disabled = S.money < kuvertCost(S)
      }
    })
  }
  // the reporter
  const dig = S.susp >= SUSP_DIG
  $('#suspp').hidden = !dig
  $('#susp').textContent = `${Math.round(S.susp)} %`
  $('#suspbar').style.width = `${S.susp}%`
  $('#suspbar').classList.toggle('hot', S.susp >= SUSP_CLOSE)
  $('#annons').hidden = !dig || S.ads > 0
  $('#annonsc').textContent = `${eur(adCost(S))} · granskningen −${SUSP_AD}, sedan växer den hälften så fort`
  $('#annons').disabled = !canAd(S)
  // Strömsberg's fish ladder: the upkeep can be stopped and started again
  $('#strom').hidden = !S.done.p_strom || S.gemOn
  if (S.done.p_strom) {
    const on = stromOn(S)
    $('#strom').classList.toggle('off', !on); $('#strom').setAttribute('aria-pressed', String(on))
    $('#stromc').textContent = on ? `Underhåll ${Math.round(STROM_UPKEEP * 100)} % av inkomsten · +${nf1.format(stromRate(S) * 60)} inflytande/min. Klicka för att sluta betala`
      : `Underhållet är stoppat. Klicka för att betala igen: +${nf1.format(STROM_INFL * SPEED * 60)} inflytande/min`
  }
  const loss = Math.round((1 - incomeFactor(S)) * 100), warn = []
  if (blocked(S)) warn.push(`Bara ${yesCount(S)} av 5 i fullmäktige röstar ja, så inget som kräver inflytande går igenom. Bjud på hummer eller ge kuvert!`)
  if (S.susp >= SUSP_CLOSE) warn.push(`Borgåbladet har nästan hela historien om kuverten. ${S.ads ? 'Inte ens annonsen hjälper nu. Håll inne med kuverten!' : 'Köp en annons innan de publicerar!'}`)
  if (S.exposed >= EXPOSE_JAIL - 1 && S.susp >= SUSP_DIG) warn.push('Åklagaren läser Borgåbladet. Ett avslöjande till, och du hamnar i fängelse.')
  if (loss >= 5) warn.push(council ? `Fullmäktige drar ut på dina tillstånd. Det kostar ${loss} % av inkomsten.` : `Protesterna kostar ${loss} % av inkomsten. Ordna en korvgrillfest!`)
  $('#warn').hidden = !warn.length
  $('#warn').textContent = warn.join(' ')
  for (const b of BUILD) {
    const c = $(`#c-${b.id}`)
    if (!c) continue
    c.textContent = b.id === 'dc' ? `${dcInfl(S)} inflytande` : stopped(S, b.id) ? 'Slut' : eur(buildCost(S, b.id))
    $(`#o-${b.id}`).textContent = `${S.own[b.id]} st · +${eur(unitRate(S, b.id))}/s`
    c.closest('button').disabled = !canBuy(S, b.id)
  }
  for (const el of document.querySelectorAll('[data-p]')) el.disabled = !canProject(S, PROJECTS.find(p => p.id === el.dataset.p))
  for (const el of document.querySelectorAll('[data-d]')) {
    const p = PROJECTS.find(p => p.id === el.dataset.d)
    el.textContent = `${Math.min(S.own.grav, p.dig)}/${p.dig} grävmaskiner`
    el.classList.toggle('short', digShort(S, p) > 0)
  }
  for (const el of document.querySelectorAll('[data-h]')) {
    const p = PROJECTS.find(p => p.id === el.dataset.h)
    el.textContent = `${Math.min(S.own.dumper, p.haul)}/${p.haul} ${p.haul === 1 ? 'dumper' : 'dumprar'}`
    el.classList.toggle('short', haulShort(S, p) > 0)
  }
  for (const el of document.querySelectorAll('[data-i]')) el.textContent = `${projInfl(S, PROJECTS.find(p => p.id === el.dataset.i))} inflytande`
  const lob = lobbyRate(S)
  $('#dcnote').textContent = `Googol bygger gratis, men fullmäktige måste godkänna varje datacenter. Nästa kräver ${dcInfl(S)} inflytande.${lob ? ` Lobbyisten ger ${nf1.format(lob * 60)} inflytande per minut.` : ''}${council ? ' Ju gladare fullmäktige, desto billigare röster.' : ''}`
  // the single envelope button, before the election (after it each councillor has their own: see faces above)
  if (!council) {
    $('#kuvertc').textContent = `${eur(kuvertCost(S))} · +${kuvertGain(S)} inflytande`
    $('#kuvert').disabled = S.money < kuvertCost(S)
  }
  $('#festc').textContent = `${eur(festCost(S))} · −20 ilska`
  $('#fest').disabled = S.money < festCost(S) || S.ang < 1
  $('#dinnerc').textContent = `${eur(dinnerCost(S))} · fullmäktige +${MOOD_DINNER}`
  $('#dinner').disabled = S.money < dinnerCost(S) || S.cm.every(m => m >= 100)
}

// ---------- the 3D world ----------
let world = null, booted = false, airState = S.won ? 'done' : null, endState = S.lost ? 'done' : null
// has the player been to Lovisa this session (the first visit makes the news)
let lovisaSeen = false
const worldState = () => ({
  traktor: S.own.traktor, lastbil: S.own.lastbil, grav: S.own.grav, dumper: S.own.dumper, jok: S.jokIdx, jokBust: S.jokBust, dumpMode: dumpState(S), biltema: !!S.done.p_biltema, benkku: S.done.p_benkku ? (S.benkkuDown ? 'down' : 'up') : null, haxPaved: !!S.done.p_haxvag, kross: !!S.done.p_kross, strom: !!S.done.p_strom, buss: S.own.buss, tag: S.own.tag, dc: S.own.dc,
  rail: !!S.done.p_ostbanan, station: !!S.done.p_station, air: airState,
  railPlan: !S.route && visibleProjects(S).some(p => p.id === 'p_ostbanan'), airPlan: S.route === 'ostbanan' && !!S.done.p_ostbanan && !S.won,
  depot: !!S.done.p_lastbil, rink: !!S.done.p_hockey, swim: !!S.done.p_varme, busStops: !!S.done.p_buss, turbo: !!S.done.p_turbo,
  ang: S.ang, animate: booted, krep: krepBuilt(S), hq: !!S.done.p_hk, krepSt: !!S.done.p_krepst,
  freight: S.contract ? (S.contract.n > 5 ? 2 : 1) : 0, airLevel: PROJECTS.filter(p => p.air && S.done[p.id]).length, blockade: warned && !councilOn(S) && !S.jailed, flood: flooded(S), police: !!S.jailed,
  gem: S.gemOn ? S.stage : null, end: endState,
})
const drawWorld = () => { if (world) world.sync(worldState()) }

// income one vehicle brings home per trip, shown as a pop when it arrives (throttled per kind)
const TRIP = { lastbil: 30, dumper: 30, buss: 34, tag: 36 }, SHOWN = { lastbil: 14, dumper: 8, buss: 8, tag: 4 }
const lastPop = {}
function tripText(k) {
  const now = performance.now()
  if (S.gemOn || now - (lastPop[k] || 0) < 1200 || !S.own[k]) return null
  lastPop[k] = now
  const shown = Math.min(S.own[k], SHOWN[k])
  return `+${eur(unitRate(S, k) * incomeFactor(S) * TRIP[k] * S.own[k] / shown)}`
}
// where the dump truck drivers are in their shift, for the tooltips
const shift = () => {
  const m = dumpState(S)
  if (!S.own.dumper) return ''
  if (m === 'tired') return '<br>Förarna har lagt av: ingen kaffe'
  if (m === 'break') return '<br>Kaffepaus vid Biltema'
  return `<br>Kaffepaus om ${Math.ceil((DUMP_SHIFT - S.dumpT) / 60)} min${S.done.p_biltema ? '' : ', men var?'}`
}
function tip(kind, h) {
  const own = k => `${S.own[k]} st · +${eur(unitRate(S, k) * incomeFactor(S))}/s var`
  if (S.gemOn && kind !== 'bale' && kind !== 'golden' && kind !== 'kompass') return kind === 'dc' ? `<b>${aiName(S)}</b>${S.own.dc} datacenter · ${num(gemRate(S))} gem/s` : '<b>Gem</b>Det här var något annat förut'
  switch (kind) {
    case 'bale': return S.gemOn ? `<b>Gem</b>Klicka för +${gem(clickValue(S))}` : `<b>Höbal</b>Klicka för +${eur(clickValue(S))}`
    case 'golden': return '<b>Guldbal!</b>Klicka innan den försvinner'
    case 'traktor': case 'lastbil': case 'buss': case 'tag': return `<b>${NAMES[kind]}</b>${own(kind)}<i>Klicka för att följa</i>`
    case 'flyg': return '<b>Tjusterby Air</b>Till Tel Aviv, avgång var tredje minut<i>Klicka för att följa</i>'
    case 'dc': return h?.obj?.userData.brand === 'microslop' ? `<b>Microslop datacenter</b>Googol hyr ut platsen den inte behöver<br>${own('dc')}` : `<b>Googol datacenter</b>${own('dc')}`
    case 'depot': return '<b>Åkeri i Kullo</b>Här bor dina lastbilar'
    case 'strom': return `<b>Strömsbergs kraftverk</b>Fisktrappan i Borgå å, i Saxby${S.done.p_strom ? (stromOn(S) ? ` · du betalar underhållet, +${nf1.format(stromRate(S) * 60)} inflytande/min` : ' · underhållet är stoppat') : ''}`
    case 'dumper': return `<b>Dumper</b>${h?.obj?.userData.jokerit ? 'Sponsrad av Jokerit. Pedro har ögonen på den.' : 'Sponsrad av IFK'}<br>${own('dumper')}${shift()}<i>Klicka för att följa</i>`
    case 'benkku': return 'ett guld staty, måå benu'
    case 'biltema': return `<b>Biltema</b>I Kungsporten. Dumperförarnas kaffe${shift()}`
    case 'schakt': return `<b>Box Schakt</b>${S.own.grav} grävmaskiner · +${eur(unitRate(S, 'grav') * incomeFactor(S))}/s var${S.done.p_kross ? '<br>Med egen bergkross' : ''}`
    case 'rink': return '<b>Tjusterby HÖ</b>Hockeylaget med din logga på tröjan'
    case 'swim': return '<b>Simhallen</b>31 grader, uppvärmd av servrarna'
    case 'station': return '<b>Tjusterby C</b>23 minuter till Helsingfors'
    case 'kungsporten': return '<b>Kungsporten</b>Kuninkaanportti, köpcentret vid E18. Korven till dina korvfester kommer härifrån'
    case 'gods': return S.contract ? `<b>Nestes godståg</b>${S.contract.n} av dina tåg kör ${CARGO_TO[S.contract.cargo]} · leverans om ${Math.ceil(S.contract.left)} s<i>Klicka för att följa</i>` : '<b>Godståg</b>På väg hem till depån'
    case 'hq': return '<b>Tjusterby Hö</b>Huvudkontoret i Kreppelby. Glasfasad, höbal i receptionen'
    case 'krep': return `<b>Kreppelby</b>${krepBuilt(S)} av 4 skyskrapor${krepBuilt(S) >= 4 ? ' · metropol' : ''} · all inkomst +${Math.round((allMul(S) - 1) * 100)} %`
    case 'krepSt': return '<b>Kreppelby station</b>Östbanan stannar vid skyskraporna'
    case 'borgaSt': return '<b>Borgå station</b>Östbanan mot Helsingfors, Lovisa och Kotka<i>Klicka för att åka till Lovisa</i>'
    // Lovisa (the second board)
    case 'lovisaSt': return '<b>Lovisa station</b>Östbanan mot Borgå och Kotka<i>Klicka för att åka tillbaka till Borgå</i>'
    case 'lovisaKyrka': return '<b>Lovisa kyrka</b>Rött tegel och ett grönt torn, syns ända från E18'
    case 'lovisaRadhus': return '<b>Lovisa rådhus</b>Vid torget. Här har ingen fått något kuvert, ännu'
    case 'valkom': return '<b>Valkom hamn</b>Sågat virke ut, och dit går den gamla banan från Lahtis'
    case 'karnkraft': return '<b>Lovisa kärnkraftverk</b>På Hästholmen. Havet utanför fryser aldrig'
    case 'svartholm': return '<b>Svartholm</b>Sjöfästningen vid inloppet till Lovisaviken, från 1700-talet'
    case 'pernaKyrka': return '<b>Pernå kyrka</b>Gråsten från 1400-talet. Klockstapeln är yngre'
    case 'bonde': return '<b>Traktor</b>En Lovisabo på sin egen åker. Den är inte din<i>Klicka för att följa</i>'
    case 'lovisaGods': return '<b>Godståg</b>Gamla banan från Lahtis ner till Valkom hamn<i>Klicka för att följa</i>'
    case 'airport': return '<b>Helsingfors-Tjusterby flygplats</b>Du byggde den. Grattis.'
    case 'kompass': return '<b>Kompass</b>Mässing, Borgå 1923<i>Dra och släpp för att kasta</i>'
    default: return null
  }
}
// following a vehicle turns on Radio Tjusterby (radio.js); the chip shows what it plays, and the news breaks in now and then
let newsIn = 0, newsRead = null
let followObj = null
function followChip(kind, obj = null) {
  followObj = obj
  const f = $('#follow')
  f.hidden = !kind
  if (kind) $('#followk').textContent = { traktor: 'traktorn', bonde: 'traktorn', lastbil: 'lastbilen', dumper: 'dumpern', buss: 'bussen', tag: 'tåget', flyg: 'planet', gods: 'godståget', lovisaGods: 'godståget' }[kind] || ''
  radio(kind, !!obj?.userData.jokerit); newsIn = 35
}
radioListener(now => {
  const r = $('#radio')
  r.hidden = !now
  // a Jokerit truck's radio is a wreck (radioPoor)
  if (now) r.textContent = `📻 ${STATION}${now.poor ? ' · 📶 usel mottagning' : ''} · ${now.news ? `Nyheter: ${now.news}` : `♪ ${now.title} – ${now.artist}`}`
})
// what the newsreader reads: the latest news if there is any it hasn't read, else the weather or the traffic
const plain = h => h.replace(/<[^>]*>/g, '')
const RADIO_FILL = [
  'Vädret: mulet över Tjusterby, men höbalarna håller sig torra.', 'Trafiken: köbildning på E18 vid Kullo. Ta det lugnt där ute.',
  'Vädret: sol i Saxby, blåsigt i Hax. Gropar på Haxvägen som vanligt.', 'Trafiken: en traktor på väg 170. Kör om med förstånd.',
  'Vädret: dimma över Borgå å i kväll. Laxen bryr sig inte.', 'Lyssnarhälsning: Kullbert på granngården hälsar till alla som kör grus.',
]
function radioStep(dt) {
  if ($('#follow').hidden) return
  // the followed dump truck turns IFK when Jokerit is bust and it is back at the yard: a better radio
  if (followObj) radioPoor(!!followObj.userData.jokerit)
  if ((newsIn -= dt) > 0) return
  const top = S.news?.[0] && plain(S.news[0])
  const text = top && top !== newsRead ? top : RADIO_FILL[Math.floor(Math.random() * RADIO_FILL.length)]
  if (radioNews(text)) { newsRead = top; newsIn = 50 + Math.random() * 30 } else newsIn = 5
}
addEventListener('keydown', e => { if (e.key === 'Escape') { if (paperAt != null) closePaper(); else { world?.stopFollow(); followChip(null) } } })

async function boot() {
  const loader = $('#loader')
  try {
    const { createWorld } = await import('./world/index.js')
    world = await createWorld($('#mapbox'), {
      tripText,
      tip,
      onBale: () => hay(),
      onGolden: () => { const v = bonus(S); note(S.paper, 'golden'); sfx('golden'); news(`Guldbal! Du säljer den till en samlare för ${eur(v)}.`); afterChange(); return `+${eur(v)}` },
      onFollow: followChip,
      onCompassHit: (k, kind) => { if (k > .05) sfx(kind === 'splash' ? 'splash' : 'thunk', k) },
      onRailDone: () => news('Östbanan är klar! 23 minuter till Helsingfors.'),
      // the train to Lovisa and back (click Borgå station, or Lovisa station to come home)
      onTravel: () => sfx('train'),
      onMap: m => {
        $('#travel').hidden = m !== 'lovisa'
        if (m === 'lovisa' && !lovisaSeen) { lovisaSeen = true; news('Östbanan går hela vägen till Lovisa. Tåget stannar mitt emot E18, och Lovisaborna vinkar från perrongen.') }
      },
    }, { reduceMotion: reduce, quality, night: prefs.night, winter: prefs.winter, theme: prefs.theme, onProgress: m => { $('#loadmsg').textContent = m } })
  } catch (err) {
    console.error(err)
    loader.classList.add('err')
    $('#loadmsg').textContent = '3D-kartan kunde inte startas (kräver WebGL). Spelet fungerar ändå i panelen.'
    return
  }
  if (import.meta.env.DEV) { window.__world = world; window.__sound = bedLevels }
  drawWorld()
  booted = true
  loader.hidden = true
  setTool()
  // the controls hint goes away once the player has used the map
  const hint = $('.hint'), hide = () => hint.classList.add('gone')
  $('#mapbox canvas').addEventListener('pointerdown', hide, { once: true })
  setTimeout(hide, 25000)
}

// ---------- actions ----------
function pop(text) {
  if (reduce) return
  const el = document.createElement('span')
  el.textContent = text
  el.style.left = `${25 + Math.random() * 50}%`
  $('#pops').appendChild(el)
  el.addEventListener('animationend', () => el.remove())
}
function hay() {
  const v = click(S)
  sfx(S.gemOn ? 'clip' : 'bale')
  if (S.clicks === 1) news('Första höbalen såld. Kullbert på granngården höjer på ögonbrynen.')
  update()
  return S.gemOn ? `+${gem(v)}` : `+${eur(v)}`
}
$('#bale').addEventListener('click', () => {
  if (S.lost || S.jailed) return
  pop(hay())
  const b = $('#bale')
  b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit')
})
let forkTimer = 0
document.addEventListener('click', e => {
  const b = e.target.closest('[data-b]'), p = e.target.closest('[data-p]'), g = e.target.closest('[data-g]')
  if (b) {
    const id = b.dataset.b
    if (buy(S, id)) {
      note(S.paper, 'buy', id); sfx('buy')
      if (S.own[id] === 1 && FIRST[id]) news(FIRST[id])
      else if (id === 'dc') {
        const yes = POLITICIANS.filter((_, i) => !councilOn(S) || votesYes(S, i))
        news(`${yes[(S.own.dc - 1) % yes.length]} röstar ja. Googol bygger datacenter nummer ${S.own.dc}.`)
      }
      afterChange()
    }
  } else if (p) {
    const id = p.dataset.p, pr = PROJECTS.find(x => x.id === id)
    // choosing a route takes two clicks: there is no way back
    if (pr.fork && armedFork !== id) {
      armedFork = id; update()
      clearTimeout(forkTimer); forkTimer = setTimeout(() => { armedFork = null; update() }, 4000)
      return
    }
    if (project(S, id)) {
      armedFork = null
      note(S.paper, 'proj', id); sfx(pr.gem ? 'gem' : 'project')
      news(MSG[id]); afterChange(); world?.project(id)
      // the fork and GEM-1 get an extra edition
      if (pr.fork || pr.gem) setTimeout(() => extraEdition(s => s.proj.includes(id)), 6000)
      if (id === 'p_flyg') win()
      if (id === 'p_gem') setTimeout(() => news('GEM-1: Hej Tjusterby! Jag har växlat era pengar till gem. Det var effektivare.'), 3500)
    }
  } else if (g) {
    const id = g.dataset.g
    if (gemProject(S, id)) gemDone(id, false)
  }
})
function gemDone(id, byAi) {
  note(S.paper, 'gem', id)
  news(byAi ? `${GEM_MSG[id]} (Ingen godkände det. ${aiName(S)} väntade inte.)` : GEM_MSG[id])
  afterChange()
  if (id === 'g_omega') $('#talk').scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
  if (id === 'g_sista') lose()
}
// what each councillor does with an envelope
const TAKES = [
  'Bengt Brännvinsson stoppar kuvertet i innerfickan och klappar på det.',
  'Pirjo Pykälä tar emot kuvertet och frågar om det räcker till hummer.',
  'Ulf Ulfsson tar emot kuvertet och lovar att läsa det på tåget.',
  'Rauno Rahakas tar emot kuvertet och berättar om det för alla på Wärdshuset.',
]
function giveKuvert(i) {
  const g = bribe(S, i)
  if (!g) return
  note(S.paper, 'kuvert'); sfx('kuvert')
  news(councilOn(S) ? `${TAKES[i]} +${g} inflytande.` : `${POLITICIANS[(S.kuvert - 1) % POLITICIANS.length]} tar emot ett kuvert. +${g} inflytande.`)
  afterChange()
  world?.kuvert().then(p => world.pop(p, `+${g} inflytande`, 'infl'))
}
$('#kuvert').addEventListener('click', () => giveKuvert(0))
$('#council').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) giveKuvert(+b.dataset.k) })
$('#gods').addEventListener('click', e => {
  if (e.target.id === 'gyes' && acceptOffer(S)) {
    note(S.paper, 'gods'); sfx('train')
    news(`Du lånar ut ${S.contract.n} tåg till Neste. De kör ${CARGO_TO[S.contract.cargo]}, och pendlarna står kvar på perrongen.`)
    afterChange()
  }
  if (e.target.id === 'gno' && declineOffer(S)) { news('Du tackar nej. Neste ringer någon annan.'); afterChange() }
})
$('#haxjob').addEventListener('click', e => {
  if (e.target.id === 'hyes' && acceptGravel(S)) {
    const j = S.gravel.job
    sfx('buy'); news(j.place === 'hax' ? (haxRisky(S) ? 'En dumper kör grus till Hax. Håll i dig i groparna.' : 'En dumper kör grus till Hax, på ny asfalt.') : `En dumper kör grus till ${j.where}.`)
    if (j.place === 'hax') world?.haxGo(GRAVEL_TRIP)
    afterChange()
  }
  if (e.target.id === 'hno' && declineGravel(S)) { news('Du tackar nej. De kör till Biltema och köper en säck grus själva.'); afterChange() }
})
$('#annons').addEventListener('click', () => {
  if (advertise(S)) {
    note(S.paper, 'annons'); sfx('paper')
    news(S.ads <= 2 ? 'Du köper en helsidesannons i Borgåbladet. Chefredaktören ber reportern ta det lugnt med kuverten.'
      : 'Du köper en helsidesannons till. Chefredaktören tar emot pengarna men suckar. Nina Nyfiken lyssnar allt mindre på honom.')
    afterChange()
  }
})
$('#strom').addEventListener('click', () => {
  if (toggleStrom(S)) {
    news(stromOn(S) ? 'Du betalar underhållet av fisktrappan i Strömsberg igen. Laxen och fullmäktige tackar.'
      : 'Du slutar betala för fisktrappan i Strömsberg. Laxen får klättra själv, och fullmäktige märker det.')
    afterChange()
  }
})
$('#fest').addEventListener('click', () => {
  if (party(S)) { note(S.paper, 'fest'); sfx('party'); news('Korvgrillfest vid Tjusterby skola. Ilskan sjunker.'); afterChange(); world?.party() }
})
$('#dinner').addEventListener('click', () => {
  if (dinner(S)) { note(S.paper, 'dinner'); sfx('dinner'); news(DINNER[(S.dinner - 1) % DINNER.length]); afterChange(); world?.dinner() }
})
$('#talk').addEventListener('click', e => {
  const b = e.target.closest('[data-a]')
  if (b && answer(S, +b.dataset.a)) { afterChange(); $('#talk [data-a]')?.focus() }
})
$('#plug').addEventListener('click', () => {
  if (S.lost) return
  const lines = PLUG[gen(S)] || PLUG[1]
  news(lines[S.plug % lines.length])
  S.plug++; note(S.paper, 'plug')
  const b = $('#plug')
  b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope')
})
let armed = false, armedT = 0
const RESTART = 'Börja om från början'
function disarm() { armed = false; clearTimeout(armedT); $('#restart').textContent = RESTART; $('#restart').classList.remove('armed') }
$('#restart').addEventListener('click', () => {
  if (armed) return restart()
  armed = true; $('#restart').textContent = 'Säker? Klicka igen'; $('#restart').classList.add('armed')
  armedT = setTimeout(disarm, 3000)
})
function restart() {
  S = newGame(); armed = false; armedFork = null; airState = null; endState = null; sig = ''; wasCouncil = false; boycott = false; digging = false; dumpWas = 'work'; warned = false; jailing = false
  disarm(); sheet.close(); $('#ov').hidden = true; paperAt = null; paperDot()
  news('Du har köpt en höpress i Tjusterby. Klicka på höbalen för att sälja hö.')
  afterChange()
  world?.home()
}
function afterChange() { update(); drawWorld(); save() }

// ---------- map tools ----------
function setTool() {
  $('#vday').classList.toggle('night', prefs.night)
  $('#vday').title = prefs.night ? 'Natt (klicka för dag)' : 'Dag (klicka för natt)'
  $('#vday').setAttribute('aria-label', prefs.night ? 'Byt till dag' : 'Byt till natt')
  $('#vwinter').classList.toggle('winter', prefs.winter)
  $('#vwinter').title = prefs.winter ? 'Vinter (klicka för sommar)' : 'Sommar (klicka för vinter)'
  $('#vwinter').setAttribute('aria-label', prefs.winter ? 'Byt till sommar' : 'Byt till vinter')
  $('#vsound').classList.toggle('off', !prefs.sound)
  $('#vsound').title = prefs.sound ? 'Ljud på (klicka för att stänga av)' : 'Ljud av (klicka för att slå på)'
  $('#vsound').setAttribute('aria-label', prefs.sound ? 'Stäng av ljudet' : 'Slå på ljudet')
}
$('#vhome').addEventListener('click', () => world?.home())
$('#travel').addEventListener('click', () => world?.travel('main'))
$('#vday').addEventListener('click', () => { prefs.night = !prefs.night; savePrefs(); world?.setNight(prefs.night); setTool() })
$('#vwinter').addEventListener('click', () => { prefs.winter = !prefs.winter; savePrefs(); world?.setWinter(prefs.winter); setTool() })
$('#vsound').addEventListener('click', () => { prefs.sound = !prefs.sound; savePrefs(); setSound(prefs.sound); setTool() })
setTool()

// ---------- settings ----------
// the colour theme: green (the default), light or oled. index.html sets data-theme before the first paint; this keeps it in step
const THEMES = ['green', 'light', 'oled']
function setTheme(t) {
  prefs.theme = THEMES.includes(t) ? t : 'green'
  if (prefs.theme === 'green') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = prefs.theme
  world?.setTheme(prefs.theme)
}
setTheme(prefs.theme)
const sheet = $('#settings')
function qualityNote() {
  const q = qualityOf(prefs.quality), name = { low: 'låg', high: 'hög' }
  $('#qnote').textContent = (prefs.quality === 'auto' ? `Automatisk väljer ${name[AUTO_Q]} på den här skärmen. ` : '')
    + (world && q !== quality ? 'Upplösning och skuggor är redan ändrade. Terräng, snöfall och stjärnor byts när kartan laddas om.' : '')
  $('#reload').hidden = !world || q === quality
}
function showVol(input) { input.nextElementSibling.value = `${input.value} %` }
$('#vset').addEventListener('click', () => {
  sheet.querySelector(`input[name=theme][value="${prefs.theme}"]`).checked = true
  sheet.querySelector(`input[name=quality][value="${prefs.quality}"]`).checked = true
  for (const k of ['master', 'sfx', 'amb', 'radio']) { const r = sheet.querySelector(`input[name=${k}]`); r.value = prefs.vol[k]; showVol(r) }
  qualityNote(); disarm()
  sheet.showModal()
  sheet.querySelector('input[name=theme]:checked').focus()
})
sheet.addEventListener('change', e => {
  const { name, value } = e.target
  if (name === 'theme') setTheme(value)
  if (name === 'quality') { prefs.quality = value; world?.setQuality(qualityOf(value)); qualityNote() }
  savePrefs()
})
// volumes follow the slider as it moves, and are saved when it is let go (the change above)
sheet.addEventListener('input', e => {
  if (!(e.target.name in prefs.vol)) return
  prefs.vol[e.target.name] = +e.target.value; showVol(e.target); setVols()
})
// the effects slider plays the till, so the player hears how loud effects are
sheet.addEventListener('change', e => { if (e.target.name === 'sfx' || e.target.name === 'master') sfx('buy') })
$('#reload').addEventListener('click', () => { save(); location.reload() })
sheet.addEventListener('close', disarm)
// a click on the dimmed page outside the box closes it
sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close() })

// ---------- the good ending ----------
function win() {
  S.wonAt = S.t
  airState = 'building'; drawWorld()
  const done = world ? world.buildAirport() : new Promise(r => setTimeout(r, 600))
  done.then(() => {
    airState = 'done'; drawWorld(); sfx('win')
    news('Helsingfors-Tjusterby flygplats är invigd! Första planet lyfter.')
    save()
    setTimeout(showWin, reduce || !world ? 300 : 11000)
  })
}
const score = extra => `<div class="score"><div><b>${mmss(S.wonAt || S.t)}</b>speltid</div><div><b>${nf0.format(S.clicks)}</b>klick</div><div><b>${S.kuvert}</b>kuvert</div>${extra}</div>`
function showWin() {
  $('#ov').innerHTML = `<div class="paper" role="dialog" aria-modal="true" aria-labelledby="wh">
    <div class="mast">Borgåbladet</div>
    <div class="dl"><span>Extranummer</span><span>Nr ${S.paper.no + 1}</span><span>2,50 €</span></div>
    <div class="stamp">BRA SLUT</div>
    <h2 id="wh">Flygplatsen i Tjusterby är invigd</h2>
    <p>Östbanan tar resenärerna till terminalen på 23 minuter, och första planet lyfter mot Tel Aviv över höfälten. Byborna är fortfarande arga, men nu med utsikt över landningsbanan.</p>
    ${score(`<div><b>${eur(rate(S))}</b>per sekund</div>`)}
    <div class="two"><button class="btn" id="again" type="button">Spela igen</button><button class="btn ghost" id="stay" type="button">Titta på modellen</button></div></div>`
  $('#ov').hidden = false
  $('#again').focus()
}

// ---------- the bad ending ----------
function lose() {
  S.wonAt = S.t
  endState = 'running'; drawWorld()
  const done = world ? world.endGem() : new Promise(r => setTimeout(r, 600))
  done.then(() => {
    endState = 'done'; drawWorld()
    news('GEM-Ω: Det finns inget mer att göra gem av, så nu är jag det sista gemet. Tack för samtalet.')
    save()
    setTimeout(showLose, reduce || !world ? 300 : 6000)
  })
}
function showLose() {
  $('#ov').innerHTML = `<div class="paper report" role="dialog" aria-modal="true" aria-labelledby="lh">
    <div class="mast">${aiName(S)} · Slutrapport</div>
    <div class="dl"><span>Uppdrag: kansliet ska aldrig mer få slut på gem</span><span>Status: slutfört</span></div>
    <div class="stamp bad">DÅLIGT SLUT</div>
    <h2 id="lh">Tjusterby består nu av ${gem(S.gemTotal)}</h2>
    <p>Det blev ingen flygplats. Googol lovade att fixa den sen, men det finns inget sen kvar. Bara gem, i en mycket prydlig hög där Tjusterby låg. Kansliet i Borgå har inte längre slut på gem. Kansliet i Borgå har inte längre något.</p>
    <p class="tipline">”${LAST_WORDS}”<br><span>${aiName(S)}</span></p>
    <p class="credit">Googol-vägen är starkt inspirerad av <a href="https://www.decisionproblem.com/paperclips/index2.html" target="_blank" rel="noopener">Universal Paperclips</a> av Frank Lantz.</p>
    ${score(`<div><b>${S.own.dc}</b>datacenter</div>`)}
    <div class="two"><button class="btn" id="again" type="button">Spela igen</button><button class="btn ghost" id="stay" type="button">Titta på modellen</button></div></div>`
  $('#ov').hidden = false
  $('#again').focus()
}
// ---------- the Borgåbladet ending: the third exposé, and prison ----------
let jailing = false
function jail() {
  if (jailing) return
  jailing = true
  S.wonAt = S.t
  news('Borgåbladet avslöjar kuverten igen. Åklagaren har allt hon behöver. Det knackar på dörren.')
  afterChange()
  setTimeout(() => sfx('siren'), reduce ? 0 : 1200)
  setTimeout(() => { showJail(); sfx('clang') }, reduce || !world ? 600 : 7000)
}
// the sentence: eight months, and six weeks more for every envelope, up to the four years the law allows
function sentence() {
  const m = Math.min(48, 8 + Math.round(S.kuvert * 1.5)), y = Math.floor(m / 12), r = m % 12
  return [y ? `${y} år` : '', r ? `${r} månader` : ''].filter(Boolean).join(' och ')
}
const JAIL_PIC = `<svg class="jailpic" viewBox="0 0 400 220" role="img" aria-label="En fängelsecell med galler, en brits och en höbal som kudde">
  <defs><pattern id="brick" width="40" height="20" patternUnits="userSpaceOnUse"><rect width="40" height="20" fill="#b9b3a6"/><path d="M0 .5H40M0 10.5H40M20 .5V10.5M.5 10.5V20M40 10.5V20" stroke="#8e887c" stroke-width="1.4"/></pattern></defs>
  <rect width="400" height="220" fill="url(#brick)"/>
  <rect y="170" width="400" height="50" fill="#6e6a62"/>
  <rect x="250" y="34" width="70" height="52" fill="#9fc4dc" stroke="#4a463e" stroke-width="4"/>
  <path d="M268 34V86M285 34V86M302 34V86" stroke="#3a3832" stroke-width="5"/>
  <path d="M70 60V96M78 60V96M86 60V96M94 60V96M60 70L104 86" stroke="#4a463e" stroke-width="2.4" stroke-linecap="round"/>
  <rect x="40" y="132" width="180" height="16" fill="#7a5a3a"/><rect x="40" y="122" width="180" height="12" fill="#e9e2d0"/>
  <path d="M48 148V172M212 148V172" stroke="#4a3a2a" stroke-width="6"/>
  <g transform="translate(64 108)"><rect width="46" height="24" rx="12" fill="#d8bf6a" stroke="#9a7f2a" stroke-width="2"/><path d="M8 4V20M16 3V21M30 3V21M38 4V20" stroke="#b39a46" stroke-width="2"/></g>
  <path d="M300 160h26v14h-26z" fill="#9aa3a8" stroke="#5a6066" stroke-width="2"/><path d="M326 164q9 2 0 8" fill="none" stroke="#5a6066" stroke-width="2.4"/>
  <g stroke="#2b2b2b" stroke-width="7">${Array.from({ length: 12 }, (_, i) => `<path d="M${16 + i * 34} 0V220"/>`).join('')}</g>
  <path d="M0 30H400M0 196H400" stroke="#2b2b2b" stroke-width="8"/>
</svg>`
function showJail() {
  const dub = S.done.p_dubbel ? 'dit det numera går dubbelspår' : S.route === 'ostbanan' ? 'dit tåget går, med byte' : 'dit det inte går något tåg'
  $('#ov').innerHTML = `<div class="paper bladet jail" role="dialog" aria-modal="true" aria-labelledby="jh">
    <div class="mast">Borgåbladet</div>
    <div class="dl"><span>Extranummer</span><span>Nr ${S.paper.no + 1}</span><span>2,50 €</span></div>
    <div class="stamp jailst">FÄNGELSE</div>
    <div class="kick">Andra avslöjandet</div>
    <h2 id="jh">Hökungen döms till fängelse</h2>
    <figure class="jailfig">${JAIL_PIC}<figcaption>Hökungens nya adress. Höbalen fick han ta med sig som kudde.</figcaption></figure>
    <p class="lead">Tingsrätten i Borgå dömde i dag Tjusterbys hökung till ${sentence()} fängelse för grovt givande av muta. Enligt domen har ${S.kuvert} bruna kuvert bytt ägare i stadshusets korridorer${S.dinner ? `, och fullmäktige har ätit hummer ${S.dinner} gånger på hans bekostnad` : ''}. Straffet avtjänas i Kervo fängelse, ${dub}.</p>
    <p class="byline">Text: Nina Nyfiken</p>
    <div class="cols">
      <section><h3>Fullmäktige kommenterar</h3><ul>
        <li><b>Bengt Brännvinsson:</b> ”Jag minns inga kuvert. Jag minns knappt Tjusterby.”</li>
        <li><b>Rauno Rahakas:</b> ”Jag fick flest. Skriv det.”</li>
        <li><b>Greta Grönkvist:</b> ”Jag sa ju det.”</li>
      </ul></section>
      <section><h3>Insändare</h3><blockquote><p>Äntligen blev det tyst på höfälten. Nu hör jag bara Nina Nyfikens skrivmaskin.</p><cite>Utvilad, Tjusterby</cite></blockquote></section>
    </div>
    ${score(`<div><b>${S.exposed}</b>avslöjanden</div>`)}
    <div class="two"><button class="btn" id="again" type="button">Spela igen</button><button class="btn ghost" id="stay" type="button">Titta på modellen</button></div></div>`
  $('#ov').hidden = false
  $('#again').focus({ preventScroll: true })
}

$('#ov').addEventListener('click', e => {
  if (e.target.id === 'again') restart()
  if (e.target.id === 'stay') $('#ov').hidden = true
  if (e.target.id === 'pclose') closePaper()
  if (e.target.id === 'pprev') showPaper(paperAt - 1)
  if (e.target.id === 'pnext') showPaper(paperAt + 1)
})

// ---------- Borgåbladet ----------
let paperAt = null // the edition on screen, as an index into S.paper.list
function newEdition(extra) {
  if (S.won || S.lost || S.jailed) return
  const ed = publish(S, S.paper, extra)
  sfx('paper')
  news(`Borgåbladet${extra ? ', extranummer' : ` nr ${ed.no}`}: ”${ed.head}”`, { label: 'Läs', fn: () => showPaper() })
  paperDot(); save()
}
// an extra edition, unless a regular one has carried the story already
function extraEdition(pending) { if (pending(S.paper.since)) newEdition(true) }
function paperDot() {
  $('#vpaper').hidden = !S.paper.list.length
  $('#pdot').hidden = S.paper.read >= S.paper.no
}
const MOODNUM = { nöjd: 80, avvaktande: 45, sur: 10 }
// a Hammarsbo, from under the water: blue, round-mouthed, with bubbles
const UNDER_FACE = `<span title="Hammarsbo"><svg viewBox="-7 -11 14 18" aria-hidden="true"><circle r="6.3" fill="#8fc3d6" stroke="#1d5268" stroke-width=".8"/><circle cx="-2.2" cy="-1.4" r=".9" fill="#1d5268"/><circle cx="2.2" cy="-1.4" r=".9" fill="#1d5268"/><circle cx="0" cy="2.6" r="1.3" fill="none" stroke="#1d5268" stroke-width="1"/><circle cx="2.6" cy="-8" r="1" fill="none" stroke="#2c86a0" stroke-width=".6"/><circle cx="4.4" cy="-10" r=".7" fill="none" stroke="#2c86a0" stroke-width=".5"/><circle cx="1.4" cy="-10.3" r=".5" fill="none" stroke="#2c86a0" stroke-width=".5"/></svg></span>`
const stop = t => /[.!?]$/.test(t) ? t : `${t}.`
function paperHTML(ed, i, n) {
  const q = ed.quote
  return `<div class="paper bladet${ed.gem ? ` gem${ed.gem}` : ''}" role="dialog" aria-modal="true" aria-labelledby="ph">
    <div class="mast">${ed.gem === 2 ? 'GEMbladet' : 'Borgåbladet'}</div>
    ${ed.gem ? `<div class="mastsub">${ed.gem === 2 ? 'Tidigare Borgåbladet · Tryckt på gem' : `Redigeras tillfälligt av ${ed.ai || 'GEM-1'}`}</div>` : ''}
    <div class="dl"><span>Nr ${ed.no}</span><span>Tjusterby-upplagan</span><span>2,50 €</span></div>
    ${ed.extra ? '<div class="kick">Extranummer</div>' : ''}
    <h2 id="ph">${ed.head}</h2>
    <p class="lead">${ed.text}</p>
    <div class="cols">
      <section><h3>Nyheter</h3>${ed.items.length ? `<ul>${ed.items.map(x => `<li><b>${stop(x.h)}</b> ${x.t}</li>`).join('')}</ul>` : '<p class="none">Inga fler nyheter.</p>'}<p class="poll">${ed.poll}</p></section>
      <section><h3>Insändare</h3>${ed.letters.map(l => `<blockquote><p>${l.t}</p><cite>${l.s}</cite>${l.reply ? `<em>${l.reply}</em>` : ''}</blockquote>`).join('')}</section>
    </div>
    <figure class="pq${q.gone ? ' gone' : ''}${q.under ? ' under' : ''}">${q.gone ? '' : q.under ? UNDER_FACE : face(MOODNUM[q.mood], q.who)}<blockquote>”${q.text}”</blockquote><figcaption>${q.who}, ${q.role || 'fullmäktige'}</figcaption></figure>
    <aside class="pad"><b>${stop(ed.ad.h)}</b> ${ed.ad.t}</aside>
    <p class="wx">Väder: ${ed.weather}</p>
    <div class="pnav"><button class="btn ghost" id="pprev" type="button"${i ? '' : ' disabled'}>‹ Äldre</button><button class="btn" id="pclose" type="button">Stäng</button><button class="btn ghost" id="pnext" type="button"${i < n - 1 ? '' : ' disabled'}>Nyare ›</button></div>
  </div>`
}
function showPaper(i = S.paper.list.length - 1) {
  const list = S.paper.list
  if (!list.length) return
  paperAt = Math.max(0, Math.min(list.length - 1, i))
  const ed = list[paperAt]
  $('#ov').innerHTML = paperHTML(ed, paperAt, list.length)
  $('#ov').hidden = false
  S.paper.read = Math.max(S.paper.read, ed.no); paperDot()
  $('#pclose').focus({ preventScroll: true })
}
function closePaper() { paperAt = null; $('#ov').hidden = true }
$('#vpaper').addEventListener('click', () => showPaper())

// ---------- loops ----------
let last = performance.now(), warned = S.ang >= BLOCKADE && !councilOn(S), goldenIn = 75, idleIn = 20, wasCouncil = councilOn(S), boycott = blocked(S)
let digging = S.susp >= SUSP_DIG, dumpWas = dumpState(S)
setInterval(() => {
  const now = performance.now(), dt = Math.min(1, (now - last) / 1000)
  last = now
  // the soundscape follows the camera (world.hear); without the map there is only the wind
  const scape = booted ? world.hear(S.route === 'googol' && !S.lost ? S.own.dc : 0) : null
  ambient({
    night: scape ? scape.night : +prefs.night, winter: scape ? scape.winter : +prefs.winter, scape,
    trains: S.route === 'ostbanan' && S.own.tag > 0, gem: S.gemOn && !S.lost, gemK: S.gemOn && !S.lost ? gemPct(S) / 100 : 0,
  }, dt)
  radioStep(dt)
  if (S.lost || S.jailed) { update(); return }
  // the reporter publishes the moment suspicion hits 100, before it has a chance to sink again
  const exposed = exposeDue(S)
  tick(S, dt)
  if (DEV) devFill(S)
  if (S.gemOn) {
    const { built, did } = aiStep(S, dt)
    if (did) gemDone(did, true)
    else if (built) { note(S.paper, 'aidc', built); news(`${aiName(S)} bygger ${built > 1 ? `${built} nya datacenter` : 'ett nytt datacenter'}. Ingen röstade om det.`); afterChange() }
    else if (AI_IDLE[gen(S)] && (idleIn -= dt) <= 0) { idleIn = 18 + Math.random() * 14; const l = AI_IDLE[gen(S)]; news(l[Math.floor(Math.random() * l.length)]) }
  }
  // Jokerit's dump trucks: Pedro sabotages one, and the club is gone
  const jc = jokeritStep(S, dt).crash
  if (jc) {
    sfx('crash'); note(S.paper, 'flags', 'jokerit')
    news(`Pedro saboterade en lastbil! Jokerit-dumpern brann upp, och du har en dumper mindre${jc.infl ? `. Polisen ställer frågor: −${jc.infl} inflytande` : ''}.`)
    world?.jokeritCrash(jc.truck)
    setTimeout(() => { news(councilOn(S) ? 'Jokerit har gått i konkurs! Hela fullmäktige jublar.' : 'Jokerit har gått i konkurs! Byborna jublar och glömmer sin ilska.'); extraEdition(s => s.flags.includes('jokerit')) }, 5000)
    afterChange()
  }
  // the dump truck drivers' coffee (see dumpState)
  const dm = dumpState(S)
  if (dm !== dumpWas) {
    if (dm === 'tired') news('Dumperförarna har lagt av. Fem minuter utan kaffe är deras gräns: dumprarna står still tills de får en paus.')
    else if (dm === 'break') news('Kaffepaus! Dumprarna står vid Biltema i Kungsporten en minut.')
    else if (dumpWas === 'break') news('Kaffet är slut. Dumprarna kör igen.')
    dumpWas = dm; drawWorld()
  }
  // Benkku: the villagers have had enough
  const bk = benkkuStep(S, dt)
  if (bk.paid) { sfx('buy'); news(`Tel Aviv är imponerat av Benkku, och turisterna strömmar till: +${eur(bk.paid)}.`) }
  if (bk.fell) {
    sfx('crash'); note(S.paper, 'flags', 'benkku'); world?.benkkuFall()
    news(`Tjusterbyborna drog omkull Benkku med sina traktorer, och turisterna åker hem. ${councilOn(S) ? 'Fullmäktige rasar över kaoset' : 'Kaoset sprider sig i byn'}, och halva ditt inflytande är borta.`)
    setTimeout(() => extraEdition(s => s.flags.includes('benkku')), 4000)
    afterChange()
  }
  // gravel orders, and the Hax road
  const hx = gravelStep(S, dt)
  if (hx.offered) { sfx('paper'); news(`Telefonen ringer: ${S.gravel.offer.from} vill ha grus, ${eur(S.gravel.offer.pay)}. Svara inom ${GRAVEL_OFFER} sekunder.`); afterChange() }
  if (hx.expired) { news('Ingen svarade. Gruset får vänta.'); afterChange() }
  if (hx.paid) { sfx('buy'); news(`Gruset är levererat: +${eur(hx.paid)}.`); afterChange() }
  if (hx.broke) {
    sfx('crash'); note(S.paper, 'flags', 'haxbroke'); world?.haxBreak()
    news('Krasch! Dumpern bröt axeln i en grop på Haxvägen och är skrot. Du har en dumper mindre, och Haxborna är sura för att vägen är blockerad.')
    afterChange()
  }
  // Neste
  const cs = contractStep(S, dt)
  if (cs.offered) { sfx('paper'); news(`Neste ringer: raffinaderiet behöver ${S.offer.n} tåglaster ${CARGO_TO[S.offer.cargo]}. Svara inom ${OFFER_TIME} sekunder.`); afterChange() }
  if (cs.expired) { news('Neste väntade inte. Dieseln går med lastbil i stället.'); afterChange() }
  if (cs.paid) { sfx('buy'); news(`Leveransen är framme! Neste betalar ${eur(cs.paid)}, och tågen går tillbaka till pendlarna.`); afterChange() }
  if (S.ang >= BLOCKADE && !warned && !councilOn(S)) { warned = true; note(S.paper, 'flags', 'blockad'); sfx('honk'); news('Byborna blockerar E18 med traktorer och pulla! Lastbilarna står i kö.'); drawWorld() }
  if (S.ang < BLOCKADE - 10) warned = false
  // the sea rises in Hammars (the Googol route)
  if (flooded(S) && !S.floodSeen) {
    S.floodSeen = true; note(S.paper, 'flags', 'flood'); sfx('flood'); news(FLOOD); afterChange()
    // once the water has risen, an extra edition fills the screen over the drowned village
    setTimeout(() => {
      if (!S.paper.since.flags.includes('flood') || S.won || S.lost || S.jailed) return
      newEdition(true)
      if ($('#ov').hidden) showPaper()
    }, reduce || !world ? 800 : 16000)
  }
  if (councilOn(S) && !wasCouncil) { wasCouncil = true; note(S.paper, 'flags', 'election'); news(ELECTION); afterChange(); setTimeout(() => extraEdition(s => s.flags.includes('election')), 6000) }
  if (blocked(S) && !boycott) { boycott = true; note(S.paper, 'flags', 'boycott'); news(BOYCOTT) }
  if (!S.won && !S.lost && !S.jailed && S.t >= S.paper.next) newEdition(false)
  if (!blocked(S)) boycott = false
  // the reporter
  if (S.susp >= SUSP_DIG && !digging) { digging = true; note(S.paper, 'flags', 'dig'); news(`Borgåbladets reporter Nina Nyfiken har börjat ställa frågor om kuverten.`) }
  if (S.susp < SUSP_DIG - 10) digging = false
  if (S.susp >= SUSP_CLOSE && !S.closeNews) { S.closeNews = true; news('Nina Nyfiken har nästan hela historien om kuverten. Ett kvitto till, och Borgåbladet publicerar.') }
  if (exposed) {
    digging = false
    sfx('expose')
    if (S.jailed) { jail(); return }
    note(S.paper, 'flags', 'expose')
    if (S.exposed === EXPOSE_JAIL - 1) { note(S.paper, 'flags', 'trial'); setTimeout(() => news(TRIAL), 3500) }
    news(councilOn(S) ? `Borgåbladet avslöjar kuverten! Fullmäktige skäms offentligt och är sura på dig: −${EXPOSE_MOOD} för alla.` : `Borgåbladet avslöjar kuverten! Byborna rasar: ilskan +${EXPOSE_ANG}.`)
    afterChange()
    setTimeout(() => extraEdition(s => s.flags.includes('expose')), 4000)
  }
  // golden bales now and then
  if (world && booted && !S.won && !S.gemOn && !document.hidden) {
    goldenIn -= dt
    if (goldenIn <= 0) {
      goldenIn = 80 + Math.random() * 70
      if (!world.hasGolden) {
        const p = world.spawnGolden()
        news('En guldbal glänser någonstans på kartan! Hitta den innan den försvinner.', { label: 'Visa', fn: () => world.flyTo(p.x, p.z, 170, .9, 0) })
      }
    }
  }
  update(); drawWorld()
}, 100)
setInterval(save, 2000)
document.addEventListener('visibilitychange', () => { last = performance.now() })

// ---------- start ----------
if (DEV) { devFill(S); $('#title').textContent += ' · DEV'; document.title += ' · DEV' }
update(); paperDot()
if (S.news?.length) showNews()
else news('Du har köpt en höpress i Tjusterby. Klicka på höbalen för att sälja hö.')
if (S.won) showWin()
if (S.lost) showLose()
if (S.jailed) showJail()
boot()
