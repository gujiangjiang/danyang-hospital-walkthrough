import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { block } from '../../../render/geometry/mesh-primitives.js';
import { rounded } from '../../../render/geometry/component-primitives.js';
import { component, finishEquipment } from '../../../render/geometry/finish-model.js';
import { reusableModel } from '../../../render/resources.js';

const ticking = new THREE.MeshStandardMaterial({ color: 0xd3dedc, roughness: .96 });
const quiltCloth = new THREE.MeshStandardMaterial({ color: 0x7fa9bb, roughness: .96, side: THREE.DoubleSide });
const quiltFold = new THREE.MeshStandardMaterial({ color: 0xa3bdc7, roughness: .96, side: THREE.DoubleSide });
const quiltSeam = new THREE.MeshStandardMaterial({ color: 0x6a96a8, roughness: .98 });

function stitchedEdge(points, material, radius, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points, closed);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, points.length * 2, radius, 6, closed), material);
}

function pillow() {
  const group = new THREE.Group();
  const geometry = new THREE.SphereGeometry(1, 36, 20);
  const positions = geometry.attributes.position;
  const soften = value => Math.sign(value) * Math.abs(value) ** .62;
  for (let i = 0; i < positions.count; i++) {
    const x = soften(positions.getX(i)), z = soften(positions.getZ(i)), y = positions.getY(i);
    // Stretch the casing into a rectangle with softened corners and a flatter underside.
    positions.setXYZ(i, x * .328, y * (y < 0 ? .028 : .062) * (1 - .13 * z * z), z * .167);
  }
  geometry.computeVertexNormals();
  group.add(new THREE.Mesh(geometry, MAT.bedSheet));
  const piping = Array.from({ length: 36 }, (_, i) => {
    const angle = i / 36 * Math.PI * 2;
    return new THREE.Vector3(.328 * soften(Math.cos(angle)), 0, .167 * soften(Math.sin(angle)));
  });
  group.add(stitchedEdge(piping, ticking, .0023, true));
  group.position.set(.022, .544, -.733);
  group.rotation.y = -.07;
  return component(group, '饱满棉枕与滚边枕套', 'staffBedding');
}

function quiltPoint(across, along) {
  const x = .437 * Math.sin(across * Math.PI / 2);
  const z = -.448 + 1.382 * along + .012 * across ** 2 * Math.sin(along * 10 + across);
  const loft = .0035 * (1 - Math.cos(x * 43));
  const wrinkles = .007 * Math.sin(x * 21 + z * 9) + .004 * Math.sin(x * 36 - z * 13);
  const fold = .014 * Math.exp(-((along - .068) ** 2) / .0025);
  // Follow the mattress shoulder before letting the hem turn down its side.
  const a = Math.abs(x);
  const shoulder = .490 + Math.sqrt(Math.max(0, .041 ** 2 - Math.max(0, a - .387) ** 2));
  const bend = THREE.MathUtils.smoothstep(a, .391, .429);
  const drop = THREE.MathUtils.smoothstep(a, .426, .437) * (.030 + .008 * Math.sin(z * 17 + across));
  const y = THREE.MathUtils.lerp(.545 + loft + wrinkles + fold, shoulder, bend) - drop;
  return new THREE.Vector3(x, y, z);
}

function quilt() {
  const group = new THREE.Group(), columns = 32, foldEnd = .106;
  for (const [start, end, rows, material] of [[0, foldEnd, 6, quiltFold], [foldEnd, 1, 32, quiltCloth]]) {
    const geometry = new THREE.PlaneGeometry(1, 1, columns, rows);
    const positions = geometry.attributes.position;
    for (let row = 0; row <= rows; row++) for (let col = 0; col <= columns; col++) {
      const p = quiltPoint(col / columns * 2 - 1, THREE.MathUtils.lerp(start, end, row / rows));
      positions.setXYZ(row * (columns + 1) + col, p.x, p.y, p.z);
    }
    geometry.computeVertexNormals();
    group.add(new THREE.Mesh(geometry, material));
  }
  const samples = Array.from({ length: 25 }, (_, i) => i / 24);
  const hem = Array.from({ length: 24 }, (_, i) => i / 24);
  group.add(stitchedEdge([
    ...hem.map(t => quiltPoint(-1 + 2 * t, 0)), ...hem.map(t => quiltPoint(1, t)),
    ...hem.map(t => quiltPoint(1 - 2 * t, 1)), ...hem.map(t => quiltPoint(-1, 1 - t)),
  ], quiltSeam, .0031, true));
  for (const across of [-.45, 0, .45]) {
    const stitches = samples.map(t => quiltPoint(across, THREE.MathUtils.lerp(foldEnd, .978, t)));
    group.add(stitchedEdge(stitches, quiltSeam, .0015));
  }
  group.add(stitchedEdge(samples.map(t => quiltPoint(-1 + 2 * t, foldEnd)), quiltSeam, .0025));
  return component(group, '绗缝被与翻折被沿', 'staffBedding');
}

function buildDutyBed() {
  const rest = new THREE.Group();
  rest.name = '普通木架值班床';
  for (const x of [-.400, .400]) {
    for (const z of [-.925, .925]) {
      rounded(rest, MAT.wood, x, .212, z, .074, .389, .075, .012);
      rounded(rest, MAT.darkMetal, x, .010, z, .072, .020, .072, .006);
    }
    rounded(rest, MAT.wood, x, .348, 0, .080, .132, 1.854, .009);
    block(rest, MAT.woodDark, x * .95, .283, 0, .044, .020, 1.807);
  }
  for (const z of [-.65, -.31, .03, .37, .71]) block(rest, MAT.wood, 0, .391, z, .754, .030, .066);
  rounded(rest, MAT.wood, 0, .346, .943, .878, .139, .098, .015);
  rounded(rest, MAT.wood, 0, .527, -.976, .882, .506, .071, .018);
  rounded(rest, MAT.laminate, 0, .600, -.937, .714, .207, .016, .005);

  rounded(rest, MAT.bedSheet, 0, .456, 0, .856, .124, 1.912, .041);
  const mattressEdge = new THREE.Path();
  mattressEdge.absarc(.387, .915, .041, 0, Math.PI / 2);
  mattressEdge.absarc(-.387, .915, .041, Math.PI / 2, Math.PI);
  mattressEdge.absarc(-.387, -.915, .041, Math.PI, Math.PI * 1.5);
  mattressEdge.absarc(.387, -.915, .041, Math.PI * 1.5, Math.PI * 2);
  mattressEdge.closePath();
  const piping = mattressEdge.getSpacedPoints(144).slice(0, -1).map(p => new THREE.Vector3(p.x, .452, p.y));
  rest.add(stitchedEdge(piping, ticking, .0021, true));
  rest.add(pillow(), quilt());
  return finishEquipment(rest);
}

export function dutyBed(width = .884, length = 2.02) {
  const bed = reusableModel('staff-duty-bed', buildDutyBed);
  bed.userData.staffBed = { width, length, domestic: true };
  bed.scale.set(width / .884, 1, length / 2.02);
  return bed;
}
