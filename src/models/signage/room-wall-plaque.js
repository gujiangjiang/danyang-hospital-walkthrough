import * as THREE from 'three';
import { canvasTex } from '../../render/materials/canvas-texture.js';
import { WeakCache } from '../../render/resources.js';
import { drawIcon } from '../../ui/icons.js';
import { block } from '../../render/geometry/mesh-primitives.js';

export const ROOM_WALL_PLAQUE = Object.freeze({ width: .30, height: .48, depth: .022, center: 1.65 });
export const ROOM_HEADER_PLAQUE = Object.freeze({ width: .90, height: .18, depth: .022 });
const blue = '#214f69', ivory = '#f1f0e7';
const font = '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
const backing = new THREE.MeshStandardMaterial({ color: blue, roughness: .43, metalness: .16 });
const acrylic = new THREE.MeshPhysicalMaterial({ color: ivory, roughness: .32, clearcoat: .45, clearcoatRoughness: .30 });
backing.userData.roomPlaquePart = true; acrylic.userData.roomPlaquePart = true;
backing.userData.roomPlaqueLayer = 'back'; acrylic.userData.roomPlaqueLayer = 'front';
const prints = new WeakCache();

function roundRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

const rearShape = roundRect(.278, .48, .018);
const faceShape = new THREE.Shape([
  new THREE.Vector2(-.15, -.198), new THREE.Vector2(-.028, -.198),
  new THREE.Vector2(.15, -.038), new THREE.Vector2(.15, .198), new THREE.Vector2(-.15, .198),
]);
const bodyGeometry = (shape, depth) => new THREE.ExtrudeGeometry(shape,
  { depth, bevelEnabled: true, bevelSegments: 1, bevelSize: .0006, bevelThickness: .0006, curveSegments: 8 });
const rearGeometry = bodyGeometry(rearShape, .011);
const frontGeometry = bodyGeometry(faceShape, .006);
const printGeometry = (shape, width = .30, height = .48) => {
  const geometry = new THREE.ShapeGeometry(shape, 8), pos = geometry.attributes.position, uv = geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / width + .5, pos.getY(i) / height + .5);
  return geometry;
};
const rearPrint = printGeometry(rearShape), frontPrint = printGeometry(faceShape);

