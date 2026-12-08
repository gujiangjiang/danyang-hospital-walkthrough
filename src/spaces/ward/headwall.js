import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { canvasTex } from '../../render/materials/canvas-texture.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { inPolygon, polygonEdges, span } from '../../scene/spatial/polygons.js';
import { cylinder, rounded } from '../../render/geometry/component-primitives.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { patientHeadWall } from '../../scene/spatial/wall-mount.js';
import { reusableModel, WeakCache } from '../../render/resources.js';

const font = '"PingFang SC", "Microsoft YaHei", sans-serif';
const labels = new WeakCache();
const accent = new THREE.MeshStandardMaterial({ color: 0x8eb6c6, roughness: .47 });
const callOrange = new THREE.MeshStandardMaterial({ color: 0xef9e42, roughness: .43 });

function printed(key, width, height, draw) {
  if (labels.has(key)) return labels.get(key);
  const material = new THREE.MeshBasicMaterial({ map: canvasTex(width, height, draw), toneMapped: false });
  labels.set(key, material);
  return material;
}

function face(root, material, x, y, z, w, h) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.position.set(x, y, z); root.add(mesh); return mesh;
}

function outlet(root, x, label, color) {
  rounded(root, MAT.plasticWhite, x, 0, .058, .134, .166, .012, .012);
  face(root, printed('gas-' + label, 120, 56, c => {
    c.fillStyle = '#f5f7f5'; c.fillRect(0, 0, 120, 56);
    c.fillStyle = '#35535f'; c.textAlign = 'center'; c.font = `600 29px ${font}`;
    c.fillText(label, 60, 38);
  }), x, .047, .065, .104, .048);
  cylinder(root, MAT.aluminium, x, -.025, .065, .032, .004, 'z');
  cylinder(root, color, x, -.025, .067, .024, .004, 'z');
  cylinder(root, MAT.black, x, -.025, .0695, .010, .001, 'z', 12);
}

function socket(root, x) {
  rounded(root, MAT.plasticWhite, x, 0, .059, .112, .166, .010, .011);
  for (const dx of [-.020, .020]) {
    const hole = block(root, MAT.wallDark, x + dx, -.025, .065, .008, .026, .002);
    hole.rotation.z = -Math.sign(dx) * .38;
  }
  block(root, MAT.wallDark, x, .011, .065, .008, .023, .002);
}

function serviceHousing(width) {
  return reusableModel('bed-headwall-housing-' + width, () => {
    const root = new THREE.Group();
    rounded(root, MAT.aluminium, 0, 0, .027, width, .236, .054, .022);
    rounded(root, accent, 0, 0, .054, width - .032, .212, .008, .018);
    rounded(root, MAT.plasticWhite, 0, 0, .059, width - .066, .166, .009, .012);
    // Upper reading light and lower accessory rail stay within the sill band.
    rounded(root, MAT.plasticWhite, 0, .137, .033, width - .10, .039, .066, .010);
    block(root, MAT.lightWarm, 0, .119, .052, width - .20, .004, .026);
    block(root, MAT.aluminium, 0, -.100, .062, width - .07, .014, .014);
    root.userData.bedServiceBand = true;
    return finishEquipment(root);
  });
}

function servicePorts(terminal) {
  return reusableModel('bed-headwall-ports-' + terminal, () => {
    const root = new THREE.Group();
    outlet(root, -.568, 'O₂', MAT.greenAccent);
    outlet(root, -.386, 'VAC', MAT.yellow);
    outlet(root, -.204, 'AIR', MAT.blueAccent);
    for (const x of terminal ? [-.020, .118] : [-.020, .155, .330, .505]) socket(root, x);
    return finishEquipment(root);
  });
}

