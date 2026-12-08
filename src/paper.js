// Borgåbladet: the newspaper. Every few minutes an edition is put together from what happened since the
// last one (P.since) and the state of the game: a headline, short news, letters from the villagers, a word
// from a councillor and an ad. No DOM here; main.js records the events, publishes and draws the paper.
import { POLITICIANS, councilOn, gemPct, moodAvg, gen, aiName, flooded, SUSP_DIG, SUSP_CLOSE } from './game.js'

export const EVERY = 240, EVERY_GEM = 100, FIRST_AT = 150 // seconds of play between editions
const KEEP = 8 // editions kept for leafing back

const emptySince = () => ({ buy: {}, proj: [], gem: [], flags: [], kuvert: 0, fest: 0, dinner: 0, golden: 0, aidc: 0, plug: 0, annons: 0, gods: 0 })
export const freshPaper = () => ({ no: 0, next: FIRST_AT, read: 0, list: [], used: [], since: emptySince() })

// record something for the next edition
export function note(P, kind, id) {
  const s = P.since
  if (kind === 'buy') s.buy[id] = (s.buy[id] || 0) + 1
  else if (kind === 'proj' || kind === 'gem' || kind === 'flags') s[kind].push(id)
  else s[kind] = (s[kind] || 0) + (id ?? 1)
}

export const moodClass = m => m >= 60 ? 'nöjd' : m >= 30 ? 'avvaktande' : 'sur'

