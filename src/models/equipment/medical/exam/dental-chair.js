import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { put, box, cushion, cyl } from '../../../../render/geometry/model-parts.js';
import { scrMat } from '../../../../render/screens/screen-material.js';
import { washBowl } from '../../../sanitary/wash-bowl.js';
import { dentalTexture } from '../../../../render/screens/dental-chart.js';

// Rounded, tapered upholstery with a broad top and a closed underside. Each
// profile is [longitudinal position, half width, half thickness], in metres.
function dentalPad(profiles, material) {
  const vertices = [], uv = [], indices = [], sides = 24;
  for (const [row, [z, width, thickness]] of profiles.entries()) for (let i = 0; i <= sides; i++) {
    const angle = i / sides * Math.PI * 2, sin = Math.sin(angle);
    vertices.push(width * Math.cos(angle), Math.sign(sin) * Math.abs(sin) ** .65 * thickness, z);
    uv.push(i / sides, row / (profiles.length - 1));
  }
  for (let row = 0; row < profiles.length - 1; row++) for (let i = 0; i < sides; i++) {
    const a = row * (sides + 1) + i, b = a + sides + 1;
    indices.push(a, a + 1, b, a + 1, b + 1, b);
  }
  for (const end of [0, profiles.length - 1]) {
    const centre = vertices.length / 3;
    vertices.push(0, 0, profiles[end][0]);
    uv.push(.5, end / (profiles.length - 1));
    for (let i = 0; i < sides; i++) {
      const a = end * (sides + 1) + i;
      indices.push(...(end ? [centre, a, a + 1] : [centre, a + 1, a]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function dentalChair() {
  const g = new THREE.Group();
  const blue = new THREE.MeshStandardMaterial({ color: 0x103f66, roughness: .40 });
  const insert = new THREE.MeshStandardMaterial({ color: 0x195579, roughness: .46 });
  const hoseMat = new THREE.MeshStandardMaterial({ color: 0x8b969c, roughness: .60 });
  const tube = (parent, points, radius, material) => {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, radius, 8), material);
    mesh.castShadow = true; parent.add(mesh);
  };
  const link = (a, b, radius = .035, material = MAT.plasticWhite) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), delta = to.clone().sub(from);
    const mesh = cyl(radius, delta.length(), material, 16);
    mesh.position.copy(from.add(to).multiplyScalar(.5));
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    g.add(mesh);
  };
  // Low, stable plinth and a shrouded lift, rather than four chair legs.
  put(g, cushion(.69, .10, 1.15, .045, MAT.plasticGrey), 0, .075, .22);
  put(g, box(.61, .03, 1.07, MAT.rubber), 0, .015, .22);
  put(g, cushion(.64, .27, .70, .11, MAT.plasticWhite), 0, .24, .37);
  link([0, .28, .36], [0, .55, -.14], .13);
  put(g, cyl(.105, .31, MAT.steel, 20), 0, .47, -.12);
  put(g, cushion(.57, .13, .53, .05, MAT.plasticWhite), 0, .64, .02);

  const back = new THREE.Group();
  const backProfile = [[-.39, .15, .015], [-.35, .275, .055], [-.23, .33, .070],
    [.12, .285, .075], [.32, .225, .055], [.39, .16, .015]];
  put(back, dentalPad(backProfile.map(([z, w, h]) => [z, w + .018, h * .80]), MAT.plasticWhite), 0, -.075, 0);
  back.add(dentalPad(backProfile, blue));
  put(back, dentalPad([[-.29, .14, .008], [-.23, .22, .025], [.12, .19, .028], [.29, .12, .008]], insert), 0, .062, 0);
  back.rotation.x = .64;
  put(g, back, 0, .99, -.46);
  link([0, 1.21, -.76], [0, 1.32, -.88], .023, MAT.chrome);
  const head = put(g, cushion(.32, .12, .24, .052, blue), 0, 1.32, -.88);
  head.rotation.x = .60;
  put(g, dentalPad([[-.27, .18, .015], [-.22, .29, .065], [.17, .32, .070], [.29, .24, .025]], blue), 0, .745, .02);
  const leg = new THREE.Group();
  const legProfile = [[-.36, .25, .020], [-.30, .315, .065], [.21, .26, .065], [.33, .21, .048], [.38, .12, .015]];
  put(leg, dentalPad(legProfile, MAT.plasticWhite), 0, -.065, 0);
  leg.add(dentalPad(legProfile, blue));
  put(leg, dentalPad([[-.30, .17, .008], [-.23, .235, .023], [.25, .18, .022], [.32, .10, .008]], insert), 0, .057, 0);
  leg.rotation.x = .24;
  put(g, leg, 0, .65, .62);
  for (const side of [-1, 1]) {
    tube(g, [[side * .30, .66, -.20], [side * .39, .79, -.12], [side * .39, .87, .20]], .023, MAT.plasticWhite);
    tube(g, [[side * .39, .84, -.17], [side * .40, .91, -.05], [side * .39, .90, .28]], .032, MAT.plasticDark);
  }

  // Both side units share the plinth; every cantilever has a visible support.
  put(g, cushion(.80, .13, .23, .045, MAT.plasticWhite), .14, .34, -.28);
  put(g, cushion(.32, .67, .40, .065, MAT.plasticWhite), .59, .57, -.28);
  washBowl(g, .59, .94, -.28, .17);
  tube(g, [[.70, .94, -.40], [.70, 1.17, -.40], [.60, 1.19, -.37], [.58, 1.10, -.32]], .012, MAT.chrome);
  link([.59, .81, -.48], [.59, 1.91, -.48], .037);
  for (const [a, b] of [
    [[.59, 1.91, -.48], [.64, 2.12, -.65]],
    [[.64, 2.12, -.65], [.12, 2.16, -.76]],
    [[.12, 2.16, -.76], [.02, 1.88, -.59]],
  ]) {
    link(a, b, .034);
    put(g, new THREE.Mesh(new THREE.SphereGeometry(.050, 16, 10), MAT.plasticGrey), ...a);
  }
  const lamp = new THREE.Group();
  put(lamp, cushion(.38, .12, .18, .045, MAT.plasticWhite), 0, 0, 0);
  for (const side of [-1, 1]) {
    put(lamp, cushion(.125, .015, .12, .025, MAT.lightWarm), side * .088, -.064, 0);
    tube(lamp, [[side * .17, .02, 0], [side * .23, -.035, .025], [side * .21, -.11, .065]], .012, MAT.plasticGrey);
  }
  lamp.rotation.x = .38;
  put(g, lamp, .02, 1.82, -.55);
  link([.59, 1.46, -.48], [.54, 1.46, -.39], .023);
  const monitor = put(g, new THREE.Group(), .54, 1.47, -.35);
  monitor.add(cushion(.43, .30, .065, .022, MAT.plasticWhite));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(.365, .23), scrMat(dentalTexture(), .8));
  put(monitor, screen, 0, .012, .036);
  put(monitor, box(.045, .009, .005, MAT.plasticDark), 0, -.126, .035);

  link([0, .38, -.10], [-.58, .38, -.10], .048);
  link([-.58, .38, -.10], [-.58, .91, -.10], .032);
  tube(g, [[-.58, .90, -.10], [-.67, .94, -.02], [-.63, .98, .26]], .027, MAT.plasticWhite);
  put(g, cushion(.41, .09, .40, .040, MAT.plasticWhite), -.62, 1.00, .29);
  put(g, cushion(.35, .013, .31, .006, MAT.plasticGrey), -.62, 1.052, .28);
  const control = put(g, cushion(.19, .045, .085, .017, MAT.plasticWhite), -.62, .987, .51);
  control.rotation.x = .28;
  for (let i = 0; i < 4; i++) put(control, box(.026, .006, .020, i === 3 ? MAT.blueAccent : MAT.corianBlue), -.059 + i * .039, .025, 0);
  for (let i = 0; i < 4; i++) {
    const x = -.75 + i * .083;
    put(g, cushion(.055, .09, .07, .015, MAT.plasticWhite), x, .895, .47);
    const tool = put(g, cyl(.012, .16, MAT.chrome, 12), x, .955, .50);
    tool.rotation.x = -.18;
    tube(g, [[x, .88, .50], [x - .012, .28 + i * .014, .60],
      [x + .035, .23 + i * .014, .43], [x + .04, .91, .28]], .009, hoseMat);
  }
  put(g, cushion(.20, .045, .15, .018, MAT.plasticGrey), .48, .04, .49);
  put(g, box(.18, .022, .13, MAT.rubber), .48, .011, .49);
  for (const x of [.437, .523]) put(g, cushion(.071, .023, .10, .010, MAT.plasticDark), x, .072, .49);
  tube(g, [[.48, .04, .44], [.41, .035, .29], [.28, .10, .16]], .010, MAT.plasticDark);
  return g;
}
