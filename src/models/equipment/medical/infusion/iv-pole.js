import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { component, finishEquipment } from '../../../../render/geometry/finish-model.js';
import { cylinder, link, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { reusableModel } from '../../../../render/resources.js';
import { paleMint, brushed, softApricot } from '../../../furniture/seating/infusion-chair.js';
import { hook, hangBag, clearTube } from './iv-bag.js';

export function ivPole({ pediatric = false, mounted = false, bag = true } = {}) {
  return reusableModel(`iv-pole:${pediatric}:${mounted}:${bag}`, () => buildIvPole({ pediatric, mounted, bag }));
}

function buildIvPole({ pediatric, mounted, bag }) {
  const g = new THREE.Group(), height = pediatric ? 1.64 : 1.93;
  g.name = pediatric ? '儿童输液架 · 四钩' : '可调输液架 · 四钩';
  g.userData.ivStand = { pediatric, mounted, hooks: 4, height };
  const foot = pediatric ? paleMint : MAT.plasticGrey;
  if (!mounted) {
    cylinder(g, foot, 0, .14, 0, .072, .17);
    for (let j = 0; j < 5; j++) {
      const a = j * Math.PI * 2 / 5, x = Math.cos(a) * .245, z = Math.sin(a) * .245;
      tube(g, [[0,.135,0],[x*.42,.105,z*.42],[x,.075,z]], .021, brushed);
      link(g, [x, .055, z], [x, .105, z], .02, .02, MAT.chrome);
      component(cylinder(g, MAT.rubber, x, .038, z, .038, .028, 'x', 12), '输液架脚轮', 'ivCaster');
      rounded(g, MAT.plasticGrey, x, .068, z, .065, .038, .05, .012);
      if (j === 0 || j === 2) rounded(g, foot, x + .022, .09, z, .06, .016, .036, .006);
    }
  } else {
    for (const y of [.25, .55]) {
      cylinder(g, MAT.aluminium, 0, y, 0, .026, .075);
      link(g, [0, y, 0], [0, y, .19], .025, .035, MAT.steel);
    }
  }
  cylinder(g, brushed, 0, .68, 0, .017, 1.12);
  cylinder(g, brushed, 0, (1.12 + height) / 2, 0, .012, height - 1.12);
  cylinder(g, foot, 0, 1.11, 0, .028, .075);
  rounded(g, foot, .034, 1.11, 0, .038, .028, .028, .009);
  // Four separate return hooks are modelled as bent metal tubes.
  const reach = .19;
  for (let j = 0; j < 4; j++) hook(g, j * Math.PI / 2, height, reach);
  cylinder(g, foot, 0, height + .008, 0, .023, .027);
  if (pediatric) {
    cylinder(g, paleMint, 0, .69, 0, .039, .30);
    rounded(g, softApricot, 0, .87, 0, .075, .045, .075, .018);
  }
  if (bag) {
    // The hanging loop crosses the hook's lower return, and the bag hangs
    // directly below it. The tube reaches a capped connector beside the arm.
    const x = reach - .025, hanger = height - .095;
    hangBag(g, x, hanger);
    tube(g, [[x, hanger - .44, 0], [x + .035, hanger - .58, .025],
      [x + .03, .73, .06], [x + .03, .62, .15]], .0035, clearTube);
    cylinder(g, MAT.plasticWhite, x + .03, .62, .15, .008, .026);
    rounded(g, foot, x + .028, .96, .045, .025, .065, .022, .007);
  }
  return finishEquipment(g);
}
