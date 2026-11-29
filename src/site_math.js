// Pure geographic, topographic, and site-math module for Hurstville Lime Kilns
// Backed by authoritative Iowa 2020 1-meter QL2 Bare-Earth LiDAR DEM & DSM
// (Iowa Geographic Map Server / ISU GIS / Iowa DNR) + OpenStreetMap vector geometry.
// Zero Three.js dependencies so Node.js unit tests can import directly.
//
// Coordinate frame (True North-Up, metric):
//   Origin (0, 0) = 42.096708 N, 90.682506 W (park apron just west of the kilns)
//   +X = East, -X = West, -Z = North, +Z = South, +Y = Up (meters relative to BASE_ELEVATION_M)

import {
  DEM_META,
  CLIFF_DEM_SPEC,
  INNER_DEM_SPEC,
  OUTER_DEM_SPEC,
  LIDAR_CANOPY_TREES,
  OSM_FEATURES,
} from './dem_data.js';

export const FT_TO_M = 0.3048;
export const M_TO_FT = 1 / FT_TO_M;

export const ORIGIN_LAT = DEM_META.originLat;
export const ORIGIN_LON = DEM_META.originLon;
export const BASE_ELEVATION_M = DEM_META.baseElevationM; // 200.80 m ASL
export const BASE_ELEVATION_FT = BASE_ELEVATION_M * M_TO_FT; // ~658.8 ft ASL

// Real Iowa LiDAR water surface of the North Fork Maquoketa River (~196.6 m / 645 ft ASL)
export const RIVER_WATER_Y = -4.2;
// Real shallow creek surface of Hurstville Branch north of the bluff (~198.2 m / 650 ft ASL)
export const BRANCH_WATER_Y = -2.6;

export const WORLD_BOUNDS = {
  minX: OUTER_DEM_SPEC.minX, // -240 (West across US-61 & marsh)
  maxX: OUTER_DEM_SPEC.maxX, //  660 (East across North Fork Maquoketa River & 785 ft Quarry Bluff)
  minZ: OUTER_DEM_SPEC.minZ, // -350 (North past Hurstville Branch & river bend)
  maxZ: OUTER_DEM_SPEC.maxZ, //  400 (South along Hurstville Rd & valley)
};

// Walkable exploration bounds covering park apron, cooling slabs, cliff staircase,
// 686 ft upper charging bench, First Quarry hollow, 748 ft First Quarry Cliff,
// US-61 roadside, Hurstville Branch, and eastern bluff approach toward the river.
export const WALKABLE_BOUNDS = {
  minX: -125,
  maxX: 430,
  minZ: -175,
  maxZ: 155,
};

// Historic Hurstville draw kiln specifications (NRHP #79000900):
// ~24 ft tall stone masonry, ~16 ft wide at base, ~11-12 ft projecting depth embedded into cliff
export const KILN_SPEC = {
  baseWidthFt: 16,
  stoneHeightFt: 24,
  baseWidthM: 16 * FT_TO_M, // 4.8768 m
  stoneHeightM: 24 * FT_TO_M, // 7.3152 m
  projectingDepthM: 13 * FT_TO_M, // ~3.96 m masonry depth anchored directly into cliff wall
  stackHeightM: 3.4, // Squat wide riveted sheet-iron stack (~2.5 m dia) matching site photos
};

// Exact leaf-off orthophoto + 1m LiDAR bearing of the 4 kilns:
// Lined up SSW-to-NNE (N 25° E) built directly into the sheer 22-25 ft limestone cliff face.
// Front draw arches face WNW (-0.908, -0.420) onto the concrete cooling-shed foundation slabs.
export const KILN_FACING_NORMAL = { x: -0.908, z: -0.420 };
export const KILN_ROW_ROTATION_Y = Math.atan2(KILN_FACING_NORMAL.x, KILN_FACING_NORMAL.z); // ~ -2.004 rad

export const KILNS = [
  {
    id: 'kiln-1',
    index: 0,
    name: 'North Draw Kiln (Kiln #1)',
    x: 29.5,
    z: -24.2,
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
    x: 22.5,
    z: -6.7,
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
    x: 14.0,
    z: 11.3,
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
    x: 5.0,
    z: 28.8,
    rotationY: KILN_ROW_ROTATION_Y,
    baseWidth: KILN_SPEC.baseWidthM,
    baseDepth: KILN_SPEC.baseWidthM,
    stoneHeight: KILN_SPEC.stoneHeightM,
    stackHeight: KILN_SPEC.stackHeightM,
    hasWoodenHopper: false,
  },
];

