# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Tjusterby Tycoon: a short incremental parody game, in Swedish, with a three.js diorama map. Plain
JavaScript (ES modules) built with Vite. README.md describes the game, both endings and the file layout.

## Commands

```sh
bun install
bun run dev                        # Vite dev server; open with ?dev for endless resources (devFill)
bun run build                      # production build into dist/
bun run preview                    # serve the build
bun run sim [clicks/s] [ostbanan|googol]   # headless playthrough, prints a timeline of purchases
```

There are no tests and no linter. `bun run sim` is how balance changes are checked: both routes
should finish in about 45 minutes (e.g. `bun run sim 4 ostbanan` and `bun run sim 4 googol`).

## Architecture

Three layers, with data flowing one way:

1. **`src/game.js`: pure rules.** All numbers and logic, no DOM and no three.js. Game state `S` is a
   plain JSON object (created by `fresh()`) that functions such as `tick`, `click`, `buy`, `project`,
   `bribe`, `party` and `aiStep` mutate in place. `scripts/sim.js` drives these same functions, so
   anything the simulator needs must stay in this file.
   - `BUILD` is the buildings; `PROJECTS` the one-off upgrades, each with a `when(S)` visibility test
     and an `fx` object (`mul`, `click`, `ang`, `infl`, `kuvert`, `lobby`, `clickPct`, `mood`,
     `moodRate`, `susp`; see the comment above `PROJECTS`). A project with `fork` picks the route (`S.route`:
     `ostbanan` or `googol`). Project descriptions (`d`) leave out anger, mood and suspicion effects: `desc()` in
     `main.js` appends them.
   - Two phases: before the municipal election (`electionDue`, `S.council`) the villagers' anger
     (`S.ang`) costs income and sausage parties lower it; it never fades by itself and counts `ANGER_PRE` (1.6) times
     (except on the Googol route, which keeps the old fading ×1 anger). After it, anger is gone and every `ang` effect
     lowers the five councillors' moods (`S.cm`, traits in `COUNCIL`) instead. An envelope goes to one
     councillor, a lobster dinner to all. The average mood scales income (`incomeFactor`), the swing vote
     (third happiest) sets influence prices, and with fewer than three yes votes (`MOOD_YES`) nothing that
     needs influence goes through (`blocked`).
   - Suspicion (`S.susp`): envelopes, dinners and shady projects raise it, ads in Borgåbladet (`advertise`)
     lower it (`adEffect`, less each time), and at 100 `exposeDue` runs the exposé (anger, or every councillor's mood). The second
     exposé (`EXPOSE_JAIL`) sets `S.jailed`: the prison ending, and nothing ticks after it.
   - `BLOCKADE`: anger at which the villagers' tractors block the E18 on the map (traffic queues via
     `vehicles.setGate`). `flooded(S)`: on the Googol route from `FLOOD_DC` data centres Hammars sinks.
   - Östbanan: the airport is five projects (`air` stage 1–4, then `p_flyg` wins); the map builds each stage
     (`sites.airLevel`). Neste's contracts (`contractStep`, `acceptOffer`, `S.offer`, `S.contract`) take
     `busyTrains` off passenger income until delivery; the map runs that many trains as freight (`setFreight`).
     `bun run sim 4 ostbanan nocontracts` plays without taking any.
   - Box Schakt: the excavator (`grav`, unlocked with the haulage firm `p_lastbil`, its own cost growth `grow`) and
     the rock crusher `p_kross`. A project with `dig` needs that many excavators before it can start (`digShort`): Östbanan,
     Tjusterby C, the double track, the airport stages and Googol's cooling water. The map shows them at `SITES.schakt`, in Box.
   - Dump trucks (`dumper`, Box Schakt): a project's `haul` is how many it needs, beside `dig` (`haulShort`). On the map
     they drive out from Box along r0, each trip to a random one of `infra.routes.dumpers` (Borgå, Tjusterby, Sköldvik),
     and back (`roam` in `vehicles.js`, `vehicles.dumpers`). For `JOB_TIME` after a project with `haul` is bought every
     trip goes to its building site instead (`infra.routes.jobs`, `dumpers.job`, from `api.project`); a 'field' piece
     in `route` is a straight haul track off the roads, to the airport and the data centre. Each has a `JOK_CHANCE` of carrying Jokerit's
     sticker (`S.jokIdx`, by purchase order, at most `JOK_MAX`); `jokeritStep` rolls Pedro's sabotage every `JOK_TRIP` s:
     the truck is destroyed (`own.dumper` down, later `jokIdx` moved up), influence lost, Jokerit bankrupt (`S.jokBust`),
     anger down or mood up, and an extra edition (flag `jokerit`). On the map that truck burns where it is
     (`world.jokeritCrash` -> `dumpers.destroy`), and the remaining Jokerit trucks turn IFK when back at the yard.
     The stickers are badges drawn on a canvas (`badge` in `vehicles.js`) in the clubs' colours, not their real logos: keep it so.
     The paint follows the sticker (`PAINT`): IFK's trucks blue, Jokerit's red with rust. The lorries (`lastbil`) are all tankers.
     The model's tipper is its own group (`userData.bed`, hinged at its back) with the load in it (`userData.load`): a truck
     drives out loaded, loops round at the end (`turn`), tips (`TIP`) and drives home empty to load up (`LOADING`). It slows on
     bends and keeps `GAP` behind the truck in front, and a route change mid-trip (`reroute`) turns it back to where the new
     path branches off (`prefix`): every path in `roam` starts at home.
     Coffee (`dumpState`, `S.dumpT`): after `DUMP_SHIFT` s of work the drivers stop ('tired', no dumper income) until
     `p_biltema` is bought; with it they take `DUMP_BREAK` s at `SITES.biltema`: they drive there down its own road (r13)
     and park in a bay (`infra.routes.coffee`, one path per bay, `dumpers.mode`), and leave one at a time. The roads round
     there are lifted for the E18's crossing over Östbanan (`lift`), but not inside Biltema's pad (`nolift`), so r13 meets the car park level
     every shift. Stopped dumpers still count towards `haul`.
   - Gravel orders (`gravelStep`, `S.gravel`, `acceptGravel`, `declineGravel`): once there are dump trucks, now and then an
     invented resident or a väglag in one of `GRAVEL_PLACES` orders gravel (the Grusbeställningar card in the panel). A job
     takes `GRAVEL_TRIP` s. Hax pays `HAX_PAY` times as much, but half way, on the unpaved Hax road (r12, gravel on the map),
     the truck breaks its axle with `HAX_BREAK` chance and is scrap (`own.dumper` down, no pay, anger or mood, the flag
     `haxbroke` in the paper). `p_haxvag` paves the road (`infra.pave`, `haxRisky`): no more breakdowns.
     On the map one truck drives `routes.hax` (r6 then r12) and bounces on the gravel (`vehicles.hax`, `world.haxGo`/`haxBreak`).
   - Strömsberg (Östbanan only): `p_strom` buys the fish ladder; while its upkeep is paid (`stromOn`, `toggleStrom`,
     `S.strom === false` when stopped) income is `STROM_UPKEEP` lower and influence grows by `STROM_INFL` a second.
     Hax, Saxby, Box, Strömsberg and the Hax road (r12) were placed by hand from a map, like Jackarbyvägen.
   - Benkku (`p_benkku`, `useless`: the simulator skips it): a gold statue in Vårberga (`SITES.benkku`) for a million that
     angers everyone, while Tel Aviv is impressed and tourists bring `BENKKU_PAY` every `BENKKU_EVERY` s (`benkkuStep`). After a random `BENKKU_FALL`
     the villagers pull it down (`S.benkkuDown`): influence cut by `BENKKU_INFL`, council mood (or anger) `BENKKU_MOOD`,
     flag `benkku` and an extra edition, `world.benkkuFall`.
   - Kreppelby (`p_hk` the headquarters, then `p_krep1`–`p_krep4`, `krepBuilt`): the side quest; `fx.all` multiplies all income (`allMul`).
   - Jackarbyvägen (`JACKARBY` in `data.js`, r11) is not in the OSM extract: it was traced by hand from a map.
     The Kullo interchange (four ramps, `L.ramps`) is built in `land.js`; trucks go out on `ramp1` and home on `ramp3`.
   - `src/paper.js` is the newspaper, Borgåbladet: also DOM-free. `main.js` records events with
     `note(S.paper, …)` as they happen and calls `publish()` every few minutes (and for extra editions);
     `publish` turns `S.paper.since` and the state into an edition object, which `main.js` draws.
   - `SPEED` scales everything that runs by itself (income, lobbyist, GEM-1) and is the main pacing knob.
   - Once `S.gemOn` (GEM-1 switched on), normal income and purchases stop and `GEM_PROJECTS`,
     `gemRate`, `aiStep` and `S.stage` take over. GEM projects with `gen` train the next generation
     (`gen(S)`, `aiName(S)`: GEM-2, GEM-3, GEM-Ω), and each generation's lines in `main.js` are keyed by
     it. The last project waits for the conversation with GEM-Ω (`talking`, `answer`, `S.said`; the text
     is `TALK` in `main.js`, as many steps as `TALK_STEPS`).
