import * as THREE from 'three';
import {
  WORLD_BOUNDS,
  RIVER_WATER_Y,
  BRANCH_WATER_Y,
  KILNS,
  KILN_FACING_NORMAL,
  COOLING_SLABS,
  RETAINING_WALLS,
  PICNIC_SHELTER,
  INTERPRETIVE_SIGNS,
  SKY_PRESET_CONFIG,
  GEO_POLYLINES,
  GRAVEL_TURNAROUND_LOOP,
  CLIFF_STAIRCASE,
  BLUFF_OVERLOOK_TRAIL,
  LIDAR_CANOPY_TREES,
  getTerrainHeight,
  getTerrainNormal,
  getKilnBaseY,
  distanceToPolyline,
} from './site_math.js';

// ---------------------------------------------------------------------------
// Deterministic PRNG & helpers
// ---------------------------------------------------------------------------

function createRng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function setSRGB(texture) {
  if ('colorSpace' in texture && THREE.SRGBColorSpace) {
    texture.colorSpace = THREE.SRGBColorSpace;
  }
  return texture;
}

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// ---------------------------------------------------------------------------
// Procedural Canvas Textures
// ---------------------------------------------------------------------------

function createLimestoneTextures() {
  const size = 512;
  const colorCanvas = makeCanvas(size, size);
  const bumpCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rng = createRng(187101);

  // Dark mortar background
  cCtx.fillStyle = '#5c564b';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#282828';
  bCtx.fillRect(0, 0, size, size);

  const stonePalette = [
    [186, 174, 150], // warm Iowa dolomitic buff
    [168, 158, 138], // weathered limestone tan
    [152, 146, 132], // cool grey-buff dolomite
    [198, 184, 156], // pale sunlit ochre stone
    [142, 134, 118], // shadowed stone
    [160, 156, 132], // slight lichen tint
  ];

  // Coursed undressed rubble rows
  let y = 0;
  let rowIndex = 0;
  while (y < size) {
    const rowH = Math.round(24 + rng() * 18);
    const nextY = Math.min(size, y + rowH);
    const actualH = nextY - y;
    let x = -Math.round(rng() * 34);
    if (rowIndex % 2 === 1) x -= 22;

    while (x < size) {
      const w = Math.round(44 + rng() * 68);
      const mortar = 2 + Math.round(rng() * 2);
      const bx = x + mortar;
      const by = y + mortar;
      const bw = Math.max(8, w - mortar * 2);
      const bh = Math.max(6, actualH - mortar * 2);

      const base = stonePalette[Math.floor(rng() * stonePalette.length)];
      const jitter = (rng() - 0.5) * 18;
      const r = clamp(Math.round(base[0] + jitter), 70, 235);
      const g = clamp(Math.round(base[1] + jitter), 65, 225);
      const b = clamp(Math.round(base[2] + jitter), 55, 205);

      // Slightly irregular stone polygon
      const insetTL = rng() * 2.5;
      const insetTR = rng() * 2.5;
      const insetBR = rng() * 2.5;
      const insetBL = rng() * 2.5;

      cCtx.beginPath();
      cCtx.moveTo(bx + insetTL, by + rng() * 1.5);
      cCtx.lineTo(bx + bw - insetTR, by + rng() * 1.5);
      cCtx.lineTo(bx + bw - insetBR, by + bh - rng() * 1.5);
      cCtx.lineTo(bx + insetBL, by + bh - rng() * 1.5);
      cCtx.closePath();
      cCtx.fillStyle = `rgb(${r},${g},${b})`;
      cCtx.fill();

      // Subtle bevel highlight & underside shadow
      cCtx.fillStyle = 'rgba(255,250,235,0.12)';
      cCtx.fillRect(bx + 2, by + 1, Math.max(1, bw - 4), Math.min(4, bh * 0.25));
      cCtx.fillStyle = 'rgba(35,30,24,0.18)';
      cCtx.fillRect(bx + 2, by + bh - 4, Math.max(1, bw - 4), 3);

      // Subtle weathering / lichen speckles
      const specks = 6 + Math.floor(rng() * 8);
      for (let s = 0; s < specks; s++) {
        const sx = bx + rng() * bw;
        const sy = by + rng() * bh;
        const sr = 1 + rng() * 3.5;
        cCtx.fillStyle =
          rng() > 0.35 ? 'rgba(65,60,48,0.14)' : 'rgba(122,135,96,0.14)';
        cCtx.fillRect(sx, sy, sr, sr * 0.7);
      }

      // Bump height per block
      const bumpVal = Math.round(145 + rng() * 85);
      bCtx.fillStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
      bCtx.fillRect(bx + 1, by + 1, Math.max(2, bw - 2), Math.max(2, bh - 2));

      x += w;
    }

    y = nextY;
    rowIndex += 1;
  }

  // Soft vertical water-streak weathering across whole tile
  for (let i = 0; i < 45; i++) {
    const sx = rng() * size;
    const sw = 4 + rng() * 18;
    const grad = cCtx.createLinearGradient(sx, 0, sx, size);
    grad.addColorStop(0, 'rgba(55,52,44,0.08)');
    grad.addColorStop(0.5, 'rgba(42,40,34,0.03)');
    grad.addColorStop(1, 'rgba(65,68,50,0.09)');
    cCtx.fillStyle = grad;
    cCtx.fillRect(sx, 0, sw, size);
  }

  const map = setSRGB(new THREE.CanvasTexture(colorCanvas));
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 4;

  return { map, bumpMap };
}

function createFirebrickTextures() {
  const size = 256;
  const colorCanvas = makeCanvas(size, size);
  const bumpCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rng = createRng(187102);

  cCtx.fillStyle = '#3b2c24';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#242424';
  bCtx.fillRect(0, 0, size, size);

  const rows = 12;
  const cols = 4;
  const rowH = size / rows;
  const colW = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : colW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offset + 2;
      const by = r * rowH + 2;
      const bw = colW - 4;
      const bh = rowH - 4;

      const heatTint = rng();
      const red = Math.round(156 + heatTint * 48 + (rng() - 0.5) * 20);
      const grn = Math.round(66 + heatTint * 34 + (rng() - 0.5) * 14);
      const blu = Math.round(38 + heatTint * 18 + (rng() - 0.5) * 10);

      cCtx.fillStyle = `rgb(${clamp(red, 80, 220)},${clamp(grn, 35, 130)},${clamp(blu, 20, 85)})`;
      cCtx.fillRect(bx, by, bw, bh);

      // Soot smudge on select kiln-fired bricks
      if (rng() > 0.55) {
        cCtx.fillStyle = `rgba(25,18,14,${0.12 + rng() * 0.25})`;
        cCtx.fillRect(bx, by, bw, bh);
      }

      const bVal = Math.round(170 + rng() * 65);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(bx, by, bw, bh);
    }
  }

  const map = setSRGB(new THREE.CanvasTexture(colorCanvas));
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

