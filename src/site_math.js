// Pure ES module spatial math, terrain, collision, sky presets, and historical data
// for the Hurstville Lime Kilns 3D explorer. Zero Three.js dependencies.

export const FT_TO_M = 0.3048;
export const M_TO_FT = 1 / 0.3048;
export const BASE_ELEVATION_FT = 685;
export const RIVER_WATER_Y = -2.2;

export const WORLD_BOUNDS = {
  minX: -65,
  maxX: 65,
  minZ: -52,
  maxZ: 88,
};

export const WALKABLE_BOUNDS = {
  minX: -46,
  maxX: 46,
  minZ: -32,
  maxZ: 30,
};

export const RIVER_WALK_MAX_Z = 28.5;

export const KILN_SPEC = {
  baseWidthFt: 16,
  stoneHeightFt: 24,
  baseWidthM: 16 * FT_TO_M,
  stoneHeightM: 24 * FT_TO_M,
  stackHeightM: 4.6,
};

export const KILNS = [
  {
    id: 'kiln-1',
    index: 0,
    name: 'Kiln #1 — West Draw Kiln',
    x: -15,
    z: -15.5,
    baseWidth: KILN_SPEC.baseWidthM,
    baseDepth: KILN_SPEC.baseWidthM,
    stoneHeight: KILN_SPEC.stoneHeightM,
    stackHeight: KILN_SPEC.stackHeightM,
    hasWoodenHopper: false,
  },
  {
    id: 'kiln-2',
    index: 1,
    name: 'Kiln #2 — Wooden Hopper Kiln',
    x: -5,
    z: -15.5,
    baseWidth: KILN_SPEC.baseWidthM,
    baseDepth: KILN_SPEC.baseWidthM,
    stoneHeight: KILN_SPEC.stoneHeightM,
    stackHeight: KILN_SPEC.stackHeightM,
    hasWoodenHopper: true,
  },
  {
    id: 'kiln-3',
    index: 2,
    name: 'Kiln #3 — Central-East Draw Kiln',
    x: 5,
    z: -15.5,
    baseWidth: KILN_SPEC.baseWidthM,
    baseDepth: KILN_SPEC.baseWidthM,
    stoneHeight: KILN_SPEC.stoneHeightM,
    stackHeight: KILN_SPEC.stackHeightM,
    hasWoodenHopper: false,
  },
  {
    id: 'kiln-4',
    index: 3,
    name: 'Kiln #4 — East Draw Kiln',
    x: 15,
    z: -15.5,
    baseWidth: KILN_SPEC.baseWidthM,
    baseDepth: KILN_SPEC.baseWidthM,
    stoneHeight: KILN_SPEC.stoneHeightM,
    stackHeight: KILN_SPEC.stackHeightM,
    hasWoodenHopper: false,
  },
];

export const RETAINING_WALLS = [
  {
    id: 'retaining-wall-west',
    minX: -24.0,
    maxX: -18.5,
    minZ: -19.0,
    maxZ: -14.5,
    height: 5.2,
    baseY: 0.35,
  },
  {
    id: 'retaining-wall-link-1-2',
    minX: -12.3,
    maxX: -7.7,
    minZ: -19.5,
    maxZ: -16.2,
    height: 5.8,
    baseY: 0.35,
  },
  {
    id: 'retaining-wall-link-2-3',
    minX: -2.3,
    maxX: 2.3,
    minZ: -19.5,
    maxZ: -16.2,
    height: 5.8,
    baseY: 0.35,
  },
  {
    id: 'retaining-wall-link-3-4',
    minX: 7.7,
    maxX: 12.3,
    minZ: -19.5,
    maxZ: -16.2,
    height: 5.8,
    baseY: 0.35,
  },
  {
    id: 'retaining-wall-east',
    minX: 18.5,
    maxX: 24.0,
    minZ: -19.0,
    maxZ: -14.5,
    height: 5.2,
    baseY: 0.35,
  },
];

