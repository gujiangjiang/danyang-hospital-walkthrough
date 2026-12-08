import * as THREE from 'three';
import { canvasTex } from '../materials/canvas-texture.js';
import { WeakCache } from '../resources.js';

const font = '"PingFang SC", "Microsoft YaHei", sans-serif';

const materials = new WeakCache();

const animations = new Set();

function displayMaterial(key, width, height, draw, animation) {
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

export function wardCorridorMaterials(messages) {
  const quiet = displayMaterial('quiet', 240, 376, (c, w, h) => {
    c.fillStyle = '#1b232a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f5f5ec'; c.textAlign = 'center';
    c.font = `700 176px ${font}`; c.fillText('静', w / 2, 234);
    c.font = `600 26px ${font}`; c.fillText('KEEP QUIET', w / 2, 306);
  });
  const drawClock = (c, text) => {
    c.fillStyle = '#291b20'; c.fillRect(0, 0, 1360, 136);
    c.fillStyle = '#ff7962'; c.font = `600 51px ${font}`;
    c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillText(text, 680, 68);
  };
  const time = displayMaterial('corridor-clock', 1360, 136,
    c => drawClock(c, wardDateTime(new Date())), { type: 'clock', draw: drawClock, second: null });
  const ticker = displayMaterial(JSON.stringify(messages), 4096, 168, (c, w, h) => {
    c.fillStyle = '#291b20'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ff5b48'; c.textBaseline = 'middle'; c.font = `600 107px ${font}`;
    const text = messages.join('　·　') + '　·　';
    c.fillText(text, 0, h / 2, w - 36);
  }, { type: 'marquee', speed: .022 });
  ticker.map.repeat.x = (1.396 / .205) * 168 / 4096;
  updateWardDisplays();
  return { quiet, time, ticker };
}
