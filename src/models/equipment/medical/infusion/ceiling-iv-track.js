import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { component, finishEquipment } from '../../../../render/geometry/finish-model.js';
import { cylinder, rounded } from '../../../../render/geometry/component-primitives.js';
import { reusableModel } from '../../../../render/resources.js';
import { brushed } from '../../../furniture/seating/infusion-chair.js';
import { hangBag, hook } from './iv-bag.js';

export function ceilingIvTrack(ceiling, { bag = true } = {}) {
  return reusableModel(`ceiling-iv-track:${ceiling}:${bag}`, () => buildIvTrack(ceiling, bag));
}

function buildIvTrack(ceiling, bag) {
  const g = new THREE.Group(), length = 1.18;
  g.userData.ceilingAttachment = 'medical';
  block(g, brushed, 0, ceiling - .013, 0, .072, .026, length);
  for (const x of [-.027, .027]) block(g, MAT.aluminium, x, ceiling - .036, 0, .018, .025, length);
  for (const z of [-length / 2, length / 2])
    rounded(g, MAT.plasticGrey, 0, ceiling - .027, z, .076, .053, .022, .008);

  const trolley = new THREE.Group();
  rounded(trolley, MAT.plasticGrey, 0, ceiling - .053, 0, .054, .048, .105, .012);
  for (const z of [-.036, .036]) cylinder(trolley, brushed, 0, ceiling - .035, z, .015, .043, 'x', 16);
  const hooks = 2.32, collar = 2.61, grip = 2.15, top = ceiling - .077;
  cylinder(trolley, brushed, 0, (top + collar) / 2, 0, .019, top - collar);
  cylinder(trolley, MAT.chrome, 0, (collar + grip) / 2, 0, .013, collar - grip);
  cylinder(trolley, MAT.plasticGrey, 0, collar, 0, .028, .070);
  cylinder(trolley, MAT.plasticDark, 0, grip, 0, .023, .075);
  const reach = .16;
  for (let i = 0; i < 4; i++) hook(trolley, i * Math.PI / 2, hooks, reach);
  if (bag) hangBag(trolley, reach - .025, hooks - .095);
  g.add(component(trolley, '输液轨滑车与伸缩四钩架', 'ivTrackTrolley'));
  return finishEquipment(g);
}
