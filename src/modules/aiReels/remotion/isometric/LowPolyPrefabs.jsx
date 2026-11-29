import React, { useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import { interpolate, spring, useVideoConfig } from 'remotion';
import { createDeviceScreenTexture, createMarqueeTexture } from './canvasTextures.js';

const MarqueeSign = ({ label, accentColor, position = [0, 2.08, 0] }) => {
  const texture = useMemo(
    () => createMarqueeTexture({ text: label, accentColor }),
    [label, accentColor]
  );

  useLayoutEffect(
    () => () => {
      texture?.dispose();
    },
    [texture]
  );

  if (!texture) return null;

  return (
    <group position={position}>
      {/* Support Posts */}
      {[-0.4, 0.4].map((x, idx) => (
        <mesh key={idx} position={[x, -0.14, 0]} castShadow>
          <cylinderGeometry args={[0.04, 0.04, 0.28, 8]} />
          <meshStandardMaterial color="#475569" metalness={0.5} />
        </mesh>
      ))}
      <mesh castShadow>
        <boxGeometry args={[1.18, 0.34, 0.1]} />
        <meshStandardMaterial map={texture} emissive="#FFFFFF" emissiveMap={texture} emissiveIntensity={0.45} />
      </mesh>
    </group>
  );
};

/**
 * Multi-story server building with roof HVAC units, window glow, marquee label,
 * and red-and-white striped animated boom-barrier gate.
 */
const ServerGatePrefab = ({ label, color, isFocused, actionType, localFrame, frame, fps }) => {
  const armSpring = spring({
    frame: localFrame,
    fps,
    config: { damping: 14, stiffness: 120 },
  });

  const gateBlocked = isFocused && actionType === 'gate_block';
  const gateOpen = isFocused && actionType === 'gate_open';
  const armAngle = gateOpen
    ? interpolate(armSpring, [0, 1], [0.05, 1.38]) // Open ~80 deg upright
    : gateBlocked
      ? interpolate(armSpring, [0, 1], [0.95, 0.0]) // Slam shut 0 deg horizontal
      : 0.45 + 0.12 * Math.sin(frame / 10);

  const winGlow = 0.6 + 0.3 * Math.sin(frame / 6);
  const statusHex = gateBlocked ? '#EF4444' : gateOpen ? '#10B981' : color;

  return (
    <group>
      {/* Ground Plinth */}
      <mesh position={[0, 0.08, 0]} receiveShadow castShadow>
        <boxGeometry args={[1.45, 0.16, 1.45]} />
        <meshStandardMaterial color="#1E293B" roughness={0.65} />
      </mesh>
      {/* Main Building Tower */}
      <mesh position={[-0.1, 0.96, -0.08]} castShadow receiveShadow>
        <boxGeometry args={[1.16, 1.62, 1.12]} />
        <meshStandardMaterial color="#27354A" roughness={0.45} metalness={0.28} />
      </mesh>
      {/* Roof Cap Parapet */}
      <mesh position={[-0.1, 1.82, -0.08]} castShadow>
        <boxGeometry args={[1.24, 0.1, 1.2]} />
        <meshStandardMaterial color="#3B4D6B" roughness={0.4} metalness={0.3} />
      </mesh>
      {/* Rooftop HVAC Units */}
      {[-0.4, 0.22].map((hx, idx) => (
        <mesh key={idx} position={[hx, 1.98, 0.25]} castShadow>
          <boxGeometry args={[0.32, 0.22, 0.28]} />
          <meshStandardMaterial color="#475569" roughness={0.5} metalness={0.4} />
        </mesh>
      ))}
      {/* Glowing Horizontal Story Windows */}
      {[0.58, 1.0, 1.42].map((wy, idx) => (
        <mesh key={idx} position={[-0.1, wy, 0.49]}>
          <boxGeometry args={[0.82, 0.14, 0.03]} />
          <meshStandardMaterial color={statusHex} emissive={statusHex} emissiveIntensity={winGlow} />
        </mesh>
      ))}
      {/* Rooftop Marquee Sign */}
      <MarqueeSign label={label} accentColor={statusHex} position={[-0.1, 2.18, -0.15]} />

      {/* Barrier Gate Pillar & Red-White Segmented Boom Arm */}
      <mesh position={[0.64, 0.45, 0.46]} castShadow>
        <boxGeometry args={[0.22, 0.72, 0.22]} />
        <meshStandardMaterial color="#334155" metalness={0.4} />
      </mesh>
      <mesh position={[0.64, 0.88, 0.46]}>
        <sphereGeometry args={[0.11, 14, 14]} />
        <meshStandardMaterial color={statusHex} emissive={statusHex} emissiveIntensity={1.1} />
      </mesh>
      <group position={[0.62, 0.64, 0.46]} rotation={[0, 0, armAngle]}>
        {[0, 1, 2, 3].map((segIdx) => (
          <mesh key={segIdx} position={[0.18 + segIdx * 0.26, 0, 0]} castShadow>
            <boxGeometry args={[0.25, 0.09, 0.09]} />
            <meshStandardMaterial
              color={segIdx % 2 === 0 ? '#EF4444' : '#F8FAFC'}
              emissive={segIdx % 2 === 0 && gateBlocked ? '#EF4444' : '#000000'}
              emissiveIntensity={0.4}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
};

/**
 * Pedestal crate + translucent bucket containing animated gold coin stack (fill_bucket / drain_bucket).
 */
const TokenBucketPrefab = ({ color, isFocused, actionType, actionData, frame, localFrame, sceneFrames }) => {
  const targetRatio = actionData?.fillRatio ?? 0.75;
  const progress = Math.min(1, localFrame / Math.max(24, Math.round(sceneFrames * 0.7)));

  let animatedFill = targetRatio;
  if (isFocused && actionType === 'fill_bucket') {
    animatedFill = interpolate(progress, [0, 1], [0.2, Math.max(0.5, targetRatio)]);
  } else if (isFocused && actionType === 'drain_bucket') {
    animatedFill = interpolate(progress, [0, 1], [0.98, Math.min(0.25, targetRatio)]);
  }

  const tokenCount = 5;
  const visibleTokens = Math.max(1, Math.round(animatedFill * tokenCount));
  const shimmer = 0.45 + 0.2 * Math.sin(frame / 5);

  return (
    <group>
      {/* Heavy Wooden / Slate Crate Base */}
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.38, 0.44, 1.38]} />
        <meshStandardMaterial color="#473528" roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.47, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.44, 0.08, 1.44]} />
        <meshStandardMaterial color="#644A36" roughness={0.72} />
      </mesh>

      {/* Wide Metallic Bucket Platform */}
      <group position={[0, 0.52, 0]}>
        <mesh position={[0, 0.08, 0]} receiveShadow castShadow>
          <cylinderGeometry args={[0.68, 0.6, 0.16, 28]} />
          <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0.84, 0]}>
          <cylinderGeometry args={[0.74, 0.62, 1.42, 28, 1, true]} />
          <meshStandardMaterial
            color={color || '#38BDF8'}
            transparent
            opacity={0.32}
            roughness={0.14}
            metalness={0.22}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, 1.54, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.74, 0.06, 12, 32]} />
          <meshStandardMaterial color={color || '#F59E0B'} emissive={color} emissiveIntensity={0.55} />
        </mesh>

        {/* Gold Coin Stack */}
        {Array.from({ length: tokenCount }).map((_, idx) => {
          if (idx >= visibleTokens) return null;
          return (
            <mesh key={idx} position={[0, 0.22 + idx * 0.23, 0]} castShadow>
              <cylinderGeometry args={[0.48, 0.48, 0.14, 24]} />
              <meshStandardMaterial
                color="#FBBF24"
                emissive="#F59E0B"
                emissiveIntensity={shimmer}
                metalness={0.55}
                roughness={0.22}
              />
            </mesh>
          );
        })}
      </group>
    </group>
  );
};

