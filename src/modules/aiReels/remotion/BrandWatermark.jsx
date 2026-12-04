import React from 'react';
import { DEFAULT_BRAND_HANDLE } from '../aiReels.constants.js';

/**
 * Minimalist Obsidian-style hairline handle mounted in upper-left safe zone (`top: 102px`, `left: 64px`),
 * styled consistently with `@traced.system` dark studio branding.
 */
export const BrandWatermark = ({ handle = DEFAULT_BRAND_HANDLE, isLight = false }) => {
  const safeHandle = String(handle || '').trim() || DEFAULT_BRAND_HANDLE;
  const dotIdx = safeHandle.indexOf('.');
  const hasDomainSplit = dotIdx > 1 && dotIdx < safeHandle.length - 1;
  const lead = hasDomainSplit ? safeHandle.slice(0, dotIdx) : safeHandle;
  const tail = hasDomainSplit ? safeHandle.slice(dotIdx) : '';

  return (
    <div
      style={{
        position: 'absolute',
        top: 102,
        left: 64,
        zIndex: 40,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          padding: '7px 18px',
          borderRadius: 999,
          backgroundColor: isLight ? 'rgba(15, 23, 42, 0.05)' : 'rgba(255, 255, 255, 0.03)',
          border: isLight
            ? '1px solid rgba(15, 23, 42, 0.12)'
            : '1px solid rgba(255, 255, 255, 0.08)',
          backdropFilter: 'blur(6px)',
        }}
      >
        <span
          style={{
            fontFamily: "'Fira Code', 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
            fontSize: 22,
            fontWeight: 500,
            letterSpacing: '0.02em',
            lineHeight: 1,
          }}
        >
          <span style={{ color: isLight ? '#0F172A' : '#94A3B8' }}>{lead}</span>
          {tail ? <span style={{ color: '#F97316' }}>{tail}</span> : null}
        </span>
      </div>
    </div>
  );
};
