import * as THREE from 'three';
import { MAT, canvasTex } from './materials.js';
import { block, span } from './geometry.js';
import { cylinder, finishEquipment, rounded } from './clinical-models.js';
import { patientHeadWall } from './bed-layout.js';
import { reusableModel, WeakCache } from './resources.js';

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

function serviceBand(terminal) {
  return reusableModel('bed-headwall-' + terminal, () => {
    const root = new THREE.Group();
    rounded(root, MAT.aluminium, 0, 0, .027, 1.36, .236, .054, .022);
    rounded(root, accent, 0, 0, .054, 1.328, .212, .008, .018);
    rounded(root, MAT.plasticWhite, 0, 0, .059, 1.294, .166, .009, .012);
    // Upper reading light and lower accessory rail stay within the sill band.
    rounded(root, MAT.plasticWhite, 0, .137, .033, 1.26, .039, .066, .010);
    block(root, MAT.lightWarm, 0, .119, .052, 1.16, .004, .026);
    block(root, MAT.aluminium, 0, -.100, .062, 1.29, .014, .014);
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

export function headwallFacesWindow(floor, wall) {
  return floor.windows.some(window => {
    const edge = span(window.a, window.b);
    const along = (wall.x - edge.x) * edge.dx + (wall.z - edge.z) * edge.dz;
    const normal = Math.abs((wall.x - edge.x) * -edge.dz + (wall.z - edge.z) * edge.dx);
    return normal < window.depth / 2 + .07 && Math.abs(along) < edge.length / 2 + .72;
  });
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
  const band = serviceBand(Boolean(bed)); band.userData.bedServiceBand = true;
  root.add(band);
  if (bed) {
    const terminal = bedsideTerminal(bed); terminal.position.x = .447;
    if (belowWindow) {
      // Two east-end ward beds also face glazing. Support their terminal from
      // the sill-mounted rail, above the headboard, without fixing to glass.
      terminal.position.y = .60;
      const bracket = new THREE.Group();
      rounded(bracket, MAT.aluminium, .447, .30, .025, .032, .60, .032, .008);
      rounded(bracket, MAT.plasticWhite, .447, .60, .040, .32, .05, .035, .009);
      root.add(finishEquipment(bracket));
    }
    root.add(terminal);
  }
  rig.group.add(root);
  // Attach at the actual finished wall. Window sill masonry supports the
  // low units; neither the gas ports nor the light crosses the glazing.
  if (import.meta.env.DEV) root.traverse(mesh => {
    if (mesh.isMesh) mesh.userData.glazingFitting = root.name;
  });
  return root;
}
