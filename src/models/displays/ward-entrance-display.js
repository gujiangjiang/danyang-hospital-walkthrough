import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { rounded } from '../../render/geometry/component-primitives.js';
import { screenMaterial } from '../../render/screens/ward-entrance.js';

const width = .46, height = .82;

export function roomDisplay(spec) {
  const root = new THREE.Group(); root.name = `${spec.title} · 门口护理信息屏`;
  const scale = (spec.width ?? width) / width;
  root.scale.setScalar(scale);
  root.userData.fixtureMount = 'wall';
  root.userData.wardEntranceDisplay = { id: spec.id, room: spec.room, title: spec.title, door: spec.door,
    numbers: spec.beds.map(bed => bed.number), width: width * scale, height: height * scale, wall: spec.mount.wall };
  rounded(root, MAT.aluminium, 0, 0, .030, width, height, .060, .024);
  rounded(root, MAT.plasticWhite, 0, 0, .033, width - .012, height - .012, .058, .022);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(.414, .754), screenMaterial(spec));
  screen.position.z = .064; screen.userData.wardEntranceScreen = true; screen.userData.keepSeparate = true;
  root.add(screen);
  block(root, MAT.ledGreen, .182, -.394, .063, .018, .004, .003);
  return finishEquipment(root);
}
