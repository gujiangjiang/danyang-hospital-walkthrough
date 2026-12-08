import * as THREE from 'three';
import { drawIcon } from '../../ui/icons.js';
import { WeakCache } from '../resources.js';
import { canvasTex } from '../materials/canvas-texture.js';

const signCache = new WeakCache();

export function signTexture(title, sub = '', {
  w = 1024, h = 256, bg = '#ffffff', fg = '#0d3b52', accent = '#0f7f9e',
  dir = 'row', arrow = '', kind = 'plate', small = '', align = 'left',
} = {}) {
  const key = [title, sub, w, h, bg, fg, accent, dir, arrow, kind, small, align].join('|');
  if (signCache.has(key)) return signCache.get(key);

  const tex = canvasTex(w, h, (g) => {
    if (kind === 'hanging') {
      g.fillStyle = '#2d6848';
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,0.06)';
      g.fillRect(0, 0, w, 10);
      g.fillStyle = '#ffffff';
      g.font = `600 ${Math.min(120, h * 0.46)}px "PingFang SC","Microsoft YaHei",sans-serif`;
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      g.fillText(title, arrow ? 210 : 44, sub ? h * 0.4 : h * 0.52);
      if (sub) {
        g.fillStyle = '#e3eee8';
        g.font = `400 ${Math.min(52, h * 0.19)}px "PingFang SC",sans-serif`;
        g.fillText(sub, arrow ? 210 : 44, h * 0.75);
      }
      if (arrow) {
        g.fillStyle = '#f7fdf9';
        drawIcon(g, arrow, 105, h * 0.54, h * .62, '#f7fdf9');
      }
    } else if (kind === 'directory') {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = accent;
      g.fillRect(0, 0, w, 76);
      g.fillStyle = '#fff';
      g.font = '600 42px "PingFang SC",sans-serif';
      g.fillText(title, 34, 52);
      g.fillStyle = fg;
      const lines = (sub || '').split('\n');
      g.font = '400 34px "PingFang SC",sans-serif';
      lines.forEach((ln, i) => g.fillText(ln, 34, 132 + i * 48));
    } else {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = accent;
      g.fillRect(0, 0, 12, h);
      g.fillStyle = fg;
      g.textAlign = align;
      g.textBaseline = 'middle';
      const textX = align === 'center' ? w / 2 : 46;
      const fs = Math.min(96, h * (sub ? 0.42 : 0.5));
      g.font = `600 ${fs}px "PingFang SC","Microsoft YaHei",sans-serif`;
      // shrink to fit
      let size = fs;
      while (g.measureText(title).width > w - 90 && size > 20) {
        size -= 4;
        g.font = `600 ${size}px "PingFang SC",sans-serif`;
      }
      g.fillText(title, textX, sub ? h * 0.38 : h * 0.52);
      if (sub) {
        g.fillStyle = '#5b7d8d';
        g.font = `400 ${Math.min(40, h * 0.18)}px "PingFang SC",sans-serif`;
        g.fillText(sub, textX, h * 0.72);
      }
      if (small) {
        g.fillStyle = '#7d99a6';
        g.font = '400 26px "PingFang SC",sans-serif';
        g.fillText(small, textX, h * 0.9);
      }
    }
  }, { repeat: [1, 1] });
  signCache.set(key, tex);
  return tex;
}

export function signMaterial(...args) {
  return new THREE.MeshStandardMaterial({
    map: signTexture(...args), roughness: 0.5, metalness: 0.0, emissive: 0xffffff,
    emissiveIntensity: 0.06,
  });
}