// Four raised concrete & limestone cooling-shed foundation slabs directly in front of each kiln
// (clearly visible in Iowa 1-ft leaf-off orthophotos, 1m LiDAR hillshade, and site photos).
export const COOLING_SLABS = KILNS.map((k, idx) => {
  const depth = idx === 3 ? 5.6 : 6.4;
  const width = idx === 3 ? 9.6 : 11.4;
  // Center slab immediately in front of the kiln front wall (outward along KILN_FACING_NORMAL)
  const frontDist = k.baseDepth * 0.5 + depth * 0.5 - 0.15;
  return {
    id: `cooling-slab-${idx + 1}`,
    kilnId: k.id,
    x: Number((k.x + KILN_FACING_NORMAL.x * frontDist).toFixed(2)),
    z: Number((k.z + KILN_FACING_NORMAL.z * frontDist).toFixed(2)),
    width,
    depth,
    height: 0.34,
    rotationY: KILN_ROW_ROTATION_Y,
  };
});

// Helper to place oriented retaining walls flush against the sheer 22-25 ft LiDAR cliff face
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
    minX: cx - ex,
    maxX: cx + ex,
    minZ: cz - ez,
    maxZ: cz + ez,
  };
}

// Continuous ~22 ft (6.7-7.1 m) coursed-limestone cliff retaining walls recessed flush into
// the sheer Iowa 2020 LiDAR bluff face between and flanking the 4 kilns.
// Solid upper-terrace earth (684-690 ft ASL) sits directly behind and flush with the top of these walls.
function makeCliffWallBetween(id, kA, kB, extraInset = 1.6, height = 6.8) {
  const mx = (kA.x + kB.x) * 0.5 - KILN_FACING_NORMAL.x * extraInset;
  const mz = (kA.z + kB.z) * 0.5 - KILN_FACING_NORMAL.z * extraInset;
  const dist = Math.hypot(kB.x - kA.x, kB.z - kA.z);
  const length = Math.max(4.0, dist - kA.baseWidth * 0.65);
  return makeOrientedWall(id, Number(mx.toFixed(2)), Number(mz.toFixed(2)), Number(length.toFixed(2)), 2.8, height);
}

export const RETAINING_WALLS = [
  // North wing cliff retaining wall flanking Kiln #1 toward the wooden staircase cut
  makeOrientedWall(
    'retaining-wall-north',
    Number((KILNS[0].x + 0.42 * 6.8 - KILN_FACING_NORMAL.x * 1.6).toFixed(2)),
    Number((KILNS[0].z - 0.908 * 6.8 - KILN_FACING_NORMAL.z * 1.6).toFixed(2)),
    10.4,
    2.8,
    6.6
  ),
  makeCliffWallBetween('retaining-wall-link-1-2', KILNS[0], KILNS[1], 1.6, 6.8),
  makeCliffWallBetween('retaining-wall-link-2-3', KILNS[1], KILNS[2], 1.6, 7.0),
  makeCliffWallBetween('retaining-wall-link-3-4', KILNS[2], KILNS[3], 1.6, 7.2),
  // South wing cliff retaining wall anchoring Kiln #4 into the southern bluff nose
  makeOrientedWall(
    'retaining-wall-south',
    Number((KILNS[3].x - 0.42 * 5.6 - KILN_FACING_NORMAL.x * 1.6).toFixed(2)),
    Number((KILNS[3].z + 0.908 * 5.6 - KILN_FACING_NORMAL.z * 1.6).toFixed(2)),
    8.6,
    2.8,
    7.0
  ),
];

// Real picnic shelter at the northeast apex of the gravel teardrop turnaround loop (leaf-off locked)
export const PICNIC_SHELTER = {
  x: 20.5,
  z: -48.0,
  width: 7.6,
  depth: 5.4,
  height: 3.3,
  rotationY: -0.68,
};