function createRustedIronTextures() {
  const size = 512;
  const colorCanvas = makeCanvas(size, size);
  const bumpCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rng = createRng(187103);

  // Dark weathered iron base
  cCtx.fillStyle = '#3d332d';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);

  // Mottled iron oxide & rust patches
  for (let i = 0; i < 420; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = 10 + rng() * 44;
    const rustChoice = rng();
    let color;
    if (rustChoice < 0.45) {
      color = `rgba(128, 62, 34, ${0.14 + rng() * 0.22})`;
    } else if (rustChoice < 0.78) {
      color = `rgba(92, 48, 32, ${0.18 + rng() * 0.22})`;
    } else {
      color = `rgba(46, 44, 46, ${0.18 + rng() * 0.24})`;
    }
    const grad = cCtx.createRadialGradient(x, y, 2, x, y, rad);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = grad;
    cCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // Vertical rain-rust streaks
  for (let i = 0; i < 65; i++) {
    const sx = rng() * size;
    const sw = 2 + rng() * 8;
    const sh = 60 + rng() * 240;
    const sy = rng() * (size - sh * 0.5);
    cCtx.fillStyle =
      rng() > 0.4 ? 'rgba(138, 65, 30, 0.16)' : 'rgba(30, 26, 24, 0.18)';
    cCtx.fillRect(sx, sy, sw, sh);
  }

  // Sheet-iron horizontal & vertical plate seams + rivet rows
  const plateRows = 4;
  const plateCols = 4;
  for (let r = 0; r < plateRows; r++) {
    const y = Math.round((r / plateRows) * size);
    cCtx.fillStyle = 'rgba(20,16,14,0.55)';
    cCtx.fillRect(0, y, size, 4);
    bCtx.fillStyle = '#303030';
    bCtx.fillRect(0, y, size, 4);

    // Rivets along horizontal seam
    for (let rx = 8; rx < size; rx += 18) {
      cCtx.fillStyle = '#5a4336';
      cCtx.beginPath();
      cCtx.arc(rx, y + 9, 2.6, 0, Math.PI * 2);
      cCtx.fill();
      bCtx.fillStyle = '#e8e8e8';
      bCtx.beginPath();
      bCtx.arc(rx, y + 9, 2.8, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  for (let c = 0; c < plateCols; c++) {
    const x = Math.round((c / plateCols) * size);
    cCtx.fillStyle = 'rgba(20,16,14,0.45)';
    cCtx.fillRect(x, 0, 3, size);
    bCtx.fillStyle = '#383838';
    bCtx.fillRect(x, 0, 3, size);

    for (let ry = 10; ry < size; ry += 20) {
      cCtx.fillStyle = '#5a4336';
      cCtx.beginPath();
      cCtx.arc(x + 8, ry, 2.3, 0, Math.PI * 2);
      cCtx.fill();
      bCtx.fillStyle = '#e0e0e0';
      bCtx.beginPath();
      bCtx.arc(x + 8, ry, 2.5, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  // Dark soot band toward upper flue rim
  const sootGrad = cCtx.createLinearGradient(0, 0, 0, size * 0.28);
  sootGrad.addColorStop(0, 'rgba(18,16,15,0.65)');
  sootGrad.addColorStop(1, 'rgba(18,16,15,0)');
  cCtx.fillStyle = sootGrad;
  cCtx.fillRect(0, 0, size, size * 0.28);

  const map = setSRGB(new THREE.CanvasTexture(colorCanvas));
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

function createBarnwoodTexture() {
  const size = 256;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rng = createRng(187104);

  ctx.fillStyle = '#6c5a49';
  ctx.fillRect(0, 0, size, size);

  const planks = 6;
  const plankH = size / planks;
  for (let p = 0; p < planks; p++) {
    const py = p * plankH;
    const tone = (rng() - 0.5) * 24;
    const r = clamp(Math.round(118 + tone), 72, 155);
    const g = clamp(Math.round(99 + tone * 0.9), 62, 134);
    const b = clamp(Math.round(80 + tone * 0.8), 50, 112);

    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, py + 1, size, plankH - 2);

    // Fine woodgrain streaks
    for (let s = 0; s < 24; s++) {
      const gy = py + 2 + rng() * (plankH - 4);
      ctx.fillStyle =
        rng() > 0.45 ? 'rgba(42,32,24,0.16)' : 'rgba(185,172,152,0.12)';
      ctx.fillRect(0, gy, size, 1 + rng() * 1.4);
    }

    // Occasional knot
    if (rng() > 0.55) {
      ctx.fillStyle = 'rgba(46,34,24,0.38)';
      ctx.beginPath();
      ctx.ellipse(
        24 + rng() * (size - 48),
        py + plankH * 0.5,
        8 + rng() * 6,
        3.5 + rng() * 2,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // Seam shadow
    ctx.fillStyle = 'rgba(26,20,16,0.65)';
    ctx.fillRect(0, py, size, 2);
  }

  const map = setSRGB(new THREE.CanvasTexture(canvas));
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

function createShingleTexture() {
  const size = 256;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rng = createRng(187105);

  ctx.fillStyle = '#4e4138';
  ctx.fillRect(0, 0, size, size);

  const rows = 10;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    let x = -(r % 2) * 14;
    while (x < size) {
      const w = 22 + rng() * 16;
      const shade = (rng() - 0.5) * 26;
      const cr = clamp(Math.round(92 + shade), 56, 130);
      const cg = clamp(Math.round(77 + shade * 0.9), 46, 110);
      const cb = clamp(Math.round(64 + shade * 0.8), 38, 96);
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.fillRect(x + 1, r * rowH + 1, w - 2, rowH - 2);
      ctx.fillStyle = 'rgba(20,16,12,0.45)';
      ctx.fillRect(x, (r + 1) * rowH - 2, w, 2);
      x += w;
    }
  }

  const map = setSRGB(new THREE.CanvasTexture(canvas));
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);
  return map;
}

function createRoadTexture() {
  const w = 512;
  const h = 512;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const rng = createRng(187106);

  // Aged asphalt base
  ctx.fillStyle = '#383b40';
  ctx.fillRect(0, 0, w, h);

  // Subtle aggregate grain
  for (let i = 0; i < 6500; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const v = 42 + Math.floor(rng() * 44);
    ctx.fillStyle = `rgba(${v},${v},${v + 2},0.35)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Tire wear tracks along both lanes
  ctx.fillStyle = 'rgba(22,24,28,0.22)';
  ctx.fillRect(0, h * 0.22, w, h * 0.14);
  ctx.fillRect(0, h * 0.64, w, h * 0.14);

  // White edge lines (top & bottom of ribbon = north/south edges)
  ctx.fillStyle = 'rgba(228,228,220,0.75)';
  ctx.fillRect(0, h * 0.06, w, 8);
  ctx.fillRect(0, h * 0.94 - 8, w, 8);

  // Dashed yellow centerline (Old Highway 61 style)
  ctx.fillStyle = 'rgba(226,184,68,0.86)';
  for (let dx = 18; dx < w; dx += 128) {
    ctx.fillRect(dx, h * 0.5 - 5, 72, 10);
  }

  const map = setSRGB(new THREE.CanvasTexture(canvas));
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.repeat.set(16, 1);
  map.anisotropy = 4;
  return map;
}

function createGroundDetailTexture() {
  const size = 256;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rng = createRng(187107);

  ctx.fillStyle = '#dcdcdc';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3800; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const lum = 185 + Math.floor(rng() * 68);
    ctx.fillStyle = `rgba(${lum},${lum},${lum},0.35)`;
    ctx.fillRect(x, y, 2 + rng() * 3, 2 + rng() * 3);
  }

  const map = setSRGB(new THREE.CanvasTexture(canvas));
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(28, 30);
  return map;
}

function createSignPanelTexture(title, index) {
  const w = 512;
  const h = 320;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');

  // Cream parchment wayside panel background
  ctx.fillStyle = '#efe8d8';
  ctx.fillRect(0, 0, w, h);

  // National-park bronze header band
  ctx.fillStyle = '#2d3b2d';
  ctx.fillRect(0, 0, w, 74);
  ctx.fillStyle = '#c4933f';
  ctx.fillRect(0, 74, w, 6);

  // Header small label
  ctx.fillStyle = '#dfbe7a';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('HURSTVILLE LIME KILNS · JACKSON COUNTY, IOWA', 22, 27);

  // Main sign title (wrapped cleanly)
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px Georgia, serif';
  const words = title.split(' ');
  let line = '';
  let ty = 55;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > w - 44 && line) {
      ctx.fillText(line, 22, ty);
      line = words[i];
      ty += 22;
      break;
    }
    line = test;
  }
  if (line) ctx.fillText(line, 22, ty);

  // Illustrated kiln battery vignette on left side
  ctx.fillStyle = '#d7cdb8';
  ctx.fillRect(22, 100, 198, 178);
  ctx.strokeStyle = '#6c5c46';
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 100, 198, 178);

  // Sky & bluff silhouette inside illustration
  ctx.fillStyle = '#9bb8cc';
  ctx.fillRect(24, 102, 194, 110);
  ctx.fillStyle = '#5e7348';
  ctx.fillRect(24, 212, 194, 64);

  // Four little historic kiln silhouettes
  for (let k = 0; k < 4; k++) {
    const kx = 42 + k * 42;
    ctx.fillStyle = '#8b7f6b';
    ctx.beginPath();
    ctx.moveTo(kx, 224);
    ctx.lineTo(kx + 4, 162);
    ctx.lineTo(kx + 24, 162);
    ctx.lineTo(kx + 28, 224);
    ctx.closePath();
    ctx.fill();

    // Iron stack
    ctx.fillStyle = '#473d38';
    ctx.fillRect(kx + 9, 126, 10, 36);

    // Arched draw opening
    ctx.fillStyle = index === 1 ? '#d96226' : '#261e1a';
    ctx.beginPath();
    ctx.arc(kx + 14, 212, 5.5, Math.PI, 0);
    ctx.lineTo(kx + 19.5, 224);
    ctx.lineTo(kx + 8.5, 224);
    ctx.closePath();
    ctx.fill();

    // Wooden hopper on Kiln #2
    if (k === 1) {
      ctx.fillStyle = '#6c4d32';
      ctx.fillRect(kx + 3, 149, 22, 13);
    }
  }

  // Simulated interpretive copy paragraphs on right
  ctx.fillStyle = '#3b352c';
  ctx.font = 'bold 16px Georgia, serif';
  const subtitles = [
    'Founded 1871 · 1,000 Barrels / Day',
    'Continuous Draw · 1,700°F Calcination',
    'National Register of Historic Places (1979)',
  ];
  ctx.fillText(subtitles[index % subtitles.length], 238, 120);

  ctx.fillStyle = '#5c5448';
  for (let l = 0; l < 7; l++) {
    const lw = l === 6 ? 150 : 244 - ((l * 19) % 30);
    ctx.fillRect(238, 138 + l * 19, lw, 7);
  }

  ctx.fillStyle = '#7d6b4e';
  ctx.font = 'italic 13px sans-serif';
  ctx.fillText('Press [E] near nearby markers to inspect historical plaques', 22, 302);

  const map = setSRGB(new THREE.CanvasTexture(canvas));
  map.anisotropy = 4;
  return map;
}

function createSmokeTexture() {
  const size = 128;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, size, size);
  const puffs = [
    [64, 64, 52, 0.55],
    [48, 56, 34, 0.35],
    [80, 58, 32, 0.32],
    [62, 46, 30, 0.28],
    [58, 76, 32, 0.28],
  ];
  for (const [cx, cy, r, alpha] of puffs) {
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    grad.addColorStop(0, `rgba(235,232,226,${alpha})`);
    grad.addColorStop(0.55, `rgba(205,200,194,${alpha * 0.55})`);
    grad.addColorStop(1, 'rgba(180,176,170,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const map = setSRGB(new THREE.CanvasTexture(canvas));
  return map;
}

function createSparkTexture() {
  const size = 64;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 28);
  grad.addColorStop(0, 'rgba(255,250,210,1.0)');
  grad.addColorStop(0.32, 'rgba(255,154,48,0.92)');
  grad.addColorStop(0.7, 'rgba(220,64,12,0.35)');
  grad.addColorStop(1, 'rgba(220,40,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const map = setSRGB(new THREE.CanvasTexture(canvas));
  return map;
}

// ---------------------------------------------------------------------------
// Custom Tapered Stone Masonry Frustum Geometry (horizontal limestone UVs)
// ---------------------------------------------------------------------------

function createBatteredBoxGeometry(bottomW, bottomD, topW, topD, height, uvScale = 0.28) {
  const bw = bottomW * 0.5;
  const bd = bottomD * 0.5;
  const tw = topW * 0.5;
  const td = topD * 0.5;

  // 4 vertical-ish battered faces + top cap
  const faces = [
    // Front (+Z)
    [
      [-bw, 0, bd],
      [bw, 0, bd],
      [tw, height, td],
      [-tw, height, td],
    ],
    // Back (-Z)
    [
      [bw, 0, -bd],
      [-bw, 0, -bd],
      [-tw, height, -td],
      [tw, height, -td],
    ],
    // Right (+X)
    [
      [bw, 0, bd],
      [bw, 0, -bd],
      [tw, height, -td],
      [tw, height, td],
    ],
    // Left (-X)
    [
      [-bw, 0, -bd],
      [-bw, 0, bd],
      [-tw, height, td],
      [-tw, height, -td],
    ],
    // Top (+Y)
    [
      [-tw, height, td],
      [tw, height, td],
      [tw, height, -td],
      [-tw, height, -td],
    ],
  ];

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let f = 0; f < faces.length; f++) {
    const [p0, p1, p2, p3] = faces[f];
    const baseIdx = f * 4;
    positions.push(...p0, ...p1, ...p2, ...p3);

    if (f < 4) {
      const wBot = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]) * uvScale;
      const wTop = Math.hypot(p2[0] - p3[0], p2[2] - p3[2]) * uvScale;
      const uPad = (wBot - wTop) * 0.5;
      const vMax = height * uvScale;
      uvs.push(0, 0, wBot, 0, wBot - uPad, vMax, uPad, vMax);
    } else {
      const uW = topW * uvScale;
      const uD = topD * uvScale;
      uvs.push(0, 0, uW, 0, uW, uD, 0, uD);
    }

    indices.push(baseIdx, baseIdx + 1, baseIdx + 2, baseIdx, baseIdx + 2, baseIdx + 3);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

// ---------------------------------------------------------------------------
// Sky Dome Shader
// ---------------------------------------------------------------------------

function createSkyDome() {
  const skyGeo = new THREE.SphereGeometry(960, 44, 30);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(0x2665ad) },
      uHorizonColor: { value: new THREE.Color(0xcce3f5) },
      uBottomColor: { value: new THREE.Color(0x7f967a) },
      uSunDir: { value: new THREE.Vector3(-0.54, 0.72, 0.43).normalize() },
      uSunColor: { value: new THREE.Color(0xfff5e4) },
      uStarOpacity: { value: 0.0 },
      uCloudOpacity: { value: 0.42 },
      uTime: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uBottomColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uStarOpacity;
      uniform float uCloudOpacity;
      uniform float uTime;

      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2D(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          v += amp * noise2D(p);
          p *= 2.05;
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = dir.y;

        // Vertical sky gradient
        vec3 col;
        if (h >= 0.0) {
          float t = pow(clamp(h, 0.0, 1.0), 0.58);
          col = mix(uHorizonColor, uTopColor, t);
        } else {
          float t = pow(clamp(-h, 0.0, 1.0), 0.65);
          col = mix(uHorizonColor, uBottomColor, t);
        }

        // Sun / moon glow & disc
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float sunHalo = pow(sunDot, 10.0) * 0.34;
        float sunCore = smoothstep(0.9965, 0.9992, sunDot);
        col += uSunColor * (sunHalo + sunCore * 1.15) * smoothstep(-0.08, 0.05, h);

        // Soft drifting procedural cloud wisps
        if (h > 0.03 && uCloudOpacity > 0.01) {
          vec2 cloudUV = dir.xz / (h + 0.22) * 1.35 + vec2(uTime * 0.008, uTime * 0.003);
          float cVal = fbm(cloudUV);
          float cloudMask = smoothstep(0.46, 0.78, cVal) * smoothstep(0.03, 0.22, h);
          vec3 cloudTint = mix(uHorizonColor, vec3(1.0), 0.45);
          cloudTint = mix(cloudTint, uSunColor, sunHalo * 0.8);
          col = mix(col, cloudTint, cloudMask * uCloudOpacity);
        }

        // Procedural twinkling starfield at night / dusk
        if (uStarOpacity > 0.01 && h > 0.04) {
          vec2 starUV = dir.xz / (h + 0.35) * 95.0;
          vec2 cell = floor(starUV);
          vec2 f = fract(starUV) - 0.5;
          float rnd = hash21(cell);
          if (rnd > 0.972) {
            float d = length(f);
            float twinkle = 0.65 + 0.35 * sin(uTime * 2.2 + rnd * 120.0);
            float star = smoothstep(0.24, 0.02, d) * twinkle * smoothstep(0.04, 0.25, h);
            col += vec3(0.88, 0.93, 1.0) * star * uStarOpacity * 1.1;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(skyGeo, skyMat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, material: skyMat };
}

// ---------------------------------------------------------------------------
// Curvilinear Polyline Ribbon Builder (used for real OSM river, creek & roads)
// ---------------------------------------------------------------------------

function resamplePolyline(pts, spacing) {
  if (!pts || pts.length < 2) return pts || [];
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const segLen = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(1, Math.ceil(segLen / spacing));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      out.push([ax + (bx - ax) * t, az + (bz - az) * t]);
    }
  }
  return out;
}

function buildPolylineRibbonGeometry(pts, width, { spacing = 6, fixedY = null, yOffset = 0.06, uvRepeatMeters = 10, crossSteps = 2 } = {}) {
  const sampled = resamplePolyline(pts, spacing);
  const n = sampled.length;
  const cols = crossSteps + 1;
  const positions = new Float32Array(n * cols * 3);
  const uvs = new Float32Array(n * cols * 2);
  const indices = [];

  let accumDist = 0;
  for (let i = 0; i < n; i++) {
    const [cx, cz] = sampled[i];
    if (i > 0) {
      accumDist += Math.hypot(cx - sampled[i - 1][0], cz - sampled[i - 1][1]);
    }
    const prev = sampled[Math.max(0, i - 1)];
    const next = sampled[Math.min(n - 1, i + 1)];
    let tx = next[0] - prev[0];
    let tz = next[1] - prev[1];
    const tLen = Math.hypot(tx, tz) || 1;
    tx /= tLen;
    tz /= tLen;
    // Perpendicular right vector in XZ
    const rx = -tz;
    const rz = tx;

    for (let c = 0; c < cols; c++) {
      const frac = c / crossSteps; // 0..1 across width
      const off = (frac - 0.5) * width;
      const wx = cx + rx * off;
      const wz = cz + rz * off;
      const wy = fixedY !== null ? fixedY : getTerrainHeight(wx, wz) + yOffset;
      const vIdx = i * cols + c;
      positions[vIdx * 3] = wx;
      positions[vIdx * 3 + 1] = wy;
      positions[vIdx * 3 + 2] = wz;
      uvs[vIdx * 2] = accumDist / uvRepeatMeters;
      uvs[vIdx * 2 + 1] = frac;
    }

    if (i < n - 1) {
      for (let c = 0; c < crossSteps; c++) {
        const a = i * cols + c;
        const b = i * cols + c + 1;
        const d = (i + 1) * cols + c;
        const e = (i + 1) * cols + c + 1;
        indices.push(a, b, d, b, e, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------------------
// North Fork Maquoketa River & Hurstville Branch Animated Water
// ---------------------------------------------------------------------------

function createRiverWater() {
  const group = new THREE.Group();
  group.name = 'waterways';

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(-0.54, 0.72, 0.43).normalize() },
      uSunColor: { value: new THREE.Color(0xfff5e4) },
      uSkyColor: { value: new THREE.Color(0x8bc0f2) },
      uDeepColor: { value: new THREE.Color(0x1f4748) },
      uShallowColor: { value: new THREE.Color(0x3a645a) },
      uFogColor: { value: new THREE.Color(0xc5dceb) },
      uFogDensity: { value: 0.00145 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float wave =
          sin(pos.x * 0.28 + uTime * 1.25) * 0.035 +
          cos(pos.z * 0.34 - uTime * 0.95) * 0.025;
        pos.y += wave;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;

      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        vec2 p = vWorldPos.xz;
        float r1 = sin(p.x * 0.55 - uTime * 1.3 + p.y * 0.42);
        float r2 = cos(p.x * 1.15 - uTime * 1.9 - p.y * 0.95);
        float r3 = sin(p.x * 2.1 - uTime * 2.6 + p.y * 1.6);
        vec3 normal = normalize(vec3((r1 + r2 * 0.5) * 0.085, 1.0, (r2 - r3 * 0.5) * 0.085));

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.0);
        fresnel = clamp(0.16 + fresnel * 0.72, 0.0, 0.92);

        float edgeDist = min(vUv.y, 1.0 - vUv.y);
        vec3 baseWater = mix(uShallowColor, uDeepColor, smoothstep(0.05, 0.34, edgeDist));
        vec3 col = mix(baseWater, uSkyColor, fresnel * 0.7);

        vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(dot(normal, halfVec), 0.0), 72.0);
        col += uSunColor * spec * 0.9;

        float streak = smoothstep(0.84, 0.98, 0.5 + 0.5 * sin(vUv.x * 1.6 - uTime * 1.4 + sin(vUv.y * 12.0) * 1.6));
        col += vec3(0.12, 0.14, 0.13) * streak * 0.42;

        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        float alpha = smoothstep(0.0, 0.1, edgeDist) * 0.9;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  // 1. North Fork Maquoketa River following real OSM meander
  const riverGeo = buildPolylineRibbonGeometry(GEO_POLYLINES.northForkRiver, 38, {
    spacing: 8,
    fixedY: RIVER_WATER_Y,
    uvRepeatMeters: 16,
    crossSteps: 4,
  });
  const riverMesh = new THREE.Mesh(riverGeo, mat);
  riverMesh.receiveShadow = true;
  riverMesh.name = 'north-fork-maquoketa-river';
  group.add(riverMesh);

  // 2. Hurstville Branch creek winding north of the kilns into the river
  if (GEO_POLYLINES.hurstvilleBranchEast.length >= 2) {
    const branchGeo = buildPolylineRibbonGeometry(GEO_POLYLINES.hurstvilleBranchEast, 7.2, {
      spacing: 5,
      fixedY: BRANCH_WATER_Y,
      uvRepeatMeters: 8,
      crossSteps: 2,
    });
    const branchMesh = new THREE.Mesh(branchGeo, mat);
    branchMesh.name = 'hurstville-branch-creek';
    group.add(branchMesh);
  }

  return { mesh: group, material: mat };
}

// ---------------------------------------------------------------------------
// Dual-Resolution Real USGS 3DEP 1m LiDAR Terrain Mesh
// ---------------------------------------------------------------------------

function getPathFactor(x, z) {
  // Real gravel parking apron just WNW of the cooling-shed slabs
  const wideApron =
    smoothstep(-18, -14, x) *
    (1 - smoothstep(1, 5, x)) *
    smoothstep(-14, -9, z) *
    (1 - smoothstep(20, 26, z));

  // Real teardrop gravel turnaround loop with grassy island centered near (10.5, -34)
  const loopDist = distanceToPolyline(x, z, GRAVEL_TURNAROUND_LOOP);
  const islandMask = smoothstep(3.2, 5.2, Math.hypot(x - 10.5, z - -34.0));
  const loopGravel = (1 - smoothstep(2.6, 4.9, loopDist)) * islandMask;

  // Gravel forecourt walk connecting apron to the 4 concrete cooling-shed slabs
  let kilnApron = 0;
  for (let i = 0; i < COOLING_SLABS.length; i++) {
    const s = COOLING_SLABS[i];
    const d = Math.hypot(x - (s.x + KILN_FACING_NORMAL.x * 3.8), z - (s.z + KILN_FACING_NORMAL.z * 3.8));
    kilnApron = Math.max(kilnApron, 1 - smoothstep(3.2, 5.2, d));
  }

  // Dirt/crushed-stone bluff rim trail & north cliff stairway approach
  const trailDist = distanceToPolyline(x, z, BLUFF_OVERLOOK_TRAIL);
  const bluffTrail = (1 - smoothstep(1.1, 2.3, trailDist)) * 0.72;

  return clamp(Math.max(wideApron, loopGravel, kilnApron, bluffTrail), 0, 1);
}

function buildTerrainPatch({ minX, maxX, minZ, maxZ, segX, segZ, cutout = null, yBias = 0 }, groundDetailMap) {
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const centerX = (minX + maxX) * 0.5;
  const centerZ = (minZ + maxZ) * 0.5;

  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const cGrassA = new THREE.Color(0x497236);
  const cGrassB = new THREE.Color(0x5f8542);
  const cForestFloor = new THREE.Color(0x3a542c);
  const cMarsh = new THREE.Color(0x47613a);
  const cGravel = new THREE.Color(0xbcb09a);
  const cRoad = new THREE.Color(0x42464c);
  const cDolomiteLight = new THREE.Color(0xbdb39a);
  const cDolomiteMid = new THREE.Color(0x968c76);
  const cDolomiteDark = new THREE.Color(0x635d4e);
  const cQuarryFace = new THREE.Color(0xc7bda4);
  const cRiverSand = new THREE.Color(0x7c715c);
  const cRiverBed = new THREE.Color(0x35372f);
  const tmpColor = new THREE.Color();
  const workColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i) + centerX;
    const wz = pos.getZ(i) + centerZ;
    const wy = getTerrainHeight(wx, wz) + yBias;
    pos.setXYZ(i, wx, wy, wz);

    // Base mottled Midwestern valley grass
    const grassWave =
      0.5 + 0.5 * Math.sin(wx * 0.09 + wz * 0.07) * Math.cos(wx * 0.05 - wz * 0.11);
    tmpColor.copy(cGrassA).lerp(cGrassB, grassWave);

    // Wooded upland & bluff forest floor shading
    const uplandT = smoothstep(4.5, 14.0, wy);
    tmpColor.lerp(cForestFloor, uplandT * 0.54);

    // Marshy floodplain tint along Hurstville Branch & west of US-61
    if ((wz < -78 && wz > -245 && wx > -80 && wx < 260 && wy < 0.8) || (wx < -125 && wy < 1.2)) {
      const marshT = smoothstep(1.2, -1.6, wy);
      tmpColor.lerp(cMarsh, marshT * 0.65);
    }

    // Crushed limestone gravel apron, teardrop turnaround & bluff trail
    const pathT = getPathFactor(wx, wz);
    if (pathT > 0.001) {
      tmpColor.lerp(cGravel, pathT * 0.92);
    }

    // Real sheer Silurian Hopkinton/Scotch Grove dolomite cliffs (22-25 ft kiln cliff,
    // 80 ft First Quarry horseshoe cliff, and 140 ft eastern Quarry Bluff across the river)
    const n = getTerrainNormal(wx, wz);
    const slopeRockT = smoothstep(0.87, 0.62, n.y) * smoothstep(1.2, 4.2, wy);
    if (slopeRockT > 0.001) {
      // Multi-frequency horizontal geological bedding planes & crevice bands
      const strataA = 0.5 + 0.5 * Math.sin(wy * 2.9 + wx * 0.04 + wz * 0.04);
      const strataB = 0.5 + 0.5 * Math.sin(wy * 7.4 - wx * 0.09 + wz * 0.07);
      const jointing = 0.5 + 0.5 * Math.cos(wx * 0.45 + wz * 0.42);
      const isQuarryCliff = (wx > 85 && wx < 185 && wz > -70 && wz < 55) || wx > 420;
      workColor
        .copy(cDolomiteDark)
        .lerp(cDolomiteMid, 0.35 + strataA * 0.65)
        .lerp(isQuarryCliff ? cQuarryFace : cDolomiteLight, strataB * 0.48 * (0.65 + 0.35 * jointing));
      tmpColor.lerp(workColor, slopeRockT * (1 - pathT * 0.6));
    }

    // Road shoulders & asphalt base blending under draped OSM road ribbons
    const hwyDist = Math.min(
      distanceToPolyline(wx, wz, GEO_POLYLINES.us61Northbound),
      distanceToPolyline(wx, wz, GEO_POLYLINES.us61Southbound)
    );
    const rdDist = distanceToPolyline(wx, wz, GEO_POLYLINES.hurstvilleRoad);
    if (hwyDist < 7.8) {
      tmpColor.lerp(cGravel, (1 - smoothstep(4.6, 7.8, hwyDist)) * 0.8);
      tmpColor.lerp(cRoad, 1 - smoothstep(3.8, 4.9, hwyDist));
    }
    if (rdDist < 6.2) {
      tmpColor.lerp(cGravel, (1 - smoothstep(3.4, 6.2, rdDist)) * 0.75);
      tmpColor.lerp(cRoad, 1 - smoothstep(2.8, 3.8, rdDist));
    }

    // North Fork Maquoketa River banks & bed
    if (wx > 165) {
      const rDist = distanceToPolyline(wx, wz, GEO_POLYLINES.northForkRiver);
      if (rDist < 28) {
        const bankT = 1 - smoothstep(14, 28, rDist);
        const bedT = 1 - smoothstep(8, 18, rDist);
        tmpColor.lerp(cRiverSand, bankT * 0.78);
        tmpColor.lerp(cRiverBed, bedT * 0.88);
      }
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  // Cutout inner overlap so adjacent LOD tiers never z-fight
  if (cutout && geo.index) {
    const oldIdx = geo.index.array;
    const filtered = [];
    for (let i = 0; i < oldIdx.length; i += 3) {
      const a = oldIdx[i];
      const b = oldIdx[i + 1];
      const c = oldIdx[i + 2];
      const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3;
      const cz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
      if (cx > cutout.minX && cx < cutout.maxX && cz > cutout.minZ && cz < cutout.maxZ) {
        continue;
      }
      filtered.push(a, b, c);
    }
    geo.setIndex(filtered);
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: groundDetailMap,
    roughness: 0.94,
    metalness: 0.02,
  });

  // World-space triplanar-style rock strata detail on steep cliffs so vertical faces stay razor sharp
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vTerrainWorldPos;
        varying vec3 vTerrainWorldNormal;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vTerrainWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vTerrainWorldPos;
        varying vec3 vTerrainWorldNormal;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float cliffSlope = smoothstep(0.84, 0.56, vTerrainWorldNormal.y);
        if (cliffSlope > 0.01) {
          float bed1 = sin(vTerrainWorldPos.y * 4.8 + sin((vTerrainWorldPos.x + vTerrainWorldPos.z) * 0.18) * 0.9);
          float bed2 = sin(vTerrainWorldPos.y * 12.5 + (vTerrainWorldPos.x - vTerrainWorldPos.z) * 0.22);
          float crack = smoothstep(0.82, 0.98, abs(bed1)) * 0.16;
          float shade = 1.0 + bed1 * 0.09 + bed2 * 0.05 - crack;
          diffuseColor.rgb *= mix(1.0, shade, cliffSlope);
        }`
      );
  };

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function createTerrain(groundDetailMap) {
  const terrainGroup = new THREE.Group();
  terrainGroup.name = 'terrain';

  // Tier 0: Native ~1.05 m high-density mesh over the 4 kilns, cooling slabs,
  // 22-25 ft kiln cliff, north staircase, First Quarry hollow, and 748.6 ft First Quarry Cliff!
  const cliffCore = buildTerrainPatch(
    {
      minX: -45,
      maxX: 165,
      minZ: -85,
      maxZ: 85,
      segX: 200,
      segZ: 160,
    },
    groundDetailMap
  );
  cliffCore.name = 'terrain-tier0-1m-cliff';
  terrainGroup.add(cliffCore);

  // Tier 1: ~3.0 m mid-park & highway mesh covering curved Hurstville Rd, 4-lane US-61, & Hurstville Branch
  const midPark = buildTerrainPatch(
    {
      minX: -135,
      maxX: 225,
      minZ: -165,
      maxZ: 165,
      segX: 120,
      segZ: 110,
      cutout: { minX: -40, maxX: 160, minZ: -80, maxZ: 80 },
      yBias: -0.05,
    },
    groundDetailMap
  );
  midPark.name = 'terrain-tier1-3m-park';
  terrainGroup.add(midPark);

  // Tier 2: Wide 900 m x 750 m valley mesh out to North Fork Maquoketa River & 785 ft eastern Quarry Bluff
  const outer = buildTerrainPatch(
    {
      minX: WORLD_BOUNDS.minX,
      maxX: WORLD_BOUNDS.maxX,
      minZ: WORLD_BOUNDS.minZ,
      maxZ: WORLD_BOUNDS.maxZ,
      segX: 136,
      segZ: 114,
      cutout: { minX: -128, maxX: 218, minZ: -158, maxZ: 158 },
      yBias: -0.10,
    },
    groundDetailMap
  );
  outer.name = 'terrain-tier2-9m-valley';
  terrainGroup.add(outer);

  return terrainGroup;
}

// ---------------------------------------------------------------------------
// Historic Draw Kiln Builder (4 Kilns + Kiln #2 Wooden Hopper + Operating FX)
// ---------------------------------------------------------------------------

function createArchedPortal({
  width,
  height,
  depth,
  brickMat,
  darkInteriorMat,
  ironMat,
  stoneMat,
  isFrontDraw,
}) {
  const portal = new THREE.Group();
  const archRadius = width * 0.5;
  const jambHeight = Math.max(0.45, height - archRadius);

  // Dark recessed interior box & vaulted ceiling
  const cavityBox = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.96, jambHeight, depth),
    darkInteriorMat
  );
  cavityBox.position.set(0, jambHeight * 0.5, -depth * 0.5 + 0.05);
  portal.add(cavityBox);

  const cavityArch = new THREE.Mesh(
    new THREE.CylinderGeometry(
      archRadius * 0.96,
      archRadius * 0.96,
      depth,
      16,
      1,
      false,
      Math.PI * 0.5,
      Math.PI
    ),
    darkInteriorMat
  );
  cavityArch.rotation.x = Math.PI * 0.5;
  cavityArch.position.set(0, jambHeight, -depth * 0.5 + 0.05);
  portal.add(cavityArch);

  // Firebrick side jamb piers
  const jambW = 0.28;
  const jambD = 0.42;
  const jambGeo = new THREE.BoxGeometry(jambW, jambHeight, jambD);
  for (const side of [-1, 1]) {
    const jamb = new THREE.Mesh(jambGeo, brickMat);
    jamb.position.set(side * (archRadius + jambW * 0.42), jambHeight * 0.5, 0.06);
    jamb.castShadow = true;
    jamb.receiveShadow = true;
    portal.add(jamb);
  }

  // Semicircular firebrick voussoir ring (11 radial wedge bricks)
  const voussoirCount = 11;
  const ringR = archRadius + 0.14;
  const voussoirGeo = new THREE.BoxGeometry(0.24, 0.34, 0.44);
  for (let i = 0; i < voussoirCount; i++) {
    const angle = (i / (voussoirCount - 1)) * Math.PI;
    const vx = Math.cos(angle) * ringR;
    const vy = jambHeight + Math.sin(angle) * ringR;
    const brick = new THREE.Mesh(voussoirGeo, brickMat);
    brick.position.set(vx, vy, 0.08);
    brick.rotation.z = angle - Math.PI * 0.5;
    brick.castShadow = true;
    brick.receiveShadow = true;
    portal.add(brick);
  }

  // Stone hearth threshold / sill
  const sill = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.85, 0.18, 0.72),
    stoneMat
  );
  sill.position.set(0, 0.06, 0.18);
  sill.receiveShadow = true;
  portal.add(sill);

  // Cast-iron draw chute / firebox frame details
  if (isFrontDraw) {
    // Iron draw-bar lintel & hanging discharge chute grates inside
    const lintel = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.94, 0.12, 0.18),
      ironMat
    );
    lintel.position.set(0, jambHeight * 0.82, -0.18);
    portal.add(lintel);

    const barGeo = new THREE.CylinderGeometry(0.025, 0.025, jambHeight * 0.85, 6);
    for (let b = -2; b <= 2; b++) {
      const bar = new THREE.Mesh(barGeo, ironMat);
      bar.position.set(b * 0.22, jambHeight * 0.44, -0.32);
      portal.add(bar);
    }
  } else {
    // Side firebox iron door frame + half-open iron stoker hatch
    const frameTop = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.92, 0.1, 0.14),
      ironMat
    );
    frameTop.position.set(0, jambHeight * 0.9, -0.05);
    portal.add(frameTop);

    const door = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.46, jambHeight * 0.86, 0.07),
      ironMat
    );
    door.position.set(-width * 0.36, jambHeight * 0.46, 0.14);
    door.rotation.y = -0.82;
    door.castShadow = true;
    portal.add(door);
  }

  return portal;
}

