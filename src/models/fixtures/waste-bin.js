import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MAT } from '../../render/materials/palette.js';
import { rounded, cylinder } from '../../render/geometry/component-primitives.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { put } from '../../render/geometry/model-parts.js';
import { reusableModel } from '../../render/resources.js';
import { wasteBinLabel } from '../../render/screens/waste-bin-label.js';

export const WASTE_BIN_SIZE = [.32, .34];
export const WASTE_BIN_PAIR_SIZE = [.72, .34];

function pedalBin(medical) {
  return reusableModel(`pedal-waste-bin:${medical}`, () => {
    const group = new THREE.Group();
    const material = medical ? MAT.yellow : MAT.plasticDark;
    group.name = medical ? '黄色医疗废物桶' : '灰色生活垃圾桶';

    // Moulded plastic narrows towards the base; retain the original 54 cm
    // overall height and keep the pedal inside the 34 cm placement depth.
    const height = .448, bottom = .039, depth = .29, taper = .13 / height;
    const geometry = new RoundedBoxGeometry(.30, height, depth, 2, .023);
    const { position, normal } = geometry.attributes;
    const vertexNormal = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i);
      const scale = 1 - taper * (height / 2 - position.getY(i));
      position.setX(i, x * scale);
      position.setZ(i, z * scale);
      // Tilt the rounded-box normals with the taper to keep the moulded corners smooth.
      vertexNormal.fromBufferAttribute(normal, i);
      vertexNormal.y = scale * vertexNormal.y - taper * (x * vertexNormal.x + z * vertexNormal.z);
      vertexNormal.normalize();
      normal.setXYZ(i, vertexNormal.x, vertexNormal.y, vertexNormal.z);
    }
    const body = put(group, new THREE.Mesh(geometry, material), 0, bottom + height / 2, 0);
    body.name = '圆角收分桶身';
    body.userData.keepSeparate = true;

    rounded(group, MAT.rubber, 0, .030, 0, .264, .028, .246, .009);
    for (const x of [-.100, .100]) for (const z of [-.084, .084])
      rounded(group, MAT.rubber, x, .009, z, .034, .018, .040, .005, 1);

    // The rim covers the bucket's top, with its upper face 4 mm above it.
    // Separate rim, sealing seam and shallow crowned lid, with a finger lip
    // on the front and a real transverse hinge at the rear.
    rounded(group, material, 0, .484, 0, .306, .014, .296, .005);
    rounded(group, MAT.rubber, 0, .493, 0, .304, .004, .294, .001, 1);
    const lid = new THREE.Group();
    lid.name = '独立桶盖与前沿抠手';
    rounded(lid, material, 0, .516, -.004, .320, .042, .308, .012);
    rounded(lid, material, 0, .536, -.008, .282, .008, .266, .003);
    rounded(lid, MAT.rubber, 0, .507, .150, .100, .008, .003, .001, 1);
    rounded(lid, material, 0, .517, .150, .116, .009, .014, .003);
    group.add(finishEquipment(lid));
    for (const x of [-.092, .092]) {
      rounded(group, material, x, .487, -.143, .036, .044, .026, .005, 1);
      cylinder(group, material, x, .505, -.145, .012, .044, 'x', 12);
    }
    cylinder(group, MAT.aluminium, 0, .505, -.145, .005, .234, 'x', 12);
    rounded(group, MAT.darkMetal, 0, .269, -.135, .014, .424, .010, .003, 1);

    // The inset housing and raised treads give the foot lever depth.
    rounded(group, MAT.rubber, 0, .064, .125, .154, .061, .022, .010);
    const pedal = new THREE.Group();
    pedal.name = '防滑脚踏';
    pedal.position.set(0, .049, .140);
    pedal.rotation.x = .10;
    rounded(pedal, MAT.darkMetal, 0, 0, 0, .132, .014, .052, .005);
    rounded(pedal, MAT.rubber, 0, .008, 0, .116, .006, .042, .002, 1);
    for (const z of [-.015, -.0075, 0, .0075, .015])
      rounded(pedal, MAT.plasticGrey, 0, .012, z, .104, .002, .0025, .0006, 1);
    group.add(finishEquipment(pedal));

    const ink = new THREE.MeshStandardMaterial({ map: wasteBinLabel(medical), roughness: .68 });
    const labelY = .326;
    const labelZ = depth / 2 * (1 - taper * (bottom + height - labelY)) + .001;
    const label = put(group, new THREE.Mesh(new THREE.PlaneGeometry(.178, .148), ink), 0, labelY, labelZ);
    label.name = '垃圾分类标识';
    label.rotation.x = Math.atan(depth / 2 * taper);

    finishEquipment(group);
    group.traverse(mesh => {
      if (!mesh.isMesh) return;
      mesh.castShadow = mesh !== label;
      mesh.receiveShadow = true;
    });
    return group;
  });
}

export const medicalWasteBin = () => pedalBin(true);
export const generalWasteBin = () => pedalBin(false);

export function binPair() {
  const group = new THREE.Group();
  group.name = '分类脚踏垃圾桶组';
  put(group, medicalWasteBin(), -.2, 0, 0);
  put(group, generalWasteBin(), .2, 0, 0);
  return group;
}
