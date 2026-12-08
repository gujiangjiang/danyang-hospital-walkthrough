import * as THREE from 'three';
import { MAT } from './render/materials/palette.js';
import { block } from './render/geometry/mesh-primitives.js';
import { boundaryDistanceSq, inPolygon, rectangle } from './scene/spatial/polygons.js';
import { cylinder } from './render/geometry/component-primitives.js';
import { finishEquipment } from './render/geometry/finish-model.js';
import { sign } from './models/signage/framed-sign.js';
import { footprintsOverlap } from './scene/spatial/opening-clearance.js';

const paint = new THREE.MeshStandardMaterial({ color: 0x879d9b, roughness: .65, metalness: .26 });
const insulation = new THREE.MeshStandardMaterial({ color: 0xa7aa9e, roughness: .95 });
const ledCache = new WeakMap();
const sizes = { network: [.66, .82], server: [.66, .82], ups: [.72, .76], battery: [.80, .76],
  fresh: [1.90, 1.0], exhaust: [1.16, .80], hvac: [1.42, .90], electrical: [.82, .64],
  water: [1.12, .70], gas: [1.20, .56], mechanical: [.88, .68] };

function lamp(g, x, y, z, phase, green = true) {
  const material = new THREE.MeshBasicMaterial({ color: green ? 0x74e594 : 0xe2ad49, toneMapped: false });
  const mesh = block(g, material, x, y, z, .012, .011, .009);
  mesh.userData.networkLED = { phase, green };
  mesh.userData.keepSeparate = true;
}

function vent(g, x, y, z, width, height, count = 12) {
  block(g, MAT.darkMetal, x, y, z, width, height, .018);
  for (let i = 0; i < count; i++) block(g, MAT.aluminium, x, y - height / 2 + (i + .5) * height / count,
    z + .011, width, .010, .015);
}

function rack(type) {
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

function power(type) {
  const g = new THREE.Group(), battery = type === 'battery';
  const [w, d] = sizes[type], height = battery ? 1.85 : type === 'electrical' ? 2.10 : 1.68;
  block(g, MAT.plasticGrey, 0, height / 2 + .05, 0, w, height, d);
  block(g, MAT.darkMetal, 0, .07, 0, w + .015, .14, d + .015);
  for (const x of [-w / 2 + .035, w / 2 - .035]) block(g, MAT.aluminium, x, height / 2, d / 2 + .01, .013, height - .08, .018);
  if (battery) {
    for (let i = 0; i < 5; i++) {
      const y = .32 + i * .29;
      block(g, MAT.darkMetal, 0, y, d / 2 + .011, w - .10, .012, .012);
      for (const x of [-.22, .22]) block(g, MAT.darkMetal, x, y + .09, d / 2 + .024, .12, .025, .022);
    }
  } else {
    block(g, MAT.darkMetal, -.08, height - .22, d / 2 + .015, .31, .20, .022);
    block(g, MAT.screen, -.08, height - .22, d / 2 + .03, .25, .14, .012);
    for (let i = 0; i < 3; i++) block(g, i ? MAT.ledGreen : MAT.ledBlue, .17, height - .15 - i * .047, d / 2 + .026, .020, .020, .018);
    vent(g, 0, .45, d / 2 + .021, w - .15, .35);
    if (type === 'electrical') for (let i = 0; i < 4; i++)
      block(g, MAT.darkMetal, 0, .85 + i * .16, d / 2 + .024, .38, .062, .025);
  }
  sign(g, 0, height - .46, d / 2 + .031, 0, w - .14, .13,
    battery ? '电池柜' : type === 'electrical' ? '低压配电柜' : 'UPS 不间断电源', '', { theme: 'clinical' });
  g.userData.machine = { type, front: d / 2 + .04 };
  return g;
}

function fan(g, x, y, z, radius) {
  cylinder(g, MAT.darkMetal, x, y, z, radius, .07, 'z', 28);
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI * 2 / 7;
    const blade = block(g, MAT.aluminium, x + Math.cos(a) * radius * .45,
      y + Math.sin(a) * radius * .45, z + .055, radius * .65, radius * .16, .023);
    blade.rotation.z = a + .35;
  }
  cylinder(g, MAT.steel, x, y, z + .075, radius * .18, .035, 'z');
  for (let i = -3; i <= 3; i++) block(g, MAT.darkMetal, x + i * radius / 4, y, z + .10,
    .009, Math.sqrt(radius * radius - (i * radius / 4) ** 2) * 2, .008);
}