function buildKiln(kiln, assets) {
  const {
    limestoneMat,
    capStoneMat,
    firebrickMat,
    rustedIronMat,
    darkIronMat,
    barnwoodMat,
    darkInteriorMat,
    smokeTexture,
    sparkTexture,
  } = assets;

  const root = new THREE.Group();
  const baseY = getKilnBaseY(kiln);
  root.position.set(kiln.x, baseY, kiln.z);
  root.rotation.y = kiln.rotationY || 0;
  root.name = kiln.id;

  const baseW = kiln.baseWidth;
  const baseD = kiln.baseDepth;
  const stoneH = kiln.stoneHeight;
  const topW = baseW * 0.81;
  const topD = baseD * 0.81;
  const stackH = kiln.stackHeight;

  // 1. Deep sub-grade foundation plinth so no gap ever shows on sloped real LiDAR terrain
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(baseW + 0.24, 2.4, baseD + 0.24),
    capStoneMat
  );
  plinth.position.y = -1.15;
  plinth.receiveShadow = true;
  root.add(plinth);

  // 2. Battered tapered undressed limestone shaft (24 ft high / 16 ft base)
  const shaftGeo = createBatteredBoxGeometry(baseW, baseD, topW, topD, stoneH, 0.27);
  const shaft = new THREE.Mesh(shaftGeo, limestoneMat);
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  root.add(shaft);

  // 3. Alternating 3D corner quoin stones along all 4 battered edges
  const quoinCount = 11;
  for (let q = 0; q < quoinCount; q++) {
    const t = (q + 0.5) / quoinCount;
    const qy = t * (stoneH - 0.35) + 0.18;
    const halfX = (baseW * (1 - t) + topW * t) * 0.5;
    const halfZ = (baseD * (1 - t) + topD * t) * 0.5;
    const longX = q % 2 === 0;
    const qw = longX ? 0.62 : 0.38;
    const qd = longX ? 0.38 : 0.62;
    const qh = 0.44;
    const qGeo = new THREE.BoxGeometry(qw, qh, qd);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const quoin = new THREE.Mesh(qGeo, capStoneMat);
        quoin.position.set(
          sx * (halfX - qw * 0.38),
          qy,
          sz * (halfZ - qd * 0.38)
        );
        quoin.castShadow = true;
        quoin.receiveShadow = true;
        root.add(quoin);
      }
    }
  }

  // 4. Overhanging stone cornice cap ledge & masonry throat collar
  const capCornice = new THREE.Mesh(
    new THREE.BoxGeometry(topW + 0.28, 0.28, topD + 0.28),
    capStoneMat
  );
  capCornice.position.y = stoneH + 0.1;
  capCornice.castShadow = true;
  capCornice.receiveShadow = true;
  root.add(capCornice);

  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(1.22, 1.48, 0.55, 16),
    capStoneMat
  );
  collar.position.y = stoneH + 0.45;
  collar.castShadow = true;
  collar.receiveShadow = true;
  root.add(collar);

  // 5. Authentic Hurstville double horizontal weathered-timber buckstays & wrought-iron tie rods
  const nutGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  const rodGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.0, 6);
  const tieHeights = [3.65, 5.65];
  for (const ty of tieHeights) {
    const t = ty / stoneH;
    const faceW = baseW * (1 - t) + topW * t;
    const halfFace = faceW * 0.5;
    const beamLen = faceW + 0.55;

    // Front horizontal timber buckstay beam (+Z)
    const frontBeam = new THREE.Mesh(new THREE.BoxGeometry(beamLen, 0.24, 0.22), barnwoodMat);
    frontBeam.position.set(0, ty, halfFace + 0.09);
    frontBeam.castShadow = true;
    frontBeam.receiveShadow = true;
    root.add(frontBeam);

    // Side horizontal timber buckstay beams (-X and +X)
    for (const side of [-1, 1]) {
      const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, beamLen), barnwoodMat);
      sideBeam.position.set(side * (halfFace + 0.09), ty, 0);
      sideBeam.castShadow = true;
      sideBeam.receiveShadow = true;
      root.add(sideBeam);

      // Corner iron tie-rod clamp plates & protruding tension rods
      const nut = new THREE.Mesh(nutGeo, darkIronMat);
      nut.position.set(side * (halfFace + 0.18), ty, halfFace + 0.18);
      root.add(nut);

      const rodX = new THREE.Mesh(rodGeo, darkIronMat);
      rodX.rotation.z = Math.PI * 0.5;
      rodX.scale.set(1, beamLen + 0.15, 1);
      rodX.position.set(0, ty + 0.15, halfFace + 0.12);
      root.add(rodX);
    }
  }

  // 6. Deep Arched Front Draw Opening (+Z)
  const frontZAtArch = (baseD * 0.86 + topD * 0.14) * 0.5;
  const frontPortal = createArchedPortal({
    width: 1.52,
    height: 2.25,
    depth: 1.15,
    brickMat: firebrickMat,
    darkInteriorMat,
    ironMat: darkIronMat,
    stoneMat: capStoneMat,
    isFrontDraw: true,
  });
  frontPortal.position.set(0, 0, frontZAtArch);
  root.add(frontPortal);

  // 7. Compact Lower Side Firebox Portals (-X and +X faces)
  const sideY = 1.05;
  const sideT = sideY / stoneH;
  const sideXAtArch = (baseW * (1 - sideT) + topW * sideT) * 0.5;

  const leftFirebox = createArchedPortal({
    width: 0.96,
    height: 1.25,
    depth: 0.85,
    brickMat: firebrickMat,
    darkInteriorMat,
    ironMat: darkIronMat,
    stoneMat: capStoneMat,
    isFrontDraw: false,
  });
  leftFirebox.position.set(-sideXAtArch, sideY, 0.45);
  leftFirebox.rotation.y = -Math.PI * 0.5;
  root.add(leftFirebox);

  const rightFirebox = createArchedPortal({
    width: 0.96,
    height: 1.25,
    depth: 0.85,
    brickMat: firebrickMat,
    darkInteriorMat,
    ironMat: darkIronMat,
    stoneMat: capStoneMat,
    isFrontDraw: false,
  });
  rightFirebox.position.set(sideXAtArch, sideY, 0.45);
  rightFirebox.rotation.y = Math.PI * 0.5;
  root.add(rightFirebox);

  // 8. Authentic Wide Riveted Cylindrical Sheet-Iron Stack (~2.45 m dia x 3.4 m tall)
  const stackBaseY = stoneH + 0.18;
  const stackTopR = 1.18;
  const stackBotR = 1.26;
  const stackOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(stackTopR, stackBotR, stackH, 28, 1, true),
    rustedIronMat
  );
  stackOuter.position.y = stackBaseY + stackH * 0.5;
  stackOuter.castShadow = true;
  stackOuter.receiveShadow = true;
  root.add(stackOuter);

  // Dark inner flue wall
  const stackInner = new THREE.Mesh(
    new THREE.CylinderGeometry(stackTopR - 0.04, stackBotR - 0.04, stackH - 0.04, 24, 1, true),
    darkInteriorMat
  );
  stackInner.material = darkInteriorMat.clone();
  stackInner.material.side = THREE.BackSide;
  stackInner.position.y = stackBaseY + stackH * 0.5;
  root.add(stackInner);

  // Top rolled iron lip ring & riveted horizontal seam bands
  const rimTorus = new THREE.Mesh(
    new THREE.TorusGeometry(stackTopR, 0.055, 8, 28),
    darkIronMat
  );
  rimTorus.rotation.x = Math.PI * 0.5;
  rimTorus.position.y = stackBaseY + stackH;
  root.add(rimTorus);

  for (let band = 0; band < 3; band++) {
    const bt = (band + 0.5) / 3;
    const br = stackBotR * (1 - bt) + stackTopR * bt + 0.02;
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(br, br, 0.09, 28),
      darkIronMat
    );
    ring.position.y = stackBaseY + bt * stackH;
    root.add(ring);
  }

  // 9. Kiln #2 Wooden Hopper Remnant & Timber Tramway Stubs
  if (kiln.hasWoodenHopper) {
    const hopperGroup = new THREE.Group();
    hopperGroup.position.y = stoneH + 0.24;

    const hw = 3.7;
    const hh = 2.05;
    const postGeo = new THREE.BoxGeometry(0.22, hh, 0.22);

    // 4 stout corner timber posts + 4 mid-side crib posts
    const postCoords = [
      [-hw * 0.5, -hw * 0.5],
      [hw * 0.5, -hw * 0.5],
      [-hw * 0.5, hw * 0.5],
      [hw * 0.5, hw * 0.5],
      [0, -hw * 0.5],
      [0, hw * 0.5],
      [-hw * 0.5, 0],
      [hw * 0.5, 0],
    ];
    for (const [px, pz] of postCoords) {
      const post = new THREE.Mesh(postGeo, barnwoodMat);
      post.position.set(px, hh * 0.5, pz);
      post.castShadow = true;
      post.receiveShadow = true;
      hopperGroup.add(post);
    }

    // Horizontal top & mid timber girts
    const girtXGeo = new THREE.BoxGeometry(hw + 0.24, 0.18, 0.2);
    const girtZGeo = new THREE.BoxGeometry(0.2, 0.18, hw + 0.24);
    for (const gy of [0.16, 1.05, hh - 0.08]) {
      for (const s of [-1, 1]) {
        const gx = new THREE.Mesh(girtXGeo, barnwoodMat);
        gx.position.set(0, gy, s * hw * 0.5);
        gx.castShadow = true;
        hopperGroup.add(gx);

        const gz = new THREE.Mesh(girtZGeo, barnwoodMat);
        gz.position.set(s * hw * 0.5, gy, 0);
        gz.castShadow = true;
        hopperGroup.add(gz);
      }
    }

    // Slanted wooden hopper chute planks sloping inward toward stack base
    const plankCount = 5;
    for (let side = 0; side < 4; side++) {
      const wallGroup = new THREE.Group();
      wallGroup.rotation.y = (side * Math.PI) * 0.5;
      for (let p = 0; p < plankCount; p++) {
        // Leave a weathered gap on one upper-front board for historic remnant authenticity
        if (side === 0 && p === plankCount - 1) continue;
        const pt = (p + 0.5) / plankCount;
        const plankLen = hw * (0.72 + pt * 0.26);
        const plank = new THREE.Mesh(
          new THREE.BoxGeometry(plankLen, 0.3, 0.08),
          barnwoodMat
        );
        const distOut = 1.18 + pt * 0.62;
        plank.position.set(0, 0.28 + pt * 1.65, distOut);
        plank.rotation.x = 0.34;
        plank.castShadow = true;
        plank.receiveShadow = true;
        wallGroup.add(plank);
      }
      hopperGroup.add(wallGroup);
    }

    // Diagonal timber knee braces
    const braceGeo = new THREE.BoxGeometry(0.14, 1.25, 0.14);
    for (const sx of [-1, 1]) {
      const brace = new THREE.Mesh(braceGeo, barnwoodMat);
      brace.position.set(sx * (hw * 0.35), 1.38, hw * 0.5);
      brace.rotation.z = sx * 0.62;
      hopperGroup.add(brace);
    }

    // Weathered timber tramway trestle stubs reaching back (-Z) toward the bluff
    const stringerGeo = new THREE.BoxGeometry(0.24, 0.28, 5.2);
    for (const sx of [-0.78, 0.78]) {
      const stringer = new THREE.Mesh(stringerGeo, barnwoodMat);
      stringer.position.set(sx, hh - 0.12, -hw * 0.5 - 2.3);
      stringer.castShadow = true;
      hopperGroup.add(stringer);

      // Narrow-gauge iron rail atop stringer
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.07, 5.0),
        darkIronMat
      );
      rail.position.set(sx, hh + 0.05, -hw * 0.5 - 2.25);
      hopperGroup.add(rail);
    }

    // Wooden tramway crossties
    const tieGeo = new THREE.BoxGeometry(2.15, 0.12, 0.18);
    for (let t = 0; t < 7; t++) {
      const tie = new THREE.Mesh(tieGeo, barnwoodMat);
      tie.position.set(0, hh - 0.02, -hw * 0.5 - 0.45 - t * 0.68);
      tie.castShadow = true;
      hopperGroup.add(tie);
    }

    // Support bents under the tramway stub
    const bentPostGeo = new THREE.BoxGeometry(0.22, 3.6, 0.22);
    for (const sx of [-0.82, 0.82]) {
      const bent = new THREE.Mesh(bentPostGeo, barnwoodMat);
      bent.position.set(sx, hh - 1.95, -hw * 0.5 - 3.3);
      bent.castShadow = true;
      hopperGroup.add(bent);
    }

    root.add(hopperGroup);
  }

  // 10. Operating Mode Overlay (glowing embers, pulsing firelight, smoke & sparks)
  const operatingGroup = new THREE.Group();
  operatingGroup.visible = false;
  root.add(operatingGroup);

  const emberMat = new THREE.MeshStandardMaterial({
    color: 0x3b1206,
    emissive: new THREE.Color(0xff5a12),
    emissiveIntensity: 3.2,
    roughness: 0.85,
    metalness: 0.05,
  });

  const innerGlowMat = new THREE.MeshBasicMaterial({
    color: 0xff8a2b,
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Glowing ember mound inside front draw arch
  const frontEmber = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.62, 1),
    emberMat
  );
  frontEmber.scale.set(1.15, 0.52, 0.85);
  frontEmber.position.set(0, 0.34, frontZAtArch - 0.35);
  operatingGroup.add(frontEmber);

  const frontGlowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.36, 1.78),
    innerGlowMat
  );
  frontGlowPlane.position.set(0, 1.05, frontZAtArch - 0.24);
  operatingGroup.add(frontGlowPlane);

  // Glowing ember beds & warm inner glow in left & right side fireboxes
  const sideEmberGeo = new THREE.DodecahedronGeometry(0.42, 1);
  const sideGlowGeo = new THREE.PlaneGeometry(0.96, 1.18);

  const leftEmber = new THREE.Mesh(sideEmberGeo, emberMat);
  leftEmber.scale.set(0.75, 0.55, 1.1);
  leftEmber.position.set(-sideXAtArch + 0.24, sideY + 0.28, 0.35);
  operatingGroup.add(leftEmber);

  const leftGlowPlane = new THREE.Mesh(sideGlowGeo, innerGlowMat);
  leftGlowPlane.rotation.y = -Math.PI * 0.5;
  leftGlowPlane.position.set(-sideXAtArch + 0.14, sideY + 0.72, 0.35);
  operatingGroup.add(leftGlowPlane);

  const rightEmber = new THREE.Mesh(sideEmberGeo, emberMat);
  rightEmber.scale.set(0.75, 0.55, 1.1);
  rightEmber.position.set(sideXAtArch - 0.24, sideY + 0.28, 0.35);
  operatingGroup.add(rightEmber);

  const rightGlowPlane = new THREE.Mesh(sideGlowGeo, innerGlowMat);
  rightGlowPlane.rotation.y = Math.PI * 0.5;
  rightGlowPlane.position.set(sideXAtArch - 0.14, sideY + 0.72, 0.35);
  operatingGroup.add(rightGlowPlane);

  // Warm stack-top heat glow inside open flue rim
  const stackGlow = new THREE.Mesh(
    new THREE.CircleGeometry(0.76, 16),
    innerGlowMat
  );
  stackGlow.rotation.x = -Math.PI * 0.5;
  stackGlow.position.y = stackBaseY + stackH - 0.14;
  operatingGroup.add(stackGlow);

  // Dynamic flickering firebox PointLight (front draw arch)
  const fireLight = new THREE.PointLight(0xff7224, 0, 14, 1.65);
  fireLight.position.set(0, 1.25, frontZAtArch + 0.55);
  operatingGroup.add(fireLight);

  // Animated Smoke Puff Sprite Pool rising from stack top
  const stackTopLocalY = stackBaseY + stackH;
  const smokeParticles = [];
  const smokeCount = 12;
  const rng = createRng(187150 + kiln.index * 97);

  for (let i = 0; i < smokeCount; i++) {
    const smMat = new THREE.SpriteMaterial({
      map: smokeTexture,
      color: new THREE.Color(0xc8c2b8),
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(smMat);
    operatingGroup.add(sprite);
    smokeParticles.push({
      sprite,
      age: (i / smokeCount) * 7.5,
      lifetime: 6.2 + rng() * 2.4,
      driftX: 0.45 + rng() * 0.45,
      driftZ: 0.18 + (rng() - 0.5) * 0.35,
      riseSpeed: 1.25 + rng() * 0.45,
      baseScale: 1.15 + rng() * 0.55,
      phase: rng() * Math.PI * 2,
    });
  }

  // Animated Drifting Spark Ember Pool rising from stack top
  const sparkParticles = [];
  const sparkCount = 9;
  for (let i = 0; i < sparkCount; i++) {
    const spMat = new THREE.SpriteMaterial({
      map: sparkTexture,
      color: new THREE.Color(0xffb454),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(spMat);
    operatingGroup.add(sprite);
    sparkParticles.push({
      sprite,
      age: (i / sparkCount) * 3.2,
      lifetime: 2.2 + rng() * 1.4,
      swirlRadius: 0.25 + rng() * 0.55,
      swirlSpeed: 2.0 + rng() * 2.4,
      riseSpeed: 2.1 + rng() * 1.1,
      driftX: 0.3 + rng() * 0.35,
      phase: rng() * Math.PI * 2,
    });
  }

  return {
    kiln,
    root,
    baseY,
    stackTopY: baseY + stackTopLocalY,
    stackTopLocalY,
    operatingGroup,
    emberMat,
    innerGlowMat,
    fireLight,
    smokeParticles,
    sparkParticles,
    phaseOffset: kiln.index * 1.73,
  };
}

// ---------------------------------------------------------------------------
// Retaining Walls, Bluff Rock Outcrops & Quarry Cliff Ledges
// ---------------------------------------------------------------------------

function createChainLinkTexture() {
  const canvas = makeCanvas(128, 128);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(205, 212, 218, 0.85)';
  ctx.lineWidth = 2.2;
  const step = 16;
  for (let i = -128; i <= 256; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i + 128, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  setSRGB(tex);
  return tex;
}

function buildRetainingWallsAndRocks(limestoneMat, capStoneMat, quarryRockMat, barnwoodMat, darkIronMat) {
  const group = new THREE.Group();
  group.name = 'retaining-walls-and-rocks';

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xbcb5a6,
    roughness: 0.92,
    metalness: 0.02,
  });
  const galvMat = new THREE.MeshStandardMaterial({
    color: 0xadb5bd,
    roughness: 0.48,
    metalness: 0.65,
  });

  const modernFenceGroup = new THREE.Group();
  modernFenceGroup.name = 'cliff-brow-safety-fence';
  group.add(modernFenceGroup);

  const historicTrestleGroup = new THREE.Group();
  historicTrestleGroup.name = 'historic-charging-trestle';
  historicTrestleGroup.visible = false;
  group.add(historicTrestleGroup);

  const chainLinkTex = createChainLinkTexture();

  // 1. Five full-height (~22 ft / 6.6-7.2 m) coursed-limestone cliff retaining walls
  // anchored directly from the lower park apron flush up to the 684-690 ft cliff charging bench!
  for (const wall of RETAINING_WALLS) {
    const frontX = wall.x + KILN_FACING_NORMAL.x * 4.6;
    const frontZ = wall.z + KILN_FACING_NORMAL.z * 4.6;
    const apronY = getTerrainHeight(frontX, frontZ);
    const footDepth = 2.6;
    const wallGeo = createBatteredBoxGeometry(
      wall.length,
      wall.thickness,
      wall.length * 0.97,
      wall.thickness * 0.88,
      wall.height + footDepth,
      0.27
    );

    const wallGroup = new THREE.Group();
    wallGroup.position.set(wall.x, apronY, wall.z);
    wallGroup.rotation.y = wall.rotationY || 0;

    const wallMesh = new THREE.Mesh(wallGeo, limestoneMat);
    wallMesh.position.y = -footDepth;
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    wallGroup.add(wallMesh);

    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(wall.length * 0.98 + 0.16, 0.24, wall.thickness * 0.92 + 0.16),
      capStoneMat
    );
    cap.position.y = wall.height + 0.08;
    cap.castShadow = true;
    cap.receiveShadow = true;
    wallGroup.add(cap);
    group.add(wallGroup);

    // 1b. Present-day galvanized chain-link safety fence along the top brow of each cliff retaining wall
    const fenceSeg = new THREE.Group();
    fenceSeg.position.set(wall.x, apronY + wall.height + 0.2, wall.z);
    fenceSeg.rotation.y = wall.rotationY || 0;
    const fenceH = 1.25;
    const fz = wall.thickness * 0.34;
    const postCount = Math.max(3, Math.round(wall.length / 2.6) + 1);
    for (let p = 0; p < postCount; p++) {
      const fx = -wall.length * 0.47 + (p / (postCount - 1)) * (wall.length * 0.94);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, fenceH, 6), galvMat);
      post.position.set(fx, fenceH * 0.5, fz);
      fenceSeg.add(post);
    }
    const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, wall.length * 0.95, 6), galvMat);
    topRail.rotation.z = Math.PI * 0.5;
    topRail.position.set(0, fenceH - 0.04, fz);
    fenceSeg.add(topRail);

    const meshTex = chainLinkTex.clone();
    meshTex.needsUpdate = true;
    meshTex.repeat.set(Math.max(2, Math.round(wall.length * 1.1)), 1.4);
    const wireMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(wall.length * 0.94, fenceH - 0.08),
      new THREE.MeshStandardMaterial({
        map: meshTex,
        transparent: true,
        alphaTest: 0.15,
        side: THREE.DoubleSide,
        roughness: 0.55,
        metalness: 0.5,
      })
    );
    wireMesh.position.set(0, fenceH * 0.5, fz);
    fenceSeg.add(wireMesh);
    modernFenceGroup.add(fenceSeg);
  }

  // 1c. Historical Operating Mode (O): Reconstructed wooden wagon/tramway charging trestle
  // running continuously along the 686 ft cliff brow across the tops of all 4 draw kilns!
  if (barnwoodMat) {
    const kFirst = KILNS[0];
    const kLast = KILNS[KILNS.length - 1];
    const trestleLen = Math.hypot(kLast.x - kFirst.x, kLast.z - kFirst.z) + 10.0;
    const midX = (kFirst.x + kLast.x) * 0.5 - KILN_FACING_NORMAL.x * 1.1;
    const midZ = (kFirst.z + kLast.z) * 0.5 - KILN_FACING_NORMAL.z * 1.1;
    const deckY = getKilnBaseY(KILNS[1]) + KILNS[1].stoneHeight + 0.52;

    const trestle = new THREE.Group();
    trestle.position.set(midX, deckY, midZ);
    trestle.rotation.y = kFirst.rotationY;

    // Plank deck & heavy stringers
    const deck = new THREE.Mesh(new THREE.BoxGeometry(trestleLen, 0.18, 2.55), barnwoodMat);
    deck.castShadow = true;
    deck.receiveShadow = true;
    trestle.add(deck);

    for (const sz of [-1.1, 1.1]) {
      const stringer = new THREE.Mesh(new THREE.BoxGeometry(trestleLen, 0.28, 0.22), barnwoodMat);
      stringer.position.set(0, -0.22, sz);
      trestle.add(stringer);

      const guard = new THREE.Mesh(new THREE.BoxGeometry(trestleLen, 0.18, 0.16), barnwoodMat);
      guard.position.set(0, 0.18, sz * 1.05);
      trestle.add(guard);
    }

    // Narrow-gauge iron ore-cart rails along the charging deck
    const railMat = darkIronMat || galvMat;
    for (const rz of [-0.46, 0.46]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(trestleLen, 0.08, 0.07), railMat);
      rail.position.set(0, 0.13, rz);
      trestle.add(rail);
    }

    // Timber guard-rail posts along the outer cliff edge (+Z in local kiln frame)
    const railPostCount = Math.floor(trestleLen / 3.2);
    for (let i = 0; i <= railPostCount; i++) {
      const px = -trestleLen * 0.48 + (i / railPostCount) * (trestleLen * 0.96);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 0.14), barnwoodMat);
      post.position.set(px, 0.55, 1.2);
      trestle.add(post);
    }
    const handrail = new THREE.Mesh(new THREE.BoxGeometry(trestleLen * 0.97, 0.1, 0.12), barnwoodMat);
    handrail.position.set(0, 1.02, 1.2);
    trestle.add(handrail);

    historicTrestleGroup.add(trestle);
  }

  // 2. Four raised concrete & limestone cooling-shed foundation slabs directly in front of each kiln
  // (complete with low limestone perimeter curbs & twin square masonry wing-wall piers flanking each draw arch)
  for (let i = 0; i < COOLING_SLABS.length; i++) {
    const slab = COOLING_SLABS[i];
    const kilnBaseY = KILNS[i] ? getKilnBaseY(KILNS[i]) : getTerrainHeight(slab.x, slab.z);
    const slabY = Math.max(getTerrainHeight(slab.x, slab.z), kilnBaseY - 0.14);
    const sg = new THREE.Group();
    sg.position.set(slab.x, slabY, slab.z);
    sg.rotation.y = slab.rotationY;
    sg.name = slab.id;

    // Main weathered concrete floor pad with deep buried skirt so edges never float on slope
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(slab.width, 1.35, slab.depth),
      concreteMat
    );
    pad.position.y = -0.35;
    pad.receiveShadow = true;
    pad.castShadow = true;
    sg.add(pad);

    // Low weathered stone foundation curb along left, right, and rear sides
    const curbH = 0.52;
    const curbT = 0.42;
    for (const side of [-1, 1]) {
      const sideCurb = new THREE.Mesh(
        new THREE.BoxGeometry(curbT, curbH, slab.depth),
        capStoneMat
      );
      sideCurb.position.set(side * (slab.width * 0.5 - curbT * 0.5), 0.32 + curbH * 0.5, 0);
      sideCurb.castShadow = true;
      sideCurb.receiveShadow = true;
      sg.add(sideCurb);
    }

    // Rear low foundation wall connecting between the twin wing piers (leaving center draw opening clear)
    const wingSpan = (slab.width - 3.6) * 0.5;
    for (const side of [-1, 1]) {
      const rearWall = new THREE.Mesh(
        new THREE.BoxGeometry(wingSpan, 0.72, 0.46),
        capStoneMat
      );
      rearWall.position.set(
        side * (1.8 + wingSpan * 0.5),
        0.32 + 0.36,
        -slab.depth * 0.5 + 0.28
      );
      rearWall.castShadow = true;
      rearWall.receiveShadow = true;
      sg.add(rearWall);

      // Iconic twin square stone wing-wall buttress piers flanking each draw arch
      const pier = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 1.55, 1.45),
        capStoneMat
      );
      pier.position.set(side * 1.85, 0.32 + 0.77, -slab.depth * 0.5 + 0.72);
      pier.castShadow = true;
      pier.receiveShadow = true;
      sg.add(pier);
    }

    group.add(sg);
  }

  // 3. Stratified angular Silurian dolomite cliff ledges embedded in First Quarry Cliff & bluff faces
  const rng = createRng(187120);
  for (let i = 0; i < 46; i++) {
    const rx = 38 + rng() * 118;
    const rz = -62 + rng() * 124;
    if (distanceToPolyline(rx, rz, BLUFF_OVERLOOK_TRAIL) < 5.5) continue;
    const n = getTerrainNormal(rx, rz);
    if (n.y > 0.84) continue;
    const ry = getTerrainHeight(rx, rz);
    if (ry < 4.5) continue;

    const sx = 3.6 + rng() * 5.6;
    const sy = 1.4 + rng() * 2.2;
    const sz = 2.2 + rng() * 3.4;
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), quarryRockMat);
    ledge.position.set(rx, ry - sy * 0.42, rz);
    ledge.rotation.set(
      (rng() - 0.5) * 0.08,
      Math.atan2(n.x, n.z) + (rng() - 0.5) * 0.32,
      (rng() - 0.5) * 0.08
    );
    ledge.castShadow = true;
    ledge.receiveShadow = true;
    group.add(ledge);
  }

  // 4. Stepped limestone quarry ledges on the 785 ft Silurian Quarry Bluff east of the river
  for (let i = 0; i < 38; i++) {
    const qx = 455 + rng() * 165;
    const qz = -245 + rng() * 215;
    const n = getTerrainNormal(qx, qz);
    if (n.y > 0.88) continue;
    const qy = getTerrainHeight(qx, qz);
    if (qy < 6.0) continue;

    const sx = 7.5 + rng() * 11.0;
    const sy = 2.6 + rng() * 4.2;
    const sz = 4.2 + rng() * 6.5;
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), quarryRockMat);
    ledge.position.set(qx, qy - sy * 0.38, qz);
    ledge.rotation.y = Math.atan2(n.x, n.z) + (rng() - 0.5) * 0.3;
    ledge.receiveShadow = true;
    group.add(ledge);
  }

  // 5. Historic ~1900 narrow-gauge quarry railway bridge concrete piers in North Fork Maquoketa River
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x9b968a, roughness: 0.94, metalness: 0.02 });
  const bridgePiers = [
    [426, -104, 4.6],
    [438, -96, 5.2],
    [450, -88, 5.2],
    [462, -80, 4.4],
  ];
  for (const [px, pz, ph] of bridgePiers) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.6, ph, 6.2), pierMat);
    pier.position.set(px, RIVER_WATER_Y + ph * 0.5 - 1.6, pz);
    pier.rotation.y = -0.58;
    pier.castShadow = true;
    pier.receiveShadow = true;
    group.add(pier);
  }

  // 6. Real Wooden Park Staircase climbing the north cliff cut beside Kiln #1 (657 ft -> 684 ft)
  if (barnwoodMat) {
    const stairSampled = resamplePolyline(CLIFF_STAIRCASE, 0.55);
    const treadGeo = new THREE.BoxGeometry(1.75, 0.1, 0.36);
    const postGeo = new THREE.BoxGeometry(0.1, 1.05, 0.1);
    const prevLeft = new THREE.Vector3();
    const prevRight = new THREE.Vector3();
    let hasPrev = false;

    for (let i = 0; i < stairSampled.length - 1; i++) {
      const [sx, sz] = stairSampled[i];
      const [nx, nz] = stairSampled[i + 1];
      const sy = getTerrainHeight(sx, sz);
      const angle = Math.atan2(nx - sx, nz - sz);

      const tread = new THREE.Mesh(treadGeo, barnwoodMat);
      tread.position.set(sx, sy + 0.06, sz);
      tread.rotation.y = angle;
      tread.castShadow = true;
      tread.receiveShadow = true;
      group.add(tread);

      if (i % 4 === 0 || i === stairSampled.length - 2) {
        const rx = -Math.cos(angle);
        const rz = Math.sin(angle);
        const curLeft = new THREE.Vector3(sx - rx * 0.92, sy + 0.96, sz - rz * 0.92);
        const curRight = new THREE.Vector3(sx + rx * 0.92, sy + 0.96, sz + rz * 0.92);

        for (const pt of [curLeft, curRight]) {
          const post = new THREE.Mesh(postGeo, barnwoodMat);
          post.position.set(pt.x, pt.y - 0.45, pt.z);
          post.castShadow = true;
          group.add(post);
        }

        if (hasPrev) {
          for (const [a, b] of [
            [prevLeft, curLeft],
            [prevRight, curRight],
          ]) {
            const len = a.distanceTo(b);
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, len + 0.08), barnwoodMat);
            rail.position.copy(a).lerp(b, 0.5);
            rail.lookAt(b);
            rail.castShadow = true;
            group.add(rail);
          }
        }
        prevLeft.copy(curLeft);
        prevRight.copy(curRight);
        hasPrev = true;
      }
    }
  }

  return { group, modernFenceGroup, historicTrestleGroup };
}

