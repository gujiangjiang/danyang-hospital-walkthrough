import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { canvasTex } from '../../render/materials/canvas-texture.js';
import { box } from '../../render/geometry/model-parts.js';

export function tvDisplay({ w = 1.4, title = '丹阳市人民医院', sub = '急诊就诊流程' } = {}) {
  const g = new THREE.Group();
  const tex = canvasTex(512, 288, (c, cw, ch) => {
    const grd = c.createLinearGradient(0, 0, cw, ch);
    grd.addColorStop(0, '#0b3a52');
    grd.addColorStop(1, '#0f7f9e');
    c.fillStyle = grd;
    c.fillRect(0, 0, cw, ch);
    c.fillStyle = 'rgba(255,255,255,0.08)';
    c.beginPath(); c.arc(cw * 0.85, ch * 0.2, 120, 0, 7); c.fill();
    c.fillStyle = '#fff';
    c.font = '600 40px "PingFang SC",sans-serif';
    c.fillText(title, 40, 90);
    c.fillStyle = '#bfe9f5';
    c.font = '400 28px "PingFang SC",sans-serif';
    c.fillText(sub, 40, 150);
    c.fillStyle = '#7fd8ec';
    c.fillRect(40, 180, 180, 6);
    c.fillStyle = 'rgba(255,255,255,0.8)';
    c.font = '400 22px "PingFang SC",sans-serif';
    c.fillText('挂号 · 分诊 · 就诊 · 检查 · 取药', 40, 225);
  });
  const frame = box(w + 0.06, w * 0.57, 0.06, MAT.black);
  g.add(frame);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.56),
    new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.55, roughness: 0.3 }));
  scr.position.z = 0.035;
  g.add(scr);
  return g;
}
