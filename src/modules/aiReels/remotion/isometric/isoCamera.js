import * as THREE from 'three';

export const STAGE_WIDTH = 1080;
export const STAGE_HEIGHT = 1920;
export const BASE_ISO_ZOOM = 66;

const ENTITY_TOP_HEIGHTS = {
  server_gate: 2.48,
  server: 2.48,
  gateway: 2.48,
  server_cluster: 2.15,
  database: 2.15,
  cloud: 2.15,
  token_bucket: 2.18,
  bucket: 2.18,
  device_screen: 2.05,
  house_building: 2.1,
  house: 2.1,
  character_desk: 1.75,
  user: 1.75,
  hacker: 1.75,
  rider_vehicle: 1.48,
  rider: 1.48,
};

/**
 * Returns deterministic 3D mesh height for floating label anchor projection above each composite prefab.
 * @param {string} [entityType='server_gate']
 * @returns {number}
 */
export const getEntityTopHeight = (entityType = 'server_gate') =>
  ENTITY_TOP_HEIGHTS[String(entityType || '').toLowerCase()] ?? 2.0;

/**
 * Applies cinematic isometric camera positioning (x, z focus + zoom + azimuthDeg orbit offset)
 * and offsets vertical framing so the 3D diorama sits cleanly in the lower-middle zone (y: 800..1580),
 * leaving the upper HUD simulator zone (y: 150..640) unobstructed.
 * Shared verbatim between ThreeCanvas CameraRig and 2D screen projection.
 * @param {THREE.OrthographicCamera} camera
 * @param {{ x?: number, z?: number, zoom?: number, azimuthDeg?: number }} [cameraTarget]
 */
export const applyIsoCameraTransform = (
  camera,
  { x = 0, z = 0, zoom = 1.12, azimuthDeg = 0 } = {}
) => {
  const safeZoom = Math.max(0.95, Math.min(2.25, Number(zoom) || 1.12));
  const effectiveZoom = BASE_ISO_ZOOM * safeZoom;

  // Camera distance & pitch geometry
  const horizDist = Math.hypot(15.5, 15.5); // ~21.92 units
  const camHeightOffset = 14.5;
  const cosPitch = horizDist / Math.hypot(horizDist, camHeightOffset);

  // Drop world board center ~225px below screen vertical middle (960 -> ~1185)
  // so the 3-zone 14x14 diorama sits cleanly in y: 800..1580 below upper HUD widgets (y: 150..640).
  const screenDropPx = 225;
  const worldYOffset = screenDropPx / (effectiveZoom * cosPitch);
  const targetY = 0.28 + worldYOffset;

  const clampedAzimuth = Math.max(-25, Math.min(25, Number(azimuthDeg) || 0));
  const azimuthRad = Math.PI / 4 + (clampedAzimuth * Math.PI) / 180;

  const camX = x + Math.sin(azimuthRad) * horizDist;
  const camZ = z + Math.cos(azimuthRad) * horizDist;

  camera.position.set(camX, targetY + camHeightOffset, camZ);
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
 * Prevents headless Chromium flicker and guarantees zero-frame lag on HTML pill tags.
 * @param {[number, number, number]} worldPoint
 * @param {{ x?: number, z?: number, zoom?: number, azimuthDeg?: number }} cameraTarget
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
 * Shared by both IsometricWorld (3D glowing beam / scooter) and FloatingHudLayer (projected packet tag).
 */
export const getPacketTrajectory = (fromEnt, toEnt, localFrame, sceneFrames) => {
  if (!fromEnt || !toEnt) return null;

  const isRiderRoute =
    fromEnt.type === 'rider' ||
    toEnt.type === 'rider' ||
    fromEnt.type === 'rider_vehicle' ||
    toEnt.type === 'rider_vehicle';

  const midLift = isRiderRoute ? 0.42 : 0.95;
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(fromEnt.x, 0.24, fromEnt.z),
    new THREE.Vector3((fromEnt.x + toEnt.x) / 2, midLift, (fromEnt.z + toEnt.z) / 2),
    new THREE.Vector3(toEnt.x, 0.24, toEnt.z)
  );

  // Smooth looping travel across ~55% of scene duration with ease-in-out shaping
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
    isRider: isRiderRoute,
  };
};
