import React, { useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import { useVideoConfig } from 'remotion';
import { applyIsoCameraTransform, getPacketTrajectory } from './isoCamera.js';
import { WorldEntityPrefab } from './LowPolyPrefabs.jsx';

const CameraRig = ({ targetX, targetZ, zoom }) => {
  const { camera } = useThree();

  useLayoutEffect(() => {
    applyIsoCameraTransform(camera, { x: targetX, z: targetZ, zoom });
  }, [camera, targetX, targetZ, zoom]);

  return null;
};

const ScenePlatform = ({ environment }) => {
  const gridOffsets = [-4.2, -2.8, -1.4, 0, 1.4, 2.8, 4.2];

  return (
    <group>
      {/* Primary Raised Beveled Slate Ground Slab */}
      <mesh position={[0, -0.35, 0]} receiveShadow>
        <boxGeometry args={[12.4, 0.7, 12.4]} />
        <meshStandardMaterial color={environment.ground} roughness={0.78} metalness={0.12} />
      </mesh>

      {/* Deeper Beveled Base Plinth */}
      <mesh position={[0, -0.78, 0]}>
        <boxGeometry args={[12.85, 0.24, 12.85]} />
        <meshStandardMaterial color={environment.groundRim} roughness={0.85} />
      </mesh>

      {/* Subtle Glowing Top Rim Edge Accent */}
      <mesh position={[0, -0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[8.55, 8.68, 4]} />
        <meshBasicMaterial color={environment.roadLine} transparent opacity={0.45} />
      </mesh>

      {/* High-Contrast Architectural Grid Strips */}
      {gridOffsets.map((offset, i) => (
        <React.Fragment key={i}>
          <mesh position={[offset, 0.006, 0]}>
            <boxGeometry args={[0.032, 0.006, 11.8]} />
            <meshBasicMaterial color={environment.gridColor} transparent opacity={0.92} />
          </mesh>
          <mesh position={[0, 0.006, offset]}>
            <boxGeometry args={[11.8, 0.006, 0.032]} />
            <meshBasicMaterial color={environment.gridColor} transparent opacity={0.92} />
          </mesh>
        </React.Fragment>
      ))}
    </group>
  );
};

const SplinePathsAndPackets = ({
  paths,
  entitiesById,
  activePlan,
  localFrame,
  sceneFrames,
  environment,
}) => {
  const curves = useMemo(
    () =>
      (paths || [])
        .map((p) => {
          const from = entitiesById.get(p.fromId);
          const to = entitiesById.get(p.toId);
          if (!from || !to) return null;
          const midX = (from.x + to.x) / 2;
          const midZ = (from.z + to.z) / 2;
          const curve = new THREE.QuadraticBezierCurve3(
            new THREE.Vector3(from.x, 0.14, from.z),
            new THREE.Vector3(midX, 0.45, midZ),
            new THREE.Vector3(to.x, 0.14, to.z)
          );
          return {
            ...p,
            roadGeometry: new THREE.TubeGeometry(curve, 24, 0.11, 8, false),
            glowGeometry: new THREE.TubeGeometry(curve, 24, 0.046, 8, false),
          };
        })
        .filter(Boolean),
    [paths, entitiesById]
  );

  useLayoutEffect(
    () => () => {
      curves.forEach((c) => {
        c.roadGeometry.dispose();
        c.glowGeometry.dispose();
      });
    },
    [curves]
  );

  const actionType = activePlan?.actionType || 'highlight_entity';
  const actionData = activePlan?.actionData || {};
  const fromEnt = entitiesById.get(actionData.fromId);
  const toEnt = entitiesById.get(actionData.toId);

  const packetData = useMemo(() => {
    if (actionType !== 'move_packet' || !fromEnt || !toEnt) return null;
    return getPacketTrajectory(fromEnt, toEnt, localFrame, sceneFrames);
  }, [actionType, fromEnt, toEnt, localFrame, sceneFrames]);

  return (
    <group>
      {curves.map((item, idx) => (
        <React.Fragment key={idx}>
          <mesh geometry={item.roadGeometry} receiveShadow>
            <meshStandardMaterial color={environment.roadLine || '#384D70'} roughness={0.7} />
          </mesh>
          <mesh geometry={item.glowGeometry}>
            <meshStandardMaterial
              color={item.color || environment.accentSecondary}
              emissive={item.color || environment.accentSecondary}
              emissiveIntensity={0.65}
              roughness={0.25}
            />
          </mesh>
        </React.Fragment>
      ))}

      {packetData && (
        <>
          {/* Trailing Energy Beam Spheres */}
          {packetData.trail.map((pt, tIdx) => (
            <mesh
              key={`trail-${tIdx}`}
              position={[pt.x, pt.y, pt.z]}
              scale={[0.72 - tIdx * 0.18, 0.72 - tIdx * 0.18, 0.72 - tIdx * 0.18]}
            >
              <sphereGeometry args={[0.2, 14, 14]} />
              <meshBasicMaterial
                color={environment.accentSecondary || '#38BDF8'}
                transparent
                opacity={0.7 - tIdx * 0.2}
              />
            </mesh>
          ))}

          {/* Primary Packet Sphere or Delivery Rider */}
          {packetData.isRider ? (
            <group
              position={[packetData.head.x, packetData.head.y, packetData.head.z]}
              rotation={[0, packetData.yaw, 0]}
            >
              <mesh position={[0, 0.14, 0]} castShadow>
                <boxGeometry args={[0.34, 0.18, 0.56]} />
                <meshStandardMaterial color={environment.accentPrimary} roughness={0.35} />
              </mesh>
              <mesh position={[0, 0.34, -0.1]} castShadow>
                <boxGeometry args={[0.28, 0.26, 0.26]} />
                <meshStandardMaterial color="#FBBF24" emissive="#F59E0B" emissiveIntensity={0.45} />
              </mesh>
            </group>
          ) : (
            <group position={[packetData.head.x, packetData.head.y, packetData.head.z]}>
              <mesh castShadow>
                <sphereGeometry args={[0.25, 18, 18]} />
                <meshStandardMaterial
                  color={environment.accentPrimary}
                  emissive={environment.accentPrimary}
                  emissiveIntensity={1.25}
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
 * Full-bleed Remotion ThreeCanvas rendering the 3D Isometric Diorama stage with
 * zero Three.js shadow deprecation warnings (PCFShadowMap) and deterministic camera motion.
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
      camera={{ position: [14.5, 15, 14.5], zoom: 88, near: 0.1, far: 200 }}
    >
      <CameraRig
        targetX={cameraTarget.x}
        targetZ={cameraTarget.z}
        zoom={cameraTarget.zoom}
      />

      <ambientLight intensity={environment.ambientIntensity || 0.86} />
      <directionalLight
        position={[11, 19, 9]}
        intensity={environment.keyLightIntensity || 1.6}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-camera-left={-7.5}
        shadow-camera-right={7.5}
        shadow-camera-top={7.5}
        shadow-camera-bottom={-7.5}
      />
      <directionalLight
        position={[-9, 7, -11]}
        intensity={0.75}
        color={environment.accentSecondary}
      />

      <ScenePlatform environment={environment} />
      <SplinePathsAndPackets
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
    </ThreeCanvas>
  );
};
