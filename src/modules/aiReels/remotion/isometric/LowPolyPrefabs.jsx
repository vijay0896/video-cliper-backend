import React from 'react';
import * as THREE from 'three';
import { interpolate, spring, useVideoConfig } from 'remotion';

const TokenStack = ({ fillRatio, frame, accentColor }) => {
  const tokenCount = 5;
  const visibleTokens = Math.max(1, Math.round(fillRatio * tokenCount));
  const shimmer = 0.4 + 0.2 * Math.sin(frame / 6);

  return (
    <group>
      {Array.from({ length: tokenCount }).map((_, idx) => {
        if (idx >= visibleTokens) return null;
        const y = 0.2 + idx * 0.24;
        return (
          <mesh key={idx} position={[0, y, 0]} castShadow>
            <cylinderGeometry args={[0.42, 0.42, 0.14, 24]} />
            <meshStandardMaterial
              color="#FBBF24"
              emissive={accentColor || '#F59E0B'}
              emissiveIntensity={shimmer}
              metalness={0.45}
              roughness={0.25}
            />
          </mesh>
        );
      })}
    </group>
  );
};

const ServerPrefab = ({ color, isFocused, actionType, frame }) => {
  const isBlocked = isFocused && actionType === 'gate_block';
  const ledColor =
    isBlocked ? '#EF4444' : isFocused && (actionType === 'gate_open' || actionType === 'shield_lock') ? '#10B981' : color;
  const ledPulse = 0.75 + 0.35 * Math.sin(frame / 5);

  return (
    <group>
      <mesh position={[0, 0.9, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.15, 1.8, 1.15]} />
        <meshStandardMaterial color="#1E293B" roughness={0.38} metalness={0.35} />
      </mesh>
      <mesh position={[0, 1.84, 0]} castShadow>
        <boxGeometry args={[1.05, 0.1, 1.05]} />
        <meshStandardMaterial color="#38475C" roughness={0.32} metalness={0.4} />
      </mesh>
      <mesh position={[0.46, 0.92, 0.59]}>
        <boxGeometry args={[0.14, 1.35, 0.04]} />
        <meshStandardMaterial color={ledColor} emissive={ledColor} emissiveIntensity={ledPulse} />
      </mesh>
      {[0.45, 0.85, 1.25].map((y, idx) => (
        <mesh key={idx} position={[-0.08, y, 0.59]}>
          <boxGeometry args={[0.72, 0.12, 0.03]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>
      ))}
    </group>
  );
};

const GatewayPrefab = ({ color, isFocused, actionType, localFrame, fps }) => {
  const armSpring = spring({
    frame: localFrame,
    fps,
    config: { damping: 14, stiffness: 120 },
  });

  let armAngle = 0.32 + 0.12 * Math.sin(localFrame / 10);
  if (isFocused && actionType === 'gate_open') {
    armAngle = interpolate(armSpring, [0, 1], [0.05, 1.2]);
  } else if (isFocused && actionType === 'gate_block') {
    armAngle = interpolate(armSpring, [0, 1], [0.85, -0.05]);
  }

  const gateBlocked = isFocused && actionType === 'gate_block';
  const beaconColor = gateBlocked ? '#EF4444' : '#10B981';

  return (
    <group>
      <mesh position={[-0.52, 0.72, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.46, 1.44, 0.68]} />
        <meshStandardMaterial color="#273449" roughness={0.4} metalness={0.28} />
      </mesh>
      <mesh position={[-0.52, 1.52, 0]}>
        <sphereGeometry args={[0.17, 16, 16]} />
        <meshStandardMaterial color={beaconColor} emissive={beaconColor} emissiveIntensity={1.1} />
      </mesh>
      <mesh position={[0.62, 0.36, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.12, 0.72, 12]} />
        <meshStandardMaterial color="#475569" metalness={0.4} />
      </mesh>
      <group position={[-0.28, 0.68, 0.25]} rotation={[0, 0, armAngle]}>
        <mesh position={[0.52, 0, 0]} castShadow>
          <boxGeometry args={[1.1, 0.11, 0.11]} />
          <meshStandardMaterial
            color={gateBlocked ? '#EF4444' : color}
            emissive={gateBlocked ? '#EF4444' : color}
            emissiveIntensity={0.55}
          />
        </mesh>
      </group>
    </group>
  );
};

const BucketPrefab = ({ color, isFocused, actionType, actionData, frame, localFrame, sceneFrames }) => {
  const targetRatio = actionData?.fillRatio ?? 0.65;
  const progress = Math.min(1, localFrame / Math.max(24, Math.round(sceneFrames * 0.75)));

  let animatedFill = targetRatio;
  if (isFocused && actionType === 'fill_bucket') {
    animatedFill = interpolate(progress, [0, 1], [0.2, Math.max(0.45, targetRatio)]);
  } else if (isFocused && actionType === 'drain_bucket') {
    animatedFill = interpolate(progress, [0, 1], [0.95, Math.min(0.4, targetRatio)]);
  }

  return (
    <group>
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <cylinderGeometry args={[0.64, 0.56, 0.16, 28]} />
        <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.85, 0]}>
        <cylinderGeometry args={[0.68, 0.58, 1.45, 28, 1, true]} />
        <meshStandardMaterial
          color={color || '#38BDF8'}
          transparent
          opacity={0.32}
          roughness={0.15}
          metalness={0.2}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0, 1.56, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.68, 0.06, 12, 32]} />
        <meshStandardMaterial color={color || '#F59E0B'} emissive={color} emissiveIntensity={0.5} />
      </mesh>
      <TokenStack fillRatio={animatedFill} frame={frame} accentColor={color} />
    </group>
  );
};