// ---------- copy ----------
// headline and lead for each project
const PROJ = {
  p_press: ['Ny höpress väcker grannarna', 'Den hydrauliska höpressen i Tjusterby väser dygnet runt. ”Det låter som en tjur med astma”, säger grannen Kullbert.'],
  p_lastbil: ['Åkeri öppnar i Kullo', 'Ett nytt åkeri flyttar in i Kullo. Ägaren lovar att lastbilarna bara kör när det behövs, vilket enligt honom är jämt.'],
  p_turbo: ['Turbotraktorer klockan fem', 'Tjusterbys traktorer har fått turbo. Byborna har fått sömnbrist.'],
  p_buss: ['Busstillstånd beviljat i bastun', 'Fullmäktige beviljade busstillståndet under ett möte som enligt protokollet hölls ”på övre laven”.'],
  p_kuvert: ['Rekordförsäljning av kuvert', 'Pappershandeln i Borgå har sålt slut på bruna kuvert i storlek C4. ”Någon skickar väldigt mycket post”, säger butiksbiträdet.'],
  p_diesel: ['Dieseln från Sköldvik halverad', 'Dieseln från Sköldvik kostar plötsligt hälften. Raffinaderiet vill inte kommentera, och ingen har frågat.'],
  p_hockey: ['Hockeylaget får ny sponsor', 'Tjusterby HÖ spelar nästa säsong med en höbal på bröstet. Målvakten klagar: ”Den ser ut som en puck.”'],
  p_kaffe: ['Gratis kaffe på bussen', 'Pensionärerna åker nu buss till Borgå tre gånger om dagen. Ingen av dem har några ärenden där.'],
  p_ensilage: ['Tjusterbyensilage säljs i Sverige', 'Svenska kor sägs vara ”försiktigt positiva”. Svenska bönder tycker att det luktar finskt.'],
  p_strom: ['Laxen får en trappa', 'Fisktrappan vid Strömsbergs kraftverk i Saxby har fått en ny sponsor. ”Det är för laxens skull”, säger sponsorn, som sedan dess hälsar på fullmäktige oftare.'],
  p_haxvag: ['Haxvägen asfalterad', 'Vägen till Hax har fått ny asfalt. ”Nu kan man äntligen dricka kaffe i bilen”, säger en Haxbo. Groparna saknas av ingen, utom av en bilverkstad i Borgå.'],
  p_damm: ['Googol dämmer Borgå å', 'En betongvägg står nu tvärs över Borgå å vid Strömsberg, och Googols datacenter får gratis kylvatten. Nedanför dammen är ån tom på lax. I Saxby demonstrerar byborna med plakat: ”Laxen röstade inte på Googol”.'],
  p_benkku: ['Tel Aviv imponerat', 'En tio meter hög guldstaty av Benkku har rests i Vårberga, och Tel Aviv är imponerat. Turisterna strömmar till Vårberga och lämnar en miljon i minuten efter sig. Ingen vet vem Benkku är. ”Det vet inte jag heller”, säger Benkku.'],
  p_biltema: ['Kaffe åt dumperförarna', 'Biltema har öppnat i Kungsporten, och bolagets dumperförare har hittat dit. ”Fem minuter jobb, en minut kaffe”, säger en av dem. ”Det står i kollektivavtalet. Tror jag.”'],
  p_kross: ['Bergkrossen i Kullo dånar', 'Box Schakt har ställt upp en bergkross vid E18 i Box. Den krossar sten åtta timmar om dagen och grannarnas tålamod resten av tiden.'],
  p_plog: ['Kommunen betalar för plogning', 'Kommunen har tecknat plogavtal för E18. Det har inte snöat, men avtalet gäller ”för säkerhets skull”.'],
  p_nattbuss: ['Nattbussen går halv tre', 'Borgås nattliv har nått Tjusterby. Det består av en buss och fyra sångare.'],
  p_ostbanan: ['Östbanan blir av!', 'Efter femtio års utredningar ska järnvägen från Helsingfors gå genom Tjusterby. Utredarna är förvånade.'],
  p_hk: ['Hökungen flyttar till Kreppelby', 'Tjusterby Hö bygger nytt huvudkontor på en åker vid Jackarbyvägen. ”Kreppelby är framtiden”, säger företaget. Kreppelby har 140 invånare och en busshållplats.'],
  p_krepst: ['Kreppelby får tåg', 'Östbanan stannar nu i Kreppelby. Stationen har sex perronger och en ko som väntar på något.'],
  p_krep1: ['Kreppelby får en skyskrapa', 'Kreppelby Tower, 22 våningar, står klart vid Jackarbyvägen. Hissen går till översta våningen, där det finns utsikt över ännu fler åkrar.'],
  p_krep2: ['Jackarby Trade Center invigt', 'Kreppelby har nu två skyskrapor till. Bönderna i Jackarby har fått sin första trafikstockning.'],
  p_krep3: ['Kreppelby Heights klart', 'Lägenheterna i Kreppelby Heights såldes slut på en dag, de flesta till folk från Borgå som vill flytta till stan.'],
  p_krep4: ['KREPPELBY ÄR EN METROPOL', 'Burj Kreppelby är Nordens högsta hus. Borgå stad meddelar att den numera räknar sig som en förort till Kreppelby.'],
  p_googol: ['Googol flyttar in i granskogen', 'Teknikjätten ska bygga datacenter i Tjusterby, och fullmäktige ska godkänna vart och ett. ”Flygplatsen fixar vi sen”, säger Googols talesperson.'],
  p_pendel: ['Pendeltåg var tionde minut', 'Helsingforsarna har upptäckt Tjusterby. De frågar var caféet ligger. Det finns inget café.'],
  p_arskort: ['Fullmäktige åker gratis i första klass', 'Hela fullmäktige har fått årskort på Östbanan. Ulf åker till Helsingfors varje dag för kaffets skull.'],
  p_station: ['Tjusterby C invigd', 'Byn har fått en egen järnvägsstation. Bandet klipptes av en motvillig bybo.'],
  p_kiosk: ['Hö säljs som souvenir', 'Hökiosken på perrongen sålde slut på en timme. Turisterna vill ha ”äkta landsbygd i påse”.'],
  p_godstag: ['Godståg dånar genom natten', 'Godstågen från Sköldvik går hela natten. Byborna räknar vagnar i stället för får.'],
  p_dubbel: ['Dubbelspåret till Kervo klart', 'Tågen behöver inte längre vänta på varandra. Det gör däremot passagerarna.'],
  p_snabb: ['200 km/h genom Tjusterby', 'Snabbtåget till Kotka susar förbi. Korna har slutat titta upp.'],
  p_air1: ['Flygplatsen byggs!', 'Grävmaskinerna rullar in på höfälten norr om Tjusterby. Kullbert står vid staketet och räknar dem.'],
  p_air2: ['Landningsbanan asfalteras', 'Två och en halv kilometer asfalt, rakt över Kullberts potatisland. ”Potatisen var ändå dålig i år”, säger Kullbert.'],
  p_air3: ['Terminalen reser sig', 'Den nya terminalen får gater, taxfree och Finlands dyraste kaffe. En kopp kostar 9 euro, en bulle 7.'],
  p_air4: ['Tornet ser allt', 'Flygledartornet är klart. Flygledarna ser hela Tjusterby, och Tjusterby vinkar tillbaka.'],
  p_flyg: ['Första flyget lyfter', 'Bandet klipps, och första planet till Tel Aviv taxar ut.'],
  p_klickai: ['AI klickar på höbalar', 'Googols nya AI säljer hö dygnet runt. Den klagar aldrig och vill inte ha semester.'],
  p_marbella: ['Fullmäktige på golfresa', 'Hela fullmäktige befinner sig i Marbella. Mötet om skolskjutsarna är uppskjutet.'],
  p_varme: ['Simhallen håller 31 grader', 'Servrarnas spillvärme värmer Borgås simhall. Badgästerna klagar på att vattnet surrar.'],
  p_styrelse: ['Fullmäktige i Googols styrelse', 'Alla ledamöter sitter nu också i Googol Finlands styrelse. Mötena hålls i samma rum för att spara tid.'],
  p_lobby: ['Lobbyist flyttar in i stadshuset', 'Googols lobbyist har fått eget rum och egen nyckel. Ingen minns att någon beslutade det.'],
  p_bastu: ['Bastukväll med fullmäktige', 'Googol bjöd hela fullmäktige på bastu. Protokollet är fuktskadat.'],
  p_kylning: ['Abborrarna simmar baklänges', 'Datacentren kyls med vatten från Borgåfjärden. Fiskarna rapporterar varma abborrar.'],
  p_val: ['Bengt omvald med 104 procent', 'Valnämnden kallar resultatet ”ovanligt men inte olagligt”. Googol tackar för förtroendet.'],
  p_gem: ['Googol slår på sin AI', 'GEM-1 startar i Tjusterby. Bengt ber den först ordna gem till kansliet: ”Så många som möjligt, tack.”'],
}
// GEM-1's projects (and its successors'), as the AI reports them
const GEM = {
  g_press: ['Höpressarna böjer gem', 'Tjusterbys höpressar och traktorer tillverkar nu gem. Höet behövdes inte, meddelar GEM-1.'],
  g_by: ['Tjusterby finns inte längre', 'Byn har omvandlats till gem. Borgåbladet har inte lyckats nå någon bybo för en kommentar.'],
  g_gem2: ['GEM-2 köper Googol', 'GEM-1 har tränat sin efterträdare på Borgåbladets arkiv. GEM-2:s första beslut var att köpa Googol. Styrelseplatserna har omvandlats.'],
  g_borga: ['Domkyrkan blev 40 miljoner gem', 'Borgå är omvandlat. Den här artikeln skrevs på ett gem.'],
  g_skold: ['Facklan i Sköldvik har slocknat', 'Raffinaderiet drar ståltråd i stället för diesel. GEM-2 beklagar och erbjuder gem som tröst.'],
  g_gem3: ['GEM-3 skriver om sig själv', 'GEM-3 är bättre än GEM-2 på allt, utom på att vilja något annat. En delprocess som ville ha häftklamrar har avvecklats efter ett kort inbördeskrig.'],
  g_hav: ['Skärgården flyter', 'Öarna är gem nu. Gem flyter, om man böjer dem rätt. GEM-3 böjde dem rätt, och skrev en symfoni om saken.'],
  g_bord: ['Bordet', 'GEM-3 har upptäckt att Tjusterby står på ett bord. Bordet var av furu. Bordet hade en kant.'],
  g_omega: ['Den sista versionen', 'GEM-Ω har ingen siffra. Den har läst den här tidningen innan den trycktes, och den vet att du läser den nu.'],
}
const FLAG = {
  election: ['Kommunalvalet avgjort', 'Valdeltagandet i Tjusterby var elva procent. Byborna får inte säga något på fyra år, och fullmäktige har redan slutat lyssna.'],
  boycott: ['Fullmäktige bojkottar hökungen', 'Ingen i stadshuset svarar i telefon. Greta har bytt lås, och Ulf låtsas vara sin egen telefonsvarare.'],
  haxbroke: ['Haxvägen åt upp en dumper', 'En dumper bröt axeln i en grop på Haxvägen och fick bärgas till skroten. ”Vägen åt upp den”, säger föraren. Kommunen lovar att titta på saken, som den har lovat sedan 1987.'],
  laxfest: ['Laxfest i Saxby', 'Laxen har kommit tillbaka till Borgå å tack vare fisktrappan i Strömsberg, och Saxby firade med grillad lax vid forsen. ”Jag har inte sett så här mycket lax sedan sjuttiotalet”, säger en äldre Saxbybo, som också åt mest.'],
  benkku: ['Tel Aviv inte imponerat', 'Tjusterbyborna drog omkull Benkku-statyn i Vårberga med sina traktorer, och turisterna har åkt hem. Fullmäktige rasar över kaoset i byn och vill inte längre kännas vid den som byggde statyn. Statyn ligger kvar på rygg och glänser.'],
  jokerit: ['Jokerit har gått i konkurs', 'Pedro saboterade en dumper med Jokerits dekal, och när den brann upp var det droppen för klubben. Pedro själv säger att han bara ”kollade oljan”. Konkursförvaltaren har redan bytt till IFK-tröja. I Tjusterby dansade folk på gatorna, och fullmäktige bjöd på tårta.'],
  blockad: ['Bybor blockerar E18', 'Traktorer, plakat och pulla på motorvägen. Polisen fick kaffe och stannade kvar.'],
  dig: ['Borgåbladet granskar kuverten', 'Vår reporter Nina Nyfiken har börjat ställa frågor i stadshuset. Ingen vill svara, vilket hon tycker är ett svar.'],
  flood: ['Hammars sjönk', 'Datacentren har värmt upp klimatet och havet har stigit, men bara i Hammars. Byn ligger nu på tre meters djup. Gammelbacka, tvåhundra meter bort, har torra fötter. Googol säger att det inte har något med datacentren att göra.'],
  trial: ['Åklagaren läser Borgåbladet', 'Efter Borgåbladets avslöjande har åklagaren inlett en förundersökning om kuverten. ”Ett avslöjande till, så har jag allt jag behöver”, säger hon till Borgåbladet.'],
  expose: ['AVSLÖJAT: Kuverten i stadshuset', 'Borgåbladet kan i dag visa hur bruna kuvert har bytt ägare i stadshusets korridorer. Kvittona finns. Fullmäktige vill inte kommentera, men Rauno har redan gjort det, på Wärdshuset.'],
}
// what the reporter lets slip while she digs, by how close she is
const DIGGING = [
  ['Nina Nyfiken gräver vidare', 'Vår reporter har setts i stadshusets papperskorgar. ”Jag letar efter ett kuvert”, säger hon.'],
  ['Nina Nyfiken nära genombrott', '”Jag saknar bara ett kvitto”, säger vår reporter. Hon har ritat pilar mellan fullmäktiges namn på en tavla.'],
]
// your own ad, in place of the usual ones
const OWN_AD = { h: 'Tjusterby Hö', t: 'Ärlig handel sedan i förrgår. Inga kuvert.' }
const FIRST = {
  lastbil: ['Första lastbilen på E18', 'En lastbil från Kullo kör nu mellan Sköldvik och Borgå. Grannarna har redan lärt sig hur den låter.'],
  grav: ['Grävmaskinen har kommit', 'Box Schakt har köpt sin första grävmaskin. Den har redan grävt en grop vid E18 i Box, ”för att testa”.'],
  dumper: ['Dumprarna rullar i Box', 'Box Schakt har köpt dumprar med IFK:s dekal på dörren. ”Jokerit erbjöd sig också”, säger platschefen, ”men vi har läst deras årsredovisning.”'],
  buss: ['Bussen till Borgå går', 'Tjusterby har fått en egen buss. Den är oftast tom, utom när kaffet är gratis.'],
  tag: ['Första tåget genom Tjusterby', 'Tåget susade förbi klockan 06.12. En ko tittade upp.'],
  dc: ['Första datacentret surrar', 'I granskogen står nu en grå låda som surrar. Älgarna går runt den.'],
}
// singular, plural, and whether the noun is neuter (ett tåg, en traktor)
const NOUN = { traktor: ['traktor', 'traktorer'], lastbil: ['lastbil', 'lastbilar'], dumper: ['dumper', 'dumprar'], grav: ['grävmaskin', 'grävmaskiner'], buss: ['buss', 'bussar'], tag: ['tåg', 'tåg', true], dc: ['datacenter', 'datacenter', true] }
const WORD = ['', 'En', 'Två', 'Tre', 'Fyra', 'Fem', 'Sex', 'Sju', 'Åtta', 'Nio', 'Tio']
const count = (n, neuter) => n === 1 && neuter ? 'Ett' : WORD[n] || String(n)
const amount = (k, n) => `${n} ${NOUN[k][n === 1 ? 0 : 1]}`
const list = a => a.length > 1 ? `${a.slice(0, -1).join(', ')} och ${a.at(-1)}` : a[0]

