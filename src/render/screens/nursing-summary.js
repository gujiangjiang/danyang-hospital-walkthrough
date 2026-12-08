import * as THREE from 'three';
import { canvasTex } from '../materials/canvas-texture.js';

const clocks = new Set();
export function updateNursingClocks(now = new Date()) {
  const second = Math.floor(now.getTime() / 1000);
  for (const clock of clocks) {
    if (clock.second === second) continue;
    clock.second = second;
    const c = clock.map.image.getContext('2d');
    c.fillStyle = '#1d4d56'; c.fillRect(700, 17, 300, 46);
    c.fillStyle = '#b8e8dc'; c.textAlign = 'right';
    c.font = '500 29px ui-monospace, monospace';
    clock.currentTime = [now.getHours(), now.getMinutes(), now.getSeconds()]
      .map(value => String(value).padStart(2, '0')).join(':');
    c.fillText(clock.currentTime, 974, 52);
    clock.map.needsUpdate = true;
  }
}

export function nursingSummaryMaterial(unit, summary) {
  const map = canvasTex(1024, 576, (c, w, h) => {
    const background = c.createLinearGradient(0, 0, w, h);
    background.addColorStop(0, '#102d38');
    background.addColorStop(1, '#1c4e54');
    c.fillStyle = background;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#1d4d56';
    c.fillRect(0, 0, w, 142);
    c.fillStyle = '#71b8ae';
    c.fillRect(42, 44, 6, 67);
    const font = '"PingFang SC", "Microsoft YaHei", sans-serif';
    c.fillStyle = '#d1e9e5';
    c.font = `500 24px ${font}`;
    c.fillText('丹阳市人民医院', 67, 59);
    c.fillStyle = '#f1faf8';
    c.font = `700 42px ${font}`;
    c.fillText('护理信息总览', 67, 112);
    c.font = `600 35px ${font}`;
    c.textAlign = 'right';
    c.fillText(unit, 974, 101);
    c.textAlign = 'left';
    summary.forEach((label, i) => {
      const x = 42 + i * 317;
      c.fillStyle = '#255360';
      c.fillRect(x, 204, 304, 250);
      c.fillStyle = '#83d1c5';
      c.font = '600 34px ui-monospace, monospace';
      c.fillText(`0${i + 1}`, x + 26, 263);
      c.fillStyle = '#effaf8';
      c.font = `650 38px ${font}`;
      c.fillText(label, x + 26, 350);
      c.fillStyle = '#57938f';
      c.fillRect(x + 26, 393, 62, 4);
    });
    c.fillStyle = '#a2d4ce';
    c.font = `500 24px ${font}`;
    c.fillText('护士站 · NURSE STATION', 42, 527);
    c.textAlign = 'right';
    c.fillText('场景示意', 974, 527);
  });
  const clock = { map, second: null, currentTime: '' };
  clocks.add(clock);
  map.addEventListener('dispose', () => clocks.delete(clock));
  updateNursingClocks();
  const material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  material.userData.nursingClock = clock;
  return material;
}