// ---------------------------------------------------------------------------
// Picnic Shelter, Interpretive Signs, Curved OSM Roads, Cordwood & Fences
// ---------------------------------------------------------------------------

function buildPicnicShelter(barnwoodMat, shingleMat, capStoneMat) {
  const group = new THREE.Group();
  const baseY = getTerrainHeight(PICNIC_SHELTER.x, PICNIC_SHELTER.z);
  group.position.set(PICNIC_SHELTER.x, baseY, PICNIC_SHELTER.z);
  group.rotation.y = PICNIC_SHELTER.rotationY || 0;
  group.name = 'picnic-shelter';

  const { width, depth, height } = PICNIC_SHELTER;

  // Concrete pad with deep skirt flush with real terrain
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.5, 0.9, depth + 0.5),
    capStoneMat
  );
  pad.position.y = -0.35;
  pad.receiveShadow = true;
  group.add(pad);

  // 6 timber posts matching exact collider positions from site_math.js
  const postOffsetsX = [-width * 0.5 + 0.35, 0, width * 0.5 - 0.35];
  const postOffsetsZ = [-depth * 0.5 + 0.35, depth * 0.5 - 0.35];
  const postGeo = new THREE.BoxGeometry(0.24, height - 0.45, 0.24);

  for (const ox of postOffsetsX) {
    for (const oz of postOffsetsZ) {
      const post = new THREE.Mesh(postGeo, barnwoodMat);
      post.position.set(ox, (height - 0.45) * 0.5 + 0.08, oz);
      post.castShadow = true;
      post.receiveShadow = true;
      group.add(post);
    }
  }

  // Header beams & cross ties
  const eaveY = height - 0.42;
  const beamXGeo = new THREE.BoxGeometry(width - 0.2, 0.22, 0.2);
  for (const oz of postOffsetsZ) {
    const beam = new THREE.Mesh(beamXGeo, barnwoodMat);
    beam.position.set(0, eaveY, oz);
    beam.castShadow = true;
    group.add(beam);
  }

  const tieZGeo = new THREE.BoxGeometry(0.18, 0.18, depth - 0.3);
  for (const ox of postOffsetsX) {
    const tie = new THREE.Mesh(tieZGeo, barnwoodMat);
    tie.position.set(ox, eaveY - 0.04, 0);
    group.add(tie);
  }

  // Pitched gabled cedar-shingle roof
  const ridgeRaise = 1.15;
  const halfSpan = depth * 0.5 + 0.55;
  const slopeLen = Math.hypot(halfSpan, ridgeRaise);
  const slopeAngle = Math.atan2(ridgeRaise, halfSpan);
  const roofPanelGeo = new THREE.BoxGeometry(width + 1.0, 0.14, slopeLen);

  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(roofPanelGeo, shingleMat);
    panel.position.set(0, eaveY + ridgeRaise * 0.5 + 0.08, side * (halfSpan * 0.5));
    panel.rotation.x = side * slopeAngle;
    panel.castShadow = true;
    panel.receiveShadow = true;
    group.add(panel);
  }

  const ridgeCap = new THREE.Mesh(
    new THREE.BoxGeometry(width + 1.06, 0.16, 0.26),
    barnwoodMat
  );
  ridgeCap.position.set(0, eaveY + ridgeRaise + 0.12, 0);
  group.add(ridgeCap);

  // Two detailed wooden picnic tables inside
  for (const tx of [-1.8, 1.8]) {
    const table = new THREE.Group();
    table.position.set(tx, 0.1, 0);

    const top = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.92), barnwoodMat);
    top.position.y = 0.76;
    top.castShadow = true;
    top.receiveShadow = true;
    table.add(top);

    for (const bz of [-0.74, 0.74]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.07, 0.32), barnwoodMat);
      bench.position.set(0, 0.44, bz);
      bench.castShadow = true;
      bench.receiveShadow = true;
      table.add(bench);
    }

    for (const lx of [-0.72, 0.72]) {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 1.6), barnwoodMat);
      cross.position.set(lx, 0.36, 0);
      table.add(cross);

      for (const lz of [-0.36, 0.36]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.1), barnwoodMat);
        leg.position.set(lx, 0.38, lz);
        leg.rotation.x = lz > 0 ? -0.25 : 0.25;
        table.add(leg);
      }
    }

    group.add(table);
  }

  // Warm overhead pavilion lantern (activates during Golden Hour & Night)
  const lanternFixture = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.14, 0.24, 8),
    new THREE.MeshStandardMaterial({
      color: 0xffe4b0,
      emissive: new THREE.Color(0xffb454),
      emissiveIntensity: 0.2,
      roughness: 0.4,
    })
  );
  lanternFixture.position.set(0, eaveY + 0.55, 0);
  group.add(lanternFixture);

  const lanternLight = new THREE.PointLight(0xffb866, 0, 14, 1.8);
  lanternLight.position.set(0, eaveY + 0.32, 0);
  group.add(lanternLight);

  return { group, lanternLight, lanternMaterial: lanternFixture.material };
}

