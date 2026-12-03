import React from 'react';
import { Img } from 'remotion';
import { resolveSystemAsset } from './assetRegistry.js';
import { TechIcon } from './components/TechIcons.jsx';
import { FONT_MONO, FONT_SANS } from './simulators/simulatorUtils.js';

/**
 * Eraser.io-style crisp white blueprint node card (`#FFFFFF`, `1.5px solid #CBD5E1` border).
 * Supports `'idle' | 'active' | 'completed'` visual states:
 * - `active`: warm orange (`#F97316`) glow + border
 * - `completed`: emerald (`#10B981`) border + subtle green accent
 * Renders local system-design SVGs in a `48x48` tinted icon container via `<Img>`,
 * falling back cleanly to `TechIcon` for unknown keys.
 */
export const SystemNodeCard = ({
  label,
  subtitle = '',
  badge = '',
  iconKey,
  icon = 'server',
  state = 'idle',
  style = {},
}) => {
  const asset = resolveSystemAsset(iconKey || icon, icon);
  const isActive = state === 'active';
  const isCompleted = state === 'completed';

  const borderColor = isActive ? '#F97316' : isCompleted ? '#10B981' : '#CBD5E1';
  const accentHex = isActive ? '#F97316' : isCompleted ? '#10B981' : '#475569';
  const boxShadow = isActive
    ? '0 0 26px rgba(249, 115, 22, 0.42), 0 10px 24px rgba(15, 23, 42, 0.16)'
    : isCompleted
      ? '0 0 16px rgba(16, 185, 129, 0.22), 0 8px 18px rgba(15, 23, 42, 0.12)'
      : '0 8px 18px rgba(15, 23, 42, 0.10)';

  const iconContainerBg = isActive
    ? 'rgba(249, 115, 22, 0.14)'
    : isCompleted
      ? 'rgba(16, 185, 129, 0.14)'
      : asset.tintBg;

  return (
    <div
      style={{
        backgroundColor: '#FFFFFF',
        border: `${isActive || isCompleted ? 2 : 1.5}px solid ${borderColor}`,
        borderRadius: 16,
        padding: '12px 14px',
        boxShadow,
        display: 'flex',
        alignItems: 'center',
        gap: 13,
        transform: isActive ? 'scale(1.035)' : 'scale(1)',
        ...style,
      }}
    >
      {/* 48x48 Tinted Icon Container */}
      <div
        style={{
          width: 48,
          height: 48,
          borderRadius: 12,
          backgroundColor: iconContainerBg,
          border: `1px solid ${isActive ? 'rgba(249,115,22,0.35)' : isCompleted ? 'rgba(16,185,129,0.35)' : '#E2E8F0'}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {asset.src ? (
          <Img
            src={asset.src}
            style={{ width: 30, height: 30, objectFit: 'contain' }}
          />
        ) : (
          <TechIcon name={asset.fallbackIcon} color={accentHex} size={26} />
        )}
      </div>

      {/* Crisp Dark-Slate Node Typography */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontFamily: FONT_SANS,
            fontSize: 21,
            fontWeight: 800,
            color: '#0F172A',
            lineHeight: 1.15,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {label}
        </div>
        {subtitle && (
          <div
            style={{
              fontFamily: FONT_SANS,
              fontSize: 15,
              fontWeight: 600,
              color: '#475569',
              marginTop: 2,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {subtitle}
          </div>
        )}
        {badge && (
          <span
            style={{
              display: 'inline-block',
              marginTop: 4,
              padding: '2px 8px',
              borderRadius: 6,
              backgroundColor: isActive
                ? 'rgba(249, 115, 22, 0.14)'
                : isCompleted
                  ? 'rgba(16, 185, 129, 0.14)'
                  : '#F1F5F9',
              border: `1px solid ${isActive ? 'rgba(249,115,22,0.4)' : isCompleted ? 'rgba(16,185,129,0.4)' : '#CBD5E1'}`,
              fontFamily: FONT_MONO,
              fontSize: 12,
              fontWeight: 800,
              color: isActive ? '#C2410C' : isCompleted ? '#047857' : '#334155',
            }}
          >
            {badge}
          </span>
        )}
      </div>
    </div>
  );
};
