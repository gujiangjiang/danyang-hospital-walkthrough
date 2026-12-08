import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MAT } from '../../render/materials/palette.js';
import { canvasTex } from '../../render/materials/canvas-texture.js';
import { batch } from '../../render/geometry/batch.js';
import { block } from '../../render/geometry/mesh-primitives.js';

const steel = () => MAT.steel;
const cylinder = (group, x, y, z, radius, height, material, segments = 18) => {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, segments), material);
  mesh.position.set(x, y, z); group.add(mesh); return mesh;
};
const soft = (group, material, x, y, z, w, h, d, radius = .018) => {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 3, h / 3, d / 3)), material);
  mesh.position.set(x, y, z); group.add(mesh); return mesh;
};
function tube(group, points, radius, material = MAT.chrome) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, radius, 8), material);
  group.add(mesh); return mesh;
}
const labels = new Map();
function label(group, text, x, y, z, w, h, dark = false) {
  const key = text + dark;
  if (!labels.has(key)) {
    const map = canvasTex(512, 160, (c, width, height) => {
      c.fillStyle = dark ? '#173a3f' : '#edf4f2'; c.fillRect(0, 0, width, height);
      c.fillStyle = dark ? '#aee8d3' : '#2d5a58'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '600 48px "PingFang SC",sans-serif'; c.fillText(text, width / 2, height / 2, width - 30);
    });
    labels.set(key, new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), labels.get(key));
  mesh.position.set(x, y, z); group.add(mesh); return mesh;
}
function component(object, kind, index = null) {
  object.name = `刷手台 · ${kind}${index === null ? '' : ' ' + (index + 1)}`;
  object.userData.scrubComponent = kind;
  if (object.isGroup) batch(object);
  object.traverse(part => { if (part.isMesh) part.userData.keepSeparate = true; });
  return object;
}

function soap(group, x, back) {
  const g = new THREE.Group(); g.position.set(x, 1.45, back + .06); group.add(g);
  soft(g, MAT.plasticWhite, 0, 0, 0, .115, .25, .10);
  soft(g, MAT.plasticGrey, 0, -.105, .027, .105, .035, .08, .009);
  block(g, MAT.blueAccent, 0, .003, .052, .035, .12, .004);
  block(g, MAT.plasticDark, 0, -.124, .025, .017, .011, .025);
  label(g, '洗手液', 0, .083, .053, .09, .030);
  return component(g, '感应皂液器');
}

function disinfectant(group, x, back) {
  const g = new THREE.Group(); g.position.set(x, 1.40, back + .08); group.add(g);
  block(g, steel(), 0, -.088, -.005, .116, .02, .13);
  block(g, steel(), 0, .008, -.060, .116, .20, .013);
  for (const y of [-.04, .045]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.054, .005, 6, 20), MAT.chrome);
    ring.rotation.x = Math.PI / 2; ring.position.y = y; g.add(ring);
  }
  soft(g, MAT.plasticWhite, 0, -.001, 0, .087, .15, .079, .012);
  label(g, '手消毒剂', 0, .002, .041, .075, .040);
  cylinder(g, 0, .087, 0, .017, .027, MAT.plasticGrey);
  block(g, MAT.plasticWhite, 0, .108, .023, .024, .018, .073);
  block(g, MAT.plasticDark, 0, .098, .058, .012, .014, .013);
  return component(g, '消毒剂瓶架');
}

