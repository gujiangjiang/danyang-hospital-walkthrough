import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { cylinder } from '../../../../render/geometry/component-primitives.js';
import { part } from '../mark-part.js';

export function paperCup(parent, x, y, z) {
  const cup = part(parent, '敞口纸杯', 'cup');
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(.034, .024, .082, 20, 1, true), MAT.bedSheet);
  shell.position.y = .041; cup.add(shell);
  cylinder(cup, MAT.bedSheet, 0, .003, 0, .024, .006);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(.034, .0025, 6, 20), MAT.bedSheet);
  lip.rotation.x = Math.PI / 2; lip.position.y = .082; cup.add(lip);
  cup.position.set(x, y, z); return cup;
}
