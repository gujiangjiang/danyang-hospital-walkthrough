import * as THREE from 'three';
import { canvasTex } from './canvas-texture.js';

export function triageBackdropGlass() {
  // Diffuse daylight across the decorative plane, softening the original
  // aperture behind it rather than drawing a second sharp window rectangle.
  const map = canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = '#d7e3dd'; c.fillRect(0, 0, w, h);
    let gradient = c.createRadialGradient(220, 158, 20, 270, 220, 370);
    gradient.addColorStop(0, '#f5f8f4');
    gradient.addColorStop(.46, '#e6efea');
    gradient.addColorStop(1, '#cadbd3');
    c.fillStyle = gradient; c.fillRect(0, 0, w, h);
    gradient = c.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, 'rgba(221,235,240,.16)');
    gradient.addColorStop(.7, 'rgba(240,246,239,.02)');
    gradient.addColorStop(1, 'rgba(167,196,172,.12)');
    c.fillStyle = gradient; c.fillRect(0, 0, w, h);
    let seed = 29;
    for (let i = 0; i < 35000; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const x = (seed & 65535) / 128;
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const y = (seed & 65535) / 128;
      c.fillStyle = i % 2 ? 'rgba(255,255,255,.026)' : 'rgba(48,77,65,.012)';
      c.fillRect(x, y, 1, 1);
    }
  });
  const material = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map, roughness: .66,
    metalness: 0, clearcoat: .65, clearcoatRoughness: .33, transmission: .56, thickness: .08,
    ior: 1.46, attenuationColor: new THREE.Color(0xd9eadd), attenuationDistance: 2,
    emissive: 0xe0eee7, emissiveIntensity: .075 });
  material.name = '分诊背景 · 乳白磨砂玻璃';
  return material;
}
