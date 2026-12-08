import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { foliage, GOLDEN_ANGLE, growthDirection, plantVariation, stem } from '../landscaping/foliage.js';

export function plant({ s = 1, seed = 37 } = {}) {
  const group = new THREE.Group();
  group.name = '落地盆栽';
  const profile = [[0, 0], [.157, 0], [.175, .016], [.180, .050], [.226, .373],
    [.238, .390], [.237, .410], [.229, .422], [.218, .421], [.210, .408],
    [.205, .374], [.150, .055], [0, .055]];
  const pot = new THREE.Mesh(new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 40), MAT.plantPot);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(.205, 36), MAT.plantSoil);
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = .371;
  group.add(pot, soil);

  const p = (x, y, z) => new THREE.Vector3(x, y, z);
  const main = stem(group, [p(-.023, .348, 0), p(.034, .65, .027), p(-.043, .91, .033),
    p(.033, 1.16, -.029), p(.045, 1.32, -.026)], .020, .0038, { steps: 14 });
  const right = stem(group, [main.getPointAt(.26), p(.082, .79, .059), p(.130, 1.07, .094)], .0105, .0022);
  const left = stem(group, [main.getPointAt(.40), p(-.085, .87, -.022), p(-.141, 1.18, -.064)], .0088, .0020);

  const random = plantVariation(seed), blades = [];
  for (const [branch, count, first, size] of [[main, 12, .27, 1], [right, 7, .28, .84], [left, 7, .30, .90]]) {
    const phase = random() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const season = i / (count - 1);
      const t = THREE.MathUtils.lerp(first, .985, season);
      const direction = growthDirection(phase + GOLDEN_ANGLE * i + (random() - .5) * .51,
        -.24 + season * .38 + random() * .51);
      const joint = branch.getPointAt(t);
      const base = joint.clone().addScaledVector(direction, .037 + random() * .021);
      stem(group, [joint, base], .0039, .0019, { steps: 1, sides: 5 });
      const length = size * (.195 + random() * .074 - season * .050);
      blades.push({ base, direction, length, width: length * (.43 + random() * .15),
        roll: (random() - .5) * .65, droop: .13 + random() * .13,
        tint: season > .85 ? 2 + Math.floor(random() * 2) : Math.floor(random() * 3) });
    }
  }
  group.add(foliage(blades));
  group.scale.setScalar(s);
  return group;
}
