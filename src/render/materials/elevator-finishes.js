import * as THREE from 'three';
import { canvasTex } from './canvas-texture.js';

let materials;

export function elevatorFinishes() {
  if (materials) return materials;
  const grain = canvasTex(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#cbd0d0'; ctx.fillRect(0, 0, w, h);
    // Vertical hairline grain; the room environment supplies the reflections.
    for (let x = 0; x < w; x++) {
      ctx.fillStyle = `rgba(${x % 3 ? '255,255,255' : '62,72,76'},${.012 + (x * 17 % 11) / 600})`;
      ctx.fillRect(x, 0, .65, h);
    }
  });
  materials = {
    steel: new THREE.MeshStandardMaterial({ map: grain, color: 0xe1e3df, metalness: .8, roughness: .3 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x0b1216, metalness: .25, roughness: .16,
      clearcoat: 1, clearcoatRoughness: .12 }),
    ring: new THREE.MeshStandardMaterial({ color: 0xc7d1d5, metalness: .75, roughness: .24 }),
    activeRing: new THREE.MeshBasicMaterial({ color: 0x9bd9ff, toneMapped: false }),
    selectedRing: new THREE.MeshBasicMaterial({ color: 0xe4f7ff, toneMapped: false }),
  };
  return materials;
}
