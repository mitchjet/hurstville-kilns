import * as THREE from 'three';
import {
  WORLD_BOUNDS,
  RIVER_WATER_Y,
  KILNS,
  RETAINING_WALLS,
  PICNIC_SHELTER,
  INTERPRETIVE_SIGNS,
  SKY_PRESET_CONFIG,
  getTerrainHeight,
  getKilnBaseY,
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
  const skyGeo = new THREE.SphereGeometry(195, 40, 28);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(0x2665ad) },
      uHorizonColor: { value: new THREE.Color(0xcce3f5) },
      uBottomColor: { value: new THREE.Color(0x83997d) },
      uSunDir: { value: new THREE.Vector3(0.54, 0.72, 0.43).normalize() },
      uSunColor: { value: new THREE.Color(0xfff4e0) },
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
// North Fork Maquoketa River Animated Water Shader
// ---------------------------------------------------------------------------

function createRiverWater() {
  const width = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX + 6;
  const depth = 28;
  const geo = new THREE.PlaneGeometry(width, depth, 72, 24);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.54, 0.72, 0.43).normalize() },
      uSunColor: { value: new THREE.Color(0xfff4e0) },
      uSkyColor: { value: new THREE.Color(0x8bc0f2) },
      uDeepColor: { value: new THREE.Color(0x1f4748) },
      uShallowColor: { value: new THREE.Color(0x3a645a) },
      uFogColor: { value: new THREE.Color(0xc2d8e8) },
      uFogDensity: { value: 0.0042 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float wave =
          sin(pos.x * 0.42 + uTime * 1.25) * 0.032 +
          cos(pos.z * 0.65 - uTime * 0.95) * 0.022;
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
        // Flowing river surface normal perturbation
        vec2 p = vWorldPos.xz;
        float r1 = sin(p.x * 0.85 - uTime * 1.4 + p.y * 0.35);
        float r2 = cos(p.x * 1.55 - uTime * 2.1 - p.y * 1.15);
        float r3 = sin(p.x * 2.6 - uTime * 2.9 + p.y * 1.9);
        vec3 normal = normalize(vec3((r1 + r2 * 0.5) * 0.09, 1.0, (r2 - r3 * 0.5) * 0.09));

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.2);
        fresnel = clamp(0.14 + fresnel * 0.72, 0.0, 0.92);

        // Bank proximity tinting
        float edgeDist = min(vUv.y, 1.0 - vUv.y);
        vec3 baseWater = mix(uShallowColor, uDeepColor, smoothstep(0.05, 0.35, edgeDist));
        vec3 col = mix(baseWater, uSkyColor, fresnel * 0.68);

        // Specular sun/moon shimmer along current
        vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(dot(normal, halfVec), 0.0), 72.0);
        col += uSunColor * spec * 0.85;

        // Subtle current foam streaks
        float streak = smoothstep(0.84, 0.98, 0.5 + 0.5 * sin(p.x * 0.5 - uTime * 1.1 + sin(p.y * 0.8) * 2.0));
        col += vec3(0.12, 0.14, 0.13) * streak * 0.45;

        // Match scene exponential squared fog
        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        float alpha = smoothstep(0.0, 0.09, edgeDist) * 0.88;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, RIVER_WATER_Y, 43.2);
  mesh.receiveShadow = true;
  return { mesh, material: mat };
}

// ---------------------------------------------------------------------------
// Displaced Biome-Colored Terrain Mesh
// ---------------------------------------------------------------------------

