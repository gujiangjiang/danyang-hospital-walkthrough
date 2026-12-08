import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { canvasTex } from '../../render/materials/canvas-texture.js';
import { box } from '../../render/geometry/model-parts.js';

export function noticeBoard({ w = 1.6, h = 1.0, title = '院内公告' } = {}) {
  const tex = canvasTex(640, 400, (c, cw, ch) => {
    c.fillStyle = '#fbfcfb';
    c.fillRect(0, 0, cw, ch);
    c.fillStyle = '#0f6f9c';
    c.fillRect(0, 0, cw, 54);
    c.fillStyle = '#fff';
    c.font = '600 26px "PingFang SC",sans-serif';
    c.fillText(title, 22, 36);
    const items = ['门诊时间：07:45 — 17:00', '急诊 24 小时开放', '住院探视：14:00 — 20:00', '检验报告自助打印 · 一层大厅', '投诉与建议：0511-8******'];
    c.fillStyle = '#375a6b';
    c.font = '400 22px "PingFang SC",sans-serif';
    items.forEach((t, i) => c.fillText(t, 22, 105 + i * 42));
    c.strokeStyle = 'rgba(15,111,156,0.2)';
    c.lineWidth = 1;
    for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(20, 120 + i * 42); c.lineTo(cw - 20, 120 + i * 42); c.stroke(); }
  });
  const g = new THREE.Group();
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
  p.position.z = 0.022;
  g.add(p);
  g.add(box(w + 0.06, h + 0.06, 0.03, MAT.aluminium));
  return g;
}
