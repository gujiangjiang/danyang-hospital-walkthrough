import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { sign } from '../../../signage/framed-sign.js';
import { vent } from '../shared/vent.js';

function lamp(g, x, y, z, phase, green = true) {
  const material = new THREE.MeshBasicMaterial({ color: green ? 0x74e594 : 0xe2ad49, toneMapped: false });
  const mesh = block(g, material, x, y, z, .012, .011, .009);
  mesh.userData.networkLED = { phase, green };
  mesh.userData.keepSeparate = true;
}

export function rack(type) {
  const g = new THREE.Group(), server = type === 'server';
  block(g, MAT.darkMetal, 0, .11, 0, .66, .22, .82);
  for (const s of [-1, 1]) {
    block(g, MAT.darkMetal, s * .307, 1.11, 0, .045, 2.06, .81);
    block(g, MAT.darkMetal, 0, 1.11, s * .389, .61, 2.06, .025);
  }
  block(g, MAT.darkMetal, 0, 2.15, 0, .66, .06, .82);
  // Open equipment face exposes genuine rack rails, patch cords and units.
  for (const s of [-1, 1]) for (let i = 0; i < 26; i++)
    block(g, MAT.steel, s * .262, .28 + i * .066, .421, .018, .012, .008);
  for (let row = 0; row < (server ? 8 : 6); row++) {
    const y = .40 + row * .205;
    block(g, MAT.plasticGrey, 0, y, .02, .49, .145, .72);
    block(g, MAT.darkMetal, 0, y, .39, .49, .14, .035);
    if (server) {
      for (let i = 0; i < 5; i++) block(g, MAT.steel, -.16 + i * .064, y, .414, .051, .084, .014);
      lamp(g, .183, y + .022, .424, row * .7);
      lamp(g, .213, y + .022, .424, row * .7 + 1.2, false);
    } else {
      for (let i = 0; i < 8; i++) {
        const x = -.198 + i * .056;
        block(g, MAT.aluminium, x, y, .414, .039, .030, .012);
        block(g, MAT.darkMetal, x, y, .423, .025, .019, .012);
        lamp(g, x, y + .035, .429, i * .37 + row * 1.1);
        if (i % 2 === 0) {
          const cable = new THREE.CatmullRomCurve3([
            new THREE.Vector3(x, y, .438), new THREE.Vector3(x + .024, y - .075, .488),
            new THREE.Vector3(.245, y - .12, .43), new THREE.Vector3(.25, .23, .20),
          ]);
          const mesh = new THREE.Mesh(new THREE.TubeGeometry(cable, 12, .004, 5), row % 2 ? MAT.blueAccent : MAT.blanket);
          g.add(mesh);
        }
      }
    }
  }
  vent(g, 0, 1.95, .424, .48, .17, 7);
  sign(g, 0, 2.065, .431, 0, .43, .09, server ? '服务器机柜' : '网络配线柜', '', { theme: 'clinical' });
  g.userData.machine = { type, front: .49, cablePorts: server ? 0 : 48 };
  return g;
}