function buildInterpretiveSigns(barnwoodMat, darkIronMat) {
  const group = new THREE.Group();
  group.name = 'interpretive-signs';

  INTERPRETIVE_SIGNS.forEach((sign, idx) => {
    const sg = new THREE.Group();
    const baseY = getTerrainHeight(sign.x, sign.z);
    sg.position.set(sign.x, baseY, sign.z);
    sg.rotation.y = sign.rotationY;

    const postGeo = new THREE.BoxGeometry(0.1, 1.18, 0.1);
    for (const px of [-0.46, 0.46]) {
      const post = new THREE.Mesh(postGeo, barnwoodMat);
      post.position.set(px, 0.56, 0);
      post.castShadow = true;
      post.receiveShadow = true;
      sg.add(post);
    }

    const panelGroup = new THREE.Group();
    panelGroup.position.set(0, 1.12, 0.04);
    panelGroup.rotation.x = -0.62;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.78, 0.07), darkIronMat);
    frame.castShadow = true;
    panelGroup.add(frame);

    const graphicTex = createSignPanelTexture(sign.title, idx);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(1.12, 0.68),
      new THREE.MeshStandardMaterial({
        map: graphicTex,
        roughness: 0.32,
        metalness: 0.08,
      })
    );
    face.position.z = 0.04;
    panelGroup.add(face);

    sg.add(panelGroup);
    group.add(sg);
  });

  return group;
}

