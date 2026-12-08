import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { canvasTex } from '../../render/materials/canvas-texture.js';
import { put, box } from '../../render/geometry/model-parts.js';

export function eyeChart() {
  const w = .56, h = .94;
  const tex = canvasTex(672, 1128, (ctx, cw, ch) => {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = '#17252c'; ctx.textAlign = 'center';
    ctx.font = '600 36px "PingFang SC",sans-serif'; ctx.fillText('视 力 表', cw / 2, 58);
    ctx.fillStyle = '#54616a'; ctx.font = '20px "PingFang SC",sans-serif';
    ctx.fillText('急诊眼科', cw / 2, 94);
    ctx.fillStyle = '#18212a'; ctx.font = '18px sans-serif';
    ctx.fillText('对数', 40, 127); ctx.fillText('小数', cw - 40, 127);
    const counts = [1, 2, 3, 4, 5, 6, 7, 8, 8, 8, 8, 8, 8];
    const acuities = ['0.1', '0.12', '0.15', '0.2', '0.25', '0.3', '0.4', '0.5', '0.6', '0.8', '1.0', '1.2', '1.5'];
    let top = 145;
    for (let row = 0; row < counts.length; row++) {
      const count = counts[row], size = 87 * 10 ** (-row / 10), gap = Math.max(20, size * .6);
      const y = top + size / 2, left = (cw - count * size - (count - 1) * gap) / 2;
      ctx.fillStyle = '#172026'; ctx.font = '18px sans-serif';
      ctx.fillText((4 + row / 10).toFixed(1), 40, y + 6);
      ctx.fillText(acuities[row], cw - 40, y + 6);
      for (let i = 0; i < count; i++) {
        ctx.save(); ctx.translate(left + i * (size + gap) + size / 2, y);
        ctx.rotate(((row * 3 + i * 3 + Math.floor(i / 3)) % 4) * Math.PI / 2);
        // Five equal units form each E, keeping all four directions identical.
        const unit = size / 5;
        ctx.fillRect(-size / 2, -size / 2, unit, size);
        for (const offset of [0, 2, 4]) ctx.fillRect(-size / 2, -size / 2 + offset * unit, size, unit);
        ctx.restore();
      }
      top += Math.max(64, size + 20);
      if (row === 10) {
        ctx.fillStyle = '#b74242'; ctx.fillRect(78, top - 17, cw - 156, 2);
      }
    }
    ctx.fillStyle = '#647078'; ctx.font = '18px "PingFang SC",sans-serif';
    ctx.fillText('丹阳市人民医院', cw / 2, ch - 26);
  });
  const g = new THREE.Group();
  g.userData.wallMounted = { width: w + .04, height: h + .04, title: 'E字视力表' };
  g.add(box(w + .04, h + .04, .025, MAT.aluminium));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  put(g, face, 0, 0, .018);
  return g;
}