// Real gravel teardrop turnaround & apron geometry (measured from Iowa 1-ft leaf-off ortho)
export const GRAVEL_TURNAROUND_LOOP = [
  [-12, 22],
  [-9, 4],
  [-6, -12],
  [2, -26],
  [9, -38],
  [14, -47],
  [16, -45],
  [13, -34],
  [7, -22],
  [2, -10],
  [-3, 6],
  [-8, 22],
];

// Real wooden park staircase climbing the north cliff cut just north of Kiln #1
// from the park lawn (~658 ft ASL) right onto the 685 ft upper charging terrace!
export const CLIFF_STAIRCASE = [
  [23.0, -37.0],
  [27.0, -35.8],
  [31.0, -34.2],
  [34.8, -32.4],
  [37.2, -29.5],
  [37.5, -25.0],
];

// Walkable bluff rim trail: ascends the north cliff staircase onto the 685 ft charging terrace
// behind the kiln tops, then crosses the First Quarry hollow saddle up to the 742+ ft First Quarry Cliff!
export const BLUFF_OVERLOOK_TRAIL = [
  ...CLIFF_STAIRCASE,
  [34.0, -18.0],
  [44.0, -24.0],
  [58.0, -24.0],
  [74.0, -22.0],
  [92.0, -22.0],
  [106.0, -26.0],
  [118.0, -30.0],
  [132.0, -32.0],
];

// Three wayside interpretive panels along the real park apron and turnaround
export const INTERPRETIVE_SIGNS = [
  {
    id: 'sign-hurstville-history',
    x: -4.5,
    z: -4.0,
    rotationY: -1.75,
    title: 'Alfred Hurst & The Company Town of Hurstville',
  },
  {
    id: 'sign-kiln-process',
    x: 1.5,
    z: 14.5,
    rotationY: -1.95,
    title: 'Inside the Continuous Draw Lime Kilns',
  },
  {
    id: 'sign-conservation-park',
    x: 12.0,
    z: -42.0,
    rotationY: -0.95,
    title: 'Jackson County Conservation & National Register Site',
  },
];

// Real-world geographic OSM polylines & LiDAR canopy exported for world.js
export const GEO_POLYLINES = {
  hurstvilleRoad: OSM_FEATURES.hurstvilleRoad,
  us61Northbound: OSM_FEATURES.us61Northbound,
  us61Southbound: OSM_FEATURES.us61Southbound,
  northForkRiver: OSM_FEATURES.northForkRiver,
  hurstvilleBranchEast: OSM_FEATURES.hurstvilleBranchEast,
  hurstvilleBranchWest: OSM_FEATURES.hurstvilleBranchWest,
  gravelLoop: GRAVEL_TURNAROUND_LOOP,
  cliffStaircase: CLIFF_STAIRCASE,
  bluffTrail: BLUFF_OVERLOOK_TRAIL,
};

export { LIDAR_CANOPY_TREES };

export const SKY_PRESETS = ['daylight', 'golden', 'overcast', 'night'];

