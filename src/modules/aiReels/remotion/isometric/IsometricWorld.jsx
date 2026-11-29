import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import { interpolate, useVideoConfig } from 'remotion';
import { WorldEntityPrefab } from './LowPolyPrefabs.jsx';

const BASE_ISO_ZOOM = 84;

const CameraRig = ({ targetX, targetZ, zoom }) => {
  const { camera } = useThree();

  useEffect(() => {
    const camDist = 14;
    camera.position.set(targetX + camDist, camDist, targetZ + camDist);
    camera.lookAt(targetX, 0.4, targetZ);
    camera.zoom = BASE_ISO_ZOOM * zoom;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }, [camera, targetX, targetZ, zoom]);

  return null;
};

const ScenePlatform = ({ environment }) => {
  const gridOffsets = [-4.2, -2.8, -1.4, 0, 1.4, 2.8, 4.2];

  return (
    <group>
      {/* Primary Ground Slab */}
      <mesh position={[0, -0.35, 0]} receiveShadow>
        <boxGeometry args={[12.4, 0.7, 12.4]} />
        <meshStandardMaterial color={environment.ground} roughness={0.85} metalness={0.08} />
      </mesh>

      {/* Deeper Beveled Base Plinth */}
      <mesh position={[0, -0.78, 0]}>
        <boxGeometry args={[12.8, 0.24, 12.8]} />
        <meshStandardMaterial color={environment.groundRim} roughness={0.9} />
      </mesh>

      {/* Subtle Isometric Architectural Grid Strips */}
      {gridOffsets.map((offset, i) => (
        <React.Fragment key={i}>
          <mesh position={[offset, 0.004, 0]}>
            <boxGeometry args={[0.025, 0.006, 11.8]} />
            <meshBasicMaterial color={environment.gridColor} transparent opacity={0.55} />
          </mesh>
          <mesh position={[0, 0.004, offset]}>
            <boxGeometry args={[11.8, 0.006, 0.025]} />
            <meshBasicMaterial color={environment.gridColor} transparent opacity={0.55} />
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
            new THREE.Vector3(midX, 0.42, midZ),
            new THREE.Vector3(to.x, 0.14, to.z)
          );
          return { ...p, curve, geometry: new THREE.TubeGeometry(curve, 24, 0.048, 8, false) };
        })
        .filter(Boolean),
    [paths, entitiesById]
  );

  useEffect(
    () => () => {
      curves.forEach((c) => c.geometry.dispose());
    },
    [curves]
  );

  const actionType = activePlan?.actionType || 'highlight_entity';
  const actionData = activePlan?.actionData || {};
  const fromEnt = entitiesById.get(actionData.fromId);
  const toEnt = entitiesById.get(actionData.toId);

  const packetData = useMemo(() => {
    if (actionType !== 'move_packet' || !fromEnt || !toEnt) return null;
    const cycleFrames = Math.max(45, Math.round(sceneFrames * 0.55));
    const cycleProgress = (localFrame % cycleFrames) / cycleFrames;
    const t = interpolate(cycleProgress, [0, 1], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(fromEnt.x, 0.25, fromEnt.z),
      new THREE.Vector3((fromEnt.x + toEnt.x) / 2, 0.65, (fromEnt.z + toEnt.z) / 2),
      new THREE.Vector3(toEnt.x, 0.25, toEnt.z)
    );
    const point = curve.getPoint(t);
    const tangent = curve.getTangent(t);
    const yaw = Math.atan2(tangent.x, tangent.z);
    return {
      point,
      yaw,
      isRider: fromEnt.type === 'rider' || toEnt.type === 'rider',
    };
  }, [actionType, fromEnt, toEnt, localFrame, sceneFrames]);

  return (
    <group>
      {curves.map((item, idx) => (
        <mesh key={idx} geometry={item.geometry}>
          <meshStandardMaterial
            color={item.color || environment.accentSecondary}
            emissive={item.color || environment.accentSecondary}
            emissiveIntensity={0.45}
            roughness={0.3}
          />
        </mesh>
      ))}

      {packetData &&
        (packetData.isRider ? (
          <group
            position={[packetData.point.x, packetData.point.y, packetData.point.z]}
            rotation={[0, packetData.yaw, 0]}
          >
            <mesh position={[0, 0.14, 0]} castShadow>
              <boxGeometry args={[0.32, 0.18, 0.54]} />
              <meshStandardMaterial color={environment.accentPrimary} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.34, -0.1]} castShadow>
              <boxGeometry args={[0.28, 0.26, 0.26]} />
              <meshStandardMaterial color="#FBBF24" emissive="#F59E0B" emissiveIntensity={0.35} />
            </mesh>
          </group>
        ) : (
          <group position={[packetData.point.x, packetData.point.y, packetData.point.z]}>
            <mesh castShadow>
              <sphereGeometry args={[0.24, 18, 18]} />
              <meshStandardMaterial
                color={environment.accentPrimary}
                emissive={environment.accentPrimary}
                emissiveIntensity={1.1}
              />
            </mesh>
          </group>
        ))}
    </group>
  );
};

/**
 * Full-bleed Remotion ThreeCanvas rendering the 3D Isometric Diorama stage with deterministic camera motion.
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
      shadows
      width={width}
      height={height}
      style={{ backgroundColor: environment.bg }}
      camera={{ position: [14, 14, 14], zoom: BASE_ISO_ZOOM, near: 0.1, far: 200 }}
    >
      <CameraRig
        targetX={cameraTarget.x}
        targetZ={cameraTarget.z}
        zoom={cameraTarget.zoom}
      />

      <ambientLight intensity={environment.ambientIntensity || 0.72} />
      <directionalLight
        position={[10, 18, 8]}
        intensity={environment.keyLightIntensity || 1.35}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
      />
      <directionalLight position={[-8, 6, -10]} intensity={0.42} color={environment.accentSecondary} />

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
        />
      ))}
    </ThreeCanvas>
  );
};