function bedsideTerminal(bed) {
  const root = new THREE.Group();
  root.name = `${bed.room}房${bed.number}床 · 屏幕呼叫一体机`;
  root.userData.bedsideTerminal = { room: bed.room, number: bed.number, integratedCall: true };
  // The orange physical call key belongs to the same enclosure as the screen.
  rounded(root, MAT.plasticWhite, 0, 0, .062, .410, .292, .052, .022);
  rounded(root, accent, -.187, 0, .092, .009, .235, .006, .003);
  rounded(root, MAT.black, -.036, .010, .091, .292, .215, .009, .008);
  const map = printed('bedside-' + bed.room + '-' + bed.number, 584, 410, (c, w, h) => {
    c.fillStyle = '#f2f6f9'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1866a6'; c.fillRect(0, 0, w, 49);
    c.fillStyle = '#fff'; c.font = `600 24px ${font}`; c.fillText('丹阳市人民医院 · 急诊病房', 19, 33);
    c.fillStyle = '#b4403c'; c.fillRect(15, 66, 350, 142);
    c.fillStyle = '#fff'; c.font = `700 69px ${font}`; c.fillText(bed.number, 31, 159);
    c.font = `600 42px ${font}`; c.fillText(bed.patient, 145, 157);
    c.fillStyle = '#215e89'; c.font = `600 29px ${font}`;
    c.fillText(`${bed.room}房 · ${bed.number}床`, 24, 255);
    c.font = `500 26px ${font}`; c.fillText('护理级别　Ⅱ级护理', 24, 303);
    c.fillText('责任护士　病区护理组', 24, 350);
    c.fillStyle = '#d9e8f2'; c.fillRect(383, 66, 181, 294);
    c.fillStyle = '#215e89'; c.textAlign = 'center';
    for (const [i, text] of ['住院信息', '护理服务', '健康宣教'].entries()) c.fillText(text, 473, 125 + i * 95);
    c.fillStyle = '#1866a6'; c.fillRect(0, h - 33, w, 33);
    c.fillStyle = '#fff'; c.font = `500 20px ${font}`; c.fillText('床旁护理服务', w / 2, h - 10);
  });
  const screen = face(root, map, -.036, .010, .097, .276, .194);
  screen.userData.wardBedsideScreen = true;
  cylinder(root, callOrange, .161, -.010, .095, .026, .009, 'z');
  face(root, printed('call-key', 88, 192, c => {
    c.fillStyle = '#f4f5f0'; c.fillRect(0, 0, 88, 192);
    c.fillStyle = '#c78226'; c.textAlign = 'center'; c.font = `600 32px ${font}`;
    c.fillText('呼叫', 44, 51); c.font = '32px sans-serif'; c.fillText('☎', 44, 120);
    c.fillStyle = '#42877d'; c.font = '19px sans-serif'; c.fillText('●', 44, 173);
  }), .162, .005, .101, .061, .135);
  // Restore the round orange key in front of the printed call/control strip.
  cylinder(root, callOrange, .161, -.010, .103, .023, .004, 'z');
  const icon = face(root, printed('call-icon', 80, 80, c => {
    c.fillStyle = '#ec9d43'; c.fillRect(0, 0, 80, 80);
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '50px sans-serif'; c.fillText('☎', 40, 59);
  }), .161, -.010, .106, .031, .031);
  icon.userData.wardCallButton = true;
  return finishEquipment(root);
}

export function headwallFacesWindow(floor, wall, width = 1.36) {
  return floor.windows.some(window => {
    const edge = span(window.a, window.b);
    const along = (wall.x - edge.x) * edge.dx + (wall.z - edge.z) * edge.dz;
    const normal = Math.abs((wall.x - edge.x) * -edge.dz + (wall.z - edge.z) * edge.dx);
    return normal < window.depth / 2 + .07 && Math.abs(along) < edge.length / 2 + width / 2 + .04;
  });
}

// Intersect the room at the front of the casing. Returns/columns determine
// its ends, including the parts of the head wall without a bed in front.
function lineIntervals(poly, x, z, nx, nz, tx, tz) {
  const cuts = [];
  for (const [a, b] of polygonEdges(poly)) {
    const an = (a[0] - x) * nx + (a[1] - z) * nz;
    const bn = (b[0] - x) * nx + (b[1] - z) * nz;
    if (an * bn > 0 || Math.abs(an - bn) < 1e-8) continue;
    const t = an / (an - bn);
    cuts.push((a[0] + (b[0] - a[0]) * t - x) * tx + (a[1] + (b[1] - a[1]) * t - z) * tz);
  }
  cuts.sort((a, b) => a - b);
  return cuts.flatMap((value, i) => i % 2 ? [] : [[value, cuts[i + 1]]]);
}

function wholeWallInterval(floor, run, tx, tz) {
  const room = floor.rooms.find(poly => inPolygon(poly, run.beds[0].x, run.beds[0].z));
  if (!room) throw new Error('整墙设备带缺少房间边界');
  const nx = Math.sin(run.yaw), nz = Math.cos(run.yaw);
  const roomRuns = lineIntervals(room, run.wall.x + nx * .12, run.wall.z + nz * .12, nx, nz, tx, tz);
  const solids = [...floor.walls, ...floor.columns];
  const backing = solids.flatMap(poly => lineIntervals(poly, run.wall.x - nx * .005, run.wall.z - nz * .005, nx, nz, tx, tz))
    .sort((a, b) => a[0] - b[0]);
  const continuous = [];
  for (const interval of backing) {
    const last = continuous.at(-1);
    if (last && interval[0] <= last[1] + .006) last[1] = Math.max(last[1], interval[1]);
    else continuous.push([...interval]);
  }
  const along = run.beds.map(bed => (bed.wall.x - run.wall.x) * tx + (bed.wall.z - run.wall.z) * tz);
  for (const [a, b] of roomRuns) for (const [c, d] of continuous) {
    const start = Math.max(a, c), end = Math.min(b, d);
    if (along.every(t => t - .68 >= start && t + .68 <= end)) return [start, end];
  }
  throw new Error('整墙设备带跨越房间边界或门洞');
}