export const PICNIC_SHELTER = {
  x: -25,
  z: 4.5,
  width: 7.5,
  depth: 5.5,
  height: 3.3,
};

export const INTERPRETIVE_SIGNS = [
  {
    id: 'sign-hurstville-history',
    x: -11.5,
    z: -6.5,
    rotationY: 0.18,
    title: 'Alfred Hurst & The Company Town of Hurstville',
  },
  {
    id: 'sign-kiln-process',
    x: 11.5,
    z: -6.5,
    rotationY: -0.18,
    title: 'Inside the Continuous Draw Lime Kilns',
  },
  {
    id: 'sign-conservation-park',
    x: -17.0,
    z: 9.2,
    rotationY: 0.42,
    title: 'Jackson County Conservation & National Register Site',
  },
];

export const SKY_PRESETS = ['daylight', 'golden', 'overcast', 'night'];

export const SKY_PRESET_CONFIG = {
  daylight: {
    id: 'daylight',
    label: 'Daylight',
    sunDir: [0.54, 0.72, 0.43],
    sunColor: 0xfff4e0,
    sunIntensity: 2.55,
    hemiSkyColor: 0x8bc0f2,
    hemiGroundColor: 0x5c6848,
    hemiIntensity: 0.85,
    ambientColor: 0xdbe9f6,
    ambientIntensity: 0.34,
    fogColor: 0xc2d8e8,
    fogDensity: 0.0042,
    skyTopColor: 0x2665ad,
    skyHorizonColor: 0xcce3f5,
    skyBottomColor: 0x83997d,
    starOpacity: 0.0,
    exposure: 1.06,
  },
  golden: {
    id: 'golden',
    label: 'Golden Hour',
    sunDir: [-0.82, 0.23, 0.52],
    sunColor: 0xffa654,
    sunIntensity: 2.8,
    hemiSkyColor: 0xf4a26b,
    hemiGroundColor: 0x4b3b2c,
    hemiIntensity: 0.72,
    ambientColor: 0xd99b72,
    ambientIntensity: 0.28,
    fogColor: 0xd89668,
    fogDensity: 0.0056,
    skyTopColor: 0x22335e,
    skyHorizonColor: 0xf29c5e,
    skyBottomColor: 0x5c3e2e,
    starOpacity: 0.14,
    exposure: 1.04,
  },
  overcast: {
    id: 'overcast',
    label: 'Overcast',
    sunDir: [0.22, 0.86, 0.46],
    sunColor: 0xdbe2ea,
    sunIntensity: 1.15,
    hemiSkyColor: 0xb6c2ce,
    hemiGroundColor: 0x5a6358,
    hemiIntensity: 0.95,
    ambientColor: 0xc6cfd8,
    ambientIntensity: 0.48,
    fogColor: 0xb4bec7,
    fogDensity: 0.0082,
    skyTopColor: 0x6b7885,
    skyHorizonColor: 0xbac3cc,
    skyBottomColor: 0x6d756d,
    starOpacity: 0.0,
    exposure: 0.98,
  },
  night: {
    id: 'night',
    label: 'Night',
    sunDir: [0.42, 0.58, 0.69],
    sunColor: 0x9ec4f5,
    sunIntensity: 0.95,
    hemiSkyColor: 0x2c4a7a,
    hemiGroundColor: 0x161d28,
    hemiIntensity: 0.58,
    ambientColor: 0x324b72,
    ambientIntensity: 0.36,
    fogColor: 0x0e182d,
    fogDensity: 0.0085,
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
    x: -10.0,
    z: -3.8,
    yOffset: 1.5,
    summary:
      'English immigrant Alfred Hurst founded the Hurstville Lime Works in 1871 after recognizing the exceptional purity of the Silurian dolomitic limestone exposed along the North Fork Maquoketa River. At its peak, the operation produced roughly 1,000 barrels of high-grade building lime per day and sustained a thriving company town of nearly 300 residents.',
    facts: [
      'Alfred Hurst immigrated from England in 1852 and established the Maquoketa-area lime works in 1871.',
      'Peak output reached approximately 1,000 barrels of quicklime daily, shipped across the Midwest by rail.',
      'Hurstville grew into a self-contained company town with worker cottages, a general store, hotel, church, school, and cooperage for lime barrels.',
      'Rising Portland cement adoption and the Great Depression brought operations to a close in 1930.',
    ],
  },
  {
    id: 'four-draw-kilns',
    number: 2,
    title: 'The Four Continuous Draw Kilns',
    subtitle: '24-Foot Limestone Masonry & Iron Stacks',
    category: 'Architecture',
    year: '1871–1885',
    x: -15.0,
    z: -10.8,
    yOffset: 1.5,
    summary:
      'Unlike earlier intermittent batch kilns that had to cool before emptying, Hurstville’s four perpetual draw kilns burned around the clock. Each tapered masonry tower stands roughly 24 feet tall on a 16-foot-square base of undressed local limestone, lined internally with heat-resistant firebrick and topped by a riveted sheet-iron draft stack.',
    facts: [
      'Each stone base measures approximately 16 ft (4.9 m) square and rises 24 ft (7.3 m) high against the limestone bluff.',
      'The battered outer walls are laid in local undressed Niagara dolomitic limestone with wrought-iron tie rods to resist thermal expansion.',
      'Tall riveted cylindrical iron stacks boosted updraft, drawing heat cleanly through the descending column of crushed stone.',
      'Finished quicklime was periodically raked ("drawn") from the front arched portal while fresh limestone was charged from above.',
    ],
  },
  {
    id: 'wooden-hopper',
    number: 3,
    title: 'Kiln #2 Wooden Hopper Remnant',
    subtitle: 'Rare Surviving Timber Charging Cribwork',
    category: 'Artifact',
    year: 'c. 1890',
    x: -5.0,
    z: -10.8,
    yOffset: 1.5,
    summary:
      'Perched atop Kiln #2 is one of the site’s rarest surviving industrial timber artifacts: the weathered wooden charging hopper. Originally, all four kilns carried heavy timber cribwork and hopper chutes at the bluff-top level so workers could dump quarried stone directly from tram cars into the top of each iron flue.',
    facts: [
      'Kiln #2 retains the weathered timber framing and slanted hopper boards that funneled raw limestone into the vertical shaft.',
      'Timber hoppers acted as gravity-fed storage bins, keeping the kiln throat continuously filled between tramway deliveries.',
      'Decades of Iowa weather claimed the wooden superstructures on the other three kilns, making Kiln #2 an extraordinary historic survivor.',
    ],
  },
  {
    id: 'calcination-chemistry',
    number: 4,
    title: 'Calcination: Limestone to Mortar',
    subtitle: 'Thermal Decomposition & Slaking Chemistry',
    category: 'Process',
    year: '900–1,000 °C',
    x: 5.0,
    z: -10.8,
    yOffset: 1.5,
    summary:
      'Inside the white-hot shaft, crushed calcium carbonate limestone underwent calcination at roughly 1,650–1,830 °F (900–1,000 °C), driving off carbon dioxide gas to yield caustic quicklime (CaO). When masons later added water—"slaking" the lime—an exothermic reaction produced smooth hydrated lime putty prized for mortar and plaster.',
    facts: [
      'Calcination reaction: CaCO3 (limestone) + intense heat -> CaO (quicklime) + CO2 (carbon dioxide gas).',
      'Slaking reaction: CaO + H2O -> Ca(OH)2 (hydrated lime), releasing substantial heat as the lumps crumbled into paste.',
      'Mixed with sand, hydrated lime gradually reabsorbed atmospheric CO2 to harden back into durable stone-like masonry mortar.',
      'Hurstville lime was celebrated for its bright white color and smooth workability in Midwestern brick and stone buildings.',
    ],
  },
  {
    id: 'cordwood-firebrick',
    number: 5,
    title: 'Cordwood Fuel & Firebrick Fireboxes',
    subtitle: 'Side-Fired Arches & Heat Insulation',
    category: 'Engineering',
    year: '24/7 Firing',
    x: 15.0,
    z: -10.8,
    yOffset: 1.5,
    summary:
      'Flanking the sides of each kiln are arched firebox portals framed in refractory orange-red firebrick. Stokers fed massive quantities of seasoned oak, hickory, and maple cordwood into these side furnaces so flame and hot gases swept through the limestone charge without contaminating the white quicklime with wood ash.',
    facts: [
      'Side-mounted fireboxes kept burning cordwood separate from the limestone column, producing cleaner, higher-value lime.',
      'Refractory firebrick voussoirs and shaft linings insulated the outer dolomitic masonry from calcining or cracking under sustained heat.',
      'Keeping four kilns firing day and night consumed thousands of cords of timber harvested annually from surrounding Jackson County hills.',
    ],
  },
  {
    id: 'bluff-tramway',
    number: 6,
    title: 'Bluff Tramway & Stone Retaining Walls',
    subtitle: 'Gravity-Assisted Hillside Loading',
    category: 'Site Design',
    year: '1870s–1920s',
    x: 26.5,
    z: -16.5,
    yOffset: 1.5,
    summary:
      'Siting the kilns directly against the steep limestone bluff was a deliberate feat of 19th-century industrial engineering. Heavy stone retaining walls stabilized the hillside terrace, while narrow-gauge tramways carried quarried rock across wooden trestles straight to the kiln tops—letting gravity move heavy stone downward to the draw floor.',
    facts: [
      'Massive undressed limestone retaining walls flank and link the kilns, bracing the steep bluff face against erosion.',
      'Elevated wooden tramway bridges spanned from the upper bluff terrace directly to the charging hoppers atop each kiln.',
      'Gravity flow minimized hoisting labor: raw stone entered at bluff level (~24 ft up) and finished quicklime exited at wagon and rail level below.',
    ],
  },
  {
    id: 'national-register',
    number: 7,
    title: 'National Register Landmark & Conservation Park',
    subtitle: 'Listed 1979 · Jackson County Conservation',
    category: 'Preservation',
    year: '1979',
    x: -18.5,
    z: 5.5,
    yOffset: 1.5,
    summary:
      'Listed on the National Register of Historic Places in 1979, the Hurstville Lime Kilns represent one of the finest preserved batteries of 19th-century perpetual draw kilns in the Upper Midwest. Managed today as a peaceful roadside park by Jackson County Conservation, the grounds invite visitors to explore Iowa’s industrial heritage.',
    facts: [
      'Added to the National Register of Historic Places on November 20, 1979 (Reference #79000904).',
      'Preserved and interpreted by the Jackson County Conservation Board alongside the neighboring Hurstville Interpretive Center.',
      'Situated along historic US Highway 61 (Hurstville Road) just north of Maquoketa, Iowa.',
    ],
  },
  {
    id: 'maquoketa-river-quarry',
    number: 8,
    title: 'North Fork Maquoketa River & Quarry Bluff',
    subtitle: 'Silurian Dolomite Geology Across the Valley',
    category: 'Geology',
    year: '~430 Million Years Ago',
    x: 6.0,
    z: 14.5,
    yOffset: 1.5,
    summary:
      'Just south across the highway flows the North Fork Maquoketa River, bordered by dramatic terraced limestone bluffs. These towering pale outcrops belong to the Silurian-age Hopkinton and Gower dolomites—ancient marine reef sediments deposited over 430 million years ago when a warm tropical sea covered Iowa.',
    facts: [
      'The North Fork Maquoketa River carved deep valleys through the Silurian escarpment, exposing thick limestone faces easy to quarry.',
      'High-magnesium dolomitic limestone from these bluffs produced strong, slow-setting mortar favored by 19th-century builders.',
      'Stepped quarry benches across the river still echo the decades of hand-drilling, blasting, and hauling that fed Hurstville’s kilns.',
    ],
  },
];

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Smooth, continuous, deterministic terrain height function for the entire Hurstville site.
 * Units are meters relative to highway grade (~685 ft ASL).
 */