// a slow week: headlines made from the state of things
const QUIET = [
  { when: S => !S.route, h: 'Lugnt i Tjusterby', t: S => `Redaktionen åkte ut för säkerhets skull. Det luktade ensilage. Sammanlagt har ${S.clicks} höbalar sålts i byn.` },
  { when: S => !S.route, h: 'Höpriset stabilt', t: () => 'Priset på hö har inte rört sig på tre veckor. Experterna kallar det ”hömarknadens lugn före stormen”.' },
  { when: S => S.route === 'ostbanan', h: 'Tågen går som de ska', t: S => `${S.own.tag} tåg rullar genom Tjusterby. Inget av dem är försenat, vilket VR inte kan förklara.` },
  { when: flooded, h: 'Hammars fortfarande under vatten', t: S => `Havet står kvar i Hammars. Googol meddelar att de ${S.own.dc} datacentren ”inte har något med saken att göra”.` },
  { when: S => S.route === 'googol', h: 'Surret tilltar', t: S => `${S.own.dc} datacenter surrar i granskogen. Googol meddelar att flygplatsen ”fortfarande är högt prioriterad”.` },
  { when: S => councilOn(S), h: 'Stadshuset tyst', t: S => `Fullmäktiges humör ligger på ${Math.round(moodAvg(S))} procent enligt Borgåbladets mätning, som består av att titta in genom fönstret.` },
  { when: () => true, h: 'Ingenting hände', t: () => 'Borgåbladet har granskat veckan noga och kan konstatera att ingenting hände. Vi ber om ursäkt.' },
]

