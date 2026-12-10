import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import hospitalLogoUrl from '../../assets/hospital-logo.jpg?inline';
import { put, cyl } from '../../render/geometry/model-parts.js';

let hospitalLogoTex;

export function hospitalLogo({ depth = .035 } = {}) {
  if (!hospitalLogoTex) {
    hospitalLogoTex = new THREE.TextureLoader().load(hospitalLogoUrl);
    hospitalLogoTex.colorSpace = THREE.SRGBColorSpace;
  }
  const g = new THREE.Group();
  g.name = '丹阳市人民医院院徽';
  const plate = cyl(.286, depth, MAT.aluminium, 64);
  plate.name = '院徽实体壳体';
  plate.rotation.x = Math.PI / 2;
  put(g, plate, 0, 0, 0);
  const face = new THREE.Mesh(new THREE.CircleGeometry(.263, 64), new THREE.MeshStandardMaterial({
    map: hospitalLogoTex, transparent: true, roughness: .7, metalness: .02, side: THREE.DoubleSide,
  }));
  face.position.z = depth / 2 + .0035;
  g.add(face);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.269, .009, 8, 64), MAT.chrome);
  ring.position.z = depth / 2 + .0065;
  g.add(ring);
  return g;
}
