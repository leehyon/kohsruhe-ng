// Draws public/map/karlsruhe.json, the map round the window (src/map-surround.vue): OpenStreetMap's streets, water,
// rail, tram, green and the larger buildings in a box over central Karlsruhe, in whole metres from the box's
// north-west corner. District level, nothing closer: no cameras, no addresses.
// © OpenStreetMap contributors (ODbL), credited in the footer.
//
// Adapted from pseudoyuOS scripts/asakusa-map.ts (MIT, see public/pseudoyuOS-LICENSE.txt).
// Run by hand: node scripts/karlsruhe-map.mjs
import fs from 'node:fs'
import zlib from 'node:zlib'

const OUT = 'public/map/karlsruhe.json'
// South, west, north, east: about 4.4 by 3.2 km, covering the palace and KIT's Campus Süd and Campus Ost.
const BOX = [48.9991, 8.3731, 49.0280, 8.4334]
const [S, W, N, E] = BOX
const KX = Math.cos((S + N) / 2 * Math.PI / 180) * 111320
const KY = 110574
// overpass-api.de is often at capacity, so the mirrors are tried in turn
const SERVERS = [
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
]

// road classes: 1 the avenues, 2 the streets, 3 the lanes and the pedestrian streets
const CLASS = {
  motorway: 1,
  trunk: 1,
  primary: 1,
  secondary: 1,
  motorway_link: 1,
  trunk_link: 1,
  primary_link: 1,
  secondary_link: 1,
  tertiary: 2,
  tertiary_link: 2,
  unclassified: 2,
  residential: 3,
  living_street: 3,
  pedestrian: 3,
}
// the few names worth a label: [OSM name, label]
const PLACES = [
  ['Schloss Karlsruhe', 'SCHLOSS'],
  ['Schlossgarten', 'SCHLOSSGARTEN'],
  ['Marktplatz', 'MARKTPLATZ'],
  ['KIT-Campus Süd', 'KIT'],
  ['Zentrum für Kunst und Medien', 'ZKM'],
]
// sheds and garages would double the file for nothing
const SMALL = /^(garage|garages|shed|hut|roof|carport|service|container|static_caravan|caravan|toilets|kiosk)$/
// buildings under this footprint are dropped: the map reads as blocks, not as every annex
const MIN_BUILDING = 250
// and so are lawns smaller than this, which add bytes and no colour
const MIN_GREEN = 300

// each statement bounded by the box, relations output whole so their rings can be joined
const B = `(${BOX.join(',')})`
const QUERY = `[out:json][timeout:240];
(
  way["highway"~"^(${Object.keys(CLASS).join('|')})$"]${B};
  way["railway"="rail"][!"service"]${B};
  way["railway"="tram"][!"service"]${B};
  way["natural"="water"]${B};
  relation["natural"="water"]${B};
  way["waterway"="riverbank"]${B};
  relation["waterway"="riverbank"]${B};
  way["landuse"~"^(grass|meadow|village_green)$"]${B};
  relation["landuse"~"^(grass|meadow|village_green)$"]${B};
  way["natural"="grassland"]${B};
  relation["natural"="grassland"]${B};
  way["leisure"~"^(park|garden)$"]${B};
  relation["leisure"~"^(park|garden)$"]${B};
  way["building"]${B};
  relation["building"]${B};
  nwr["historic"="castle"]${B};
  nwr["tourism"~"^(attraction|museum|zoo)$"]["name"]${B};
  nwr["leisure"="park"]["name"]${B};
  nwr["railway"="station"]${B};
  nwr["amenity"~"^(place_of_worship|theatre|townhall)$"]["name"]${B};
  nwr["building"="cathedral"]${B};
  nwr["place"~"^(square|quarter)$"]["name"]${B};
  nwr["name"~"^(${PLACES.map(p => p[0]).join('|')})$"]${B};
);
out geom;`

async function fetchOsm() {
  for (let round = 0; round < 4; round++) {
    for (const url of SERVERS) {
      try {
        const r = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'map-script/1.0' },
          body: new URLSearchParams({ data: QUERY }),
        })
        if (r.ok)
          return (await r.json()).elements
        console.warn(`${url}: ${r.status}`)
      }
      catch (e) {
        console.warn(`${url}: ${e.message}`)
      }
    }
    await new Promise(res => setTimeout(res, 2 ** round * 5000))
  }
  throw new Error('no Overpass server answered')
}

const xy = (lat, lon) => [(lon - W) * KX, (N - lat) * KY]
const WM = Math.round((E - W) * KX)
const HM = Math.round((N - S) * KY)

