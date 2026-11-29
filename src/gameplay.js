import * as THREE from 'three';
import {
  INFO_POINTS,
  SKY_PRESET_CONFIG,
  getTerrainHeight,
  getElevationFeet,
  getZoneName,
  getNearestInfoPoint,
  createInfoTracker,
  getLatLon,
  getCompassInfo,
} from './site_math.js';

const UNDISCOVERED_STYLE = {
  color: 0xffd27a,
  emissive: 0xeb9524,
  wire: 0xffd88a,
  ring: 0xf4a836,
  aura: 0xffb347,
};

const DISCOVERED_STYLE = {
  color: 0x7ef0c7,
  emissive: 0x1ba374,
  wire: 0x8ef5d0,
  ring: 0x38c994,
  aura: 0x38d89f,
};

const PROXIMITY_RADIUS = 5.2;

function createGlowTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      2,
      size * 0.5,
      size * 0.5,
      size * 0.5
    );
    grad.addColorStop(0, 'rgba(255, 250, 232, 0.95)');
    grad.addColorStop(0.32, 'rgba(255, 215, 140, 0.52)');
    grad.addColorStop(0.7, 'rgba(255, 180, 90, 0.14)');
    grad.addColorStop(1, 'rgba(255, 180, 90, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function formatCameraLabel(mode) {
  if (!mode) return 'Follow';
  const normalized = String(mode).toLowerCase();
  if (normalized === 'follow' || normalized === 'third' || normalized === 'third-person') {
    return 'Follow';
  }
  if (
    normalized === 'first' ||
    normalized === 'first-person' ||
    normalized === 'firstperson' ||
    normalized === 'fp'
  ) {
    return 'First-Person';
  }
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

function formatSkyLabel(presetId) {
  const cfg = SKY_PRESET_CONFIG && SKY_PRESET_CONFIG[presetId];
  if (cfg && cfg.label) return cfg.label;
  if (!presetId) return 'Daylight';
  const str = String(presetId);
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Pure Web Audio procedural soundscape for Hurstville Lime Kilns:
 * - Lazy AudioContext creation strictly on user gesture
 * - Iowa prairie/valley breeze + daytime birdsong OR nighttime cricket trills
 * - Kiln firebox rumble + stochastic wood-fire crackle attenuated by distance to kilns
 * - Warm harmonic discovery chime on newly collected plaques
 */
function createAudioEngine() {
  let ctx = null;
  let enabled = false;
  let initialized = false;

  let masterGain = null;
  let windGain = null;
  let windFilter = null;
  let windLfo = null;
  let windSource = null;

  let fireRumbleGain = null;
  let fireRumbleSource = null;
  let crackleBuffer = null;

  let natureTimer = 1.4;
  let crackleTimer = 0.12;

  function createNoiseBuffer(audioCtx, durationSec, pink = true) {
    const length = Math.max(1, Math.floor(audioCtx.sampleRate * durationSec));
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);

    if (!pink) {
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    // Paul Kellet's refined pink noise approximation
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  function initGraph() {
    if (initialized) return true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      ctx = new AudioCtx();

      masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      masterGain.connect(ctx.destination);

      const pinkBuf = createNoiseBuffer(ctx, 3.5, true);
      crackleBuffer = createNoiseBuffer(ctx, 0.25, false);

      // 1) Gentle Iowa Valley Breeze
      windSource = ctx.createBufferSource();
      windSource.buffer = pinkBuf;
      windSource.loop = true;

      windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.setValueAtTime(340, ctx.currentTime);
      windFilter.Q.setValueAtTime(0.75, ctx.currentTime);

      windLfo = ctx.createOscillator();
      windLfo.type = 'sine';
      windLfo.frequency.setValueAtTime(0.11, ctx.currentTime);
      const windLfoGain = ctx.createGain();
      windLfoGain.gain.setValueAtTime(115, ctx.currentTime);
      windLfo.connect(windLfoGain);
      windLfoGain.connect(windFilter.frequency);

      windGain = ctx.createGain();
      windGain.gain.setValueAtTime(0.16, ctx.currentTime);

      windSource.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(masterGain);

      windSource.start();
      windLfo.start();

      // 2) Kiln Firebox Warm Rumble
      fireRumbleSource = ctx.createBufferSource();
      fireRumbleSource.buffer = pinkBuf;
      fireRumbleSource.loop = true;

      const rumbleLp = ctx.createBiquadFilter();
      rumbleLp.type = 'lowpass';
      rumbleLp.frequency.setValueAtTime(135, ctx.currentTime);
      rumbleLp.Q.setValueAtTime(1.1, ctx.currentTime);

      fireRumbleGain = ctx.createGain();
      fireRumbleGain.gain.setValueAtTime(0.0001, ctx.currentTime);

      fireRumbleSource.connect(rumbleLp);
      rumbleLp.connect(fireRumbleGain);
      fireRumbleGain.connect(masterGain);

      fireRumbleSource.start();

      initialized = true;
      return true;
    } catch {
      return false;
    }
  }

  function makePanner(panValue) {
    if (ctx && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, panValue)), ctx.currentTime);
      panner.connect(masterGain);
      return panner;
    }
    return masterGain;
  }

  function triggerBirdsong(skyPreset) {
    if (!ctx || !enabled || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime + 0.02;
      const dest = makePanner((Math.random() - 0.5) * 1.4);
      const notes = 2 + Math.floor(Math.random() * 3);
      const baseFreq = 2150 + Math.random() * 1150;
      const ampScale = skyPreset === 'overcast' ? 0.65 : 1.0;

      let cursor = now;
      for (let i = 0; i < notes; i++) {
        const dur = 0.085 + Math.random() * 0.09;
        const f0 = baseFreq * (0.9 + Math.random() * 0.34);
        const f1 = f0 * (Math.random() > 0.45 ? 1.22 : 0.82);

        const carrier = ctx.createOscillator();
        carrier.type = 'sine';
        carrier.frequency.setValueAtTime(f0, cursor);
        carrier.frequency.exponentialRampToValueAtTime(f1, cursor + dur);

        const mod = ctx.createOscillator();
        mod.type = 'triangle';
        mod.frequency.setValueAtTime(18 + Math.random() * 14, cursor);
        const modGain = ctx.createGain();
        modGain.gain.setValueAtTime(55, cursor);
        mod.connect(modGain);
        modGain.connect(carrier.frequency);

        const env = ctx.createGain();
        const peak = (0.026 + Math.random() * 0.018) * ampScale;
        env.gain.setValueAtTime(0.0001, cursor);
        env.gain.linearRampToValueAtTime(peak, cursor + dur * 0.25);
        env.gain.exponentialRampToValueAtTime(0.0001, cursor + dur);

        carrier.connect(env);
        env.connect(dest);

        carrier.start(cursor);
        mod.start(cursor);
        carrier.stop(cursor + dur + 0.02);
        mod.stop(cursor + dur + 0.02);

        cursor += dur + 0.045 + Math.random() * 0.06;
      }
    } catch {
      // Ignore transient Web Audio scheduling errors
    }
  }

  function triggerCricketTrill() {
    if (!ctx || !enabled || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime + 0.02;
      const dest = makePanner((Math.random() - 0.5) * 1.5);
      const carrierFreq = 3950 + Math.random() * 520;
      const pulses = 3 + Math.floor(Math.random() * 2);

      let cursor = now;
      for (let i = 0; i < pulses; i++) {
        const pulseDur = 0.036;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(carrierFreq, cursor);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, cursor);
        env.gain.linearRampToValueAtTime(0.016, cursor + 0.008);
        env.gain.exponentialRampToValueAtTime(0.0001, cursor + pulseDur);

        osc.connect(env);
        env.connect(dest);
        osc.start(cursor);
        osc.stop(cursor + pulseDur + 0.01);

        cursor += pulseDur + 0.022;
      }
    } catch {
      // Ignore transient Web Audio scheduling errors
    }
  }

  function triggerFireCrackle(proximity) {
    if (!ctx || !enabled || ctx.state !== 'running' || !crackleBuffer) return;
    try {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = crackleBuffer;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600 + Math.random() * 3000, now);
      bp.Q.setValueAtTime(2.6 + Math.random() * 3.0, now);

      const dur = 0.012 + Math.random() * 0.024;
      const peak = (0.04 + Math.random() * 0.08) * proximity;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.003);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(bp);
      bp.connect(env);
      env.connect(masterGain);

      const offset = Math.random() * Math.max(0.01, crackleBuffer.duration - dur - 0.01);
      src.start(now, offset, dur + 0.005);
    } catch {
      // Ignore transient Web Audio scheduling errors
    }
  }

  function computeKilnProximity(playerPos, kilnPositions) {
    if (!playerPos || !Array.isArray(kilnPositions) || kilnPositions.length === 0) {
      return 0.6;
    }
    let minDistSq = Infinity;
    for (let i = 0; i < kilnPositions.length; i++) {
      const k = kilnPositions[i];
      if (!k) continue;
      const dx = playerPos.x - k.x;
      const dz = playerPos.z - k.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDistSq) minDistSq = dSq;
    }
    if (!Number.isFinite(minDistSq)) return 0.6;
    const dist = Math.sqrt(minDistSq);
    return Math.max(0.14, Math.min(1.0, 1 - (dist - 7) / 48));
  }

  return {
    setEnabled(nextEnabled) {
      const target = Boolean(nextEnabled);
      if (target) {
        if (!initGraph()) {
          enabled = false;
          return false;
        }
        enabled = true;
        try {
          if (ctx && ctx.state === 'suspended') {
            const p = ctx.resume();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          }
          if (masterGain && ctx) {
            masterGain.gain.setTargetAtTime(0.58, ctx.currentTime, 0.14);
          }
        } catch {
          // Safely ignore audio resume restrictions
        }
        return true;
      }

      enabled = false;
      try {
        if (masterGain && ctx) {
          masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
        }
      } catch {
        // Safely ignore
      }
      return false;
    },

    isEnabled() {
      return enabled;
    },

    playDiscoveryChime() {
      if (!ctx || !enabled || ctx.state !== 'running') return;
      try {
        const now = ctx.currentTime + 0.01;
        const notes = [587.33, 880.0]; // D5 -> A5 warm heritage bell fifth
        notes.forEach((freq, idx) => {
          const start = now + idx * 0.11;
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, start);

          const harmonic = ctx.createOscillator();
          harmonic.type = 'triangle';
          harmonic.frequency.setValueAtTime(freq * 2, start);

          const oscGain = ctx.createGain();
          oscGain.gain.setValueAtTime(0.0001, start);
          oscGain.gain.linearRampToValueAtTime(0.11, start + 0.015);
          oscGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.95);

          const harmGain = ctx.createGain();
          harmGain.gain.setValueAtTime(0.0001, start);
          harmGain.gain.linearRampToValueAtTime(0.028, start + 0.01);
          harmGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45);

          osc.connect(oscGain);
          harmonic.connect(harmGain);
          oscGain.connect(masterGain);
          harmGain.connect(masterGain);

          osc.start(start);
          harmonic.start(start);
          osc.stop(start + 1.0);
          harmonic.stop(start + 0.5);
        });
      } catch {
        // Ignore transient errors
      }
    },

    update(dt, skyPreset, operatingMode, playerPos, kilnPositions) {
      if (!enabled || !ctx || ctx.state !== 'running') return;

      const now = ctx.currentTime;
      const isNight = skyPreset === 'night';

      // Adjust breeze bed slightly by weather/time
      if (windGain && windFilter) {
        const targetWind = skyPreset === 'overcast' ? 0.21 : isNight ? 0.12 : 0.15;
        windGain.gain.setTargetAtTime(targetWind, now, 0.4);
      }

      // Schedule nature voice (birdsong by day, crickets at night)
      natureTimer -= dt;
      if (natureTimer <= 0) {
        if (isNight) {
          triggerCricketTrill();
          natureTimer = 0.85 + Math.random() * 1.45;
        } else {
          triggerBirdsong(skyPreset);
          natureTimer = 2.4 + Math.random() * 3.8;
        }
      }

      // Kiln firebox rumble + stochastic crackle modulated by distance
      const proximity = computeKilnProximity(playerPos, kilnPositions);
      if (fireRumbleGain) {
        const targetFire = operatingMode ? 0.34 * proximity : 0.0001;
        fireRumbleGain.gain.setTargetAtTime(targetFire, now, 0.22);
      }

      if (operatingMode) {
        crackleTimer -= dt;
        if (crackleTimer <= 0) {
          triggerFireCrackle(proximity);
          crackleTimer = 0.045 + Math.random() * 0.22;
        }
      }
    },

    dispose() {
      enabled = false;
      try {
        if (windSource) windSource.stop();
        if (windLfo) windLfo.stop();
        if (fireRumbleSource) fireRumbleSource.stop();
        if (ctx && ctx.state !== 'closed') {
          const p = ctx.close();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
      } catch {
        // Safely ignore cleanup errors
      }
      ctx = null;
      initialized = false;
    },
  };
}