// Sun/moon directions calibrated to True North-Up (-Z = North, +X = East, -X = West):
// Because the real Hurstville kilns face WNW, afternoon & Golden Hour light from the W/SW
// washes straight across the cliff-embedded limestone masonry and concrete cooling slabs.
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
    x: -1.5,
    z: -3.5,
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
    title: 'Four Cliff-Embedded Draw Kilns',
    subtitle: '24 ft Limestone & Firebrick Shafts',
    category: 'Architecture',
    year: '1871–1880s',
    x: 20.5,
    z: -28.0,
    yOffset: 1.55,
    summary:
      'Unlike early batch pot kilns that had to cool after every firing, Hurstville’s four continuous draw kilns were built directly into the 22-foot limestone cliff escarpment so ore carts could dump raw rock into the kiln tops from the bluff bench above. Each battered stone tower rises 24 feet high, braced with heavy horizontal timber and iron tie-rod buckstays.',
    facts: [
      'Recessed directly into a continuous 22-foot undressed limestone retaining wall backed by solid cliff earth.',
      'Raised concrete and stone foundation pads in front of each arch once supported large wooden cooling and barrelling sheds.',
      'Arched front draw openings (~5 ft high) let workers rake cooled quicklime into hand-coopered barrels below.',
      'The four kilns stand roughly 64 feet apart along a N 25° E cliff line facing Hurstville Road.',
    ],
  },
  {
    id: 'wooden-hopper',
    number: 3,
    title: 'Wooden Charging Hopper Remnant',
    subtitle: 'Kiln #2 Timber Cribwork & Top-Loading',
    category: 'Engineering',
    year: 'c. 1885',
    x: 13.5,
    z: -10.5,
    yOffset: 1.55,
    summary:
      'Kiln #2 still retains weathered remnants of its timber charging hopper atop the stone masonry surrounding the wide riveted iron stack. During active production, an elevated wooden tramway trestle ran right along the 686 ft bluff terrace behind the kilns so horse-drawn narrow-gauge carts could dump limestone directly down the shafts.',
    facts: [
      'Donkey- and horse-drawn narrow-gauge ore carts rolled broken dolostone straight onto the charging deck.',
      'The wooden cribwork funneled fist-sized limestone chunks evenly down into the glowing firebrick shaft.',
      'Continuous top-loading kept a steady column of stone descending through preheating, burning, and cooling zones.',
      'Toggle Operating Mode (O) to see the reconstructed historic wooden charging trestle and glowing fireboxes.',
    ],
  },
  {
    id: 'calcination-mortar',
    number: 4,
    title: 'Limestone-to-Mortar Calcination',
    subtitle: 'Chemistry of Quicklime & Masonry Mortar',
    category: 'Process',
    year: '900–1,000 °C',
    x: 5.0,
    z: 7.5,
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
    x: -3.5,
    z: 25.0,
    yOffset: 1.55,
    summary:
      'Rather than mixing fuel directly with the stone, Hurstville’s draw kilns burned seasoned hardwood in arched side fireboxes tucked into the lower masonry. Flame and hot gas entered the central shaft cleanly, producing bright, ash-free white lime while consuming thousands of cords of Jackson County oak each year.',
    facts: [
      'Firemen stoked the lower firebox arches around the clock in shifts using long iron pokers.',
      'A. Hurst & Co. acquired over 3,000 acres of timberland and farmland to sustain its wood fuel supply.',
      'Refractory firebrick arch voussoirs protected the stone shafts from extreme thermal shock.',
      'Twin masonry wing walls flanking each draw opening anchored the wooden cooling sheds to the kiln front.',
    ],
  },
  {
    id: 'bluff-tramway',
    number: 6,
    title: 'Upper Cliff Charging Bench & Tramway',
    subtitle: '686 ft ASL Bluff Terrace Behind the Kilns',
    category: 'Geology',
    year: 'c. 1875–1900',
    x: 33.5,
    z: -16.0,
    yOffset: 1.55,
    summary:
      'Climbing the north wooden stairway beside Kiln #1 brings you straight onto the real 686 ft cliff terrace flush with the tops of the 22-foot retaining walls. From this narrow Silurian dolomite ridge, you can look down directly into the iron smokestacks on the west and across the First Quarry hollow toward the towering 748-foot quarry cliff on the east.',
    facts: [
      'Iowa 2020 1-meter LiDAR reveals the sheer 22–25 ft vertical drop from this charging terrace to the kiln apron.',
      'A narrow hollow behind this ridge separates the kilns from Alfred Hurst’s original First Quarry cliff.',
      'Blasting at the First Quarry was abandoned when shockwaves threatened to topple the company water tower.',
      'A park safety fence lines the modern cliff brow; Operating Mode (O) reveals the historic timber tramway.',
    ],
  },
  {
    id: 'national-register',
    number: 7,
    title: 'National Register of Historic Places',
    subtitle: 'Preserved by Jackson County Conservation',
    category: 'Preservation',
    year: 'Listed 1979',
    x: 14.0,
    z: -45.5,
    yOffset: 1.55,
    summary:
      'Added to the National Register of Historic Places on December 3, 1979 (NRHP #79000900) as the Hurstville Historic District, the kilns are among the best-preserved 19th-century continuous lime kilns in the Upper Midwest. Restored in the 1980s–90s, this roadside park sits beside Hurstville Road and the gravel teardrop turnaround.',
    facts: [
      'Listed on the National Register of Historic Places in 1979 spanning 39 acres of industrial and quarry lands.',
      'Stabilized by the Jackson County Historical Society and managed today by Jackson County Conservation.',
      'Part of Iowa’s Silos & Smokestacks National Heritage Area, paired with the nearby Hurstville Interpretive Center.',
      'From this picnic shelter, take the wooden stairs just south to climb the 22-foot cliff behind the kilns.',
    ],
  },
  {
    id: 'river-quarry',
    number: 8,
    title: 'First Quarry Cliff & North Fork Maquoketa River',
    subtitle: '744 ft Overlook, 1900 Bridge & 785 ft Eastern Bluff',
    category: 'Landscape',
    year: '430 Million Years',
    x: 132.0,
    z: -32.0,
    yOffset: 1.55,
    summary:
      'Standing atop the real 744-foot Silurian dolomite First Quarry horseshoe cliff, you look down over the Hurstville Branch hollow and across the sweeping S-bend of the North Fork Maquoketa River (~645 ft ASL) toward the 785-foot eastern quarry bluff. Around 1900, Hurst built a narrow-gauge railway bridge across the river to haul stone from that eastern cliff.',
    facts: [
      'This horseshoe quarry wall rises nearly 80 feet sheer above the hollow behind the kilns.',
      'Across the North Fork Maquoketa River, the eastern quarry bluff rises 140 feet above the water.',
      'Silurian Hopkinton & Scotch Grove Formation dolostone (~430 Ma) provided exceptionally pure white lime.',
      'Concrete piers from the ~1900 narrow-gauge railway bridge remained standing in the river after its 1970s collapse.',
    ],
  },
];

