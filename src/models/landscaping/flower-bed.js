import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { cylinder } from '../../render/geometry/component-primitives.js';
import { foliage, GOLDEN_ANGLE, growthDirection, plantVariation, stem } from './foliage.js';

const petalsMaterial = new THREE.MeshStandardMaterial({ color: 0xf2e5cb, roughness: .76, side: THREE.DoubleSide });
const pollenMaterial = new THREE.MeshStandardMaterial({ color: 0xc2a04d, roughness: .91 });

export function flowerBed(w, d, seed) {
  const group = new THREE.Group();
  group.name = '花草';
  const random = plantVariation(seed), blades = [], petals = [];
  const columns = Math.ceil(w / .32), rows = Math.ceil(d / .29);
  for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) {
    const x = ((col + .5 + (random() - .5) * .33) / columns - .5) * w;
    const z = ((row + .5 + (random() - .5) * .33) / rows - .5) * d;
    const base = new THREE.Vector3(x, -.008, z);
    const phase = random() * Math.PI * 2;
    for (let i = 0; i < 6; i++) {
      const angle = phase + i * GOLDEN_ANGLE;
      blades.push({ base: base.clone().addScaledVector(growthDirection(angle, 0), .019 * random()),
        direction: growthDirection(angle, 1.45 + random() * 2.8), length: .098 + .12 * random(),
        width: .014 + .015 * random(), roll: (random() - .5) * .48, droop: .23 + random() * .12,
        tint: Math.floor(random() * 4) });
    }

    if ((col + row * 2 + seed) % 3 !== 0) continue;
    const head = base.clone().addScaledVector(growthDirection(phase, 0), .035).setY(.16 + random() * .095);
    const stalkAt = stem(group, [base, base.clone().lerp(head, .55).add(new THREE.Vector3(.016, 0, -.009)), head],
      .0045, .0024, { steps: 4, sides: 5 });
    const smallLeaf = growthDirection(phase + 1.7, .52);
    blades.push({ base: stalkAt(.49), direction: smallLeaf, length: .092, width: .030,
      roll: .15, droop: .15, tint: 1 });
    const radius = .010 + random() * .005;
    cylinder(group, pollenMaterial, head.x, head.y + .004, head.z, radius, .009, 'y', 12);
    for (let i = 0; i < 7; i++) {
      const angle = phase + i * Math.PI * 2 / 7;
      const direction = growthDirection(angle, .09 + .17 * random());
      petals.push({ base: head.clone().addScaledVector(direction, radius * .68), direction,
        length: .027 + random() * .011, width: .018 + random() * .007, roll: (random() - .5) * .24,
        droop: .13, tint: 0 });
    }
  }
  group.add(foliage(blades, { steps: 4, columns: 2 }));
  if (petals.length) group.add(foliage(petals, { steps: 4, columns: 2, material: petalsMaterial }));
  return group;
}