function getPathFactor(x, z) {
  // Crushed-limestone apron directly in front of the 4 kilns
  const apron =
    smoothstep(-21.5, -18.8, x) *
    (1 - smoothstep(18.8, 21.5, x)) *
    smoothstep(-18.2, -16.2, z) *
    (1 - smoothstep(-10.0, -8.2, z));

  // Main walkway from highway parking pull-off (x=0, z=16.5) to kiln apron (z=-9)
  const mainWalkCenterX = Math.sin((z + 8) * 0.11) * 1.4;
  const mainWalk =
    (1 - smoothstep(1.3, 2.5, Math.abs(x - mainWalkCenterX))) *
    smoothstep(-10.5, -8.5, z) *
    (1 - smoothstep(15.2, 17.5, z));

  // Branch trail west to picnic shelter (-25, 4.5) and sign-conservation-park
  const westBranchZ = 2.5 + (x + 2) * -0.1;
  const westBranch =
    (1 - smoothstep(0.95, 2.0, Math.abs(z - westBranchZ))) *
    smoothstep(-24.0, -21.0, x) *
    (1 - smoothstep(-1.0, 1.5, x));

  // Branch trail east up the east bluff overlook (x ~ 27, z from -9 to -28)
  const eastTrailCenterX = 26.8 + Math.sin(z * 0.16) * 1.1;
  const eastTrail =
    (1 - smoothstep(1.2, 2.4, Math.abs(x - eastTrailCenterX))) *
    smoothstep(-29.5, -26.5, z) *
    (1 - smoothstep(-10.5, -8.5, z));

  // Connector from east kiln apron (x=19, z=-11) to east trail (x=27, z=-11)
  const eastConn =
    (1 - smoothstep(1.0, 2.1, Math.abs(z - -11.2))) *
    smoothstep(18.0, 20.5, x) *
    (1 - smoothstep(26.5, 28.5, x));

  // Roadside gravel pull-off bay along z ~ 16.5
  const pulloff =
    smoothstep(-10.5, -7.5, x) *
    (1 - smoothstep(10.5, 13.5, x)) *
    smoothstep(13.8, 15.2, z) *
    (1 - smoothstep(17.0, 18.2, z));

  return clamp(
    Math.max(apron, mainWalk, westBranch, eastTrail, eastConn, pulloff),
    0,
    1
  );
}

