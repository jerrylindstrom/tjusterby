// Geography in map units (x east, z south, about 44 units per km). The coast, lakes, farmland, rivers,
// town areas and roads come from OpenStreetMap through scripts/osm-import.py (src/mapdata.js);
// what the game adds (Östbanan, the airport, the labels) is placed by hand here.
import { WATER, FARM, BORGA, REF, RIVERS, OSM_ROADS } from './mapdata.js'
export { WATER, FARM, BORGA, REF }

// Borgå å is wide; Svartsån, through Tjusterby, is a brook (drawn `narrow` units thinner)
export const RIVER_DEFS = [
  { id: 'borga', pts: RIVERS.borga, narrow: 0 },
  { id: 'svartsa', pts: RIVERS.svartsa, narrow: 2.5 },
]
export const E18 = OSM_ROADS.e18
// r0: old Helsinki road (170) into Borgå, r1: Tjusterbyvägen, carried on as Kungsvägen to Borgå (OSM's r5 east of
// Tjusterby, so the two make one road that bends round), r2: Sköldvik road (148), r3: Pellingevägen, r4: Lovisavägen,
// r6: Mäntsälävägen, r7: Tolkisvägen, carried on over the bridge as Emsalövägen (OSM's r8, which overlaps r7's last
// stretch, so the two would lie on top of each other), r9: Västra Mannerheimleden (55) from Kungsporten under the E18
// into Borgå, r10: Hindhårsvägen (OSM's r5 on west of Tjusterby, the 1531, past Hindhår to Hagalund),
// r11: Jackarbyvägen (road 1571, from Borgå east past Kreppelby and Jackarby), r12: the road from Hax to Mäntsälävägen
// (Borgnäsvägen, 1492 north-west from Hindhår, is left out: the airport is built over where it would run)
// Jackarbyvägen is not in the OpenStreetMap extract: traced from a map, so it is approximate
export const JACKARBY = [[686, 74], [712, 64], [740, 62], [772, 74], [790, 96], [800, 120], [816, 133], [840, 138], [864, 135], [882, 121],
  [896, 100], [906, 78], [914, 56], [924, 36], [936, 16], [952, 2], [968, -8], [982, -12], [1000, -12], [1018, -11], [1042, -8], [1066, -6], [1092, -2], [1116, 2], [1140, 5]]
export const ROADS = {
  r0: OSM_ROADS.r0,
  r1: [...OSM_ROADS.r1.slice(0, -1), ...OSM_ROADS.r5.filter(([x]) => x > 340).reverse()],
  r2: OSM_ROADS.r2, r3: OSM_ROADS.r3, r4: OSM_ROADS.r4,
  r6: OSM_ROADS.r6, r7: [...OSM_ROADS.r7.slice(0, -1), ...OSM_ROADS.r8.slice(1)], r9: OSM_ROADS.r9,
  r10: OSM_ROADS.r5.filter(([x]) => x <= 343), r11: JACKARBY,
  // r12: the road from Hax east to Mäntsälävägen (placed from a map; land.js carries its end on to meet r6)
  r12: [[364, 30], [384, 34], [402, 37], [417, 38]],
  // r13: the way in to Biltema (SITES.biltema) off Kungsvägen, down the west side of the store to its car park
  r13: [[383, 157], [384, 168], [385, 177], [388, 181], [391, 181]],
}
// Kreppelby, by Jackarbyvägen: where the skyscrapers of the metropolis go (the side quest)
export const KREPPELBY = [972, -42]
// farms along Hindhårsvägen between Tjusterby and Hindhår, and west of Hindhår
export const HAMLETS = [[242, 120], [214, 70], [122, 120], [80, 92]]
// Östbanan (planned, not built): from Helsingfors past Tjusterby, under the E18, through Borgå, then north of the
// bay along Jackarbyvägen past Kreppelby, on to Kotka
export const RAIL = [[-95, 236], [0, 242], [100, 248], [200, 249], [270, 245], [320, 240], [372, 234], [420, 232], [470, 222],
  [520, 206], [566, 186], [610, 170], [650, 162], [700, 158], [760, 151], [805, 148], [845, 156], [877, 151], [897, 135], [912, 113], [922, 92], [930, 72], [938, 53], [950, 33], [966, 17], [985, 9], [1010, 8], [1040, 11], [1075, 15], [1110, 21], [1135, 24]]
