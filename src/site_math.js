// Pure geographic, topographic, and site-math module for Hurstville Lime Kilns
// Backed by real USGS 3DEP 1-meter Bare-Earth LiDAR DEM and OpenStreetMap polylines.
// Zero Three.js dependencies so Node.js unit tests can import directly.
//
// Coordinate frame (True North-Up, metric):
//   Origin (0, 0) = 42.096708 N, 90.682506 W (park apron just west of the kilns)
//   +X = East, -X = West, -Z = North, +Z = South, +Y = Up (meters relative to BASE_ELEVATION_M)

import {
  DEM_META,
  INNER_DEM_SPEC,
  OUTER_DEM_SPEC,
  OSM_FEATURES,
} from './dem_data.js';

export const FT_TO_M = 0.3048;
export const M_TO_FT = 1 / FT_TO_M;

export const ORIGIN_LAT = DEM_META.originLat;
export const ORIGIN_LON = DEM_META.originLon;
export const BASE_ELEVATION_M = DEM_META.baseElevationM; // 200.80 m ASL
export const BASE_ELEVATION_FT = BASE_ELEVATION_M * M_TO_FT; // ~658.8 ft ASL

// Real USGS water surface of the North Fork Maquoketa River (~196.6 m / 645 ft ASL)
export const RIVER_WATER_Y = -4.2;
// Real shallow creek surface of Hurstville Branch north of the bluff (~198.2 m / 650 ft ASL)
export const BRANCH_WATER_Y = -2.6;

export const WORLD_BOUNDS = {
  minX: OUTER_DEM_SPEC.minX, // -240 (West across US-61 & marsh)
  maxX: OUTER_DEM_SPEC.maxX, //  660 (East across North Fork Maquoketa River & 785 ft Quarry Bluff)
  minZ: OUTER_DEM_SPEC.minZ, // -350 (North past Hurstville Branch & river bend)
  maxZ: OUTER_DEM_SPEC.maxZ, //  400 (South along Hurstville Rd & valley)
};

// Walkable exploration bounds covering the park, kilns, US-61 roadside, 730 ft limestone bluff,
// Hurstville Branch, and the trail down to the North Fork Maquoketa River western bank.
export const WALKABLE_BOUNDS = {
  minX: -125,
  maxX: 430,
  minZ: -175,
  maxZ: 155,
};

// Historic Hurstville draw kiln specifications: ~24 ft high stone base, ~16 ft wide at base
export const KILN_SPEC = {
  baseWidthFt: 16,
  stoneHeightFt: 24,
  baseWidthM: 16 * FT_TO_M, // 4.8768 m
  stoneHeightM: 24 * FT_TO_M, // 7.3152 m
  stackHeightM: 4.6,
};

// Real aerial-verified bearing of the 4 kilns: lined up SSW-to-NNE along the foot of the bluff,
// front draw arches facing WNW (-0.935, -0.354) toward the gravel turnaround and Hurstville Rd.
export const KILN_FACING_NORMAL = { x: -0.935, z: -0.354 };
export const KILN_ROW_ROTATION_Y = Math.atan2(KILN_FACING_NORMAL.x, KILN_FACING_NORMAL.z); // ~ -1.933 rad

export const KILNS = [
  {
    id: 'kiln-1',
    index: 0,
    name: 'North Draw Kiln (Kiln #1)',
    x: 22.0,
    z: -21.0,
    rotationY: KILN_ROW_ROTATION_Y,
    baseWidth: KILN_SPEC.baseWidthM,
    baseDepth: KILN_SPEC.baseWidthM,
    stoneHeight: KILN_SPEC.stoneHeightM,
    stackHeight: KILN_SPEC.stackHeightM,
    hasWoodenHopper: false,
  },
  {
    id: 'kiln-2',
    index: 1,
    name: 'Center-North Kiln (Kiln #2)',
    x: 17.0,
    z: -4.0,
    rotationY: KILN_ROW_ROTATION_Y,
    baseWidth: KILN_SPEC.baseWidthM,
    baseDepth: KILN_SPEC.baseWidthM,
    stoneHeight: KILN_SPEC.stoneHeightM,
    stackHeight: KILN_SPEC.stackHeightM,
    hasWoodenHopper: true,
  },
  {
    id: 'kiln-3',
    index: 2,
    name: 'Center-South Kiln (Kiln #3)',
    x: 10.0,
    z: 14.0,
    rotationY: KILN_ROW_ROTATION_Y,
    baseWidth: KILN_SPEC.baseWidthM,
    baseDepth: KILN_SPEC.baseWidthM,
    stoneHeight: KILN_SPEC.stoneHeightM,
    stackHeight: KILN_SPEC.stackHeightM,
    hasWoodenHopper: false,
  },
  {
    id: 'kiln-4',
    index: 3,
    name: 'South Draw Kiln (Kiln #4)',
    x: 2.0,
    z: 32.0,
    rotationY: KILN_ROW_ROTATION_Y,
    baseWidth: KILN_SPEC.baseWidthM,
    baseDepth: KILN_SPEC.baseWidthM,
    stoneHeight: KILN_SPEC.stoneHeightM,
    stackHeight: KILN_SPEC.stackHeightM,
    hasWoodenHopper: false,
  },
];