function createTerrain(groundDetailMap) {
  const width = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX;
  const depth = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ;
  const centerX = (WORLD_BOUNDS.minX + WORLD_BOUNDS.maxX) * 0.5;
  const centerZ = (WORLD_BOUNDS.minZ + WORLD_BOUNDS.maxZ) * 0.5;

  const segX = 140;
  const segZ = 152;
  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const cGrassA = new THREE.Color(0x4f783b);
  const cGrassB = new THREE.Color(0x648a46);
  const cGravel = new THREE.Color(0xb6aa94);
  const cRoad = new THREE.Color(0x40444a);
  const cBluffRock = new THREE.Color(0x9a917e);
  const cBluffDark = new THREE.Color(0x6e6a5c);
  const cBluffForest = new THREE.Color(0x415e32);
  const cRiverSand = new THREE.Color(0x7c715c);
  const cRiverBed = new THREE.Color(0x3a3b33);
  const cQuarryFace = new THREE.Color(0xb8ae96);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i) + centerX;
    const wz = pos.getZ(i) + centerZ;
    const wy = getTerrainHeight(wx, wz);

    pos.setXYZ(i, wx, wy, wz);

    // Base mottled Midwestern park grass
    const grassWave = 0.5 + 0.5 * Math.sin(wx * 0.14 + wz * 0.11) * Math.cos(wx * 0.07 - wz * 0.16);
    tmpColor.copy(cGrassA).lerp(cGrassB, grassWave);

    // Crushed limestone pathways & kiln apron
    const pathT = getPathFactor(wx, wz);
    if (pathT > 0.001) {
      tmpColor.lerp(cGravel, pathT * 0.92);
    }

    // Steep bluff limestone faces behind the kilns
    if (wz < -16.5) {
      const bluffHeightT = smoothstep(0.9, 6.2, wy);
      const strata = 0.5 + 0.5 * Math.sin(wy * 2.6 + wx * 0.12);
      const rockCol = tmpColor.clone().copy(cBluffDark).lerp(cBluffRock, strata);
      // Exposed limestone on steep slope, forest moss on upper crest
      const crestT = smoothstep(7.8, 10.6, wy);
      rockCol.lerp(cBluffForest, crestT * 0.78);
      // Keep east trail gravelly
      const eastPathKeep = pathT * 0.85;
      tmpColor.lerp(rockCol, bluffHeightT * (1 - eastPathKeep));
    }

    // Highway corridor & gravel shoulder
    const shoulderMask =
      smoothstep(16.6, 17.6, wz) * (1 - smoothstep(24.4, 25.4, wz));
    const asphaltMask =
      smoothstep(17.5, 18.0, wz) * (1 - smoothstep(24.0, 24.5, wz));
    if (shoulderMask > 0.001) {
      tmpColor.lerp(cGravel, shoulderMask * 0.85);
    }
    if (asphaltMask > 0.001) {
      tmpColor.lerp(cRoad, asphaltMask);
    }

    // Riverbank pebbles & dark riverbed silt
    if (wz > 25.5 && wz < 58.0) {
      const bankT = smoothstep(-0.2, -1.8, wy);
      const bedT = smoothstep(-1.9, -3.1, wy);
      tmpColor.lerp(cRiverSand, bankT * 0.85);
      tmpColor.lerp(cRiverBed, bedT * 0.9);
    }

    // Terraced Silurian limestone quarry bluff across the river
    if (wz > 55.5) {
      const quarryRise = smoothstep(0.5, 4.0, wy);
      const strataBand = 0.5 + 0.5 * Math.sin(wy * 2.1 + wx * 0.08);
      const qCol = cBluffDark.clone().lerp(cQuarryFace, 0.35 + strataBand * 0.65);
      // Forested crown on top of the quarry ridge
      const ridgeCrown = smoothstep(13.5, 16.5, wy);
      qCol.lerp(cBluffForest, ridgeCrown * 0.72);
      tmpColor.lerp(qCol, quarryRise);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: groundDetailMap,
    roughness: 0.93,
    metalness: 0.02,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return mesh;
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
  root.name = kiln.id;

  const baseW = kiln.baseWidth;
  const baseD = kiln.baseDepth;
  const stoneH = kiln.stoneHeight;
  const topW = baseW * 0.81;
  const topD = baseD * 0.81;
  const stackH = kiln.stackHeight;

  // 1. Sub-grade foundation plinth so no gap ever shows on uneven edges
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(baseW + 0.18, 0.7, baseD + 0.18),
    capStoneMat
  );
  plinth.position.y = -0.32;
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

  // 5. Wrought-iron tie-rod star anchor plates & horizontal brace bars
  const starGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.07, 6);
  starGeo.rotateX(Math.PI * 0.5);
  const tieHeights = [3.6, 5.75];
  for (const ty of tieHeights) {
    const t = ty / stoneH;
    const halfFace = (baseW * (1 - t) + topW * t) * 0.5;
    for (const sx of [-1.05, 1.05]) {
      // Front face anchors (+Z)
      const anchorF = new THREE.Mesh(starGeo, darkIronMat);
      anchorF.position.set(sx, ty, halfFace + 0.02);
      root.add(anchorF);

      // Side face anchors (-X and +X)
      const anchorL = new THREE.Mesh(starGeo, darkIronMat);
      anchorL.rotation.y = Math.PI * 0.5;
      anchorL.position.set(-halfFace - 0.02, ty, sx);
      root.add(anchorL);

      const anchorR = new THREE.Mesh(starGeo, darkIronMat);
      anchorR.rotation.y = Math.PI * 0.5;
      anchorR.position.set(halfFace + 0.02, ty, sx);
      root.add(anchorR);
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

  // 7. Arched Side Firebox Portals (-X and +X faces)
  const sideY = 1.45;
  const sideT = sideY / stoneH;
  const sideXAtArch = (baseW * (1 - sideT) + topW * sideT) * 0.5;

  const leftFirebox = createArchedPortal({
    width: 1.1,
    height: 1.48,
    depth: 0.9,
    brickMat: firebrickMat,
    darkInteriorMat,
    ironMat: darkIronMat,
    stoneMat: capStoneMat,
    isFrontDraw: false,
  });
  leftFirebox.position.set(-sideXAtArch, sideY, 0.35);
  leftFirebox.rotation.y = -Math.PI * 0.5;
  root.add(leftFirebox);

  const rightFirebox = createArchedPortal({
    width: 1.1,
    height: 1.48,
    depth: 0.9,
    brickMat: firebrickMat,
    darkInteriorMat,
    ironMat: darkIronMat,
    stoneMat: capStoneMat,
    isFrontDraw: false,
  });
  rightFirebox.position.set(sideXAtArch, sideY, 0.35);
  rightFirebox.rotation.y = Math.PI * 0.5;
  root.add(rightFirebox);

  // 8. Tall Riveted Cylindrical Metal Stack (4.6 m above stone base)
  const stackBaseY = stoneH + 0.25;
  const stackOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88, 1.05, stackH, 24, 1, true),
    rustedIronMat
  );
  stackOuter.position.y = stackBaseY + stackH * 0.5;
  stackOuter.castShadow = true;
  stackOuter.receiveShadow = true;
  root.add(stackOuter);

  // Dark inner flue wall
  const stackInner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.84, 1.0, stackH - 0.04, 20, 1, true),
    darkInteriorMat
  );
  stackInner.material = darkInteriorMat.clone();
  stackInner.material.side = THREE.BackSide;
  stackInner.position.y = stackBaseY + stackH * 0.5;
  root.add(stackInner);

  // Top rolled iron lip ring & 4 horizontal reinforcing bands
  const rimTorus = new THREE.Mesh(
    new THREE.TorusGeometry(0.88, 0.055, 8, 24),
    darkIronMat
  );
  rimTorus.rotation.x = Math.PI * 0.5;
  rimTorus.position.y = stackBaseY + stackH;
  root.add(rimTorus);

  for (let band = 0; band < 4; band++) {
    const bt = (band + 0.45) / 4;
    const br = 1.05 * (1 - bt) + 0.88 * bt + 0.025;
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(br, br, 0.11, 24),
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

function buildRetainingWallsAndRocks(limestoneMat, capStoneMat, quarryRockMat) {
  const group = new THREE.Group();
  group.name = 'retaining-walls-and-rocks';

  // 1. Five historic stone retaining walls matching RETAINING_WALLS exact bounds
  for (const wall of RETAINING_WALLS) {
    const w = wall.maxX - wall.minX;
    const d = wall.maxZ - wall.minZ;
    const cx = (wall.minX + wall.maxX) * 0.5;
    const cz = (wall.minZ + wall.maxZ) * 0.5;

    const wallGeo = createBatteredBoxGeometry(
      w,
      d,
      w * 0.96,
      d * 0.88,
      wall.height + 0.5,
      0.27
    );
    const wallMesh = new THREE.Mesh(wallGeo, limestoneMat);
    wallMesh.position.set(cx, wall.baseY - 0.5, cz);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    group.add(wallMesh);

    // Dressed stone coping slabs on top
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.98 + 0.16, 0.22, d * 0.9 + 0.16),
      capStoneMat
    );
    cap.position.set(cx, wall.baseY + wall.height + 0.06, cz);
    cap.castShadow = true;
    cap.receiveShadow = true;
    group.add(cap);
  }

  // 2. Stratified limestone rock outcrops jutting from the steep bluff behind kilns
  const rng = createRng(187120);
  const outcropGeo = new THREE.DodecahedronGeometry(1.0, 1);

  for (let i = 0; i < 36; i++) {
    const rx = -48 + rng() * 96;
    // Skip right on top of the walkable east bluff overlook trail
    if (rx > 23.5 && rx < 31.5) continue;
    const rz = -19.5 - rng() * 19.0;
    const ry = getTerrainHeight(rx, rz);

    const rock = new THREE.Mesh(outcropGeo, quarryRockMat);
    const sx = 1.6 + rng() * 3.4;
    const sy = 0.85 + rng() * 1.45;
    const sz = 1.3 + rng() * 2.6;
    rock.scale.set(sx, sy, sz);
    rock.position.set(rx, ry - sy * 0.25, rz);
    rock.rotation.set((rng() - 0.5) * 0.2, rng() * Math.PI, (rng() - 0.5) * 0.2);
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  }

  // 3. Dramatic stepped limestone benches along the quarry bluff across the river
  for (let i = 0; i < 42; i++) {
    const qx = -58 + rng() * 116;
    const qz = 59.0 + rng() * 23.5;
    const qy = getTerrainHeight(qx, qz);

    const ledge = new THREE.Mesh(
      new THREE.BoxGeometry(3.8 + rng() * 5.2, 1.5 + rng() * 2.2, 2.0 + rng() * 3.2),
      quarryRockMat
    );
    ledge.position.set(qx, qy - 0.55, qz);
    ledge.rotation.y = (rng() - 0.5) * 0.26;
    ledge.receiveShadow = true;
    group.add(ledge);
  }

  // 4. Scattered limestone boulders & historic cut blocks near kiln apron edges & riverbank
  const parkBoulders = [
    [-21.2, -12.6, 0.72],
    [-22.6, -13.4, 0.55],
    [20.8, -12.4, 0.68],
    [22.4, -13.1, 0.52],
    [-12.0, 29.8, 0.85],
    [-4.5, 30.6, 0.65],
    [8.2, 30.2, 0.92],
    [19.5, 29.9, 0.78],
    [-26.0, 30.4, 0.82],
    [31.0, 30.8, 0.75],
    [-16.0, 54.5, 1.15],
    [4.0, 55.2, 1.3],
    [24.0, 54.8, 1.05],
  ];
  for (const [bx, bz, bs] of parkBoulders) {
    const by = getTerrainHeight(bx, bz);
    const bMesh = new THREE.Mesh(outcropGeo, capStoneMat);
    bMesh.scale.set(bs * 1.35, bs * 0.68, bs);
    bMesh.position.set(bx, by + bs * 0.2, bz);
    bMesh.rotation.set(0.1, bx * 0.7, 0.08);
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
    group.add(bMesh);
  }

  return group;
}