export function getTerrainHeight(x, z) {
  // 1. Gentle grassy park undulation (0.04 to 0.48 m)
  const parkUndulation =
    0.265 +
    0.13 * Math.sin(x * 0.075 + 0.45) * Math.cos(z * 0.085 - 0.2) +
    0.08 * Math.sin((x - z) * 0.052) +
    0.04 * Math.cos(x * 0.14 + z * 0.11);

  // 2. Flat-ish kiln apron (z in [-17.5, -9], x in [-22, 22]) near y = 0.35 m
  const apronX = smoothstep(-25.0, -21.0, x) * (1 - smoothstep(21.0, 25.0, x));
  const apronZ = smoothstep(-19.5, -17.6, z) * (1 - smoothstep(-10.2, -7.2, z));
  const apronMask = apronX * apronZ;

  let h = parkUndulation * (1 - apronMask) + 0.35 * apronMask;

  // 3. Steep limestone bluff behind kilns (z < -17.5), rising smoothly to 9–12 m.
  //    Outside the kiln notch on the west side (x < -23), the hillside wraps slightly forward.
  const westWrap = (1 - smoothstep(-29.0, -22.0, x)) * 2.4;
  const eastTrailMask =
    smoothstep(21.0, 24.5, x) * (1 - smoothstep(33.5, 38.0, x));

  const bluffEdgeZ = -17.8 + westWrap;
  const steepBluffT = smoothstep(bluffEdgeZ, bluffEdgeZ - 16.5, z);
  const bluffCrestHeight =
    10.4 +
    1.15 * Math.sin(x * 0.068 + 0.7) +
    0.65 * Math.cos(x * 0.145 - 0.3);

  // Gentler walkable east bluff overlook trail around x in [24, 34]
  const trailRampT = smoothstep(-10.5, -31.5, z);
  const trailHeight = 7.4 * trailRampT + 0.35 * (1 - trailRampT);

  const steepBluffElevation = h + steepBluffT * (bluffCrestHeight - h);
  const trailElevation = h * (1 - trailRampT) + trailHeight * trailRampT;

  // Blend trail smoothly into the steep bluff where z < -10.5
  const inBluffRegion = smoothstep(-10.5, -18.5, z);
  const blendedBluff =
    steepBluffElevation * (1 - eastTrailMask) +
    trailElevation * eastTrailMask;

  h = h * (1 - inBluffRegion) + blendedBluff * inBluffRegion;

  // Re-ensure kiln apron stays strictly flat around 0.35 right under all 4 kiln pads
  const kilnPadLock =
    smoothstep(-21.5, -19.0, x) *
    (1 - smoothstep(19.0, 21.5, x)) *
    smoothstep(-18.1, -17.2, z) *
    (1 - smoothstep(-12.5, -10.5, z));
  h = h * (1 - kilnPadLock) + 0.35 * kilnPadLock;

  // 4. Two-lane rural highway (z in [17.5, 24.5]) graded flat near y = 0.0
  const roadMask =
    smoothstep(15.2, 17.5, z) * (1 - smoothstep(24.5, 26.8, z));
  h = h * (1 - roadMask);

  // 5. Riverbank & North Fork Maquoketa River bed (z in [25.5, 56], dipping to -3.55 below -2.2 water)
  const riverCenterZ = 43.0 + 1.3 * Math.sin(x * 0.042);
  const nearBankT = smoothstep(25.2, 34.8, z);
  const farBankT = 1 - smoothstep(50.5, 58.2, z);
  const riverCarveMask = nearBankT * farBankT;

  const distFromChannel = Math.abs(z - riverCenterZ);
  const channelProfile = 1 - smoothstep(4.0, 12.2, distFromChannel);
  const riverBedY = -2.35 - 1.2 * channelProfile;

  // Smooth bank slope between highway edge (25.2) and water edge (~32)
  const bankDropT = smoothstep(25.0, 33.0, z) * (1 - smoothstep(51.5, 58.5, z));
  const riverFloorTarget =
    riverBedY * riverCarveMask + (-2.15) * (1 - riverCarveMask);
  h = h * (1 - bankDropT) + riverFloorTarget * bankDropT;

  // 6. Quarry bluff across the river (z > 57), rising steeply to terraced limestone ledges (12–18 m)
  const quarryStartZ = 56.5 + 1.2 * Math.sin(x * 0.048);
  const quarryU = clamp((z - quarryStartZ) / 28.0, 0, 1);
  if (quarryU > 0) {
    // 3 smooth stepped limestone quarry benches
    const benchCount = 3;
    const scaled = quarryU * benchCount;
    const benchIndex = Math.min(Math.floor(scaled), benchCount - 1);
    const benchFrac = scaled - benchIndex;
    const steppedU =
      (benchIndex + smoothstep(0.08, 0.58, benchFrac)) / benchCount;

    const quarryPeak =
      15.4 +
      1.85 * Math.sin(x * 0.055 + 1.1) +
      0.85 * Math.cos(x * 0.13 - 0.5);

    const quarryRiseMask = smoothstep(quarryStartZ, quarryStartZ + 3.5, z);
    const quarryTarget = -0.2 + steppedU * quarryPeak;
    h = h * (1 - quarryRiseMask) + quarryTarget * quarryRiseMask;
  }

  return h;
}

