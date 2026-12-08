import * as THREE from 'three';
import { finish } from '../../render/materials/finishes.js';
import { rectangle } from '../../scene/spatial/polygons.js';
import { verticalFace } from '../../render/geometry/mesh-primitives.js';
import { MAT } from '../../render/materials/palette.js';
import { fittingOutline } from '../ceiling/fitting-outline.js';
import { ceilingSurface } from '../../render/geometry/ceiling-surface.js';

const grilleInterior = new THREE.MeshStandardMaterial({ color: 0x434b4b, roughness: .94 });

export function recessedGrille(group, item, y) {
  const { kind, x, z, w, d, yaw } = item;
  const face = (ring, offset, material) => ceilingSurface(group, ring, y + offset, material);
  const rim = kind === 'hepa' ? .026 : .018;
  const aperture = fittingOutline(item, rim);
  face([fittingOutline(item), aperture], 0, finish.fixture);
  for (const [i, a] of aperture.entries()) {
    verticalFace(group, finish.fixture, a, aperture[(i + 1) % aperture.length], y, y, y + .026, y + .026);
  }
  face([aperture], .026, grilleInterior);

  if (kind === 'supply') {
    // Concentric discharge vanes over a real dark recess.
    const step = Math.min(w, d) / 12;
    for (let i = 1; i <= 3; i++) {
      const inset = rim + (i - 1) * (step + .010) + .008;
      face([fittingOutline(item, inset), fittingOutline(item, inset + step)], .004 + i * .003, finish.fixture);
    }
    face([fittingOutline(item, rim + .03 + step * 3 + .012)], .017, finish.fixture);
    return;
  }

  const count = kind === 'hepa' ? Math.round(d / .043) : kind === 'fresh' ? Math.round(d / .027) : Math.round(d / .042);
  const clearDepth = d - 2 * rim, pitch = clearDepth / count;
  const width = w - 2 * rim - .012;
  for (let i = 0; i < count; i++) {
    const shift = (i + .5) * pitch - clearDepth / 2;
    face([rectangle(x + Math.sin(yaw) * shift, z + Math.cos(yaw) * shift,
      width, pitch * (kind === 'hepa' ? .79 : .64), yaw)], .006, kind === 'fresh' ? MAT.aluminium : finish.fixture);
  }
}