// ---------------------------------------------------------------------------
// Picnic Shelter, Interpretive Signs, Road, Cordwood & Split-Rail Fences
// ---------------------------------------------------------------------------

function buildPicnicShelter(barnwoodMat, shingleMat, capStoneMat) {
  const group = new THREE.Group();
  const baseY = getTerrainHeight(PICNIC_SHELTER.x, PICNIC_SHELTER.z);
  group.position.set(PICNIC_SHELTER.x, baseY, PICNIC_SHELTER.z);
  group.name = 'picnic-shelter';

  const { width, depth, height } = PICNIC_SHELTER;

  // Concrete pad flush with lawn
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.5, 0.28, depth + 0.5),
    capStoneMat
  );
  pad.position.y = -0.04;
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

  // Pitched gabled cedar-shingle roof (2 sloped roof panels + gable triangles)
  const ridgeRaise = 1.15;
  const halfSpan = depth * 0.5 + 0.55;
  const slopeLen = Math.hypot(halfSpan, ridgeRaise);
  const slopeAngle = Math.atan2(ridgeRaise, halfSpan);
  const roofPanelGeo = new THREE.BoxGeometry(width + 1.0, 0.14, slopeLen);

  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(roofPanelGeo, shingleMat);
    panel.position.set(
      0,
      eaveY + ridgeRaise * 0.5 + 0.08,
      side * (halfSpan * 0.5)
    );
    panel.rotation.x = side * slopeAngle;
    panel.castShadow = true;
    panel.receiveShadow = true;
    group.add(panel);
  }

  // Ridge beam cap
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

    const top = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.08, 0.92),
      barnwoodMat
    );
    top.position.y = 0.76;
    top.castShadow = true;
    top.receiveShadow = true;
    table.add(top);

    for (const bz of [-0.74, 0.74]) {
      const bench = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 0.07, 0.32),
        barnwoodMat
      );
      bench.position.set(0, 0.44, bz);
      bench.castShadow = true;
      bench.receiveShadow = true;
      table.add(bench);
    }

    for (const lx of [-0.72, 0.72]) {
      const cross = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.09, 1.6),
        barnwoodMat
      );
      cross.position.set(lx, 0.36, 0);
      table.add(cross);

      for (const lz of [-0.36, 0.36]) {
        const leg = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, 0.8, 0.1),
          barnwoodMat
        );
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

    // Twin weathered support posts
    const postGeo = new THREE.BoxGeometry(0.1, 1.18, 0.1);
    for (const px of [-0.46, 0.46]) {
      const post = new THREE.Mesh(postGeo, barnwoodMat);
      post.position.set(px, 0.56, 0);
      post.castShadow = true;
      post.receiveShadow = true;
      sg.add(post);
    }

    // Tilted wayside lectern frame + painted graphic panel
    const panelGroup = new THREE.Group();
    panelGroup.position.set(0, 1.12, 0.04);
    panelGroup.rotation.x = -0.62;

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(1.22, 0.78, 0.07),
      darkIronMat
    );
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
  const width = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX;
  const roadGeo = new THREE.PlaneGeometry(width, 7.0, 24, 1);
  roadGeo.rotateX(-Math.PI / 2);

  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTexture,
    roughness: 0.88,
    metalness: 0.04,
  });

  const road = new THREE.Mesh(roadGeo, roadMat);
  road.position.set(0, 0.035, 21.0);
  road.receiveShadow = true;
  road.name = 'highway-61';
  return road;
}