/**
 * Returns the unit surface normal { x, y, z } of the terrain at (x, z).
 */
export function getTerrainNormal(x, z) {
  const eps = 0.25;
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

  return {
    x: nx / len,
    y: ny / len,
    z: nz / len,
  };
}

/**
 * Converts local vertical height (meters) to elevation in feet ASL.
 */
export function getElevationFeet(y) {
  return Math.round(BASE_ELEVATION_FT + y * M_TO_FT);
}

/**
 * Returns a descriptive location label for the HUD based on player (x, z).
 */
export function getZoneName(x, z) {
  if (z > 56) {
    return 'Silurian Limestone Quarry Bluff';
  }
  if (z >= 32 && z <= 56) {
    return 'North Fork Maquoketa River';
  }
  if (z > 24.5 && z < 32) {
    return 'Maquoketa Riverbank Overlook';
  }
  if (z >= 17.5 && z <= 24.5) {
    return 'Historic Highway 61 (Hurstville Rd)';
  }
  if (x >= 21.5 && z <= -12.0) {
    return 'East Bluff Overlook Trail';
  }
  if (z < -18.5) {
    return 'Limestone Bluff Terrace';
  }
  if (Math.abs(x) <= 20.5 && z >= -18.5 && z <= -9.5) {
    if (Math.abs(x - -5) < 4.5) {
      return 'Kiln #2 — Wooden Hopper Apron';
    }
    return 'Hurstville Lime Kilns Apron';
  }
  if (
    Math.abs(x - PICNIC_SHELTER.x) <= PICNIC_SHELTER.width * 0.85 &&
    Math.abs(z - PICNIC_SHELTER.z) <= PICNIC_SHELTER.depth * 0.9
  ) {
    return 'Picnic Shelter Grove';
  }
  return 'Hurstville Conservation Park';
}