function print(title, icons, rear) {
  const key = JSON.stringify([rear, rear ? '' : title, icons]);
  if (prints.has(key)) return prints.get(key);
  const map = canvasTex(600, 960, ctx => {
    ctx.fillStyle = rear ? blue : ivory; ctx.fillRect(0, 0, 600, 960);
    if (rear) {
      if (icons.length) {
        const size = icons.length > 1 ? 66 : 98;
        icons.forEach((icon, i) => drawIcon(ctx, icon, 446 + (i - (icons.length - 1) / 2) * (size + 6), 788, size, '#dce5e6'));
      } else {
        // A small neutral medical cross suits the shared hospital palette.
        ctx.strokeStyle = '#dce5e6'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(434, 742); ctx.lineTo(462, 742); ctx.lineTo(462, 776);
        ctx.lineTo(496, 776); ctx.lineTo(496, 804); ctx.lineTo(462, 804); ctx.lineTo(462, 838);
        ctx.lineTo(434, 838); ctx.lineTo(434, 804); ctx.lineTo(400, 804); ctx.lineTo(400, 776);
        ctx.lineTo(434, 776); ctx.closePath(); ctx.stroke();
      }
      return;
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#202f35';
    const clean = title.replace(/\s+/g, ' ').trim();
    const lines = clean.split('/').flatMap(text => {
      const parts = text.match(/^(男更衣室|女更衣室)(卫生间)$/);
      return parts ? parts.slice(1) : [text];
    });
    let size = 78;
    ctx.font = `500 ${size}px ${font}`;
    size *= Math.min(1, 492 / Math.max(...lines.map(line => ctx.measureText(line).width)));
    ctx.font = `500 ${size}px ${font}`;
    lines.forEach((text, i) => ctx.fillText(text, 47, 244 + i * (size + 19)));
    const bottom = 244 + (lines.length - 1) * (size + 19);
    ctx.fillStyle = blue; ctx.fillRect(48, bottom + 77, 60, 3);
    ctx.font = `400 25px ${font}`;
    ctx.fillText('丹阳市人民医院', 47, bottom + 119);
  });
  const material = new THREE.MeshPhysicalMaterial({ map, roughness: .37, clearcoat: .35, clearcoatRoughness: .32 });
  material.userData.roomPlaquePart = true;
  prints.set(key, material); return material;
}

export function roomWallPlaque(title, { icons = [], scale = 1 } = {}) {
  const group = new THREE.Group();
  group.name = `${title} · 双层贴墙门牌`;
  group.userData.sign = { kind: 'wall-room', title, icons, width: .30 * scale, height: .48 * scale };
  group.userData.roomWallPlaque = { scale, depth: .022, layers: [ .011, .006 ] };
  for (const [x, y] of [[-.09, .12], [.09, .12], [-.08, -.12]])
    block(group, backing, x * scale, y * scale, .0135, .018 * scale, .025 * scale, .004);
  for (const [name, geometry, material, z] of [
    ['圆角蓝色底板', rearGeometry, backing, .001],
    ['底板印刷', rearPrint, print(title, icons, true), .0128],
    ['切角亚克力面板', frontGeometry, acrylic, .015],
    ['门牌印刷', frontPrint, print(title, icons, false), .0218],
  ]) {
    const mesh = new THREE.Mesh(geometry, material); mesh.name = name; mesh.position.z = z;
    mesh.scale.set(scale, scale, 1); group.add(mesh);
    if (name === '门牌印刷' || name === '底板印刷') mesh.userData.keepSeparate = true;
  }
  return group;
}

// The narrow version uses the same physical layers, colours and exposed cut
// corner. Its letters read across the doorway instead of shrinking a portrait.
export function roomHeaderPlaque(title, { width = ROOM_HEADER_PLAQUE.width, height = ROOM_HEADER_PLAQUE.height, icons = [] } = {}) {
  const group = new THREE.Group(), cut = Math.min(.105, width * .14);
  const rear = roundRect(width - .014, height, .012);
  const front = new THREE.Shape([
    new THREE.Vector2(-width / 2, -height * .36), new THREE.Vector2(width / 2 - cut, -height * .36),
    new THREE.Vector2(width / 2, height * .08), new THREE.Vector2(width / 2, height * .36),
    new THREE.Vector2(-width / 2, height * .36),
  ]);
  group.name = `${title} · 双层窄横门牌`;
  group.userData.sign = { kind: 'header-room', title, icons, width, height };
  group.userData.roomHeaderPlaque = { width, height, depth: .022, layers: [.011, .006] };
  const material = rearFace => {
    const key = JSON.stringify(['horizontal', rearFace, title, width, height, icons]);
    if (prints.has(key)) return prints.get(key);
    const map = canvasTex(Math.round(width * 1600), Math.round(height * 1600), (ctx, w, h) => {
      ctx.fillStyle = rearFace ? blue : ivory; ctx.fillRect(0, 0, w, h);
      if (rearFace) {
        const x = w - h * .19, y = h * .76, size = h * .18;
        if (icons.length) drawIcon(ctx, icons[0], x, y, size, '#dce5e6');
        else {
          ctx.fillStyle = '#dce5e6'; ctx.fillRect(x - size * .10, y - size / 2, size * .20, size);
          ctx.fillRect(x - size / 2, y - size * .10, size, size * .20);
        }
        return;
      }
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#202f35';
      let size = h * .34;
      ctx.font = `500 ${size}px ${font}`;
      size *= Math.min(1, (w - h * .88) / ctx.measureText(title).width);
      ctx.font = `500 ${size}px ${font}`;
      ctx.fillText(title, h * .24, h * .47);
      ctx.fillStyle = blue; ctx.fillRect(h * .24, h * .72, h * .24, Math.max(1, h * .01));
    });
    const ink = new THREE.MeshPhysicalMaterial({ map, roughness: .37, clearcoat: .35, clearcoatRoughness: .32 });
    ink.userData.roomPlaquePart = true; prints.set(key, ink); return ink;
  };
  for (const x of [-width * .34, width * .34]) block(group, backing, x, 0, .0135, .018, .025, .004);
  for (const [name, geometry, ink, z] of [
    ['圆角蓝色底板', bodyGeometry(rear, .011), backing, .001],
    ['底板印刷', printGeometry(rear, width, height), material(true), .0128],
    ['切角亚克力面板', bodyGeometry(front, .006), acrylic, .015],
    ['门牌印刷', printGeometry(front, width, height), material(false), .0218],
  ]) {
    const mesh = new THREE.Mesh(geometry, ink); mesh.name = name; mesh.position.z = z; group.add(mesh);
    if (name.endsWith('印刷')) mesh.userData.keepSeparate = true;
  }
  return group;
}