function buildHighwayRibbon(roadTexture) {
  const group = new THREE.Group();
  group.name = 'highways-osm';

  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTexture,
    roughness: 0.88,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  roadTexture.repeat.set(1, 1);

  // 1. Curved Hurstville Road (Old Hwy 61) running right beside the park
  const hurstGeo = buildPolylineRibbonGeometry(GEO_POLYLINES.hurstvilleRoad, 6.8, {
    spacing: 4.5,
    yOffset: 0.09,
    uvRepeatMeters: 9,
    crossSteps: 2,
  });
  const hurstRoad = new THREE.Mesh(hurstGeo, roadMat);
  hurstRoad.receiveShadow = true;
  hurstRoad.name = 'hurstville-road';
  group.add(hurstRoad);

  // 2. Divided 4-lane U.S. Highway 61 (Northbound & Southbound) west of the park
  const hwyNbGeo = buildPolylineRibbonGeometry(GEO_POLYLINES.us61Northbound, 8.2, {
    spacing: 7.0,
    yOffset: 0.11,
    uvRepeatMeters: 11,
    crossSteps: 2,
  });
  const hwyNb = new THREE.Mesh(hwyNbGeo, roadMat);
  hwyNb.receiveShadow = true;
  hwyNb.name = 'us-61-northbound';
  group.add(hwyNb);

  const hwySbGeo = buildPolylineRibbonGeometry(GEO_POLYLINES.us61Southbound, 8.2, {
    spacing: 7.0,
    yOffset: 0.11,
    uvRepeatMeters: 11,
    crossSteps: 2,
  });
  const hwySb = new THREE.Mesh(hwySbGeo, roadMat);
  hwySb.receiveShadow = true;
  hwySb.name = 'us-61-southbound';
  group.add(hwySb);

  return group;
}