/**
 * Returns the ground elevation beneath a given kiln object.
 */
export function getKilnBaseY(kiln) {
  return getTerrainHeight(kiln.x, kiln.z);
}

let cachedColliders = null;

/**
 * Returns all static solid AABB colliders in the world:
 * 4 kilns, 5 retaining walls, 6 picnic shelter timber posts, and 3 interpretive signs.
 */
export function getAllColliders() {
  if (cachedColliders) {
    return cachedColliders.map((c) => ({ ...c }));
  }

  const colliders = [];

  // 1. Four historic draw kilns
  for (const kiln of KILNS) {
    const baseY = getKilnBaseY(kiln);
    const halfW = kiln.baseWidth * 0.5;
    const halfD = kiln.baseDepth * 0.5;
    colliders.push({
      id: kiln.id,
      kind: 'kiln',
      minX: kiln.x - halfW,
      maxX: kiln.x + halfW,
      minZ: kiln.z - halfD,
      maxZ: kiln.z + halfD,
      minY: baseY - 0.5,
      maxY: baseY + kiln.stoneHeight + kiln.stackHeight,
    });
  }

  // 2. Stone retaining walls flanking & linking the kilns
  for (const wall of RETAINING_WALLS) {
    colliders.push({
      id: wall.id,
      kind: 'retaining-wall',
      minX: wall.minX,
      maxX: wall.maxX,
      minZ: wall.minZ,
      maxZ: wall.maxZ,
      minY: wall.baseY - 0.5,
      maxY: wall.baseY + wall.height,
    });
  }

  // 3. Picnic shelter corner & mid-side timber posts
  const shelterBaseY = getTerrainHeight(PICNIC_SHELTER.x, PICNIC_SHELTER.z);
  const postHalf = 0.16;
  const postOffsetsX = [
    -PICNIC_SHELTER.width * 0.5 + 0.35,
    0,
    PICNIC_SHELTER.width * 0.5 - 0.35,
  ];
  const postOffsetsZ = [
    -PICNIC_SHELTER.depth * 0.5 + 0.35,
    PICNIC_SHELTER.depth * 0.5 - 0.35,
  ];

  let postIdx = 0;
  for (const ox of postOffsetsX) {
    for (const oz of postOffsetsZ) {
      postIdx += 1;
      const px = PICNIC_SHELTER.x + ox;
      const pz = PICNIC_SHELTER.z + oz;
      colliders.push({
        id: `picnic-shelter-post-${postIdx}`,
        kind: 'shelter-post',
        minX: px - postHalf,
        maxX: px + postHalf,
        minZ: pz - postHalf,
        maxZ: pz + postHalf,
        minY: shelterBaseY - 0.4,
        maxY: shelterBaseY + PICNIC_SHELTER.height,
      });
    }
  }

  // 4. Interpretive signposts
  for (const sign of INTERPRETIVE_SIGNS) {
    const signBaseY = getTerrainHeight(sign.x, sign.z);
    colliders.push({
      id: sign.id,
      kind: 'sign',
      minX: sign.x - 0.55,
      maxX: sign.x + 0.55,
      minZ: sign.z - 0.4,
      maxZ: sign.z + 0.4,
      minY: signBaseY - 0.2,
      maxY: signBaseY + 1.55,
    });
  }

  cachedColliders = colliders;
  return cachedColliders.map((c) => ({ ...c }));
}