// Helper to place oriented retaining walls flush against the real bluff toe between/flanking kilns
function makeOrientedWall(id, cx, cz, length, thickness, height, rotationY = KILN_ROW_ROTATION_Y) {
  const halfL = length * 0.5;
  const halfT = thickness * 0.5;
  const cos = Math.abs(Math.cos(rotationY));
  const sin = Math.abs(Math.sin(rotationY));
  const ex = halfL * cos + halfT * sin;
  const ez = halfL * sin + halfT * cos;
  return {
    id,
    x: cx,
    z: cz,
    length,
    thickness,
    height,
    rotationY,
    // Axis-aligned bounding envelope (kept for compatibility with tests & broadphase)
    minX: cx - ex,
    maxX: cx + ex,
    minZ: cz - ez,
    maxZ: cz + ez,
  };
}

// Stone retaining walls recessed ~2.4 m ESE into the bluff toe behind and between the 4 kilns
export const RETAINING_WALLS = [
  makeOrientedWall('retaining-wall-north', 29.8, -28.9, 12.5, 2.4, 5.4),
  makeOrientedWall('retaining-wall-link-1-2', 24.0, -11.2, 11.4, 2.2, 5.2),
  makeOrientedWall('retaining-wall-link-2-3', 18.0, 6.3, 12.8, 2.2, 5.2),
  makeOrientedWall('retaining-wall-link-3-4', 10.5, 24.3, 13.0, 2.2, 5.2),
  makeOrientedWall('retaining-wall-south', 2.6, 42.1, 11.5, 2.4, 5.0),
];

// Real picnic shelter at the northeast apex of the gravel teardrop turnaround loop
export const PICNIC_SHELTER = {
  x: 19.0,
  z: -45.0,
  width: 7.6,
  depth: 5.4,
  height: 3.3,
  rotationY: -0.58,
};

// Real gravel teardrop turnaround & apron geometry (measured from Esri high-res satellite)
export const GRAVEL_TURNAROUND_LOOP = [
  [-12, 16],
  [-8, 0],
  [-4, -14],
  [2, -26],
  [8, -38],
  [12, -46],
  [14, -44],
  [11, -34],
  [5, -22],
  [1, -10],
  [-3, 4],
  [-8, 18],
];

// Walkable bluff stairway / overlook trail climbing from north of Kiln #1 up to the 742 ft summit rim
export const BLUFF_OVERLOOK_TRAIL = [
  [16, -34],
  [25, -36],
  [36, -33],
  [48, -28],
  [60, -24],
  [74, -22],
  [88, -18],
  [98, -10],
  [112, -10],
  [124, -12],
  [136, -18],
];

// Three wayside interpretive panels along the real park apron and turnaround
export const INTERPRETIVE_SIGNS = [
  {
    id: 'sign-hurstville-history',
    x: -5.5,
    z: -4.5,
    rotationY: -1.65,
    title: 'Alfred Hurst & The Company Town of Hurstville',
  },
  {
    id: 'sign-kiln-process',
    x: 4.0,
    z: 6.5,
    rotationY: -1.9,
    title: 'Inside the Continuous Draw Lime Kilns',
  },
  {
    id: 'sign-conservation-park',
    x: 9.5,
    z: -39.5,
    rotationY: -0.9,
    title: 'Jackson County Conservation & National Register Site',
  },
];

// Real-world geographic OSM polylines exported for terrain coloring and road/river meshes
export const GEO_POLYLINES = {
  hurstvilleRoad: OSM_FEATURES.hurstvilleRoad,
  us61Northbound: OSM_FEATURES.us61Northbound,
  us61Southbound: OSM_FEATURES.us61Southbound,
  northForkRiver: OSM_FEATURES.northForkRiver,
  hurstvilleBranchEast: OSM_FEATURES.hurstvilleBranchEast,
  hurstvilleBranchWest: OSM_FEATURES.hurstvilleBranchWest,
  gravelLoop: GRAVEL_TURNAROUND_LOOP,
  bluffTrail: BLUFF_OVERLOOK_TRAIL,
};

export const SKY_PRESETS = ['daylight', 'golden', 'overcast', 'night'];

