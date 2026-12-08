import * as THREE from 'three';

const screenMaterials = new WeakMap();

export function scrMat(tex, glow = 1) {
  if (!screenMaterials.has(tex)) screenMaterials.set(tex, new Map());
  const levels = screenMaterials.get(tex);
  if (!levels.has(glow)) levels.set(glow, new THREE.MeshStandardMaterial({
    map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: glow, roughness: .22,
  }));
  return levels.get(glow);
}