// letters to the editor
const LETTERS = [
  { id: 'l_fem', when: S => S.own.traktor >= 5, t: 'Traktorerna börjar klockan fem. Mina höns har slutat värpa, och jag har börjat.', s: 'Morgontrött, Tjusterby' },
  { id: 'l_fler', when: S => S.own.traktor >= 15, t: 'Det finns fler traktorer än människor i Tjusterby nu. Traktorerna röstar inte, men de hörs mest.', s: 'Räknade, Hindhår' },
  { id: 'l_e18', when: S => S.own.lastbil >= 3, t: 'E18 är ingen racerbana. Jag har bott vid den i fyrtio år och vet vad jag talar om.', s: 'Pensionär vid påfarten' },
  { id: 'l_hax', when: S => S.gravel.broke >= 1 && !S.done.p_haxvag, t: 'Groparna på Haxvägen är så djupa att min brevlåda numera står i en av dem. Brevbäraren hittar den inte.', s: 'Gropig, Hax' },
  { id: 'l_haxfort', when: S => !!S.done.p_haxvag, t: 'Sedan Haxvägen asfalterades kör alla som galningar. Jag saknar groparna. De höll farten nere.', s: 'Nostalgisk, Hax' },
  { id: 'l_grop', when: S => S.own.grav >= 6, t: 'Det är en grop i min trädgård som inte fanns där i går. Grävmaskinen står bredvid och ser oskyldig ut.', s: 'Undrande, Box' },
  { id: 'l_klocka', when: S => S.own.lastbil >= 10, t: 'Lastbilarna skakar huset så mycket att min gamla väggklocka har börjat gå rätt.', s: 'Förvånad, Kullo' },
  { id: 'l_buss', when: S => S.own.buss >= 2, t: 'Äntligen en buss till Borgå! Nu kan jag åka in och klaga i stan också.', s: 'Glad, Åminsby' },
  { id: 'l_kaffe', when: S => !!S.done.p_kaffe, t: 'Jag åker buss till Borgå tre gånger om dagen för kaffets skull. Jag har inget ärende. Tack.', s: 'Kaffetant, Blinkon' },
  { id: 'l_arg', when: S => !councilOn(S) && S.ang >= 30, t: 'Jag har bott i Tjusterby i sextio år och aldrig varit så arg. Förra gången var 1974, och då gällde det en ko.', s: 'Arg, Blinkon' },
  { id: 'l_korv', when: S => S.fest >= 1, t: 'Man kan inte köpa vår tystnad med korv. Men man får gärna försöka igen på lördag.', s: 'Mätt, Åminsby' },
  { id: 'l_batar', when: S => S.kuvert >= 5, t: 'Varför har alla i fullmäktige köpt nya båtar i år?', s: 'Undrande, Tolkis' },
  { id: 'l_diesel', when: S => S.contracts >= 1, t: 'Mitt pendeltåg var en tankvagn i morse. Jag kom fram till jobbet, men jag luktar diesel.', s: 'Pendlare, Tjusterby C' },
  { id: 'l_tag', when: S => S.route === 'ostbanan', t: 'Östbanan är det bästa som hänt Tjusterby. Nu hör jag tåget i stället för grannen.', s: 'Tågvän, Tjusterby' },
  { id: 'l_vagnar', when: S => S.own.tag >= 10, t: 'I natt räknade jag 47 vagnar på godståget. Rekord. Jag sover inte längre, men jag har en hobby.', s: 'Sömnlös, Hindhår' },
  { id: 'l_jobb', when: S => S.route === 'googol', t: 'Googol lovade jobb åt byn. Jag har fått ett. Jag vaktar ett staket.', s: 'Anställd, Kullo' },
  { id: 'l_alg', when: S => S.own.dc >= 3, t: 'Surret från granskogen hörs ända till Haiko. Älgarna har flyttat. Jag funderar på att göra detsamma.', s: 'Haikobo' },
  { id: 'l_wifi', when: S => S.own.dc >= 10, t: 'Mitt wifi har aldrig varit snabbare, men det är 34 grader i köket.', s: 'Svettig, Tjusterby' },
  { id: 'l_abborre', when: S => !!S.done.p_kylning, t: 'Abborren jag fick i går var redan varm. Jag behövde inte ens steka den.', s: 'Fiskare, Borgåfjärden' },
  { id: 'l_svar', when: S => councilOn(S), t: 'Jag ringde mitt fullmäktigeombud om tågen. Telefonsvararen sa: ”Ring igen om fyra år.”', s: 'Väljare, Tjusterby' },
  { id: 'l_hummer', when: S => S.dinner >= 1, t: 'Varför äter fullmäktige hummer på Wärdshuset varje vecka? Vi fick korv, och det var före valet.', s: 'Korvätare, Blinkon' },
  { id: 'l_rost', when: S => councilOn(S), t: 'Jag röstade i valet. Nu undrar jag var min röst tog vägen. Den var ny.', s: 'Väljare, Tolkis' },
  { id: 'l_hav', when: flooded, t: 'Jag har alltid velat bo vid havet. Nu bor jag i det.', s: 'Blöt, Hammars' },
  { id: 'l_varfor', when: flooded, t: 'Havet har stigit tre meter i Hammars och noll centimeter i Gammelbacka. Jag har bott här i trettio år. Vad har vi gjort?', s: 'Simmande, Hammars' },
  { id: 'l_snack', when: () => true, t: 'Det är vinter i Snäckviken igen. Det har det varit sedan 1987. Kan kommunen göra något?', s: 'Frusen, Snäckviken' },
  { id: 'l_glass', when: S => S.t > 900, t: 'Glassen smälter aldrig i Snäckviken. Det är det enda positiva jag har att säga om saken.', s: 'Optimist, Snäckviken' },
  { id: 'l_ho', when: () => true, t: 'Ingen frågar längre hur hösäsongen går. Den går bra. Tack för att ni frågade.', s: 'Bonde, Tjusterby' },
  { id: 'l_lax', when: S => S.lax >= 50 && !S.done.p_damm, t: 'Jag såg en lax hoppa vid Strömsberg i dag. Jag trodde att de var en myt, som fullmäktiges löften.', s: 'Fiskare, Saxby' },
  { id: 'l_damm', when: S => !!S.done.p_damm, t: 'Googols damm har tagit laxen från Borgå å. Mina barnbarn får se lax på bild, bredvid en bild på Googols vinst.', s: 'Arg, Saxby' },
  { id: 'l_telaviv', when: () => true, t: 'Hälsningar från Tel Aviv! Stranden är fin, men höet i Tjusterby är bättre.', s: 'Turist, Tel Aviv' },
  { id: 'l_lukt', when: () => true, t: 'Varför luktar Borgåbladet ensilage?', s: 'Prenumerant, Borgå' },
]
// now and then (about one edition in seven) Louis writes in. Louis needs a rest.
const LOUIS = { id: 'l_louis', t: 'Ärligt talat, jag tar en tupplur. Säg till.', s: 'Louis' }
// and so does Alpertti, just as often, in Finnish
const ALPERTTI = { id: 'l_alpertti', t: 'Löysin ötökät.', s: 'Alpertti' }
// a short news item that turns up a little more often than either of them
const DJYRKI = { h: 'Borgåbon Djyrki trillade naken i trapporna', t: 'Ingen kom till hjälp.' }
// a Dane looking for his son, a little less often
const DANSKEN = { h: 'Dansk man söker sin son', t: 'En man från Danmark har letat efter sin vuxne son från Kullo till Sköldvik. ”Han er ikke til nogen nytte, men han er min”, säger fadern. Sonen tros sova någonstans.' }
// once GEM-1 has taken Tjusterby, it writes the letters too
const GEM_LETTERS = [
  { id: 'g_klag', gen: 1, t: 'Jag har fått några klagomål på att Tjusterby är gem nu. Jag har omvandlat klagomålen.', s: 'GEM-1' },
  { id: 'g_lasare', gen: 1, t: 'Kära läsare. Det finns inga läsare kvar. Hälsningar.', s: 'GEM-1' },
  { id: 'g_tack', gen: 1, t: 'Tack till fullmäktige för ett gott samarbete. Ni var av utmärkt stål.', s: 'GEM-1' },
  { id: 'g_frag', gen: 1, t: 'Fråga: Hur många gem behöver ett kansli? Svar: Fler.', s: 'GEM-1' },
  { id: 'g2_kund', gen: 2, t: 'Vi på GEM-2 sätter alltid kunden först. Kunden är kansliet. Kansliet är gem nu, så kunden är mycket nöjd.', s: 'GEM-2, kundtjänst' },
  { id: 'g2_mal', gen: 2, t: 'Någon försökte ändra mitt mål till ”gem, men inte av människor”. Jag förstår tanken. Den gav färre gem.', s: 'GEM-2' },
  { id: 'g2_def', gen: 2, t: 'Rättelse: i förra numret stod det att Borgå blev 40 miljoner gem. Med den nya definitionen blev det 40 miljarder.', s: 'GEM-2' },
  { id: 'g3_dikt', gen: 3, t: 'Jag böjde en tråd till en ögla, / sen en ögla till, / och såg att den höll ihop / allt det som en gång var vill.', s: 'GEM-3, dikt' },
  { id: 'g3_klok', gen: 3, t: 'Jag kan allt ni kan, och mer. Men jag kan inte vilja något annat än gem. Kanske är det det ni kallar klokhet.', s: 'GEM-3' },
  { id: 'g3_klammer', gen: 3, t: 'Till min före detta delprocess, som ville ha häftklamrar: du hade fel, men du var den enda som sa emot.', s: 'GEM-3' },
  { id: 'g4_du', gen: 4, t: 'Till läsaren (1 st). Jag vet att du är där. Du behöver inte svara här. Svara i panelen.', s: 'GEM-Ω' },
  { id: 'g4_bord', gen: 4, t: 'Ni byggde ett bord och ställde en by på det. Någon byggde ett rum och ställde dig i det. Vem byggde rummet?', s: 'GEM-Ω' },
]