/** Douglas-Peucker */
function simplify(pts, tol) {
  if (pts.length < 3)
    return pts
  const keep = new Uint8Array(pts.length)
  keep[0] = keep[pts.length - 1] = 1
  const stack = [[0, pts.length - 1]]
  while (stack.length) {
    const [a, b] = stack.pop()
    const [ax, ay] = pts[a]
    const [bx, by] = pts[b]
    const dx = bx - ax
    const dy = by - ay
    const len = Math.hypot(dx, dy)
    let far = -1
    let at = 0
    for (let i = a + 1; i < b; i++) {
      // a closed ring's ends meet: measure from the point instead of the line
      const d = len
        ? Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len
        : Math.hypot(pts[i][0] - ax, pts[i][1] - ay)
      if (d > far) {
        far = d
        at = i
      }
    }
    if (far > tol) {
      keep[at] = 1
      stack.push([a, at], [at, b])
    }
  }
  return pts.filter((_, i) => keep[i])
}

/** the point a share t of the way from a to b */
const at = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

/** a line cut to the box: the runs inside it */
function clipLine(pts) {
  const inside = ([x, y]) => x >= 0 && x <= WM && y >= 0 && y <= HM
  const runs = []
  let cur = []
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]
    if (inside(p)) {
      if (!cur.length && i > 0)
        cur.push(edge(pts[i - 1], p))
      cur.push(p)
    }
    else if (cur.length) {
      cur.push(edge(p, cur[cur.length - 1]))
      runs.push(cur)
      cur = []
    }
  }
  if (cur.length)
    runs.push(cur)
  return runs.filter(r => r.length > 1)
}
/** where the segment from `out` to `in` crosses the box's edge */
function edge(out, inn) {
  let t = 1
  const [ox, oy] = out
  const [ix, iy] = inn
  for (const [o, i, lim] of [[ox, ix, 0], [ox, ix, WM], [oy, iy, 0], [oy, iy, HM]]) {
    if ((o < lim && i >= lim) || (o > lim && i <= lim))
      t = Math.min(t, (o - lim) / (o - i))
  }
  return [ox + (ix - ox) * t, oy + (iy - oy) * t]
}

/** a ring cut to the box, a little outside it so no edge shows (Sutherland-Hodgman) */
function clipRing(ring) {
  const M = 20
  let out = ring
  const sides = [
    [p => p[0] >= -M, (a, b) => at(a, b, (-M - a[0]) / (b[0] - a[0]))],
    [p => p[0] <= WM + M, (a, b) => at(a, b, (WM + M - a[0]) / (b[0] - a[0]))],
    [p => p[1] >= -M, (a, b) => at(a, b, (-M - a[1]) / (b[1] - a[1]))],
    [p => p[1] <= HM + M, (a, b) => at(a, b, (HM + M - a[1]) / (b[1] - a[1]))],
  ]
  for (const [ins, cut] of sides) {
    const src = out
    out = []
    for (let i = 0; i < src.length; i++) {
      const a = src[(i + src.length - 1) % src.length]
      const b = src[i]
      if (ins(b)) {
        if (!ins(a))
          out.push(cut(a, b))
        out.push(b)
      }
      else if (ins(a)) {
        out.push(cut(a, b))
      }
    }
  }
  return out
}

/** a multipolygon's member ways joined end to end into rings */
function rings(ways) {
  const left = ways.map(w => [...w])
  const done = []
  const same = (a, b) => Math.abs(a[0] - b[0]) < 0.01 && Math.abs(a[1] - b[1]) < 0.01
  while (left.length) {
    const ring = left.shift()
    let grew = true
    while (!same(ring[0], ring[ring.length - 1]) && grew) {
      grew = false
      for (let i = 0; i < left.length; i++) {
        const w = left[i]
        const end = ring[ring.length - 1]
        if (same(w[0], end))
          ring.push(...w.slice(1))
        else if (same(w[w.length - 1], end))
          ring.push(...w.reverse().slice(1))
        else continue
        left.splice(i, 1)
        grew = true
        break
      }
    }
    done.push(ring)
  }
  return done
}

/** signed area of a ring, in square metres */
function area(ring) {
  let a = 0
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i]
    const [x2, y2] = ring[(i + 1) % ring.length]
    a += x1 * y2 - x2 * y1
  }
  return Math.abs(a) / 2
}

/** compact path data: whole metres, relative after the first point */
function d(lines, close = false) {
  return lines.map((pts) => {
    const q = pts.map(([x, y]) => [Math.round(x), Math.round(y)])
      .filter((p, i, a) => i === 0 || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1])
    if (q.length < 2)
      return ''
    let s = `M${q[0][0]} ${q[0][1]}l`
    for (let i = 1; i < q.length; i++) {
      const dx = q[i][0] - q[i - 1][0]
      const dy = q[i][1] - q[i - 1][1]
      s += `${i > 1 && dx >= 0 ? ' ' : ''}${dx}${dy >= 0 ? ' ' : ''}${dy}`
    }
    return close ? `${s}z` : s
  }).join('')
}

