import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { put, box, cushion } from '../../../../render/geometry/model-parts.js';
import { sampleTubeRack } from './sample-tube-rack.js';
import { SKIRTING_HEIGHT } from '../../../../data/finish-dimensions.js';

export function labBench({ w = 2.4, h = 0.9, d = 0.75, equipped = true } = {}) {
  const g = new THREE.Group();
  g.name = '检验科 · 落地实验工作台';
  g.userData.labBench = { width: w, height: h, depth: d };
  put(g, box(w, 0.05, d, MAT.corian), 0, h, 0);
  const plinth = SKIRTING_HEIGHT, underside = h - .025;
  put(g, box(w - .06, underside - plinth, d - .1, MAT.laminate), 0, (underside + plinth) / 2, 0);
  put(g, box(w - .12, plinth, d - .16, MAT.plasticDark), 0, plinth / 2, 0);
  for (let i = 0; i < Math.floor(w / 1.2); i++) {
    put(g, box(0.9, 0.03, 0.02, MAT.darkMetal), -w / 2 + 0.6 + i * 1.2, h - 0.3, d / 2 - 0.05);
  }
  if (!equipped) return g;
  // Bench analyser and sample rack.
  put(g, cushion(.58, .42, .46, .035, MAT.plasticWhite), w / 2 - .50, h + .21, -.05);
  put(g, box(.55, .085, .425, MAT.plasticGrey), w / 2 - .50, h + .076, -.05);
  put(g, box(.50, .025, .399, MAT.darkMetal), w / 2 - .50, h + .321, -.05);
  const led = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1), MAT.screen);
  led.position.set(w / 2 - 0.5, h + 0.28, d / 2 - 0.27);
  g.add(led);
  put(g, sampleTubeRack(), -w / 2 + .49, h + .025, .145);
  return g;
}
