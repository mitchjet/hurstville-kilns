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

  const isCoarsePointer =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;

  const renderer = new THREE.WebGLRenderer({
    antialias: !isCoarsePointer || (window.devicePixelRatio || 1) < 2,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCoarsePointer ? 1.5 : 2));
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

  // Activate touch UI cleanly on first touch pointer anywhere on screen
  if (isCoarsePointer) {
    document.body.classList.add('is-touch-active');
  }
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'touch') {
        document.body.classList.add('is-touch-active');
      }
    },
    { passive: true }
  );

  // Wire left-thumb virtual analog joystick (outer >82% radius activates sprint)
  const elJoystick = document.getElementById('touch-joystick');
  const elJoystickNub = document.getElementById('touch-joystick-nub');
  if (elJoystick && elJoystickNub) {
    let joyPointerId = null;
    let joyCenterX = 0;
    let joyCenterY = 0;
    let joyMaxRadius = 42;

    const resetJoystick = () => {
      joyPointerId = null;
      elJoystick.classList.remove('is-active', 'is-sprinting');
      elJoystickNub.style.transform = 'translate3d(0px, 0px, 0px)';
      player.setAnalogMove(0, 0, false);
    };

    const updateJoystickFromClient = (clientX, clientY) => {
      const dx = clientX - joyCenterX;
      const dy = clientY - joyCenterY;
      const dist = Math.hypot(dx, dy);
      const clampedDist = Math.min(dist, joyMaxRadius);
      const angle = Math.atan2(dy, dx);
      const offsetX = dist > 0.001 ? Math.cos(angle) * clampedDist : 0;
      const offsetY = dist > 0.001 ? Math.sin(angle) * clampedDist : 0;

      elJoystickNub.style.transform = `translate3d(${offsetX.toFixed(1)}px, ${offsetY.toFixed(1)}px, 0px)`;

      const normMag = joyMaxRadius > 0 ? clampedDist / joyMaxRadius : 0;
      if (normMag < 0.14) {
        elJoystick.classList.remove('is-sprinting');
        player.setAnalogMove(0, 0, false);
        return;
      }

      const right = offsetX / joyMaxRadius;
      const forward = -offsetY / joyMaxRadius;
      const isSprint = normMag > 0.82;
      elJoystick.classList.toggle('is-sprinting', isSprint);
      player.setAnalogMove(right, forward, isSprint);
    };

    elJoystick.addEventListener('pointerdown', (e) => {
      if (joyPointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      const rect = elJoystick.getBoundingClientRect();
      joyCenterX = rect.left + rect.width * 0.5;
      joyCenterY = rect.top + rect.height * 0.5;
      joyMaxRadius = Math.max(24, rect.width * 0.37);
      joyPointerId = e.pointerId;
      elJoystick.classList.add('is-active');
      if (typeof elJoystick.setPointerCapture === 'function') {
        try {
          elJoystick.setPointerCapture(e.pointerId);
        } catch {
          // Synthetic pointer events in tests may not support capture
        }
      }
      updateJoystickFromClient(e.clientX, e.clientY);
    });

    elJoystick.addEventListener('pointermove', (e) => {
      if (e.pointerId !== joyPointerId) return;
      e.preventDefault();
      e.stopPropagation();
      updateJoystickFromClient(e.clientX, e.clientY);
    });

    const onJoyRelease = (e) => {
      if (e.pointerId !== joyPointerId) return;
      e.preventDefault();
      e.stopPropagation();
      resetJoystick();
    };

    elJoystick.addEventListener('pointerup', onJoyRelease);
    elJoystick.addEventListener('pointercancel', onJoyRelease);
    window.addEventListener('blur', resetJoystick);
  }

  // Wire right-thumb mobile Jump button
  const elBtnTouchJump = document.getElementById('btn-touch-jump');
  if (elBtnTouchJump) {
    elBtnTouchJump.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      elBtnTouchJump.classList.add('is-pressed');
      player.triggerJump();
    });
    const clearJumpPress = (e) => {
      e.stopPropagation();
      elBtnTouchJump.classList.remove('is-pressed');
    };
    elBtnTouchJump.addEventListener('pointerup', clearJumpPress);
    elBtnTouchJump.addEventListener('pointercancel', clearJumpPress);
  }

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

  // Handle viewport resize (including mobile orientation changes / dynamic address bar)
  function onResize() {
    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', onResize);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', onResize);
  }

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
    setAnalogMove(right, forward, sprint) {
      player.setAnalogMove(right, forward, sprint);
    },
    triggerJump() {
      player.triggerJump();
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
