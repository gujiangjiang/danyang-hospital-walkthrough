import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { foliage, GOLDEN_ANGLE, growthDirection, plantVariation, stem } from './foliage.js';

export function landscapeTree(seed) {
  const group = new THREE.Group();
  group.name = '景观树';
  const random = plantVariation(seed);
  const phase = random() * Math.PI * 2, height = 3.61 + random() * .19;
  const lean = growthDirection(phase + .8, 0).multiplyScalar(.025 + random() * .015);
  const trunkPoint = (fraction, offset) => lean.clone().multiplyScalar(offset).setY(height * fraction);
  const trunkAt = stem(group, [new THREE.Vector3(0, -.042, 0), trunkPoint(.27, .35), trunkPoint(.57, .83),
    trunkPoint(.78, .53), trunkPoint(1, 1.2)], .145, .012, { steps: 16, sides: 9, material: MAT.treeBark });
  for (let i = 0; i < 4; i++) {
    const outward = growthDirection(phase + i * Math.PI / 2, 0);
    stem(group, [trunkAt(.037), outward.clone().multiplyScalar(.13).setY(.042),
      outward.multiplyScalar(.25 + random() * .08).setY(-.018)], .060, .009,
      { steps: 4, sides: 6, material: MAT.treeBark });
  }

  const blades = [];
  for (let i = 0; i < 8; i++) {
    const upper = i / 7;
    const yaw = phase + GOLDEN_ANGLE * i + (random() - .5) * .42;
    const root = trunkAt(.42 + .51 * upper);
    const reach = (.87 + .32 * Math.sin(Math.PI * upper)) * (1 - .34 * upper) * (.91 + random() * .17);
    const rise = .94 - .34 * upper + random() * .12;
    const middle = root.clone().addScaledVector(growthDirection(yaw + .17, 0), reach * .46);
    const end = root.clone().addScaledVector(growthDirection(yaw, 0), reach);
    middle.y += rise * .34;
    end.y += rise;
    const branchAt = stem(group, [root, middle, end], .057 - .031 * upper, .007,
      { steps: 7, sides: 6, material: MAT.treeBark });

    for (let j = 0; j < 6; j++) {
      const joint = branchAt(.25 + j * .147);
      const angle = yaw + (j % 2 ? 1 : -1) * (.52 + random() * .69);
      const outward = growthDirection(angle, .25 + random() * .50);
      const length = (.37 + random() * .31) * (1 - .13 * upper);
      const tip = joint.clone().addScaledVector(outward, length);
      const bend = joint.clone().addScaledVector(outward, length * .48);
      bend.y -= .045 + random() * .034;
      const twigAt = stem(group, [joint, bend, tip], .012, .0028, { steps: 5, sides: 5 });
      for (let k = 0; k < 9; k++) {
        const direction = growthDirection(angle + (k % 2 ? 1 : -1) * (.43 + random() * 1.06),
          -.25 + random() * 1.03);
        const bladeLength = .19 + .154 * random() + .031 * (1 - k / 8);
        blades.push({ base: twigAt(.19 + .099 * k), direction, length: bladeLength,
          width: bladeLength * (.42 + random() * .16), roll: (random() - .5) * .93,
          droop: .12 + random() * .16, tint: Math.floor(random() * 4) });
      }
    }
  }
  group.add(foliage(blades, { steps: 4, columns: 2 }));
  return group;
}
