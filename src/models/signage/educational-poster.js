import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { canvasTex } from '../../render/materials/canvas-texture.js';
import { box } from '../../render/geometry/model-parts.js';

export function poster({ w = 0.8, h = 1.1, title = '健康宣教', tint = '#e8f2f5' } = {}) {
  const tex = canvasTex(320, 440, (c, cw, ch) => {
    c.fillStyle = tint;
    c.fillRect(0, 0, cw, ch);
    c.fillStyle = '#0f7f9e';
    c.fillRect(0, 0, cw, 12);
    c.fillStyle = '#123b4d';
    c.font = '600 34px "PingFang SC",sans-serif';
    c.fillText(title, 26, 72);
    c.fillStyle = '#5d7f8e';
    c.font = '400 20px "PingFang SC",sans-serif';
    const lines = ['勤洗手 · 戴口罩', '保持一米社交距离', '如有发热请先至分诊台', '就诊全程请保管好随身物品'];
    lines.forEach((l, i) => c.fillText(l, 26, 122 + i * 34));
    c.strokeStyle = 'rgba(15,127,158,0.25)';
    c.lineWidth = 2;
    c.strokeRect(26, 270, cw - 52, 120);
    c.fillStyle = '#7fa6b5';
    c.font = '400 16px "PingFang SC",sans-serif';
    c.fillText('丹阳市人民医院 · 院感科', 30, 420);
  });
  const g = new THREE.Group();
  g.name = `${title} · 宣传板`;
  g.userData.wallMounted = { width: w + .05, height: h + .05, title };
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
  p.position.z = 0.021;
  g.add(p);
  g.add(box(w + 0.05, h + 0.05, 0.03, MAT.aluminium));
  return g;
}