function buildFencesAndCordwood(barnwoodMat) {
  const group = new THREE.Group();
  group.name = 'fences-and-cordwood';

  const postGeo = new THREE.CylinderGeometry(0.075, 0.085, 1.15, 7);
  const railGeo = new THREE.CylinderGeometry(0.048, 0.052, 2.75, 6);
  railGeo.rotateZ(Math.PI * 0.5);

  // Split-rail fence along roadside park border (leaving a wide center entry gap)
  const fenceSpans = [
    [-42, -13, 16.4],
    [13, 42, 16.4],
  ];

  for (const [startX, endX, fz] of fenceSpans) {
    const step = 2.65;
    for (let x = startX; x <= endX; x += step) {
      const y = getTerrainHeight(x, fz);
      const post = new THREE.Mesh(postGeo, barnwoodMat);
      post.position.set(x, y + 0.48, fz);
      post.castShadow = true;
      group.add(post);

      if (x + step <= endX) {
        const nextY = getTerrainHeight(x + step, fz);
        const midY = (y + nextY) * 0.5;
        for (const ry of [0.38, 0.78]) {
          const rail = new THREE.Mesh(railGeo, barnwoodMat);
          rail.position.set(x + step * 0.5, midY + ry, fz);
          rail.castShadow = true;
          group.add(rail);
        }
      }
    }
  }

  // Stacked historic oak cordwood piles near the east & west kiln flanks
  const logGeo = new THREE.CylinderGeometry(0.09, 0.1, 1.35, 7);
  logGeo.rotateX(Math.PI * 0.5);
  const barkMat = new THREE.MeshStandardMaterial({
    color: 0x5c4632,
    roughness: 0.94,
  });

  const cordwoodLocations = [
    [-21.5, -13.2, 0.18],
    [21.2, -13.3, -0.22],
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
// Diverse Midwestern Trees, Pines/Cedars & Riverbank Foliage
// ---------------------------------------------------------------------------

function buildTreesAndFoliage() {
  const group = new THREE.Group();
  group.name = 'trees-and-foliage';
  const rng = createRng(187199);

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x4f3d2d,
    roughness: 0.95,
  });
  const oakLeafMats = [
    new THREE.MeshStandardMaterial({ color: 0x3b6331, roughness: 0.86 }),
    new THREE.MeshStandardMaterial({ color: 0x4d7838, roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: 0x5d823b, roughness: 0.86 }),
    new THREE.MeshStandardMaterial({ color: 0x6f7e34, roughness: 0.88 }),
  ];
  const cedarMat = new THREE.MeshStandardMaterial({
    color: 0x2b4a2f,
    roughness: 0.9,
  });
  const reedMat = new THREE.MeshStandardMaterial({
    color: 0x566c36,
    roughness: 0.9,
  });

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.32, 1.0, 7);
  const foliageGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const coneGeo = new THREE.ConeGeometry(1.0, 1.0, 7);

  function addBroadleafTree(x, z, scale = 1.0) {
    const y = getTerrainHeight(x, z);
    const tree = new THREE.Group();
    tree.position.set(x, y - 0.15, z);

    const trunkH = (2.8 + rng() * 1.4) * scale;
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.scale.set(scale, trunkH, scale);
    trunk.position.y = trunkH * 0.5;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    const leafMat = oakLeafMats[Math.floor(rng() * oakLeafMats.length)];
    const crownClusters = 4 + Math.floor(rng() * 3);
    for (let c = 0; c < crownClusters; c++) {
      const puff = new THREE.Mesh(foliageGeo, leafMat);
      const r = (1.35 + rng() * 0.95) * scale;
      puff.scale.set(r * 1.15, r * 0.86, r * 1.1);
      const angle = (c / crownClusters) * Math.PI * 2 + rng() * 0.5;
      const dist = c === 0 ? 0 : (0.75 + rng() * 0.85) * scale;
      puff.position.set(
        Math.cos(angle) * dist,
        trunkH + (0.6 + rng() * 1.1) * scale,
        Math.sin(angle) * dist
      );
      puff.castShadow = true;
      puff.receiveShadow = true;
      tree.add(puff);
    }
    group.add(tree);
  }

  function addCedarTree(x, z, scale = 1.0) {
    const y = getTerrainHeight(x, z);
    const tree = new THREE.Group();
    tree.position.set(x, y - 0.15, z);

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
      cone.castShadow = true;
      cone.receiveShadow = true;
      tree.add(cone);
    }
    group.add(tree);
  }

  // Curated park perimeter & picnic grove trees (clear of pathways, signs, kiln sightlines)
  const parkTrees = [
    [-36, 9, 1.25, 'oak'],
    [-38, -2, 1.35, 'oak'],
    [-33, -10, 1.15, 'oak'],
    [-32, 13, 1.1, 'oak'],
    [-21, 13.5, 1.0, 'oak'],
    [-35, 3, 1.05, 'cedar'],
    [25, 12.5, 1.2, 'oak'],
    [33, 8, 1.3, 'oak'],
    [39, 1, 1.25, 'oak'],
    [36, -8, 1.15, 'cedar'],
    [42, -16, 1.2, 'oak'],
    [41, 13, 1.1, 'oak'],
    [-43, 12, 1.2, 'oak'],
    [16, 12.8, 0.92, 'oak'],
  ];
  for (const [tx, tz, ts, kind] of parkTrees) {
    if (kind === 'cedar') addCedarTree(tx, tz, ts);
    else addBroadleafTree(tx, tz, ts);
  }

  // Bluff crest forest framing the skyline behind the 4 lime kilns
  for (let i = 0; i < 36; i++) {
    const bx = -58 + rng() * 116;
    const bz = -27.5 - rng() * 20.0;
    // Keep the east bluff overlook trail clearing open
    if (bx > 23 && bx < 33 && bz > -32) continue;
    const scale = 0.95 + rng() * 0.65;
    if (rng() > 0.42) addBroadleafTree(bx, bz, scale);
    else addCedarTree(bx, bz, scale * 0.92);
  }

  // Riverbank cottonwoods & willows (keeping central river/quarry view framed nicely)
  const bankTrees = [
    [-44, 28.5, 1.25],
    [-34, 29.2, 1.1],
    [-22, 29.6, 0.95],
    [24, 29.2, 1.15],
    [36, 28.8, 1.3],
    [47, 29.4, 1.2],
    [-48, 56.5, 1.3],
    [-26, 56.8, 1.1],
    [28, 56.4, 1.2],
    [48, 56.6, 1.25],
  ];
  for (const [rx, rz, rs] of bankTrees) {
    addBroadleafTree(rx, rz, rs);
  }

  // Quarry ridge crowning treeline across the Maquoketa River
  for (let i = 0; i < 32; i++) {
    const qx = -60 + rng() * 120;
    const qz = 78.5 + rng() * 8.5;
    const scale = 1.05 + rng() * 0.7;
    if (rng() > 0.35) addBroadleafTree(qx, qz, scale);
    else addCedarTree(qx, qz, scale);
  }

  // Riverbank shrubs & reed tufts along the shoreline
  const reedGeo = new THREE.ConeGeometry(0.22, 1.05, 5);
  for (let i = 0; i < 42; i++) {
    const rx = -52 + rng() * 104;
    const nearSide = rng() > 0.45;
    const rz = nearSide ? 30.2 + rng() * 2.4 : 53.2 + rng() * 2.4;
    const ry = getTerrainHeight(rx, rz);
    if (ry < RIVER_WATER_Y - 0.3) continue;

    const cluster = new THREE.Mesh(reedGeo, reedMat);
    cluster.scale.set(0.8 + rng() * 1.1, 0.7 + rng() * 0.85, 0.8 + rng() * 1.1);
    cluster.position.set(rx, ry + 0.35, rz);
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

  const sunLight = new THREE.DirectionalLight(0xfff4e0, 2.55);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 190;
  sunLight.shadow.camera.left = -46;
  sunLight.shadow.camera.right = 46;
  sunLight.shadow.camera.top = 46;
  sunLight.shadow.camera.bottom = -46;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.03;
  group.add(sunLight);
  group.add(sunLight.target);
  sunLight.target.position.set(0, 2, -6);

  const hemiLight = new THREE.HemisphereLight(0x8bc0f2, 0x5c6848, 0.85);
  group.add(hemiLight);

  const ambientLight = new THREE.AmbientLight(0xdbe9f6, 0.34);
  group.add(ambientLight);

  const fog = new THREE.FogExp2(0xc2d8e8, 0.0042);
  scene.fog = fog;

  // 3. Terrain, Highway, River, Retaining Walls & Quarry Bluff
  const terrain = createTerrain(groundDetailMap);
  group.add(terrain);

  const highway = buildHighwayRibbon(roadMap);
  group.add(highway);

  const river = createRiverWater();
  group.add(river.mesh);

  const wallsAndRocks = buildRetainingWallsAndRocks(
    limestoneMat,
    capStoneMat,
    quarryRockMat
  );
  group.add(wallsAndRocks);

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

    sunLight.position.copy(sunVec).multiplyScalar(78);
    sunLight.position.z -= 6;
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