// ---------------------------------------------------------------------------
// 3-Tier Iowa 2020 1-Meter QL2 LiDAR DEM Decoding & Seamless Blending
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

const CLIFF_GRID = {
  ...CLIFF_DEM_SPEC,
  data: decodeBase64ToInt16(CLIFF_DEM_SPEC.b64),
};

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

/**
 * Closest point & progress parameter (0..1) along a polyline for smooth stair/ramp grading.
 */
function closestOnPolyline(x, z, pts) {
  let bestDistSq = Infinity;
  let bestT = 0;
  let totalLen = 0;
  const segLens = [];
  for (let i = 0; i < pts.length - 1; i += 1) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segLens.push(l);
    totalLen += l;
  }
  let accum = 0;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const ax = pts[i][0];
    const az = pts[i][1];
    const bx = pts[i + 1][0];
    const bz = pts[i + 1][1];
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    const u = lenSq > 1e-8 ? clamp(((x - ax) * abx + (z - az) * abz) / lenSq, 0, 1) : 0;
    const px = ax + abx * u;
    const pz = az + abz * u;
    const dSq = (x - px) * (x - px) + (z - pz) * (z - pz);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestT = totalLen > 1e-6 ? (accum + segLens[i] * u) / totalLen : 0;
    }
    accum += segLens[i];
  }
  return { dist: Math.sqrt(bestDistSq), t: bestT };
}

// Raw 3-tier Iowa 2020 QL2 LiDAR elevation (meters relative to BASE_ELEVATION_M),
// blending 9m valley -> 3m park/highway -> native 1m cliff-core grid with zero cliff smoothing.
function sampleRawIowaLidar(x, z) {
  let h = sampleDemGrid(OUTER_GRID, x, z);

  // Blend Tier 1 (3.0 m) into Tier 2 (9.0 m)
  if (
    x > INNER_GRID.minX &&
    x < INNER_GRID.maxX &&
    z > INNER_GRID.minZ &&
    z < INNER_GRID.maxZ
  ) {
    const innerH = sampleDemGrid(INNER_GRID, x, z);
    const dx = Math.min(x - INNER_GRID.minX, INNER_GRID.maxX - x);
    const dz = Math.min(z - INNER_GRID.minZ, INNER_GRID.maxZ - z);
    const blend = smoothstep(0, 22, Math.min(dx, dz));
    h = h * (1 - blend) + innerH * blend;
  }

  // Blend Tier 0 (1.0 m native cliff-core) into Tier 1 (3.0 m)
  if (
    x > CLIFF_GRID.minX &&
    x < CLIFF_GRID.maxX &&
    z > CLIFF_GRID.minZ &&
    z < CLIFF_GRID.maxZ
  ) {
    const cliffH = sampleDemGrid(CLIFF_GRID, x, z);
    const dx = Math.min(x - CLIFF_GRID.minX, CLIFF_GRID.maxX - x);
    const dz = Math.min(z - CLIFF_GRID.minZ, CLIFF_GRID.maxZ - z);
    const blend = smoothstep(0, 12, Math.min(dx, dz));
    h = h * (1 - blend) + cliffH * blend;
  }

  return h;
}

