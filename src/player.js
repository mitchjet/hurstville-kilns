import * as THREE from 'three';
import {
  getTerrainHeight,
  getTerrainNormal,
  resolvePlayerCollision,
  getAllColliders,
  WALKABLE_BOUNDS,
  RIVER_WATER_Y,
} from './site_math.js';

const SPAWN_X = -8.5;
const SPAWN_Z = 2.0;
const SPAWN_YAW = -2.004; // Facing ESE directly across cooling-shed slabs toward the 4 cliff-embedded kilns

const PLAYER_RADIUS = 0.48;
const WALK_SPEED = 5.2;
const SPRINT_SPEED = 9.2;
const JUMP_VELOCITY = 7.6;
const GRAVITY = -20.5;
const COYOTE_TIME = 0.1;
const JUMP_BUFFER_TIME = 0.09;

const STEEP_NORMAL_Y = 0.56;
const STEEP_STEP_HEIGHT = 0.35;
const MAX_STEP_DISTANCE = 0.32;
const DOWNHILL_SNAP_HEIGHT = 0.32;

const FOLLOW_DEFAULT_DIST = 7.8;
const FOLLOW_MIN_DIST = 4.5;
const FOLLOW_MAX_DIST = 16.0;
const FOLLOW_DEFAULT_PITCH = 0.22;
const FOLLOW_MIN_PITCH = -0.18;
const FOLLOW_MAX_PITCH = 1.15;
const FOLLOW_TARGET_HEIGHT = 1.55;
const FOLLOW_GROUND_CLEARANCE = 0.8;

const ORBIT_DEFAULT_DIST = 18.0;
const ORBIT_MIN_DIST = 6.0;
const ORBIT_MAX_DIST = 85.0;
const ORBIT_DEFAULT_PITCH = 0.42;
const ORBIT_MIN_PITCH = 0.08;
const ORBIT_MAX_PITCH = 1.25;
const ORBIT_TARGET_HEIGHT = 1.8;
const ORBIT_GROUND_CLEARANCE = 0.95;