function air(type, ceiling) {
  const g = new THREE.Group(), [w, d] = sizes[type], h = type === 'fresh' ? 1.75 : 1.50;
  for (const s of [-1, 1]) block(g, MAT.darkMetal, 0, .11, s * (d / 2 - .13), w + .06, .22, .10);
  block(g, paint, 0, h / 2 + .2, 0, w, h, d);
  const panels = type === 'fresh' ? 3 : 2;
  for (let i = 1; i < panels; i++) block(g, MAT.aluminium, -w / 2 + w * i / panels, h / 2 + .2, d / 2 + .012, .018, h - .04, .023);
  for (let i = 0; i < panels; i++) block(g, MAT.darkMetal, -w / 2 + w * (i + .85) / panels, 1.02, d / 2 + .028, .018, .15, .026);
  fan(g, w * .23, 1.05, d / 2 + .023, Math.min(.30, w * .21));
  vent(g, -w * .25, 1.05, d / 2 + .02, w * .30, .64, 15);
  const top = Math.max(h + .43, ceiling - .22), ductW = Math.min(.58, w * .40);
  block(g, insulation, 0, (h + .2 + top) / 2, 0, ductW, top - h - .2, .46);
  block(g, MAT.aluminium, 0, top - .16, 0, w * .85, .38, .48);
  for (const x of [-w * .32, w * .32]) {
    block(g, MAT.steel, x, top - .16, 0, .025, .43, .53);
    block(g, MAT.steel, x, (top + ceiling) / 2, .13, .012, Math.max(.03, ceiling - top), .012);
  }
  sign(g, -w * .20, 1.55, d / 2 + .031, 0, Math.min(.65, w * .44), .13,
    type === 'fresh' ? '新风处理机组' : type === 'exhaust' ? '排烟风机' : '空调处理机组', '', { theme: 'clinical' });
  g.userData.machine = { type, front: d / 2 + .13, ductHigh: top + .03, filterPanels: panels };
  return g;
}

function auxiliary(type) {
  const g = new THREE.Group(), [w, d] = sizes[type];
  block(g, MAT.darkMetal, 0, .015, 0, w - .04, .03, d - .04);
  block(g, MAT.plasticGrey, 0, .75, 0, w, 1.45, d);
  vent(g, 0, .64, d / 2 + .015, w - .12, .63);
  block(g, MAT.screen, -.18, 1.29, d / 2 + .02, .20, .12, .025);
  if (type === 'water' || type === 'gas') {
    for (const x of [-.30, .28]) {
      cylinder(g, MAT.steel, x, 1.52, -.10, .031, .32);
      cylinder(g, MAT.plasticWhite, x, 1.67, -.06, .07, .04, 'z');
      cylinder(g, MAT.darkMetal, x, 1.67, -.034, .052, .008, 'z');
    }
  }
  sign(g, 0, 1.12, d / 2 + .04, 0, w - .16, .14,
    type === 'water' ? '水处理设备' : type === 'gas' ? '医用气体汇流控制' : '设备控制柜', '', { theme: 'clinical' });
  g.userData.machine = { type, front: d / 2 + .05 };
  return g;
}

function typesFor(names) {
  if (names.some(n => /弱电|网络|服务器/.test(n))) return ['network', 'server'];
  if (names.includes('UPS')) return ['ups', 'battery'];
  if (names.some(n => /配电/.test(n))) return ['electrical', 'electrical'];
  if (names.some(n => /水处理/.test(n))) return ['water'];
  if (names.some(n => /汇流/.test(n))) return ['gas'];
  if (names.some(n => /新风/.test(n))) return names.some(n => /排烟/.test(n)) ? ['fresh', 'exhaust'] : ['fresh'];
  if (names.some(n => /排烟|风机/.test(n))) return ['exhaust', 'hvac'];
  if (names.some(n => /空调|^机房$/.test(n))) return ['hvac', 'electrical'];
  return ['mechanical'];
}