const DatabasePrefab = ({ color, frame }) => {
  const pulse = 0.55 + 0.35 * Math.sin(frame / 6);
  return (
    <group>
      {[0.28, 0.78, 1.28].map((y, idx) => (
        <mesh key={idx} position={[0, y, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.68, 0.68, 0.34, 28]} />
          <meshStandardMaterial color="#1E293B" roughness={0.35} metalness={0.4} />
        </mesh>
      ))}
      {[0.53, 1.03].map((y, idx) => (
        <mesh key={`ring-${idx}`} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.64, 0.048, 10, 28]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={pulse} />
        </mesh>
      ))}
    </group>
  );
};

const CharacterPrefab = ({ type, color, frame }) => {
  const isHacker = type === 'hacker';
  const isRider = type === 'rider';

  if (isRider) {
    const bounce = Math.abs(Math.sin(frame / 6)) * 0.05;
    return (
      <group position={[0, bounce, 0]}>
        <mesh position={[0, 0.28, 0]} castShadow>
          <boxGeometry args={[0.95, 0.22, 0.44]} />
          <meshStandardMaterial color={color || '#F97316'} roughness={0.35} />
        </mesh>
        {[-0.36, 0.36].map((wx, idx) => (
          <mesh key={idx} position={[wx, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.16, 0.14, 16]} />
            <meshStandardMaterial color="#0F172A" />
          </mesh>
        ))}
        <mesh position={[-0.22, 0.62, 0]} castShadow>
          <boxGeometry args={[0.46, 0.44, 0.46]} />
          <meshStandardMaterial color="#F59E0B" emissive="#F59E0B" emissiveIntensity={0.28} />
        </mesh>
        <mesh position={[0.16, 0.68, 0]} castShadow>
          <cylinderGeometry args={[0.16, 0.2, 0.5, 14]} />
          <meshStandardMaterial color="#38BDF8" />
        </mesh>
        <mesh position={[0.16, 1.06, 0]} castShadow>
          <sphereGeometry args={[0.19, 16, 16]} />
          <meshStandardMaterial color="#F8FAFC" />
        </mesh>
      </group>
    );
  }

  const shirtColor = isHacker ? '#EF4444' : color || '#38BDF8';
  return (
    <group>
      <mesh position={[0, 0.42, 0.34]} castShadow receiveShadow>
        <boxGeometry args={[0.92, 0.1, 0.46]} />
        <meshStandardMaterial color="#38475C" />
      </mesh>
      <mesh position={[0, 0.68, 0.38]} rotation={[-0.2, 0, 0]}>
        <boxGeometry args={[0.56, 0.36, 0.04]} />
        <meshStandardMaterial color={shirtColor} emissive={shirtColor} emissiveIntensity={0.85} />
      </mesh>
      <mesh position={[0, 0.56, -0.14]} castShadow>
        <cylinderGeometry args={[0.22, 0.28, 0.66, 16]} />
        <meshStandardMaterial color={shirtColor} roughness={0.42} />
      </mesh>
      <mesh position={[0, 1.06, -0.14]} castShadow>
        <sphereGeometry args={[0.23, 18, 18]} />
        <meshStandardMaterial color={isHacker ? '#1E293B' : '#FDE68A'} />
      </mesh>
    </group>
  );
};

