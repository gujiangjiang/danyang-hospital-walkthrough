import * as THREE from 'three';
import { canvasTex } from '../canvas-texture.js';

export function towerFacadeMaterials() {
  const tiles = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#eeeee7'; g.fillRect(0, 0, w, h);
    for (let row = 0; row < 12; row++) for (let col = 0; col < 12; col++) {
      const shade = 232 + (row * 7 + col * 11) % 9;
      g.fillStyle = `rgb(${shade},${shade},${shade - 5})`;
      g.fillRect(col * w / 12 + .6, row * h / 12 + .6, w / 12 - 1.2, h / 12 - 1.2);
    }
    g.strokeStyle = '#d0d2ca'; g.lineWidth = .7;
    for (let at = 0; at <= 12; at++) {
      g.beginPath(); g.moveTo(at * w / 12, 0); g.lineTo(at * w / 12, h); g.stroke();
      g.beginPath(); g.moveTo(0, at * h / 12); g.lineTo(w, at * h / 12); g.stroke();
    }
  });
  const white = new THREE.MeshStandardMaterial({ map: tiles, roughness: .82 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xd9dedc, roughness: .62 });
  const frame = new THREE.MeshStandardMaterial({ color: 0xa6ada7, metalness: .48, roughness: .4 });
  const glass = ['#789295', '#69868d', '#91a29d'].map((color, i) => {
    const map = canvasTex(256, 256, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, w * .3, h);
      sky.addColorStop(0, '#b0bdb6'); sky.addColorStop(.36, color); sky.addColorStop(1, '#4b6063');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      // Muted curtains/reflections are baked into the opaque preview pane.
      g.fillStyle = 'rgba(222,223,202,.18)';
      g.fillRect(i ? w * .66 : 0, 0, w * .22, h);
      g.fillStyle = 'rgba(220,235,230,.12)';
      g.beginPath(); g.moveTo(0, h * .05); g.lineTo(w, h * .35);
      g.lineTo(w, h * .47); g.lineTo(0, h * .17); g.fill();
    }, { repeat: [1, 1] });
    return new THREE.MeshStandardMaterial({ map, metalness: .18, roughness: .34, envMapIntensity: .85 });
  });
  const reveal = new THREE.MeshStandardMaterial({ color: 0x596662, roughness: .87 });
  white.name = '塔楼白色外墙'; frame.name = '塔楼窗框'; trim.name = '塔楼与裙房收边';
  glass.forEach(m => { m.name = '塔楼外观反射窗'; });
  return { white, trim, frame, glass, reveal };
}
