import * as THREE from 'three';
import plans from './ceiling-plans.json';
import { clinicalFinish } from './clinical-shell.js';
import { finish } from './finishes.js';
import { inPolygon, polygonEdges, rectangle, surface, verticalFace } from './geometry.js';
import { MAT } from './materials.js';

export const ATRIUM_CEILING = 7.54;

const downlight = new THREE.MeshStandardMaterial({ color: 0xfff3df, emissive: 0xffe7c1, emissiveIntensity: 1.1, roughness: .35 });
const grilleInterior = new THREE.MeshStandardMaterial({ color: 0x434b4b, roughness: .94 });
const plaster = new THREE.MeshStandardMaterial({ color: 0xf6f7f5, roughness: .91 });
const crystal = new THREE.MeshPhysicalMaterial({ color: 0xe4ecec, metalness: .18, roughness: .17,
  clearcoat: 1, clearcoatRoughness: .12 });
const warmCrystal = new THREE.MeshStandardMaterial({ color: 0xffebd2, emissive: 0xffd9a7, emissiveIntensity: .53,
  metalness: .12, roughness: .21 });
const prism = new THREE.OctahedronGeometry(1);

export function ceilingFittings(zone) {
  const angle = zone.angle ?? 0;
  const c = Math.cos(angle), s = Math.sin(angle);
  return zone.fixtures.map(([kind, u, v, w, d]) => ({ kind, x: u * c - v * s, z: u * s + v * c, w, d, yaw: -angle }));
}

export function ceilingZoneAt(floorId, x, z) {
  return plans[floorId - 1]?.zones.find(zone => zone.polygons.some(polygon => inPolygon(polygon, x, z)));
}

function circle(x, z, diameter) {
  return Array.from({ length: 24 }, (_, i) => {
    const a = i * Math.PI / 12;
    return [x + diameter / 2 * Math.cos(a), z + diameter / 2 * Math.sin(a)];
  });
}

function fittingOutline({ kind, x, z, w, d, yaw }, inset = 0) {
  return kind === 'downlight' || kind === 'chandelier'
    ? circle(x, z, w - 2 * inset) : rectangle(x, z, w - 2 * inset, d - 2 * inset, yaw);
}

function ceilingSurface(group, polygon, y, material, grid, angle = 0) {
  const mesh = surface(group, polygon, y, material, grid?.[2], true);
  const geometry = mesh.geometry;
  if (grid) {
    // All faces in the same space use this origin, including cut tiles at
    // the perimeter. The rectangular fittings use the very same grid units.
    const [u, v, module] = grid, c = Math.cos(angle), s = Math.sin(angle);
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const x = uv.getX(i), z = -uv.getY(i);
      uv.setXY(i, x * c + z * s - u / module, x * s - z * c + v / module);
    }
  }
  // Keep the normal spatial batching/culling for room planes and fittings.
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const x = (min.x + max.x) / 2, z = (min.z + max.z) / 2;
  geometry.translate(-x, 0, -z);
  mesh.position.set(x, 0, z);
  return mesh;
}

function recessedGrille(group, item, y) {
  const { kind, x, z, w, d, yaw } = item;
  const face = (ring, offset, material) => ceilingSurface(group, ring, y + offset, material);
  const rim = kind === 'hepa' ? .026 : .018;
  const aperture = fittingOutline(item, rim);
  face([fittingOutline(item), aperture], 0, finish.fixture);
  for (const [i, a] of aperture.entries()) {
    verticalFace(group, finish.fixture, a, aperture[(i + 1) % aperture.length], y, y, y + .026, y + .026);
  }
  face([aperture], .026, grilleInterior);

  if (kind === 'supply') {
    // Concentric discharge vanes over a real dark recess.
    const step = Math.min(w, d) / 12;
    for (let i = 1; i <= 3; i++) {
      const inset = rim + (i - 1) * (step + .010) + .008;
      face([fittingOutline(item, inset), fittingOutline(item, inset + step)], .004 + i * .003, finish.fixture);
    }
    face([fittingOutline(item, rim + .03 + step * 3 + .012)], .017, finish.fixture);
    return;
  }

  const count = kind === 'hepa' ? Math.round(d / .043) : kind === 'fresh' ? Math.round(d / .027) : Math.round(d / .042);
  const clearDepth = d - 2 * rim, pitch = clearDepth / count;
  const width = w - 2 * rim - .012;
  for (let i = 0; i < count; i++) {
    const shift = (i + .5) * pitch - clearDepth / 2;
    face([rectangle(x + Math.sin(yaw) * shift, z + Math.cos(yaw) * shift,
      width, pitch * (kind === 'hepa' ? .79 : .64), yaw)], .006, kind === 'fresh' ? MAT.aluminium : finish.fixture);
  }
}