// Measure each kiln's true front-apron base elevation just WNW of the kiln draw arch
// so the 24 ft masonry base rests squarely on the apron while the rear half is embedded
// directly into the sheer 22-25 ft Iowa LiDAR cliff behind it!
const KILN_BASE_Y = new Map(
  KILNS.map((k) => {
    const frontX = k.x + KILN_FACING_NORMAL.x * (k.baseDepth * 0.5 + 1.2);
    const frontZ = k.z + KILN_FACING_NORMAL.z * (k.baseDepth * 0.5 + 1.2);
    return [k.id, sampleRawIowaLidar(frontX, frontZ)];
  })
);

const STAIR_START_Y = sampleRawIowaLidar(CLIFF_STAIRCASE[0][0], CLIFF_STAIRCASE[0][1]);
const STAIR_END_Y = sampleRawIowaLidar(
  CLIFF_STAIRCASE[CLIFF_STAIRCASE.length - 1][0],
  CLIFF_STAIRCASE[CLIFF_STAIRCASE.length - 1][1]
);

/**
 * Deterministic real-world terrain elevation (meters relative to BASE_ELEVATION_M = 200.80 m ASL).
 * Driven directly by Iowa's 2020 1-meter QL2 Bare-Earth LiDAR DEM, preserving the full
 * 22-25 ft vertical cliff escarpment behind all 4 kilns and the 748.6 ft First Quarry Cliff,
 * with clean hydro-carving for the North Fork Maquoketa River & Hurstville Branch and a
 * smooth walkable grade along the real north cliff wooden staircase.
 */
