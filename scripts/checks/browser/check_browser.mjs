import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkColumnCladding, checkCourtyardReturns, checkCourtyardWindows, checkDoorGlass, checkDoorReveals, checkDoorRevealRendering, checkEicuGlazing, checkHallFinishes, checkNorthFireWindows, checkWallJunctions } from '../building/surfaces/check_surfaces.mjs';
import { checkAreaGateSigns, checkDirectionPlacement } from '../wayfinding/check_wayfinding.mjs';
import { checkFloorGuides, checkFloorGuideRendering } from '../wayfinding/check_routes.mjs';
import { checkClinicRoutes } from '../spaces/clinics/check_clinic_routes.mjs';
import { checkGynecologyPrivacy } from '../spaces/clinics/check_clinic_privacy.mjs';
import { checkDentalUnit } from '../spaces/clinics/check_dental_unit.mjs';
import { checkMedicalDisplays, checkMedicalDoors, checkMedicalTrackRendering } from '../building/openings/check_medical_doors.mjs';
import { checkDsaSuite, checkDsaFittings } from '../spaces/clinical/check_dsa_suite.mjs';
import { checkScrubStations } from '../spaces/clinical/check_scrub_stations.mjs';
import { checkOperatingRoom } from '../spaces/clinical/check_operating_room.mjs';
import { checkClinicalShell } from '../spaces/clinical/check_clinical_shell.mjs';
import { checkCareSpaces, checkTreatmentRooms } from '../spaces/critical-care/check_care_spaces.mjs';
import { checkComputerScreens } from '../spaces/staff/check_computer_screens.mjs';
import { checkComputerPeripherals } from '../spaces/staff/check_computer_peripherals.mjs';
import { checkOfficeDevices } from '../spaces/staff/check_office_devices.mjs';
import { checkInfusionSuite } from '../spaces/infusion/check_infusion_suite.mjs';
import { checkCriticalCare, checkRoomDirectory } from '../spaces/critical-care/check_critical_care.mjs';
import { REVIEW_VIEWS, installReviewMapProbe } from '../shared/review-viewpoints.mjs';
import { checkRoomLabels } from '../wayfinding/check_room_labels.mjs';
import { checkAllGlazing, checkExteriorGlazing, checkInteriorScreens } from '../building/openings/check_glazing_audit.mjs';
import { checkWindowAssemblies } from '../building/openings/check_window_assemblies.mjs';
import { checkInpatientCanopy, checkPharmacyAccess } from '../building/exterior/check_outdoor.mjs';
import { checkDynamicSky } from '../building/exterior/check_sky.mjs';
import { checkStairEntries, checkStairEntryRendering } from '../building/stairs/check_stair_entries.mjs';
import { checkServiceShafts } from '../spaces/service/check_service_shafts.mjs';
import { checkDutyLayouts } from '../spaces/staff/check_duty_layouts.mjs';
import { checkEquipmentRooms } from '../spaces/service/check_equipment_rooms.mjs';
import { checkUltrasoundRest } from '../spaces/clinics/check_ultrasound_rest.mjs';
import { checkRestroomSigns } from '../wayfinding/check_restroom_signs.mjs';
import { checkAccessibleIcon } from '../wayfinding/check_accessible_icon.mjs';
import { checkPrivateRestrooms } from '../spaces/sanitary/check_private_restrooms.mjs';
import { checkOffices } from '../spaces/staff/check_offices.mjs';
import { checkEicuRestroom } from '../spaces/sanitary/check_eicu_restroom.mjs';
import { checkServiceRooms } from '../spaces/service/check_service_rooms.mjs';
import { checkImagingReading } from '../spaces/staff/check_imaging_reading.mjs';

const glazingJunctions = JSON.parse(fs.readFileSync(new URL('../../../docs/building/openings/glazing/glazing-audit/retained-junctions.json', import.meta.url), 'utf8'));

function checkHangingSigns(h, THREE, includeTextures = false) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const expected = new Map();
  for (const [floor, category, titles] of [
    [1, 'direction', ['急诊方向指引', '急诊电梯 · 影像检查', '急诊药房 · 取药',
      'CT · DR · 控制室', '内科住院部 · 病员电梯', '探视门厅 · 导医']],
    [1, 'reminder', ['胸痛', '心肺', '卒中']],
    [2, 'direction', ['急诊检验 · 检验大厅', '儿童输液区 · 雾化', '输液分区指引', '急诊手术室']],
    [3, 'direction', ['急诊病房 · 护士站', '急诊留观 · 护理单元', 'EICU · 急诊重症监护', 'EICU · 医护通道']],
  ]) for (const title of titles) expected.set(floor + ':' + title, category);
  const gateIds = { 1: ['hall-clinics','hall-inpatient','hall-resuscitation','inpatient-entry','north-inpatient','imaging-east','campus-northeast','campus-northwest'],
    2: ['lift-infusion','west-infusion','surgery','lab','dsa'],
    3: ['lift-ward','eicu','eicu-preparation'] };
  for (const [floor, ids] of Object.entries(gateIds)) for (const id of ids) {
    for (const side of ['hall-clinics','north-inpatient','imaging-east','lift-infusion','lift-ward'].includes(id)
      ? ['去向','返回'] : ['去向'])
      expected.set(floor + ':区域导向 · ' + id + ' · ' + side, 'direction');
  }
  const palettes = {
    direction: { color: 'green', theme: 'wayfinding', rgb: '45,104,72' },
    reminder: { color: 'red', theme: 'emergency', rgb: '141,56,44' },
    identity: { color: 'blue', theme: 'clinical', rgb: '33,87,112' },
  };
  const counts = { green: 0, red: 0, blue: 0, centered: 0, faces: 0 };
  const inventory = [], textures = [];
  for (const b of h.built) {
    b.group.updateMatrixWorld(true);
    b.group.traverse(o => {
      const tag = o.userData.hanging;
      if (!tag) return;
      const key = b.floor.id + ':' + o.name, category = expected.get(key);
      assert(category && tag.category === category, 'Missing, duplicate or misclassified hanging sign: ' + key);
      expected.delete(key);
      const palette = palettes[category];
      assert(tag.theme === palette.theme, 'Wrong hanging-sign palette: ' + key);
      counts[palette.color]++;
      if (tag.corridor) {
        assert(Math.abs(o.position[tag.corridor.axis] - tag.corridor.middle) < .001,
          'Off-centre corridor sign: ' + key);
        counts.centered++;
      }
      // Inspect the installed front and rear, including faces moved by batching.
      for (const side of [1, -1]) {
        const from = o.localToWorld(new THREE.Vector3(0, 0, side * .08));
        const direction = new THREE.Vector3(0, 0, -side).transformDirection(o.matrixWorld);
        const hit = new THREE.Raycaster(from, direction, 0, .09).intersectObject(b.group, true)[0];
        const image = hit?.object.material.map?.image;
        assert(image?.getContext, 'Missing actual hanging-sign face: ' + key + ' / ' + side);
        const rgb = [...image.getContext('2d').getImageData(Math.floor(image.width * .08), Math.floor(image.height * .96), 1, 1).data].slice(0, 3).join(',');
        assert(rgb === palette.rgb, 'Wrong actual hanging-sign face color: ' + key + ' / ' + side);
        if (includeTextures) textures.push({ title: o.name, category, side, rgb, width: image.width, height: image.height });
        counts.faces++;
      }
      inventory.push({ floor: b.floor.id, title: o.name, category, color: palette.color });
    });
  }
  assert(expected.size === 0, 'Missing hanging signs: ' + [...expected.keys()].join(', '));
  assert(counts.green === 35 && counts.red === 3 && counts.blue === 0 && counts.centered === 12 && counts.faces === 76,
    'Wrong hanging-sign totals, back faces or corridor centring');
  return { ...counts, inventory, ...(includeTextures ? { textures } : {}) };
}

function checkClinicWorkstations(h, THREE, inPolygon, currentRoom, footprintsOverlap) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const expected = [
    ['急诊妇科', 1, ['截石位检查床', '妇科检查设备车'], '急诊妇科'],
    ['心电图室', 1, ['心电图机', '心电图检查床'], '心电图室'],
    ['急诊口腔科', 1, ['口腔综合治疗椅', '清洗台', '诊疗圆凳'], '急诊口腔科'],
    ['胸痛卒中', 1, ['检查床'], '胸痛卒中'],
    ['急诊眼科', 1, ['测光仪（焦度计）', '电脑验光仪', '裂隙灯显微镜', '眼科检查椅'], '急诊眼科'],
    ['急诊耳鼻喉科', 1, ['电子喉镜检查工作站', '耳鼻喉科检查椅'], '急诊耳鼻喉科'],
    ['清创室', 1, ['手术床', '清创小推车', '玻璃器械操作柜']],
    ['急诊创伤科', 1, ['就诊圆凳']],
    ['急诊综合科', 2, ['检查床']],
    ['超声科', 1, ['超声诊断仪', '超声检查床', '值班床'], '超声科'],
    ['急诊儿科', 2, ['检查床'], '急诊儿科'],
  ];
  let computers = 0, devices = 0, entries = 0, views = 0, screenSightlines = 0;
  for (const [name, count, fixtures, viewName] of expected) {
    const pediatric = name === '急诊儿科';
    const { floor, group, collision, doors } = h.built[pediatric ? 1 : 0];
    const prefix = `${name} · `;
    const audit = group.children.find(child => child.userData.furnitureClearance).userData.furnitureClearance;
    const main = audit.placed.filter(item => item.name === prefix + (pediatric ? '诊桌' : 'L形诊桌'));
    const returns = audit.placed.filter(item => item.name === prefix + (pediatric ? '诊桌侧台' : '诊桌回折'));
    const pcs = [], chairs = [];
    group.traverse(item => {
      if (item.name === prefix + '电脑') pcs.push(item);
      if (item.name === prefix + '工位椅') chairs.push(item);
    });
    assert(main.length === count && returns.length === count && pcs.length === count
      && audit.placed.filter(item => item.name === prefix + '工位椅').length === count
      && !audit.relocated.some(item => item.name.startsWith(prefix)), '缺少原位 L 形电脑工位：' + name);
    const furnishings = audit.placed.filter(item => item.name.startsWith(prefix));
    for (const [i, a] of furnishings.entries()) for (const b of furnishings.slice(i + 1)) {
      assert(!footprintsOverlap(a.polygon, b.polygon), '诊室家具占地重叠：' + a.name + ' / ' + b.name);
    }
    group.updateMatrixWorld(true);
    for (const pc of pcs) {
      const p = pc.getWorldPosition(new THREE.Vector3());
      const tabletop = main.find(item => inPolygon([item.polygon], p.x, p.z));
      assert(Math.abs(p.y - floor.y - .75) < .02 && tabletop,
        '电脑须实际落在诊桌上：' + name);
      const normal = pc.getWorldDirection(new THREE.Vector3());
      const chair = chairs.find(item => {
        const seat = item.getWorldPosition(new THREE.Vector3()), delta = seat.clone().sub(p);
        return Math.abs(delta.x * normal.z - delta.z * normal.x) < .015
          && delta.dot(normal) > .55 && delta.dot(normal) < 1.05
          && item.getWorldDirection(new THREE.Vector3()).dot(normal) < -.99;
      });
      assert(chair, '电脑屏幕须居中正对办公椅：' + name);
      // Measure the current model: the old hard-coded rectangle omitted the
      // right-side mousepad and its downward ray now hits the new mini host.
      const pcBounds = new THREE.Box3(), inverse = pc.matrixWorld.clone().invert();
      pc.traverse(mesh => {
        if (!mesh.isMesh) return;
        const matrix = new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld);
        const vertices = mesh.geometry.attributes.position;
        for (let i = 0; i < vertices.count; i++) pcBounds.expandByPoint(
          new THREE.Vector3().fromBufferAttribute(vertices, i).applyMatrix4(matrix));
      });
      for (const x of [pcBounds.min.x, pcBounds.max.x]) for (const z of [pcBounds.min.z, pcBounds.max.z]) {
        const corner = pc.localToWorld(new THREE.Vector3(x, 0, z));
        assert(inPolygon([tabletop.polygon], corner.x, corner.z), '电脑、键盘或鼠标超出桌面：' + name);
        const down = new THREE.Raycaster(new THREE.Vector3(corner.x, floor.y + .90, corner.z),
          new THREE.Vector3(0, -1, 0), 0, .20);
        const support = down.intersectObject(group, true).find(hit => {
          for (let node = hit.object; node; node = node.parent) if (node === pc) return false;
          return !hit.object.material.transparent;
        });
        assert(support && Math.abs(support.point.y - floor.y - .7525) < .01,
          '电脑完整占地须由实际诊桌台面承托：' + name);
      }
      const target = pc.localToWorld(new THREE.Vector3(0, .32, .016));
      const from = chair.getWorldPosition(new THREE.Vector3()); from.y = target.y;
      const ray = new THREE.Raycaster(from, target.clone().sub(from).normalize(), 0, from.distanceTo(target) + .02);
      const hit = ray.intersectObject(group, true).find(item => !item.object.material.transparent || item.object.material.opacity > .9);
      assert(hit?.object.material.emissiveMap && hit.point.distanceTo(target) < .01,
        '办公椅前方须直接看到电脑屏幕正面：' + name);
      screenSightlines++;
      computers++;
    }
    for (const label of fixtures) {
      assert(group.getObjectByName(prefix + label) && (label.includes('焦度计')
        || audit.placed.some(item => item.name === prefix + label)), '专科陈设未装入房间：' + prefix + label);
      devices++;
    }

    const ultrasound = name === '超声科';
    const door = doors.find(item => item.label === `${name} · 开门` && (ultrasound ? item.z < 8.2 : item.x > 5.95));
    assert(door, '找不到诊室走廊入口：' + name);
    const ox = ultrasound ? 0 : 1, oz = ultrasound ? -1 : 0;
    door.hold = 0; door.update(1, null, 'manual');
    door.update(.5, { x: door.x + ox * .65, z: door.z + oz * .65 }, 'auto');
    assert(door.open === 1, '诊室入口无法自动打开：' + name);
    for (let i = 0; i <= 20; i++) {
      const offset = .65 - 1.40 * i / 20;
      assert(collision.clear(door.x + ox * offset, door.z + oz * offset), '家具阻碍诊室入口：' + name);
    }
    door.hold = 0; door.update(1, null, 'manual');
    entries++;

    if (viewName) {
      const index = floor.views.findIndex(view => view.name === viewName);
      const view = floor.views[index];
      assert(view && collision.clear(view.x, view.z) && currentRoom(floor, view.x, view.z).name === name,
        '诊室观察点须在房间内的可站立处：' + name);
      h.ui.guide(floor.id);
      document.querySelectorAll('#viewList button')[index].click();
      assert(!document.getElementById('guide').open && Math.hypot(h.player.position.x - view.x, h.player.position.z - view.z) < .01,
        '诊室观察点未跳转：' + name);
      views++;
    }
  }
  return { rooms: expected.length, computers, screenSightlines, devices, entries, views };
}