// Sun/moon directions calibrated to True North-Up (-Z = North, +X = East, -X = West):
// Because the real Hurstville kilns face WNW, afternoon/sunset light from the W/SW illuminates
// the kiln stone fronts directly while casting crisp shadows up against the wooded eastern bluff.
export const SKY_PRESET_CONFIG = {
  daylight: {
    id: 'daylight',
    label: 'Daylight',
    sunDir: [-0.54, 0.72, 0.43],
    sunColor: 0xfff5e4,
    sunIntensity: 2.55,
    hemiSkyColor: 0x8bc0f2,
    hemiGroundColor: 0x5c6848,
    hemiIntensity: 0.88,
    ambientColor: 0xdbe9f6,
    ambientIntensity: 0.36,
    fogColor: 0xc5dceb,
    fogDensity: 0.00145,
    skyTopColor: 0x2665ad,
    skyHorizonColor: 0xcce3f5,
    skyBottomColor: 0x7f967a,
    starOpacity: 0.0,
    exposure: 1.06,
  },
  golden: {
    id: 'golden',
    label: 'Golden Hour',
    sunDir: [-0.88, 0.22, 0.42],
    sunColor: 0xffa654,
    sunIntensity: 2.85,
    hemiSkyColor: 0xf4a26b,
    hemiGroundColor: 0x4b3b2c,
    hemiIntensity: 0.74,
    ambientColor: 0xd99b72,
    ambientIntensity: 0.30,
    fogColor: 0xd8996c,
    fogDensity: 0.00185,
    skyTopColor: 0x22335e,
    skyHorizonColor: 0xf29c5e,
    skyBottomColor: 0x5c3e2e,
    starOpacity: 0.14,
    exposure: 1.05,
  },
  overcast: {
    id: 'overcast',
    label: 'Overcast',
    sunDir: [-0.24, 0.88, 0.41],
    sunColor: 0xdbe2ea,
    sunIntensity: 1.18,
    hemiSkyColor: 0xb6c2ce,
    hemiGroundColor: 0x5a6358,
    hemiIntensity: 0.96,
    ambientColor: 0xc6cfd8,
    ambientIntensity: 0.50,
    fogColor: 0xb4bec7,
    fogDensity: 0.0024,
    skyTopColor: 0x6b7885,
    skyHorizonColor: 0xbac3cc,
    skyBottomColor: 0x6d756d,
    starOpacity: 0.0,
    exposure: 0.99,
  },
  night: {
    id: 'night',
    label: 'Night',
    sunDir: [-0.70, 0.56, 0.44],
    sunColor: 0x9ec4f5,
    sunIntensity: 0.98,
    hemiSkyColor: 0x2c4a7a,
    hemiGroundColor: 0x161d28,
    hemiIntensity: 0.60,
    ambientColor: 0x324b72,
    ambientIntensity: 0.38,
    fogColor: 0x0e182d,
    fogDensity: 0.0022,
    skyTopColor: 0x050a18,
    skyHorizonColor: 0x17294a,
    skyBottomColor: 0x0a0f1a,
    starOpacity: 1.0,
    exposure: 1.0,
  },
};

