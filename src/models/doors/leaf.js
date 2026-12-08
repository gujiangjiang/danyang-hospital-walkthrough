import * as THREE from 'three';
import { canvasTex } from '../../render/materials/canvas-texture.js';
import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { sign } from '../signage/framed-sign.js';
import { block, pane } from '../../render/geometry/mesh-primitives.js';

let radiationSticker;

function radiationMaterial() {
  if (radiationSticker) return radiationSticker;
  const tex = canvasTex(400, 400, g => {
    const ink = '#161719';
    g.fillStyle = ink;
    g.beginPath(); g.moveTo(200, 6); g.lineTo(392, 336); g.lineTo(8, 336); g.closePath(); g.fill();
    g.fillRect(8, 335, 384, 59);
    g.fillStyle = '#f7c52c';
    g.beginPath(); g.moveTo(200, 39); g.lineTo(362, 322); g.lineTo(38, 322); g.closePath(); g.fill();

    const cx = 200, cy = 224, halfBlade = Math.PI / 6;
    g.fillStyle = ink;
    g.beginPath(); g.arc(cx, cy, 15, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 3; i++) {
      const a = Math.PI / 2 + i * Math.PI * 2 / 3;
      g.beginPath();
      g.arc(cx, cy, 75, a - halfBlade, a + halfBlade);
      g.arc(cx, cy, 21, a + halfBlade, a - halfBlade, true);
      g.closePath(); g.fill();
    }

    g.fillStyle = '#fff'; g.fillRect(18, 342, 364, 44);
    g.fillStyle = ink;
    g.font = '700 44px "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('当心电离辐射', 200, 364);
  });
  radiationSticker = new THREE.MeshBasicMaterial({ map: tex, alphaTest: .5, toneMapped: false });
  return radiationSticker;
}

export function doorLeaf(parent, design, x, width, height, text = '') {
  const g = new THREE.Group();
  g.name = `${design.kind} 门扇`;
  g.position.x = x;
  parent.add(g);
  const frame = finish.doorFrame;
  if (design.glazed) {
    const glass = pane(g, design.privacy ? finish.privacyGlass : finish.glass, 0, height / 2, 0, width - .072, height - .095);
    glass.name = '门扇玻璃';
    glass.userData.doorGlass = 'leaf';
    for (const y of [.025, height - .025]) block(g, frame, 0, y, 0, width, .05, .056);
    for (const side of [-1, 1]) block(g, frame, side * (width - .036) / 2, height / 2, 0, .036, height - .10, .056);
    block(g, finish.manifest, 0, 1.12, 0, width - .06, .055, .020);
    block(g, frame, 0, .21, 0, width - .04, .08, .051);
    return g;
  }
  if (design.vision && width > .30) {
    const paneW = Math.min(design.vision[0], width - .15);
    const paneH = design.vision[1];
    const bottom = 1.32, top = bottom + paneH;
    const trim = .022, openingW = paneW + 2 * trim;
    const openingBottom = bottom - trim, openingTop = top + trim;
    // Cut the opaque leaf to the OUTSIDE of the frame. Cutting only to the
    // glass left door-panel faces coplanar with all four inner reveals.
    block(g, design.body, 0, openingBottom / 2, 0, width, openingBottom, .052);
    block(g, design.body, 0, (height + openingTop) / 2, 0, width, height - openingTop, .052);
    for (const side of [-1, 1]) {
      block(g, design.body, side * (width + openingW) / 4, (top + bottom) / 2, 0,
        (width - openingW) / 2, openingTop - openingBottom, .052);
      block(g, frame, side * (paneW + trim) / 2, (top + bottom) / 2, 0,
        trim, openingTop - openingBottom, .057);
    }
    for (const y of [bottom - trim / 2, top + trim / 2]) block(g, frame, 0, y, 0, paneW, trim, .057);
    const glass = pane(g, design.privacy ? finish.privacyGlass : finish.glass, 0, (top + bottom) / 2, 0, paneW, paneH);
    glass.name = design.privacy ? '磨砂观察窗' : '透明观察窗';
    glass.userData.doorGlass = 'vision';
    const stickerGap = .02;
    if (design.medicalSlide && height > openingTop + 2 * stickerGap) {
      const size = Math.min(.30, height - openingTop - 2 * stickerGap);
      const side = design.medicalSlide.face;
      const sticker = pane(g, radiationMaterial(), glass.position.x, openingTop + stickerGap + size / 2,
        side * .028, size, size, side < 0 ? Math.PI : 0);
      sticker.name = '当心电离辐射';
    }
  } else block(g, design.body, 0, height / 2, 0, width, height, .052);
  if (design.kind === 'shaft') {
    g.userData.shaftDoor = true;
    // Solid powder-coated steel inspection panel, recessed border and small
    // lower ventilation louvres; never borrow a clinical vision window.
    for (const face of [-1, 1]) {
      for (const side of [-1, 1]) block(g, frame, side * (width / 2 - .045), height / 2, face * .029, .015, height - .09, .012);
      for (const y of [.05, height - .05]) block(g, frame, 0, y, face * .029, width - .09, .015, .012);
      for (let i = 0; i < 7; i++) block(g, MAT.darkMetal, 0, .27 + i * .031, face * .028,
        Math.max(.10, width - .24), .010, .007);
    }
  } else block(g, finish.doorGuard, 0, .15, 0, width - .016, .24, .056);
  if (design.kind === 'clinic') block(g, finish.teal, 0, 1.03, 0, width - .025, .032, .055);
  if (['resus', 'passage'].includes(design.kind)) {
    for (const side of [-1, 1]) block(g, MAT.steel, 0, .96, side * .045, width * .68, .035, .028);
  }
  if (text) for (const side of [-1, 1]) {
    sign(g, 0, .63, side * .030, side < 0 ? Math.PI : 0, .24, .60, text, '', { theme: 'emergency', kind: 'vertical' });
  }
  if (['or', 'dsa', 'shielded'].includes(design.kind) && !design.medicalSlide) {
    for (const side of [-1, 1]) block(g, MAT.steel, width * .32, 1.02, side * .029, .085, .26, .008);
  }
  return g;
}
