import React from 'react';
import { DEFAULT_BRAND_HANDLE } from '../aiReels.constants.js';

/**
 * Minimalist, theme-aware permanent brand watermark mounted in the upper-left safe zone (y: 92, x: 64).
 */
export const BrandWatermark = ({ handle = DEFAULT_BRAND_HANDLE, isLight = false }) => {
  const safeHandle = String(handle || '').trim() || DEFAULT_BRAND_HANDLE;

  return (
    <div
      style={{
        position: 'absolute',
        top: 92,
        left: 64,
        zIndex: 40,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 10,
          padding: '8px 16px',
          borderRadius: 999,
          backgroundColor: isLight ? 'rgba(15, 23, 42, 0.05)' : 'rgba(255, 255, 255, 0.06)',
          border: isLight
            ? '1px solid rgba(15, 23, 42, 0.12)'
            : '1px solid rgba(255, 255, 255, 0.14)',
          backdropFilter: 'blur(6px)',
          opacity: 0.72,
        }}
      >
        <span
          style={{
            width: 7,
            height: 7,
            borderRadius: 999,
            backgroundColor: '#F97316',
            flexShrink: 0,
          }}
        />
        <span
          style={{
            fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
            fontSize: 22,
            fontWeight: 600,
            letterSpacing: '0.03em',
            lineHeight: 1,
            color: isLight ? '#0F172A' : '#F8FAFC',
          }}
        >
          {safeHandle}
        </span>
      </div>
    </div>
  );
};
