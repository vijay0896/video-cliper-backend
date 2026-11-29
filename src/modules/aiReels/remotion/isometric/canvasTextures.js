import * as THREE from 'three';

const drawRoundedRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
};

/**
 * Synthesizes an HTML5 Canvas mini mobile/app UI texture for `device_screen` 3D models.
 * Returns null cleanly outside browser environments.
 * @param {object} opts
 * @returns {THREE.CanvasTexture|null}
 */
export const createDeviceScreenTexture = ({
  title = 'App Screen',
  subtitle = 'Ready',
  actionLabel = 'ACTIVE',
  status = 'info',
  accentColor = '#38BDF8',
}) => {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const statusHex =
    status === 'danger'
      ? '#EF4444'
      : status === 'ok'
        ? '#10B981'
        : status === 'warn'
          ? '#F59E0B'
          : accentColor;

  // Screen Background Gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 360);
  grad.addColorStop(0, '#0B1324');
  grad.addColorStop(1, '#111C33');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 360);

  // Top Status Bar & Notch
  ctx.fillStyle = '#1E293B';
  drawRoundedRect(ctx, 88, 12, 80, 14, 7);
  ctx.fill();

  // Header Badge
  ctx.fillStyle = `${accentColor}33`;
  drawRoundedRect(ctx, 22, 46, 212, 34, 8);
  ctx.fill();
  ctx.fillStyle = accentColor;
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(subtitle || 'SYSTEM UI').slice(0, 18), 128, 68);

  // Focal App Card
  ctx.fillStyle = '#1E293B';
  ctx.strokeStyle = `${statusHex}AA`;
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 20, 102, 216, 132, 16);
  ctx.fill();
  ctx.stroke();

  // Glow Dot Inside Card
  ctx.fillStyle = statusHex;
  ctx.beginPath();
  ctx.arc(128, 138, 16, 0, Math.PI * 2);
  ctx.fill();

  // Primary Title Text
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(String(title).slice(0, 14), 128, 188);

  // Secondary Decorative Skeleton Bars
  ctx.fillStyle = '#334155';
  drawRoundedRect(ctx, 56, 204, 144, 10, 5);
  ctx.fill();

  // Bottom Interactive Action Pill
  ctx.fillStyle = statusHex;
  drawRoundedRect(ctx, 26, 268, 204, 52, 14);
  ctx.fill();
  ctx.fillStyle = '#090D16';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(String(actionLabel || 'ACTIVE').slice(0, 15), 128, 301);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
};

/**
 * Synthesizes a glowing 3D rooftop marquee sign texture displaying each entity's crisp label.
 * @param {object} opts
 * @returns {THREE.CanvasTexture|null}
 */
export const createMarqueeTexture = ({ text = 'NODE', accentColor = '#38BDF8' }) => {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#0B111E';
  ctx.fillRect(0, 0, 256, 72);

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 6;
  drawRoundedRect(ctx, 4, 4, 248, 64, 12);
  ctx.stroke();

  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(text || 'NODE').toUpperCase().slice(0, 14), 128, 37);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
};