export function createGameplay({ scene, camera, domElement, world, player }) {
  const tracker = createInfoTracker(INFO_POINTS);
  const audio = createAudioEngine();

  const pointsById = new Map();
  for (const pt of INFO_POINTS) {
    pointsById.set(pt.id, pt);
  }

  // DOM References
  const elZone = document.getElementById('hud-zone');
  const elAltitude = document.getElementById('hud-altitude');
  const elCoords = document.getElementById('hud-coords');
  const elCompass = document.getElementById('hud-compass');
  const elProgress = document.getElementById('hud-progress');
  const elProgressDot = document.getElementById('hud-progress-dot');
  const elProgressFill = document.getElementById('hud-progress-fill');
  const elBtnSkyLabel = document.getElementById('btn-sky-label');
  const elBtnOperating = document.getElementById('btn-operating');
  const elBtnOperatingLabel = document.getElementById('btn-operating-label');
  const elBtnCameraLabel = document.getElementById('btn-camera-label');
  const elBtnAudio = document.getElementById('btn-audio');
  const elBtnAudioLabel = document.getElementById('btn-audio-label');

  const elTitlePanel = document.querySelector('.hud-title-panel');
  const elBtnTelemetryToggle = document.getElementById('btn-telemetry-toggle');
  const elBtnFieldGuide = document.getElementById('btn-field-guide');
  const elBtnCloseGuide = document.getElementById('btn-close-guide');
  const elDrawer = document.getElementById('field-guide-drawer');
  const elDrawerSubtitle = document.getElementById('drawer-subtitle');
  const elGuideList = document.getElementById('field-guide-list');

  const elProximityPrompt = document.getElementById('proximity-prompt');
  const elProximityTitle = document.getElementById('proximity-title');
  const elTooltip = document.getElementById('plaque-tooltip');

  const elModal = document.getElementById('plaque-modal');
  const elModalClose = document.getElementById('btn-close-modal');
  const elModalDone = document.getElementById('btn-modal-done');
  const elPlaqueBadge = document.getElementById('plaque-badge');
  const elPlaqueNumber = document.getElementById('plaque-number');
  const elPlaqueTitle = document.getElementById('plaque-title');
  const elPlaqueSubtitle = document.getElementById('plaque-subtitle');
  const elPlaqueSummary = document.getElementById('plaque-summary');
  const elPlaqueFacts = document.getElementById('plaque-facts');
  const elPlaqueCollectedStatus = document.getElementById('plaque-collected-status');

  // Shared 3D Marker Geometries & Base Materials
  const plaquesGroup = new THREE.Group();
  plaquesGroup.name = 'info-plaques-group';
  scene.add(plaquesGroup);

  const glowTexture = createGlowTexture();

  const plinthGeo = new THREE.CylinderGeometry(0.32, 0.42, 0.36, 8);
  const postGeo = new THREE.BoxGeometry(0.14, 1.02, 0.14);
  const lecternGeo = new THREE.BoxGeometry(0.58, 0.07, 0.38);
  const plateGeo = new THREE.BoxGeometry(0.48, 0.02, 0.28);
  const diamondGeo = new THREE.OctahedronGeometry(0.32, 0);
  const wireGeo = new THREE.OctahedronGeometry(0.41, 0);
  const ringGeo = new THREE.RingGeometry(0.52, 0.67, 32);
  const rippleGeo = new THREE.RingGeometry(0.68, 0.78, 32);
  const touchSphereGeo = new THREE.SphereGeometry(0.88, 10, 8);

  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x8e8677,
    roughness: 0.88,
    metalness: 0.05,
  });
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x4b3a2c,
    roughness: 0.86,
    metalness: 0.08,
  });
  const plateMat = new THREE.MeshStandardMaterial({
    color: 0xc59a50,
    roughness: 0.42,
    metalness: 0.58,
  });
  const hitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });

  const markers = new Map();
  const hitMeshes = [];
  const disposableGeos = [
    plinthGeo,
    postGeo,
    lecternGeo,
    plateGeo,
    diamondGeo,
    wireGeo,
    ringGeo,
    rippleGeo,
    touchSphereGeo,
  ];
  const disposableMats = [plinthMat, postMat, plateMat, hitMat];

  INFO_POINTS.forEach((point, index) => {
    const groundY = getTerrainHeight(point.x, point.z);
    const yOffset = typeof point.yOffset === 'number' ? point.yOffset : 2.15;

    const root = new THREE.Group();
    root.position.set(point.x, groundY, point.z);
    root.name = `info-marker-${point.id}`;

    // Stone plinth
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = 0.18;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    plinth.userData.infoPointId = point.id;
    root.add(plinth);
    hitMeshes.push(plinth);

    // Timber marker post
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.y = 0.82;
    post.castShadow = true;
    post.receiveShadow = true;
    post.userData.infoPointId = point.id;
    root.add(post);
    hitMeshes.push(post);

    // Angled lectern head + brass plate
    const lecternGroup = new THREE.Group();
    lecternGroup.position.set(0, 1.32, 0);
    lecternGroup.rotation.x = 0.42;

    const lectern = new THREE.Mesh(lecternGeo, postMat);
    lectern.castShadow = true;
    lectern.userData.infoPointId = point.id;
    lecternGroup.add(lectern);
    hitMeshes.push(lectern);

    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.y = 0.04;
    plate.userData.infoPointId = point.id;
    lecternGroup.add(plate);
    hitMeshes.push(plate);

    root.add(lecternGroup);

    // Floating luminous beveled diamond emblem
    const emblemGroup = new THREE.Group();
    emblemGroup.position.y = yOffset;

    const diamondMat = new THREE.MeshStandardMaterial({
      color: UNDISCOVERED_STYLE.color,
      emissive: UNDISCOVERED_STYLE.emissive,
      emissiveIntensity: 0.95,
      roughness: 0.24,
      metalness: 0.36,
    });
    disposableMats.push(diamondMat);

    const diamond = new THREE.Mesh(diamondGeo, diamondMat);
    diamond.scale.set(0.78, 1.18, 0.42);
    diamond.castShadow = false;
    diamond.userData.infoPointId = point.id;
    emblemGroup.add(diamond);
    hitMeshes.push(diamond);

    const wireMat = new THREE.MeshBasicMaterial({
      color: UNDISCOVERED_STYLE.wire,
      wireframe: true,
      transparent: true,
      opacity: 0.55,
    });
    disposableMats.push(wireMat);

    const wireFrame = new THREE.Mesh(wireGeo, wireMat);
    wireFrame.scale.set(0.84, 1.24, 0.48);
    emblemGroup.add(wireFrame);

    const auraMat = new THREE.SpriteMaterial({
      map: glowTexture,
      color: UNDISCOVERED_STYLE.aura,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposableMats.push(auraMat);

    const auraSprite = new THREE.Sprite(auraMat);
    auraSprite.scale.set(1.55, 1.55, 1);
    emblemGroup.add(auraSprite);

    root.add(emblemGroup);

    // Pulsing ground ring halo + expanding ripple ring
    const ringMat = new THREE.MeshBasicMaterial({
      color: UNDISCOVERED_STYLE.ring,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });
    disposableMats.push(ringMat);

    const groundRing = new THREE.Mesh(ringGeo, ringMat);
    groundRing.rotation.x = -Math.PI / 2;
    groundRing.position.y = 0.06;
    groundRing.userData.infoPointId = point.id;
    root.add(groundRing);
    hitMeshes.push(groundRing);

    const rippleMat = new THREE.MeshBasicMaterial({
      color: UNDISCOVERED_STYLE.ring,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    disposableMats.push(rippleMat);

    const rippleRing = new THREE.Mesh(rippleGeo, rippleMat);
    rippleRing.rotation.x = -Math.PI / 2;
    rippleRing.position.y = 0.05;
    root.add(rippleRing);

    // Generous invisible click cylinder + enlarged touch hit-sphere for phone taps
    const hitHeight = yOffset + 0.95;
    const hitGeo = new THREE.CylinderGeometry(0.82, 0.82, hitHeight, 8);
    disposableGeos.push(hitGeo);
    const hitVolume = new THREE.Mesh(hitGeo, hitMat);
    hitVolume.position.y = hitHeight * 0.5;
    hitVolume.userData.infoPointId = point.id;
    root.add(hitVolume);
    hitMeshes.push(hitVolume);

    const touchHitSphere = new THREE.Mesh(touchSphereGeo, hitMat);
    touchHitSphere.position.y = yOffset;
    touchHitSphere.userData.infoPointId = point.id;
    root.add(touchHitSphere);
    hitMeshes.push(touchHitSphere);

    plaquesGroup.add(root);

    markers.set(point.id, {
      point,
      root,
      emblemGroup,
      diamondMat,
      wireMat,
      auraMat,
      auraSprite,
      ringMat,
      rippleRing,
      rippleMat,
      baseYOffset: yOffset,
      phase: index * 0.85,
      hoverScale: 1,
    });
  });

  // Interaction & UI state
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  let modalOpen = false;
  let drawerOpen = false;
  let activePointId = null;
  let hoveredPointId = null;
  let nearestPointId = null;
  let lastZoneText = '';
  let lastAltitudeText = '';
  let lastCoordsText = '';
  let lastCompassText = '';
  let lastProximityId = null;
  let lastProximityVisible = false;

  function readProgress() {
    const raw = tracker.getProgress();
    const collectedIds = tracker.getCollectedIds();
    if (raw && typeof raw === 'object') {
      const collected =
        typeof raw.collected === 'number'
          ? raw.collected
          : typeof raw.count === 'number'
            ? raw.count
            : collectedIds.length;
      const total = typeof raw.total === 'number' ? raw.total : INFO_POINTS.length;
      return {
        ...raw,
        collected,
        total,
        ratio: total > 0 ? collected / total : 0,
      };
    }
    const collected = collectedIds.length;
    const total = INFO_POINTS.length;
    return {
      collected,
      total,
      ratio: total > 0 ? collected / total : 0,
    };
  }

  function applyMarkerDiscoveredVisual(id) {
    const marker = markers.get(id);
    if (!marker) return;
    const style = tracker.isCollected(id) ? DISCOVERED_STYLE : UNDISCOVERED_STYLE;
    marker.diamondMat.color.setHex(style.color);
    marker.diamondMat.emissive.setHex(style.emissive);
    marker.wireMat.color.setHex(style.wire);
    marker.ringMat.color.setHex(style.ring);
    marker.rippleMat.color.setHex(style.ring);
    marker.auraMat.color.setHex(style.aura);
  }

  function syncOverlayBodyClass() {
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('has-overlay-open', drawerOpen || modalOpen);
    }
  }

  function setDrawerOpen(nextOpen) {
    drawerOpen = Boolean(nextOpen);
    if (elDrawer) {
      elDrawer.classList.toggle('is-open', drawerOpen);
      elDrawer.setAttribute('aria-hidden', String(!drawerOpen));
    }
    if (elBtnFieldGuide) {
      elBtnFieldGuide.setAttribute('aria-expanded', String(drawerOpen));
    }
    syncOverlayBodyClass();
  }

  function teleportToPoint(point) {
    if (!point || !player || typeof player.teleport !== 'function') return;
    // Offset ~3.2m toward the central kiln yard so player stands cleanly in front of the post
    const refX = 0;
    const refZ = 10;
    let dx = refX - point.x;
    let dz = refZ - point.z;
    const len = Math.hypot(dx, dz);
    if (len > 0.1) {
      dx /= len;
      dz /= len;
    } else {
      dx = 0;
      dz = 1;
    }
    const tx = point.x + dx * 3.2;
    const tz = point.z + dz * 3.2;
    const yaw = Math.atan2(tx - point.x, tz - point.z);
    player.teleport(tx, tz, yaw);
    setDrawerOpen(false);
    syncHud();
  }

  function renderFieldGuideList() {
    if (!elGuideList) return;
    elGuideList.innerHTML = '';

    INFO_POINTS.forEach((point, idx) => {
      const discovered = tracker.isCollected(point.id);
      const li = document.createElement('li');
      li.className = discovered ? 'guide-item is-discovered' : 'guide-item';

      const numBadge = document.createElement('span');
      numBadge.className = 'guide-num';
      const displayNum = String(point.number != null ? point.number : idx + 1).padStart(2, '0');
      numBadge.textContent = discovered ? '\u2713' : displayNum;
      numBadge.title = discovered ? `Discovered (#${displayNum})` : `Undiscovered (#${displayNum})`;

      const mainBtn = document.createElement('button');
      mainBtn.type = 'button';
      mainBtn.className = 'guide-main-btn';
      mainBtn.addEventListener('click', () => {
        mainBtn.blur();
        openInfoPoint(point.id);
      });

      const titleEl = document.createElement('div');
      titleEl.className = 'guide-item-title';
      titleEl.textContent = point.title;

      const metaEl = document.createElement('div');
      metaEl.className = 'guide-item-meta';
      const metaParts = [point.category, point.year].filter(Boolean);
      metaEl.textContent = metaParts.join(' \u00B7 ');

      mainBtn.appendChild(titleEl);
      mainBtn.appendChild(metaEl);

      const visitBtn = document.createElement('button');
      visitBtn.type = 'button';
      visitBtn.className = 'guide-visit-btn';
      visitBtn.textContent = 'Visit';
      visitBtn.title = `Teleport near ${point.title}`;
      visitBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        visitBtn.blur();
        teleportToPoint(point);
      });

      li.appendChild(numBadge);
      li.appendChild(mainBtn);
      li.appendChild(visitBtn);
      elGuideList.appendChild(li);
    });
  }

  function hideTooltip() {
    if (elTooltip) {
      elTooltip.classList.remove('is-visible');
      elTooltip.setAttribute('aria-hidden', 'true');
    }
  }

  function syncHud() {
    const progress = readProgress();
    const pct = progress.total > 0 ? (progress.collected / progress.total) * 100 : 0;

    if (elProgress) {
      elProgress.textContent = `${progress.collected} / ${progress.total} Plaques`;
    }
    if (elProgressFill) {
      elProgressFill.style.width = `${pct.toFixed(1)}%`;
    }
    if (elProgressDot) {
      elProgressDot.classList.toggle('is-complete', progress.collected >= progress.total && progress.total > 0);
    }
    if (elDrawerSubtitle) {
      elDrawerSubtitle.textContent = `${progress.collected} of ${progress.total} historical sites discovered`;
    }

    if (elBtnSkyLabel && world && typeof world.getSkyPreset === 'function') {
      elBtnSkyLabel.textContent = formatSkyLabel(world.getSkyPreset());
    }

    if (world && typeof world.getOperatingMode === 'function') {
      const isOp = Boolean(world.getOperatingMode());
      if (elBtnOperatingLabel) {
        elBtnOperatingLabel.textContent = `Operating: ${isOp ? 'On' : 'Off'}`;
      }
      if (elBtnOperating) {
        elBtnOperating.classList.toggle('is-active', isOp);
        elBtnOperating.setAttribute('aria-pressed', String(isOp));
      }
    }

    if (elBtnCameraLabel && player && typeof player.getCameraMode === 'function') {
      elBtnCameraLabel.textContent = formatCameraLabel(player.getCameraMode());
    }

    const audioOn = audio.isEnabled();
    if (elBtnAudioLabel) {
      elBtnAudioLabel.textContent = `Audio: ${audioOn ? 'On' : 'Off'}`;
    }
    if (elBtnAudio) {
      elBtnAudio.classList.toggle('is-audio-active', audioOn);
      elBtnAudio.setAttribute('aria-pressed', String(audioOn));
    }

    if (player && typeof player.getPosition === 'function') {
      const pos = player.getPosition();
      const zone = getZoneName(pos.x, pos.z);
      const altText = `${Math.round(getElevationFeet(pos.y))} ft ASL`;
      const coordsText = getLatLon(pos.x, pos.z).formatted;
      const yaw = typeof player.getYaw === 'function' ? player.getYaw() : 0;
      const comp = getCompassInfo(yaw);
      const compassText = `${comp.cardinal} ${String(comp.degrees).padStart(3, '0')}°`;

      if (elZone && zone !== lastZoneText) {
        elZone.textContent = zone;
        lastZoneText = zone;
      }
      if (elAltitude && altText !== lastAltitudeText) {
        elAltitude.textContent = altText;
        lastAltitudeText = altText;
      }
      if (elCoords && coordsText !== lastCoordsText) {
        elCoords.textContent = coordsText;
        lastCoordsText = coordsText;
      }
      if (elCompass && compassText !== lastCompassText) {
        elCompass.textContent = compassText;
        lastCompassText = compassText;
      }
    }

    renderFieldGuideList();
  }

  function openInfoPoint(id) {
    const point = pointsById.get(id);
    if (!point) return null;

    const wasCollected = tracker.isCollected(point.id);
    tracker.collect(point.id);
    const newlyCollected = !wasCollected && tracker.isCollected(point.id);

    applyMarkerDiscoveredVisual(point.id);

    if (newlyCollected && audio.isEnabled()) {
      audio.playDiscoveryChime();
    }

    const progress = readProgress();

    if (elPlaqueBadge) {
      const parts = [point.category, point.year].filter(Boolean);
      elPlaqueBadge.textContent = parts.join(' \u00B7 ') || 'Historical Marker';
    }
    if (elPlaqueNumber) {
      const num = String(point.number != null ? point.number : INFO_POINTS.indexOf(point) + 1).padStart(2, '0');
      const tot = String(INFO_POINTS.length).padStart(2, '0');
      elPlaqueNumber.textContent = `Site ${num} of ${tot}`;
    }
    if (elPlaqueTitle) {
      elPlaqueTitle.textContent = point.title;
    }
    if (elPlaqueSubtitle) {
      elPlaqueSubtitle.textContent = point.subtitle || '';
      elPlaqueSubtitle.style.display = point.subtitle ? '' : 'none';
    }
    if (elPlaqueSummary) {
      elPlaqueSummary.textContent = point.summary || '';
    }
    if (elPlaqueFacts) {
      elPlaqueFacts.innerHTML = '';
      const facts = Array.isArray(point.facts) ? point.facts : [];
      for (const fact of facts) {
        const li = document.createElement('li');
        li.textContent = fact;
        elPlaqueFacts.appendChild(li);
      }
    }
    if (elPlaqueCollectedStatus) {
      elPlaqueCollectedStatus.textContent = `\u2713 Collected ${progress.collected} / ${progress.total}`;
    }

    activePointId = point.id;
    modalOpen = true;
    hoveredPointId = null;
    domElement.style.cursor = '';
    hideTooltip();

    if (elModal) {
      elModal.classList.add('is-open');
      elModal.setAttribute('aria-hidden', 'false');
    }
    syncOverlayBodyClass();

    syncHud();
    return point;
  }

  function openNearestInfoPoint() {
    if (nearestPointId) {
      return openInfoPoint(nearestPointId);
    }
    if (player && typeof player.getPosition === 'function') {
      const pos = player.getPosition();
      const nearest = getNearestInfoPoint(pos.x, pos.z, PROXIMITY_RADIUS);
      if (nearest && nearest.point) {
        return openInfoPoint(nearest.point.id);
      }
    }
    return null;
  }

  function closeInfoModal() {
    modalOpen = false;
    activePointId = null;
    if (elModal) {
      elModal.classList.remove('is-open');
      elModal.setAttribute('aria-hidden', 'true');
    }
    syncOverlayBodyClass();
  }

  function isModalOpen() {
    return modalOpen;
  }

  function setAudioEnabled(nextEnabled) {
    const state = audio.setEnabled(Boolean(nextEnabled));
    syncHud();
    return state;
  }

  function toggleAudio() {
    return setAudioEnabled(!audio.isEnabled());
  }

  function isAudioEnabled() {
    return audio.isEnabled();
  }

  function raycastMarker(clientX, clientY) {
    const rect = domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(hitMeshes, false);
    if (hits.length === 0) return null;
    return hits[0].object.userData.infoPointId || null;
  }

  function onPointerMove(e) {
    if (e.pointerType === 'touch') {
      if (hoveredPointId !== null) {
        hoveredPointId = null;
        domElement.style.cursor = '';
      }
      hideTooltip();
      return;
    }

    if (modalOpen) {
      if (hoveredPointId !== null) {
        hoveredPointId = null;
        domElement.style.cursor = '';
        hideTooltip();
      }
      return;
    }

    const hitId = raycastMarker(e.clientX, e.clientY);
    hoveredPointId = hitId;

    if (hitId) {
      domElement.style.cursor = 'pointer';
      const point = pointsById.get(hitId);
      if (elTooltip && point) {
        const discovered = tracker.isCollected(hitId);
        elTooltip.textContent = '';
        const titleSpan = document.createElement('span');
        titleSpan.textContent = point.title;
        const subSpan = document.createElement('span');
        subSpan.className = 'tooltip-sub';
        subSpan.textContent = discovered ? 'Discovered \u00B7 Click to read' : 'Click to inspect plaque';
        elTooltip.appendChild(titleSpan);
        elTooltip.appendChild(subSpan);
        elTooltip.style.left = `${e.clientX}px`;
        elTooltip.style.top = `${e.clientY}px`;
        elTooltip.classList.add('is-visible');
        elTooltip.setAttribute('aria-hidden', 'false');
      }
    } else {
      domElement.style.cursor = '';
      hideTooltip();
    }
  }

  function onPointerLeave() {
    hoveredPointId = null;
    domElement.style.cursor = '';
    hideTooltip();
  }

  function onPointerUp(e) {
    if (modalOpen) return;
    if (e.button !== 0 && e.pointerType !== 'touch') return;
    if (player && typeof player.wasDragging === 'function' && player.wasDragging()) {
      return;
    }
    const hitId = raycastMarker(e.clientX, e.clientY);
    if (hitId) {
      openInfoPoint(hitId);
    }
  }

  function onFieldGuideToggle() {
    if (elBtnFieldGuide) elBtnFieldGuide.blur();
    setDrawerOpen(!drawerOpen);
  }

  function onCloseGuideClick() {
    if (elBtnCloseGuide) elBtnCloseGuide.blur();
    setDrawerOpen(false);
  }

  function onTelemetryToggle() {
    if (elBtnTelemetryToggle) elBtnTelemetryToggle.blur();
    if (!elTitlePanel) return;
    const expanded = elTitlePanel.classList.toggle('is-telemetry-expanded');
    if (elBtnTelemetryToggle) {
      elBtnTelemetryToggle.setAttribute('aria-expanded', String(expanded));
    }
  }

  function onModalBackdropClick(e) {
    if (e.target === elModal) {
      closeInfoModal();
    }
  }

  function onModalCloseClick() {
    closeInfoModal();
  }

  function onProximityClick() {
    if (elProximityPrompt) elProximityPrompt.blur();
    openNearestInfoPoint();
  }

  // Register listeners
  domElement.addEventListener('pointermove', onPointerMove);
  domElement.addEventListener('pointerleave', onPointerLeave);
  domElement.addEventListener('pointerup', onPointerUp);

  if (elBtnFieldGuide) elBtnFieldGuide.addEventListener('click', onFieldGuideToggle);
  if (elBtnCloseGuide) elBtnCloseGuide.addEventListener('click', onCloseGuideClick);
  if (elBtnTelemetryToggle) elBtnTelemetryToggle.addEventListener('click', onTelemetryToggle);
  if (elModal) elModal.addEventListener('click', onModalBackdropClick);
  if (elModalClose) elModalClose.addEventListener('click', onModalCloseClick);
  if (elModalDone) elModalDone.addEventListener('click', onModalCloseClick);
  if (elProximityPrompt) elProximityPrompt.addEventListener('click', onProximityClick);

  function update(dt, elapsedTime) {
    // 1) Animate 3D floating info plaque emblems and pulsing ground halos
    markers.forEach((marker, id) => {
      const bob = Math.sin(elapsedTime * 2.15 + marker.phase) * 0.13;
      marker.emblemGroup.position.y = marker.baseYOffset + bob;
      marker.emblemGroup.rotation.y = elapsedTime * 0.85 + marker.phase;

      const targetScale = hoveredPointId === id ? 1.24 : 1.0;
      marker.hoverScale += (targetScale - marker.hoverScale) * Math.min(1, dt * 10);
      marker.emblemGroup.scale.setScalar(marker.hoverScale);

      const pulse = 0.5 + 0.5 * Math.sin(elapsedTime * 2.6 + marker.phase);
      marker.ringMat.opacity = 0.36 + pulse * 0.28;
      marker.auraMat.opacity = 0.52 + pulse * 0.24;

      const rippleT = (elapsedTime * 0.48 + marker.phase * 0.25) % 1;
      const rippleScale = 0.88 + rippleT * 0.72;
      marker.rippleRing.scale.setScalar(rippleScale);
      marker.rippleMat.opacity = (1 - rippleT) * 0.42;
    });

    // 2) Live telemetry & proximity prompt
    const pos = player && typeof player.getPosition === 'function' ? player.getPosition() : null;
    if (pos) {
      const zone = getZoneName(pos.x, pos.z);
      if (elZone && zone !== lastZoneText) {
        elZone.textContent = zone;
        lastZoneText = zone;
      }

      const altText = `${Math.round(getElevationFeet(pos.y))} ft ASL`;
      if (elAltitude && altText !== lastAltitudeText) {
        elAltitude.textContent = altText;
        lastAltitudeText = altText;
      }

      const coordsText = getLatLon(pos.x, pos.z).formatted;
      if (elCoords && coordsText !== lastCoordsText) {
        elCoords.textContent = coordsText;
        lastCoordsText = coordsText;
      }

      if (elCompass && typeof player.getYaw === 'function') {
        const comp = getCompassInfo(player.getYaw());
        const compassText = `${comp.cardinal} ${String(comp.degrees).padStart(3, '0')}°`;
        if (compassText !== lastCompassText) {
          elCompass.textContent = compassText;
          lastCompassText = compassText;
        }
      }

      const nearest = getNearestInfoPoint(pos.x, pos.z, PROXIMITY_RADIUS);
      nearestPointId = nearest && nearest.point ? nearest.point.id : null;

      const shouldShow = Boolean(nearestPointId && !modalOpen);
      if (shouldShow && nearest.point.id !== lastProximityId) {
        if (elProximityTitle) {
          elProximityTitle.textContent = nearest.point.title;
        }
        lastProximityId = nearest.point.id;
      }
      if (shouldShow !== lastProximityVisible) {
        if (elProximityPrompt) {
          elProximityPrompt.classList.toggle('is-visible', shouldShow);
        }
        lastProximityVisible = shouldShow;
      }
    }

    // 3) Procedural Web Audio update
    if (audio.isEnabled()) {
      const skyPreset = world && typeof world.getSkyPreset === 'function' ? world.getSkyPreset() : 'daylight';
      const opMode = world && typeof world.getOperatingMode === 'function' ? Boolean(world.getOperatingMode()) : false;
      const kilnPositions = world && typeof world.getKilnPositions === 'function' ? world.getKilnPositions() : [];
      audio.update(dt, skyPreset, opMode, pos, kilnPositions);
    }
  }

  function dispose() {
    domElement.removeEventListener('pointermove', onPointerMove);
    domElement.removeEventListener('pointerleave', onPointerLeave);
    domElement.removeEventListener('pointerup', onPointerUp);

    if (elBtnFieldGuide) elBtnFieldGuide.removeEventListener('click', onFieldGuideToggle);
    if (elBtnCloseGuide) elBtnCloseGuide.removeEventListener('click', onCloseGuideClick);
    if (elBtnTelemetryToggle) elBtnTelemetryToggle.removeEventListener('click', onTelemetryToggle);
    if (elModal) elModal.removeEventListener('click', onModalBackdropClick);
    if (elModalClose) elModalClose.removeEventListener('click', onModalCloseClick);
    if (elModalDone) elModalDone.removeEventListener('click', onModalCloseClick);
    if (elProximityPrompt) elProximityPrompt.removeEventListener('click', onProximityClick);

    audio.dispose();
    scene.remove(plaquesGroup);
    glowTexture.dispose();
    disposableGeos.forEach((g) => g.dispose());
    disposableMats.forEach((m) => m.dispose());
  }

  // Initial HUD population
  syncHud();

  return {
    update,
    openInfoPoint,
    openNearestInfoPoint,
    closeInfoModal,
    isModalOpen,
    closeFieldGuide: () => setDrawerOpen(false),
    isFieldGuideOpen: () => drawerOpen,
    toggleAudio,
    setAudioEnabled,
    isAudioEnabled,
    getProgress: readProgress,
    getCollectedIds: () => tracker.getCollectedIds(),
    getActivePointId: () => activePointId,
    syncHud,
    dispose,
  };
}