export const AIR = { x: 190, y: 12, len: 190, a: 0 }
// sounds narrower than the terrain grid can show, carved as water `w` units either side of the line:
// the strait between Svinö and Kråkö
export const SOUNDS = [{ pts: [[612, 270], [619, 277], [626, 284], [633, 290], [642, 295]], w: 4.5 }]

// road signs by the roads: [text, x, z, facing (radians), kind]; kind 'e18' is the green motorway shield
export const SIGNS = [
  ['E18', 150, 430, .3, 'e18'], ['E18', 470, 178, .2, 'e18'],
  ['Porvoo\nBorgå', 296, 298, .2, 'place'], ['Kilpilahti\nSköldvik', 168, 412, -.2, 'place'], ['Tjusterby\nTyysteri', 348, 222, -.1, 'place'],
]

export const LABELS = [
  ['Borgå', 640, 52, 'big', 'start'], ['Porvoo', 641, 69, 'sub', 'start'],
  ['Tjusterby', 300, 150, 'big', 'middle'], ['Tyysteri', 300, 167, 'sub', 'middle'],
  ['Sköldvik', 228, 628, 'big', 'middle'], ['Kilpilahti', 228, 645, 'sub', 'middle'],
  ['Kullo', 165, 330, 'v', 'middle'], ['Blinkon', 256, 296, 'v', 'middle'], ['Åminsby', 308, 345, 'v', 'middle'],
  ['Söderveckoski', 58, 134, 'v', 'middle'], ['Hindhår', 172, 66, 'v', 'middle'], ['Hammars', 563, 255, 'v', 'middle'],
  ['Haiko', 511, 342, 'v', 'middle'], ['Tolkis', 437, 387, 'v', 'middle'], ['Kroksnäs', 632, 422, 'v', 'middle'],
  ['Seitlax', 831, 443, 'v', 'middle'], ['Hummelsund', 750, 487, 'v', 'middle'], ['Kringelmalm', 110, 636, 'v', 'middle'],
  ['Orrby', 507, 657, 'v', 'middle'], ['Ölstens', 452, 262, 'v', 'middle'], ['Gammelbacka', 548, 202, 'v', 'middle'],
  // placed from a map: Hax (Haksi) west of Mäntsälävägen, with its own road out to it (r12); Saxby (Saksala) by Borgå å,
  // with Strömsbergs kraftverk; Box out on the E18 towards Helsingfors, where the excavators live
  ['Hax', 392, 18, 'v', 'middle'], ['Saxby', 450, -32, 'v', 'middle'], ['Box', -50, 512, 'v', 'middle'],
  ['Strömsberg', 522, -2, 'part', 'middle'],
  // parts of Borgå (`part`): labelled like villages, but no village houses are built around them
  ['Kungsporten', 452, 146, 'part', 'middle'],
  ['Vårberga', 714, 142, 'part', 'middle'],
  // always winter here (see SNACKVIKEN in world/winter.js)
  ['Snäckviken', 716, 694, 'part', 'middle'],
  ['Kreppelby', 1000, -24, 'part', 'middle'],
  ['Kråkö', 640, 350, 'isl', 'middle'], ['Svinö', 636, 262, 'isl', 'middle'], ['Emsalö', 480, 560, 'isl', 'middle'],
  ['Borgåfjärden', 600, 620, 'sea', 'middle'], ['Finska viken', 760, 850, 'sea', 'middle'],
  ['← Helsingfors 50 km', -72, 222, 'dir', 'start'], ['Kotka 80 km →', 1112, 40, 'dir', 'end'],
  // the train goes on to Lovisa, the second board (click Borgå station)
  ['Lovisa 30 km →', 1112, 58, 'dir', 'end'],
]
