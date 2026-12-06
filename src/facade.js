import * as THREE from 'three';
import { MAT, canvasTex } from './materials.js';
import { batch, block, onSpan, pane, prism, span } from './geometry.js';

// High floors are an exterior preview. Recessed opaque reflection panes keep
// the unfinished interior from reading as an empty, transparent tower.
export function buildUpperFacade(scene, model) {
  const group = new THREE.Group();
  group.name = '住院楼 · 4–15F外立面预览';
  group.userData.exteriorTower = model;
  const tiles = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#eeeee7'; g.fillRect(0, 0, w, h);
    for (let row = 0; row < 12; row++) for (let col = 0; col < 12; col++) {
      const shade = 232 + (row * 7 + col * 11) % 9;
      g.fillStyle = `rgb(${shade},${shade},${shade - 5})`;
      g.fillRect(col * w / 12 + .6, row * h / 12 + .6, w / 12 - 1.2, h / 12 - 1.2);
    }
    g.strokeStyle = '#d0d2ca'; g.lineWidth = .7;
    for (let at = 0; at <= 12; at++) {
      g.beginPath(); g.moveTo(at * w / 12, 0); g.lineTo(at * w / 12, h); g.stroke();
      g.beginPath(); g.moveTo(0, at * h / 12); g.lineTo(w, at * h / 12); g.stroke();
    }
  });
  const white = new THREE.MeshStandardMaterial({ map: tiles, roughness: .82 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xd9dedc, roughness: .62 });
  const frame = new THREE.MeshStandardMaterial({ color: 0xa6ada7, metalness: .48, roughness: .4 });
  const glass = ['#789295', '#69868d', '#91a29d'].map((color, i) => {
    const map = canvasTex(256, 256, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, w * .3, h);
      sky.addColorStop(0, '#b0bdb6'); sky.addColorStop(.36, color); sky.addColorStop(1, '#4b6063');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      // Muted curtains/reflections are baked into the opaque preview pane.
      g.fillStyle = 'rgba(222,223,202,.18)';
      g.fillRect(i ? w * .66 : 0, 0, w * .22, h);
      g.fillStyle = 'rgba(220,235,230,.12)';
      g.beginPath(); g.moveTo(0, h * .05); g.lineTo(w, h * .35);
      g.lineTo(w, h * .47); g.lineTo(0, h * .17); g.fill();
    }, { repeat: [1, 1] });
    return new THREE.MeshStandardMaterial({ map, metalness: .18, roughness: .34, envMapIntensity: .85 });
  });
  const reveal = new THREE.MeshStandardMaterial({ color: 0x596662, roughness: .87 });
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
      onSpan(group, glass[(index * 7 + floor * 3) % 11 < 2 ? 2 : (index + floor) % 2], edge, low, high, .025, -.18);
      for (const level of [low, high, low + .28]) onSpan(group, frame, edge, level - .025, level + .025, .08, -.08);
      for (let sash = 0; sash <= w.panes; sash++) {
        const offset = sash / w.panes - .5;
        block(group, frame, edge.x + edge.dx * edge.length * offset + edge.dz * .05,
          (low + high) / 2, edge.z + edge.dz * edge.length * offset - edge.dx * .05,
          .05, high - low + .05, .09, edge.yaw);
      }
      onSpan(group, reveal, edge, low - .09, low - .03, .17, -.11);
      onSpan(group, trim, edge, low - .04, low + .015, .37, -.065);
    }
    for (const recess of model.recesses) {
      const edge = span(recess.a, recess.b);
      // A true recessed stack: deep side returns, open balcony air, solid
      // floor plates and waist walls. No dark decal on a flat facade.
      block(group, trim, edge.x, y - .09, edge.z - recess.depth / 2,
        edge.length, .18, recess.depth + .02);
      onSpan(group, white, edge, y, y + .81, .18, -.09);
      onSpan(group, frame, edge, y + .81, y + .86, .22, -.09);
      onSpan(group, trim, edge, y + model.storey - .22, y + model.storey, .22, -.09);
    }
  }
  for (const p of model.footprint) prism(group, p, model.roof - .22, model.roof, MAT.concrete);
  for (const recess of model.recesses) {
    const edge = span(recess.a, recess.b);
    block(group, trim, edge.x, model.roof - .09, edge.z - recess.depth / 2,
      edge.length, .18, recess.depth + .02);
  }
  for (const p of model.wallRing) {
    prism(group, p, model.roof, model.roof + model.parapet, white);
    prism(group, p, model.roof + model.parapet, model.roof + model.parapet + .09, trim);
  }
  // Modest roof enclosures sit entirely within the preview footprint.
  for (const [x, z, width, depth, height] of [[39.4, 8.2, 7.4, 5.4, 2.1], [56.3, 9.8, 4.8, 4.2, 1.5]]) {
    block(group, white, x, model.roof + height / 2, z, width, height, depth);
    block(group, trim, x, model.roof + height + .05, z, width + .18, .10, depth + .18);
  }
  for (const [x, z] of [[17, 1], [28, -.55], [51, -.55], [61.5, 3], [62.8, 12], [52, 22.9]]) {
    block(group, frame, x, model.roof + 1.32, z, .055, 1.9, .055);
    block(group, trim, x, model.roof + 2.05, z, .22, .9, .14);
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