/**
 * 3D angled Smartphone/Tablet stand displaying a crisp Canvas2D interactive mini app UI.
 */
const DeviceScreenPrefab = ({ label, color, screenUi, frame }) => {
  const screenTexture = useMemo(
    () =>
      createDeviceScreenTexture({
        title: screenUi?.title || label,
        subtitle: screenUi?.subtitle || 'SYSTEM UI',
        actionLabel: screenUi?.actionLabel || 'ACTIVE',
        status: screenUi?.status || 'info',
        accentColor: color || '#38BDF8',
      }),
    [label, color, screenUi?.title, screenUi?.subtitle, screenUi?.actionLabel, screenUi?.status]
  );

  useLayoutEffect(
    () => () => {
      screenTexture?.dispose();
    },
    [screenTexture]
  );

  const gentleHover = Math.sin(frame / 18) * 0.03;

  return (
    <group>
      {/* Stand Base */}
      <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.3, 0.18, 1.05]} />
        <meshStandardMaterial color="#1E293B" roughness={0.45} metalness={0.4} />
      </mesh>
      <mesh position={[0, 0.45, -0.18]} rotation={[0.25, 0, 0]} castShadow>
        <boxGeometry args={[0.3, 0.72, 0.14]} />
        <meshStandardMaterial color="#334155" metalness={0.45} />
      </mesh>

      {/* Angled Metallic Smartphone Chassis */}
      <group position={[0, 1.06 + gentleHover, 0.04]} rotation={[-0.32, 0, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.14, 1.62, 0.12]} />
          <meshStandardMaterial color="#0F172A" roughness={0.3} metalness={0.55} />
        </mesh>
        {/* Canvas2D App UI Display */}
        <mesh position={[0, 0, 0.068]}>
          <planeGeometry args={[1.0, 1.44]} />
          {screenTexture ? (
            <meshStandardMaterial
              map={screenTexture}
              emissive="#FFFFFF"
              emissiveMap={screenTexture}
              emissiveIntensity={0.45}
            />
          ) : (
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.5} />
          )}
        </mesh>
      </group>
    </group>
  );
};