const DRAG_THRESHOLD_PX = 5;
const TOUCH_DRAG_THRESHOLD_PX = 14;
const YAW_SENSITIVITY = 0.0055;
const PITCH_SENSITIVITY = 0.0045;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function wrapAngle(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function isEditableElement(el) {
  if (!el) return false;
  const tag = (el.tagName || '').toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(el.isContentEditable);
}

function getSurfaceFloorY(x, z) {
  const terrainY = getTerrainHeight(x, z);
  const waterY = Number.isFinite(RIVER_WATER_Y) ? RIVER_WATER_Y : -Infinity;
  return Math.max(terrainY, waterY);
}

function clampToWalkableBounds(x, z) {
  if (!WALKABLE_BOUNDS || typeof WALKABLE_BOUNDS !== 'object') {
    return { x, z };
  }
  const minX = Number.isFinite(WALKABLE_BOUNDS.minX) ? WALKABLE_BOUNDS.minX + PLAYER_RADIUS : -Infinity;
  const maxX = Number.isFinite(WALKABLE_BOUNDS.maxX) ? WALKABLE_BOUNDS.maxX - PLAYER_RADIUS : Infinity;
  const minZ = Number.isFinite(WALKABLE_BOUNDS.minZ) ? WALKABLE_BOUNDS.minZ + PLAYER_RADIUS : -Infinity;
  const maxZ = Number.isFinite(WALKABLE_BOUNDS.maxZ) ? WALKABLE_BOUNDS.maxZ - PLAYER_RADIUS : Infinity;
  return {
    x: clamp(x, minX, maxX),
    z: clamp(z, minZ, maxZ),
  };
}

/**
 * Builds a stylized third-person park explorer character facing -Z in local space.
 * Feet rest at y = 0; total height is ~1.78 m.
 */
function buildExplorerAvatar() {
  const geometries = [];
  const materials = [];

  const trackGeo = (geo) => {
    geometries.push(geo);
    return geo;
  };
  const trackMat = (mat) => {
    materials.push(mat);
    return mat;
  };

  const makeMesh = (geo, mat) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  const matJacket = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b5944, roughness: 0.84, metalness: 0.04 }));
  const matJacketDark = trackMat(new THREE.MeshStandardMaterial({ color: 0x2b4132, roughness: 0.86, metalness: 0.04 }));
  const matTrousers = trackMat(new THREE.MeshStandardMaterial({ color: 0x6b604d, roughness: 0.88, metalness: 0.02 }));
  const matBoot = trackMat(new THREE.MeshStandardMaterial({ color: 0x4c301d, roughness: 0.78, metalness: 0.05 }));
  const matSole = trackMat(new THREE.MeshStandardMaterial({ color: 0x23201c, roughness: 0.92, metalness: 0.02 }));
  const matPack = trackMat(new THREE.MeshStandardMaterial({ color: 0x8f5532, roughness: 0.85, metalness: 0.03 }));
  const matBedroll = trackMat(new THREE.MeshStandardMaterial({ color: 0xc2aa78, roughness: 0.88, metalness: 0.02 }));
  const matLeather = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.72, metalness: 0.08 }));
  const matBrass = trackMat(new THREE.MeshStandardMaterial({ color: 0xc8a34c, roughness: 0.35, metalness: 0.65 }));
  const matSkin = trackMat(new THREE.MeshStandardMaterial({ color: 0xe0a983, roughness: 0.72, metalness: 0.02 }));
  const matHair = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b281c, roughness: 0.85, metalness: 0.02 }));
  const matHat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7b5c3c, roughness: 0.86, metalness: 0.02 }));
  const matEye = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e1916, roughness: 0.4, metalness: 0.05 }));

  const root = new THREE.Group();
  root.name = 'ExplorerAvatar';

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Shared limb geometries
  const legGeo = trackGeo(new THREE.CylinderGeometry(0.084, 0.068, 0.64, 10));
  const bootAnkleGeo = trackGeo(new THREE.CylinderGeometry(0.072, 0.078, 0.16, 10));
  const bootFootGeo = trackGeo(new THREE.BoxGeometry(0.135, 0.095, 0.24));
  const bootSoleGeo = trackGeo(new THREE.BoxGeometry(0.145, 0.032, 0.255));

  const createLeg = (sideSign) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(sideSign * 0.115, 0.86, 0);

    const trouser = makeMesh(legGeo, matTrousers);
    trouser.position.y = -0.32;
    hipPivot.add(trouser);

    const ankle = makeMesh(bootAnkleGeo, matBoot);
    ankle.position.y = -0.7;
    hipPivot.add(ankle);

    const foot = makeMesh(bootFootGeo, matBoot);
    foot.position.set(0, -0.795, -0.042);
    hipPivot.add(foot);

    const sole = makeMesh(bootSoleGeo, matSole);
    sole.position.set(0, -0.844, -0.042);
    hipPivot.add(sole);

    return hipPivot;
  };

  const leftLegPivot = createLeg(-1);
  const rightLegPivot = createLeg(1);
  bodyPivot.add(leftLegPivot, rightLegPivot);

  // Pelvis / hip connector
  const pelvisGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.165, 0.14, 12));
  const pelvis = makeMesh(pelvisGeo, matTrousers);
  pelvis.scale.set(1.04, 1, 0.72);
  pelvis.position.y = 0.84;
  bodyPivot.add(pelvis);

  // Upper body group (for subtle lean / breathing)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.88;
  bodyPivot.add(torsoGroup);

  // Field jacket torso
  const jacketGeo = trackGeo(new THREE.CylinderGeometry(0.205, 0.182, 0.54, 12));
  const jacket = makeMesh(jacketGeo, matJacket);
  jacket.scale.set(1.06, 1, 0.72);
  jacket.position.y = 0.27;
  torsoGroup.add(jacket);

  // Waist belt & brass buckle on -Z front
  const beltGeo = trackGeo(new THREE.CylinderGeometry(0.194, 0.194, 0.06, 12));
  const belt = makeMesh(beltGeo, matLeather);
  belt.scale.set(1.06, 1, 0.75);
  belt.position.y = 0.03;
  torsoGroup.add(belt);

  const buckleGeo = trackGeo(new THREE.BoxGeometry(0.065, 0.065, 0.025));
  const buckle = makeMesh(buckleGeo, matBrass);
  buckle.position.set(0, 0.03, -0.146);
  torsoGroup.add(buckle);

  // Front placket & twin field pockets (-Z front)
  const placketGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.44, 0.025));
  const placket = makeMesh(placketGeo, matJacketDark);
  placket.position.set(0, 0.28, -0.142);
  torsoGroup.add(placket);

  const pocketGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.085, 0.022));
  const leftPocket = makeMesh(pocketGeo, matJacketDark);
  leftPocket.position.set(-0.095, 0.34, -0.138);
  const rightPocket = makeMesh(pocketGeo, matJacketDark);
  rightPocket.position.set(0.095, 0.34, -0.138);
  torsoGroup.add(leftPocket, rightPocket);

  // Jacket collar
  const collarGeo = trackGeo(new THREE.CylinderGeometry(0.115, 0.145, 0.09, 12));
  const collar = makeMesh(collarGeo, matJacketDark);
  collar.position.y = 0.545;
  torsoGroup.add(collar);

  // Canvas backpack on +Z back
  const packGroup = new THREE.Group();
  packGroup.position.set(0, 0.29, 0.195);
  torsoGroup.add(packGroup);

  const packBodyGeo = trackGeo(new THREE.BoxGeometry(0.31, 0.4, 0.17));
  const packBody = makeMesh(packBodyGeo, matPack);
  packGroup.add(packBody);

  const packFlapGeo = trackGeo(new THREE.BoxGeometry(0.33, 0.1, 0.19));
  const packFlap = makeMesh(packFlapGeo, matPack);
  packFlap.position.set(0, 0.17, 0.005);
  packGroup.add(packFlap);

  const packPocketGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.15, 0.05));
  const packPocket = makeMesh(packPocketGeo, matLeather);
  packPocket.position.set(0, -0.08, 0.095);
  packGroup.add(packPocket);

  // Rolled field mat strapped across top of pack
  const bedrollGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.34, 12));
  const bedroll = makeMesh(bedrollGeo, matBedroll);
  bedroll.rotation.z = Math.PI * 0.5;
  bedroll.position.set(0, 0.255, -0.01);
  packGroup.add(bedroll);

  // Pack straps over shoulders
  const strapGeo = trackGeo(new THREE.BoxGeometry(0.042, 0.38, 0.22));
  const leftStrap = makeMesh(strapGeo, matLeather);
  leftStrap.position.set(-0.12, 0.35, 0.02);
  const rightStrap = makeMesh(strapGeo, matLeather);
  rightStrap.position.set(0.12, 0.35, 0.02);
  torsoGroup.add(leftStrap, rightStrap);

  // Arms pivoting at shoulders
  const sleeveGeo = trackGeo(new THREE.CylinderGeometry(0.064, 0.054, 0.43, 10));
  const cuffGeo = trackGeo(new THREE.CylinderGeometry(0.058, 0.058, 0.05, 10));
  const handGeo = trackGeo(new THREE.SphereGeometry(0.052, 10, 8));

  const createArm = (sideSign) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(sideSign * 0.255, 0.46, 0);

    const sleeve = makeMesh(sleeveGeo, matJacket);
    sleeve.position.y = -0.215;
    shoulderPivot.add(sleeve);

    const cuff = makeMesh(cuffGeo, matJacketDark);
    cuff.position.y = -0.43;
    shoulderPivot.add(cuff);

    const hand = makeMesh(handGeo, matSkin);
    hand.position.y = -0.49;
    shoulderPivot.add(hand);

    return shoulderPivot;
  };

  const leftArmPivot = createArm(-1);
  const rightArmPivot = createArm(1);
  torsoGroup.add(leftArmPivot, rightArmPivot);

  // Head & wide-brim park ranger / explorer hat
  const headPivot = new THREE.Group();
  headPivot.position.y = 0.57;
  torsoGroup.add(headPivot);

  const neckGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.072, 0.08, 10));
  const neck = makeMesh(neckGeo, matSkin);
  neck.position.y = 0.03;
  headPivot.add(neck);

  const headGeo = trackGeo(new THREE.SphereGeometry(0.142, 14, 12));
  const head = makeMesh(headGeo, matSkin);
  head.position.y = 0.145;
  headPivot.add(head);

  const hairGeo = trackGeo(new THREE.SphereGeometry(0.146, 12, 10));
  const hair = makeMesh(hairGeo, matHair);
  hair.scale.set(0.98, 0.88, 0.96);
  hair.position.set(0, 0.165, 0.024);
  headPivot.add(hair);

  // Subtle eyes on -Z front
  const eyeGeo = trackGeo(new THREE.SphereGeometry(0.015, 8, 6));
  const leftEye = makeMesh(eyeGeo, matEye);
  leftEye.position.set(-0.048, 0.155, -0.13);
  const rightEye = makeMesh(eyeGeo, matEye);
  rightEye.position.set(0.048, 0.155, -0.13);
  headPivot.add(leftEye, rightEye);

  // Wide-brim ranger hat
  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 0.245, 0.005);
  hatGroup.rotation.x = 0.06;
  headPivot.add(hatGroup);

  const brimGeo = trackGeo(new THREE.CylinderGeometry(0.305, 0.325, 0.024, 18));
  const brim = makeMesh(brimGeo, matHat);
  hatGroup.add(brim);

  const crownGeo = trackGeo(new THREE.CylinderGeometry(0.112, 0.152, 0.135, 14));
  const crown = makeMesh(crownGeo, matHat);
  crown.position.y = 0.072;
  hatGroup.add(crown);

  const hatBandGeo = trackGeo(new THREE.CylinderGeometry(0.154, 0.157, 0.03, 14));
  const hatBand = makeMesh(hatBandGeo, matLeather);
  hatBand.position.y = 0.022;
  hatGroup.add(hatBand);

  return {
    root,
    bodyPivot,
    torsoGroup,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    headPivot,
    dispose() {
      for (const geo of geometries) geo.dispose();
      for (const mat of materials) mat.dispose();
    },
  };
}

