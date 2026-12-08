import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { cylinder, tube } from '../../../../render/geometry/component-primitives.js';
import { part } from '../mark-part.js';

export function utilitySink() {
  const g = new THREE.Group();
  const basin = part(g, '污物间单独深清洗池', 'soiledBasin');
  block(basin, MAT.steel, 0, .57, 0, .53, .025, .53);
  for (const s of [-1, 1]) {
    block(basin, MAT.steel, s * .258, .70, 0, .022, .25, .54);
    block(basin, MAT.steel, 0, .70, s * .258, .54, .25, .022);
    block(basin, MAT.steel, s * .276, .84, 0, .045, .028, .60);
    block(basin, MAT.steel, 0, .84, s * .282, .56, .028, .035);
  }
  for (const x of [-.24, .24]) for (const z of [-.23, .23]) block(g, MAT.steel, x, .28, z, .032, .56, .032);
  cylinder(basin, MAT.darkMetal, 0, .584, .04, .026, .003);
  tube(basin, [[0, .55, .04], [0, .38, .04], [.12, .29, -.19], [.12, .025, -.19]], .017, MAT.plasticGrey);
  block(g, MAT.steel, 0, .98, -.30, .60, .30, .022);
  const tap = part(g, '污物清洗池独立龙头', 'soiledTap');
  tube(tap, [[0, .86, -.26], [0, 1.12, -.26], [0, 1.17, -.10], [0, 1.11, .03], [0, 1.05, .03]], .012, MAT.chrome);
  block(tap, MAT.blueAccent, .05, .91, -.26, .075, .016, .024);
  return g;
}
