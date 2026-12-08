import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { canvasTex } from '../../render/materials/canvas-texture.js';
import { put, box } from '../../render/geometry/model-parts.js';
import { scrMat } from '../../render/screens/screen-material.js';

const reservedQueueCodes = new Set();

const queueCodesByName = new Map();

function reserveQueueCodes() {
  for (let attempt = 0; attempt < 1200; attempt++) {
    const first = 100 + Math.floor(Math.random() * 900);
    const codes = Array.from({ length: 4 }, (_, i) => 100 + ((first - 100 + i) % 900));
    if (codes.every(code => !reservedQueueCodes.has(code))) {
      codes.forEach(code => reservedQueueCodes.add(code));
      return codes.map(code => `A${String(code).padStart(3, '0')}`);
    }
  }
  const first = 100 + reservedQueueCodes.size;
  const codes = Array.from({ length: 4 }, (_, i) => 100 + ((first - 100 + i) % 900));
  codes.forEach(code => reservedQueueCodes.add(code));
  return codes.map(code => `A${String(code).padStart(3, '0')}`);
}

export function queueDisplay(name) {
  const g = new THREE.Group();
  g.name = `${name} · 竖屏叫号`;
  // A floor may be released and rebuilt many times. Keep its tiny identifier
  // state, not the old screen texture, and never reserve a new queue each visit.
  if (!queueCodesByName.has(name)) queueCodesByName.set(name, reserveQueueCodes());
  const numbers = queueCodesByName.get(name);
  const tex = canvasTex(432, 768, (ctx, w, h) => {
    ctx.fillStyle = '#edf3f0';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#205d64';
    ctx.fillRect(0, 0, w, 144);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '700 39px "PingFang SC",sans-serif';
    ctx.fillText(name, w / 2, 65, w - 34);
    ctx.font = '500 23px "PingFang SC",sans-serif';
    ctx.fillText('丹阳市人民医院', w / 2, 112);
    ctx.fillStyle = '#37635e';
    ctx.font = '600 30px "PingFang SC",sans-serif';
    ctx.fillText('当前叫号', w / 2, 208);
    ctx.fillStyle = '#b35238';
    ctx.font = '700 94px sans-serif';
    ctx.fillText(numbers[0], w / 2, 314);
    ctx.fillStyle = '#205d64';
    ctx.font = '600 30px "PingFang SC",sans-serif';
    ctx.fillText('请到本诊室就诊', w / 2, 373);
    ctx.fillStyle = '#d7e3df';
    ctx.fillRect(25, 408, w - 50, 2);
    ctx.font = '600 26px "PingFang SC",sans-serif';
    ctx.fillText('等候队列', w / 2, 460);
    ctx.font = '500 37px sans-serif';
    numbers.slice(1).forEach((number, i) => ctx.fillText(number, w / 2, 516 + i * 59));
    ctx.fillStyle = '#205d64';
    ctx.fillRect(0, h - 70, w, 70);
    ctx.fillStyle = '#f3faf5';
    ctx.font = '500 22px "PingFang SC",sans-serif';
    ctx.fillText('请按叫号顺序就诊', w / 2, h - 28);
  });
  put(g, box(.62, 1.09, .055, MAT.plasticDark), 0, 0, 0);
  put(g, new THREE.Mesh(new THREE.PlaneGeometry(.584, 1.038), scrMat(tex, .55)), 0, 0, .030);
  put(g, box(.025, .008, .008, MAT.ledGreen), .245, -.532, .031);
  return g;
}