export function furnishEquipmentRooms(rig, floor) {
  const rooms = new Map();
  for (const r of floor.districts.filter(r => r.kind === 'plant' && r.poly)) {
    if (!rooms.has(r.poly)) rooms.set(r.poly, []);
    rooms.get(r.poly).push(r);
  }
  const windowSamples = floor.windows.flatMap(({ a, b }) => [a, b, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]]);
  const audits = [];
  for (const [poly, labels] of rooms) {
    const ring = poly[0], xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
    const left = Math.min(...xs), right = Math.max(...xs), north = Math.min(...zs), south = Math.max(...zs);
    const nearbyWindows = windowSamples.filter(([x, z]) => x > left - .14 && x < right + .14 && z > north - .14 && z < south + .14);
    rig.defer(labels.map(r => r.name).join('/'), [left, north, right, south], rig => {
    const audit = { names: labels.map(r => r.name), anchor: [labels[0].x, labels[0].z], units: [], missing: [] };
    const bays = [];
    const types = labels.some(r => r.sourceLabel === '机房' && r.name === '新风机房')
      ? ['fresh', 'electrical'] : typesFor(audit.names);
    for (const [index, type] of types.entries()) {
      const [w, d] = sizes[type], item = ['network', 'server'].includes(type) ? rack(type)
        : ['ups', 'battery', 'electrical'].includes(type) ? power(type)
        : ['fresh', 'exhaust', 'hvac'].includes(type) ? air(type, floor.ceiling) : auxiliary(type);
      item.name = `${audit.names.join('/')} · ${type} ${index + 1}`;
      const candidates = [];
      for (let x = left + .30; x <= right - .29; x += .16) for (let z = north + .30; z <= south - .29; z += .16) {
        for (const yaw of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) {
          const footprint = rectangle(x, z, w + .025, d + .025, yaw);
          if (!footprint.every(([a, b]) => inPolygon(poly, a, b))) continue;
          const frontDistance = d / 2 + .58;
          const front = [x + Math.sin(yaw) * frontDistance, z + Math.cos(yaw) * frontDistance];
          if (!inPolygon(poly, ...front) || !rig.collision.clear(...front, .40, false)) continue;
          const aisle = rectangle(...front, Math.max(.80, w), .82, yaw);
          if (bays.some(b => footprintsOverlap(footprint, b.aisle) || footprintsOverlap(aisle, b.footprint))) continue;
          const nearWindow = nearbyWindows.some(([a, b]) => inPolygon([footprint], a, b) || boundaryDistanceSq([footprint], a, b) < .14 ** 2);
          if (nearWindow) continue;
          const back = [x - Math.sin(yaw) * d / 2, z - Math.cos(yaw) * d / 2];
          const score = boundaryDistanceSq(poly, ...back) * 12 + Math.hypot(x - labels[0].x, z - labels[0].z) * .025;
          candidates.push({ x, z, yaw, footprint, aisle, front, score });
        }
      }
      candidates.sort((a, b) => a.score - b.score);
      const at = candidates.find(p => rig.place(item, p.x, p.z, p.yaw, [w, d]));
      if (!at) { audit.missing.push(type); continue; }
      bays.push(at);
      audit.units.push({ type, name: item.name, x: at.x, z: at.z, yaw: at.yaw, size: [w, d], front: at.front });
      finishEquipment(item);
    }
    audits.push(audit);
    });
  }
  rig.group.userData.equipmentRooms = audits;
}

export function updateEquipmentRooms(world, seconds) {
  if (world.detailGroups) {
    for (const group of world.detailGroups) if (group.visible) updateEquipmentRooms({ group }, seconds);
    return;
  }
  let lamps = ledCache.get(world.group);
  if (!lamps) {
    lamps = [];
    world.group.traverse(o => { if (o.userData.networkLED) lamps.push(o); });
    ledCache.set(world.group, lamps);
  }
  for (const mesh of lamps) {
    const { phase, green } = mesh.userData.networkLED;
    const on = Math.sin(seconds * 6.7 + phase) > -.25 && Math.sin(seconds * 2.3 + phase * 1.7) > -.80;
    mesh.material.color.setHex(on ? green ? 0x74e594 : 0xe2ad49 : 0x18392b);
  }
}
