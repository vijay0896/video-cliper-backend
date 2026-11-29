import * as THREE from 'three';

export const STAGE_WIDTH = 1080;
export const STAGE_HEIGHT = 1920;
export const BASE_ISO_ZOOM = 76;

const ENTITY_TOP_HEIGHTS = {
  server: 1.9,
  gateway: 1.65,
  bucket: 1.65,
  database: 1.55,
  house: 1.85,
  cloud: 1.55,
  user: 1.35,
  hacker: 1.35,
  rider: 1.35,
};

/**
 * Returns deterministic 3D mesh height for anchor projection above each prefab.
 * @param {string} [entityType='server']
 * @returns {number}
 */
export const getEntityTopHeight = (entityType = 'server') =>
  ENTITY_TOP_HEIGHTS[String(entityType || '').toLowerCase()] ?? 1.65;

/**
 * Applies the canonical isometric camera transform so the 3D diorama platform sits in
 * the lower-middle frame (roughly y: 700..1580), leaving upper space cleanly open for the rich HUD card.
 * Shared verbatim between ThreeCanvas CameraRig and 2D screen projection.
 * @param {THREE.OrthographicCamera} camera
 * @param {{ x?: number, z?: number, zoom?: number }} cameraTarget
 */
export const applyIsoCameraTransform = (camera, { x = 0, z = 0, zoom = 1.15 } = {}) => {
  const safeZoom = Math.max(1.0, Math.min(1.6, Number(zoom) || 1.15));
  const effectiveZoom = BASE_ISO_ZOOM * safeZoom;
  // Drop world board ~175px below screen center (960 -> ~1135) so upper HUD card y:160..580 stays completely clear
  const screenDropPx = 175;
  const worldYOffset = (screenDropPx / effectiveZoom) * 1.2;

  const targetY = 0.25 + worldYOffset;
  const camDist = 14.5;

  camera.position.set(x + camDist, targetY + camDist * 0.92, z + camDist);
  camera.lookAt(x, targetY, z);
  camera.zoom = effectiveZoom;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
};

const projectionCamera = new THREE.OrthographicCamera(
  -STAGE_WIDTH / 2,
  STAGE_WIDTH / 2,
  STAGE_HEIGHT / 2,
  -STAGE_HEIGHT / 2,
  0.1,
  200
);
const projectionVector = new THREE.Vector3();

/**
 * Deterministic 3D -> 2D CSS pixel projection synced pixel-for-pixel with IsometricWorld's ThreeCanvas.
 * Prevents headless Chromium flicker and guarantees 0-frame lag on HTML labels.
 * @param {[number, number, number]} worldPoint
 * @param {{ x: number, z: number, zoom: number }} cameraTarget
 * @returns {{ x: number, y: number }}
 */
export const projectWorldToScreen = (worldPoint, cameraTarget) => {
  applyIsoCameraTransform(projectionCamera, cameraTarget);
  projectionVector.set(worldPoint[0], worldPoint[1], worldPoint[2]);
  projectionVector.project(projectionCamera);
  return {
    x: Number(((projectionVector.x * 0.5 + 0.5) * STAGE_WIDTH).toFixed(1)),
    y: Number(((-projectionVector.y * 0.5 + 0.5) * STAGE_HEIGHT).toFixed(1)),
  };
};

/**
 * Builds deterministic spline packet positions + trailing energy beam samples along a QuadraticBezierCurve3.
 * Shared by both IsometricWorld (3D glowing beam) and FloatingHudLayer (floating packet label).
 */
export const getPacketTrajectory = (fromEnt, toEnt, localFrame, sceneFrames) => {
  if (!fromEnt || !toEnt) return null;

  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(fromEnt.x, 0.28, fromEnt.z),
    new THREE.Vector3((fromEnt.x + toEnt.x) / 2, 0.95, (fromEnt.z + toEnt.z) / 2),
    new THREE.Vector3(toEnt.x, 0.28, toEnt.z)
  );

  // Smooth looping pulse across ~55% of scene duration with ease-in-out shaping
  const cycleFrames = Math.max(42, Math.round(sceneFrames * 0.55));
  const linearT = (localFrame % cycleFrames) / cycleFrames;
  const easedT = linearT < 0.5 ? 2 * linearT * linearT : 1 - Math.pow(-2 * linearT + 2, 2) / 2;

  const head = curve.getPoint(easedT);
  const tangent = curve.getTangent(easedT);
  const trail = [0.045, 0.09, 0.135].map((lag) => curve.getPoint(Math.max(0, easedT - lag)));

  return {
    head,
    trail,
    yaw: Math.atan2(tangent.x, tangent.z),
    isRider: fromEnt.type === 'rider' || toEnt.type === 'rider',
  };
};
