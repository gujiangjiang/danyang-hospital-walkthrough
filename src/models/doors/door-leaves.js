import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { doorLeaf } from './leaf.js';
import { medicalPullHandles } from './medical-track.js';

export function buildDoorLeaves(node, item, design, { depth, frame, high, jambFace, medicalSize, outward, side, sliding, width }) {
  const { glazed } = design;
  const leaves = [];
  const paired = item.pair;
  const pivotSides = paired ? side : [item.medicalSlide?.direction ?? -1];
  const clearWidth = width - jambFace - .012;
  for (const s of pivotSides) {
    const share = item.split ?? .5;
    const doorWidth = medicalSize?.leafWidth ?? clearWidth * (paired ? (s < 0 ? share : 1 - share) : 1);
    const pivot = new THREE.Group();
    pivot.position.x = s * (medicalSize ? doorWidth : clearWidth) / 2;
    if (item.type === 'slide') pivot.position.z = item.medicalSlide
      ? item.medicalSlide.face * (depth / 2 + medicalSize.standoff) : depth / 2 + .032;
    node.add(pivot);
    const leafX = -s * doorWidth / 2;
    const leafWidth = medicalSize?.leafWidth ?? doorWidth - .013;
    const leafHeight = medicalSize?.leafHeight ?? high - .024;
    const text = design.lettering && paired ? (s * outward < 0 ? '抢救' : '大厅') : '';
    const leaf = doorLeaf(pivot, design, leafX, leafWidth, leafHeight, text);
    if (medicalSize) leaf.position.y = medicalSize.bottom;
    if (item.medicalSlide) {
      medicalPullHandles(leaf, leafWidth, item.medicalSlide.direction, item.medicalSlide.face);
    }
    const handleX = -s * (doorWidth - (glazed ? .038 : .105));
    if (item.type !== 'auto' && !item.medicalSlide) for (const normal of [-1, 1]) {
      if (glazed || sliding) {
        for (const y of [.90, 1.10]) block(pivot, MAT.steel, handleX, y, normal * .036, .022, .020, .041);
        block(pivot, MAT.steel, handleX, 1, normal * .056, .024, .24, .025);
      } else {
        block(pivot, frame, handleX, 1.002, normal * .026, .041, .092, .012);
        block(pivot, MAT.steel, handleX, 1.016, normal * .039, .022, .022, .031);
        // The lever turns inside the shaft's end; their two side faces need room to meet.
        block(pivot, MAT.steel, handleX + s * .046, 1.016, normal * .055, .108, .018, .021);
      }
    }
    leaves.push({ pivot, s, doorWidth, from: pivot.position.x, travel: medicalSize?.travel ?? doorWidth + .02 });
  }
  return leaves;
}
