import * as THREE from 'three';
import { finish } from '../../render/materials/finishes.js';
import { MAT } from '../../render/materials/palette.js';
import { fittingOutline } from '../ceiling/fitting-outline.js';
import { ceilingSurface } from '../../render/geometry/ceiling-surface.js';

const downlight = new THREE.MeshStandardMaterial({ color: 0xfff3df, emissive: 0xffe7c1, emissiveIntensity: 1.1, roughness: .35 });

export function recessedLight(group, item, y, taskMaterial) {
  const { kind } = item;
  const outline = fittingOutline(item);
  const lens = fittingOutline(item, kind === 'downlight' ? .017 : .013);
  ceilingSurface(group, [outline, lens], y, finish.fixture);
  ceilingSurface(group, [lens], y, kind === 'downlight' ? downlight : kind === 'task' ? taskMaterial : MAT.lightPanel);
}