export function getTerrainHeight(x, z) {
  let h = sampleRawIowaLidar(x, z);

  // Smooth walkable staircase grade on the north cliff cut beside Kiln #1
  // (23, -37) [~657 ft] ascending cleanly to (37.5, -25) [~684 ft charging terrace]
  if (x > 19 && x < 42 && z > -42 && z < -21) {
    const st = closestOnPolyline(x, z, CLIFF_STAIRCASE);
    if (st.dist < 3.4) {
      const w = 1 - smoothstep(1.3, 3.4, st.dist);
      const stairY = STAIR_START_Y + (STAIR_END_Y - STAIR_START_Y) * smoothstep(0.05, 0.95, st.t);
      h = h * (1 - w) + stairY * w;
    }
  }

  // Smooth the short steep lip where the bluff trail climbs from the First Quarry hollow up
  // onto the 744 ft First Quarry Cliff overlook so players can walk all the way up cleanly
  if (x > 90 && x < 140 && z > -40 && z < -15) {
    const tr = closestOnPolyline(x, z, [
      [92.0, -22.0],
      [106.0, -26.0],
      [118.0, -30.0],
      [132.0, -32.0],
    ]);
    if (tr.dist < 4.5) {
      const w = 1 - smoothstep(1.6, 4.5, tr.dist);
      const hStart = sampleRawIowaLidar(92.0, -22.0);
      const hEnd = sampleRawIowaLidar(132.0, -32.0);
      const rampY = hStart + (hEnd - hStart) * smoothstep(0.0, 1.0, tr.t);
      h = h * (1 - w * 0.85) + rampY * (w * 0.85);
    }
  }

  // Hydro-carve the real OSM North Fork Maquoketa River channel cleanly below RIVER_WATER_Y (-4.2 m)
  if (x > 165) {
    const riverDist = distanceToPolyline(x, z, OSM_FEATURES.northForkRiver);
    if (riverDist < 34) {
      const channelW = 1 - smoothstep(12, 34, riverDist);
      const bedTarget = RIVER_WATER_Y - 1.55;
      h = h * (1 - channelW) + Math.min(h, bedTarget) * channelW;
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

  // Gentle level pad under the real picnic shelter
  const shelterD = Math.hypot(x - PICNIC_SHELTER.x, z - PICNIC_SHELTER.z);
  if (shelterD < 6.0) {
    const padW = 1 - smoothstep(3.4, 6.0, shelterD);
    const shelterBase = sampleRawIowaLidar(PICNIC_SHELTER.x, PICNIC_SHELTER.z);
    h = h * (1 - padW) + shelterBase * padW;
  }

  return h;
}

/**
 * Finite-difference surface unit normal { x, y, z } at world (x, z).
 */
export function getTerrainNormal(x, z) {
  const eps = 0.55;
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
 * Converts local vertical Y (meters relative to BASE_ELEVATION_M) into real Iowa LiDAR feet ASL.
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
 * Classifies surface material at (x, z) using real OSM features and 1m LiDAR slope/elevation.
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
  const islandDist = Math.hypot(x - 10.5, z - -34.0);
  const onWideApron = x >= -18 && x <= 2 && z >= -14 && z <= 24;
  const onLoop = distanceToPolyline(x, z, GRAVEL_TURNAROUND_LOOP) < 4.4 && islandDist > 3.6;
  if (onWideApron || onLoop) {
    return 'gravel';
  }
  if (distanceToPolyline(x, z, BLUFF_OVERLOOK_TRAIL) < 2.2) {
    return 'trail';
  }
  const normal = getTerrainNormal(x, z);
  const h = getTerrainHeight(x, z);
  if (normal.y < 0.78 && h > 2.2) {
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
  if (distanceToPolyline(x, z, CLIFF_STAIRCASE) < 4.2) {
    return 'North Cliff Stairway';
  }
  const h = getTerrainHeight(x, z);
  if (x > 100 && z > -65 && z < 45 && h > 16.0) {
    return 'First Quarry Cliff Overlook';
  }
  if (x > 46 && x < 105 && z > -48 && z < 45 && h < 14.0) {
    return 'First Quarry Hollow';
  }
  // Upper charging bench directly behind the 22 ft kiln cliff
  if (h > 5.5 && KILNS.some((k) => Math.hypot(x - k.x, z - k.z) < 18.0)) {
    return 'Upper Cliff Charging Bench';
  }
  if (KILNS.some((k) => Math.hypot(x - k.x, z - k.z) < 13.5)) {
    return 'Kiln Apron — Draw Kilns #1–#4';
  }
  if (distanceToPolyline(x, z, OSM_FEATURES.hurstvilleRoad) < 7.5) {
    return 'Hurstville Road (Old Hwy 61)';
  }
  return 'Hurstville Conservation Park';
}

/**
 * Returns the exact front-apron base elevation of a kiln.
 */
export function getKilnBaseY(kiln) {
  return KILN_BASE_Y.has(kiln.id) ? KILN_BASE_Y.get(kiln.id) : getTerrainHeight(kiln.x, kiln.z);
}

/**
 * Returns the exact height of the cliff bench immediately behind a kiln (~6 m ESE).
 */
export function getKilnCliffBehindY(kiln) {
  const bx = kiln.x - KILN_FACING_NORMAL.x * 5.2;
  const bz = kiln.z - KILN_FACING_NORMAL.z * 5.2;
  return getTerrainHeight(bx, bz);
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

  // 1. All 4 cliff-embedded draw kilns (exact rotated stone base footprint)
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

  // 2. Full-height (~22 ft) cliff retaining walls along the bluff brow
  // Note: maxY stops right at the upper charging terrace (~baseY + wall.height - 0.1) so players
  // walking on the upper cliff terrace at 686 ft don't snag, while players on the lower apron cannot pass through!
  for (const wall of RETAINING_WALLS) {
    const frontX = wall.x + KILN_FACING_NORMAL.x * 4.5;
    const frontZ = wall.z + KILN_FACING_NORMAL.z * 4.5;
    const apronY = getTerrainHeight(frontX, frontZ);
    colliders.push(
      makeOBBCollider({
        id: wall.id,
        kind: 'wall',
        x: wall.x,
        z: wall.z,
        halfW: wall.length * 0.5,
        halfD: wall.thickness * 0.5,
        rotationY: wall.rotationY,
        minY: apronY - 2.0,
        maxY: apronY + wall.height - 0.3,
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