function buildFencesAndCordwood(barnwoodMat) {
  const group = new THREE.Group();
  group.name = 'fences-and-cordwood';

  const postGeo = new THREE.CylinderGeometry(0.075, 0.085, 1.15, 7);
  const railGeo = new THREE.CylinderGeometry(0.048, 0.052, 2.75, 6);
  railGeo.rotateZ(Math.PI * 0.5);

  // Split-rail fence edging the grassy park border north of the gravel entrance along Hurstville Rd
  const fencePts = resamplePolyline(
    [
      [-17.2, -16],
      [-17.5, -28],
      [-19.5, -40],
      [-23.5, -51],
    ],
    2.65
  );
  for (let i = 0; i < fencePts.length; i++) {
    const [fx, fz] = fencePts[i];
    const fy = getTerrainHeight(fx, fz);
    const post = new THREE.Mesh(postGeo, barnwoodMat);
    post.position.set(fx, fy + 0.48, fz);
    post.castShadow = true;
    group.add(post);

    if (i < fencePts.length - 1) {
      const [nx, nz] = fencePts[i + 1];
      const ny = getTerrainHeight(nx, nz);
      const midY = (fy + ny) * 0.5;
      const yaw = -Math.atan2(nz - fz, nx - fx);
      for (const ry of [0.38, 0.78]) {
        const rail = new THREE.Mesh(railGeo, barnwoodMat);
        rail.position.set((fx + nx) * 0.5, midY + ry, (fz + nz) * 0.5);
        rail.rotation.y = yaw;
        rail.castShadow = true;
        group.add(rail);
      }
    }
  }

  // Stacked historic oak cordwood piles near the north & south kiln flanks
  const logGeo = new THREE.CylinderGeometry(0.09, 0.1, 1.35, 7);
  logGeo.rotateX(Math.PI * 0.5);
  const barkMat = new THREE.MeshStandardMaterial({
    color: 0x5c4632,
    roughness: 0.94,
  });

  const cordwoodLocations = [
    [20.2, -28.0, -1.75],
    [-2.4, 37.8, -2.05],
  ];
  for (const [cx, cz, rotY] of cordwoodLocations) {
    const pile = new THREE.Group();
    pile.position.set(cx, getTerrainHeight(cx, cz), cz);
    pile.rotation.y = rotY;
    for (let row = 0; row < 4; row++) {
      const count = 6 - row;
      for (let c = 0; c < count; c++) {
        const log = new THREE.Mesh(logGeo, barkMat);
        log.position.set((c - (count - 1) * 0.5) * 0.21, 0.1 + row * 0.17, 0);
        log.castShadow = true;
        log.receiveShadow = true;
        pile.add(log);
      }
    }
    group.add(pile);
  }

  return group;
}

// ---------------------------------------------------------------------------
// Diverse Midwestern Trees, Cedars & Wetland Reeds Placed on Real Geography
// ---------------------------------------------------------------------------

function buildTreesAndFoliage() {
  const group = new THREE.Group();
  group.name = 'trees-and-foliage';
  const rng = createRng(187199);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4f3d2d, roughness: 0.95 });
  const oakLeafMats = [
    new THREE.MeshStandardMaterial({ color: 0x3b6331, roughness: 0.86 }),
    new THREE.MeshStandardMaterial({ color: 0x4d7838, roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: 0x5d823b, roughness: 0.86 }),
    new THREE.MeshStandardMaterial({ color: 0x6b7c35, roughness: 0.88 }),
  ];
  const cedarMat = new THREE.MeshStandardMaterial({ color: 0x2b4a2f, roughness: 0.9 });
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x566c36, roughness: 0.9 });

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.32, 1.0, 7);
  const foliageGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const coneGeo = new THREE.ConeGeometry(1.0, 1.0, 7);

  function isClearForTree(x, z) {
    if (getPathFactor(x, z) > 0.14) return false;
    if (distanceToPolyline(x, z, GEO_POLYLINES.hurstvilleRoad) < 7.5) return false;
    if (distanceToPolyline(x, z, GEO_POLYLINES.us61Northbound) < 11.5) return false;
    if (distanceToPolyline(x, z, GEO_POLYLINES.us61Southbound) < 11.5) return false;
    if (distanceToPolyline(x, z, CLIFF_STAIRCASE) < 4.0) return false;
    if (distanceToPolyline(x, z, BLUFF_OVERLOOK_TRAIL) < 4.5) return false;
    if (Math.hypot(x - PICNIC_SHELTER.x, z - PICNIC_SHELTER.z) < 8.5) return false;
    // Keep front cooling-shed slabs & gravel forecourt open
    for (let i = 0; i < KILNS.length; i++) {
      const k = KILNS[i];
      if (Math.hypot(x - k.x, z - k.z) < 6.2) return false;
      const s = COOLING_SLABS[i];
      if (Math.hypot(x - s.x, z - s.z) < 7.8) return false;
    }
    if (x > -24 && x < 18 && z > -46 && z < 32) return false;
    // Keep upper charging bench plaque & 747 ft First Quarry Cliff overlook sightline open!
    if (Math.hypot(x - 33.5, z - -16.0) < 6.5) return false;
    if (Math.hypot(x - 132, z - -32) < 18.0) return false;
    if (x > 132 && x < 245 && z > -85 && z < 10) return false;
    if (x > 165 && distanceToPolyline(x, z, GEO_POLYLINES.northForkRiver) < 23) return false;
    return true;
  }

  function addBroadleafTree(x, z, scale = 1.0, castShadow = true) {
    const y = getTerrainHeight(x, z);
    const tree = new THREE.Group();
    tree.position.set(x, y - 0.18, z);

    const trunkH = (2.8 + rng() * 1.5) * scale;
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.scale.set(scale, trunkH, scale);
    trunk.position.y = trunkH * 0.5;
    trunk.castShadow = castShadow;
    trunk.receiveShadow = true;
    tree.add(trunk);

    const leafMat = oakLeafMats[Math.floor(rng() * oakLeafMats.length)];
    const crownClusters = 4 + Math.floor(rng() * 2);
    for (let c = 0; c < crownClusters; c++) {
      const puff = new THREE.Mesh(foliageGeo, leafMat);
      const r = (1.4 + rng() * 0.95) * scale;
      puff.scale.set(r * 1.15, r * 0.86, r * 1.1);
      const angle = (c / crownClusters) * Math.PI * 2 + rng() * 0.5;
      const dist = c === 0 ? 0 : (0.75 + rng() * 0.85) * scale;
      puff.position.set(
        Math.cos(angle) * dist,
        trunkH + (0.6 + rng() * 1.1) * scale,
        Math.sin(angle) * dist
      );
      puff.castShadow = castShadow;
      puff.receiveShadow = true;
      tree.add(puff);
    }
    group.add(tree);
  }

  function addCedarTree(x, z, scale = 1.0, castShadow = true) {
    const y = getTerrainHeight(x, z);
    const tree = new THREE.Group();
    tree.position.set(x, y - 0.18, z);

    const trunkH = 1.4 * scale;
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.scale.set(scale * 0.7, trunkH, scale * 0.7);
    trunk.position.y = trunkH * 0.5;
    tree.add(trunk);

    for (let tier = 0; tier < 3; tier++) {
      const cone = new THREE.Mesh(coneGeo, cedarMat);
      const radius = (1.55 - tier * 0.36) * scale;
      const h = (2.15 - tier * 0.25) * scale;
      cone.scale.set(radius, h, radius);
      cone.position.y = (1.6 + tier * 1.15) * scale;
      cone.castShadow = castShadow;
      cone.receiveShadow = true;
      tree.add(cone);
    }
    group.add(tree);
  }

  // 1. Real Iowa 2020 LiDAR CHM tree crowns (exact DSM - DEM locations & heights!)
  for (let i = 0; i < LIDAR_CANOPY_TREES.length; i++) {
    const [tx, tz, canopyH] = LIDAR_CANOPY_TREES[i];
    if (!isClearForTree(tx, tz)) continue;
    const scale = clamp(canopyH / 7.4, 0.85, 2.05);
    const castShadow = tx < 75 && tz > -65 && tz < 55;
    if (rng() > 0.24) addBroadleafTree(tx, tz, scale, castShadow);
    else addCedarTree(tx, tz, scale * 0.9, castShadow);
  }

  // 2. Signature cliff-brow mature oaks rising directly out of the 685 ft bluff behind the 22 ft wall
  const browOaks = [
    [34.5, -21.0, 1.55],
    [30.5, -10.5, 1.65],
    [24.0, 4.5, 1.5],
    [15.5, 22.0, 1.6],
    [8.0, 36.0, 1.45],
    [40.0, -34.0, 1.45],
    [48.0, -6.0, 1.55],
    [44.0, 14.0, 1.5],
    [34.0, 28.0, 1.4],
  ];
  for (const [bx, bz, bs] of browOaks) {
    if (!isClearForTree(bx, bz)) continue;
    addBroadleafTree(bx, bz, bs, true);
  }

  // 3. Wooded First Quarry hollow & Hurstville Branch creek corridor
  for (let i = 0; i < 42; i++) {
    const hx = 28 + rng() * 140;
    const hz = rng() > 0.4 ? -72 - rng() * 68 : -48 + rng() * 98;
    if (!isClearForTree(hx, hz)) continue;
    const scale = 1.0 + rng() * 0.65;
    if (rng() > 0.3) addBroadleafTree(hx, hz, scale, false);
    else addCedarTree(hx, hz, scale * 0.9, false);
  }

  // 4. Roadside woods south of Hurstville Rd & west of US-61
  for (let i = 0; i < 16; i++) {
    const wx = -72 + rng() * 45;
    const wz = 24 + rng() * 92;
    if (!isClearForTree(wx, wz)) continue;
    addBroadleafTree(wx, wz, 0.95 + rng() * 0.55, false);
  }

  // 5. Distant North Fork Maquoketa River cottonwoods & 785 ft eastern Quarry Bluff forest
  for (let i = 0; i < 46; i++) {
    const qx = 340 + rng() * 290;
    const qz = -280 + rng() * 480;
    if (!isClearForTree(qx, qz)) continue;
    const qy = getTerrainHeight(qx, qz);
    if (qy < RIVER_WATER_Y + 0.6) continue;
    const scale = 1.45 + rng() * 0.95;
    if (rng() > 0.38) addBroadleafTree(qx, qz, scale, false);
    else addCedarTree(qx, qz, scale * 0.95, false);
  }

  // 6. Marsh & creekbank reeds along Hurstville Branch
  const reedGeo = new THREE.ConeGeometry(0.24, 1.1, 5);
  for (let i = 0; i < 36; i++) {
    const rx = -10 + rng() * 170;
    const rz = -88 - rng() * 52;
    const ry = getTerrainHeight(rx, rz);
    if (ry > 0.6 || ry < BRANCH_WATER_Y - 0.4) continue;
    const cluster = new THREE.Mesh(reedGeo, reedMat);
    cluster.scale.set(0.9 + rng() * 1.1, 0.75 + rng() * 0.85, 0.9 + rng() * 1.1);
    cluster.position.set(rx, ry + 0.38, rz);
    group.add(cluster);
  }

  return group;
}

// ---------------------------------------------------------------------------
// Public World Factory
// ---------------------------------------------------------------------------

