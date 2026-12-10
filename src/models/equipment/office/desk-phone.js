import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { canvasTex } from '../../../render/materials/canvas-texture.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { put, box, cushion, cyl } from '../../../render/geometry/model-parts.js';
import { scrMat } from '../../../render/screens/screen-material.js';

let displayTexture, legends;

export function deskPhone({ id = '' } = {}) {
  const g = new THREE.Group(); g.name = '固定电话机'; g.userData.deskPhone = { id };
  for (const x of [-.060, .060]) for (const z of [-.064, .064])
    put(g, box(.021, .004, .021, MAT.rubber), x, .002, z);
  put(g, cushion(.158, .025, .177, .007, MAT.black), 0, .0165, 0);

  const console = new THREE.Group();
  console.rotation.x = .10;
  put(g, console, 0, .026, 0);
  put(console, cushion(.156, .018, .173, .005, MAT.plasticDark), 0, .006, 0);
  put(console, cushion(.069, .006, .043, .002, MAT.black), .029, .017, -.055);
  displayTexture ??= canvasTex(160, 80, (ctx, w, h) => {
    ctx.fillStyle = '#9cae91'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#344237'; ctx.font = '19px sans-serif'; ctx.fillText('内线', 10, 24);
    ctx.font = '35px monospace'; ctx.textAlign = 'right'; ctx.fillText('8000', 148, 64);
  });
  const display = new THREE.Mesh(new THREE.PlaneGeometry(.058, .033), scrMat(displayTexture, .12));
  display.rotation.x = -Math.PI / 2;
  put(console, display, .029, .0202, -.055);
  for (const [x, color] of [[.010, MAT.plasticGrey], [.030, MAT.plasticGrey], [.050, MAT.blueAccent]])
    put(console, cushion(.014, .004, .007, .001, color), x, .017, -.023);

  legends ??= new THREE.MeshBasicMaterial({ map: canvasTex(144, 176, (ctx, w, h) => {
    ctx.fillStyle = '#26343a'; ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    [...'123456789*0#'].forEach((key, i) => ctx.fillText(key, w / 3 * (i % 3 + .5), h / 4 * (Math.floor(i / 3) + .5)));
  }), alphaTest: .45 });
  for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++)
    put(console, cushion(.016, .005, .014, .0016, MAT.plasticGrey), .029 + (col - 1) * .020, .0175, .006 + row * .019);
  const keyLabels = new THREE.Mesh(new THREE.PlaneGeometry(.060, .076), legends);
  keyLabels.rotation.x = -Math.PI / 2;
  put(console, keyLabels, .029, .0203, .0345);

  // The receiver rests in two cradles; the coiled lead stays inside the base footprint.
  for (const z of [-.065, .064]) {
    put(console, cushion(.047, .012, .049, .005, MAT.black), -.045, .016, z);
    put(console, cushion(.047, .027, .050, .011, MAT.plasticDark), -.045, .0315, z);
  }
  put(console, cushion(.031, .016, .116, .007, MAT.plasticDark), -.044, .041, -.001);
  const coil = Array.from({ length: 61 }, (_, i) => {
    const phase = i / 60 * Math.PI * 18;
    return new THREE.Vector3(-.073 + .004 * Math.cos(phase), .015 + .004 * Math.sin(phase), .015 + .058 * i / 60);
  });
  put(console, new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 65, .0015, 6), MAT.rubber), 0, 0, 0);
  put(console, cushion(.012, .008, .014, .002, MAT.rubber), -.067, .018, .075);
  return finishEquipment(g);
}