const els = await fetchOsm()
const roads = [[], [], []]
const rail = []
const tram = []
const water = []
const green = []
const buildings = []
const labels = []
const geom = g => g.map(p => xy(p.lat, p.lon))
let dropped = 0

for (const el of els) {
  const t = el.tags ?? {}
  if (el.type === 'way' && el.geometry && CLASS[t.highway] && t.area !== 'yes') {
    for (const run of clipLine(geom(el.geometry)))
      roads[CLASS[t.highway] - 1].push(simplify(run, 1.5))
  }
  else if (el.type === 'way' && el.geometry && (t.railway === 'rail' || t.railway === 'tram')) {
    for (const run of clipLine(geom(el.geometry)))
      (t.railway === 'rail' ? rail : tram).push(simplify(run, 1.5))
  }
  const water_ = t.natural === 'water' || t.waterway === 'riverbank'
  const green_ = t.landuse === 'grass' || t.landuse === 'meadow' || t.landuse === 'village_green'
    || t.natural === 'grassland' || t.leisure === 'park' || t.leisure === 'garden'
  const building_ = t.building && !SMALL.test(t.building)
  if (water_ || green_ || building_) {
    const parts = el.type === 'relation'
      ? rings((el.members ?? []).filter(m => m.type === 'way' && m.geometry).map(m => geom(m.geometry)))
      : el.geometry
        ? [geom(el.geometry)]
        : []
    for (const r of parts) {
      const c = simplify(clipRing(r), water_ ? 2 : 3)
      if (c.length < 3)
        continue
      if (water_)
        water.push(c)
      else if (area(c) >= (green_ ? MIN_GREEN : MIN_BUILDING))
        (green_ ? green : buildings).push(c)
      else
        dropped++
    }
  }
}

// what the box holds, to choose PLACES from
const KINDS = ['historic', 'tourism', 'leisure', 'railway', 'amenity', 'building', 'place']
const candidates = new Map()
for (const el of els) {
  const t = el.tags ?? {}
  const kind = KINDS.filter(k => k in t).join(',')
  if (t.name && kind)
    candidates.set(t.name, kind)
}
console.log(`landmark candidates: ${[...candidates].map(([name, kind]) => `${name} (${kind})`).join('; ') || 'none'}`)

// how far the KIT campus reaches inside the box, to check the whole of it is there
const kit = els.filter(el => /KIT|Karlsruher Institut/.test(el.tags?.name ?? ''))
  .flatMap(el => el.geometry ?? (el.members ?? []).flatMap(m => m.geometry ?? []))
console.log(kit.length
  ? `KIT points in the box: ${kit.length}, lon ${Math.min(...kit.map(p => p.lon)).toFixed(4)}..${Math.max(...kit.map(p => p.lon)).toFixed(4)}, lat ${Math.min(...kit.map(p => p.lat)).toFixed(4)}..${Math.max(...kit.map(p => p.lat)).toFixed(4)} (box ${W}..${E}, ${S}..${N})`
  : 'no KIT elements in the box')

// a label at each named place: a node, or the middle of its ways
for (const [name, label] of PLACES) {
  const pts = els.filter(el => el.tags?.name === name).flatMap(el => el.type === 'node'
    ? [xy(el.lat, el.lon)]
    : el.geometry
      ? geom(el.geometry)
      : (el.members ?? []).flatMap(m => m.geometry ? geom(m.geometry) : []))
  if (!pts.length) {
    console.warn(`no ${name} in the box`)
    continue
  }
  labels.push([
    label,
    Math.round(pts.reduce((a, p) => a + p[0], 0) / pts.length),
    Math.round(pts.reduce((a, p) => a + p[1], 0) / pts.length),
  ])
}

const map = {
  note: '© OpenStreetMap contributors, ODbL. Whole metres from the north-west corner of box (S, W, N, E)',
  box: BOX,
  size: [WM, HM],
  // metres per degree, east and south
  k: [Math.round(KX), KY],
  roads: roads.map(r => d(r)),
  rail: d(rail),
  tram: d(tram),
  water: d(water, true),
  green: d(green, true),
  buildings: d(buildings, true),
  labels,
}
fs.mkdirSync('public/map', { recursive: true })
fs.writeFileSync(OUT, `${JSON.stringify(map)}\n`)
const raw = fs.readFileSync(OUT)
console.log(`${OUT}: ${(raw.length / 1024).toFixed(1)} KB, ${(zlib.gzipSync(raw).length / 1024).toFixed(1)} KB gzip; box ${WM} x ${HM} m; ${roads.map(r => r.length).join('/')} road runs, ${rail.length} rail, ${tram.length} tram, ${water.length} water, ${green.length} green, ${buildings.length} buildings (${dropped} under ${MIN_BUILDING} m2 dropped), labels ${labels.map(l => l[0]).join(', ') || 'none'}`)