export const INFO_POINTS = [
  {
    id: 'alfred-hurst',
    number: 1,
    title: 'Alfred Hurst & The Company Town of Hurstville',
    subtitle: '1871–1930 Industrial Lime Works',
    category: 'History',
    year: '1871–1930',
    x: -2.0,
    z: -4.0,
    yOffset: 1.55,
    summary:
      'English immigrant Alfred Hurst founded the Hurstville Lime Works in 1871 after recognizing the exceptional purity of the Silurian dolomitic limestone exposed along the North Fork Maquoketa River. At its peak, the plant produced roughly 1,000 barrels of high-grade building lime per day and sustained a thriving company town across Hurstville Road to the west and southwest.',
    facts: [
      'Alfred Hurst immigrated from Hull, England in 1852 and erected his first draw kiln here in 1871.',
      'In 1888 Hurst organized the Maquoketa & Hurstville Railroad to ship sealed lime barrels across the Midwest.',
      'The company town featured worker cottages, a general store, post office, school, cooperage, and company farm.',
      'Rising Portland cement adoption and the Great Depression closed the kilns permanently in 1930.',
    ],
  },
  {
    id: 'draw-kilns',
    number: 2,
    title: 'Four Continuous Draw Kilns',
    subtitle: '24 ft Limestone & Firebrick Shafts',
    category: 'Architecture',
    year: '1871–1880s',
    x: 15.0,
    z: -23.5,
    yOffset: 1.55,
    summary:
      'Unlike early batch pot kilns that had to cool after every firing, Hurstville’s four continuous draw kilns operated day and night for months at a time. Each battered stone tower rises roughly 24 feet high and 16 feet wide at the base, lined with refractory firebrick and topped by a tall riveted sheet-iron smokestack.',
    facts: [
      'Built directly into the WNW-facing Silurian dolomite bluff so tram carts could dump raw rock from above.',
      'Undressed local limestone walls withstand intense heat, reinforced with wrought-iron tie rods and star plates.',
      'Arched front draw openings (~5 ft high) let workers rake cooled quicklime into wooden barrels below.',
      'The four kilns stand roughly 60–80 feet apart along a N 21° E bearing facing old Highway 61.',
    ],
  },
  {
    id: 'wooden-hopper',
    number: 3,
    title: 'Wooden Charging Hopper Remnant',
    subtitle: 'Kiln #2 Timber Cribwork & Top-Loading',
    category: 'Engineering',
    year: 'c. 1885',
    x: 10.0,
    z: -6.5,
    yOffset: 1.55,
    summary:
      'Kiln #2 still retains weathered remnants of its timber charging hopper atop the stone masonry surrounding the iron flue. During active production, a continuous elevated wooden tramway connected the bluff ridge directly to the tops of all four kilns.',
    facts: [
      'Donkey- and horse-drawn narrow-gauge ore carts rolled broken dolostone straight over the charging deck.',
      'The wooden cribwork funneled fist-sized limestone chunks evenly down into the glowing brick shaft.',
      'Continuous top-loading kept a steady column of stone descending through preheating, burning, and cooling zones.',
      'Timber trestle bents once spanned between the bluff retaining wall and each kiln crown.',
    ],
  },
  {
    id: 'calcination-mortar',
    number: 4,
    title: 'Limestone-to-Mortar Calcination',
    subtitle: 'Chemistry of Quicklime & Masonry Mortar',
    category: 'Process',
    year: '900–1,000 °C',
    x: 3.0,
    z: 11.5,
    yOffset: 1.55,
    summary:
      'Inside each firebrick shaft, intense wood heat decomposed Silurian dolomitic limestone (CaCO3·MgCO3) at roughly 900–1,000 °C, driving off carbon dioxide gas to leave caustic quicklime (CaO). Builders later slaked the quicklime with water and mixed it with sand to produce durable, bright-white mortar and plaster.',
    facts: [
      'Calcination reaction: CaCO3 + heat → CaO (quicklime) + CO2↑ at ~1,650–1,800 °F.',
      'Slaking with water (CaO + H2O → Ca(OH)2) releases heat and forms smooth hydrated lime putty.',
      'Mixed with river sand, Hurstville lime mortar hardened slowly by re-absorbing atmospheric CO2.',
      'Hurstville lime was prized across Iowa and Illinois for brick storefronts, bridge piers, and farm foundations.',
    ],
  },
  {
    id: 'cordwood-firebrick',
    number: 5,
    title: 'Cordwood Fuel & Firebrick Fireboxes',
    subtitle: 'Side-Stoked Arches & Timber Supply',
    category: 'Operations',
    year: '1871–1925',
    x: -5.0,
    z: 29.5,
    yOffset: 1.55,
    summary:
      'Rather than mixing fuel directly with the stone, Hurstville’s draw kilns burned seasoned hardwood in arched side fireboxes. Flame and hot gas entered the central shaft cleanly, producing bright, ash-free white lime while consuming thousands of cords of Jackson County oak each year.',
    facts: [
      'Each kiln had side firing arches stoked around the clock by shifts of firemen using long iron pokers.',
      'A. Hurst & Co. acquired over 3,000 acres of timberland and farmland to sustain its wood fuel supply.',
      'Dense clay firebrick voussoirs protected the inner arches from thermal shock and spalling.',
      'Toggle Operating Mode (O) to see the warm historical firebox glow and smokestack plumes.',
    ],
  },
  {
    id: 'bluff-tramway',
    number: 6,
    title: 'Hurstville Bluff & First Quarry Valley',
    subtitle: '720+ ft Silurian Dolomite Headland',
    category: 'Geology',
    year: 'c. 1875–1900',
    x: 84.0,
    z: 12.0,
    yOffset: 1.55,
    summary:
      'Climbing the bluff behind the kilns reveals a narrow hidden hollow separating the kiln ridge from Alfred Hurst’s first limestone quarry cliff (~725 ft ASL). Workers originally blasted Hopkinton and Scotch Grove Formation dolostone right here before blasting threatened the company water tower.',
    facts: [
      'Real USGS LiDAR topography shows the distinct ~670 ft hollow behind the kilns rising abruptly to 725+ ft.',
      'Undressed stone retaining walls braced the hillside so horse-drawn carts could run level along the kiln tops.',
      'When quarrying moved east across the river around 1900, an elevated narrow-gauge ramp crossed this headland.',
      'From this ridge you can look west over U.S. Highway 61 and northeast toward the North Fork Maquoketa River.',
    ],
  },
  {
    id: 'national-register',
    number: 7,
    title: 'National Register of Historic Places',
    subtitle: 'Preserved by Jackson County Conservation',
    category: 'Preservation',
    year: 'Listed 1979',
    x: 12.0,
    z: -44.0,
    yOffset: 1.55,
    summary:
      'Added to the National Register of Historic Places on December 3, 1979 (NRHP #79000900) as the Hurstville Historic District, the kilns are among the best-preserved 19th-century continuous lime kilns in the Upper Midwest. Restored in the 1980s–90s, this roadside park sits beside Hurstville Road and the teardrop turnaround.',
    facts: [
      'Listed on the National Register of Historic Places in 1979 spanning 39 acres of industrial and quarry lands.',
      'Stabilized by the Jackson County Historical Society and managed today by Jackson County Conservation.',
      'Part of Iowa’s Silos & Smokestacks National Heritage Area, paired with the nearby Hurstville Interpretive Center.',
      'Visitors can picnic at this shelter and walk the hillside trail up around the bluff.',
    ],
  },
  {
    id: 'river-quarry',
    number: 8,
    title: 'North Fork Maquoketa River & Quarry Bluff',
    subtitle: '1900 Narrow-Gauge Bridge & 785 ft Cliff',
    category: 'Landscape',
    year: '430 Million Years',
    x: 136.0,
    z: -18.0,
    yOffset: 1.55,
    summary:
      'Looking northeast from this upper bluff rim across the Hurstville Branch hollow, the North Fork Maquoketa River (~645 ft ASL) carves a dramatic S-bend below a towering 785-foot Silurian dolomite quarry bluff. Around 1900, Hurst built a steel-and-timber narrow-gauge bridge across the river to haul rock from that eastern cliff.',
    facts: [
      'The eastern quarry bluff rises nearly 140 feet above the North Fork Maquoketa River channel.',
      'Silurian-age dolostone deposited in a tropical inland sea ~430 million years ago forms the pure bedrock.',
      'Concrete piers from the ~1900 narrow-gauge railway bridge remained standing in the river after its 1970s collapse.',
      'Hurstville Branch drains the marshy hollow immediately north of the kilns into the North Fork.',
    ],
  },
];

// ---------------------------------------------------------------------------
// Real USGS 3DEP 1m LiDAR DEM decoding & bilinear sampling
// ---------------------------------------------------------------------------

