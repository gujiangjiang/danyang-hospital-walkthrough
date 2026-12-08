import * as THREE from 'three';
import { canvasTex } from '../materials/canvas-texture.js';
import { WeakCache } from '../resources.js';

const font = '"PingFang SC", "Microsoft YaHei", sans-serif';

const screens = new WeakCache();

function portrait(c, x, y, nurse) {
  c.fillStyle = '#e5eef6'; c.fillRect(x - 36, y - 12, 72, 77);
  c.fillStyle = '#f0d1ba'; c.beginPath(); c.arc(x, y + 10, 14, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#6b717d'; c.beginPath(); c.arc(x, y + 6, 14, Math.PI, 0); c.fill();
  c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(x - 28, y + 65); c.lineTo(x - 22, y + 34);
  c.lineTo(x - 7, y + 26); c.lineTo(x, y + 45); c.lineTo(x + 7, y + 26); c.lineTo(x + 22, y + 34);
  c.lineTo(x + 28, y + 65); c.closePath(); c.fill();
  if (nurse) { c.fillRect(x - 18, y - 9, 36, 9); c.fillStyle = '#75acd1'; c.fillRect(x - 18, y - 4, 36, 3); }
  else { c.strokeStyle = '#587b9c'; c.lineWidth = 3; c.beginPath(); c.arc(x, y + 37, 12, 0, Math.PI); c.stroke(); }
}

export function screenMaterial(spec) {
  const key = JSON.stringify([spec.title, spec.beds.map(({ number, patient, care }) => [number, patient, care])]);
  if (screens.has(key)) return screens.get(key);
  const map = canvasTex(576, 1050, (c, w, h) => {
    c.fillStyle = '#f1f6fa'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#18568b'; c.fillRect(0, 0, w, 62);
    c.fillStyle = '#fff'; c.font = `600 26px ${font}`; c.fillText('丹阳市人民医院', 24, 42);
    c.textAlign = 'right'; c.font = `500 20px ${font}`; c.fillText('急诊护理单元', w - 22, 40);
    c.fillStyle = '#1869b2'; c.fillRect(0, 62, w, 126);
    c.fillStyle = '#fff'; c.textAlign = 'left'; c.font = `700 49px ${font}`;
    const range = spec.beds.length > 1 ? `${spec.beds[0].number}–${spec.beds.at(-1).number}床` : `${spec.beds[0].number}床`;
    c.fillText(`${spec.title} ${range}`, 24, 139, w - 48);
    const rowHeight = Math.min(244, (h - 310) / spec.beds.length);
    spec.beds.forEach((bed, i) => {
      const top = 208 + i * rowHeight;
      c.fillStyle = '#fff'; c.fillRect(14, top, w - 28, rowHeight - 9);
      c.fillStyle = '#f0a129'; c.fillRect(29, top + 17, 65, 45);
      c.fillStyle = '#fff'; c.font = `700 32px ${font}`; c.fillText(bed.number, 39, top + 51);
      c.fillStyle = '#215c8e'; c.font = `650 29px ${font}`; c.fillText(bed.patient, 113, top + 50);
      c.fillStyle = '#deedf7'; c.fillRect(30, top + 76, 227, 30);
      c.fillStyle = '#3377a2'; c.font = `500 21px ${font}`; c.fillText(bed.care, 42, top + 98);
      for (const [x, nurse] of [[358, false], [485, true]]) {
        portrait(c, x, top + 21, nurse);
        c.fillStyle = '#3e678c'; c.textAlign = 'center'; c.font = `500 20px ${font}`;
        c.fillText(nurse ? '责任护士' : '责任医师', x, top + 113);
      }
      c.textAlign = 'left';
      if (rowHeight > 160) {
        c.fillStyle = '#70899d'; c.font = `500 22px ${font}`;
        c.fillText('护理团队 · 病区医护组', 30, top + 151);
      }
    });
    c.fillStyle = '#18568b'; c.fillRect(0, h - 76, w, 76);
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `500 26px ${font}`;
    c.fillText('请保持安静 · 文明陪护', w / 2, h - 29);
  });
  const material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  screens.set(key, material);
  return material;
}