/**
 * Stylized character seated at a wooden desk with open laptop + typing motion.
 */
const CharacterDeskPrefab = ({ type, color, frame }) => {
  const isHacker = type === 'hacker';
  const shirtHex = isHacker ? '#EF4444' : color || '#38BDF8';
  const handBob = Math.sin(frame / 4) * 0.05;

  return (
    <group>
      {/* Wooden Desk */}
      <mesh position={[0, 0.52, 0.25]} castShadow receiveShadow>
        <boxGeometry args={[1.45, 0.1, 0.72]} />
        <meshStandardMaterial color="#8B5A3C" roughness={0.72} />
      </mesh>
      {[-0.62, 0.62].map((lx, idx) => (
        <React.Fragment key={idx}>
          <mesh position={[lx, 0.24, 0.52]} castShadow>
            <boxGeometry args={[0.09, 0.5, 0.09]} />
            <meshStandardMaterial color="#5C3A21" />
          </mesh>
          <mesh position={[lx, 0.24, -0.02]} castShadow>
            <boxGeometry args={[0.09, 0.5, 0.09]} />
            <meshStandardMaterial color="#5C3A21" />
          </mesh>
        </React.Fragment>
      ))}

      {/* Laptop Base + Glowing Lid */}
      <mesh position={[0, 0.6, 0.26]} castShadow>
        <boxGeometry args={[0.62, 0.05, 0.42]} />
        <meshStandardMaterial color="#334155" metalness={0.5} />
      </mesh>
      <mesh position={[0, 0.84, 0.44]} rotation={[-0.35, 0, 0]} castShadow>
        <boxGeometry args={[0.62, 0.44, 0.04]} />
        <meshStandardMaterial color="#1E293B" metalness={0.4} />
      </mesh>
      <mesh position={[0, 0.84, 0.415]} rotation={[-0.35, 0, 0]}>
        <planeGeometry args={[0.54, 0.36]} />
        <meshStandardMaterial color={shirtHex} emissive={shirtHex} emissiveIntensity={0.85} />
      </mesh>

      {/* Seated Stylized Character + Typing Arms */}
      <group position={[0, 0, -0.34]}>
        <mesh position={[0, 0.62, 0]} castShadow>
          <boxGeometry args={[0.54, 0.66, 0.36]} />
          <meshStandardMaterial color={shirtHex} roughness={0.48} />
        </mesh>
        {/* Head & Hair/Hoodie */}
        <mesh position={[0, 1.15, 0]} castShadow>
          <boxGeometry args={[0.42, 0.42, 0.42]} />
          <meshStandardMaterial color={isHacker ? '#1E293B' : '#FDE68A'} />
        </mesh>
        <mesh position={[0, 1.38, -0.02]} castShadow>
          <boxGeometry args={[0.46, 0.14, 0.46]} />
          <meshStandardMaterial color={isHacker ? '#991B1B' : '#1E293B'} />
        </mesh>
        {/* Animated Typing Arms */}
        {[-0.24, 0.24].map((ax, idx) => (
          <mesh
            key={idx}
            position={[ax, 0.68 + (idx === 0 ? handBob : -handBob), 0.34]}
            rotation={[0.45, 0, 0]}
            castShadow
          >
            <boxGeometry args={[0.14, 0.14, 0.46]} />
            <meshStandardMaterial color={shirtHex} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

/**
 * Detailed delivery scooter & helmeted rider.
 */
const RiderVehiclePrefab = ({ color, frame }) => {
  const bounce = Math.abs(Math.sin(frame / 6)) * 0.05;
  return (
    <group position={[0, bounce, 0]}>
      <mesh position={[0, 0.3, 0]} castShadow>
        <boxGeometry args={[0.98, 0.24, 0.48]} />
        <meshStandardMaterial color={color || '#F97316'} roughness={0.35} />
      </mesh>
      {[-0.38, 0.38].map((wx, idx) => (
        <mesh key={idx} position={[wx, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.17, 0.17, 0.14, 16]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>
      ))}
      <mesh position={[-0.24, 0.64, 0]} castShadow>
        <boxGeometry args={[0.48, 0.46, 0.48]} />
        <meshStandardMaterial color="#F59E0B" emissive="#F59E0B" emissiveIntensity={0.32} />
      </mesh>
      <mesh position={[0.38, 0.62, 0]} rotation={[0, 0, -0.25]} castShadow>
        <boxGeometry args={[0.1, 0.56, 0.42]} />
        <meshStandardMaterial color="#475569" />
      </mesh>
      <mesh position={[0.18, 0.72, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.2, 0.52, 14]} />
        <meshStandardMaterial color="#38BDF8" />
      </mesh>
      <mesh position={[0.18, 1.12, 0]} castShadow>
        <sphereGeometry args={[0.2, 16, 16]} />
        <meshStandardMaterial color="#F8FAFC" />
      </mesh>
    </group>
  );
};

/**
 * Giant central database/cluster hub wired radially to 3 smaller server racks around it.
 */
const ServerClusterPrefab = ({ label, color, frame }) => {
  const pulse = 0.65 + 0.35 * Math.sin(frame / 5);
  const angles = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];

  return (
    <group>
      {/* Central Hub Cylinder */}
      {[0.3, 0.8, 1.3].map((y, idx) => (
        <mesh key={idx} position={[0, y, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.68, 0.68, 0.36, 28]} />
          <meshStandardMaterial color="#1E293B" roughness={0.35} metalness={0.45} />
        </mesh>
      ))}
      {[0.54, 1.04].map((y, idx) => (
        <mesh key={`ring-${idx}`} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.66, 0.05, 10, 28]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={pulse} />
        </mesh>
      ))}
      <MarqueeSign label={label} accentColor={color} position={[0, 1.82, 0]} />

      {/* 3 Satellite Racks + Glowing Dashed Connections */}
      {angles.map((ang, idx) => {
        const sx = Math.cos(ang) * 1.25;
        const sz = Math.sin(ang) * 1.25;
        return (
          <group key={idx}>
            <mesh position={[sx, 0.42, sz]} castShadow receiveShadow>
              <boxGeometry args={[0.42, 0.84, 0.42]} />
              <meshStandardMaterial color="#334155" roughness={0.4} metalness={0.3} />
            </mesh>
            <mesh position={[sx, 0.88, sz]}>
              <boxGeometry args={[0.28, 0.06, 0.28]} />
              <meshStandardMaterial color={color} emissive={color} emissiveIntensity={pulse} />
            </mesh>
            {/* Connecting Energy Beam */}
            <mesh position={[sx * 0.55, 0.16, sz * 0.55]} rotation={[0, -ang, 0]}>
              <boxGeometry args={[0.92, 0.05, 0.08]} />
              <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.85} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

/**
 * Pitched-roof low-poly shop/house with awning stripes and doorway.
 */
const HouseBuildingPrefab = ({ color }) => (
  <group>
    <mesh position={[0, 0.58, 0]} castShadow receiveShadow>
      <boxGeometry args={[1.3, 1.16, 1.18]} />
      <meshStandardMaterial color="#E2E8F0" roughness={0.62} />
    </mesh>
    <mesh position={[0, 1.48, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
      <coneGeometry args={[1.08, 0.78, 4]} />
      <meshStandardMaterial color={color || '#F97316'} roughness={0.45} />
    </mesh>
    {/* Front Shop Awning */}
    <mesh position={[0, 0.74, 0.72]} rotation={[0.35, 0, 0]} castShadow>
      <boxGeometry args={[1.18, 0.08, 0.44]} />
      <meshStandardMaterial color={color || '#F97316'} />
    </mesh>
    {/* Door + Window Glow */}
    <mesh position={[-0.28, 0.34, 0.6]}>
      <boxGeometry args={[0.32, 0.66, 0.04]} />
      <meshStandardMaterial color="#334155" />
    </mesh>
    <mesh position={[0.28, 0.46, 0.6]}>
      <boxGeometry args={[0.38, 0.32, 0.04]} />
      <meshStandardMaterial color="#FACC15" emissive="#F59E0B" emissiveIntensity={0.85} />
    </mesh>
  </group>
);

const CloudPrefab = ({ color, frame }) => {
  const hoverY = 0.9 + Math.sin(frame / 16) * 0.08;
  return (
    <group position={[0, hoverY, 0]}>
      {[
        [0, 0.16, 0, 0.5],
        [-0.44, 0.04, 0.08, 0.38],
        [0.44, 0.06, -0.06, 0.38],
        [0.08, 0.24, 0.24, 0.34],
      ].map(([x, y, z, r], idx) => (
        <mesh key={idx} position={[x, y, z]} castShadow>
          <sphereGeometry args={[r, 18, 18]} />
          <meshStandardMaterial
            color="#F1F5F9"
            emissive={color || '#38BDF8'}
            emissiveIntensity={0.24}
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
      <mesh position={[0, 0.18, 0]}>
        <sphereGeometry args={[1.45, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshStandardMaterial
          color={shieldColor}
          emissive={shieldColor}
          emissiveIntensity={0.45}
          transparent
          opacity={0.26}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0, 1.46, 0]} rotation={[Math.PI / 2, 0, haloSpin]}>
        <torusGeometry args={[0.98, 0.048, 10, 32]} />
        <meshStandardMaterial color={shieldColor} emissive={shieldColor} emissiveIntensity={1.15} />
      </mesh>
    </group>
  );
};

/**
 * Stylized low-poly decorative tree for diorama perimeter dressing.
 */
export const DecorativeTreePrefab = ({ position = [0, 0, 0], scale = 1 }) => (
  <group position={position} scale={[scale, scale, scale]}>
    <mesh position={[0, 0.3, 0]} castShadow>
      <cylinderGeometry args={[0.1, 0.14, 0.6, 10]} />
      <meshStandardMaterial color="#6B4423" roughness={0.85} />
    </mesh>
    <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
      <sphereGeometry args={[0.42, 14, 14]} />
      <meshStandardMaterial color="#166534" roughness={0.75} />
    </mesh>
    <mesh position={[0.16, 0.98, 0.1]} castShadow>
      <sphereGeometry args={[0.28, 12, 12]} />
      <meshStandardMaterial color="#15803D" roughness={0.72} />
    </mesh>
  </group>
);

/**
 * Stylized low-poly cluster bush for diorama perimeter dressing.
 */
export const DecorativeBushPrefab = ({ position = [0, 0, 0] }) => (
  <group position={position}>
    {[
      [0, 0.18, 0, 0.24],
      [-0.2, 0.14, 0.08, 0.18],
      [0.2, 0.15, -0.06, 0.18],
    ].map(([x, y, z, r], idx) => (
      <mesh key={idx} position={[x, y, z]} castShadow receiveShadow>
        <sphereGeometry args={[r, 12, 12]} />
        <meshStandardMaterial color="#16A34A" roughness={0.8} />
      </mesh>
    ))}
  </group>
);

const resolveEntityPrefabContent = ({ entity, isFocused, actionType, actionData, frame, localFrame, sceneFrames, fps }) => {
  const color = entity.color || '#38BDF8';
  switch (String(entity.type || '').toLowerCase()) {
    case 'server_gate':
    case 'gateway':
    case 'server':
      return (
        <ServerGatePrefab
          label={entity.label}
          color={color}
          isFocused={isFocused}
          actionType={actionType}
          localFrame={localFrame}
          frame={frame}
          fps={fps}
        />
      );
    case 'token_bucket':
    case 'bucket':
      return (
        <TokenBucketPrefab
          color={color}
          isFocused={isFocused}
          actionType={actionType}
          actionData={actionData}
          frame={frame}
          localFrame={localFrame}
          sceneFrames={sceneFrames}
        />
      );
    case 'device_screen':
      return (
        <DeviceScreenPrefab
          label={entity.label}
          color={color}
          screenUi={entity.screenUi}
          frame={frame}
        />
      );
    case 'character_desk':
    case 'user':
    case 'hacker':
      return <CharacterDeskPrefab type={entity.type} color={color} frame={frame} />;
    case 'rider_vehicle':
    case 'rider':
      return <RiderVehiclePrefab color={color} frame={frame} />;
    case 'server_cluster':
    case 'database':
      return <ServerClusterPrefab label={entity.label} color={color} frame={frame} />;
    case 'house_building':
    case 'house':
      return <HouseBuildingPrefab color={color} />;
    case 'cloud':
      return <CloudPrefab color={color} frame={frame} />;
    default:
      return (
        <ServerGatePrefab
          label={entity.label}
          color={color}
          isFocused={isFocused}
          actionType={actionType}
          localFrame={localFrame}
          frame={frame}
          fps={fps}
        />
      );
  }
};

/**
 * Renders rich composite 3D low-poly prefabs with continuous frame-driven Remotion animations.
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
  const maxRadius = actionData?.radius || 2.8;

  const content = resolveEntityPrefabContent({
    entity,
    isFocused,
    actionType,
    actionData,
    frame,
    localFrame,
    sceneFrames,
    fps,
  });

  return (
    <group position={[entity.x || 0, 0, entity.z || 0]}>
      {/* Base Focus Pedestal Halo */}
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.88, isFocused ? 1.12 : 0.96, 36]} />
        <meshBasicMaterial color={color} transparent opacity={isFocused ? 0.92 : 0.35} />
      </mesh>

      {/* Concentric Expanding 3D Radar / Broadcast Rings */}
      {showRadar &&
        [0, 12, 24].map((offset) => {
          const cycle = ((frame + offset) % 36) / 36;
          const ringScale = 0.45 + cycle * maxRadius;
          const ringOpacity = Math.max(0, 0.85 * (1 - cycle));
          return (
            <mesh
              key={`radar-${offset}`}
              position={[0, 0.03 + offset * 0.002, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              scale={[ringScale, ringScale, 1]}
            >
              <ringGeometry args={[0.76, 0.92, 36]} />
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
