import * as THREE from 'three';
import { canvasTex } from '../../render/materials/canvas-texture.js';
import { WeakCache } from '../../render/resources.js';
import { block } from '../../render/geometry/mesh-primitives.js';

export const WAYFINDING = Object.freeze({
  green: '#244e43', teal: '#387d70', paper: '#f4f3e9', mint: '#dbe8d8',
  ink: '#28463e', muted: '#65776e', line: '#cbd6cc', accent: '#b79960',
  font: '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
});
const prints = new WeakCache();
const edge = new THREE.MeshStandardMaterial({ color: WAYFINDING.green, roughness: .65, metalness: .15 });

export function wayfindingPrint(key, width, height, draw) {
  if (prints.has(key)) return prints.get(key);
  const material = new THREE.MeshBasicMaterial({ map: canvasTex(width, height, draw), toneMapped: false });
  prints.set(key, material);
  return material;
}

export function printedBoard(width, height, material, { round = false, doubleSided = false } = {}) {
  const group = new THREE.Group();
  if (round) {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(width / 2, width / 2, .024, 64), edge);
    body.rotation.x = Math.PI / 2; group.add(body);
  } else block(group, edge, 0, 0, 0, width, height, .024);
  const geometry = round ? new THREE.CircleGeometry(width / 2 - .004, 64)
    : new THREE.PlaneGeometry(width - .008, height - .008);
  for (const side of doubleSided ? [1, -1] : [1]) {
    const face = new THREE.Mesh(geometry, material);
    face.position.z = side * .013; face.rotation.y = side < 0 ? Math.PI : 0;
    face.userData.keepSeparate = true;
    group.add(face);
  }
  group.userData.wallMounted = { width, height };
  return group;
}