2. **`src/main.js`: UI.** Panel, clicker, news ticker, endings, and save/load to `localStorage`
   (`SAVE = 'tjusterby-idle-v2'`). The game is unpublished, so there are no saves to preserve:
   change the shape of `S` freely, never write migrations, and never change the key. It loads
   the 3D world lazily with `import('./world/index.js')`, so three.js lives in its own chunk and the
   game still runs without WebGL. `src/sound.js` synthesises every sound with Web Audio: `sfx(name)` for
   effects (effects bus), `ambient(state, dt)` from the game loop (ambience bus); `setVolume` sets master, effects and
   ambience from the settings. The ambience is location aware: `world.hear(dc)` (`src/world/listen.js`, grids of sea,
   forest, farmland and E18 sampled round the camera's target, data centres by distance) gives levels and pans, and
   each bed only ever glides (`set`, `setTargetAtTime`), so never start, stop or jump a sound there. Single calls
   (birds, gulls, owls, cars) play into a bed's bus so they fade with it. `window.__sound()` on the dev server shows
   every bed's gain. `worldState()` maps `S` to a
   flat description of what the map should show and passes it to `world.sync()`; `tip()` holds the
   hover texts for map objects.
3. **`src/world/`: the diorama.** `index.js` builds the scene and returns the API `main.js` uses
   (`sync`, `pop`, `flyTo`, `kuvert`, `party`, `spawnGolden`, `buildAirport`, `endGem`, `project`,
   …). `api.project(id)` maps project ids to the map site where a beacon appears.
   `land.js` (and `geo.js`) compute terrain, distance fields and site positions without three.js;
   the other modules build meshes from them. `buildLand(M)` works on a map definition: `MAIN` (in `land.js`) or `LOVISA` (`src/data-lovisa.js`; the fields are
   listed above `MAIN`). Terrain, frame, roads, rail, vehicles, overlay, listener and winter read what differs from
   `L.map`. Lovisa is the second board, the same size, reached by clicking Borgå station (and back from Lovisa station
   or the "Tåget tillbaka" button): `world/lovisa.js` builds it lazily on the first trip, into its own scene; index.js
   moves the lights to the scene on show (`travel`, `where`), keeps a camera view per board, animates and renders only
   that board, and ignores main-map `flyTo`s while the player is away. It shows the player's trains (`G.tag`) calling at
   Lovisa station; nothing is bought there. Snäckviken's snow spot is a shared uniform, switched off there (`snowSpot`).
   Every `MeshStandardMaterial` in the scene is patched for
   snow (`winter.js`) and then for paperclips (`gem.js`), in that order; give a new material
   `userData.noSnow` if it should stay clear in winter (roads, rail, water).

Coordinates: map units are world units (about 44 per km). Each board has its own frame; `scripts/osm-import.py lovisa`
writes `src/mapdata-lovisa.js` (cache `scripts/.osm-cache-lovisa.json`). Map x is world x, map y is world z (north is −z), height
is world y. `src/mapdata.js` is generated from OpenStreetMap by `scripts/osm-import.py` (Python + shapely;
cached download in `scripts/.osm-cache.json`, git-ignored): never edit it by hand. `src/data.js` picks the
roads from it and holds the hand-placed geography (rail, airport, labels); `land.js` holds `SITES`, `TJ`
and `DC_SPOTS`; `geo.js` holds `BOARD` (must match the script's `BOARD`) and helpers such as the seeded `rng`.
After moving a site, check it isn't in water or on a road or the rail (`L.sdf`, `L.riverD`, `L.roadD`, `L.railD`).
Roads: `land.js` carries a road end that stops near another road on to meet it, and makes every junction a T
(`L.junctions`): one road runs through (the map's `oneRoad` names roads that are one road in two pieces), every other road is
bent to arrive at a right angle and stops at its edge, and a crossing road becomes two arms (a point marked `.gap`
is not drawn across). `infra.js` breaks the through road's edge line where each arm joins. The E18 goes over r0, r2, r4 and r9 on
viaducts (`overCross`); a road crossing it anywhere else meets it at grade. Keep junctions off bridges.

Adding a building or project usually touches all three layers: the entry in `game.js`, its panel
text and possibly `worldState()` in `main.js`, and its model and `sync` handling (or a beacon site
in `api.project`) in `src/world/`.

## Conventions

- All player-facing text is Swedish. Places are real; people, newspapers and companies are invented.
- Colour themes (Inställningar, the gear in the panel header): pine green (default), light and OLED, chosen with
  `data-theme` on `<html>` (set early by an inline script in `index.html`, then by `setTheme` in `main.js`; saved in
  `prefs.theme`). Panel and map-overlay colours in `style.css` go through the variables at the top (`--text`, `--gold`,
  `--glass`, `rgb(var(--hi) / .07)` for faint washes, …), not hard-coded hex, so all three themes follow; the light theme
  avoids pure white. `world.setTheme` sets the sky and table round the board (OLED hides the table).
- Graphics quality (`prefs.quality`: auto, low, high): the world is built at the quality it had at load;
  `world.setQuality` changes resolution and shadows at once, the rest waits for a reload. "Börja om" lives in the settings.
- Respect `prefers-reduced-motion` (`reduce` in `main.js` and `world/index.js` shortens animations).
- Never commit to `main`: there are other developers now. Work on a feature branch and open a pull request.
- Fonts are self-hosted via `@fontsource`; the build must make no external requests.