const HousePrefab = ({ color }) => (
  <group>
    <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
      <boxGeometry args={[1.15, 1.1, 1.05]} />
      <meshStandardMaterial color="#E2E8F0" roughness={0.6} />
    </mesh>
    <mesh position={[0, 1.42, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
      <coneGeometry args={[0.96, 0.72, 4]} />
      <meshStandardMaterial color={color || '#F97316'} roughness={0.45} />
    </mesh>
    <mesh position={[0, 0.52, 0.54]}>
      <boxGeometry args={[0.42, 0.36, 0.04]} />
      <meshStandardMaterial color="#FACC15" emissive="#F59E0B" emissiveIntensity={0.85} />
    </mesh>
  </group>
);

const CloudPrefab = ({ color, frame }) => {
  const hoverY = 0.85 + Math.sin(frame / 16) * 0.08;
  return (
    <group position={[0, hoverY, 0]}>
      {[
        [0, 0.16, 0, 0.48],
        [-0.42, 0.04, 0.08, 0.36],
        [0.42, 0.06, -0.06, 0.38],
        [0.08, 0.24, 0.24, 0.32],
      ].map(([x, y, z, r], idx) => (
        <mesh key={idx} position={[x, y, z]} castShadow>
          <sphereGeometry args={[r, 18, 18]} />
          <meshStandardMaterial
            color="#F1F5F9"
            emissive={color || '#38BDF8'}
            emissiveIntensity={0.22}
            roughness={0.32}
          />
        </mesh>
      ))}
    </group>
  );
};

const ShieldLockDome = ({ color, frame, localFrame, fps }) => {
  const domeEnter = spring({
    frame: localFrame,
    fps,
    config: { damping: 14, stiffness: 110 },
  });
  const shieldColor = color || '#10B981';
  const haloSpin = frame * 0.05;

  return (
    <group scale={[domeEnter, domeEnter, domeEnter]}>
      {/* Glowing Translucent Protective Shield Dome */}
      <mesh position={[0, 0.15, 0]}>
        <sphereGeometry args={[1.38, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.54]} />
        <meshStandardMaterial
          color={shieldColor}
          emissive={shieldColor}
          emissiveIntensity={0.42}
          transparent
          opacity={0.26}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Rotating Orbit Security Seal Ring */}
      <mesh position={[0, 1.38, 0]} rotation={[Math.PI / 2, 0, haloSpin]}>
        <torusGeometry args={[0.95, 0.045, 10, 32]} />
        <meshStandardMaterial color={shieldColor} emissive={shieldColor} emissiveIntensity={1.1} />
      </mesh>
    </group>
  );
};

/**
 * Renders a stylized low-poly 3D entity with continuous frame-driven animations
 * (radar concentric waves, shield lock dome, boom barrier gate, or animated token bucket).
 */
export const WorldEntityPrefab = ({
  entity,
  isFocused,
  actionType,
  actionData,
  frame,
  localFrame,
  sceneFrames,
}) => {
  const { fps } = useVideoConfig();
  const color = entity.color || '#38BDF8';
  const showRadar = isFocused && actionType === 'radar_pulse';
  const showShield = isFocused && actionType === 'shield_lock';
  const maxRadius = actionData?.radius || 2.6;

  let content = null;
  switch (entity.type) {
    case 'gateway':
      content = (
        <GatewayPrefab
          color={color}
          isFocused={isFocused}
          actionType={actionType}
          localFrame={localFrame}
          fps={fps}
        />
      );
      break;
    case 'bucket':
      content = (
        <BucketPrefab
          color={color}
          isFocused={isFocused}
          actionType={actionType}
          actionData={actionData}
          frame={frame}
          localFrame={localFrame}
          sceneFrames={sceneFrames}
        />
      );
      break;
    case 'database':
      content = <DatabasePrefab color={color} frame={frame} />;
      break;
    case 'user':
    case 'hacker':
    case 'rider':
      content = <CharacterPrefab type={entity.type} color={color} frame={frame} />;
      break;
    case 'house':
      content = <HousePrefab color={color} />;
      break;
    case 'cloud':
      content = <CloudPrefab color={color} frame={frame} />;
      break;
    case 'server':
    default:
      content = <ServerPrefab color={color} isFocused={isFocused} actionType={actionType} frame={frame} />;
      break;
  }

  return (
    <group position={[entity.x || 0, 0, entity.z || 0]}>
      {/* Base Ground Highlight Pedestal */}
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.78, isFocused ? 0.98 : 0.86, 32]} />
        <meshBasicMaterial color={color} transparent opacity={isFocused ? 0.92 : 0.34} />
      </mesh>

      {/* Concentric Expanding Radar / Network Broadcast Rings */}
      {showRadar &&
        [0, 12, 24].map((offset) => {
          const cycle = ((frame + offset) % 36) / 36;
          const ringScale = 0.4 + cycle * maxRadius;
          const ringOpacity = Math.max(0, 0.85 * (1 - cycle));
          return (
            <mesh
              key={`radar-${offset}`}
              position={[0, 0.03 + offset * 0.002, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              scale={[ringScale, ringScale, 1]}
            >
              <ringGeometry args={[0.72, 0.88, 36]} />
              <meshBasicMaterial color={color} transparent opacity={ringOpacity} />
            </mesh>
          );
        })}

      {/* Protective Shield Dome Overlay */}
      {showShield && <ShieldLockDome color={color} frame={frame} localFrame={localFrame} fps={fps} />}

      {content}
    </group>
  );
};