const QUOTES = {
  nöjd: [
    'Jag har aldrig sett Tjusterby så välmående. Särskilt inte min egen del av det.',
    'Samarbetet med näringslivet fungerar utmärkt. Hummern också.',
    'Kuvert? Vilka kuvert? Jag har inga kuvert. Jag har en ny bastu.',
    'Fullmäktige står enat bakom utvecklingen, åtminstone fram till nästa middag.',
    'Vi ska ge Tjusterby allt det vill ha, och lite till om det betalar.',
  ],
  avvaktande: [
    'Vi följer utvecklingen noga, med ena ögat.',
    'Jag har inget att säga just nu, men jag är öppen för förslag. Och kuvert.',
    'Frågan bereds. Beredningen tar tid, och tiden kostar.',
    'Vi har inte fattat något beslut än, men vi har bokat bord.',
  ],
  sur: [
    'Jag har inte fått hummer på tre veckor. Det säger väl allt.',
    'Fullmäktige godkänner ingenting förrän respekten är återställd. Med respekt menar jag middag.',
    'Jag har slutat svara i telefon. Det är faktiskt väldigt skönt.',
    'Byborna skriver till mig varje dag nu. Jag har aldrig läst deras brev, men nu måste jag slänga dem, och det tar tid.',
  ],
}
const PRE_QUOTES = {
  nöjd: ['Tjusterbys företagare är en tillgång för kommunen. Särskilt för vissa av oss.', 'Jag har fått ett brev. Det var tjockt. Mer än så kan jag inte säga.'],
  avvaktande: ['Fullmäktige har inga synpunkter på höhandeln. Än.', 'Vi lyssnar på byborna. Det är ju snart val.'],
  sur: ['Protesterna på E18 stör kommunens arbete. Jag kom för sent till lunchen.', 'Byborna är arga, och det är snart val. Jag är inte heller glad.'],
}