export function createPlayer(scene, camera, domElement) {
  const colliders = getAllColliders();
  const avatar = buildExplorerAvatar();
  if (scene) {
    scene.add(avatar.root);
  }

  const spawnGroundY = getTerrainHeight(SPAWN_X, SPAWN_Z);

  // Player kinematic state
  const state = {
    x: SPAWN_X,
    y: spawnGroundY,
    z: SPAWN_Z,
    vx: 0,
    vy: 0,
    vz: 0,
    avatarYaw: SPAWN_YAW,
    grounded: true,
    coyoteTimer: COYOTE_TIME,
    jumpBufferTimer: 0,
    walkPhase: 0,
    animBlend: 0,
    airBlend: 0,
    idleTime: 0,
  };

  // Camera state
  let cameraMode = 'follow'; // 'follow' | 'orbit'
  let camYaw = SPAWN_YAW;
  let followPitch = FOLLOW_DEFAULT_PITCH;
  let followDistance = FOLLOW_DEFAULT_DIST;
  let orbitPitch = ORBIT_DEFAULT_PITCH;
  let orbitDistance = ORBIT_DEFAULT_DIST;

  const currentLookTarget = new THREE.Vector3(state.x, state.y + FOLLOW_TARGET_HEIGHT, state.z);
  const desiredCameraPos = new THREE.Vector3();
  const desiredLookTarget = new THREE.Vector3();

  // Keyboard + analog touch joystick state
  const keys = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    sprint: false,
  };
  const analog = {
    right: 0,
    forward: 0,
    sprint: false,
  };

  // Multi-pointer look & two-finger pinch-to-zoom state (strictly scoped to canvas pointers)
  const activePointers = new Map(); // pointerId -> { downX, downY, x, y, type }
  let lastPinchDist = null;
  let lastInteractionDragged = false;

  function clearKeys() {
    keys.forward = false;
    keys.backward = false;
    keys.left = false;
    keys.right = false;
    keys.sprint = false;
    analog.right = 0;
    analog.forward = 0;
    analog.sprint = false;
    state.jumpBufferTimer = 0;
  }

  function onKeyDown(e) {
    if (typeof document !== 'undefined' && isEditableElement(document.activeElement)) {
      return;
    }

    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        keys.forward = true;
        if (e.code === 'ArrowUp') e.preventDefault();
        break;
      case 'KeyS':
      case 'ArrowDown':
        keys.backward = true;
        if (e.code === 'ArrowDown') e.preventDefault();
        break;
      case 'KeyA':
      case 'ArrowLeft':
        keys.left = true;
        if (e.code === 'ArrowLeft') e.preventDefault();
        break;
      case 'KeyD':
      case 'ArrowRight':
        keys.right = true;
        if (e.code === 'ArrowRight') e.preventDefault();
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        keys.sprint = true;
        break;
      case 'Space':
        e.preventDefault();
        if (!e.repeat) {
          state.jumpBufferTimer = JUMP_BUFFER_TIME;
        }
        break;
      default:
        break;
    }
  }

  function onKeyUp(e) {
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        keys.forward = false;
        break;
      case 'KeyS':
      case 'ArrowDown':
        keys.backward = false;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        keys.left = false;
        break;
      case 'KeyD':
      case 'ArrowRight':
        keys.right = false;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        keys.sprint = false;
        break;
      default:
        break;
    }
  }

  function getTwoPointerDistance() {
    if (activePointers.size < 2) return null;
    const iter = activePointers.values();
    const p1 = iter.next().value;
    const p2 = iter.next().value;
    return Math.hypot(p2.x - p1.x, p2.y - p1.y);
  }

  function onPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    activePointers.set(e.pointerId, {
      downX: e.clientX,
      downY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      type: e.pointerType || 'mouse',
    });

    if (activePointers.size === 1) {
      lastInteractionDragged = false;
      lastPinchDist = null;
    } else if (activePointers.size === 2) {
      lastInteractionDragged = true;
      lastPinchDist = getTwoPointerDistance();
    }
  }

  function onPointerMove(e) {
    const rec = activePointers.get(e.pointerId);
    if (!rec) return;

    const dx = e.clientX - rec.x;
    const dy = e.clientY - rec.y;
    rec.x = e.clientX;
    rec.y = e.clientY;

    // Two-finger pinch-to-zoom on touch screens
    if (activePointers.size >= 2) {
      const dist = getTwoPointerDistance();
      if (dist !== null && lastPinchDist !== null) {
        const pinchDelta = lastPinchDist - dist;
        if (Math.abs(pinchDelta) > 0.25) {
          if (cameraMode === 'follow') {
            followDistance = clamp(followDistance + pinchDelta * 0.032, FOLLOW_MIN_DIST, FOLLOW_MAX_DIST);
          } else {
            orbitDistance = clamp(orbitDistance + pinchDelta * 0.095, ORBIT_MIN_DIST, ORBIT_MAX_DIST);
          }
        }
      }
      lastPinchDist = dist;
      lastInteractionDragged = true;
      return;
    }

    const threshold = rec.type === 'touch' ? TOUCH_DRAG_THRESHOLD_PX : DRAG_THRESHOLD_PX;
    const totalDist = Math.hypot(e.clientX - rec.downX, e.clientY - rec.downY);
    if (totalDist > threshold) {
      lastInteractionDragged = true;
    }

    const sensScale = rec.type === 'touch' ? 1.25 : 1.0;
    camYaw = wrapAngle(camYaw - dx * YAW_SENSITIVITY * sensScale);
    if (cameraMode === 'follow') {
      followPitch = clamp(followPitch + dy * PITCH_SENSITIVITY * sensScale, FOLLOW_MIN_PITCH, FOLLOW_MAX_PITCH);
    } else {
      orbitPitch = clamp(orbitPitch + dy * PITCH_SENSITIVITY * sensScale, ORBIT_MIN_PITCH, ORBIT_MAX_PITCH);
    }
  }

  function onPointerUp(e) {
    const rec = activePointers.get(e.pointerId);
    if (!rec) return;

    const threshold = rec.type === 'touch' ? TOUCH_DRAG_THRESHOLD_PX : DRAG_THRESHOLD_PX;
    const totalDist = Math.hypot(e.clientX - rec.downX, e.clientY - rec.downY);
    if (totalDist > threshold) {
      lastInteractionDragged = true;
    }

    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) {
      lastPinchDist = null;
    }
  }

  function onWheel(e) {
    e.preventDefault();
    const delta = Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 120) * 0.014;
    if (cameraMode === 'follow') {
      followDistance = clamp(followDistance + delta, FOLLOW_MIN_DIST, FOLLOW_MAX_DIST);
    } else {
      orbitDistance = clamp(orbitDistance + delta * 2.2, ORBIT_MIN_DIST, ORBIT_MAX_DIST);
    }
  }

  function onBlur() {
    clearKeys();
    activePointers.clear();
    lastPinchDist = null;
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('blur', onBlur);
  }

  if (domElement && typeof domElement.addEventListener === 'function') {
    domElement.addEventListener('pointerdown', onPointerDown);
    domElement.addEventListener('wheel', onWheel, { passive: false });
  }

  /**
   * Checks whether stepping toward (nx, nz) climbs upward onto a very steep cliff.
   * Uses both the immediate step point and a short radius lookahead so frame rate
   * cannot let the player inch vertically up a shear limestone bluff.
   */
  function checkSteepSlope(nx, nz, stepX, stepZ, currentY) {
    const stepLen = Math.hypot(stepX, stepZ);
    const newTerrainY = getTerrainHeight(nx, nz);
    const normal = getTerrainNormal(nx, nz);

    if (normal.y < STEEP_NORMAL_Y && newTerrainY > currentY + STEEP_STEP_HEIGHT) {
      return { blocked: true, normal };
    }

    if (stepLen > 1e-5) {
      const probeDist = Math.max(stepLen, PLAYER_RADIUS);
      const px = state.x + (stepX / stepLen) * probeDist;
      const pz = state.z + (stepZ / stepLen) * probeDist;
      const probeTerrainY = getTerrainHeight(px, pz);
      const probeNormal = getTerrainNormal(px, pz);

      if (probeNormal.y < STEEP_NORMAL_Y && probeTerrainY > currentY + STEEP_STEP_HEIGHT) {
        return { blocked: true, normal: probeNormal };
      }
    }

    return { blocked: false, normal };
  }

  function stepHorizontal(stepX, stepZ) {
    let targetX = state.x + stepX;
    let targetZ = state.z + stepZ;

    // 1. Check steep bluff slope and slide smoothly along the cliff face if blocked
    const slopeCheck = checkSteepSlope(targetX, targetZ, stepX, stepZ, state.y);
    if (slopeCheck.blocked) {
      const n = slopeCheck.normal;
      const hLen = Math.hypot(n.x, n.z);

      if (hLen > 1e-4) {
        const nHx = n.x / hLen;
        const nHz = n.z / hLen;
        const stepDot = stepX * nHx + stepZ * nHz;

        if (stepDot < 0) {
          const slideX = stepX - stepDot * nHx;
          const slideZ = stepZ - stepDot * nHz;
          const slideCheck = checkSteepSlope(state.x + slideX, state.z + slideZ, slideX, slideZ, state.y);

          if (!slideCheck.blocked) {
            targetX = state.x + slideX;
            targetZ = state.z + slideZ;
          } else {
            targetX = state.x;
            targetZ = state.z;
          }

          // Project out into-cliff velocity component for smooth sliding
          const velDot = state.vx * nHx + state.vz * nHz;
          if (velDot < 0) {
            state.vx -= velDot * nHx;
            state.vz -= velDot * nHz;
          }
        } else {
          targetX = state.x;
          targetZ = state.z;
        }
      } else {
        targetX = state.x;
        targetZ = state.z;
      }
    }

    // 2. Resolve collisions against kilns, retaining walls, shelter posts, signs, bounds, and river
    const resolved = resolvePlayerCollision(targetX, targetZ, state.y, PLAYER_RADIUS, colliders);
    if (resolved.collided) {
      const blockedX = Math.abs(resolved.x - targetX) > 1e-4;
      const blockedZ = Math.abs(resolved.z - targetZ) > 1e-4;
      if (blockedX) state.vx *= 0.25;
      if (blockedZ) state.vz *= 0.25;
    }

    state.x = resolved.x;
    state.z = resolved.z;
  }

  function updateAvatarTransformAndAnimation(dt) {
    avatar.root.position.set(state.x, state.y, state.z);
    avatar.root.rotation.y = state.avatarYaw;

    const horizSpeed = Math.hypot(state.vx, state.vz);
    const targetAnimBlend = clamp(horizSpeed / WALK_SPEED, 0, 1.45);
    const blendLerp = 1 - Math.exp(-12 * dt);

    state.animBlend += (targetAnimBlend - state.animBlend) * blendLerp;
    state.airBlend += ((state.grounded ? 0 : 1) - state.airBlend) * (1 - Math.exp(-14 * dt));
    state.idleTime += dt;

    if (horizSpeed > 0.12 && state.grounded) {
      state.walkPhase += horizSpeed * dt * 2.15;
    } else if (state.grounded) {
      // Gently return stride phase toward neutral stance
      const nearestZero = Math.round(state.walkPhase / Math.PI) * Math.PI;
      state.walkPhase += (nearestZero - state.walkPhase) * (1 - Math.exp(-8 * dt));
    }

    const groundWeight = 1 - state.airBlend;
    const stride = Math.sin(state.walkPhase);
    const swingAmp = Math.min(state.animBlend, 1.35);

    // Grounded stride angles
    const groundLeftLeg = stride * 0.62 * swingAmp;
    const groundRightLeg = -stride * 0.62 * swingAmp;
    const groundLeftArm = -stride * 0.52 * swingAmp;
    const groundRightArm = stride * 0.52 * swingAmp;

    // Subtle athletic jump tuck while airborne
    const airLeftLeg = 0.44;
    const airRightLeg = 0.2;
    const airLeftArm = -0.25;
    const airRightArm = 0.34;

    avatar.leftLegPivot.rotation.x = groundLeftLeg * groundWeight + airLeftLeg * state.airBlend;
    avatar.rightLegPivot.rotation.x = groundRightLeg * groundWeight + airRightLeg * state.airBlend;

    avatar.leftArmPivot.rotation.x = groundLeftArm * groundWeight + airLeftArm * state.airBlend;
    avatar.rightArmPivot.rotation.x = groundRightArm * groundWeight + airRightArm * state.airBlend;

    const armFlare = 0.08 + state.airBlend * 0.2;
    avatar.leftArmPivot.rotation.z = -armFlare;
    avatar.rightArmPivot.rotation.z = armFlare;

    // Walk vertical bob, idle breath, and slight airborne tuck lift
    const walkBob = Math.abs(stride) * 0.055 * Math.min(state.animBlend, 1.2) * groundWeight;
    const idleBreath = Math.sin(state.idleTime * 2.2) * 0.008 * (1 - Math.min(state.animBlend, 1)) * groundWeight;
    avatar.bodyPivot.position.y = walkBob + idleBreath + state.airBlend * 0.055;

    // Slight forward lean when moving/sprinting (-X rotation leans top toward -Z forward)
    const forwardLean = -0.055 * Math.min(state.animBlend, 1.4) * groundWeight - 0.08 * state.airBlend;
    avatar.torsoGroup.rotation.x = forwardLean;
  }

  function computeClampedCameraPose(outPos, outTarget) {
    const isFollow = cameraMode === 'follow';
    const targetHeight = isFollow ? FOLLOW_TARGET_HEIGHT : ORBIT_TARGET_HEIGHT;
    const pitch = isFollow ? followPitch : orbitPitch;
    const distance = isFollow ? followDistance : orbitDistance;

    outTarget.set(state.x, state.y + targetHeight, state.z);

    const horizDist = Math.cos(pitch) * distance;
    const camX = outTarget.x + Math.sin(camYaw) * horizDist;
    const camZ = outTarget.z + Math.cos(camYaw) * horizDist;
    let camY = outTarget.y + Math.sin(pitch) * distance;

    if (isFollow) {
      // Clamp against terrain/water at the camera position AND along the bluff behind the player
      const endFloorY = getSurfaceFloorY(camX, camZ) + FOLLOW_GROUND_CLEARANCE;
      const midX = (outTarget.x + camX) * 0.5;
      const midZ = (outTarget.z + camZ) * 0.5;
      const midFloorY = getSurfaceFloorY(midX, midZ) + 0.65;

      const q3X = outTarget.x + (camX - outTarget.x) * 0.75;
      const q3Z = outTarget.z + (camZ - outTarget.z) * 0.75;
      const q3FloorY = getSurfaceFloorY(q3X, q3Z) + 0.72;

      // Also lift camera if midpoint terrain obstructs the straight line from player to camera
      const losMidY = (outTarget.y + camY) * 0.5;
      const requiredForLos = losMidY < midFloorY ? midFloorY * 2 - outTarget.y : camY;

      camY = Math.max(camY, endFloorY, midFloorY, q3FloorY, requiredForLos);
    } else {
      const orbitFloorY = getSurfaceFloorY(camX, camZ) + ORBIT_GROUND_CLEARANCE;
      camY = Math.max(camY, orbitFloorY);
    }

    outPos.set(camX, camY, camZ);
  }

  function enforceFinalCameraClamp(lookTarget) {
    if (!camera) return;

    if (cameraMode === 'follow') {
      const endFloorY = getSurfaceFloorY(camera.position.x, camera.position.z) + FOLLOW_GROUND_CLEARANCE;
      const midX = (lookTarget.x + camera.position.x) * 0.5;
      const midZ = (lookTarget.z + camera.position.z) * 0.5;
      const midFloorY = getSurfaceFloorY(midX, midZ) + 0.55;
      const minY = Math.max(endFloorY, midFloorY);
      if (camera.position.y < minY) {
        camera.position.y = minY;
      }
    } else {
      const minY = getSurfaceFloorY(camera.position.x, camera.position.z) + ORBIT_GROUND_CLEARANCE;
      if (camera.position.y < minY) {
        camera.position.y = minY;
      }
    }
  }

  function updateCamera(dt, snap = false) {
    if (!camera) return;

    computeClampedCameraPose(desiredCameraPos, desiredLookTarget);

    if (snap || dt <= 0) {
      camera.position.copy(desiredCameraPos);
      currentLookTarget.copy(desiredLookTarget);
    } else {
      const posSmooth = cameraMode === 'follow' ? 1 - Math.exp(-9.5 * dt) : 1 - Math.exp(-12.0 * dt);
      const targetSmooth = 1 - Math.exp(-14.0 * dt);
      camera.position.lerp(desiredCameraPos, posSmooth);
      currentLookTarget.lerp(desiredLookTarget, targetSmooth);
    }

    enforceFinalCameraClamp(currentLookTarget);
    camera.lookAt(currentLookTarget);
  }

  // Initialize avatar transform and camera immediately so first rendered frame is framed cleanly
  avatar.root.position.set(state.x, state.y, state.z);
  avatar.root.rotation.y = state.avatarYaw;
  updateCamera(0, true);

  function update(rawDt) {
    const dt = Number.isFinite(rawDt) ? clamp(rawDt, 0, 0.1) : 0;
    if (dt <= 0) {
      updateCamera(0, false);
      return;
    }

    // Read keyboard + analog touch joystick input relative to horizontal camera yaw
    const keyForward = (keys.forward ? 1 : 0) - (keys.backward ? 1 : 0);
    const keyRight = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const rawForward = clamp(keyForward + analog.forward, -1, 1);
    const rawRight = clamp(keyRight + analog.right, -1, 1);
    const analogMag = Math.min(1, Math.hypot(rawRight, rawForward));

    // Camera horizontal basis: forward = (-sin(yaw), 0, -cos(yaw)), right = (cos(yaw), 0, -sin(yaw))
    const sinYaw = Math.sin(camYaw);
    const cosYaw = Math.cos(camYaw);

    let moveX = -sinYaw * rawForward + cosYaw * rawRight;
    let moveZ = -cosYaw * rawForward - sinYaw * rawRight;

    const inputLen = Math.hypot(moveX, moveZ);
    if (inputLen > 1e-5) {
      moveX /= inputLen;
      moveZ /= inputLen;
    }

    const isSprinting = keys.sprint || analog.sprint;
    const maxSpeed = (isSprinting ? SPRINT_SPEED : WALK_SPEED) * (analogMag > 0.04 ? analogMag : 0);
    const targetVx = moveX * maxSpeed;
    const targetVz = moveZ * maxSpeed;

    const accelRate = state.grounded ? (inputLen > 0 ? 18 : 14) : 6.5;
    const velLerp = 1 - Math.exp(-accelRate * dt);
    state.vx += (targetVx - state.vx) * velLerp;
    state.vz += (targetVz - state.vz) * velLerp;

    if (inputLen === 0 && Math.hypot(state.vx, state.vz) < 0.04) {
      state.vx = 0;
      state.vz = 0;
    }

    // Smoothly rotate explorer toward horizontal movement direction
    const horizSpeed = Math.hypot(state.vx, state.vz);
    if (inputLen > 1e-4 && horizSpeed > 0.15) {
      const targetYaw = Math.atan2(-state.vx, -state.vz);
      const yawDelta = wrapAngle(targetYaw - state.avatarYaw);
      state.avatarYaw = wrapAngle(state.avatarYaw + yawDelta * (1 - Math.exp(-12 * dt)));
    }

    // Sub-step horizontal motion to prevent tunneling through walls or steep cliffs
    const totalDx = state.vx * dt;
    const totalDz = state.vz * dt;
    const totalDist = Math.hypot(totalDx, totalDz);
    const steps = Math.max(1, Math.ceil(totalDist / MAX_STEP_DISTANCE));
    const stepX = totalDx / steps;
    const stepZ = totalDz / steps;

    for (let i = 0; i < steps; i++) {
      stepHorizontal(stepX, stepZ);
    }

    // Jump & coyote time
    if (state.grounded) {
      state.coyoteTimer = COYOTE_TIME;
    } else {
      state.coyoteTimer = Math.max(0, state.coyoteTimer - dt);
    }

    if (state.jumpBufferTimer > 0) {
      state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);
    }

    let jumpedThisFrame = false;
    if (state.jumpBufferTimer > 0 && (state.grounded || state.coyoteTimer > 0)) {
      state.vy = JUMP_VELOCITY;
      state.grounded = false;
      state.coyoteTimer = 0;
      state.jumpBufferTimer = 0;
      jumpedThisFrame = true;
    }

    // Vertical physics & ground clamping
    const wasGrounded = state.grounded && !jumpedThisFrame;
    state.vy += GRAVITY * dt;
    state.y += state.vy * dt;

    const groundY = getTerrainHeight(state.x, state.z);
    if (state.y <= groundY) {
      state.y = groundY;
      state.vy = 0;
      state.grounded = true;
      state.coyoteTimer = COYOTE_TIME;
    } else if (wasGrounded && state.vy <= 0 && state.y - groundY <= DOWNHILL_SNAP_HEIGHT) {
      // Keep grounded while descending gentle slopes without micro-hopping
      state.y = groundY;
      state.vy = 0;
      state.grounded = true;
      state.coyoteTimer = COYOTE_TIME;
    } else {
      state.grounded = false;
    }

    updateAvatarTransformAndAnimation(dt);
    updateCamera(dt, false);
  }

  function setCameraMode(mode) {
    if (mode === 'follow' || mode === 'orbit') {
      cameraMode = mode;
    }
    return cameraMode;
  }

  function toggleCameraMode() {
    return setCameraMode(cameraMode === 'follow' ? 'orbit' : 'follow');
  }

  function getCameraMode() {
    return cameraMode;
  }

  function getPosition() {
    return { x: state.x, y: state.y, z: state.z };
  }

  function getYaw() {
    return camYaw;
  }

  function teleport(x, z, yaw) {
    const safeCoords = clampToWalkableBounds(x, z);
    const initialY = getTerrainHeight(safeCoords.x, safeCoords.z);
    const resolved = resolvePlayerCollision(safeCoords.x, safeCoords.z, initialY, PLAYER_RADIUS, colliders);
    const groundY = getTerrainHeight(resolved.x, resolved.z);

    state.x = resolved.x;
    state.y = groundY;
    state.z = resolved.z;
    state.vx = 0;
    state.vy = 0;
    state.vz = 0;
    state.grounded = true;
    state.coyoteTimer = COYOTE_TIME;
    state.jumpBufferTimer = 0;

    if (typeof yaw === 'number' && Number.isFinite(yaw)) {
      state.avatarYaw = wrapAngle(yaw);
      camYaw = wrapAngle(yaw);
    }

    avatar.root.position.set(state.x, state.y, state.z);
    avatar.root.rotation.y = state.avatarYaw;
    updateCamera(0, true);
  }

  function setAnalogMove(right, forward, sprint = false) {
    const r = Number.isFinite(right) ? clamp(right, -1, 1) : 0;
    const f = Number.isFinite(forward) ? clamp(forward, -1, 1) : 0;
    const mag = Math.hypot(r, f);
    if (mag > 1) {
      analog.right = r / mag;
      analog.forward = f / mag;
    } else {
      analog.right = r;
      analog.forward = f;
    }
    analog.sprint = Boolean(sprint) && mag > 0.1;
  }

  function triggerJump() {
    state.jumpBufferTimer = JUMP_BUFFER_TIME;
  }

  function wasDragging() {
    return lastInteractionDragged;
  }

  function dispose() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('blur', onBlur);
    }

    if (domElement && typeof domElement.removeEventListener === 'function') {
      domElement.removeEventListener('pointerdown', onPointerDown);
      domElement.removeEventListener('wheel', onWheel);
    }

    if (scene && avatar.root.parent === scene) {
      scene.remove(avatar.root);
    }
    avatar.dispose();
  }

  return {
    update,
    setCameraMode,
    toggleCameraMode,
    getCameraMode,
    getPosition,
    getYaw,
    teleport,
    setAnalogMove,
    triggerJump,
    wasDragging,
    dispose,
  };
}
