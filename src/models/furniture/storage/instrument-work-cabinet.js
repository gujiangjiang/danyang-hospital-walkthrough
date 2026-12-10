import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { put, box } from '../../../render/geometry/model-parts.js';
import { SKIRTING_HEIGHT } from '../../../data/finish-dimensions.js';

export function instrumentWorkCabinet() {
  const g = new THREE.Group();
  g.name = '玻璃器械操作柜';
  const w = 1.60, d = .60, upperDepth = .32, h = 2.64;
  g.userData.instrumentCabinet = { width: w, lowerDepth: d, upperDepth, worktop: .92, height: h };
  const shell = MAT.plasticWhite;
  // Open carcasses rather than an opaque wardrobe block: supplies remain
  // visible through framed glass doors both above and below the counter.
  put(g, box(w, SKIRTING_HEIGHT, d, MAT.aluminium), 0, SKIRTING_HEIGHT / 2, 0);
  for (const side of [-1, 1]) {
    put(g, box(.025, .90 - SKIRTING_HEIGHT, d, shell), side * (w / 2 - .0125), (.90 + SKIRTING_HEIGHT) / 2, 0);
    put(g, box(.025, h - 1.30, upperDepth, shell), side * (w / 2 - .0125), (h + 1.30) / 2, -.14);
  }
  put(g, box(w, .90 - SKIRTING_HEIGHT, .025, shell), 0, (.90 + SKIRTING_HEIGHT) / 2, -.2875);
  put(g, box(w, h - .95, .025, shell), 0, (h + .95) / 2, -.2875);
  put(g, box(w + .025, .045, d + .025, MAT.corian), 0, .92, 0);
  for (const y of [.12, .39, .62]) put(g, box(w - .04, .024, d - .04, shell), 0, y, 0);
  for (const y of [1.30, 1.73, 2.16, h]) put(g, box(w, .025, upperDepth, shell), 0, y, -.14);
  for (const y of [.70, .83]) for (const side of [-1, 1]) {
    put(g, box(w / 2 - .035, .11, .035, shell), side * w / 4, y, .295);
    put(g, box(.17, .018, .025, MAT.chrome), side * w / 4, y, .322);
  }
  const glassDoor = (x, bottom, top, z) => {
    const width = w / 2 - .045;
    put(g, box(width, top - bottom, .012, MAT.glass), x, (bottom + top) / 2, z);
    for (const side of [-1, 1]) {
      put(g, box(.023, top - bottom, .027, MAT.aluminium), x + side * width / 2, (bottom + top) / 2, z);
      put(g, box(width + .023, .023, .027, MAT.aluminium), x, side < 0 ? bottom : top, z);
    }
    put(g, box(.018, .14, .035, MAT.chrome), x - Math.sign(x) * (width / 2 - .065), (bottom + top) / 2, z + .027);
  };
  for (const side of [-1, 1]) {
    glassDoor(side * w / 4, .14, .59, .304);
    glassDoor(side * w / 4, 1.33, h - .035, .026);
  }
  for (const y of [.14, .41, 1.33, 1.76, 2.19]) {
    for (let i = 0; i < 5; i++) {
      const x = -.60 + i * .30;
      put(g, box(.21, .12, .20, i % 2 ? MAT.bedSheet : MAT.plasticGrey), x, y + .075, -.12);
      put(g, box(.12, .028, .008, MAT.blueAccent), x, y + .08, -.016);
    }
  }
  // A clear work surface with a small tray at one end leaves usable landing
  // space between the deeper base and the shallower upper glass cabinet.
  put(g, box(.30, .025, .20, MAT.aluminium), -.53, .956, .18);
  return g;
}