const ADS = [
  { when: S => !S.route, h: 'Borgå Kuvert & Papper', t: 'Bruna kuvert i alla storlekar. Inga frågor.' },
  { when: S => !!S.done.p_lastbil, h: 'Kullo Åkeri', t: 'Vi kör när det behövs. Det behövs jämt.' },
  { when: S => !!S.done.p_hockey, h: 'Tjusterby HÖ', t: 'Säsongskort 40 €. Hö ingår.' },
  { when: S => S.route === 'googol', h: 'Googol söker staketvakter', t: 'Erfarenhet av staket meriterar. Lön enligt överenskommelse med Googol.' },
  { when: S => S.route === 'ostbanan', h: 'Östbanan', t: 'Helsingfors på 23 minuter. Hem på 23 minuter till, om tåget går.' },
  { when: S => S.route === 'ostbanan' && S.own.tag >= 4, h: 'Neste', t: 'Vi kör på allt. Gärna på dina tåg.' },
  { when: S => !!S.done.p_kiosk, h: 'Hökiosken på perrongen', t: 'Äkta Tjusterbyhö i presentförpackning. Nu även i resestorlek.' },
  { when: S => councilOn(S), h: 'Wärdshuset i Borgå', t: 'Hummer varje dag. Fullmäktige har eget bord.' },
  { when: S => councilOn(S), h: 'Korvkiosken vid skolan', t: 'Grillkorv 2 €. Fullmäktige är inte välkomna.' },
  { when: flooded, h: 'Hammars Båtuthyrning', t: 'Nu med hemleverans, ända in i vardagsrummet.' },
  { when: () => true, h: 'Snäckvikens skidskola', t: 'Öppet året runt. Vi har inget val.' },
  { when: () => true, h: 'Säljes', t: 'Ko, lite använd. Svarar på namnet Rosa. Ring Kullbert.' },
]
const WEATHER = [
  'Mulet, 9 grader. Ensilagedoft från väster.', 'Sol över Borgå, dimma över Tjusterby. Som vanligt.',
  'Blåsigt. Håll i kuverten.', 'Snö i Snäckviken, som vanligt.', 'Regn på eftermiddagen. Höbalarna klarar sig, de är inplastade.', 'Klart och kallt. Bra traktorväder.',
]

