import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { finishEquipment } from '../../../../render/geometry/finish-model.js';
import { put, box, cushion, cyl } from '../../../../render/geometry/model-parts.js';

export function wheelchair() {
  const g = new THREE.Group();
  g.name = '轮椅';
  const halfTrack = .27, wheelRadius = .29, tire = .028;
  const rearY = wheelRadius + tire, rearZ = -.075;
  const casterRadius = .065, casterZ = .33;
  const rimRadius = wheelRadius - .019;

  put(g, cushion(.44, .06, .44, .018, MAT.fabricBlue), 0, .50, 0);
  put(g, cushion(.44, .46, .05, .016, MAT.fabricBlue), 0, .74, -.22);
  const axle = cyl(.014, halfTrack * 2, MAT.steel, 16);
  axle.name = '轮椅 · 后轮轴';
  axle.userData.keepSeparate = true;
  axle.rotation.z = Math.PI / 2;
  put(g, axle, 0, rearY, rearZ);

  for (const side of [-1, 1]) {
    const wheelX = side * halfTrack;
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius, tire, 12, 40), MAT.rubber);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(rimRadius, .009, 8, 40), MAT.aluminium);
    for (const ring of [wheel, rim]) {
      ring.rotation.y = Math.PI / 2;
      ring.castShadow = true;
      put(g, ring, wheelX, rearY, rearZ);
    }
    const hub = cyl(.033, .046, MAT.steel, 16);
    hub.rotation.z = Math.PI / 2;
    put(g, hub, wheelX, rearY, rearZ);
    // Radial spokes stay in the wheel plane; the axle ends inside the hubs.
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6;
      const spoke = cyl(.0035, rimRadius, MAT.aluminium, 6);
      spoke.rotation.x = angle;
      put(g, spoke, wheelX, rearY + Math.cos(angle) * rimRadius / 2, rearZ + Math.sin(angle) * rimRadius / 2);
    }

    const frameX = side * .22;
    put(g, box(.028, .029, .57, MAT.steel), frameX, .183, .054);
    put(g, box(.034, .17, .042, MAT.steel), frameX, .254, rearZ);
    put(g, box(.030, .30, .035, MAT.steel), frameX, .326, .185);
    put(g, box(.029, .79, .032, MAT.steel), frameX, .577, -.218);
    put(g, box(.030, .26, .027, MAT.steel), frameX, .56, -.11);
    put(g, cushion(.058, .033, .34, .010, MAT.plasticDark), frameX, .695, -.018);
    put(g, box(.038, .034, .13, MAT.rubber), frameX, .966, -.274);

    const caster = cyl(casterRadius, .042, MAT.rubber, 24);
    caster.rotation.z = Math.PI / 2;
    put(g, caster, frameX, casterRadius, casterZ);
    for (const forkSide of [-1, 1])
      put(g, box(.012, .086, .032, MAT.steel), frameX + forkSide * .027, .102, casterZ);
    put(g, box(.066, .025, .046, MAT.steel), frameX, .145, casterZ);
    put(g, box(.031, .05, .035, MAT.steel), frameX, .172, casterZ);
    put(g, cushion(.125, .025, .14, .006, MAT.plasticDark), side * .163, .178, .335);
  }
  return finishEquipment(g);
}