/**
 * Resolves a 2D circle at (x, z) with given radius against an axis-aligned bounding box.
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

  // Center is inside the box: push out along shortest axis
  if (distSq < 1e-10) {
    const penLeft = Math.abs(x - box.minX);
    const penRight = Math.abs(box.maxX - x);
    const penBack = Math.abs(z - box.minZ);
    const penFront = Math.abs(box.maxZ - z);
    const minPen = Math.min(penLeft, penRight, penBack, penFront);

    if (minPen === penLeft) {
      return { x: box.minX - radius, z, collided: true };
    }
    if (minPen === penRight) {
      return { x: box.maxX + radius, z, collided: true };
    }
    if (minPen === penBack) {
      return { x, z: box.minZ - radius, collided: true };
    }
    return { x, z: box.maxZ + radius, collided: true };
  }

  const dist = Math.sqrt(distSq);
  const push = radius - dist;
  return {
    x: x + (dx / dist) * push,
    z: z + (dz / dist) * push,
    collided: true,
  };
}

/**
 * Resolves horizontal player collision against world walkable bounds, river boundary,
 * and all vertically overlapping AABB colliders.
 */
export function resolvePlayerCollision(
  x,
  z,
  y,
  radius = 0.48,
  colliders = getAllColliders()
) {
  let px = x;
  let pz = z;
  let collided = false;

  const maxWalkZ = Math.min(WALKABLE_BOUNDS.maxZ, RIVER_WALK_MAX_Z);

  // Clamp to walkable bounds & keep out of deep river
  const clampedX0 = clamp(px, WALKABLE_BOUNDS.minX, WALKABLE_BOUNDS.maxX);
  const clampedZ0 = clamp(pz, WALKABLE_BOUNDS.minZ, maxWalkZ);
  if (clampedX0 !== px || clampedZ0 !== pz) {
    px = clampedX0;
    pz = clampedZ0;
    collided = true;
  }

  // Two passes stabilize corner contacts between adjacent AABBs
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const box = colliders[i];
      if (y < box.minY - 0.1 || y > box.maxY) {
        continue;
      }
      const res = resolveCircleAABB(px, pz, radius, box);
      if (res.collided) {
        px = res.x;
        pz = res.z;
        collided = true;
      }
    }
  }

  // Final bounds clamp after push-outs
  const clampedX1 = clamp(px, WALKABLE_BOUNDS.minX, WALKABLE_BOUNDS.maxX);
  const clampedZ1 = clamp(pz, WALKABLE_BOUNDS.minZ, maxWalkZ);
  if (clampedX1 !== px || clampedZ1 !== pz) {
    px = clampedX1;
    pz = clampedZ1;
    collided = true;
  }

  return { x: px, z: pz, collided };
}

