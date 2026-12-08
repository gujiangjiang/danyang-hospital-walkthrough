import * as THREE from 'three';
import { MAT } from './render/materials/palette.js';
import { canvasTex } from './render/materials/canvas-texture.js';
import { block } from './render/geometry/mesh-primitives.js';
import { inPolygon, rectangle } from './scene/spatial/polygons.js';
import { finishEquipment } from './render/geometry/finish-model.js';
import { rounded } from './render/geometry/component-primitives.js';
import { WeakCache } from './render/resources.js';

const font = '"PingFang SC", "Microsoft YaHei", sans-serif';
const materials = new WeakCache();
const animations = new Set();
export const WARD_MESSAGES = ['请保持安静', '病房内请勿吸烟', '请遵守探视时间', '关爱患者，文明陪护'];
export const WARD_CORRIDOR_DISPLAYS = [
  { id: 'ward-west', x: 26.20, z: 15.60 },
  { id: 'ward-east', x: 45.10, z: 15.60 },
  { id: 'observation', x: 25.40, z: 6.90 },
  { id: 'observation-east', x: 45.10, z: 6.90 },
  { id: 'staff-connector', x: 22.65, z: 11.20, yaw: 0 },
];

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

function face(root, material, x, y, z, width, height) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  mesh.position.set(x, y, z);
  mesh.userData.keepSeparate = true;
  root.add(mesh);
  return mesh;
}

function corridorDisplay(ceiling, id) {
  const root = new THREE.Group();
  root.name = '病房走廊 · 双面吊装信息屏';
  const width = 1.76, height = .46, y = 2.53, depth = .09;
  root.userData.ceilingAttachment = 'sign';
  root.userData.wardCorridorDisplay = { id, width, height, bottom: y - height / 2, faces: 2 };
  rounded(root, MAT.aluminium, 0, y, 0, width, height, depth, .025);
  const rod = ceiling - (y + height / 2);
  for (const side of [-1, 1]) {
    block(root, MAT.steel, side * width * .34, ceiling - rod / 2, 0, .018, rod, .018);
    rounded(root, MAT.plasticWhite, side * width * .34, ceiling - .009, 0, .10, .018, .08, .007);
  }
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
  const ticker = displayMaterial('corridor-ticker', 4096, 168, (c, w, h) => {
    c.fillStyle = '#291b20'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ff5b48'; c.textBaseline = 'middle'; c.font = `600 107px ${font}`;
    const text = WARD_MESSAGES.join('　·　') + '　·　';
    c.fillText(text, 0, h / 2, w - 36);
  }, { type: 'marquee', speed: .022 });
  ticker.map.repeat.x = (1.396 / .205) * 168 / 4096;
  for (const side of [-1, 1]) {
    const panel = new THREE.Group();
    panel.position.set(0, y, side * (depth / 2 + .002));
    panel.rotation.y = side > 0 ? 0 : Math.PI;
    root.add(panel);
    block(panel, MAT.black, 0, 0, 0, width - .025, height - .025, .006);
    face(panel, quiet, -.734, 0, .004, .25, .40);
    face(panel, time, .140, .113, .004, 1.396, .140).name = '走廊屏 · 日期时间';
    face(panel, ticker, .140, -.086, .004, 1.396, .205).name = '走廊屏 · 滚动提示';
  }
  updateWardDisplays();
  return finishEquipment(root);
}

export function furnishWardCorridorDisplays(rig, floor) {
  if (floor.id !== 3) return;
  for (const { id, x, z, yaw = Math.PI / 2 } of WARD_CORRIDOR_DISPLAYS) {
    // Cross the corridor at its centre; preserve 2.30 m below the enclosure.
    if (!floor.soffit.some(poly => inPolygon(poly, x, z))) throw new Error('走廊屏缺少吊顶：' + id);
    const bounds = rectangle(x, z, 2.0, .30, yaw);
    rig.defer('病房走廊信息屏', [Math.min(...bounds.map(p => p[0])), Math.min(...bounds.map(p => p[1])),
      Math.max(...bounds.map(p => p[0])), Math.max(...bounds.map(p => p[1]))], r => {
      const display = corridorDisplay(floor.ceiling, id);
      r.place(display, x, z, yaw);
    });
  }
}