// Each actual head wall has one full-length casing. Only the bed positions
// receive service modules; the rest of the same casing stays blank.
export function headwallRuns(floor, room) {
  const groups = [];
  for (const bed of room.beds) {
    const yaw = bed.headwallYaw ?? bed.yaw;
    const wall = patientHeadWall(floor, bed.x, bed.z, yaw);
    if (!Number.isFinite(wall.distance) || wall.distance > 3) throw new Error('设备带缺少床头墙：' + room.code);
    let run = groups.find(run => Math.abs(run.yaw - yaw) < .001
      && Math.abs((wall.x - run.wall.x) * Math.sin(yaw) + (wall.z - run.wall.z) * Math.cos(yaw)) < .025);
    if (!run) { run = { yaw, wall, beds: [], sideMounted: bed.headwallYaw !== undefined }; groups.push(run); }
    run.beds.push({ ...bed, wall });
  }
  return groups.map(run => {
    const tx = Math.cos(run.yaw), tz = -Math.sin(run.yaw);
    const along = run.beds.map(bed => (bed.wall.x - run.wall.x) * tx + (bed.wall.z - run.wall.z) * tz);
    const ends = wholeWallInterval(floor, run, tx, tz);
    const middle = (ends[0] + ends[1]) / 2;
    const width = ends[1] - ends[0] - .030; // 15 mm end caps clear each wall return.
    const wall = { x: run.wall.x + tx * middle, z: run.wall.z + tz * middle };
    return { room: room.code, yaw: run.yaw, wall, width, fullWall: true, belowWindow: false, sideMounted: run.sideMounted,
      beds: run.beds.map((bed, index) => ({ ...bed, along: along[index] - middle })) };
  });
}

function attachTerminal(root, bed, belowWindow) {
  const terminal = bedsideTerminal(bed); terminal.position.x = .447;
  if (belowWindow) {
    // Support every terminal on this continuous sill rail at the normal
    // viewing height. No bracket is fixed to, or runs through, the glazing.
    terminal.position.y = .60;
    const bracket = new THREE.Group();
    rounded(bracket, MAT.aluminium, .447, .30, .025, .032, .60, .032, .008);
    rounded(bracket, MAT.plasticWhite, .447, .60, .040, .32, .05, .035, .009);
    root.add(finishEquipment(bracket));
  }
  root.add(terminal);
}

function markHeadwall(root) {
  if (import.meta.env.DEV) root.traverse(mesh => {
    if (mesh.isMesh) mesh.userData.glazingFitting = root.name;
  });
  return root;
}

export function mountHeadwallRun(rig, run, { zone = 'ward', terminals = true } = {}) {
  const root = new THREE.Group(), { wall, yaw, belowWindow } = run;
  const label = zone === 'ward' ? `${run.room}房` : run.room;
  root.name = `${label} · 整墙连续床头设备带`;
  root.position.set(wall.x + Math.sin(yaw) * .042, belowWindow ? .72 : 1.32, wall.z + Math.cos(yaw) * .042);
  root.rotation.y = yaw;
  const data = root.userData.bedHeadwall = { zone, room: run.room, width: run.width,
    belowWindow, sideMounted: run.sideMounted, fullWall: run.fullWall, wall: [wall.x, wall.z], yaw, numbers: run.beds.map(bed => bed.number), beds: [] };
  root.add(serviceHousing(run.width));
  for (const bed of run.beds) {
    const item = rig.group.children.find(o => o.userData.patientBed?.room === run.room && o.userData.patientBed.number === bed.number);
    if (!item) throw new Error('连续设备带缺少对应病床：' + run.room + '-' + bed.number);
    data.beds.push({ number: bed.number, bed: [item.position.x, item.position.z] });
    const module = servicePorts(terminals); module.position.x = bed.along;
    module.name = `${label}${bed.number}床 · ${terminals ? '供气及呼叫' : '供气及电源'}模块`;
    module.userData.bedHeadwallModule = { room: run.room, number: bed.number };
    if (terminals) attachTerminal(module, bed, belowWindow);
    root.add(module);
  }
  rig.group.add(root);
  return markHeadwall(root);
}

export function mountBedHeadwall(rig, floor, x, z, yaw, { zone = 'ward', bed = null, lateral = 0 } = {}) {
  const wall = patientHeadWall(floor, x, z, yaw);
  if (!Number.isFinite(wall.distance) || wall.distance > 3) throw new Error('床头设备带缺少承托墙面');
  wall.x += Math.cos(yaw) * lateral;
  wall.z -= Math.sin(yaw) * lateral;
  const belowWindow = headwallFacesWindow(floor, wall);
  const y = belowWindow ? .72 : 1.32;
  const root = new THREE.Group();
  root.name = `${zone === 'ward' ? '病房' : zone} · ${bed ? bed.room + '房' + bed.number + '床' : '床头'}设备带`;
  root.position.set(wall.x + Math.sin(yaw) * .042, y, wall.z + Math.cos(yaw) * .042);
  root.rotation.y = yaw;
  root.userData.bedHeadwall = { zone, room: bed?.room, number: bed?.number, width: 1.36,
    belowWindow, wall: [wall.x, wall.z], bed: [x, z], lateral, yaw, terminal: Boolean(bed) };
  root.add(serviceHousing(1.36), servicePorts(Boolean(bed)));
  if (bed) attachTerminal(root, bed, belowWindow);
  rig.group.add(root);
  // Attach at the actual finished wall. Window sill masonry supports the
  // low units; neither the gas ports nor the light crosses the glazing.
  return markHeadwall(root);
}