function checkStaffRooms(h, THREE, currentRoom, footprintsOverlap) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  let rooms = 0, wardrobeSections = 0, signSightlines = 0;
  for (const world of h.built) for (const layout of world.floor.staffRooms) {
    const { floor, group, collision, doors } = world;
    const { name, anchor } = layout;
    const audit = group.children.find(child => child.userData.furnitureClearance).userData.furnitureClearance;
    const door = doors.find(d => d.label === `${name} · 开门`);
    const sign = group.getObjectByName(name);
    assert(door && sign?.userData.sign?.kind === 'room' && sign.position.x > door.x
      && Math.abs(sign.position.z - door.z) < .001 && Math.abs(sign.position.y - 2.50) < .001,
      '值班室门牌须正对诊室并居中安装：' + name);
    const transom = new THREE.Raycaster(new THREE.Vector3(door.x + .30, floor.y + floor.ceiling - .27, door.z),
      new THREE.Vector3(-1, 0, 0), 0, .60).intersectObject(group, true);
    assert(transom.some(hit => hit.object.userData.doorGlass === 'transom'), '值班门缺少上亮玻璃：' + name);
    const bed = group.getObjectByName(`${name} · 值班床`);
    const cabinets = [];
    group.traverse(item => { if (item.name === `${name} · 床尾衣柜`) cabinets.push(item); });
    assert(bed && audit.placed.some(item => item.name === bed.name) && cabinets.length === 1 && layout.wardrobe.length === 1,
      '值班床或床尾衣柜未完整安装：' + name);
    const foot = Math.cos(bed.rotation.y);
    const [[left, right, back, depth, bottom = 0]] = layout.wardrobe;
    const opening = floor.doors.find(item => item.room === name);
    const doorEnd = foot > 0 ? Math.max(opening.a[1], opening.b[1]) : Math.min(opening.a[1], opening.b[1]);
    assert(right - left >= 1 && depth >= .42 && bottom === 0 && cabinets[0].position.y === 0
      && (back - foot * depth - doorEnd) * foot > .25
      && !audit.relocated.some(item => item.name.startsWith(`${name} · `)),
      '每间值班室须在门洞另一端安装等深落地整柜，不能削浅或悬空避门：' + name);
    const bedFootprint = audit.placed.find(item => item.name === bed.name);
    const cabinetFootprint = audit.placed.find(item => item.name === `${name} · 床尾衣柜`);
    assert(cabinetFootprint && !footprintsOverlap(bedFootprint.polygon, cabinetFootprint.polygon),
      '值班床与整柜占地重叠：' + name);
    if (['妇产科值班室', '眼科值班室'].includes(name)) {
      const [[left, right, back, depth]] = layout.wardrobe;
      assert(cabinets.length === 1 && right - left >= 1.45 && depth >= .50 && Math.abs(back - door.z) > 2.40,
        '眼科和妇产科须在远离门洞的床尾墙设置同深整柜：' + name);
      const front = back - foot * depth;
      const near = bed.position.z + foot * 1.28;
      assert((front - near) * foot > .24 && collision.clear(bed.position.x, near), '床尾到整柜须有可站立空间：' + name);
    }
    for (const [i, cabinet] of cabinets.entries()) {
      const [, , back, depth] = layout.wardrobe[i];
      assert(Math.abs(cabinet.position.z + foot * depth / 2 - back) < .001
        && (back - bed.position.z) * foot > 1 && Math.cos(cabinet.rotation.y) * foot < -.99,
        '衣柜须贴床尾墙并朝向床：' + name);
      if (!cabinet.position.y) assert(!collision.clear(cabinet.position.x, cabinet.position.z), '落地衣柜须有碰撞');
    }
    assert(currentRoom(floor, ...anchor).name === name && collision.clear(...anchor), '值班室名称或内部净空错误：' + name);
    door.hold = 0; door.update(1, null, 'manual');
    door.update(.5, { x: door.x + .6, z: door.z }, 'auto');
    assert(door.open === 1, '值班门无法自动开启：' + name);
    for (let i = 0; i <= 20; i++) {
      assert(collision.clear(door.x + .6 - .94 * i / 20, door.z), '值班门两侧须连续可走：' + name);
    }
    door.hold = 0; door.update(1, null, 'manual');
    const index = floor.views.findIndex(view => view.name === name);
    const view = floor.views[index];
    assert(view && collision.clear(view.x, view.z), '值班室缺少可用观察点：' + name);
    h.ui.guide(floor.id);
    document.querySelectorAll('#viewList button')[index].click();
    assert(!document.getElementById('guide').open, '值班室观察点未跳转：' + name);
    h.camera.updateMatrixWorld(true);
    for (const fraction of [-.42, 0, .42]) {
      const target = sign.localToWorld(new THREE.Vector3(sign.userData.sign.width * fraction, 0, .018));
      const from = h.camera.position;
      const ray = new THREE.Raycaster(from, target.clone().sub(from).normalize(), 0, from.distanceTo(target) + .035);
      const hit = ray.intersectObject(group, true).find(item => !item.object.material.transparent || item.object.material.opacity > .6);
      const projected = target.project(h.camera);
      assert(hit?.object.parent === sign && Math.abs(projected.x) < .95 && Math.abs(projected.y) < .92,
        '值班室门牌被帘子、设备或视口遮挡：' + name);
      signSightlines++;
    }
    rooms++;
    wardrobeSections += cabinets.length;
  }
  assert(rooms === 8, '须覆盖建筑14和15的8间诊室值班室');
  return { rooms, wardrobeSections, signSightlines };
}

function checkPediatrics(h, THREE, currentRoom) {
  const { floor, group, collision, doors } = h.built[1];
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const furniture = new Map([
    ['急诊儿科 · 检查床', 1], ['儿科值班室 · 值班床', 1],
    ['急诊儿科 · 诊桌', 2], ['急诊儿科 · 诊桌侧台', 2], ['急诊儿科 · 工位椅', 2], ['急诊儿科 · 圆凳', 2],
  ]);
  const audit = group.children.find(child => child.userData.furnitureClearance).userData.furnitureClearance;
  for (const [name, count] of furniture) {
    assert(audit.placed.filter(item => item.name === name).length === count, '儿科家具数量或净空错误：' + name);
  }
  const computers = [];
  group.traverse(item => { if (item.name === '急诊儿科 · 电脑') computers.push(item); });
  assert(computers.length === 2 && new Set(computers.map(item => item.parent)).size === 2
    && computers.every(item => item.parent.name === '急诊儿科 · 诊桌')
    && computers[0].getWorldDirection(new THREE.Vector3()).dot(computers[1].getWorldDirection(new THREE.Vector3())) < -.99,
  '两个电脑须各自安装在诊桌上并朝向两侧座位');

  h.scene.updateMatrixWorld(true);
  // 建筑15 WINDOW 3692–3696: verify the whole sight line through the room's
  // clear western window, including scenery outside the CAD facade.
  const westward = (y, z, reach) => new THREE.Raycaster(new THREE.Vector3(-.44, floor.y + y, z),
    new THREE.Vector3(-1, 0, 0), 0, reach).intersectObject(h.scene, true);
  let windowSightlines = 0;
  for (const z of [20.18, 20.55, 21.72]) for (const y of [1.15, 1.67, 2.18]) {
    const hits = westward(y, z, 20);
    assert(hits.length > 0 && hits.every(hit => hit.object.material.transparent) && Math.abs(hits[0].point.x + 1.8) < .02,
      '儿科值班房西外窗须保持通透，窗外不得有背景建筑挡住视线');
    windowSightlines++;
  }
  // WALL-增加 31464 is the measured room-side return, ending at z=19.753.
  const windowReturn = westward(1.67, 19.15, 1.17)[0];
  assert(windowReturn && !windowReturn.object.material.transparent && Math.abs(windowReturn.point.x + 1.578) < .004,
    '建筑15窗北端的室内折墙须保留');
  assert(!collision.clear(-1.80, 20.55), '儿科值班房西外窗须保留碰撞');

  const dutyDoorZ = 19.9495;
  for (const z of [19.15, dutyDoorZ, 21.05]) for (const side of [-1, 1]) {
    const ray = new THREE.Raycaster(new THREE.Vector3(.08 + side * .25, floor.y + 1.40, z),
      new THREE.Vector3(-side, 0, 0), 0, .50);
    if (z !== dutyDoorZ) {
      const hits = ray.intersectObject(group, true);
      assert(hits.length > 0 && hits.every(hit => hit.object.material.transparent) && !collision.clear(.08, z),
        '儿科固定玻璃须双向通透并保持行走碰撞');
    }
    ray.ray.origin.y = floor.y + floor.ceiling - .27;
    const upper = ray.intersectObject(group, true);
    assert(upper.length > 0 && upper.every(hit => hit.object.material.transparent),
      '固定隔断和门上亮子须在同一上沿保持通透');
    if (z === dutyDoorZ) assert(upper[0].object.userData.doorGlass === 'transom', 'M1023 缺少门上固定玻璃');
    ray.ray.origin.y = floor.y + floor.ceiling - .05;
    assert(ray.intersectObject(group, true).some(hit => !hit.object.material.transparent), '隔断及门框须同高接至吊顶');
  }
  const traumaHeader = h.built[0].group.getObjectByName('创伤科值班室');
  const pediatricHeader = group.getObjectByName('儿科值班室');
  const sample = traumaHeader?.userData.sign, header = pediatricHeader?.userData.sign;
  assert(sample && header && header.kind === sample.kind && header.height === sample.height
    && Math.abs(header.width - sample.width) < .01 && pediatricHeader.position.y === traumaHeader.position.y
    && Math.abs(pediatricHeader.position.z - dutyDoorZ) < .001
    && pediatricHeader.getWorldDirection(new THREE.Vector3()).x > .99,
  '儿科值班门牌须与创伤科样式一致，在门上正对诊室');

  const entries = ['急诊儿科', '儿科值班室'].map(name => doors.find(door => door.label === `${name} · 开门`));
  for (const door of entries) {
    assert(door, '缺少儿科诊室或值班隔间门');
    const observer = { x: door.x + .85, z: door.z };
    door.hold = 0; door.update(1, null, 'manual');
    door.update(.5, observer, 'manual');
    assert(!door.open && !collision.clear(door.x, door.z), '手动模式应保持儿科门关闭直到操作');
    door.activate(); door.update(.5, observer, 'manual');
    assert(door.open === 1 && collision.clear(door.x, door.z), '儿科门手动开启后须可通行');
    door.hold = 0; door.update(1, null, 'manual');
    door.update(.5, observer, 'auto');
    assert(door.open === 1, '儿科门须可从入口自动开启');
  }
  const path = [[7.35, 21.8505], [4.45, 21.8505], [4.45, 20.12], [1.14, 19.9495],
    [-.335, 19.9495], [-.335, 21.20], [-.78, 21.34]];
  for (let i = 1; i < path.length; i++) {
    const [x, z] = path[i - 1], [nextX, nextZ] = path[i];
    for (let t = 0; t <= 40; t++) assert(collision.clear(x + (nextX - x) * t / 40, z + (nextZ - z) * t / 40),
      '走廊经诊室至值班床侧须连续可走');
  }
  for (const door of entries) { door.hold = 0; door.update(1, null, 'manual'); }
  assert(currentRoom(floor, -.78, 21.34).name === '儿科值班室', '值班室须显示独立房间名称');

  const views = floor.views.filter(view => view.name.includes('儿科'));
  assert(views.length === 2, '楼层地图须有两个儿科观察点');
  for (const view of views) {
    assert(collision.clear(view.x, view.z), '儿科观察点被家具挡住：' + view.name);
    h.ui.guide(2);
    document.querySelectorAll('#viewList button')[floor.views.indexOf(view)].click();
    assert(!document.getElementById('guide').open && Math.hypot(h.player.position.x - view.x, h.player.position.z - view.z) < .01,
      '儿科观察点未跳转：' + view.name);
  }
  return { desks: 2, computers: computers.length, glassPanels: 2, transom: true, doorSign: true,
    doorModes: entries.length, viewpoints: views.length, windowSightlines };
}

