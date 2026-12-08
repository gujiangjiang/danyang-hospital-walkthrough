import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { canvasTex } from '../../../render/materials/canvas-texture.js';
import { cushion } from '../../../render/geometry/model-parts.js';
import { cylinder, link, rounded, tube } from '../../../render/geometry/component-primitives.js';
import { batch } from '../../../render/geometry/batch.js';
import { reusableModel } from '../../../render/resources.js';

let weave;

function meshFabric(color) {
  weave ??= canvasTex(32, 32, (ctx, w, h) => {
    ctx.fillStyle = '#d2d2d2';
    ctx.fillRect(0, 0, w * .23, h);
    ctx.fillStyle = '#f0f0f0';
    ctx.fillRect(0, h * .25, w, h * .45);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, h * .35, w, h * .12);
  }, { repeat: [48, 67] });
  return new THREE.MeshStandardMaterial({
    color: color.color, map: weave, roughness: .9, side: THREE.DoubleSide, alphaTest: .4, alphaToCoverage: true,
  });
}

function addBackrest(group, color) {
  // Half-width, height and depth of the frame, from the seat to the top edge.
  const edge = new THREE.CatmullRomCurve3([
    [.143, .533, -.202], [.195, .580, -.205], [.207, .687, -.233],
    [.198, .835, -.264], [.184, .977, -.288], [.160, 1.043, -.295],
  ].map(point => new THREE.Vector3(...point)));
  const sample = (u, v) => {
    const point = edge.getPoint(v);
    const crown = 1 - u * u;
    point.x *= u;
    point.y += crown * .020 * (2 * v - 1) ** 5;
    point.z += crown * (.018 + .018 * Math.sin(Math.PI * v));
    return point;
  };

  const panel = new THREE.PlaneGeometry(1, 1, 16, 24);
  const { position, uv } = panel.attributes;
  for (let i = 0; i < position.count; i++) {
    const { x, y, z } = sample(uv.getX(i) * 2 - 1, uv.getY(i));
    position.setXYZ(i, x, y, z);
  }
  panel.computeVertexNormals();
  group.add(new THREE.Mesh(panel, meshFabric(color)));

  const outline = [];
  for (let i = 0; i <= 12; i++) outline.push(sample(1, i / 12));
  for (const u of [.67, .33, 0, -.33, -.67]) outline.push(sample(u, 1));
  for (let i = 12; i >= 0; i--) outline.push(sample(-1, i / 12));
  for (const u of [-.67, -.33, 0, .33, .67]) outline.push(sample(u, 0));
  const frame = new THREE.CatmullRomCurve3(outline, true);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(frame, 72, .014, 8, true), MAT.plasticDark));

  tube(group, [[-.173, .668, -.228], [-.088, .667, -.217], [0, .660, -.205],
    [.088, .667, -.217], [.173, .668, -.228]], .013, MAT.plasticDark);
  link(group, [0, .385, -.159], [0, .568, -.206], .068, .032, MAT.darkMetal);
}

function addSwivelBase(group) {
  cylinder(group, MAT.plasticDark, 0, .126, 0, .053, .059, 'y', 20);
  cylinder(group, MAT.darkMetal, 0, .223, 0, .034, .178, 'y', 16);
  cylinder(group, MAT.chrome, 0, .345, 0, .021, .094, 'y', 16);
  cylinder(group, MAT.plasticDark, 0, .302, 0, .036, .022, 'y', 16);

  const spoke = new THREE.Shape();
  spoke.moveTo(-.037, .022);
  spoke.lineTo(.037, .022);
  spoke.lineTo(.022, .247);
  spoke.quadraticCurveTo(.019, .267, .009, .267);
  spoke.lineTo(-.009, .267);
  spoke.quadraticCurveTo(-.019, .267, -.022, .247);
  spoke.closePath();
  const beam = new THREE.ExtrudeGeometry(spoke, {
    depth: .028, bevelThickness: .003, bevelSize: .003, bevelSegments: 1, curveSegments: 4,
  });
  beam.rotateX(Math.PI / 2);
  beam.translate(0, .148, 0);
  const positions = beam.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    positions.setY(i, positions.getY(i) - positions.getZ(i) * .17);
  }
  beam.computeVertexNormals();

  for (let i = 0; i < 5; i++) {
    const leg = new THREE.Group();
    leg.rotation.y = i * Math.PI * 2 / 5;
    leg.add(new THREE.Mesh(beam, MAT.darkMetal));
    cylinder(leg, MAT.darkMetal, 0, .082, .249, .017, .036, 'y', 12);
    rounded(leg, MAT.plasticDark, 0, .052, .266, .026, .043, .052, .009);
    for (const x of [-.019, .019]) {
      cylinder(leg, MAT.rubber, x, .029, .276, .029, .016, 'x', 16);
      cylinder(leg, MAT.darkMetal, x * 1.46, .029, .276, .014, .003, 'x', 12);
    }
    group.add(leg);
  }
}

export function officeChair({ color = MAT.fabricBlue } = {}) {
  return reusableModel(`office-chair:${color.uuid}`, () => {
    const g = new THREE.Group();
    addSwivelBase(g);

    const seat = cushion(.48, .168, .46, .083, color);
    seat.position.set(0, .459, .005);
    seat.scale.y = .52;
    seat.rotation.x = -.036;
    g.add(seat);
    rounded(g, MAT.plasticDark, 0, .414, -.012, .426, .033, .415, .015);
    rounded(g, MAT.darkMetal, 0, .389, -.041, .181, .041, .21, .012);
    link(g, [.065, .381, .028], [.191, .378, .103], .014, .014, MAT.darkMetal);
    rounded(g, MAT.plasticDark, .187, .378, .108, .067, .018, .028, .006);
    addBackrest(g, color);

    for (const side of [-1, 1]) {
      const x = side * .247;
      link(g, [side * .191, .414, -.057], [x, .445, -.056], .045, .055, MAT.plasticDark);
      link(g, [x, .433, -.058], [x, .598, .006], .039, .040, MAT.plasticDark);
      link(g, [x, .552, -.010], [x, .622, .017], .025, .027, MAT.darkMetal);
      const pad = cushion(.065, .064, .246, .030, MAT.plasticDark);
      pad.position.set(x, .628, .031);
      pad.scale.y = .38;
      g.add(pad);
    }

    batch(g);
    return g;
  });
}
