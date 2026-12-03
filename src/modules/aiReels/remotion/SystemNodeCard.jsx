import React from 'react';
import { Img } from 'remotion';
import { resolveSystemAsset } from './assetRegistry.js';
import { TechIcon } from './components/TechIcons.jsx';
import { FONT_MONO, FONT_SANS } from './simulators/simulatorUtils.js';

/**
 * Theme-aware 52x52 (or custom size) SVG icon badge that keeps monochrome `carbon/*` SVGs
 * crisp deep-slate (`#0F172A`) on light cards and crisp white (`#F8FAFC`) on dark themes,
 * while preserving full-color brand logos (`redis.svg`, `postgres.svg`, etc.).
 */
export const SystemAssetBadge = ({
  iconKey,
  label = '',
  sceneText = '',
  icon = 'server',
  isActive = false,
  isCompleted = false,
  isLight = true,
  size = 52,
}) => {
  const asset = resolveSystemAsset(iconKey || label, `${label} ${sceneText}`, icon);
  const accentHex = isActive ? '#F97316' : isCompleted ? '#10B981' : isLight ? '#0F172A' : '#F8FAFC';

  const containerBg = isActive
    ? 'rgba(249, 115, 22, 0.12)'
    : isCompleted
      ? 'rgba(16, 185, 129, 0.14)'
      : isLight
        ? 'rgba(15, 23, 42, 0.05)'
        : 'rgba(248, 250, 252, 0.08)';

  const borderColor = isActive
    ? 'rgba(249, 115, 22, 0.4)'
    : isCompleted
      ? 'rgba(16, 185, 129, 0.4)'
      : isLight
        ? '#E2E8F0'
        : 'rgba(255, 255, 255, 0.14)';

  const iconSize = Math.round(size * 0.62);
  const svgFilter = !asset.isBrand && !isLight ? 'brightness(0) invert(1)' : 'none';

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.25),
        backgroundColor: containerBg,
        border: `1px solid ${borderColor}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      {asset.src ? (
        <Img
          src={asset.src}
          style={{
            width: iconSize,
            height: iconSize,
            objectFit: 'contain',
            filter: svgFilter,
          }}
        />
      ) : (
        <TechIcon name={asset.fallbackIcon} color={accentHex} size={iconSize} />
      )}
    </div>
  );
};

/**
 * Eraser.io-style blueprint node card with theme-aware SVG contrast and 3 visual states:
 * - `active`: warm orange (`#F97316`) glow + border
 * - `completed`: emerald (`#10B981`) border + subtle green accent
 * - `idle`: crisp slate border
 */
export const SystemNodeCard = ({
  label,
  subtitle = '',
  badge = '',
  iconKey,
  icon = 'server',
  sceneText = '',
  state = 'idle',
  theme = {},
  style = {},
}) => {
  const isLight = theme?.isLight !== false;
  const isActive = state === 'active';
  const isCompleted = state === 'completed';

  const borderColor = isActive ? '#F97316' : isCompleted ? '#10B981' : isLight ? '#CBD5E1' : '#334155';
  const boxShadow = isActive
    ? '0 0 26px rgba(249, 115, 22, 0.42), 0 10px 24px rgba(15, 23, 42, 0.16)'
    : isCompleted
      ? '0 0 16px rgba(16, 185, 129, 0.22), 0 8px 18px rgba(15, 23, 42, 0.12)'
      : '0 8px 18px rgba(15, 23, 42, 0.10)';

  return (
    <div
      style={{
        backgroundColor: isLight ? '#FFFFFF' : theme.cardBg || '#111827',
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
      <SystemAssetBadge
        iconKey={iconKey}
        label={`${label} ${subtitle}`}
        sceneText={sceneText}
        icon={icon}
        isActive={isActive}
        isCompleted={isCompleted}
        isLight={isLight}
        size={52}
      />

      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontFamily: FONT_SANS,
            fontSize: 21,
            fontWeight: 800,
            color: isLight ? '#0F172A' : '#F8FAFC',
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
              color: isLight ? '#475569' : '#CBD5E1',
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
                  : isLight
                    ? '#F1F5F9'
                    : 'rgba(255, 255, 255, 0.08)',
              border: `1px solid ${isActive ? 'rgba(249,115,22,0.4)' : isCompleted ? 'rgba(16,185,129,0.4)' : isLight ? '#CBD5E1' : '#475569'}`,
              fontFamily: FONT_MONO,
              fontSize: 12,
              fontWeight: 800,
              color: isActive ? '#F97316' : isCompleted ? '#10B981' : isLight ? '#334155' : '#E2E8F0',
            }}
          >
            {badge}
          </span>
        )}
      </div>
    </div>
  );
};