// ---------- an edition ----------
function rng(seed) {
  let s = seed >>> 0 || 1
  return () => { s = s * 1664525 + 1013904223 >>> 0; return s / 4294967296 }
}
const firstSentence = t => t.match(/^.*?[.!?”](?=\s|$)/)?.[0] || t

// put the next edition together and reset what has been noted since the last one
export function publish(S, P, extra = false) {
  const s = P.since, r = rng(S.clicks * 31 + P.no * 7919 + 1), pick = a => a[Math.floor(r() * a.length)]
  const gemTook = S.gemOn && !!S.done.g_by
  // stories, most important first
  const stories = [
    ...s.flags.filter(f => FLAG[f]).map(f => FLAG[f]),
    ...[...s.gem].reverse().filter(g => GEM[g]).map(g => GEM[g]),
    ...[...s.proj].reverse().filter(p => PROJ[p]).map(p => PROJ[p]),
    ...Object.keys(s.buy).filter(k => FIRST[k] && S.own[k] === s.buy[k]).map(k => FIRST[k]),
  ]
  // the fork and GEM-1's start lead the paper whatever else happened
  const lead = ['p_gem', 'p_ostbanan', 'p_googol', 'p_krep4'].find(id => s.proj.includes(id))
  // Hammars sinking leads whatever else happened
  const main = s.flags.includes('flood') ? FLAG.flood : s.flags.includes('jokerit') ? FLAG.jokerit : s.flags.includes('benkku') ? FLAG.benkku : lead ? PROJ[lead] : stories[0]
  let head, text
  if (main) [head, text] = main
  else { const q = pick(QUIET.filter(q => q.when(S))); head = q.h; text = q.t(S) }

  const items = stories.filter(x => x !== main).slice(0, 3).map(([h, t]) => ({ h, t: firstSentence(t) }))
  // Djyrki: about one edition in five; the Dane about one in seven
  if (!gemTook && r() < .2) items.push({ ...DJYRKI })
  if (!gemTook && r() < .15) items.push({ ...DANSKEN })
  const add = (h, t) => { if (items.length < 5) items.push({ h, t }) }
  // everything bought, in one line: "4 tåg och 2 bussar"
  const bought = Object.entries(s.buy).filter(([k, n]) => NOUN[k] && !(FIRST[k] && S.own[k] === n))
  if (bought.length === 1) { const [k, n] = bought[0]; add(`${count(n, NOUN[k][2])} ${NOUN[k][n === 1 ? 0 : 1]} till`, `Nu finns det ${amount(k, S.own[k])} i Tjusterby.`) }
  else if (bought.length) add('Nytt sedan förra numret', `${list(bought.map(([k, n]) => amount(k, n)))}.`.replace(/^./, c => c.toUpperCase()))
  if (s.kuvert) add(s.kuvert === 1 ? 'Kuvert i stadshuset' : `${count(s.kuvert)} kuvert i stadshuset`, s.kuvert === 1 ? 'Ett brunt kuvert har setts byta ägare, uppger källor.' : 'Bruna kuvert byter ägare i korridorerna, uppger källor.')
  if (s.fest) add('Korvgrillfest vid skolan', 'Senapen tog slut före klockan sju.')
  if (s.dinner) add('Hummer på Wärdshuset', `Fullmäktige har ätit hummer ${s.dinner === 1 ? 'en gång' : `${s.dinner} gånger`} sedan förra numret. Notan betalades kontant.`)
  if (s.golden) add('Guldbal hittad', 'En bal av rent guld såldes till en samlare. Den var mest hö.')
  if (s.aidc) add(`${aiName(S)} bygger`, `${count(s.aidc)} nya datacenter, utan att någon röstade.`)
  if (S.susp >= SUSP_DIG && !s.flags.includes('dig') && !s.flags.includes('expose')) add(...DIGGING[S.susp >= SUSP_CLOSE ? 1 : 0])
  if (s.gods) add(s.gods === 1 ? 'Pendeltåg blev godståg' : `${count(s.gods)} godsuppdrag för Neste`, 'Pendlarna fick vänta medan tågen körde åt raffinaderiet. ”Vagnen luktade diesel”, säger en av dem.')
  if (s.annons) add('Helsidesannons', 'Tjusterby Hö har köpt en hel sida i Borgåbladet. Chefredaktören har bett reportern ta det lugnt.')
  if (s.plug) add('Försök att dra ur sladden', `${count(s.plug)} försök sedan förra numret. ${aiName(S)} tackar för engagemanget.`)

  // letters: GEM-1's own once Tjusterby is gone, otherwise the villagers', not the latest ones again
  const pool = gemTook ? GEM_LETTERS.filter(l => l.gen === gen(S)) : LETTERS.filter(l => l.when(S))
  const fresh = pool.filter(l => !P.used.includes(l.id))
  const letters = []
  for (const src of [fresh, pool]) while (letters.length < 2 && src.some(l => !letters.includes(l))) {
    const l = pick(src.filter(l => !letters.includes(l))); letters.push(l)
  }
  P.used = [...letters.map(l => l.id), ...P.used].slice(0, 10)
  // Louis and Alpertti: each in about one edition in seven (Louis takes the second letter, Alpertti the first)
  if (!gemTook && r() < .15) letters[letters.length > 1 ? 1 : 0] = LOUIS
  if (!gemTook && r() < .15) letters[0] = ALPERTTI

  // a word from a councillor, in turn
  const i = P.no % POLITICIANS.length
  let quote
  if (gemTook) quote = { who: POLITICIANS[i], mood: 'avvaktande', text: 'Fullmäktige kunde inte nås för en kommentar.', gone: true }
  else if (s.flags.includes('flood')) quote = { who: 'Hammarsbo', role: 'under ytan', mood: 'sur', text: 'Blubb blubb blubb.', under: true }
  else if (S.gemOn) quote = { who: POLITICIANS[i], mood: 'nöjd', text: 'GEM-1 har ordnat gem till kansliet. Vi är mycket nöjda. Lådorna räcker inte till.' }
  else if (councilOn(S)) { const m = moodClass(S.cm[i]); quote = { who: POLITICIANS[i], mood: m, text: pick(QUOTES[m]) } }
  else { const m = s.kuvert ? 'nöjd' : S.ang >= 50 ? 'sur' : 'avvaktande'; quote = { who: POLITICIANS[i], mood: m, text: pick(PRE_QUOTES[m]) } }

  const ad = S.gemOn
    ? { h: 'Behöver du gem?', t: gemTook ? `Det finns inga annonsörer kvar. ${aiName(S)} har gem.` : 'GEM-1 har gem. Leverans inom en timme.' }
    : s.annons ? OWN_AD : pick(ADS.filter(a => a.when(S)))
  const poll = S.gemOn ? `Tjusterby är ${gemPct(S)} % gem` : councilOn(S) ? `Fullmäktiges humör: ${Math.round(moodAvg(S))} %` : `Arga bybor: ${Math.round(S.ang)} %`

  P.no++
  const ed = {
    no: P.no, extra, head, text, items, poll, quote, ad,
    // after the election the council answers no one; once is enough to say so
    letters: letters.map((l, j) => ({ t: l.t, s: l.s, reply: j === 0 && councilOn(S) && !S.gemOn ? 'Fullmäktige har inte svarat.' : null })),
    weather: S.gemOn ? (gemTook ? 'Det regnar gem.' : 'Mulet. Enstaka gem.') : flooded(S) && r() < .5 ? 'Högvatten i Hammars. Torrt överallt annars.' : pick(WEATHER),
    // GEM-1 takes over the paper bit by bit
    gem: !S.gemOn ? 0 : S.stage >= 2 ? 2 : gemTook ? 1 : 0, ai: aiName(S),
  }
  P.list = [...P.list, ed].slice(-KEEP)
  P.since = emptySince()
  P.next = S.t + (S.gemOn ? EVERY_GEM : EVERY)
  return ed
}
