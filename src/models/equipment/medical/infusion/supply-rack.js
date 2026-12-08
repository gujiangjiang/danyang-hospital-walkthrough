import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { canvasTex } from '../../../../render/materials/canvas-texture.js';
import { block, pane } from '../../../../render/geometry/mesh-primitives.js';
import { cylinder, rounded } from '../../../../render/geometry/component-primitives.js';
import { shelving } from '../../../furniture/storage/shelving.js';

function packageLabel(name, color) {
  const map = canvasTex(256, 88, (g, w, h) => {
    g.fillStyle = '#f7f9f7';
    g.fillRect(0, 0, w, h);
    g.fillStyle = color;
    g.fillRect(0, 0, w, 12);
    g.font = 'bold 47px sans-serif';
    g.textAlign = 'center';
    g.fillStyle = '#24414b';
    g.fillText(name, w / 2, 66);
  });
  return new THREE.MeshStandardMaterial({ map, roughness: .55 });
}

export function infusionSupplyRack({ w, h, d }) {
  const saline = packageLabel('氯化钠', '#42899d');
  const mannitol = packageLabel('甘露醇', '#ab8a49');
  const rack = shelving({ w, h, d, levels: 4, stockShelf(group, shelf, y) {
    if (shelf < 2) {
      for (const side of [-1, 1]) {
        const x = side * w / 4;
        block(group, MAT.wood, x, y + .108, 0, w / 2 - .10, .216, d - .065);
        pane(group, side < 0 ? saline : mannitol, x, y + .118, (d - .065) / 2 + .001, .23, .071);
        block(group, MAT.laminate, x, y + .217, 0, .053, .002, d - .065);
      }
      return;
    }
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * w / 7;
      if (shelf === 2) {
        // Sealed pouches stand on their wide end, with capped ports visible.
        rounded(group, MAT.corianBlue, x, y + .101, 0, .119, .202, .053, .013);
        cylinder(group, MAT.plasticWhite, x, y + .215, 0, .011, .026);
        pane(group, saline, x, y + .105, .028, .095, .041);
      } else {
        cylinder(group, MAT.plasticWhite, x, y + .087, 0, .042, .174);
        cylinder(group, MAT.blueAccent, x, y + .181, 0, .027, .020);
        cylinder(group, MAT.corianBlue, x, y + .081, 0, .043, .061);
      }
    }
  } });
  rack.name = '大型输液库 · 袋装及瓶装输液货架';
  return rack;
}