function chandelier(parent, x, y, z) {
  const group = new THREE.Group();
  group.name = '住院部门厅 · 水晶吊灯';
  group.position.set(x, y, z);
  parent.add(group);
  const metal = finish.brass;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(.023, .023, .89, 16), metal);
  stem.position.y = -.445;
  group.add(stem);

  // Four tiers of faceted pendants taper to an illuminated centre drop.
  for (const [radius, level, count, length] of [[1.03, -.87, 36, .33], [.79, -1.06, 28, .39],
    [.54, -1.26, 20, .40], [.29, -1.46, 12, .36]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, .018, 7, 64), metal);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = level;
    group.add(ring);
    for (let i = 0; i < count; i++) {
      const a = (i + .5) * 2 * Math.PI / count;
      const pendant = new THREE.Mesh(prism, i % 3 ? crystal : warmCrystal);
      pendant.position.set(radius * Math.cos(a), level - length / 2, radius * Math.sin(a));
      pendant.rotation.y = -a;
      pendant.scale.set(.044, length / 2, .054);
      group.add(pendant);
    }
  }
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 1.04, 8), metal);
    arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
    arm.position.set(Math.cos(a) * .51, -.87, Math.sin(a) * .51);
    group.add(arm);
  }
  const heart = new THREE.Mesh(prism, warmCrystal);
  heart.position.y = -1.66;
  heart.scale.set(.16, .25, .16);
  group.add(heart);
}

function installFitting(group, item, y, taskMaterial) {
  const { kind, x, z } = item;
  const outline = fittingOutline(item);
  if (kind === 'chandelier') {
    ceilingSurface(group, [outline], y, finish.brass);
    chandelier(group, x, y, z);
  } else if (['panel', 'task', 'downlight'].includes(kind)) {
    const lens = fittingOutline(item, kind === 'downlight' ? .017 : .013);
    ceilingSurface(group, [outline, lens], y, finish.fixture);
    ceilingSurface(group, [lens], y, kind === 'downlight' ? downlight : kind === 'task' ? taskMaterial : MAT.lightPanel);
  } else {
    recessedGrille(group, item, y);
  }
}

function buildCeilingZone(group, zone, y, material, taskMaterial) {
  const fittings = ceilingFittings(zone);
  for (const polygon of zone.polygons) {
    const holes = fittings.filter(({ x, z }) => inPolygon(polygon, x, z)).map(item => fittingOutline(item));
    ceilingSurface(group, [...polygon, ...holes], y, material, zone.grid, zone.angle);
  }
  for (const item of fittings) installFitting(group, item, y, taskMaterial);
  return fittings;
}

export function buildCeilingTray(group, polygon, low, high, material, fixtures, grid) {
  for (const [a, b] of polygonEdges(polygon)) verticalFace(group, material, a, b, low, low, high, high);
  buildCeilingZone(group, { polygons: [polygon], grid, fixtures }, low, material);
}

export function* buildFloorCeilings(group, floor, incremental) {
  const plan = plans[floor.id - 1];
  const lights = [];
  let taskPanels;
  for (const polygon of plan.infill) ceilingSurface(group, polygon, floor.ceiling, plaster);
  for (const [index, zone] of plan.zones.entries()) {
    if (incremental && index % 8 === 0) yield;
    const y = zone.kind === 'atrium' ? ATRIUM_CEILING : floor.ceiling;
    const clinical = zone.kind === 'or' || zone.kind === 'dsa';
    const material = clinical ? clinicalFinish : zone.grid ? MAT.ceiling : plaster;
    const taskMaterial = zone.kind === 'dsa' ? MAT.lightPanel.clone() : undefined;
    const fittings = buildCeilingZone(group, zone, y, material, taskMaterial);
    if (taskMaterial) taskPanels = { material: taskMaterial, baseIntensity: taskMaterial.emissiveIntensity,
      locations: fittings.filter(item => item.kind === 'task') };
    for (const { kind, x, z } of fittings) {
      if (kind === 'panel' || kind === 'downlight' || kind === 'chandelier')
        lights.push([x, y - (kind === 'chandelier' ? 1.58 : .16), z, zone]);
    }
  }
  return { lights, taskPanels };
}
