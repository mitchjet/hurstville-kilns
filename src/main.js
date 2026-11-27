import * as THREE from 'three';
import {
  getElevationFeet,
  getZoneName,
  getNextSkyPreset,
  getLatLon,
  getCompassInfo,
} from './site_math.js';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';
import { createGameplay } from './gameplay.js';

function isEditableTarget(target) {
  if (!target || !(target instanceof Element)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

function init() {
  const container = document.getElementById('canvas-container') || document.body;
  const width = Math.max(1, container.clientWidth || window.innerWidth);
  const height = Math.max(1, container.clientHeight || window.innerHeight);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, width / height, 0.15, 1300);

  const world = createWorld(scene, renderer);
  const player = createPlayer(scene, camera, renderer.domElement);
  const gameplay = createGameplay({
    scene,
    camera,
    domElement: renderer.domElement,
    world,
    player,
  });

  function cycleSkyPreset() {
    const next = getNextSkyPreset(world.getSkyPreset());
    world.setSkyPreset(next);
    gameplay.syncHud();
    return world.getSkyPreset();
  }

  function toggleOperatingMode() {
    world.setOperatingMode(!world.getOperatingMode());
    gameplay.syncHud();
    return world.getOperatingMode();
  }

  function toggleCameraMode() {
    player.toggleCameraMode();
    gameplay.syncHud();
    return player.getCameraMode();
  }

  function toggleAudio() {
    const state = gameplay.toggleAudio();
    gameplay.syncHud();
    return state;
  }

  // Wire HUD action buttons (blur after click so Space stays bound to jump)
  const btnSky = document.getElementById('btn-sky');
  if (btnSky) {
    btnSky.addEventListener('click', () => {
      btnSky.blur();
      cycleSkyPreset();
    });
  }

  const btnOperating = document.getElementById('btn-operating');
  if (btnOperating) {
    btnOperating.addEventListener('click', () => {
      btnOperating.blur();
      toggleOperatingMode();
    });
  }

  const btnCamera = document.getElementById('btn-camera');
  if (btnCamera) {
    btnCamera.addEventListener('click', () => {
      btnCamera.blur();
      toggleCameraMode();
    });
  }

  const btnAudio = document.getElementById('btn-audio');
  if (btnAudio) {
    btnAudio.addEventListener('click', () => {
      btnAudio.blur();
      toggleAudio();
    });
  }

  // Wire keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (isEditableTarget(e.target) || isEditableTarget(document.activeElement)) return;

    if (e.code === 'Escape') {
      if (gameplay.isModalOpen()) {
        gameplay.closeInfoModal();
      } else if (typeof gameplay.isFieldGuideOpen === 'function' && gameplay.isFieldGuideOpen()) {
        gameplay.closeFieldGuide();
      }
      return;
    }

    if (e.repeat) return;

    switch (e.code) {
      case 'KeyT':
        cycleSkyPreset();
        break;
      case 'KeyO':
        toggleOperatingMode();
        break;
      case 'KeyC':
        toggleCameraMode();
        break;
      case 'KeyM':
        toggleAudio();
        break;
      case 'KeyE':
        if (gameplay.isModalOpen()) {
          gameplay.closeInfoModal();
        } else {
          gameplay.openNearestInfoPoint();
        }
        break;
      default:
        break;
    }
  });

  // Handle viewport resize
  function onResize() {
    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', onResize);

  // Public inspection & control API
  window.__HURSTVILLE__ = {
    setSkyPreset(id) {
      world.setSkyPreset(id);
      gameplay.syncHud();
      return world.getSkyPreset();
    },
    getSkyPreset() {
      return world.getSkyPreset();
    },
    setOperatingMode(bool) {
      world.setOperatingMode(Boolean(bool));
      gameplay.syncHud();
      return world.getOperatingMode();
    },
    getOperatingMode() {
      return world.getOperatingMode();
    },
    setCameraMode(mode) {
      player.setCameraMode(mode);
      gameplay.syncHud();
      return player.getCameraMode();
    },
    getCameraMode() {
      return player.getCameraMode();
    },
    openInfoPoint(id) {
      return gameplay.openInfoPoint(id);
    },
    closeInfoModal() {
      gameplay.closeInfoModal();
    },
    teleport(x, z, yaw) {
      player.teleport(x, z, yaw);
      gameplay.syncHud();
      return player.getPosition();
    },
    getState() {
      const pos = player.getPosition();
      const yaw = typeof player.getYaw === 'function' ? player.getYaw() : 0;
      return {
        skyPreset: world.getSkyPreset(),
        operatingMode: world.getOperatingMode(),
        cameraMode: player.getCameraMode(),
        position: {
          x: Number(pos.x.toFixed(3)),
          y: Number(pos.y.toFixed(3)),
          z: Number(pos.z.toFixed(3)),
        },
        latLon: getLatLon(pos.x, pos.z),
        compass: getCompassInfo(yaw),
        zone: getZoneName(pos.x, pos.z),
        altitudeFt: Math.round(getElevationFeet(pos.y)),
        progress: gameplay.getProgress(),
        audioEnabled: gameplay.isAudioEnabled(),
      };
    },
  };

  gameplay.syncHud();

  // Main animation loop
  let lastTime = performance.now();
  let elapsedTime = 0;

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05);
    lastTime = now;
    elapsedTime += dt;

    player.update(dt);
    world.update(dt, elapsedTime);
    gameplay.update(dt, elapsedTime);
    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
}

init();
