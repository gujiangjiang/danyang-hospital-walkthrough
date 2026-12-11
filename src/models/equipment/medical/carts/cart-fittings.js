import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { cylinder, rounded } from '../../../../render/geometry/component-primitives.js';
import { signMaterial } from '../../../../render/screens/label-texture.js';

export function cartLabel(group, title, x, y, z, width, height, color = '#1b617b') {
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), signMaterial(title, '', {
    w: 512, h: Math.round(512 * height / width), fg: color, align: 'center', accent: color,
  }));
  face.position.set(x, y, z); group.add(face);
}

export function instrumentTray(group, x, y, z, width, depth) {
  rounded(group, MAT.steel, x, y, z, width, .014, depth, .009);
  rounded(group, MAT.plasticGrey, x, y + .008, z, width - .022, .002, depth - .022, .006);
  for (const side of [-1, 1]) {
    rounded(group, MAT.steel, x, y + .015, z + side * (depth / 2 - .006), width - .010, .020, .008, .003);
    rounded(group, MAT.steel, x + side * (width / 2 - .006), y + .015, z, .008, .020, depth - .010, .003);
  }
}

export function cartGuardRail(group) {
  // 直后横杆与两根立柱共用 z=-.197、y=.982 的连接线。
  // 用局部圆角接直段，避免整条 Catmull-Rom 曲线后鼓而脱离立柱。
  const path = new THREE.CurvePath();
  const point = p => new THREE.Vector3(...p);
  const line = (a, b) => path.add(new THREE.LineCurve3(point(a), point(b)));
  const bend = (a, corner, b) => path.add(new THREE.QuadraticBezierCurve3(point(a), point(corner), point(b)));
  line([-.290, .901, .177], [-.290, .962, .177]);
  bend([-.290, .962, .177], [-.290, .982, .177], [-.290, .982, .157]);
  line([-.290, .982, .157], [-.290, .982, -.162]);
  bend([-.290, .982, -.162], [-.290, .982, -.197], [-.255, .982, -.197]);
  line([-.255, .982, -.197], [.255, .982, -.197]);
  bend([.255, .982, -.197], [.290, .982, -.197], [.290, .982, -.162]);
  line([.290, .982, -.162], [.290, .982, .157]);
  bend([.290, .982, .157], [.290, .982, .177], [.290, .962, .177]);
  line([.290, .962, .177], [.290, .901, .177]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(path, 80, .009, 10), MAT.steel));
  for (const x of [-.150, .150]) {
    cylinder(group, MAT.steel, x, .941, -.197, .007, .082);
    cylinder(group, MAT.chrome, x, .904, -.197, .013, .008);
  }
}