export function createWorld(scene, renderer) {
  const group = new THREE.Group();
  group.name = 'hurstville-world';
  scene.add(group);

  // 1. Procedural textures & shared materials
  const limestoneTex = createLimestoneTextures();
  const firebrickTex = createFirebrickTextures();
  const rustedIronTex = createRustedIronTextures();
  const barnwoodMap = createBarnwoodTexture();
  const shingleMap = createShingleTexture();
  const roadMap = createRoadTexture();
  const groundDetailMap = createGroundDetailTexture();
  const smokeTexture = createSmokeTexture();
  const sparkTexture = createSparkTexture();

  const limestoneMat = new THREE.MeshStandardMaterial({
    map: limestoneTex.map,
    bumpMap: limestoneTex.bumpMap,
    bumpScale: 0.14,
    roughness: 0.92,
    metalness: 0.03,
  });

  const capStoneMat = new THREE.MeshStandardMaterial({
    map: limestoneTex.map,
    color: 0xc8bfac,
    roughness: 0.9,
    metalness: 0.04,
  });

  const quarryRockMat = new THREE.MeshStandardMaterial({
    map: limestoneTex.map,
    color: 0xbcb39d,
    bumpMap: limestoneTex.bumpMap,
    bumpScale: 0.18,
    roughness: 0.95,
    metalness: 0.02,
  });

  const firebrickMat = new THREE.MeshStandardMaterial({
    map: firebrickTex.map,
    bumpMap: firebrickTex.bumpMap,
    bumpScale: 0.09,
    roughness: 0.86,
    metalness: 0.05,
  });

  const rustedIronMat = new THREE.MeshStandardMaterial({
    map: rustedIronTex.map,
    bumpMap: rustedIronTex.bumpMap,
    bumpScale: 0.08,
    roughness: 0.74,
    metalness: 0.56,
    side: THREE.DoubleSide,
  });

  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x2d2927,
    roughness: 0.65,
    metalness: 0.68,
  });

  const barnwoodMat = new THREE.MeshStandardMaterial({
    map: barnwoodMap,
    roughness: 0.9,
    metalness: 0.03,
  });

  const shingleMat = new THREE.MeshStandardMaterial({
    map: shingleMap,
    roughness: 0.92,
    metalness: 0.02,
  });

  const darkInteriorMat = new THREE.MeshStandardMaterial({
    color: 0x161210,
    roughness: 0.98,
    metalness: 0.0,
  });

  // 2. Sky dome & lighting rig
  const sky = createSkyDome();
  group.add(sky.mesh);

  const isMobileCoarse =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const shadowSize = isMobileCoarse ? 1024 : 2048;

  const sunLight = new THREE.DirectionalLight(0xfff5e4, 2.55);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = shadowSize;
  sunLight.shadow.mapSize.height = shadowSize;
  sunLight.shadow.camera.near = 4;
  sunLight.shadow.camera.far = 290;
  sunLight.shadow.camera.left = -78;
  sunLight.shadow.camera.right = 78;
  sunLight.shadow.camera.top = 78;
  sunLight.shadow.camera.bottom = -78;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.035;
  group.add(sunLight);
  group.add(sunLight.target);
  sunLight.target.position.set(14, 3, -2);

  const hemiLight = new THREE.HemisphereLight(0x8bc0f2, 0x5c6848, 0.88);
  group.add(hemiLight);

  const ambientLight = new THREE.AmbientLight(0xdbe9f6, 0.36);
  group.add(ambientLight);

  const fog = new THREE.FogExp2(0xc5dceb, 0.00145);
  scene.fog = fog;

  // 3. Terrain, Highway, River, Retaining Walls, Cooling Slabs & Quarry Bluff
  const terrain = createTerrain(groundDetailMap);
  group.add(terrain);

  const highway = buildHighwayRibbon(roadMap);
  group.add(highway);

  const river = createRiverWater();
  group.add(river.mesh);

  const wallsAndRocks = buildRetainingWallsAndRocks(
    limestoneMat,
    capStoneMat,
    quarryRockMat,
    barnwoodMat,
    darkIronMat
  );
  group.add(wallsAndRocks.group);

  // 4. Four Historic Draw Kilns
  const kilnInstances = KILNS.map((k) => {
    const built = buildKiln(k, {
      limestoneMat,
      capStoneMat,
      firebrickMat,
      rustedIronMat,
      darkIronMat,
      barnwoodMat,
      darkInteriorMat,
      smokeTexture,
      sparkTexture,
    });
    group.add(built.root);
    return built;
  });

  // 5. Park Amenities: Picnic Shelter, Interpretive Signs, Fences, Cordwood, Trees
  const picnicShelter = buildPicnicShelter(barnwoodMat, shingleMat, capStoneMat);
  group.add(picnicShelter.group);

  const interpretiveSigns = buildInterpretiveSigns(barnwoodMat, darkIronMat);
  group.add(interpretiveSigns);

  const fencesAndCordwood = buildFencesAndCordwood(barnwoodMat);
  group.add(fencesAndCordwood);

  const treesAndFoliage = buildTreesAndFoliage();
  group.add(treesAndFoliage);

  // 6. State & Preset Control
  let currentSkyPreset = 'daylight';
  let operatingMode = false;
  let internalElapsed = 0;

  function setSkyPreset(presetId) {
    const cfg = SKY_PRESET_CONFIG[presetId] || SKY_PRESET_CONFIG.daylight;
    currentSkyPreset = cfg.id;

    const sunVec = new THREE.Vector3(
      cfg.sunDir[0],
      cfg.sunDir[1],
      cfg.sunDir[2]
    ).normalize();

    sunLight.position.copy(sunVec).multiplyScalar(115);
    sunLight.position.x += 14;
    sunLight.position.z -= 2;
    sunLight.color.setHex(cfg.sunColor);
    sunLight.intensity = cfg.sunIntensity;

    hemiLight.color.setHex(cfg.hemiSkyColor);
    hemiLight.groundColor.setHex(cfg.hemiGroundColor);
    hemiLight.intensity = cfg.hemiIntensity;

    ambientLight.color.setHex(cfg.ambientColor);
    ambientLight.intensity = cfg.ambientIntensity;

    fog.color.setHex(cfg.fogColor);
    fog.density = cfg.fogDensity;

    // Sky dome shader uniforms
    sky.material.uniforms.uTopColor.value.setHex(cfg.skyTopColor);
    sky.material.uniforms.uHorizonColor.value.setHex(cfg.skyHorizonColor);
    sky.material.uniforms.uBottomColor.value.setHex(cfg.skyBottomColor);
    sky.material.uniforms.uSunDir.value.copy(sunVec);
    sky.material.uniforms.uSunColor.value.setHex(cfg.sunColor);
    sky.material.uniforms.uStarOpacity.value = cfg.starOpacity;
    sky.material.uniforms.uCloudOpacity.value =
      cfg.id === 'overcast' ? 0.78 : cfg.id === 'night' ? 0.14 : 0.42;

    // River reflection & fog sync
    river.material.uniforms.uSunDir.value.copy(sunVec);
    river.material.uniforms.uSunColor.value.setHex(cfg.sunColor);
    river.material.uniforms.uSkyColor.value.setHex(cfg.skyHorizonColor);
    river.material.uniforms.uFogColor.value.setHex(cfg.fogColor);
    river.material.uniforms.uFogDensity.value = cfg.fogDensity;

    if (cfg.id === 'night') {
      river.material.uniforms.uDeepColor.value.setHex(0x091624);
      river.material.uniforms.uShallowColor.value.setHex(0x132636);
    } else if (cfg.id === 'golden') {
      river.material.uniforms.uDeepColor.value.setHex(0x283640);
      river.material.uniforms.uShallowColor.value.setHex(0x4b544c);
    } else {
      river.material.uniforms.uDeepColor.value.setHex(0x1f4748);
      river.material.uniforms.uShallowColor.value.setHex(0x3a645a);
    }

    // Picnic shelter warm lantern glow in Night / Golden Hour
    if (cfg.id === 'night') {
      picnicShelter.lanternLight.intensity = 3.2;
      picnicShelter.lanternMaterial.emissiveIntensity = 2.4;
    } else if (cfg.id === 'golden') {
      picnicShelter.lanternLight.intensity = 1.4;
      picnicShelter.lanternMaterial.emissiveIntensity = 1.2;
    } else {
      picnicShelter.lanternLight.intensity = 0.0;
      picnicShelter.lanternMaterial.emissiveIntensity = 0.15;
    }

    if (renderer && 'toneMappingExposure' in renderer) {
      renderer.toneMappingExposure = cfg.exposure;
    }

    return currentSkyPreset;
  }

  function getSkyPreset() {
    return currentSkyPreset;
  }

  function setOperatingMode(enabled) {
    operatingMode = Boolean(enabled);
    for (let i = 0; i < kilnInstances.length; i++) {
      const k = kilnInstances[i];
      k.operatingGroup.visible = operatingMode;
      if (!operatingMode) {
        k.fireLight.intensity = 0;
      }
    }
    if (wallsAndRocks.modernFenceGroup) {
      wallsAndRocks.modernFenceGroup.visible = !operatingMode;
    }
    if (wallsAndRocks.historicTrestleGroup) {
      wallsAndRocks.historicTrestleGroup.visible = operatingMode;
    }
    return operatingMode;
  }

  function getOperatingMode() {
    return operatingMode;
  }

  function update(dt, elapsed) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.1);
    internalElapsed += safeDt;
    const t = typeof elapsed === 'number' ? elapsed : internalElapsed;

    // Advance sky clouds & river flow
    sky.material.uniforms.uTime.value = t;
    river.material.uniforms.uTime.value = t;

    // Animate kiln fireboxes, stack smoke & sparks when Operating Mode is active
    if (operatingMode) {
      const nightBoost =
        currentSkyPreset === 'night'
          ? 1.55
          : currentSkyPreset === 'golden'
            ? 1.22
            : 1.0;

      for (let i = 0; i < kilnInstances.length; i++) {
        const k = kilnInstances[i];
        const ph = k.phaseOffset;

        const flicker =
          0.84 +
          0.14 * Math.sin(t * 7.3 + ph) +
          0.09 * Math.sin(t * 15.1 + ph * 2.3) +
          0.06 * Math.cos(t * 23.7 + ph * 0.7);

        k.emberMat.emissiveIntensity = 2.6 + flicker * 1.45;
        k.innerGlowMat.opacity = clamp(0.32 + flicker * 0.24, 0.2, 0.72);
        k.fireLight.intensity = 4.6 * flicker * nightBoost;

        // Smoke puff pool
        for (let s = 0; s < k.smokeParticles.length; s++) {
          const p = k.smokeParticles[s];
          p.age += safeDt;
          if (p.age >= p.lifetime) {
            p.age %= p.lifetime;
          }
          const frac = p.age / p.lifetime;
          const yOff = p.age * p.riseSpeed;
          const xOff =
            p.age * p.driftX + Math.sin(t * 0.8 + p.phase) * (0.25 + frac * 0.9);
          const zOff =
            p.age * p.driftZ + Math.cos(t * 0.65 + p.phase) * (0.2 + frac * 0.65);

          p.sprite.position.set(xOff, k.stackTopLocalY + 0.35 + yOff, zOff);

          const scale = p.baseScale * (0.55 + frac * 2.85);
          p.sprite.scale.set(scale, scale, 1);

          // Smooth fade in & fade out
          const alpha =
            smoothstep(0.0, 0.14, frac) * (1 - smoothstep(0.52, 1.0, frac));
          p.sprite.material.opacity = alpha * (currentSkyPreset === 'night' ? 0.38 : 0.52);

          // Subtle warm firelight under-tint near stack mouth transitioning to grey smoke
          const warmT = 1 - smoothstep(0.0, 0.28, frac);
          if (currentSkyPreset === 'night') {
            p.sprite.material.color.setRGB(
              0.38 + warmT * 0.55,
              0.34 + warmT * 0.24,
              0.35
            );
          } else {
            p.sprite.material.color.setRGB(
              0.78 + warmT * 0.18,
              0.76 + warmT * 0.06,
              0.73 - warmT * 0.12
            );
          }
        }

        // Drifting orange spark pool
        for (let e = 0; e < k.sparkParticles.length; e++) {
          const sp = k.sparkParticles[e];
          sp.age += safeDt;
          if (sp.age >= sp.lifetime) {
            sp.age %= sp.lifetime;
          }
          const frac = sp.age / sp.lifetime;
          const angle = t * sp.swirlSpeed + sp.phase;
          const rad = sp.swirlRadius * (0.35 + frac * 1.1);
          sp.sprite.position.set(
            Math.cos(angle) * rad + sp.age * sp.driftX,
            k.stackTopLocalY + 0.2 + sp.age * sp.riseSpeed,
            Math.sin(angle) * rad
          );

          const sz = (0.22 + (1 - frac) * 0.2) * (currentSkyPreset === 'night' ? 1.25 : 1.0);
          sp.sprite.scale.set(sz, sz, 1);
          const alpha =
            smoothstep(0.0, 0.1, frac) * (1 - smoothstep(0.65, 1.0, frac));
          sp.sprite.material.opacity = alpha * 0.95;
        }
      }
    }
  }

  function getKilnPositions() {
    return kilnInstances.map((k) => ({
      id: k.kiln.id,
      index: k.kiln.index,
      name: k.kiln.name,
      x: k.kiln.x,
      y: k.baseY,
      z: k.kiln.z,
      stackTopY: k.stackTopY,
      hasWoodenHopper: k.kiln.hasWoodenHopper,
    }));
  }

  // Initialize default daylight sky preset
  setSkyPreset('daylight');

  return {
    group,
    setSkyPreset,
    getSkyPreset,
    setOperatingMode,
    getOperatingMode,
    update,
    getKilnPositions,
  };
}
