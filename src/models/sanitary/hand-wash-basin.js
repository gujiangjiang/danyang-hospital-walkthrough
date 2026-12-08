import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { put, box, cyl } from '../../render/geometry/model-parts.js';
import { washBowl } from './wash-bowl.js';

export function handWashBasin() {
  const g = new THREE.Group();
  g.name = '图纸圆形洗手池';
  washBowl(g, 0, .83, .017, .265);
  put(g, box(.54, .105, .09, MAT.plasticWhite), 0, .79, -.16);
  put(g, box(.56, .43, .018, MAT.corian), 0, 1.045, -.218);
  const tap = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, .85, -.15), new THREE.Vector3(0, 1.08, -.15),
    new THREE.Vector3(0, 1.12, -.025), new THREE.Vector3(0, 1.055, .027),
  ]), 20, .013, 8), MAT.chrome);
  g.add(tap);
  put(g, cyl(.026, .024, MAT.steel, 20), 0, .857, -.15);
  put(g, box(.024, .018, .009, MAT.plasticDark), 0, .90, -.133);
  // The CAD symbol is wall-mounted, but the visible drain/support must still
  // meet the finished floor. The old short stem stopped in mid-air below the
  // bowl and made some sinks look detached when viewed from the side.
  put(g, cyl(.026, .68, MAT.chrome, 12), 0, .36, -.04);
  put(g, box(.08, .03, .18, MAT.chrome), 0, .015, -.095);
  put(g, box(.078, .16, .07, MAT.plasticWhite), .208, 1.15, -.173);
  put(g, box(.043, .03, .02, MAT.plasticDark), .208, 1.086, -.132);
  put(g, box(.12, .14, .06, MAT.plasticWhite), -.195, 1.15, -.177);
  put(g, box(.08, .045, .012, MAT.bedSheet), -.195, 1.07, -.14);
  return g;
}
