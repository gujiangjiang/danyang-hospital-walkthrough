import * as THREE from 'three';
import { MAT } from '../../../../../render/materials/palette.js';
import { block } from '../../../../../render/geometry/mesh-primitives.js';
import { component, rounded, pivot, beam, hose } from './instrument-parts.js';
import { DSA_LAYOUT } from '../../../../../spaces/surgery/dsa/layout.js';

export function gantry(ceiling) {
  const g = new THREE.Group();
  g.userData.ceilingAttachment = 'medical';
  for (const x of [-.96, -.50]) {
    component(block(g, MAT.aluminium, x, ceiling - .055, -.15, .09, .11, 3.25), 'C臂吊轨');
    block(g, MAT.plasticDark, x, ceiling - .108, -.15, .026, .008, 3.12);
    for (const z of [-1.60, 1.30]) block(g, MAT.plasticWhite, x, ceiling - .07, z, .17, .14, .12);
  }
  component(rounded(g, MAT.plasticWhite, -.73, ceiling - .18, -.50, .86, .18, .70), '吊轨滑车');
  component(pivot(g, -.73, ceiling - .325, -.50, .21, .14), '悬吊回转座');
  component(beam(g, [-.73, ceiling - .39, -.50], [-1.16, ceiling - .39, -.28], .24, .30), 'L臂上横梁');
  component(beam(g, [-1.16, ceiling - .39, -.28], [-1.16, 2.22, -.28], .25, .32), 'L臂立柱');
  component(pivot(g, -1.16, 2.22, -.28, .18, .36, 'z'), '悬吊肘关节');
  component(beam(g, [-1.16, 2.22, -.28], [-.74, 1.70, -.28], .25, .32), 'C臂承托斜臂');
  component(pivot(g, -.74, 1.70, -.20, .22, .55, 'z'), 'C臂轨道承托座');
  hose(g, [[-.73, ceiling - .30, -.65], [-1.27, ceiling - .35, -.49],
    [-1.28, 2.18, -.46], [-.88, 1.64, -.43]], .028);

  // The orbit centre shares the table's transverse centre. The previous
  // offset-circle construction placed the table at the outer tips of the C.
  const centreY = DSA_LAYOUT.orbitHeight, radius = DSA_LAYOUT.orbitRadius;
  const arcShape = (outer, inner) => {
    const shape = new THREE.Shape();
    for (let i = 0; i <= 96; i++) {
      const a = (60 + 240 * i / 96) * Math.PI / 180;
      const x = outer * Math.cos(a), y = centreY + outer * Math.sin(a);
      if (!i) shape.moveTo(x, y); else shape.lineTo(x, y);
    }
    for (let i = 96; i >= 0; i--) {
      const a = (60 + 240 * i / 96) * Math.PI / 180;
      shape.lineTo(inner * Math.cos(a), centreY + inner * Math.sin(a));
    }
    shape.closePath(); return shape;
  };
  const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(arcShape(radius + .095, radius - .095),
    { depth: .27, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 3 }), MAT.plasticWhite);
  frame.position.z = -.135; component(frame, '连续C形机架'); g.add(frame);
  for (const z of [-.154, .154]) {
    const trim = new THREE.Mesh(new THREE.ShapeGeometry(arcShape(radius + .028, radius - .028)), MAT.plasticGrey);
    trim.position.z = z;
    if (z < 0) { trim.rotation.y = Math.PI; trim.scale.x = -1; }
    g.add(trim);
  }
  const top = centreY + radius * Math.sin(Math.PI / 3), bottom = centreY - radius * Math.sin(Math.PI / 3);
  component(beam(g, [.46, top, 0], [.10, 1.78, 0], .18, .30), '探测器连接颈');
  component(beam(g, [.46, bottom, 0], [.10, .39, 0], .18, .30), '球管连接颈');
  const source = rounded(g, MAT.plasticWhite, 0, .39, 0, .45, .30, .50, .075);
  source.name = 'DSA床下X射线球管'; source.userData = { dsaBeam: 'source', keepSeparate: true };
  rounded(g, MAT.plasticGrey, 0, .55, 0, .27, .035, .28, .025);
  const detector = rounded(g, MAT.plasticWhite, 0, 1.78, 0, .59, .20, .52, .055);
  detector.name = 'DSA平板探测器'; detector.userData = { dsaBeam: 'detector', keepSeparate: true };
  component(rounded(g, MAT.plasticDark, 0, 1.674, 0, .49, .012, .43, .025), '探测器感应面');
  block(g, MAT.blueAccent, 0, 1.78, .263, .20, .035, .005);
  hose(g, [[.21, .39, -.25], [-.61, .51, -.18], [-.99, 1.15, -.17], [-.88, 1.63, -.21]], .022);
  return g;
}