// Exercise the installed Google Chrome through CDP without an extra browser
// dependency or the user's existing browser profile. Start npm run dev first.
const chrome = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/?scene=full';
assert.ok(fs.existsSync(chrome), 'Set CHROME_PATH to an installed Chrome executable.');
const output = process.env.TEST_ARTIFACTS || path.join(os.tmpdir(), 'opencode');
fs.mkdirSync(output, { recursive: true });
const profile = fs.mkdtempSync(path.join(output, 'hospital-chrome-'));
const child = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
let socket;
try {
  const endpoint = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Chrome startup timed out')), 15000);
    let log = '';
    child.once('error', error => { clearTimeout(timeout); reject(error); });
    child.stderr.on('data', chunk => {
      log += chunk;
      const match = log.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) { clearTimeout(timeout); resolve(match[1]); }
    });
    child.once('exit', code => { clearTimeout(timeout); reject(new Error(`Chrome exited: ${code}`)); });
  });
  socket = new WebSocket(endpoint);
  await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });
  let nextId = 0;
  const pending = new Map(), errors = [], loadWaiters = new Set();
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text);
    if (message.method === 'Page.loadEventFired') {
      for (const resolve of loadWaiters) resolve();
      loadWaiters.clear();
    }
    const entry = pending.get(message.id);
    if (!entry) return;
    pending.delete(message.id); clearTimeout(entry.timeout);
    if (message.error) entry.reject(new Error(JSON.stringify(message.error)));
    else entry.resolve(message.result);
  });
  const send = (method, params = {}, sessionId, timeoutMs = 30000) => new Promise((resolve, reject) => {
    const id = ++nextId;
    const timeout = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, timeoutMs);
    pending.set(id, { resolve, reject, timeout });
    socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
  const version = await send('Browser.getVersion');
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const command = (method, params, timeoutMs) => send(method, params, sessionId, timeoutMs);
  const loaded = () => new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Page load timed out')), 30000);
    loadWaiters.add(() => { clearTimeout(timeout); resolve(); });
  });
  const evaluate = async (expression, timeoutMs) => {
    const result = await command('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, timeoutMs)
      .catch(error => {
        throw new Error(`${error.message} while evaluating ${expression.replace(/\s+/g, ' ').slice(0, 240)}`, { cause: error });
      });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  };
  const frames = (ms = 150) => evaluate(`new Promise(resolve => {const end=performance.now()+${ms};function tick(){performance.now()>=end?resolve():requestAnimationFrame(tick)}requestAnimationFrame(tick)})`);
  const ready = () => evaluate(`new Promise((resolve,reject)=>{const end=performance.now()+25000;function check(){if(window.__hospital)return resolve(true);if(performance.now()>end)return reject(new Error('Scene did not initialize'));requestAnimationFrame(check)}check()})`);
  await command('Runtime.enable');
  await command('Page.enable');
  await command('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  const desktopLoad = loaded();
  await command('Page.navigate', { url: origin }); await desktopLoad;
  await ready();
  const roomCatalog = await evaluate('window.__hospital.built.map(b=>({floor:b.floor.id,groups:b.floor.viewGroups,views:b.floor.views}))');
  const reviewRoutes = await evaluate(`(async()=>{
    const {planReviewRoutes,REVIEW_VIEWS}=await import('/scripts/checks/shared/review-viewpoints.mjs');
    const {inPolygon}=await import('/scripts/checks/shared/scene-geometry.mjs');
    return planReviewRoutes(window.__hospital,REVIEW_VIEWS,inPolygon);
  })()`);
  const iconContract = await evaluate(`import('/src/ui/icons.js').then(({ICON_NAMES})=>({
    names:ICON_NAMES,pending:document.querySelectorAll('[data-icon]').length,
    rendered:document.querySelectorAll('svg[data-vector-icon]').length,
    inline:document.querySelectorAll('svg:not([data-vector-icon])').length,
    favicon:document.querySelector('link[rel="icon"]').href.startsWith('data:image/svg+xml,'),
    legacy:/[♂♀♿▣×•←→↑↓↖↗↘↙⤴⤵▲▼◀▶]/u.test(document.body.innerText),
  }))`);
  for (const name of ['male','female','accessible','arrow-up','arrow-turn-up','lock','hospital','volume-off','map','settings','close']) {
    assert.ok(iconContract.names.includes(name), `Missing shared SVG icon: ${name}`);
  }
  assert.equal(iconContract.pending, 0, 'Unresolved interface icon placeholder');
  assert.ok(iconContract.rendered >= 12, 'Interface SVG icons were not mounted');
  assert.equal(iconContract.inline, 0, 'SVG geometry must only be defined in the icon module');
  assert.equal(iconContract.favicon, true, 'Favicon must use the shared SVG icon module');
  assert.equal(iconContract.legacy, false, 'Legacy character icon remains visible');
  const keyInfo = {
    KeyW: ['w', 87], KeyA: ['a', 65], KeyS: ['s', 83], KeyD: ['d', 68],
    ArrowUp: ['ArrowUp', 38], ArrowLeft: ['ArrowLeft', 37], ArrowDown: ['ArrowDown', 40], ArrowRight: ['ArrowRight', 39],
    ShiftLeft: ['Shift', 16], ShiftRight: ['Shift', 16], Escape: ['Escape', 27], KeyE: ['e', 69],
  };
  const shift = 8; // CDP modifier mask
  const key = (type, code, modifiers = 0, autoRepeat = false) => {
    const [name, windowsVirtualKeyCode] = keyInfo[code];
    const key = (modifiers & shift) && name.length === 1 ? name.toUpperCase() : name;
    return command('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode, modifiers, autoRepeat });
  };
  // CDP moves must name the held button to preserve Chrome's pointer capture.
  const mouse = (type, x, y, buttons = 0, button = buttons & 1 ? 'left' : buttons & 2 ? 'right' : 'none', modifiers = 0) => command('Input.dispatchMouseEvent', {
    type, x, y, buttons, button, modifiers, clickCount: type === 'mouseMoved' ? 0 : 1,
  });
  const buttonCenter = selector => evaluate(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  const pose = () => evaluate('(({position:{x,z},yaw})=>({x,z,yaw}))(window.__hospital.player)');
  const speed = () => evaluate('window.__hospital.player.speed');
  const stopCheck = async message => {
    const stopped = await pose();
    await frames();
    assert.deepEqual(await pose(), stopped, message);
  };
  const holdKey = async (code, modifiers = 0) => {
    await key('keyDown', code, modifiers); await frames(); await key('keyUp', code, modifiers);
  };
  const goToCorridor = () => evaluate('window.__hospital.go(1,42,10.8,42,4.5)');
  const entry = await buttonCenter('#enter');
  await mouse('mousePressed', entry.x, entry.y, 1, 'left'); await mouse('mouseReleased', entry.x, entry.y, 0, 'left');
  assert.equal(await evaluate('document.getElementById("hud").hidden'), false, 'Chrome: click must enter the scene');
  const walkingKeys = [['KeyW', 'z', -1], ['KeyS', 'z', 1], ['KeyA', 'x', -1], ['KeyD', 'x', 1]];
  const arrowKeys = [['ArrowUp', 'z', -1], ['ArrowDown', 'z', 1], ['ArrowLeft', 'yaw', 1], ['ArrowRight', 'yaw', -1]];
  for (const [code, axis, direction] of [...arrowKeys, ...walkingKeys]) {
    const before = await pose();
    await holdKey(code);
    assert.ok(((await pose())[axis] - before[axis]) * direction > 0, `Chrome: ${code} must respond on first entry`);
    await stopCheck(`Chrome: releasing ${code} must stop movement or turning`);
  }

  await goToCorridor();
  await key('keyDown', 'ShiftLeft', shift); await key('keyDown', 'KeyW', shift); await frames(320);
  assert.ok(await speed() > 2.6, 'Chrome: Shift+W must sprint');
  const running = await pose();
  await key('keyUp', 'ShiftLeft'); await frames(380);
  assert.ok(await speed() < 1.95 && (await pose()).z < running.z, 'Chrome: releasing Shift first must return to walking');
  await key('keyUp', 'KeyW'); await stopCheck('Chrome: W release after Shift release must stop movement');
  await key('keyDown', 'ShiftRight', shift); await key('keyDown', 'ArrowUp', shift); await frames(320);
  assert.ok(await speed() > 2.6, 'Chrome: Shift+Up must sprint');
  await evaluate(`document.body.addEventListener('keyup', event => event.stopPropagation(), { once: true })`);
  await key('keyUp', 'ArrowUp', shift);
  await stopCheck('Chrome: a direction release must stop despite Shift or a blocked bubbling event');
  await key('keyUp', 'ShiftRight');

  await goToCorridor();
  await key('keyDown', 'ArrowUp'); await frames(1800); // No keyup and no auto-repeat.
  assert.equal(await evaluate('window.__hospital.player.keys.size'), 0, 'Chrome: an initial press with no keyup must expire');
  await key('keyDown', 'ArrowUp', 0, true);
  await stopCheck('Chrome: a late auto-repeat must not restart an expired direction');
  await key('keyUp', 'ArrowUp');

  await goToCorridor();
  await key('keyDown', 'ShiftLeft', shift); await key('keyDown', 'ArrowUp', shift);
  for (let i = 0; i < 16; i++) {
    await frames(130);
    await key('keyDown', 'ArrowUp', shift, true);
  }
  assert.ok(await speed() > 2.6, 'Chrome: an actively repeating direction must sustain a sprint');
  await frames(780); // Lose the release of a key after auto-repeat as well.
  assert.equal(await evaluate('window.__hospital.player.keys.size'), 0, 'Chrome: loss of repeats must stop a sprint even with Shift held');
  await stopCheck('Chrome: a lost sprint release must not keep moving');
  await key('keyUp', 'ArrowUp', shift);

  await goToCorridor();
  await key('keyDown', 'ArrowUp', shift); await frames();
  const beforeReverse = await pose();
  await holdKey('ArrowDown', shift);
  assert.ok((await pose()).z > beforeReverse.z, 'Chrome: down must override a forward key with a missing release');
  await key('keyDown', 'ArrowUp', shift, true);
  await stopCheck('Chrome: the replaced forward direction must not resume after releasing down');
  await key('keyUp', 'ArrowUp', shift); await key('keyUp', 'ShiftLeft');
  await key('keyDown', 'KeyW'); await frames(); await holdKey('Escape');
  await stopCheck('Chrome: Escape must clear a held direction immediately');
  await key('keyUp', 'KeyW');

  // Expose the touch controls to the mouse as on a hybrid device.
  await goToCorridor();
  await evaluate(`document.querySelector('.touch').style.cssText = 'display:block;position:fixed;bottom:10px;left:10px;pointer-events:auto'`);
  const moveButton = await buttonCenter('[data-move="KeyW"]');
  await key('keyDown', 'ShiftLeft', shift);
  await mouse('mousePressed', moveButton.x, moveButton.y, 1, 'left', shift); await frames(320);
  assert.ok(await speed() > 2.6, 'Chrome: Shift and the forward button must sprint while held');
  await mouse('mousePressed', moveButton.x, moveButton.y, 3, 'right', shift);
  await mouse('mouseReleased', moveButton.x, moveButton.y, 2, 'left', shift);
  await stopCheck('Chrome: releasing the primary mouse button must stop even if the secondary button stays down');
  assert.equal(await evaluate('window.__hospital.player.pointerKeys.size'), 0);
  await mouse('mouseReleased', moveButton.x, moveButton.y, 0, 'right', shift);
  await key('keyUp', 'ShiftLeft');

  for (const [code, axis, direction] of walkingKeys) {
    const button = await buttonCenter(`[data-move="${code}"]`);
    const before = await pose();
    await mouse('mousePressed', button.x, button.y, 1, 'left'); await frames();
    await mouse('mouseReleased', button.x, button.y, 0, 'left');
    assert.ok(((await pose())[axis] - before[axis]) * direction > 0, `Chrome mouse: ${code} button must respond`);
    await stopCheck(`Chrome mouse: releasing ${code} button must stop`);
  }

  await goToCorridor();
  await mouse('mousePressed', moveButton.x, moveButton.y, 1, 'left'); await frames();
  const beforeKeyboardReverse = await pose();
  await holdKey('ArrowDown');
  assert.ok((await pose()).z > beforeKeyboardReverse.z, 'Chrome: keyboard reverse must override a held forward button');
  await stopCheck('Chrome: a replaced forward button must not resume after keyboard release');
  await mouse('mouseReleased', moveButton.x, moveButton.y, 0, 'left');

  await goToCorridor();
  await key('keyDown', 'ArrowUp'); await frames();
  const reverseButton = await buttonCenter('[data-move="KeyS"]');
  const beforeButtonReverse = await pose();
  await mouse('mousePressed', reverseButton.x, reverseButton.y, 1, 'left'); await frames();
  assert.ok((await pose()).z > beforeButtonReverse.z, 'Chrome: a reverse button must override a held forward key');
  await mouse('mouseReleased', reverseButton.x, reverseButton.y, 0, 'left');
  await key('keyDown', 'ArrowUp', 0, true);
  await stopCheck('Chrome: a replaced forward key must not resume after button release');
  await key('keyUp', 'ArrowUp');
  await evaluate(`document.querySelector('.touch').removeAttribute('style')`);
  await evaluate(`window.__dragTrace=[];for(const type of ['pointerdown','pointermove','pointerup','gotpointercapture','lostpointercapture','pointercancel','blur'])window.addEventListener(type,e=>{
    const event={type,target:e.target.id,button:e.button,buttons:e.buttons,pointerId:e.pointerId,x:e.clientX,y:e.clientY};
    queueMicrotask(()=>window.__dragTrace.push({...event,drag:window.__hospital.player.drag&&{...window.__hospital.player.drag},canMove:window.__hospital.player.canMove()}));
  },true)`);

  const yaw = await evaluate('window.__hospital.player.yaw');
  await mouse('mouseMoved', 650, 500); await mouse('mouseMoved', 680, 520); await frames(50);
  assert.equal(await evaluate('window.__hospital.player.yaw'), yaw, 'Chrome: mouse hover must not turn');
  // CDP can acknowledge input before the compositor dispatches/coalesces its
  // pointermove. Let capture and each move settle before reading camera yaw.
  await mouse('mousePressed', 680, 520, 1, 'left'); await frames(50);
  await mouse('mouseMoved', 780, 520, 1); await frames(50);
  const dragged = await evaluate('window.__hospital.player.yaw');
  if (dragged === yaw) {
    console.error('Drag diagnostics:', JSON.stringify(await evaluate(`(()=>({
      target:document.elementFromPoint(680,520)?.outerHTML.slice(0,250),
      playing:window.__hospital.player.playing,drag:window.__hospital.player.drag,
      visibility:document.visibilityState,focus:document.hasFocus(),
      dialogs:[...document.querySelectorAll('dialog[open]')].map(d=>d.id),
      active:document.activeElement?.outerHTML.slice(0,150),
      events:window.__dragTrace,
    }))()`)));
    const { data } = await command('Page.captureScreenshot', { format: 'png' }, 120000);
    fs.writeFileSync(path.join(output, 'hospital-drag-failure.png'), Buffer.from(data, 'base64'));
  }
  assert.notEqual(dragged, yaw, 'Chrome: left drag must turn');
  await mouse('mouseReleased', 780, 520, 0, 'left'); await mouse('mouseMoved', 850, 520); await frames(50);
  assert.equal(await evaluate('window.__hospital.player.yaw'), dragged, 'Chrome: releasing left mouse must end camera motion');
  assert.equal(await evaluate('document.pointerLockElement'), null, 'Chrome must never auto-lock the pointer');

  // 全场景一次核对三层实体、导视、门扇及家具，单独放宽CDP时限。
  console.error('Checking installed scene, clinical/care suites, critical beds and room directory.');
  const scene = await evaluate(`(async()=>{
    const h=window.__hospital;
    const {rectangle,wallContinuity,inPolygon,boundaryDistanceSq}=await import('/scripts/checks/shared/scene-geometry.mjs');
    const {footprintsOverlap,blocksOpening,openingClearances}=await import('/src/scene/spatial/opening-clearance.js');
    const {fireCabinetMounts}=await import('/src/building/finishes/wall-fixture-mounts.js');
    const assert=(ok,message)=>{if(!ok)throw new Error(message)};
    let fixtures=0,boards=0,doors=0,departmentDisplays=0;
    for(const b of h.built){
      for(const a of b.group.children.map(c=>c.userData.furnitureClearance).filter(Boolean)){
        assert(a.restrooms.every(f=>f.placed),'A restroom fixture was rejected');fixtures+=a.restrooms.length;
      }
      const signs=[],screens=[],blades=new Map();
      b.group.traverse(o=>{const m=o.userData.sign||o.userData.wallMounted;if(!m)return;
        const p=o.getWorldPosition(h.player.position.clone()),normal=o.getWorldDirection(h.player.position.clone());
        signs.push({name:o.name,x:p.x,z:p.z,y:p.y-b.floor.y,width:m.width,height:m.height,yaw:Math.atan2(normal.x,normal.z)});
      });
      b.group.traverse(o=>{
        if(o.userData.queueDisplay)screens.push(o);
        if(o.userData.departmentBlade)blades.set(o.userData.departmentBlade,o);
      });
      for(const screen of screens){
        const blade=blades.get(screen.userData.queueDisplay.department);
        if(blade){
          const verticalGap=blade.position.y-blade.userData.sign.height/2
            -(screen.position.y+screen.userData.queueDisplay.height/2);
          assert(verticalGap>=.10,'Department plaque must clear the queue display by at least 100 mm: '+screen.userData.queueDisplay.department);
        }else{
          const name=screen.userData.queueDisplay.department;
          const plaques=[];b.group.traverse(o=>{if(o.userData.roomWallPlaque&&o.userData.sign.title.startsWith(name))plaques.push(o)});
          assert(plaques.length===1,'Missing wall plaque beside '+name+' queue display');
        }
        departmentDisplays++;
      }
      boards+=signs.length;
      for(const c of fireCabinetMounts(b.floor.id))for(const p of signs){
        assert(!(Math.abs(c.y-p.y)<(c.height+p.height)/2&&footprintsOverlap(rectangle(c.x,c.z,c.width,.32,c.yaw),rectangle(p.x,p.z,p.width,.06,p.yaw))), 'Fire cabinet overlaps '+p.name);
      }
      const d=b.doors.find(d=>d.label.includes('卫生间'));
      assert(d,'Missing restroom door');
      d.activate();for(let i=0;i<30;i++)d.update(.05,null,'manual');assert(d.open>.99,'Manual door failed');
      for(let i=0;i<160;i++)d.update(.05,null,'manual');assert(d.open===0,'Door did not close');
      const points=[];for(let x=d.x-1.2;x<=d.x+1.2;x+=.3)for(let z=d.z-1.2;z<=d.z+1.2;z+=.3){if(b.collision.clear(x,z))points.push({x,z});}
      const observer=points.find(p=>{d.update(.001,p,'auto');return d.target===1;});assert(observer,'Auto door unreachable');
      for(let i=0;i<30;i++)d.update(.05,observer,'auto');assert(d.open>.99,'Auto door failed');doors++;
    }
    assert(fixtures===38,'Wrong restroom fixture count: includes the reviewed EICU washbasin');
    assert(departmentDisplays===13,'All 13 department queue displays must retain a separated room plaque');
    const routes=h.built.flatMap(b=>b.group.children.flatMap(c=>c.userData.floorWayfinding||[]));
    assert(routes.length===57&&routes.filter(r=>r.kind==='overview').length===12,'Missing entrance overviews or corridor arrow stickers');
    const pharmacy={desks:[],computers:[],fixtures:[],windows:[]};
    h.built[0].group.traverse(o=>{
      if(o.userData.pharmacyWindow)pharmacy.windows.push(o);
      if(o.userData.pharmacyDesk)pharmacy.desks.push(o);
      if(o.userData.pharmacyComputer)pharmacy.computers.push(o);
      if(o.userData.pharmacyFixture)pharmacy.fixtures.push(o);
    });
    assert(pharmacy.windows.length===1&&pharmacy.desks.length===2&&pharmacy.computers.length===2,'Missing CAD pharmacy window or dispensing workstations');
    assert(pharmacy.fixtures.filter(o=>o.userData.pharmacyFixture==='shelf').length===3,'Missing medication shelving');
    assert(pharmacy.fixtures.some(o=>o.userData.pharmacyFixture==='fridge')&&pharmacy.fixtures.some(o=>o.userData.pharmacyFixture==='checking-bench'),'Missing pharmacy storage or checking bench');
    const THREE=await import('/node_modules/three/build/three.module.js');
    const {default:source}=await import('/src/data/generated/plan-data.json');
    const {doorRoom}=await import('/src/building/openings/door-specs.js');
    const {currentRoom}=await import('/src/interaction/navigation/room-location.js');
    const checkMedicalDisplays=(${checkMedicalDisplays.toString()});
    const medicalDoors=(${checkMedicalDoors.toString()})(h,THREE,source.floors,doorRoom);
    medicalDoors.rendering=(${checkMedicalTrackRendering.toString()})(h,THREE);
    const dsaSuite=(${checkDsaSuite.toString()})(h,THREE);
    const clinicalSuite={scrub:(${checkScrubStations.toString()})(h,THREE),
      operating:(${checkOperatingRoom.toString()})(h,THREE),dsaFittings:(${checkDsaFittings.toString()})(h,THREE),
      shell:(${checkClinicalShell.toString()})(h,THREE)};
    const {shaftAtDoor}=await import('/src/building/structure/service-shafts.js');
    const dutyLayouts=await (await fetch('/src/spaces/staff/duty-layouts.json')).json();
    const privateRestrooms=await (await fetch('/src/spaces/restrooms/private-layouts.json')).json();
    const {updateEquipmentRooms}=await import('/src/render/screens/network-leds.js');
    const {RESTROOMS,restroomAtDoor}=await import('/src/spaces/restrooms/public-layouts.js');
    const {drawIcon}=await import('/src/ui/icons.js');
    const {checkCriticalCurtains}=await import('/scripts/checks/spaces/critical-care/check_critical_curtains.mjs');
    const {checkCurtainMotion}=await import('/scripts/checks/spaces/placement/check_curtain_motion.mjs');
    const careSuite={shafts:(${checkServiceShafts.toString()})(h,THREE,inPolygon,shaftAtDoor),staffMeeting:(${checkCareSpaces.toString()})(h,THREE),
      serviceRooms:(${checkServiceRooms.toString()})(h,THREE,await (await fetch('/src/spaces/service/support/layouts.json')).json(),inPolygon),
      computerPeripherals:(${checkComputerPeripherals.toString()})(h,THREE),
      officeDevices:(${checkOfficeDevices.toString()})(h,THREE,inPolygon),
      imagingReading:(${checkImagingReading.toString()})(h,THREE,await (await fetch('/src/spaces/imaging/reading/layouts.json')).json(),inPolygon,currentRoom),
      eicuRestroom:(${checkEicuRestroom.toString()})(h,THREE,RESTROOMS),
      offices:(${checkOffices.toString()})(h,THREE,await (await fetch('/src/spaces/staff/offices/layouts.json')).json(),inPolygon,currentRoom),
      privateRestrooms:(${checkPrivateRestrooms.toString()})(h,THREE,privateRestrooms,inPolygon),
      accessibleIcon:(${checkAccessibleIcon.toString()})(drawIcon),
      restroomSigns:(${checkRestroomSigns.toString()})(h,THREE,RESTROOMS,restroomAtDoor),
      ultrasoundRest:(${checkUltrasoundRest.toString()})(h,THREE),
      equipment:(${checkEquipmentRooms.toString()})(h,THREE,inPolygon,updateEquipmentRooms),
      dutyLayouts:(${checkDutyLayouts.toString()})(h,THREE,dutyLayouts,inPolygon),
       infusion:(${checkInfusionSuite.toString()})(h,THREE,inPolygon,footprintsOverlap),
       treatment:(${checkTreatmentRooms.toString()})(h,THREE),
      critical:(${checkCriticalCare.toString()})(h,THREE,inPolygon), criticalCurtains:checkCriticalCurtains(h,THREE),
      curtainMotion:checkCurtainMotion(h)};
    const roomDirectory=(${checkRoomDirectory.toString()})(h);
    const roomLabels=(${checkRoomLabels.toString()})(h,currentRoom);
    const routeSurfaces=(${checkFloorGuides.toString()})(h,THREE);
    const routeRendering=(${checkFloorGuideRendering.toString()})(h,THREE);
    const doorGlass=(${checkDoorGlass.toString()})(h,THREE);
    const doorReveals=(${checkDoorReveals.toString()})(h,THREE);
    const doorRevealRendering=(${checkDoorRevealRendering.toString()})(h,THREE);
    const courtyardWindows=(${checkCourtyardWindows.toString()})(h,THREE);
    const northFireWindows=(${checkNorthFireWindows.toString()})(h,THREE);
    const interiorScreens=(${checkInteriorScreens.toString()})(h,THREE);
    const exteriorGlazing=(${checkExteriorGlazing.toString()})(h,THREE,${JSON.stringify(glazingJunctions)});
    const glazingAudit=(${checkAllGlazing.toString()})(h,THREE,${JSON.stringify(glazingJunctions)});
    const windowAssemblies=(${checkWindowAssemblies.toString()})(h,THREE);
    const courtyardReturns=(${checkCourtyardReturns.toString()})(h,THREE);
    const eicuGlazing=(${checkEicuGlazing.toString()})(h,THREE);
    const columnCladding=(${checkColumnCladding.toString()})(h,THREE,wallContinuity,(await import('/src/data/config/stairs.json')).default);
    const hallFinishes=(${checkHallFinishes.toString()})(h,THREE);
    const wallJunctions=(${checkWallJunctions.toString()})(h,THREE);
    // The old column-only check missed WALL-增加 note strokes extruded as
    // full-height masonry. Probe the rendered wall at both text baselines.
    h.scene.updateMatrixWorld(true);
    let cadNoteSamples=0;
    const notePatches=[
      [[34,.86,34.27,1.28],[37.90,3.97,38.28,4.25],[8.47,41.48,8.60,42.19],[16.76,27.55,17.12,27.72]],
      [[34.90,22.02,36.74,22.32],[46.31,22.02,47.60,22.31],[26.31,5.80,27.16,6.22],
       [47.80,21.49,48.13,22.31],[34.90,21.49,35.17,21.77],[16.76,27.55,17.12,27.72],
       [21.58,36.97,21.92,37.27],[14.55,39.15,14.89,39.44],[.18,26.63,.50,26.81],[16.82,26.00,17.14,26.40]],
      [[17.80,29.18,18.63,29.60],[41.59,.68,41.90,.98],[16.76,27.55,17.12,27.72]],
    ];
    for(const b of h.built)for(const [x,z,X,Z] of notePatches[b.floor.id-1])for(const y of [.35,1.5,2.7]){
      const ray=new THREE.Raycaster(new THREE.Vector3(x,b.floor.y+y,(z+Z)/2),new THREE.Vector3(1,0,0),0,X-x);
      const masonry=ray.intersectObject(b.group,true).filter(hit=>
        [0xe0e8de,0xf3f1ea].includes(hit.object.material.color?.getHex())||hit.object.material.name==='外立面大理石');
      assert(masonry.length===0,'CAD note glyph still renders as masonry: '+b.floor.id+'F / '+x+' / '+z);
      cadNoteSamples++;
    }
    let cadCorridorFaces=0;
    for(const b of h.built)for(const z of [19.60,20.15])for(const y of [.35,1.50,2.70]){
      const ray=new THREE.Raycaster(new THREE.Vector3(7.9,b.floor.y+y,z),new THREE.Vector3(-1,0,0),0,2.5);
      // A real fire cabinet projects from the 3F wall at eye height. Measure
      // the masonry finish behind it, and leave its installed face clearance.
      const hit=ray.intersectObject(b.group,true).find(hit=>hit.object.material.color?.getHex()===(y<.96?0xe0e8de:0xf3f1ea));
      assert(hit&&Math.abs(hit.point.x-6.09)<.004,'Rendered CAD wall must be flush outside paediatrics: '+b.floor.id+'F / '+z+' / '+y);
      assert(b.collision.clear(6.42,z,.235,false),'CAD wall-side walking clearance is blocked');
      cadCorridorFaces++;
    }
    let cadCourtyardSeams=0;
    for(const b of h.built)for(const z of [24,25.5,28.5])for(const y of [.025,.10,.35,.65]){
      const ray=new THREE.Raycaster(new THREE.Vector3(7.9,b.floor.y+y,z),new THREE.Vector3(1,0,0),0,1.2);
      const intersections=ray.intersectObject(b.group,true);
      const hit=intersections[0];
      assert(hit&&Math.abs(hit.point.x-8.6105)<.005,'Window sill must reach the CAD inner wall face and overlap the slab: '+b.floor.id+'F / '+z+' / '+y);
      if(y<.105){
        const atBaseboardFace=intersections.filter(item=>Math.abs(item.point.x-8.6105)<.005);
        assert(atBaseboardFace.length===1,'Window sill baseboard and wall panel must not occupy the same face: '+b.floor.id+'F / '+z+' / '+y);
      }
      assert(!b.collision.clear(8.65,z,.02,false),'The closed window base must also block walking');
      cadCourtyardSeams++;
    }
    let courtyardUpperFaces=0;
    for(const b of h.built.slice(0,2)){
      const court=b.floor.court;
      for(let i=0;i<court.length;i++){
        const [x,z]=court[i],[X,Z]=court[(i+1)%court.length];
        const inward=new THREE.Vector3(-(Z-z),0,X-x).normalize();
        for(const t of [.2,.5,.8])for(const y of [b.floor.ceiling+.18,3.8,4.18]){
          const from=new THREE.Vector3(x+(X-x)*t,b.floor.y+y,z+(Z-z)*t).addScaledVector(inward,.65);
          const ray=new THREE.Raycaster(from,inward.clone().negate(),0,1.05);
          const hit=ray.intersectObject(b.group,true).find(hit=>!hit.object.material.transparent);
          assert(hit,'Lightwell exterior must stay closed above the suspended ceiling: '+b.floor.id+'F / edge '+i+' / '+t+' / '+y);
          courtyardUpperFaces++;
        }
      }
    }
    const diagonalBeds=[6,7].map(number=>{
      const bed=h.built[0].group.getObjectByName('抢救床 '+number);
      assert(bed,'Missing diagonal resuscitation bed '+number);
      const expectedYaw=3*Math.PI/4;
      assert(Math.abs(Math.atan2(Math.sin(bed.rotation.y-expectedYaw),Math.cos(bed.rotation.y-expectedYaw)))<.001,
        'Diagonal bed must turn a quarter-turn while its pendant stays in place: '+number);
      const head=new THREE.Vector3(0,0,-1).applyQuaternion(bed.getWorldQuaternion(new THREE.Quaternion()));
      assert(head.x<-.69&&head.z>.69,'Diagonal bed head must face its existing pendant tower: '+number);
      const pendant=h.built[0].group.getObjectByName('抢救床 0'+number+' · 吊塔与心电监护');
      assert(pendant,'Missing pendant for diagonal resuscitation bed '+number);
      assert(Math.abs(pendant.rotation.y)<.001,'Diagonal pendant beam must stay perpendicular to the bed: '+number);
      const bedPosition=bed.getWorldPosition(new THREE.Vector3());
      const bedQuaternion=bed.getWorldQuaternion(new THREE.Quaternion());
      const headPosition=bedPosition.clone().add(new THREE.Vector3(0,0,-1.17).applyQuaternion(bedQuaternion));
      const pendantPosition=pendant.getWorldPosition(new THREE.Vector3());
      const pendantQuaternion=pendant.getWorldQuaternion(new THREE.Quaternion());
      assert(pendantPosition.distanceTo(new THREE.Vector3(...(number===6?[13.43,0,16.24]:[15.32,0,18.31])))<.001,
        'The existing pendant position must remain unchanged: '+number);
      const towerPosition=pendantPosition.clone().add(new THREE.Vector3(.63,0,-.80).applyQuaternion(pendantQuaternion));
      assert(headPosition.distanceTo(towerPosition)<.80,'Bed head must remain beside its pendant tower: '+number);
      const arm=new THREE.Vector3(1,0,0).applyQuaternion(pendant.getWorldQuaternion(new THREE.Quaternion()));
      assert(arm.x<-.69&&arm.z<-.69,'Pendant must keep the released room-facing world direction: '+number);
      assert(Math.abs(arm.dot(head))<.001,
        'Pendant beam must be perpendicular to the bed axis: '+number);
      return {number,yaw:bed.rotation.y,pendantPositionPreserved:true,pendantDirectionPreserved:true,pendantPerpendicular:true,towerBesideHead:true};
    });
    const sideDoor=h.built[0].doors.find(d=>Math.abs(d.x-10.791)<.01&&Math.abs(d.z-15.439)<.01);
    assert(sideDoor&&h.built[0].collision.clear(9.6,15.439,.235,false)
      &&sideDoor.canReach({x:9.6,z:15.439}),
      'The diagonal-bed layout must leave the side-door approach walkable and reachable');
    // Check a continuous route through the doorway to the treatment aisle,
    // not just a free point on the corridor side of the door.
    const walkQueue=[[0,0]],walkSeen=new Map([['0,0',0]]);
    let sideDoorWalkingSamples=0;
    for(let n=0;n<walkQueue.length;n++){
      const [i,j]=walkQueue[n],steps=walkSeen.get(i+','+j);
      if(i>=72&&j>=17&&j<=23){sideDoorWalkingSamples=steps+1;break;}
      for(const [dx,dz] of [[1,0],[0,1],[0,-1],[-1,0]]){
        const a=i+dx,b=j+dz,key=a+','+b;
        if(a<0||a>84||b< -15||b>55||walkSeen.has(key)
          ||!h.built[0].collision.clear(9.6+a*.1,15.439+b*.1,.235,false))continue;
        walkSeen.set(key,steps+1);walkQueue.push([a,b]);
      }
    }
    assert(sideDoorWalkingSamples>0,'The side door must connect continuously to the treatment aisle with a full walking radius');
    const hanging=(${checkHangingSigns.toString()})(h,THREE);
    const areaGates=(${checkAreaGateSigns.toString()})(h,THREE);
    const directionPlacement=(${checkDirectionPlacement.toString()})(h,THREE,inPolygon);
    const restroomIcons={male:0,female:0,accessible:0};
    for(const b of h.built)b.group.traverse(o=>{
      for(const icon of o.userData.sign?.icons||[]) if(icon in restroomIcons)restroomIcons[icon]++;
    });
    assert(Object.values(restroomIcons).every(count=>count>0),'Restroom pictograms must use the shared vector icon module');
    const lobby=h.built[0].group;
    for(const [name,x,origin] of [['急诊电梯 · 影像检查',8.397,[7.35,1.67,19.3]],['急诊药房 · 取药',8.04,[7.98,1.67,12.9]]]){
      const board=lobby.getObjectByName(name);
      assert(Math.abs(board.position.x-x)<.002,'Sign must use the CAD aisle midpoint: '+name);
      for(const t of [-.42,0,.42]){
        const target=board.localToWorld(new THREE.Vector3(board.userData.sign.width*t,0,.021));
        const from=new THREE.Vector3(...origin);
        const sight=new THREE.Raycaster(from,target.clone().sub(from).normalize(),0,from.distanceTo(target)+.01);
        assert(sight.intersectObject(lobby,true)[0]?.object.parent===board,'Column hides the corridor sign: '+name);
      }
    }
    const from=new THREE.Vector3(7.98,1.67,12.9);
    const target=lobby.getObjectByName('急诊妇科 · 双面侧向科室牌').getWorldPosition(new THREE.Vector3());
    const gynSight=new THREE.Raycaster(from,target.clone().sub(from).normalize(),0,from.distanceTo(target));
    assert(gynSight.intersectObject(lobby.getObjectByName('急诊药房 · 取药'),true).length===0,'Pharmacy sign hides the gynaecology blade');
    const ray=new THREE.Raycaster(new THREE.Vector3(7.10,1.18,6.70),new THREE.Vector3(-1,0,0),0,1.45);
    assert(ray.intersectObject(h.built[0].group,true).length===0,'Dispensing slot must be an actual clear opening');
    ray.ray.origin.y=1.65;
    assert(ray.intersectObject(h.built[0].group,true).some(hit=>hit.object.name==='发药窗 · 上半幅玻璃'),'Upper half of dispensing window must be glass');
    assert(!h.built[0].collision.clear(6.001,6.89),'Dispensing window must block walking');
    for(const [from,to] of [[[1.10,3.70],[1.10,4.85]],[[1.10,4.85],[4.25,4.85]],[[4.25,4.85],[4.25,7.45]]]){
      for(let i=0;i<=40;i++)assert(h.built[0].collision.clear(from[0]+(to[0]-from[0])*i/40,from[1]+(to[1]-from[1])*i/40,.235,false),'Pharmacy staff circulation obstructed');
    }
    const ground=h.built[0],signNames=[],arrowPolygons=[];
    ground.group.traverse(o=>{
      if(o.userData.sign)signNames.push(o.name);
      if(o.name.endsWith('地面箭头')){
        const box=new THREE.Box3().setFromObject(o);
        arrowPolygons.push({name:o.name,polygon:rectangle((box.min.x+box.max.x)/2,(box.min.z+box.max.z)/2,box.max.x-box.min.x,box.max.z-box.min.z)});
      }
    });
    assert(signNames.includes('急诊药房 · 双面取药竖牌')&&signNames.includes('急诊药房 · 取药'),'Missing pharmacy corridor signs');
    const waiting=ground.group.children.find(c=>c.userData.pharmacyWaiting)?.userData.pharmacyWaiting;
    assert(waiting,'Missing pharmacy waiting line');
    for(const key of ['line','label','collection','turn']){
      assert(!blocksOpening(waiting[key],openingClearances(ground.floor)),'Pharmacy waiting area intrudes into a door swing');
      assert(arrowPolygons.every(a=>!footprintsOverlap(a.polygon,waiting[key])),'Route arrows cover pharmacy waiting markings');
    }
    const pharmacyGuides=ground.group.children.flatMap(c=>c.userData.floorWayfinding||[]);
    assert(['pharmacy-approach','pharmacy-near','imaging-west','imaging-ct','imaging-dr'].every(id=>pharmacyGuides.some(r=>r.id===id)),
      'Pharmacy and CT / DR must retain destination stickers');
    for(const a of arrowPolygons.filter(a=>a.name.includes('药房')))
      assert(arrowPolygons.filter(b=>b.name.includes('CT / DR')).every(b=>!footprintsOverlap(a.polygon,b.polygon)),'Pharmacy and imaging arrow labels overlap');
    const pharmacyDoor=ground.doors.find(d=>Math.abs(d.x-1.0855)<.01&&Math.abs(d.z-3.302)<.01);
    assert(pharmacyDoor?.label.includes('急诊摆药'),'Pharmacy staff door has the wrong room sign');
    pharmacyDoor.activate();for(let i=0;i<30;i++)pharmacyDoor.update(.05,null,'manual');assert(pharmacyDoor.open>.99,'Pharmacy manual door failed');
    for(let i=0;i<160;i++)pharmacyDoor.update(.05,null,'manual');
    for(let i=0;i<30;i++)pharmacyDoor.update(.05,{x:1.10,z:3.90},'auto');assert(pharmacyDoor.open>.99,'Pharmacy automatic door failed');
    for(const v of ground.floor.views.filter(v=>v.kind==='pharmacy'))assert(ground.collision.clear(v.x,v.z),'Pharmacy viewpoint is obstructed');
    assert(currentRoom(ground.floor,6.55,6.89).name==='急诊药房 · 取药窗口','Missing collection-point location label');
    for(let x=39.4;x<=42.5;x+=.2)for(let z=13.8;z<=15.2;z+=.1)assert(h.built[0].collision.clear(x,z),'One-floor lobby not connected');
    for(const b of h.built.slice(1))assert(b.floor.doors.filter(d=>Math.abs(d.a[1]-14.37)<.01&&d.a[0]>39&&d.a[0]<43&&d.b[0]>39&&d.b[0]<43).length===2,'Upper lobby doors changed');
    h.ui.guide(1);document.getElementById('cadMode').click();
    assert(document.getElementById('cadMode').getAttribute('aria-pressed')==='true','CAD map toggle failed');
    h.ui.closeGuide();
    const clinicWorkstations=(${checkClinicWorkstations.toString()})(h,THREE,inPolygon,currentRoom,footprintsOverlap);
    const clinicRoutes=(${checkClinicRoutes.toString()})(h,{inPolygon,boundaryDistanceSq});
    const dentalUnit=await (${checkDentalUnit.toString()})(h,THREE,{inPolygon,boundaryDistanceSq});
    const gynecologyPrivacy=(${checkGynecologyPrivacy.toString()})(h,THREE);
    const staffRooms=(${checkStaffRooms.toString()})(h,THREE,currentRoom,footprintsOverlap);
    const pediatrics=(${checkPediatrics.toString()})(h,THREE,currentRoom);
    let gatewayReviewViews=0;
    for(const name of ['急诊大厅左侧门导向','急诊大厅右侧门导向','输液区入口导向','病区入口导向']){
      const [floor,x,z]=${JSON.stringify(REVIEW_VIEWS)}[name],b=h.built[floor-1];
      assert(b.collision.clear(x,z),'Gateway inspection stance is not walkable: '+name);
      assert(!b.floor.views.some(v=>v.name===name),'Inspection pose must stay out of the room directory');
      gatewayReviewViews++;
    }
    assert(gatewayReviewViews===4,'Missing hallway and lift-lobby inspection coverage');
    for(const v of ground.floor.views.filter(v=>v.kind==='pharmacy')){
      h.ui.guide(1);
      const button=document.querySelectorAll('#viewList button')[ground.floor.views.indexOf(v)];
      assert(button&&/药房|摆药|Pharmacy/.test(button.textContent),'Pharmacy viewpoint is missing from the map');
      button.click();
      assert(!document.getElementById('guide').open&&Math.hypot(h.player.position.x-v.x,h.player.position.z-v.z)<.01,'Pharmacy map jump failed');
    }
    const car=h.lifts.cars.find(c=>c.id==='DT1');
    assert(Array.from({length:13},(_,i)=>i+4).every(f=>car.canRide(f)),'Upper transport floors must be accessible');
    assert(car.request(3,true),'Elevator did not accept floor 3');let arrived=false,intermediate=false;
    for(let i=0;i<220;i++){car.update(.05,1,{x:car.x-car.nx,z:car.z-car.nz},()=>{arrived=true});if(car.y>0&&car.y<9)intermediate=true;}
    assert(arrived&&intermediate&&car.floor===3&&car.y===9,'Cabin did not physically travel to floor 3');
    h.ui.elevator(car);assert([...document.querySelectorAll('#liftButtons [data-floor]')].filter(b=>+b.dataset.floor>=4&&b.getAttribute('aria-disabled')!=='true').length===13,'Upper transport floor UI locked');document.getElementById('lift').close();
    const prevented=['contextmenu','selectstart','dragstart'].every(type=>{const e=new Event(type,{bubbles:true,cancelable:true});document.getElementById('scene').dispatchEvent(e);return e.defaultPrevented});
    assert(prevented&&getComputedStyle(document.body).userSelect==='none','Native browser interaction suppression failed');
    h.go(3,36.3,16.1,36.3,14.4,9,.03);
    return {fixtures,boards,departmentDisplays,medicalDoors,dsaSuite,clinicalSuite,careSuite,roomDirectory,gatewayReviewViews,roomLabels,doorGlass,doorReveals,doorRevealRendering,courtyardWindows,northFireWindows,interiorScreens,exteriorGlazing,glazingAudit,windowAssemblies,courtyardReturns,eicuGlazing,columnCladding,hallFinishes,wallJunctions,cadNoteSamples,cadCorridorFaces,courtyardUpperFaces,cadCourtyardSeams,diagonalBeds,sideDoorWalkingSamples,areaGates,directionPlacement,hanging:{...hanging,clearColumnSight:true,gynaecologyVisible:true},floorRoutes:{...routeSurfaces,rendering:routeRendering},pharmacy:{cadDesks:pharmacy.desks.length,computers:pharmacy.computers.length,glass:true,openSlot:true,staffAisle:true,waitingClear:true,routeClear:true,signs:true,doorModes:true,viewpoints:true},clinicWorkstations,clinicRoutes,dentalUnit,gynecologyPrivacy,staffRooms,pediatrics,doorModes:doors,connectedLobby:true,upperDoorsPreserved:true,cadMap:true,elevatorTravel:true,upperTransportFloors:13,nativeEventsPrevented:true};
  })()`, 180000);
  const computerScreens = () => evaluate(`(async()=>{
    const THREE=await import('/node_modules/three/build/three.module.js');
    return (${checkComputerScreens.toString()})(window.__hospital,THREE);
  })()`);
  scene.computerScreens = await computerScreens();
  await frames();
  const capture = async name => {
    const { data } = await command('Page.captureScreenshot', { format: 'png' }, 120000);
    const file = path.join(output, `hospital-${name}.png`); fs.writeFileSync(file, Buffer.from(data, 'base64')); return file;
  };
  const screenshots = [await capture('ward-fire-clearance')];
  const checkFacadeAndStairs = () => evaluate(`(async()=>{
    const h=window.__hospital,THREE=await import('/node_modules/three/build/three.module.js');
    const geometry=await import('/scripts/checks/shared/scene-geometry.mjs');
    const {polygonEdges,facadeSegments,inPolygon}=geometry;
    const {default:stairs}=await import('/src/data/config/stairs.json');
    const {checkExteriorJoints,checkUpperFacade}=await import('/scripts/checks/building/exterior/check_facade.mjs');
    const {checkPhotoFacade}=await import('/scripts/checks/building/exterior/check_photo_facade.mjs');
    const {checkEntranceLink}=await import('/scripts/checks/building/exterior/check_outdoor.mjs');
    const {checkHandrailJoints,checkStairSoffits,checkWallSideRails}=await import('/scripts/checks/building/stairs/check_stair_details.mjs');
    const {checkStairEnclosures}=await import('/scripts/checks/building/stairs/check_stair_enclosures.mjs');
    const {checkStairTravel,checkLandingEnclosureJoints}=await import('/scripts/checks/building/stairs/check_stair_travel.mjs');
    return {joints:checkExteriorJoints(h,THREE,polygonEdges,facadeSegments,inPolygon),
      tower:checkUpperFacade(h,THREE,polygonEdges),photoFacade:checkPhotoFacade(h,THREE),entrances:checkEntranceLink(h,THREE),
      handrails:checkHandrailJoints(h,THREE),soffits:checkStairSoffits(h,THREE,stairs),
      wallRails:checkWallSideRails(h,THREE,stairs),enclosures:checkStairEnclosures(h,THREE,stairs,geometry),
      landingJoints:checkLandingEnclosureJoints(h,THREE,stairs),travel:checkStairTravel(h,THREE,stairs)};
  })()`,120000);
  const captureFacadeAndStairs = async prefix => {
    for (const [name,position] of [
      ['tower-full',[1,42,51.7,39,13,-.35,.66]],
      ['tower-east-chamfer',[1,70,37,56,12,-.35,.52]],
      ['tower-courtyard',[1,12.6,24,16.45,23.5,-.023,1.04]],
      ['southwest-colonnade',[1,-7,57,13,39,-.35,.38]],
      ['southwest-open-roof',[3,12.5,41.6,12.5,44,9,.8]],
      ['facade-setback-joint',[2,32,33,41,29.8,7,.05]],
      ['facade-approach-edge',[1,47,48.8,45.7,46.3,-.35,-.45]],
      ['inpatient-high-canopy',[1,32,38,35.2,35.4,-.04,.76]],
      ['entrance-link',[1,30.4,37.51,42,32.6,-.04,.12]],
      ['stair-smooth-soffit',[1,11.1,2.05,14.5,1.25,0,.20]],
      ['stair-half-landing',[1,15.75,2.05,14.8,1.34,2.25,-.15]],
    ]) {
      await evaluate('window.__hospital.go('+position.join(',')+')');
      await frames(400); screenshots.push(await capture(prefix+name));
    }
    for (const floor of [1,2,3]) for (const [id,pose] of [
      ['lt1',[48.3,10.8,51.8,8.7]],['lt2',[10.95,1.9,16.5,2.5]],['lt3',[15.2,30.4,20.8,31.8]],
    ]) {
      await evaluate('window.__hospital.go('+[floor,...pose,(floor-1)*4.5,.22].join(',')+')');
      await frames(400); screenshots.push(await capture(prefix+'stair-'+id+'-'+floor+'f'));
    }
    for (const [name,pose] of [
      ['stair-lt2-header',[2,11.1,.5,10.939,2.7,4.5,.45]],
      ['stair-lt2-column',[1,15.8,1.95,16.65,.3,2.25,.12]],
      ['stair-lt1-platform',[2,51.7,9.7,52.8,11.02,6.75,-.55]],
    ]) {
      await evaluate('window.__hospital.go('+pose.join(',')+')');
      await frames(400); screenshots.push(await capture(prefix+name));
    }
  };
  scene.facadeAndStairs = await checkFacadeAndStairs();
  await captureFacadeAndStairs('');
  scene.stairEntries = await evaluate(`(async()=>{
    const THREE=await import('/node_modules/three/build/three.module.js');
    return {navigation:(${checkStairEntries.toString()})(window.__hospital,THREE),
      rendering:(${checkStairEntryRendering.toString()})(window.__hospital,THREE)};
  })()`);
  await frames(400); screenshots.push(await capture('lt2-stair-threshold'));
  scene.pharmacyAccess = await evaluate(`(async()=>{
    const THREE=await import('/node_modules/three/build/three.module.js');
    return (${checkPharmacyAccess.toString()})(window.__hospital,THREE);
  })()`);
  await frames(400); screenshots.push(await capture('pharmacy-north-platform'));
  scene.inpatientCanopy = await evaluate(`(async()=>{
    const THREE=await import('/node_modules/three/build/three.module.js');
    return (${checkInpatientCanopy.toString()})(window.__hospital,THREE);
  })()`);
  await evaluate('window.__hospital.go(1,42,33.1,42,36,0,.64)');
  await frames(400); screenshots.push(await capture('inpatient-canopy-ceiling'));
  scene.sky = await evaluate(`(async()=>{
    const THREE=await import('/node_modules/three/build/three.module.js');
    return await (${checkDynamicSky.toString()})(window.__hospital,THREE);
  })()`);
  await frames(400); screenshots.push(await capture('dynamic-blue-sky'));
  const glazingViews = [
    ['north-fire-window', [3,36.6,.85,36.6,-1.3,9,-.08]],
    ['sampling-column', [2,18.8,.78,20.4,.78,4.5,-.08]],
    ['injection-glass-corner', [2,14,15.2,15.65,17.1,4.5,-.06]],
    ['ward-washing-glass', [3,28.9,21.4,28.9,23,9,-.08]],
    ['southeast-window', [2,58.5,16.2,59,17.1,4.5,0]],
    ['court-west-assembly', [1,7.75,19.05,8.73,20.9,0,-.06]],
    ['court-north-assembly', [1,8.0,15.8,9.6,16.8,0,-.03]],
    ['court-diagonal-assembly', [3,12.8,18.1,14.7,20.3,9,-.05]],
    ['clinic-screen-joint', [1,2.9,14.8,1.4055,14.54,0,-.04]],
    ['treatment-glass-assembly', [3,4.6,26.4,3.6,28.7,9,-.05]],
    ['dsa-observation-assembly', [2,12.55,37.2,17.9,39,4.5,-.10]],
  ];
  const captureGlazing = async prefix => {
    for (const [name, position] of glazingViews) {
      await evaluate('window.__hospital.go('+position.join(',')+')');
      await frames(400); screenshots.push(await capture(prefix+name));
    }
  };
  await captureGlazing('glazing-');
  const checkMedicalDoorUI = async mobile => {
    let pedals = 0, handles = 0, swings = 0;
    const pedalCount = await evaluate('window.__hospital.built[1].doorControls.length');
    for (let i = 0; i < pedalCount; i++) {
      await evaluate(`(()=>{
        const h=window.__hospital,b=h.built[1],c=b.doorControls[${i}];
        document.querySelector('input[name=doorMode][value=manual]').click();
        for(const door of b.doors){door.hold=0;door.update(10,null,'manual')}
        const yaw=c.root.rotation.y,nx=Math.sin(yaw),nz=Math.cos(yaw);
        const p=[0,-.16,.16].map(t=>({x:c.root.position.x+nx*.80+nz*t,z:c.root.position.z+nz*.80-nx*t}))
          .find(p=>b.collision.clear(p.x,p.z)&&c.canReach(p));
        if(!p)throw new Error('脚踏交互缺少可站立来向：'+${i});
        h.go(2,p.x,p.z,c.x,c.z,4.5,-.65);
      })()`);
      await frames(220);
      assert.ok(await evaluate(`!document.getElementById('interact').hidden&&/脚踩开门|Foot switch/.test(document.getElementById('interactText').textContent)`),
        'Wall foot switch must show its own interaction prompt: '+i);
      if (mobile) {
        const point = await buttonCenter('#interact');
        await command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...point, id: 1 }] });
        await command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else if (i % 2 === 0) {
        await key('keyDown', 'KeyE'); await key('keyUp', 'KeyE');
      } else await evaluate(`document.getElementById('interact').click()`);
      await frames(500);
      assert.ok(await evaluate(`window.__hospital.built[1].doorControls[${i}].door.open>.99`), 'Foot-switch prompt did not open its door: '+i);
      pedals++;
    }
    for (const [floor,x,z,nx,nz] of [[1,22.0495,5.689,0,1],[1,33.2695,5.689,0,1],
      [2,2.4425,24.691,0,-1],[2,1.1475,31.001,0,1],[2,15.949,35.399,0,-1]]) {
      await evaluate(`(()=>{
        const h=window.__hospital,b=h.built[${floor-1}];
        for(const d of b.doors){d.hold=0;d.update(10,null,'manual')}
        h.go(${floor},${x}+${nx}*.90,${z}+${nz}*.90,${x},${z},${(floor-1)*4.5},-.12);
      })()`);
      await frames(220);
      assert.ok(await evaluate(`!document.getElementById('interact').hidden&&/拉手开门|Pull handle/.test(document.getElementById('interactText').textContent)`),
        'Medical sliding door must retain its handle interaction');
      if (mobile) {
        const point = await buttonCenter('#interact');
        await command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...point, id: 1 }] });
        await command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else await evaluate(`document.getElementById('interact').click()`);
      await frames(500);
      assert.ok(await evaluate(`window.__hospital.built[${floor-1}].doors.find(d=>Math.hypot(d.x-${x},d.z-${z})<.002).open>.99`),
        'Handle prompt did not open the sliding door');
      handles++;
    }
    await evaluate(`(()=>{const h=window.__hospital,b=h.built[1];for(const d of b.doors){d.hold=0;d.update(10,null,'manual')}
      h.go(2,22.2,36.6435,21.3,36.6435,4.5,-.12)})()`);
    await frames(220);
    assert.ok(await evaluate(`!document.getElementById('interact').hidden&&/DSA/.test(document.getElementById('interactText').textContent)`),
      'DSA inward single door must expose the ordinary opening prompt');
    if (mobile) {
      const point = await buttonCenter('#interact');
      await command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...point, id: 1 }] });
      await command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else { await key('keyDown', 'KeyE'); await key('keyUp', 'KeyE'); }
    await frames(500);
    assert.ok(await evaluate(`window.__hospital.built[1].doors.find(d=>Math.hypot(d.x-21.3,d.z-36.6435)<.002).open>.99`),
      'DSA single-door prompt must open the inward leaf');
    swings++;
    await evaluate(`(()=>{const h=window.__hospital;h.go(1,17.157,43,17.157,37.7);for(const b of h.built)for(const d of b.doors){d.hold=0;d.update(10,null,'manual')}document.querySelector('input[name=doorMode][value=auto]').click()})()`);
    return { pedals, handles, swings, touch: mobile };
  };
  const medicalDoorUI = await checkMedicalDoorUI(false);
  console.error('Checking desktop controls, room jumps and rendered views.');
  const tap = async point => {
    await command('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...point,id:1}]});
    await command('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  };
  const mapView = async (floor, name, mobile = false) => {
    if (mobile) {
      await tap(await buttonCenter('#openGuide')); await frames(50);
      await tap(await buttonCenter(`#guideTabs button:nth-child(${floor})`)); await frames(50);
      const point = await evaluate(`(()=>{
        const button=[...document.querySelectorAll('#viewList button')].find(b=>b.querySelector('strong')?.textContent===${JSON.stringify(name)});
        if(!button)return null;button.closest('details').open=true;button.scrollIntoView({block:'center'});const r=button.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};
      })()`);
      assert.ok(point,'触屏房间目录缺少：'+name); await frames(50); await tap(point);
       await evaluate(`new Promise(resolve=>{function tick(){if(!document.getElementById('guide').open&&!document.getElementById('scene').hasAttribute('aria-busy'))return resolve();requestAnimationFrame(tick);}tick();})`);
      assert.equal(await evaluate('document.getElementById("guide").open'),false,'触屏房间跳转失败：'+name);
    } else {
      assert.equal(await evaluate(`(async()=>{
        document.getElementById('openGuide').click();document.querySelectorAll('#guideTabs button')[${floor-1}].click();
        const button=[...document.querySelectorAll('#viewList button')].find(b=>b.querySelector('strong')?.textContent===${JSON.stringify(name)});
        if(!button)return false;button.click();
         await new Promise(resolve=>{function tick(){if(!document.getElementById('guide').open&&!document.getElementById('scene').hasAttribute('aria-busy'))return resolve();requestAnimationFrame(tick);}tick();});
        return true;
      })()`),true,'楼层地图房间不可用：'+name);
    }
    await frames(220);
  };
  let offlineReview = false;
  const mapPose = () => evaluate('({...window.__auditMapPose})');
  const turnReview = async (yaw, pitchDelta = 0) => {
    const before = await mapPose();
    const delta = Math.atan2(Math.sin(yaw-before.yaw),Math.cos(yaw-before.yaw));
    if(Math.abs(delta)<.0015&&Math.abs(pitchDelta)<.0015)return;
    const dx = -delta/(.00217*1.32), dy = -pitchDelta/(.00217*1.32);
    const steps = Math.max(1,Math.ceil(Math.abs(dx)/500));
    for (let i=0;i<steps;i++) {
      await mouse('mousePressed',700,420,1,'left'); await frames(25);
      // A correction of only a few pixels must still count as a drag. An
      // accidental click on the scene can open the nearby device dialog.
      if(Math.hypot(dx/steps,dy/steps)<=6){
        await mouse('mouseMoved',712,420,1); await frames(25);
      }
      await mouse('mouseMoved',700+dx/steps,420+dy/steps,1); await frames(25);
      await mouse('mouseReleased',700+dx/steps,420+dy/steps,0,'left');
    }
    await frames(160);
  };
  let offlineWalkSegments = 0;
  const walkReview = async target => {
    const recent = [];
    for(let attempt=0;attempt<60;attempt++) {
      const at=await mapPose(),distance=Math.hypot(at.x-target[0],at.z-target[1]);
      recent.push({at,distance});if(recent.length>6)recent.shift();
      if(distance<.045){offlineWalkSegments++;return;}
      await turnReview(Math.atan2(at.x-target[0],at.z-target[1]));
      // CDP dispatch and frame waits add travel time. Shorten the pulse near
      // the target so repeated corrections do not overshoot in both directions.
      await key('keyDown','KeyW');
      try { await frames(Math.min(450,Math.max(1,distance/1.72*700-35))); }
      finally { await key('keyUp','KeyW'); }
      await frames(180);
      const next=await mapPose();
      assert.ok(Math.hypot(next.x-at.x,next.z-at.z)>.002,'离线检查路径受阻：'+JSON.stringify({target,at,next}));
    }
    throw new Error('离线检查路径无法到达：'+JSON.stringify({target,recent}));
  };
  const clinicalView = async (name, mobile = false) => {
    const fixed=REVIEW_VIEWS[name];
    if(!fixed) return mapView(2,name,mobile);
    if(!offlineReview) {
      await evaluate(`window.__hospital.go(...${JSON.stringify(fixed)})`); await frames(220); return;
    }
    const route=reviewRoutes[name]; assert.ok(route,'离线检查缺少房间路径：'+name);
    await mapView(route.floor,route.roomName);
    const start=await mapPose();
    assert.ok(Math.hypot(start.x-route.anchor.x,start.z-route.anchor.z)<.01,'离线房间站位与被测场景不一致');
    for(const point of route.points)await walkReview(point);
    const at=await mapPose();
    await turnReview(Math.atan2(at.x-fixed[3],at.z-fixed[4]),fixed[6]-route.anchor.pitch);
    await frames(220);
  };
  const captureDirectory = async (prefix, mobile = false) => {
    let groups=0,rooms=0;
    for(const catalog of roomCatalog) {
      for(const view of catalog.views) {
        await mapView(catalog.floor,view.name,mobile);
        const at=offlineReview?await mapPose():await pose();
        assert.ok(Math.hypot(at.x-view.x,at.z-view.z)<.01,'房间观察点位置错误：'+view.name); rooms++;
      }
      await evaluate(`document.getElementById('openGuide').click();document.querySelectorAll('#guideTabs button')[${catalog.floor-1}].click();document.querySelector('#viewList').scrollTop=0`);
      const headings=await evaluate("[...document.querySelectorAll('#viewList h4')].map(h=>h.textContent)");
      assert.deepEqual(headings,catalog.groups.map(g=>g.name),'功能区标题或顺序错误'); groups+=headings.length;
      await frames(150); screenshots.push(await capture(prefix+'-directory-'+catalog.floor+'f'));
      await evaluate("document.getElementById('guide').close()");
    }
    return {groups,rooms,jumps:rooms,touch:mobile};
  };
  const clinicalUI = async (mobile, prefix) => {
    let actions=0;
    for(const [name,prompt,id,messages] of [
      ['手术室内嵌设备','无影灯亮度','or-light',['无影灯亮度 65%','无影灯亮度 35%','无影灯亮度 100%']],
      ['手术室计时控制','手术／麻醉计时','or-timer',['手术／麻醉计时已暂停','手术／麻醉计时已继续']],
      ['DSA灯光控制','DSA术野照明','dsa-light',['DSA术野照明亮度 65%','DSA术野照明亮度 35%','DSA术野照明亮度 100%']],
      ['DSA计时控制','DSA手术／麻醉计时','dsa-timer',['DSA手术／麻醉计时已暂停','DSA手术／麻醉计时已继续']],
    ]) {
      await clinicalView(name,mobile);
      assert.ok(await evaluate(`!document.getElementById('interact').hidden&&document.getElementById('interactText').textContent.includes(${JSON.stringify(prompt)})`),
        '手术中控观察点须提供对应交互：'+name);
      for(const [i,message] of messages.entries()) {
        if(mobile) {
          const p=await buttonCenter('#interact');
          await command('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...p,id:1}]});
          await command('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        } else if(i%2===0) { await key('keyDown','KeyE');await key('keyUp','KeyE'); }
        else await evaluate(`document.getElementById('interact').click()`);
        await frames(150);
        assert.equal(await evaluate(`document.getElementById('toast').textContent`),message,'中控操作须联动状态并提供反馈：'+name);
        if(i===0||i===messages.length-1&&messages.length===3) screenshots.push(await capture(prefix+'-'+id+'-'+i));
        actions++;
      }
    }
    return {controls:4,actions,touch:mobile};
  };
  const captureClinical = async (prefix, mobile = false) => {
    for(const [id,name] of [['or-overview','急诊手术室'],['or-lights','手术室灯床细节'],['or-wall','手术室内嵌设备'],
      ['scrub-prep','刷手准备'],['dsa-service-wall','DSA护理与导管储物'],['dsa-anesthesia','DSA麻醉与辅助设备'],
      ['or-north','手术室北墙储物'],['or-south','手术室南墙护理与保温'],['or-corner','手术室圆弧墙角'],
      ['dsa-north','DSA北墙护理与储物'],['dsa-south','DSA南墙储物与保温'],['dsa-corner','DSA圆弧墙角']]) {
      await clinicalView(name,mobile);screenshots.push(await capture(prefix+'-'+id));
    }
  };
  const captureCare = async (prefix, mobile = false) => {
    const views = [['duty-south','急诊值班室'],['duty-east','东侧急诊值班室'],
      ['meeting','急诊示教会议室'],['lectern','示教会议室讲台'],
      ['adult-overview','成人输液区'],['child-overview','儿童输液区'],
      ['adult-detail','成人输液座椅细节'],['child-detail','儿童输液座椅细节']];
    for (const [id,name] of views) {
      await clinicalView(name,mobile);
      await frames(400); screenshots.push(await capture(prefix+'-'+id));
    }
    return {views:views.length,roomViews:5,inspectionViews:3,touch:mobile};
  };
  const captureCritical = async prefix => {
    for(const [id,name] of [['resus-overview','抢救大厅总览'],['resus-bed','抢救病床近景'],
      ['eicu-bed','EICU病床近景'],['eicu-bridge','EICU吊梁']]) {
      await evaluate(`window.__hospital.go(...${JSON.stringify(REVIEW_VIEWS[name])})`);
      await frames(400); screenshots.push(await capture(prefix+'-'+id));
    }
    await mapView(3,'EICU',prefix.includes('mobile'));screenshots.push(await capture(prefix+'-eicu-overview'));
  };
  scene.clinicalUI=await clinicalUI(false,'clinical-desktop');
  await captureClinical('clinical-desktop');
  scene.careViews=await captureCare('care-desktop');
  await captureCritical('critical-desktop');
  scene.desktopDirectory=await captureDirectory('rooms-desktop');
  for (const [name,position,open] of [
    ['surgery-entrance',[2,4.45,23.05,2.70,24.691,4.5,-.12],false],
    ['surgery-foot-switch',[2,1.85,23.65,1.483,24.60,4.5,-.67],false],
    ['surgery-open',[2,4.45,23.05,2.70,24.691,4.5,-.12],true],
    ['surgery-south-door',[2,2.8,32.5,1.1475,31.001,4.5,-.16],false],
    ['dsa-entrance',[2,17.3,33.2,15.949,35.399,4.5,-.10],false],
    ['dsa-foot-switch',[2,15.65,34.45,14.988,35.31,4.5,-.70],false],
    ['dsa-open',[2,17.3,33.2,15.949,35.399,4.5,-.10],true],
    ['surgery-embedded-display',[2,2.4425,23.40,2.4425,24.691,4.5,.45],false],
    ['surgery-track-cap-left',[2,1.15,23.60,1.64,24.691,4.5,.57],false],
    ['surgery-track-cap-right',[2,4.45,23.45,4.66,24.51,4.5,.56],false],
    ['ct-exterior-track',[1,22.6,7.2,22.0495,5.689,0,.23],false],
    ['dr-exterior-track',[1,33.8,7.2,33.2695,5.689,0,.23],false],
    ['ct-open',[1,22.6,7.2,22.0495,5.689,0,.10],true],
    ['dsa-side-swing',[2,22.5,36.7,21.3,36.6435,4.5,-.10],true],
    ['surgery-wash-swing',[2,1.5,26.65,-.030,26.3315,4.5,-.10],true],
    ['dsa-clear-entry',[2,15.949,36.3,17.90,39.00,4.5,-.06],false],
    ['dsa-suite',[2,19.85,41.65,17.90,39.00,4.5,-.08],false],
    ['dsa-trolley-support',[2,19.25,41.80,20.56,41.05,4.5,-.52],false],
    ['dsa-interior-without-direction-board',[2,15.95,37.10,15.95,35.399,4.5,.20],false],
    ['dsa-bed-front',[2,17.90,42.80,17.90,39.00,4.5,-.13],false],
    ['dsa-carm-support',[2,15.45,40.65,17.30,39.00,4.5,.12],false],
    ['dsa-observation-glass',[2,16.20,37.20,14.46,37.20,4.5,-.02],false],
    ['dsa-equipment-and-beam',[2,20.20,40.90,17.90,39.00,4.5,-.15],false],
    ['dsa-control-console',[2,12.55,37.2,14.46,37.2,4.5,-.15],false],
    ['cad-rest-room-clearance',[2,17.55,25.20,17.05,26.15,4.5,-.18],false],
    ['dsa-side-cad-clearance',[2,23.0,38.3,21.3,36.65,4.5,-.06],false],
    ['surgery-gateway',[2,7.1,23.749,4.801,23.749,4.5,.20],false],
  ]) {
    await evaluate(`(()=>{const h=window.__hospital;document.querySelector('input[name=doorMode][value=manual]').click();
      for(const b of h.built)for(const d of b.doors){d.hold=0;d.update(10,null,'manual');if(${open}&&b.floor.id===${position[0]})d.activate()}
      h.go(${position.join(',')});})()`);
    await frames(500);screenshots.push(await capture(name));
  }
  await evaluate(`document.querySelector('input[name=doorMode][value=auto]').click()`);
  for (const v of scene.areaGates.viewpoints) {
    const [x,y,z]=v.position,[lookX,lookY,lookZ]=v.lookAt;
    const pitch=Math.atan2(lookY-y,Math.hypot(lookX-x,lookZ-z));
    await evaluate('window.__hospital.go('+[v.floor,x,z,lookX,lookZ,y-1.67,pitch].join(',')+')');
    await frames();screenshots.push(await capture('gateway-'+v.floor+'f-'+v.id+'-'+v.side));
  }
  for (const v of scene.directionPlacement.viewpoints.filter(v => !v.title.startsWith('区域导向'))) {
    const [x,y,z]=v.position,[lookX,lookY,lookZ]=v.lookAt;
    const pitch=Math.atan2(lookY-y,Math.hypot(lookX-x,lookZ-z));
    await evaluate('window.__hospital.go('+[v.floor,x,z,lookX,lookZ,y-1.67,pitch].join(',')+')');
    await frames();screenshots.push(await capture('direction-'+v.floor+'f-'+v.title));
  }
  for(const [floor,name] of [[1,'急诊大厅左侧门导向'],[1,'急诊大厅右侧门导向'],[2,'输液区入口导向'],[3,'病区入口导向']]){
    await evaluate(`window.__hospital.go(...${JSON.stringify(REVIEW_VIEWS[name])})`);
    await frames();screenshots.push(await capture('gateway-view-'+floor+'-'+name));
  }
  await evaluate('window.__hospital.go(1,42,10.8,42,4.5)'); await frames(); screenshots.push(await capture('restroom-entrances'));
  await evaluate('window.__hospital.go(1,3.85,31.2,1.35,32.29,0,-.12)'); await frames(); screenshots.push(await capture('instrument-cabinet'));
  await evaluate('window.__hospital.go(1,9.15,6.92,4.25,6.90,0,-.18)'); await frames(); screenshots.push(await capture('pharmacy-window'));
  await evaluate('window.__hospital.go(1,8.95,7.48,6.45,6.89,0,-.57)'); await frames(); screenshots.push(await capture('pharmacy-waiting'));
  await evaluate('window.__hospital.go(1,3.85,4.82,4.00,7.1,0,-.12)'); await frames(); screenshots.push(await capture('pharmacy-interior'));
  for (const [name, file] of [['急诊眼科', 'ophthalmology'], ['急诊耳鼻喉科', 'ent'], ['急诊口腔科', 'dentistry'], ['急诊妇科', 'gynecology']]) {
    await evaluate(`(()=>{const h=window.__hospital,v=h.built[0].floor.views.find(v=>v.name===${JSON.stringify(name)});
      h.go(1,v.x,v.z,v.lookX,v.lookZ,undefined,v.pitch)})()`);
    await frames(); screenshots.push(await capture(file));
  }
  for (const [name, position] of [
    ['dentistry-spare-stool', [1,4.92,17.08,5.66,18.29,0,-.35]],
    ['ophthalmology-eye-chart', [1,4.65,24.22,3.85,22.82,0,-.02]],
    ['dentistry-staff-aisle', [1,5.35,18.30,1.405,17.86,0,-.26]],
    ['gynecology-door-privacy', [1,6.65,10.8965,2.03,9.64,0,-.15]],
    ['gynecology-workstation', [1,3.18,9.57,4.59,9.57,0,-.43]],
    ['dentistry-staff-wardrobe', [1,1.08,17.86,.63,15.6,0,-.12]],
  ]) {
    await evaluate('window.__hospital.go('+position.join(',')+')');
    await frames(); screenshots.push(await capture(name));
  }
  for (const [name, file] of [['急诊儿科', 'pediatrics-interior'], ['儿科值班室', 'pediatrics-staff-room']]) {
    await evaluate(`(()=>{const h=window.__hospital,v=h.built[1].floor.views.find(v=>v.name===${JSON.stringify(name)});
      h.go(2,v.x,v.z,v.lookX,v.lookZ,undefined,v.pitch)})()`);
    await frames(); screenshots.push(await capture(file));
  }
  for(const [name,position] of [
    ['pediatrics-cad-wall',[2,7.55,23.5,5.8,19.5,4.5,.018]],
    ['pediatrics-display-gap',[2,7.45,22.15,6.128,20.699,4.5,.12]],
    ['pediatrics-door-glass',[2,7.45,22.15,6.128,20.699,4.5,-.05]],
    ['courtyard-sill-1f',[1,7.85,27,8.811,25.6,0,-.65]],
    ['courtyard-sill-2f',[2,7.85,27,8.811,25.6,4.5,-.65]],
    ['courtyard-sill-3f',[3,7.85,27,8.811,25.6,9,-.65]],
    ['courtyard-facade-2f',[2,7.85,25.5,13,22,4.5,-.35]],
    ['courtyard-crack-overlook',[2,7.95,26.5,16.3,22.4,4.5,-.52]],
    ['courtyard-corner-1f',[1,14.6,23.1,16.3,22.4,0,.02]],
    ['courtyard-corner-3f',[3,14.6,23.1,16.3,22.4,9,.02]],
    ['routes-hall-junctions',[1,13.6,38.8,8.5,36.8,0,-.55]],
    ['routes-resuscitation',[1,17.15,41.4,22.47,37.15,0,-.45]],
    ['routes-long-corridor',[1,7.5,33,7.5,7,0,-.16]],
    ['routes-imaging-turn',[1,7.65,10.4,10,6.8,0,-.55]],
    ['routes-inpatient',[1,42.2,28.8,44,16.1,0,-.32]],
    ['routes-lab-surgery-junction',[2,10.8,6.8,7.35,9,4.5,-.60]],
    ['routes-surgery',[2,7.4,19.5,7.35,25,4.5,-.4]],
    ['routes-dsa',[2,10,34,15.95,34,4.5,-.45]],
    ['routes-ward',[3,37,15.2,26.8,15.2,9,-.3]],
    ['routes-eicu',[3,8.4,15.2,7.35,20,9,-.5]],
    ['courtyard-facade-3f',[3,7.85,25.5,13,22,9,-.35]],
    ['courtyard-office-3f',[3,18.5,23.85,16.1,23.85,9,.018]],
    ['courtyard-office-outside-3f',[3,14.3,23.85,17.5,23.85,9,.018]],
    ['courtyard-rest-room-2f',[2,18.2,28.1,16.1,27.9,4.5,.018]],
    ['courtyard-west-fire-2f',[2,7.65,20.6,10.2,20.6,4.5,.018]],
    ['courtyard-north-fire-3f',[3,9.43,15.9,9.43,18,9,-.10]],
    ['courtyard-diagonal-fire-1f',[1,13.0,17.45,11.9,18.6,0,.018]],
    ['resuscitation-diagonal-beds',[1,16.8,17.1,13.9,17.3,0,-.35]],
    ['green-entry-sign',[1,17.157,43,17.157,37.7,0,.06]],
    ['centred-elevator-sign',[1,7.35,19.3,7.35,8.5,0,.12]],
    ['pharmacy-gynaecology-signs',[1,7.98,12.9,7.98,8.6,0,.19]],
    ['red-resuscitation-tags',[1,22.6,31.1,22.6,26.8,0,.16]],
    ['green-eicu-direction',[3,8.3,20,8.3,15.64,9,.12]],
    ['blue-eicu-identity-front',[3,3.8,25.08,.94,25.08,9,.12]],
    ['blue-eicu-identity-back',[3,-1.7,25.08,.94,25.08,9,.22]],
    ['eicu-treatment-glass',[3,1.90,28.3,3.6,30.6,9,.04]],
    ['eicu-treatment-north-glass',[3,4.10,26.45,4.20,28.5,9,-.08]],
    ['eicu-store-white-wall',[3,2.50,33.35,3.60,34.3,9,.018]],
  ]){
    await evaluate('window.__hospital.go('+position.join(',')+')');await frames();screenshots.push(await capture(name));
  }
  const signTextures=()=>evaluate(`(async()=>{
    const THREE=await import('/node_modules/three/build/three.module.js');
    return (${checkHangingSigns.toString()})(window.__hospital,THREE,true).textures;
  })()`);
  const desktopSignTextures=await signTextures();

  await command('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  console.error(`Checking touch emulation, clinical/care suites and all ${roomCatalog.reduce((count, floor) => count + floor.views.length, 0)} room jumps.`);
  await command('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const mobileLoad = loaded();
  await command('Page.reload'); await mobileLoad; await ready();
  scene.mobileComputerScreens = await computerScreens();
  assert.deepEqual(scene.mobileComputerScreens, scene.computerScreens, 'Desktop and touch must use the same monitor geometry');
  assert.deepEqual(await signTextures(), desktopSignTextures.map(face => ({ ...face,
    width: Math.max(1, Math.round(face.width * .5)), height: Math.max(1, Math.round(face.height * .5)) })),
  'Touch signs must retain content/palette with half-resolution textures');
  const touch = (type, point) => command('Input.dispatchTouchEvent', { type, touchPoints: point ? [{ ...point, id: 1 }] : [] });
  await touch('touchStart', await buttonCenter('#enter')); await touch('touchEnd');
  for (const [code, axis, direction] of walkingKeys) {
    const before = await pose();
    await touch('touchStart', await buttonCenter(`[data-move="${code}"]`)); await frames(); await touch('touchEnd');
    assert.ok(((await pose())[axis] - before[axis]) * direction > 0, `Chrome touch: ${code} must move in the correct direction`);
    await stopCheck(`Chrome touch: releasing ${code} must stop movement`);
  }
  const mobileMedicalDoorUI = await checkMedicalDoorUI(true);
  const mobileDsaSuite = await evaluate(`(async()=>{
    const THREE=await import('/node_modules/three/build/three.module.js');
    return (${checkDsaSuite.toString()})(window.__hospital,THREE);
  })()`);
  const mobileClinicalSuite = await evaluate(`(async()=>{
    const h=window.__hospital,THREE=await import('/node_modules/three/build/three.module.js');
    return {scrub:(${checkScrubStations.toString()})(h,THREE),operating:(${checkOperatingRoom.toString()})(h,THREE),
      dsaFittings:(${checkDsaFittings.toString()})(h,THREE),shell:(${checkClinicalShell.toString()})(h,THREE)};
  })()`, 180000);
  scene.mobileCareSuite = await evaluate(`(async()=>{
    const h=window.__hospital,THREE=await import('/node_modules/three/build/three.module.js');
    const {currentRoom}=await import('/src/interaction/navigation/room-location.js');
    const {inPolygon}=await import('/scripts/checks/shared/scene-geometry.mjs'),{footprintsOverlap}=await import('/src/scene/spatial/opening-clearance.js');
    const {shaftAtDoor}=await import('/src/building/structure/service-shafts.js');
    const dutyLayouts=await (await fetch('/src/spaces/staff/duty-layouts.json')).json();
    const privateRestrooms=await (await fetch('/src/spaces/restrooms/private-layouts.json')).json();
    const {updateEquipmentRooms}=await import('/src/render/screens/network-leds.js');
    const {RESTROOMS,restroomAtDoor}=await import('/src/spaces/restrooms/public-layouts.js');
    const {drawIcon}=await import('/src/ui/icons.js');
    const {checkCriticalCurtains}=await import('/scripts/checks/spaces/critical-care/check_critical_curtains.mjs');
    const {checkCurtainMotion}=await import('/scripts/checks/spaces/placement/check_curtain_motion.mjs');
    return {shafts:(${checkServiceShafts.toString()})(h,THREE,inPolygon,shaftAtDoor),staffMeeting:(${checkCareSpaces.toString()})(h,THREE),
      serviceRooms:(${checkServiceRooms.toString()})(h,THREE,await (await fetch('/src/spaces/service/support/layouts.json')).json(),inPolygon),
      computerPeripherals:(${checkComputerPeripherals.toString()})(h,THREE),
      officeDevices:(${checkOfficeDevices.toString()})(h,THREE,inPolygon),
      imagingReading:(${checkImagingReading.toString()})(h,THREE,await (await fetch('/src/spaces/imaging/reading/layouts.json')).json(),inPolygon,currentRoom),
      eicuRestroom:(${checkEicuRestroom.toString()})(h,THREE,RESTROOMS),
      offices:(${checkOffices.toString()})(h,THREE,await (await fetch('/src/spaces/staff/offices/layouts.json')).json(),inPolygon,currentRoom),
      privateRestrooms:(${checkPrivateRestrooms.toString()})(h,THREE,privateRestrooms,inPolygon),
      accessibleIcon:(${checkAccessibleIcon.toString()})(drawIcon),
      restroomSigns:(${checkRestroomSigns.toString()})(h,THREE,RESTROOMS,restroomAtDoor),
      ultrasoundRest:(${checkUltrasoundRest.toString()})(h,THREE),
      equipment:(${checkEquipmentRooms.toString()})(h,THREE,inPolygon,updateEquipmentRooms),
      dutyLayouts:(${checkDutyLayouts.toString()})(h,THREE,dutyLayouts,inPolygon),
      infusion:(${checkInfusionSuite.toString()})(h,THREE,inPolygon,footprintsOverlap),
      critical:(${checkCriticalCare.toString()})(h,THREE,inPolygon), criticalCurtains:checkCriticalCurtains(h,THREE),
      curtainMotion:checkCurtainMotion(h)};
  })()`, 180000);
  scene.mobileClinicalUI=await clinicalUI(true,'clinical-mobile');
  await captureClinical('clinical-mobile',true);
  scene.mobileCareViews=await captureCare('care-mobile',true);
  await captureCritical('critical-mobile');
  scene.mobileDirectory=await captureDirectory('rooms-mobile',true);
  console.error('Touch room jumps passed; checking door tracks and glazing.');
  const mobileMedicalTrackRendering = await evaluate(`(async()=>{
    const THREE=await import('/node_modules/three/build/three.module.js');
    return (${checkMedicalTrackRendering.toString()})(window.__hospital,THREE);
  })()`);
  const mobileEicuGlazing = await evaluate(`(async()=>{
    const THREE=await import('/node_modules/three/build/three.module.js');
    return (${checkEicuGlazing.toString()})(window.__hospital,THREE);
  })()`);
  const mobileGlazingAudit = {};
  for (const [name, check, args] of [
    ['screens', checkInteriorScreens], ['assemblies', checkWindowAssemblies], ['exterior', checkExteriorGlazing, [glazingJunctions]],
    ['northFireWindows', checkNorthFireWindows], ['all', checkAllGlazing, [glazingJunctions]],
  ]) {
    const began = performance.now();
    mobileGlazingAudit[name] = await evaluate(`(async()=>{
      const THREE=await import('/node_modules/three/build/three.module.js');
      return (${check.toString()})(window.__hospital,THREE,...${JSON.stringify(args ?? [])});
    })()`, 120000);
    console.error(`Touch glazing ${name} passed (${Math.round((performance.now() - began) / 1000)}s).`);
  }
  await captureGlazing('mobile-glazing-');
  for (const [name,position] of [
    ['mobile-surgery-door',[2,4.45,23.05,2.70,24.691,4.5,-.12]],
    ['mobile-dsa-door',[2,17.3,33.2,15.949,35.399,4.5,-.10]],
    ['mobile-dsa-bed-front',[2,17.90,42.80,17.90,39.00,4.5,-.13]],
    ['mobile-surgery-gateway',[2,7.1,23.749,4.801,23.749,4.5,.20]],
  ]) {
    await evaluate('window.__hospital.go('+position.join(',')+')');
    await frames();screenshots.push(await capture(name));
  }
  await evaluate('window.__hospital.go(1,7.98,16.1,7.98,8.6,0,.13)');await frames();screenshots.push(await capture('mobile-pharmacy-gynaecology-signs'));
  const mobileDentalUnit = await evaluate(`(async()=>{
    const h=window.__hospital,THREE=await import('/node_modules/three/build/three.module.js');
    const geometry=await import('/scripts/checks/shared/scene-geometry.mjs');
    const result=await (${checkDentalUnit.toString()})(h,THREE,geometry);
    const v=h.built[0].floor.views.find(v=>v.name==='急诊口腔科');
    h.go(1,v.x,v.z,v.lookX,v.lookZ,undefined,v.pitch);return result;
  })()`);
  await frames();screenshots.push(await capture('mobile-dentistry'));
  for(const [name,position,id] of [
    ['mobile-hall-left-gateway',[1,15.1,37.56,8.699,37.56,0,.15],'hall-clinics'],
    ['mobile-hall-right-gateway',[1,22,37.51,27.599,37.51,0,.18],'hall-inpatient'],
    ['mobile-infusion-gateway',[2,40.044,9.5,40.044,14.37,4.5,.24],'lift-infusion'],
    ['mobile-ward-gateway',[3,40.014,9.5,40.014,14.37,9,.24],'lift-ward'],
  ]){
    await evaluate('window.__hospital.go('+position.join(',')+')');await frames();
    const visible=await evaluate(`(async()=>{
      const h=window.__hospital,THREE=await import('/node_modules/three/build/three.module.js');
      let board;h.built[${position[0]-1}].group.traverse(o=>{if(o.userData.areaGate?.id===${JSON.stringify(id)}&&o.userData.areaGate.side===1)board=o});
      if(!board)return false;h.camera.updateMatrixWorld(true);
      return [-.5,.5].every(x=>[-.5,.5].every(y=>{
        const point=board.localToWorld(new THREE.Vector3(x*board.userData.sign.width,y*board.userData.sign.height,.021)).project(h.camera);
        return Math.abs(point.x)<.96&&Math.abs(point.y)<.96&&point.z>0&&point.z<1;
      }));
    })()`);
    assert(visible,'Mobile gateway viewpoint clips the sign: '+name);
    screenshots.push(await capture(name));
  }
  await evaluate('window.__hospital.go(3,3.8,25.08,.94,25.08,9,.12)');await frames();screenshots.push(await capture('mobile-blue-eicu-identity'));
  const mobileRoutes = await evaluate(`(async()=>{
    const h=window.__hospital,THREE=await import('/node_modules/three/build/three.module.js');
    return (${checkFloorGuides.toString()})(h,THREE);
  })()`);
  assert.equal(mobileRoutes.overviews,12,'Mobile must preserve entrance overview stickers');
  assert.equal(mobileRoutes.arrows,45,'Mobile must preserve corridor arrow stickers');
  for(const [name,position] of [
    ['mobile-ophthalmology-eye-chart',[1,4.65,24.22,3.85,22.82,0,-.02]],
    ['mobile-dentistry-spare-stool',[1,4.92,17.08,5.66,18.29,0,-.35]],
    ['mobile-courtyard-return',[2,7.95,26.5,16.3,22.4,4.5,-.52]],
    ['mobile-routes-long',[1,7.5,33,7.5,7,0,-.16]],
    ['mobile-routes-junction',[2,10.8,6.8,7.35,9,4.5,-.60]],
    ['mobile-routes-eicu',[3,8.4,15.2,7.35,20,9,-.5]],
    ['mobile-eicu-treatment-glass',[3,1.90,28.3,3.6,30.6,9,.04]],
    ['mobile-eicu-store-white-wall',[3,2.50,33.35,3.60,34.3,9,.018]],
  ]){
    await evaluate('window.__hospital.go('+position.join(',')+')');await frames();screenshots.push(await capture(name));
  }
  scene.mobileStairEntries = await evaluate(`(async()=>{
    const THREE=await import('/node_modules/three/build/three.module.js');
    return {navigation:(${checkStairEntries.toString()})(window.__hospital,THREE),
      rendering:(${checkStairEntryRendering.toString()})(window.__hospital,THREE)};
  })()`);
  await frames(400); screenshots.push(await capture('mobile-lt2-stair-threshold'));
  scene.mobileOutdoor = await evaluate(`(async()=>{
    const THREE=await import('/node_modules/three/build/three.module.js');
    return {pharmacy:(${checkPharmacyAccess.toString()})(window.__hospital,THREE),
      canopy:(${checkInpatientCanopy.toString()})(window.__hospital,THREE),
      sky:await (${checkDynamicSky.toString()})(window.__hospital,THREE)};
  })()`);
  await frames(400); screenshots.push(await capture('mobile-dynamic-blue-sky'));
  scene.mobileFacadeAndStairs = await checkFacadeAndStairs();
  await captureFacadeAndStairs('mobile-');
  await command('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await command('Emulation.setTouchEmulationEnabled', { enabled: false });
  const offlineLoad = loaded();
  console.error('Checking the production offline artifact, room directory and walking access to controls.');
  await command('Page.navigate', { url: new URL('../../../dist/index.html', import.meta.url).href }); await offlineLoad;
  const offline = await evaluate(`new Promise((resolve,reject)=>{const end=performance.now()+25000;function check(){const button=document.getElementById('enter');if(button&&!button.disabled){button.click();return resolve(!document.getElementById('hud').hidden&&document.getElementById('scene').width>0)}if(performance.now()>end)return reject(new Error('Offline build did not initialize'));requestAnimationFrame(check)}check()})`);
  assert.equal(offline, true, 'Offline single-file build must initialize without a server');
  assert.equal(await evaluate('typeof window.__hospital'),'undefined','Production must not expose its development scene interface');
   await evaluate(`window.__waitRoomJump=()=>new Promise((resolve,reject)=>{const end=performance.now()+20000;function tick(){if(!document.getElementById('guide').open&&!document.getElementById('scene').hasAttribute('aria-busy'))return resolve();if(performance.now()>end)return reject(new Error('Room preparation timeout'));requestAnimationFrame(tick);}tick();})`);
  await evaluate(`(${installReviewMapProbe.toString()})([-3.1,-2.75,70.4,49.9])`);
  offlineReview=true;
  const miniMapImage = () => evaluate('document.getElementById("miniCanvas").toDataURL()');
  await frames();
  const offlineStart = await miniMapImage();
  await key('keyDown', 'ShiftLeft', shift); await key('keyDown', 'ArrowUp', shift); await frames(320);
  await key('keyUp', 'ArrowUp', shift); await frames(240);
  const offlineStopped = await miniMapImage();
  assert.notEqual(offlineStopped, offlineStart, 'Offline: Shift+Up must change the map position');
  await frames();
  assert.equal(await miniMapImage(), offlineStopped, 'Offline: releasing forward must stop even with Shift held');
  await key('keyUp', 'ShiftLeft');
  const offlinePharmacy = await evaluate(`(async()=>{document.getElementById('openGuide').click();const button=[...document.querySelectorAll('#viewList button')].find(b=>/急诊药房取药窗口|Emergency Pharmacy Collection Window/.test(b.textContent));if(!button)return false;button.click();await window.__waitRoomJump();return true;})()`);
  assert.equal(offlinePharmacy, true, 'Offline build must include the pharmacy map viewpoint');
  await frames(); screenshots.push(await capture('pharmacy-offline'));
  const offlineEicu = await evaluate(`(async()=>{
    document.getElementById('openGuide').click();
    document.querySelectorAll('#guideTabs button')[2].click();
    const button=[...document.querySelectorAll('#viewList button')].find(b=>b.querySelector('strong')?.textContent==='EICU');
    if(!button)return false;
    button.click();await window.__waitRoomJump();return true;
  })()`);
  assert.equal(offlineEicu, true, 'Offline build must include the EICU map viewpoint');
  await frames(); screenshots.push(await capture('eicu-offline'));
  scene.offlineDirectory=await captureDirectory('rooms-offline');
  scene.offlineGlazingViews=[];
  for (const [floor, room, name, target] of [
    [1,'心电图室','clinic-screen-joint',[1.4055,14.54]],
    [1,'CT / DR 控制室','ct-observation',[28.0987,3.4]],
    [2,'DSA 控制室','dsa-observation',[14.3996,37.2]],
    [2,'男更衣室','diagonal-window',[58.3,17.4]],
    [3,'急诊病房 · 五人间','washing-screen',[28.3,22.724]],
  ]) {
    await mapView(floor,room);
    const at=await mapPose();
    await turnReview(Math.atan2(at.x-target[0],at.z-target[1]));
    await frames(250);screenshots.push(await capture('glazing-offline-'+name));
    scene.offlineGlazingViews.push({floor,room,source:'public-room-map-and-real-mouse-input'});
  }
  const offlinePediatrics = await evaluate(`(async()=>{
    for (const label of [/^(急诊儿科|Emergency Pediatrics)$/, /^(儿科值班室|Pediatrics Staff Room)$/]) {
      document.getElementById('openGuide').click(); document.querySelectorAll('#guideTabs button')[1].click();
      const button=[...document.querySelectorAll('#viewList button')].find(b=>label.test(b.querySelector('strong')?.textContent));
      if(!button)return false; button.click(); await window.__waitRoomJump();
    } return true;
  })()`);
  assert.equal(offlinePediatrics,true,'Offline map must include both pediatrics viewpoints');
  await frames();screenshots.push(await capture('pediatrics-offline'));
  const offlineClinicViews = await evaluate(`(async()=>{
    let count=0;
    for(const [floor,name] of [[0,'妇产科值班室'],[0,'心电科值班室'],[0,'口腔科值班室'],
      [0,'胸痛卒中科值班室'],[0,'眼科值班室'],[0,'耳鼻喉科值班室'],[0,'创伤科值班室'],
      [1,'儿科值班室'],[0,'急诊妇科']]){
      document.getElementById('openGuide').click();document.querySelectorAll('#guideTabs button')[floor].click();
      const button=[...document.querySelectorAll('#viewList button')].find(b=>b.querySelector('strong')?.textContent===name);
      if(!button)return count;button.click();await window.__waitRoomJump();count++;
    }return count;
  })()`);
  assert.equal(offlineClinicViews,9,'Offline map must include all eight staff rooms and gynecology');
  await frames();screenshots.push(await capture('gynecology-privacy-offline'));
  const offlineDentistry = await evaluate(`(async()=>{
    document.getElementById('openGuide').click();document.querySelectorAll('#guideTabs button')[0].click();
    const button=[...document.querySelectorAll('#viewList button')].find(b=>b.querySelector('strong')?.textContent==='急诊口腔科');
    if(!button)return false;button.click();await window.__waitRoomJump();return true;
  })()`);
  assert.equal(offlineDentistry,true,'Offline map must include the rebuilt dental unit viewpoint');
  await frames();screenshots.push(await capture('dentistry-offline'));
  const offlineMedicalViews = await evaluate(`(async()=>{
    const names=['急诊手术室','刷手准备','DSA 控制室','DSA'];let count=0;
    for(const name of names){
      document.getElementById('openGuide').click();document.querySelectorAll('#guideTabs button')[1].click();
      const button=[...document.querySelectorAll('#viewList button')].find(b=>b.querySelector('strong')?.textContent===name);
      if(!button)return count;button.click();await window.__waitRoomJump();count++;
    }return count;
  })()`);
  assert.equal(offlineMedicalViews,4,'Offline directory must include the operating room, scrub preparation and both DSA rooms');
  await frames(400);screenshots.push(await capture('medical-door-offline'));
  scene.offlineClinicalUI=await clinicalUI(false,'clinical-offline');
  await captureClinical('clinical-offline');
  scene.offlineCareViews=await captureCare('care-offline');
  scene.offlineReviewNavigation={source:'room-map-and-real-keyboard-input',segments:offlineWalkSegments,developmentInterfaceAbsent:true};
  // Removed construction shortcuts must also stay out of the shipped HTML.
  // Their geometry and actual walking access remain covered by the installed
  // exterior, entrance-link and pharmacy checks above.
  await evaluate(`document.getElementById('openGuide').click();document.querySelectorAll('#guideTabs button')[0].click()`);
  scene.offlineInspectionViewsExcluded = await evaluate(`(() => {
    const names=[...document.querySelectorAll('#viewList strong')].map(node=>node.textContent);
    return ['急诊四联玻璃入口','药房北门平台','住院部入口门廊','急诊至住院入口平台','住院楼15层外观','天井侧外立面'].every(name=>!names.includes(name));
  })()`);
  assert.equal(scene.offlineInspectionViewsExcluded,true,'离线目录不得显示建筑检查机位');
  await evaluate(`document.getElementById('guide').close()`);
  assert.deepEqual(errors, [], 'Chrome runtime must have no uncaught exceptions');
  console.log(JSON.stringify({ browser: version.product, desktop: { firstEntryDirections: true, shiftReleaseOrders: true, sustainedSprint: true, missingRelease: true, immediateReverse: true, crossSourceReverse: true, escapeStop: true, moveButtonDirections: true, moveButtonRelease: true, hover: true, leftDrag: true, mouseRelease: true, pointerLock: false }, scene, medicalDoorUI, desktopMobileSignTextures: true, mobileTouch: true, mobileDentalUnit, mobileMedicalDoorUI, mobileDsaSuite, mobileClinicalSuite, mobileMedicalTrackRendering, mobileEicuGlazing, mobileGlazingAudit, offline, offlineMovement: true, offlinePharmacy, offlineEicu, offlinePediatrics, offlineClinicViews, offlineDentistry, offlineMedicalViews, screenshots }, null, 2));
} finally {
  socket?.close();
  if (child.exitCode === null && child.signalCode === null) {
    const exited = new Promise(resolve => child.once('exit', resolve));
    child.kill('SIGTERM');
    const forceExit = setTimeout(() => child.kill('SIGKILL'), 3000);
    try { await exited; } finally { clearTimeout(forceExit); }
  }
  // Chrome helpers can keep the inherited stderr pipe open after the browser
  // exits. No diagnostics are needed once shutdown has completed.
  child.stderr?.destroy();
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
