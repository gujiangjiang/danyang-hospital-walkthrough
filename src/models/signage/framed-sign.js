import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { finish } from '../../render/materials/finishes.js';
import { signFace, scrollingSigns } from '../../render/screens/sign-face.js';

export function sign(group, x, y, z, yaw, width, height, title, sub, options = {}) {
  const frame = new THREE.Group();
  frame.name = title;
  frame.position.set(x, y, z);
  frame.rotation.y = yaw;
  frame.userData.sign = { width, height, kind: options.kind || 'standard', title, icons: options.icons || [] };
  const print = { ...options, aspect: (width - .016) / (height - .016) };
  const base = options.theme === 'light' ? MAT.corian : options.theme === 'brass' ? finish.brass
    : options.kind === 'profile' ? finish.profileFrame : MAT.wallDark;
  block(frame, base, 0, 0, 0, width, height, .039);
  const warningItems = options.kind === 'warning' && options.items?.length ? options.items : null;
  const cells = warningItems || [{ label: title, sub }];
  const gap = cells.length > 1 ? .004 : 0;
  const cellWidth = (width - .016 - gap * (cells.length - 1)) / cells.length;
  const geo = new THREE.PlaneGeometry(cellWidth, height - .016);
  for (const [index, item] of cells.entries()) {
    const cellPrint = warningItems ? { ...print, theme: item.theme, items: [], aspect: cellWidth / (height - .016) } : print;
    const face = new THREE.Mesh(geo, signFace(item.label, item.sub || '', cellPrint));
    if (options.kind === 'warning') {
      scrollingSigns.add(face.material);
      face.userData.warningSegment = item.label;
      if (warningItems && !face.material.userData.warningScroll) {
        const centre = (1 - face.material.map.repeat.x) / 2;
        face.material.userData.warningScroll = { centre, elapsed: 0 };
        face.material.map.offset.x = centre;
      }
    }
    face.position.set((index - (cells.length - 1) / 2) * (cellWidth + gap), 0, .021);
    frame.add(face);
  }
  if (options.back) {
    const rearGeo = cells.length === 1 ? geo : new THREE.PlaneGeometry(width - .016, height - .016);
    const rear = new THREE.Mesh(rearGeo, signFace(options.back.title, options.back.sub, { ...print, ...options.back }));
    if (options.kind === 'warning') scrollingSigns.add(rear.material);
    rear.position.z = -.021;
    rear.rotation.y = Math.PI;
    frame.add(rear);
  }
  group.add(frame);
  return frame;
}
