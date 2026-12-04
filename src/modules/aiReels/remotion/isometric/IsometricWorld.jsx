import React, { useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import { useVideoConfig } from 'remotion';
import { applyIsoCameraTransform, getPacketTrajectory } from './isoCamera.js';
import {
  DecorativeBushPrefab,
  DecorativeTreePrefab,
  WorldEntityPrefab,
} from './LowPolyPrefabs.jsx';

const DECORATION_SLOTS = [
  { kind: 'tree', x: -6.1, z: -5.8, scale: 1.05 },
  { kind: 'bush', x: -5.2, z: -6.1 },
  { kind: 'tree', x: 6.0, z: -5.9, scale: 1.15 },
  { kind: 'bush', x: 5.1, z: 6.0 },
  { kind: 'tree', x: -6.0, z: 5.8, scale: 0.95 },
  { kind: 'tree', x: 6.1, z: 5.5, scale: 1.05 },
  { kind: 'bush', x: -6.1, z: 0.2 },
  { kind: 'bush', x: 6.1, z: -0.4 },
];

const AMBIENT_PARTICLE_SEEDS = Array.from({ length: 14 }).map((_, i) => ({
  x: -5.2 + ((i * 1.7) % 10.4),
  z: -4.8 + ((i * 2.3) % 9.6),
  baseY: 2.1 + (i % 4) * 0.45,
  speed: 14 + (i % 5) * 4,
}));

const CameraRig = ({ targetX, targetZ, zoom, azimuthDeg }) => {
  const { camera } = useThree();

  useLayoutEffect(() => {
    applyIsoCameraTransform(camera, { x: targetX, z: targetZ, zoom, azimuthDeg });
  }, [camera, targetX, targetZ, zoom, azimuthDeg]);

  return null;
};

/**
 * Expanded 14x14 3-zone spatial platform with paved zone pads, architectural dotted grid lines,
 * and low-poly perimeter trees & bushes.
 */
const MultiZoneStage = ({ environment, entities }) => {
  const gridOffsets = [-5.6, -4.2, -2.8, -1.4, 0, 1.4, 2.8, 4.2, 5.6];

  const safeDecorations = useMemo(
    () =>
      DECORATION_SLOTS.filter((slot) =>
        entities.every((e) => Math.hypot((e.x || 0) - slot.x, (e.z || 0) - slot.z) >= 1.65)
      ),
    [entities]
  );

  return (
    <group>
      {/* Expanded 14x14 Ground Slab */}
      <mesh position={[0, -0.35, 0]} receiveShadow>
        <boxGeometry args={[14.2, 0.7, 14.2]} />
        <meshStandardMaterial color={environment.ground} roughness={0.78} metalness={0.12} />
      </mesh>

      {/* Beveled Base Plinth Rim */}
      <mesh position={[0, -0.8, 0]}>
        <boxGeometry args={[14.7, 0.26, 14.7]} />
        <meshStandardMaterial color={environment.groundRim} roughness={0.88} />
      </mesh>

      {/* 3 Distinct Spatial Zone Sub-Pads (Client/Edge Left, Gateway Center, Backend/Cluster Right) */}
      <mesh position={[-4.1, 0.004, 0]} receiveShadow>
        <boxGeometry args={[4.4, 0.012, 12.6]} />
        <meshStandardMaterial color={environment.gridColor} roughness={0.82} transparent opacity={0.32} />
      </mesh>
      <mesh position={[4.1, 0.004, 0]} receiveShadow>
        <boxGeometry args={[4.4, 0.012, 12.6]} />
        <meshStandardMaterial color={environment.roadLine || environment.gridColor} roughness={0.82} transparent opacity={0.34} />
      </mesh>

      {/* High-Contrast Architectural Grid Strips */}
      {gridOffsets.map((offset, i) => (
        <React.Fragment key={i}>
          <mesh position={[offset, 0.008, 0]}>
            <boxGeometry args={[0.032, 0.006, 13.6]} />
            <meshBasicMaterial color={environment.gridColor} transparent opacity={0.85} />
          </mesh>
          <mesh position={[0, 0.008, offset]}>
            <boxGeometry args={[13.6, 0.006, 0.032]} />
            <meshBasicMaterial color={environment.gridColor} transparent opacity={0.85} />
          </mesh>
        </React.Fragment>
      ))}

      {/* Perimeter Low-Poly Trees & Bushes */}
      {safeDecorations.map((dec, idx) =>
        dec.kind === 'tree' ? (
          <DecorativeTreePrefab key={`dec-${idx}`} position={[dec.x, 0, dec.z]} scale={dec.scale || 1} />
        ) : (
          <DecorativeBushPrefab key={`dec-${idx}`} position={[dec.x, 0, dec.z]} />
        )
      )}
    </group>
  );
};

/**
 * Paved 3D road strips with dashed lane markings + glowing spline energy packets/rider vehicle.
 */
const PavedRoadsAndPackets = ({
  paths,
  entitiesById,
  activePlan,
  localFrame,
  sceneFrames,
  environment,
}) => {
  const roadSegments = useMemo(
    () =>
      (paths || [])
        .map((p) => {
          const from = entitiesById.get(p.fromId);
          const to = entitiesById.get(p.toId);
          if (!from || !to) return null;

          const dx = to.x - from.x;
          const dz = to.z - from.z;
          const length = Math.max(0.5, Math.hypot(dx, dz));
          const yaw = Math.atan2(dx, dz);
          const midX = (from.x + to.x) / 2;
          const midZ = (from.z + to.z) / 2;

          const dashCount = Math.max(2, Math.floor(length / 0.72));
          const dashes = Array.from({ length: dashCount }).map((_, idx) => {
            const frac = (idx + 0.5) / dashCount - 0.5;
            return frac * (length - 0.5);
          });

          const curve = new THREE.QuadraticBezierCurve3(
            new THREE.Vector3(from.x, 0.14, from.z),
            new THREE.Vector3(midX, 0.38, midZ),
            new THREE.Vector3(to.x, 0.14, to.z)
          );

          return {
            ...p,
            midX,
            midZ,
            length,
            yaw,
            dashes,
            glowGeometry: new THREE.TubeGeometry(curve, 22, 0.036, 8, false),
          };
        })
        .filter(Boolean),
    [paths, entitiesById]
  );

  useLayoutEffect(
    () => () => {
      roadSegments.forEach((seg) => seg.glowGeometry.dispose());
    },
    [roadSegments]
  );

  const actionType = activePlan?.actionType || 'highlight_entity';
  const actionData = activePlan?.actionData || {};
  const fromEnt = entitiesById.get(actionData.fromId);
  const toEnt = entitiesById.get(actionData.toId);
  const isTravelAction = actionType === 'move_packet' || actionType === 'route_travel';

  const packetData = useMemo(() => {
    if (!isTravelAction || !fromEnt || !toEnt) return null;
    return getPacketTrajectory(fromEnt, toEnt, localFrame, sceneFrames);
  }, [isTravelAction, fromEnt, toEnt, localFrame, sceneFrames]);

  return (
    <group>
      {roadSegments.map((seg, idx) => (
        <group key={idx}>
          {/* Paved Road Strip */}
          <mesh position={[seg.midX, 0.014, seg.midZ]} rotation={[0, seg.yaw, 0]} receiveShadow>
            <boxGeometry args={[0.56, 0.024, seg.length]} />
            <meshStandardMaterial color={environment.roadLine || '#2D3C55'} roughness={0.82} />
          </mesh>
          {/* Dashed Centerline Lane Markings */}
          <group position={[seg.midX, 0.03, seg.midZ]} rotation={[0, seg.yaw, 0]}>
            {seg.dashes.map((zOffset, dIdx) => (
              <mesh key={dIdx} position={[0, 0, zOffset]}>
                <boxGeometry args={[0.07, 0.01, 0.3]} />
                <meshBasicMaterial color="#E2E8F0" transparent opacity={0.7} />
              </mesh>
            ))}
          </group>
          {/* Active Travel Route Glow Overlay (Video-75289 Zomato route trail style) */}
          {isTravelAction &&
            ((fromEnt?.id === seg.fromId && toEnt?.id === seg.toId) ||
              (fromEnt?.id === seg.toId && toEnt?.id === seg.fromId)) && (
              <mesh position={[seg.midX, 0.036, seg.midZ]} rotation={[0, seg.yaw, 0]}>
                <boxGeometry args={[0.16, 0.012, seg.length * 0.96]} />
                <meshBasicMaterial
                  color={environment.accentPrimary || '#F97316'}
                  transparent
                  opacity={0.72 + 0.25 * Math.sin(localFrame / 4)}
                />
              </mesh>
            )}
          {/* Glowing Signal Wire Over Road */}
          <mesh geometry={seg.glowGeometry}>
            <meshStandardMaterial
              color={seg.color || environment.accentSecondary}
              emissive={seg.color || environment.accentSecondary}
              emissiveIntensity={0.62}
            />
          </mesh>
        </group>
      ))}

      {packetData && (
        <>
          {packetData.trail.map((pt, tIdx) => (
            <mesh
              key={`trail-${tIdx}`}
              position={[pt.x, pt.y, pt.z]}
              scale={[0.75 - tIdx * 0.18, 0.75 - tIdx * 0.18, 0.75 - tIdx * 0.18]}
            >
              <sphereGeometry args={[0.2, 14, 14]} />
              <meshBasicMaterial
                color={environment.accentSecondary || '#38BDF8'}
                transparent
                opacity={0.75 - tIdx * 0.22}
              />
            </mesh>
          ))}

          {packetData.isRider ? (
            <group
              position={[packetData.head.x, packetData.head.y, packetData.head.z]}
              rotation={[0, packetData.yaw, 0]}
            >
              <mesh position={[0, 0.14, 0]} castShadow>
                <boxGeometry args={[0.38, 0.2, 0.62]} />
                <meshStandardMaterial color={environment.accentPrimary} roughness={0.35} />
              </mesh>
              <mesh position={[0, 0.36, -0.12]} castShadow>
                <boxGeometry args={[0.32, 0.28, 0.28]} />
                <meshStandardMaterial color="#FBBF24" emissive="#F59E0B" emissiveIntensity={0.45} />
              </mesh>
            </group>
          ) : (
            <group position={[packetData.head.x, packetData.head.y, packetData.head.z]}>
              <mesh castShadow>
                <sphereGeometry args={[0.26, 18, 18]} />
                <meshStandardMaterial
                  color={environment.accentPrimary}
                  emissive={environment.accentPrimary}
                  emissiveIntensity={1.3}
                />
              </mesh>
            </group>
          )}
        </>
      )}
    </group>
  );
};

/**
 * Full-bleed Remotion ThreeCanvas rendering the 14x14 multi-zone 3D stage with zero shadow warnings.
 */
export const IsometricWorld = ({
  worldMap,
  environment,
  activePlan,
  cameraTarget,
  frame,
  localFrame,
  sceneFrames,
}) => {
  const { width, height } = useVideoConfig();
  const entities = worldMap?.worldEntities || [];
  const paths = worldMap?.paths || [];

  const entitiesById = useMemo(() => {
    const map = new Map();
    entities.forEach((e) => map.set(e.id, e));
    return map;
  }, [entities]);

  return (
    <ThreeCanvas
      orthographic
      shadows={{ enabled: true, type: THREE.PCFShadowMap }}
      width={width}
      height={height}
      style={{ backgroundColor: environment.bg }}
      camera={{ position: [15.5, 15, 15.5], zoom: 80, near: 0.1, far: 220 }}
    >
      <CameraRig
        targetX={cameraTarget.x}
        targetZ={cameraTarget.z}
        zoom={cameraTarget.zoom}
        azimuthDeg={cameraTarget.azimuthDeg}
      />

      <ambientLight intensity={environment.ambientIntensity || 0.86} />
      <directionalLight
        position={[12, 20, 10]}
        intensity={environment.keyLightIntensity || 1.6}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-camera-left={-9.5}
        shadow-camera-right={9.5}
        shadow-camera-top={9.5}
        shadow-camera-bottom={-9.5}
      />
      <directionalLight
        position={[-10, 8, -11]}
        intensity={0.78}
        color={environment.accentSecondary}
      />

      <MultiZoneStage environment={environment} entities={entities} />
      <PavedRoadsAndPackets
        paths={paths}
        entitiesById={entitiesById}
        activePlan={activePlan}
        localFrame={localFrame}
        sceneFrames={sceneFrames}
        environment={environment}
      />

      {entities.map((entity) => (
        <WorldEntityPrefab
          key={entity.id}
          entity={entity}
          isFocused={activePlan?.focusEntityId === entity.id}
          actionType={activePlan?.actionType}
          actionData={activePlan?.actionData}
          frame={frame}
          localFrame={localFrame}
          sceneFrames={sceneFrames}
        />
      ))}

      {/* Subtle Ambient Floating Data Particles */}
      {AMBIENT_PARTICLE_SEEDS.map((p, idx) => (
        <mesh
          key={`pt-${idx}`}
          position={[p.x, p.baseY + Math.sin(frame / p.speed + idx) * 0.25, p.z]}
        >
          <octahedronGeometry args={[0.075, 0]} />
          <meshBasicMaterial
            color={idx % 2 === 0 ? environment.accentSecondary : environment.accentPrimary}
            transparent
            opacity={0.55}
          />
        </mesh>
      ))}
    </ThreeCanvas>
  );
};