// The original CAD bay count and outer dimensions remain authoritative.
// STERIS scrub-station references inform the deep welded trough, high splash
// panel, hands-free controls, timer and closed towel supply.
export function scrubStation({ width = 1.6, depth = .55, taps = 2, name = '' } = {}) {
  const g = new THREE.Group();
  g.name = `${taps}位外科刷手台`;
  g.userData.scrubStation = { width, depth, taps, basinRim: .94, basinBottom: .72 };
  const back = -depth / 2 + .022, front = depth / 2 - .022;
  const surgical = !/清洗|洗消/.test(name);
  const innerW = width - .065;
  block(g, steel(), 0, .72, -.025, innerW, .028, depth - .10);
  // The front slopes into the basin; the opening has no flat counter across it.
  const fascia = block(g, steel(), 0, .827, front - .025, innerW, .237, .024);
  fascia.rotation.x = -.19;
  for (const side of [-1, 1]) {
    block(g, steel(), side * (width / 2 - .016), .835, 0, .032, .24, depth);
    soft(g, MAT.chrome, side * (width / 2 - .018), .95, 0, .035, .018, depth, .006);
    cylinder(g, side * (width / 2 - .095), .398, back + .065, .024, .65, MAT.steel);
    cylinder(g, side * (width / 2 - .095), .044, back + .065, .037, .088, MAT.plasticGrey);
  }
  block(g, steel(), 0, .95, front, innerW, .024, .043);
  block(g, steel(), 0, .575, front - .052, innerW, .29, .025);
  block(g, steel(), 0, .50, back + .065, width - .16, .030, .030);
  block(g, steel(), 0, 1.575, back, width, 1.75, .030);
  for (const side of [-1, 1]) block(g, MAT.aluminium, side * (width / 2 - .015), 1.66, back + .018, .023, 1.52, .018);

  for (let i = 0; i < taps; i++) {
    const bay = width / taps, x = (i - (taps - 1) / 2) * bay;
    const drain = component(cylinder(g, x, .738, -.025, .036, .006, MAT.darkMetal, 24), '排水口', i);
    for (let slot = -1; slot <= 1; slot++) block(g, MAT.chrome, x + slot * .015, drain.position.y + .004, -.025, .004, .004, .047);
    const tap = new THREE.Group(); g.add(tap);
    tube(tap, [[x, 1.02, back + .02], [x, 1.24, back + .045], [x, 1.28, back + .17], [x, 1.19, back + .24]], .016);
    const spout = cylinder(tap, x, 1.185, back + .24, .024, .036, MAT.chrome);
    block(tap, MAT.plasticDark, x, 1.165, back + .24, .023, .007, .022);
    block(tap, MAT.plasticDark, x, 1.045, back + .047, .019, .027, .008);
    component(tap, '感应龙头', i);
    soft(g, MAT.plasticGrey, x, .588, front - .031, Math.min(.29, bay * .55), .15, .042);
    label(g, '膝控', x, .588, front - .008, .10, .037);
    const offset = Math.min(.19, bay * .26);
    soap(g, x - offset, back);
    disinfectant(g, x + offset, back);
    block(g, MAT.aluminium, x, 1.88, back + .025, Math.min(.46, bay * .64), .49, .017);
    const mirror = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(.44, bay * .61), .465), MAT.mirror);
    mirror.position.set(x, 1.88, back + .035); g.add(mirror); component(mirror, '镜面', i);
  }
  const timerX = -width / 2 + .17, towelX = width / 2 - .19;
  soft(g, MAT.plasticDark, timerX, 2.27, back + .045, .26, .115, .035, .008);
  component(label(g, '03:00', timerX, 2.27, back + .065, .235, .09, true), '刷手计时器');
  const towels = new THREE.Group(); towels.position.set(towelX, 2.245, back + .080); g.add(towels);
  soft(towels, MAT.plasticWhite, 0, 0, 0, .29, .27, .13);
  block(towels, MAT.plasticDark, 0, -.111, .062, .20, .017, .008);
  block(towels, MAT.bedSheet, -.020, -.145, .069, .13, .068, .009);
  label(towels, surgical ? '无菌擦手巾' : '清洁擦拭巾', 0, .025, .068, .245, .050);
  component(towels, '封闭擦手巾盒');
  label(g, surgical ? '外科手卫生' : /检验/.test(name) ? '检验清洗' : '洗消工作区',
    0, 2.29, back + .019, Math.min(.64, width - .73), .085);
  batch(g);
  // Local batching retains the device hierarchy during the building pass.
  g.traverse(o => { if (o.isMesh) o.userData.keepSeparate = true; });
  return g;
}
