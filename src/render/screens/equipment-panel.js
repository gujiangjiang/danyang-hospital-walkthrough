import * as THREE from 'three';
import { canvasTex } from '../materials/canvas-texture.js';
import { WeakCache } from '../resources.js';

const panelMaps = new WeakCache();

export function panelMaterial(title, lines, { color = '#75ddc3', dark = true } = {}) {
  const key = JSON.stringify([title, lines, color, dark]);
  if (panelMaps.has(key)) return panelMaps.get(key);
  const map = canvasTex(768, 480, (g, w, h) => {
    g.fillStyle = dark ? '#102b36' : '#e6f0ee'; g.fillRect(0, 0, w, h);
    g.fillStyle = dark ? '#1e4650' : '#bdd4cd'; g.fillRect(0, 0, w, 84);
    g.fillStyle = dark ? '#e9f7f2' : '#255449'; g.font = '600 36px "PingFang SC",sans-serif';
    g.fillText(title, 28, 55, w - 56);
    lines.forEach((line, i) => {
      g.fillStyle = i % 2 ? dark ? '#d2e9e4' : '#3d6157' : color;
      g.font = /[0-9]/.test(line) ? '600 35px monospace' : '500 29px "PingFang SC",sans-serif';
      g.fillText(line, 30, 147 + i * 72, w - 60);
    });
  });
  const material = new THREE.MeshBasicMaterial({ map, toneMapped: false }); panelMaps.set(key, material); return material;
}