/**
 * Finds the nearest historical info point within maxDist horizontally.
 */
export function getNearestInfoPoint(x, z, maxDist = 5.5) {
  let bestPoint = null;
  let bestDist = Infinity;

  for (let i = 0; i < INFO_POINTS.length; i++) {
    const point = INFO_POINTS[i];
    const dist = Math.hypot(point.x - x, point.z - z);
    if (dist <= maxDist && dist < bestDist) {
      bestDist = dist;
      bestPoint = point;
    }
  }

  if (!bestPoint) {
    return null;
  }

  return { point: bestPoint, distance: bestDist };
}

/**
 * Creates a stateful progress tracker for discovered historical info plaques.
 */
export function createInfoTracker(points = INFO_POINTS) {
  const validIds = new Set(points.map((p) => p.id));
  const collected = new Set();

  return {
    collect(id) {
      if (!validIds.has(id) || collected.has(id)) {
        return false;
      }
      collected.add(id);
      return true;
    },
    isCollected(id) {
      return collected.has(id);
    },
    getCollectedIds() {
      return Array.from(collected);
    },
    getProgress() {
      const total = points.length;
      const count = collected.size;
      return {
        collected: count,
        total,
        ratio: total > 0 ? count / total : 0,
        complete: total > 0 && count >= total,
      };
    },
    reset() {
      collected.clear();
    },
  };
}

/**
 * Returns the next sky preset id cycling through SKY_PRESETS.
 */
export function getNextSkyPreset(current) {
  const idx = SKY_PRESETS.indexOf(current);
  if (idx === -1) {
    return SKY_PRESETS[0];
  }
  return SKY_PRESETS[(idx + 1) % SKY_PRESETS.length];
}
