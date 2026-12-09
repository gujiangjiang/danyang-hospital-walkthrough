import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { drawEmergencySignFace } from '../../render/screens/emergency-sign-face.js';
import { wayfindingPrint } from './wayfinding-board.js';
import { EMERGENCY_SIGN_SIZE } from './emergency-sign-dimensions.js';

const { width, height, thickness } = EMERGENCY_SIGN_SIZE;
// A 2 mm rim per edge; print at the actual face aspect ratio to keep the
// runner and arrows in proportion on the fixed 330 × 120 mm enclosure.
const faceWidth = width - .004, faceHeight = height - .004;
const faceOffset = thickness / 2 + .0005;

function emergencyPrint(arrow) {
  const key = `emergency-exit-sign:${arrow || 'door'}`;
  return wayfindingPrint(key, Math.round(faceWidth * 3000), Math.round(faceHeight * 3000), (ctx, width, height) => {
    drawEmergencySignFace(ctx, width, height, arrow);
  });
}

// Both exit-over-door and route-arrow signs share the same illuminated panel.
export function emergencyExitSign({ arrow = null, doubleSided = false } = {}) {
  const group = new THREE.Group();
  block(group, MAT.ledGreen, 0, 0, 0, width, height, thickness);
  const faceGeometry = new THREE.PlaneGeometry(faceWidth, faceHeight);
  const faceMaterial = emergencyPrint(arrow);
  for (const side of doubleSided ? [1, -1] : [1]) {
    const face = new THREE.Mesh(faceGeometry, faceMaterial);
    face.position.z = side * faceOffset;
    face.rotation.y = side < 0 ? Math.PI : 0;
    face.userData.keepSeparate = true;
    group.add(face);
  }
  group.name = arrow ? `安全出口 · ${arrow}向 LED发光指示牌` : '安全出口 · LED发光指示牌';
  group.userData.wallMounted = { width, height, thickness };
  group.userData.emergencyExitSign = { width, height, thickness, arrow, doubleSided, illuminated: true };
  return group;
}
