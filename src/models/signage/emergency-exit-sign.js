import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { drawEmergencySignFace } from '../../render/screens/emergency-sign-face.js';
import { wayfindingPrint } from './wayfinding-board.js';

function emergencyPrint(arrow) {
  const key = `emergency-exit-sign:${arrow || 'door'}`;
  return wayfindingPrint(key, 960, 320, (ctx, width, height) => {
    drawEmergencySignFace(ctx, width, height, arrow);
  });
}

// Both exit-over-door and route-arrow signs share the same illuminated panel.
export function emergencyExitSign({ arrow = null, width = .82, height = .28, doubleSided = false } = {}) {
  const group = new THREE.Group();
  block(group, MAT.ledGreen, 0, 0, 0, width, height, .024);
  const faceGeometry = new THREE.PlaneGeometry(width - .012, height - .012);
  const faceMaterial = emergencyPrint(arrow);
  for (const side of doubleSided ? [1, -1] : [1]) {
    const face = new THREE.Mesh(faceGeometry, faceMaterial);
    face.position.z = side * .013;
    face.rotation.y = side < 0 ? Math.PI : 0;
    face.userData.keepSeparate = true;
    group.add(face);
  }
  for (const side of [-1, 1]) {
    block(group, MAT.steel, side * width * .34, -height * .49, -.046, .035, .075, .12);
  }
  group.name = arrow ? `安全出口 · ${arrow}向 LED发光指示牌` : '安全出口 · LED发光指示牌';
  group.userData.wallMounted = { width, height };
  group.userData.emergencyExitSign = { width, height, arrow, doubleSided, illuminated: true };
  return group;
}