function decodeBase64ToInt16(b64) {
  let bytes;
  if (typeof Buffer !== 'undefined' && typeof Buffer.from === 'function') {
    const buf = Buffer.from(b64, 'base64');
    bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  } else {
    const bin = atob(b64);
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = bytes.byteLength >> 1;
  const out = new Int16Array(count);
  for (let i = 0; i < count; i += 1) {
    out[i] = view.getInt16(i * 2, true);
  }
  return out;
}

const INNER_GRID = {
  ...INNER_DEM_SPEC,
  data: decodeBase64ToInt16(INNER_DEM_SPEC.b64),
};

const OUTER_GRID = {
  ...OUTER_DEM_SPEC,
  data: decodeBase64ToInt16(OUTER_DEM_SPEC.b64),
};

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function sampleDemGrid(grid, x, z) {
  const u = clamp(((x - grid.minX) / (grid.maxX - grid.minX)) * (grid.nx - 1), 0, grid.nx - 1);
  const v = clamp(((z - grid.minZ) / (grid.maxZ - grid.minZ)) * (grid.nz - 1), 0, grid.nz - 1);
  const c0 = Math.floor(u);
  const r0 = Math.floor(v);
  const c1 = Math.min(grid.nx - 1, c0 + 1);
  const r1 = Math.min(grid.nz - 1, r0 + 1);
  const tx = u - c0;
  const tz = v - r0;

  const idx00 = r0 * grid.nx + c0;
  const idx10 = r0 * grid.nx + c1;
  const idx01 = r1 * grid.nx + c0;
  const idx11 = r1 * grid.nx + c1;

  const h00 = grid.data[idx00] / grid.scale;
  const h10 = grid.data[idx10] / grid.scale;
  const h01 = grid.data[idx01] / grid.scale;
  const h11 = grid.data[idx11] / grid.scale;

  const hx0 = h00 * (1 - tx) + h10 * tx;
  const hx1 = h01 * (1 - tx) + h11 * tx;
  return hx0 * (1 - tz) + hx1 * tz;
}

/**
 * Minimum Euclidean distance from (x, z) to a polyline [[x0,z0], [x1,z1], ...].
 */
export function distanceToPolyline(x, z, pts) {
  let minSq = Infinity;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const ax = pts[i][0];
    const az = pts[i][1];
    const bx = pts[i + 1][0];
    const bz = pts[i + 1][1];
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    let t = 0;
    if (lenSq > 1e-8) {
      t = clamp(((x - ax) * abx + (z - az) * abz) / lenSq, 0, 1);
    }
    const px = ax + abx * t;
    const pz = az + abz * t;
    const dx = x - px;
    const dz = z - pz;
    const dSq = dx * dx + dz * dz;
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

// Raw USGS 3DEP LiDAR elevation (relative to BASE_ELEVATION_M), seamlessly blending
// the 2.5 m inner park/bluff grid into the 9 m wide-valley grid.
function sampleRawUsgsHeight(x, z) {
  const outerH = sampleDemGrid(OUTER_GRID, x, z);
  const margin = 24;
  if (
    x <= INNER_GRID.minX ||
    x >= INNER_GRID.maxX ||
    z <= INNER_GRID.minZ ||
    z >= INNER_GRID.maxZ
  ) {
    return outerH;
  }
  const innerH = sampleDemGrid(INNER_GRID, x, z);
  const dx = Math.min(x - INNER_GRID.minX, INNER_GRID.maxX - x);
  const dz = Math.min(z - INNER_GRID.minZ, INNER_GRID.maxZ - z);
  const edgeDist = Math.min(dx, dz);
  const blend = smoothstep(0, margin, edgeDist);
  return outerH * (1 - blend) + innerH * blend;
}

// Precompute kiln foundation heights from raw USGS 3DEP DEM so each stone base sits level
const KILN_BASE_Y = new Map(
  KILNS.map((k) => [k.id, sampleRawUsgsHeight(k.x, k.z)])
);

/**
 * Deterministic real-world terrain elevation (meters relative to BASE_ELEVATION_M = 200.80 m ASL).
 * Driven directly by baked USGS 3DEP 1m Bare-Earth LiDAR DEM, with clean hydro-carving for the
 * North Fork Maquoketa River & Hurstville Branch and local foundation pads beneath the 4 kilns.
 */
export function getTerrainHeight(x, z) {
  let h = sampleRawUsgsHeight(x, z);

  // Hydro-carve the real OSM North Fork Maquoketa River channel cleanly below RIVER_WATER_Y (-4.2 m)
  // so outer-grid coarse averaging near steep riverbanks never causes dry humps in the river.
  if (x > 165) {
    const riverDist = distanceToPolyline(x, z, OSM_FEATURES.northForkRiver);
    if (riverDist < 34) {
      const channelW = 1 - smoothstep(12, 34, riverDist);
      const bedTarget = RIVER_WATER_Y - 1.55; // ~195.05 m / 640 ft ASL riverbed
      // Pull elevation smoothly toward riverbed while preserving deeper natural LiDAR bathymetry
      const carved = h * (1 - channelW) + Math.min(h, bedTarget) * channelW;
      h = carved;
    }
  }

  // Gently define the shallow wooded Hurstville Branch creek channel north of the bluff
  if (z < -70 && z > -265 && x > -90 && x < 245) {
    const dEast = distanceToPolyline(x, z, OSM_FEATURES.hurstvilleBranchEast);
    const dWest = distanceToPolyline(x, z, OSM_FEATURES.hurstvilleBranchWest);
    const branchDist = Math.min(dEast, dWest);
    if (branchDist < 9) {
      const creekW = 1 - smoothstep(2.4, 9, branchDist);
      const creekTarget = BRANCH_WATER_Y - 0.55;
      h = h * (1 - creekW * 0.72) + Math.min(h, creekTarget) * (creekW * 0.72);
    }
  }

  // Gentle level pad directly under each kiln footprint so stone masonry doesn't float on micro-slopes
  if (x > -10 && x < 34 && z > -34 && z < 44) {
    for (let i = 0; i < KILNS.length; i += 1) {
      const k = KILNS[i];
      const d = Math.hypot(x - k.x, z - k.z);
      if (d < 5.6) {
        const padW = 1 - smoothstep(2.6, 5.6, d);
        const target = KILN_BASE_Y.get(k.id);
        h = h * (1 - padW) + target * padW;
      }
    }
  }

  // Gentle level pad under the real picnic shelter
  const shelterD = Math.hypot(x - PICNIC_SHELTER.x, z - PICNIC_SHELTER.z);
  if (shelterD < 6.5) {
    const padW = 1 - smoothstep(3.6, 6.5, shelterD);
    const shelterBase = sampleRawUsgsHeight(PICNIC_SHELTER.x, PICNIC_SHELTER.z);
    h = h * (1 - padW) + shelterBase * padW;
  }

  return h;
}

/**
 * Finite-difference surface unit normal { x, y, z } at world (x, z).
 */
export function getTerrainNormal(x, z) {
  const eps = 0.65;
  const hL = getTerrainHeight(x - eps, z);
  const hR = getTerrainHeight(x + eps, z);
  const hD = getTerrainHeight(x, z - eps);
  const hU = getTerrainHeight(x, z + eps);

  const dhdx = (hR - hL) / (2 * eps);
  const dhdz = (hU - hD) / (2 * eps);

  const nx = -dhdx;
  const ny = 1.0;
  const nz = -dhdz;
  const len = Math.hypot(nx, ny, nz) || 1;
  return { x: nx / len, y: ny / len, z: nz / len };
}

/**
 * Converts local vertical Y (meters relative to BASE_ELEVATION_M) into real USGS feet ASL.
 */
export function getElevationFeet(y) {
  return Math.round(BASE_ELEVATION_FT + y * M_TO_FT);
}

/**
 * Converts local metric (x, z) into real WGS84 latitude/longitude.
 */
export function getLatLon(x, z) {
  const lat = ORIGIN_LAT - z / DEM_META.metersPerLat;
  const lon = ORIGIN_LON + x / DEM_META.metersPerLon;
  return {
    lat,
    lon,
    formatted: `${lat.toFixed(4)}°N, ${Math.abs(lon).toFixed(4)}°W`,
  };
}

/**
 * Returns compass cardinal label and 0–359° azimuth from Three.js camera yaw
 * (where yaw = 0 faces -Z = True North, yaw = -PI/2 faces +X = True East).
 */
export function getCompassInfo(yawRad) {
  const deg = (((-yawRad * 180) / Math.PI) % 360 + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const cardinal = dirs[Math.round(deg / 45) % 8];
  return { degrees: Math.round(deg) % 360, cardinal };
}

/**
 * Classifies surface material at (x, z) using real OSM features and LiDAR slope/elevation.
 */
export function getSurfaceType(x, z) {
  if (x > 165 && distanceToPolyline(x, z, OSM_FEATURES.northForkRiver) < 20) {
    return 'river';
  }
  if (
    z < -70 &&
    z > -265 &&
    x > -90 &&
    x < 245 &&
    Math.min(
      distanceToPolyline(x, z, OSM_FEATURES.hurstvilleBranchEast),
      distanceToPolyline(x, z, OSM_FEATURES.hurstvilleBranchWest)
    ) < 4.2
  ) {
    return 'stream';
  }
  if (
    distanceToPolyline(x, z, OSM_FEATURES.us61Northbound) < 5.5 ||
    distanceToPolyline(x, z, OSM_FEATURES.us61Southbound) < 5.5
  ) {
    return 'highway';
  }
  if (distanceToPolyline(x, z, OSM_FEATURES.hurstvilleRoad) < 4.2) {
    return 'road';
  }
  // Gravel parking apron & teardrop turnaround loop (excluding grassy center island)
  const islandDist = Math.hypot(x - 10, z - -30);
  const onWideApron = x >= -16 && x <= 4 && z >= -14 && z <= 22;
  const onLoop = distanceToPolyline(x, z, GRAVEL_TURNAROUND_LOOP) < 4.6 && islandDist > 3.6;
  const onKilnWalk = KILNS.some((k) => Math.hypot(x - (k.x - 4.5), z - (k.z - 1.6)) < 4.5);
  if (onWideApron || onLoop || onKilnWalk) {
    return 'gravel';
  }
  if (distanceToPolyline(x, z, BLUFF_OVERLOOK_TRAIL) < 2.2) {
    return 'trail';
  }
  const normal = getTerrainNormal(x, z);
  const h = getTerrainHeight(x, z);
  if (normal.y < 0.80 && h > 4.0) {
    return 'cliff';
  }
  return 'grass';
}

/**
 * Returns human-readable geographic location label for the glass HUD.
 */
export function getZoneName(x, z) {
  if (x > 330) {
    return x > 465
      ? 'Silurian Limestone Quarry Bluff'
      : 'North Fork Maquoketa Riverbank';
  }
  if (z < -78 && x > -40 && x < 240) {
    return 'Hurstville Branch Hollow';
  }
  if (
    distanceToPolyline(x, z, OSM_FEATURES.us61Northbound) < 16 ||
    distanceToPolyline(x, z, OSM_FEATURES.us61Southbound) < 16
  ) {
    return 'U.S. Highway 61 Corridor';
  }
  if (Math.hypot(x - PICNIC_SHELTER.x, z - PICNIC_SHELTER.z) < 9.5) {
    return 'Roadside Picnic Shelter';
  }
  if (x > 42 && z > -55 && z < 65) {
    const h = getTerrainHeight(x, z);
    if (h > 11.0) return 'Hurstville Bluff Summit Overlook';
    if (x > 46 && x < 74) return 'First Quarry Hollow';
    return 'Bluff Overlook Trail';
  }
  if (KILNS.some((k) => Math.hypot(x - k.x, z - k.z) < 11.5)) {
    return 'Kiln Apron — Draw Kilns #1–#4';
  }
  if (distanceToPolyline(x, z, OSM_FEATURES.hurstvilleRoad) < 7.5) {
    return 'Hurstville Road (Old Hwy 61)';
  }
  return 'Hurstville Conservation Park';
}

/**
 * Returns the exact terrain elevation at the base of a kiln.
 */
export function getKilnBaseY(kiln) {
  return KILN_BASE_Y.has(kiln.id) ? KILN_BASE_Y.get(kiln.id) : getTerrainHeight(kiln.x, kiln.z);
}

// ---------------------------------------------------------------------------
// Colliders (supports both axis-aligned AABB and oriented OBB for angled kilns/walls)
// ---------------------------------------------------------------------------

function makeOBBCollider({ id, kind, x, z, halfW, halfD, rotationY = 0, minY, maxY }) {
  const cos = Math.abs(Math.cos(rotationY));
  const sin = Math.abs(Math.sin(rotationY));
  const ex = halfW * cos + halfD * sin;
  const ez = halfW * sin + halfD * cos;
  return {
    id,
    kind,
    x,
    z,
    halfW,
    halfD,
    rotationY,
    minX: x - ex,
    maxX: x + ex,
    minZ: z - ez,
    maxZ: z + ez,
    minY,
    maxY,
  };
}

let cachedColliders = null;

function buildColliders() {
  const colliders = [];

  // 1. All 4 angled draw kilns (exact rotated stone base footprint)
  for (const kiln of KILNS) {
    const baseY = getKilnBaseY(kiln);
    colliders.push(
      makeOBBCollider({
        id: kiln.id,
        kind: 'kiln',
        x: kiln.x,
        z: kiln.z,
        halfW: kiln.baseWidth * 0.5,
        halfD: kiln.baseDepth * 0.5,
        rotationY: kiln.rotationY,
        minY: baseY - 2.0,
        maxY: baseY + kiln.stoneHeight + kiln.stackHeight,
      })
    );
  }

  // 2. Oriented limestone retaining walls along the bluff toe
  for (const wall of RETAINING_WALLS) {
    const baseY = getTerrainHeight(wall.x, wall.z);
    colliders.push(
      makeOBBCollider({
        id: wall.id,
        kind: 'wall',
        x: wall.x,
        z: wall.z,
        halfW: wall.length * 0.5,
        halfD: wall.thickness * 0.5,
        rotationY: wall.rotationY,
        minY: baseY - 2.0,
        maxY: baseY + wall.height,
      })
    );
  }

  // 3. Picnic shelter 6 corner/mid timber posts (rotated with shelter)
  const shelterBaseY = getTerrainHeight(PICNIC_SHELTER.x, PICNIC_SHELTER.z);
  const hw = PICNIC_SHELTER.width * 0.5 - 0.35;
  const hd = PICNIC_SHELTER.depth * 0.5 - 0.35;
  const cosS = Math.cos(PICNIC_SHELTER.rotationY);
  const sinS = Math.sin(PICNIC_SHELTER.rotationY);
  const localPosts = [
    [-hw, -hd],
    [0, -hd],
    [hw, -hd],
    [-hw, hd],
    [0, hd],
    [hw, hd],
  ];
  localPosts.forEach(([lx, lz], idx) => {
    const px = PICNIC_SHELTER.x + lx * cosS + lz * sinS;
    const pz = PICNIC_SHELTER.z - lx * sinS + lz * cosS;
    const r = 0.24;
    colliders.push({
      id: `shelter-post-${idx + 1}`,
      kind: 'shelter',
      minX: px - r,
      maxX: px + r,
      minZ: pz - r,
      maxZ: pz + r,
      minY: shelterBaseY - 0.5,
      maxY: shelterBaseY + PICNIC_SHELTER.height,
    });
  });

  // 4. Interpretive sign pedestals
  for (const sign of INTERPRETIVE_SIGNS) {
    const baseY = getTerrainHeight(sign.x, sign.z);
    colliders.push({
      id: sign.id,
      kind: 'sign',
      minX: sign.x - 0.6,
      maxX: sign.x + 0.6,
      minZ: sign.z - 0.38,
      maxZ: sign.z + 0.38,
      minY: baseY - 0.5,
      maxY: baseY + 1.85,
    });
  }

  return colliders;
}

export function getAllColliders() {
  if (!cachedColliders) {
    cachedColliders = buildColliders();
  }
  return cachedColliders.map((c) => ({ ...c }));
}

/**
 * Resolves a 2D circle at (x, z) with given radius against an axis-aligned box { minX, maxX, minZ, maxZ }.
 */
export function resolveCircleAABB(x, z, radius, box) {
  const closestX = clamp(x, box.minX, box.maxX);
  const closestZ = clamp(z, box.minZ, box.maxZ);
  const dx = x - closestX;
  const dz = z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) {
    return { x, z, collided: false };
  }

  if (distSq > 1e-10) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    return {
      x: x + (dx / dist) * push,
      z: z + (dz / dist) * push,
      collided: true,
    };
  }

  // Circle center is inside the AABB: push out along shallowest penetration axis
  const penLeft = x - box.minX;
  const penRight = box.maxX - x;
  const penTop = z - box.minZ;
  const penBottom = box.maxZ - z;
  const minPen = Math.min(penLeft, penRight, penTop, penBottom);

  if (minPen === penLeft) return { x: box.minX - radius, z, collided: true };
  if (minPen === penRight) return { x: box.maxX + radius, z, collided: true };
  if (minPen === penTop) return { x, z: box.minZ - radius, collided: true };
  return { x, z: box.maxZ + radius, collided: true };
}

/**
 * Resolves a 2D circle against an oriented rectangle (OBB) rotated by rotationY.
 */
export function resolveCircleOBB(x, z, radius, obb) {
  const dx = x - obb.x;
  const dz = z - obb.z;
  const cos = Math.cos(obb.rotationY);
  const sin = Math.sin(obb.rotationY);
  // Inverse Three.js Y-rotation into local OBB coordinates
  const localX = dx * cos - dz * sin;
  const localZ = dx * sin + dz * cos;

  const res = resolveCircleAABB(localX, localZ, radius, {
    minX: -obb.halfW,
    maxX: obb.halfW,
    minZ: -obb.halfD,
    maxZ: obb.halfD,
  });

  if (!res.collided) {
    return { x, z, collided: false };
  }

  // Transform pushed local position back to world coordinates
  const worldX = obb.x + res.x * cos + res.z * sin;
  const worldZ = obb.z - res.x * sin + res.z * cos;
  return { x: worldX, z: worldZ, collided: true };
}

/**
 * Clamps player to WALKABLE_BOUNDS, keeps player out of deep North Fork Maquoketa River water,
 * and resolves horizontal collisions against all active colliders whose vertical span overlaps y.
 */
export function resolvePlayerCollision(x, z, y, radius = 0.48, colliders = getAllColliders()) {
  let px = x;
  let pz = z;
  let collided = false;

  const minX = WALKABLE_BOUNDS.minX + radius;
  const maxX = WALKABLE_BOUNDS.maxX - radius;
  const minZ = WALKABLE_BOUNDS.minZ + radius;
  const maxZ = WALKABLE_BOUNDS.maxZ - radius;

  if (px < minX) {
    px = minX;
    collided = true;
  } else if (px > maxX) {
    px = maxX;
    collided = true;
  }
  if (pz < minZ) {
    pz = minZ;
    collided = true;
  } else if (pz > maxZ) {
    pz = maxZ;
    collided = true;
  }

  // Prevent walking into deep North Fork Maquoketa River channel
  if (px > 180) {
    const rDist = distanceToPolyline(px, pz, OSM_FEATURES.northForkRiver);
    const minBankDist = 17.5;
    if (rDist < minBankDist) {
      // Push gently westward away from river center
      px -= minBankDist - rDist + 0.1;
      collided = true;
    }
  }

  const playerHeadY = y + 1.7;
  for (let pass = 0; pass < 2; pass += 1) {
    for (let i = 0; i < colliders.length; i += 1) {
      const box = colliders[i];
      if (playerHeadY < box.minY - 0.1 || y > box.maxY) {
        continue;
      }
      const res =
        box.halfW !== undefined && box.rotationY
          ? resolveCircleOBB(px, pz, radius, box)
          : resolveCircleAABB(px, pz, radius, box);
      if (res.collided) {
        px = res.x;
        pz = res.z;
        collided = true;
      }
    }
  }

  px = clamp(px, minX, maxX);
  pz = clamp(pz, minZ, maxZ);

  return { x: px, z: pz, collided };
}

/**
 * Finds the closest historical info point within maxDist meters in XZ.
 */
export function getNearestInfoPoint(x, z, maxDist = 5.5) {
  let bestPoint = null;
  let bestDist = Infinity;

  for (let i = 0; i < INFO_POINTS.length; i += 1) {
    const pt = INFO_POINTS[i];
    const dist = Math.hypot(x - pt.x, z - pt.z);
    if (dist <= maxDist && dist < bestDist) {
      bestDist = dist;
      bestPoint = pt;
    }
  }

  return bestPoint ? { point: bestPoint, distance: bestDist } : null;
}

/**
 * Pure state manager tracking discovered historical info points.
 */
export function createInfoTracker(points = INFO_POINTS) {
  const validIds = new Set(points.map((p) => p.id));
  const collected = new Set();

  return {
    collect(id) {
      if (!validIds.has(id)) return false;
      const isNew = !collected.has(id);
      collected.add(id);
      return isNew;
    },
    isCollected(id) {
      return collected.has(id);
    },
    getCollectedIds() {
      return Array.from(collected);
    },
    getProgress() {
      const count = collected.size;
      const total = validIds.size;
      const percent = total > 0 ? Math.round((count / total) * 100) : 100;
      return {
        collected: count,
        total,
        percent,
        complete: total > 0 && count === total,
      };
    },
    reset() {
      collected.clear();
    },
  };
}

/**
 * Cycles through SKY_PRESETS in order.
 */
export function getNextSkyPreset(current) {
  const idx = SKY_PRESETS.indexOf(current);
  if (idx === -1) return SKY_PRESETS[0];
  return SKY_PRESETS[(idx + 1) % SKY_PRESETS.length];
}
