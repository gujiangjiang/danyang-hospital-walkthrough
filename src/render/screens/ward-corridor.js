import * as THREE from 'three';
import { canvasTex } from '../materials/canvas-texture.js';
import { WeakCache } from '../resources.js';

export const font = '"PingFang SC", "Microsoft YaHei", sans-serif';

const materials = new WeakCache();

const animations = new Set();

export function displayMaterial(key, width, height, draw, animation) {
  if (materials.has(key)) return materials.get(key);
  const map = canvasTex(width, height, draw);
  const material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  if (animation) {
    const state = { map, ...animation };
    animations.add(state);
    map.addEventListener('dispose', () => animations.delete(state));
    material.userData.wardAnimation = state;
  }
  materials.set(key, material);
  return material;
}

const pad = number => String(number).padStart(2, '0');

export function wardDateTime(now) {
  return `${now.getFullYear()}年${pad(now.getMonth() + 1)}月${pad(now.getDate())}日  星期${'日一二三四五六'[now.getDay()]}  ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

export function updateWardDisplays(now = new Date(), seconds = performance.now() / 1000) {
  const second = Math.floor(now.getTime() / 1000);
  for (const state of animations) {
    if (state.type === 'marquee') {
      state.map.offset.x = (seconds * state.speed) % 1;
    } else if (state.second !== second) {
      state.second = second;
      state.text = wardDateTime(now);
      state.draw(state.map.image.getContext('2d'), state.text);
      state.map.needsUpdate = true;
    }
  }
}
