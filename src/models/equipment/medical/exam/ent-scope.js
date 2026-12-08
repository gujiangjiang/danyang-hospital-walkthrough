import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { put, box, cyl } from '../../../../render/geometry/model-parts.js';
import { scrMat } from '../../../../render/screens/screen-material.js';
import { emrTexture } from '../../../../render/screens/workstation.js';

export function entScope() {
  const g = new THREE.Group();
  put(g, box(.48, .66, .44, MAT.plasticWhite), 0, .36, 0);
  put(g, box(.39, .26, .035, MAT.plasticDark), 0, .75, .225);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(.34, .20), scrMat(emrTexture(), .9));
  screen.position.set(0, .76, .247);
  g.add(screen);
  put(g, box(.38, .04, .30, MAT.plasticGrey), 0, .84, .12);
  put(g, cyl(.025, .42, MAT.chrome, 10), 0, 1.06, -.12);
  for (const s of [-1, 1]) {
    const scope = cyl(.022, .22, MAT.darkMetal, 10);
    scope.rotation.z = Math.PI / 2;
    put(g, scope, s * .12, 1.24, -.12);
    put(g, cyl(.04, .05, MAT.plasticGrey, 12), s * .24, 1.24, -.12);
    put(g, cyl(.024, .14, MAT.chrome, 10), s * .22, .91, .05);
  }
  for (const s of [-1, 1]) for (const z of [-.16, .16]) {
    const wheel = cyl(.045, .025, MAT.rubber, 10);
    wheel.rotation.z = Math.PI / 2;
    put(g, wheel, s * .20, .05, z);
  }
  put(g, box(.14, .10, .12, MAT.plasticWhite), .30, .65, -.10);
  put(g, box(.10, .02, .10, MAT.steel), .30, .71, -.10);
  const scope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(.10, 1.245, -.115), new THREE.Vector3(.19, 1.15, .025),
    new THREE.Vector3(.16, .99, .14), new THREE.Vector3(.07, 1.015, .196),
  ]), 16, .012, 8), MAT.plasticDark);
  g.add(scope);
  return g;
}
