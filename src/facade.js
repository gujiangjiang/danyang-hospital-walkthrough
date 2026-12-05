import * as THREE from 'three';
import { MAT, canvasTex } from './materials.js';
import { batch, block, onSpan, pane, prism, span } from './geometry.js';

// High floors are an exterior preview. Recessed opaque reflection panes keep
// the unfinished interior from reading as an empty, transparent tower.
export function buildUpperFacade(scene, model) {
  const group = new THREE.Group();
  group.name = '住院楼 · 4–15F外立面预览';
  group.userData.exteriorTower = model;
  const white = new THREE.MeshStandardMaterial({ color: 0xeeeFEB, roughness: .74 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xd9dedc, roughness: .62 });
  const frame = new THREE.MeshStandardMaterial({ color: 0x657571, metalness: .38, roughness: .4 });
  const glass = [0x526f78, 0x607b82, 0x77898b].map(color => new THREE.MeshStandardMaterial({
    color, metalness: .32, roughness: .28, envMapIntensity: .85,
  }));
  white.name = '塔楼白色外墙'; frame.name = '塔楼窗框'; trim.name = '塔楼与裙房收边';
  glass.forEach(m => { m.name = '塔楼外观反射窗'; });
  for (const p of model.podiumParapet) prism(group, p, model.base, model.base + .72, trim);
  for (let floor = model.firstFloor; floor <= model.lastFloor; floor++) {
    const y = model.base + (floor - model.firstFloor) * model.storey;
    for (const p of model.wallRing) {
      prism(group, p, y, y + model.sill, white);
      prism(group, p, y + model.head, y + model.storey, white);
    }
    for (const p of model.piers) prism(group, p, y + model.sill, y + model.head, white);
    for (const [index, w] of model.windows.entries()) {
      const edge = span(w.a, w.b), low = y + model.sill, high = y + model.head;
      onSpan(group, glass[(index * 7 + floor * 3) % 11 < 2 ? 2 : index % 2], edge, low, high, .025, -.14);
      for (const level of [low, high, high - .43]) onSpan(group, frame, edge, level - .025, level + .025, .09, -.05);
      for (const offset of [-.5, 0, .5]) {
        block(group, frame, edge.x + edge.dx * edge.length * offset + edge.dz * .05,
          (low + high) / 2, edge.z + edge.dz * edge.length * offset - edge.dx * .05,
          .05, high - low + .05, .09, edge.yaw);
      }
      onSpan(group, trim, edge, low - .045, low, .32, -.07);
    }
  }
  for (const p of model.footprint) prism(group, p, model.roof - .22, model.roof, MAT.concrete);
  for (const p of model.wallRing) {
    prism(group, p, model.roof, model.roof + model.parapet, white);
    prism(group, p, model.roof + model.parapet, model.roof + model.parapet + .09, trim);
  }
  // Modest roof enclosures sit entirely within the preview footprint.
  for (const [x, z, width, depth, height] of [[39.4, 8.2, 7.4, 5.4, 2.1], [56.3, 9.8, 4.8, 4.2, 1.5]]) {
    block(group, white, x, model.roof + height / 2, z, width, height, depth);
    block(group, trim, x, model.roof + height + .05, z, width + .18, .10, depth + .18);
  }
  const letters = canvasTex(2048, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#b9332c';
    g.font = '800 212px "PingFang SC", "Microsoft YaHei", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('丹阳市人民医院', w / 2, h / 2, w - 32);
  }, { repeat: [1, 1] });
  const lettering = new THREE.MeshStandardMaterial({ map: letters, alphaTest: .2, side: THREE.DoubleSide, roughness: .64 });
  pane(group, lettering, 40, model.roof + 1.3, 24.72, 15.6, 1.95);
  for (const x of [33.2, 40, 46.8]) block(group, frame, x, model.roof + .72, 24.58, .065, 1.44, .065);
  batch(group);
  scene.add(group);
  return group;
}
