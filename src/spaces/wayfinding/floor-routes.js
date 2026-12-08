import * as THREE from 'three';
import { canvasTex } from '../../render/materials/canvas-texture.js';
import { inPolygon, rectangle, span } from '../../scene/spatial/polygons.js';
import { surface } from '../../render/geometry/mesh-primitives.js';
import { blocksOpening, footprintsOverlap, openingClearances } from '../../scene/spatial/opening-clearance.js';
import { floorDecalMaterial, FLOOR_OVERVIEW_SIZE } from '../../models/signage/floor-decals.js';

const N = 0, S = Math.PI, E = -Math.PI / 2, W = Math.PI / 2;
const item = (label, note, direction) => ({ label, ...(note && { note }), ...(direction && { direction }) });
const overview = (id, at, yaw, theme, title, direction, items) => ({
  id, at, yaw, theme, title, direction, items,
  size: [...FLOOR_OVERVIEW_SIZE],
});
const arrow = (id, at, yaw, labels, theme = 'teal', note, size = [.86, 1.84]) =>
  ({ id, at, yaw, labels, theme, ...(note && { note }), size });

// Deliberately placed at entrances, decisions and destination approaches.
// Positions are independent of a painted route: public corridors stay clear
// between stickers, and 3F signage is confined to the western EICU area.
export const FLOOR_GUIDES = {
  1: {
    overviews: [
      overview('emergency-clinics', [15.55, 39.25], N, 'teal', '诊室 · 检查 · 取药', 'left', [
        item('急诊诊室'), item('影像检查', 'CT / DR'), item('急诊药房', '取药窗口'),
      ]),
      overview('emergency-service', [17.6, 39.25], N, 'green', '接诊服务', 'up', [
        item('挂号收费'), item('预检分诊', '大厅右侧', 'right'),
      ]),
      overview('emergency-resuscitation', [19.65, 39.25], N, 'red', '急救 · 住院', 'right', [
        item('抢救大厅', '前行后右转', 'up-right'), item('内科住院部', '经急救平台'),
      ]),
      overview('inpatient-clinics', [39.75, 27.25], N, 'teal', '急诊医技', 'up', [
        item('影像检查', '前行后左转 · CT / DR'), item('急诊诊室', '前行后左转'),
      ]),
      overview('inpatient-lifts', [42, 27.25], N, 'green', '住院服务', 'up', [
        item('病员电梯厅', 'DT1 / DT2 / DT3'), item('导医服务'),
      ]),
      overview('inpatient-emergency', [44.25, 27.25], N, 'red', '急诊急救', 'down', [
        item('急诊大厅', '出门后经急救平台'), item('抢救大厅', '出门后经急救平台'),
      ]),
    ],
    arrows: [
      arrow('hall-clinics', [12.9, 37.65], W, ['急诊诊室', '药房取药']),
      arrow('hall-cashier', [16.7, 36.95], N, ['挂号收费'], 'green', null, [.78, 1.55]),
      arrow('hall-resuscitation', [22.47, 37.35], N, ['抢救大厅'], 'red'),
      arrow('hall-inpatient', [25.65, 37.5], E, ['内科住院部'], 'green'),
      arrow('hall-triage', [22.3, 41.0], E, ['预检分诊'], 'green'),
      arrow('clinic-south', [7.5, 35.6], N, ['急诊诊室', '药房取药']),
      arrow('clinic-middle', [7.55, 26.4], N, ['影像检查', '药房取药']),
      arrow('clinic-north', [7.55, 20.1], N, ['心电超声', '影像检查']),
      arrow('pharmacy-approach', [7.8, 14.9], N, ['急诊药房'], 'green', '取药窗口'),
      arrow('pharmacy-near', [7.9, 10.5], N, ['药房取药'], 'green'),
      arrow('clinic-exit-south', [7.5, 32.9], S, ['急诊大厅'], 'green'),
      arrow('clinic-exit-north', [7.55, 23.0], S, ['急诊大厅'], 'green'),
      arrow('imaging-west', [12.4, 6.85], E, ['影像检查'], 'teal', 'CT / DR'),
      arrow('imaging-ct-approach', [19.3, 6.85], E, ['CT / DR', '影像检查']),
      arrow('imaging-ct', [22.05, 6.85], N, ['CT', '检查室'], 'teal', null, [.78, 1.45]),
      arrow('imaging-dr-approach', [29.6, 6.85], E, ['DR', '检查室']),
      arrow('imaging-dr', [33.27, 6.85], N, ['DR', '检查室'], 'teal', null, [.78, 1.45]),
      arrow('imaging-pharmacy', [25.6, 6.85], W, ['药房取药'], 'green'),
      arrow('inpatient-south', [41.8, 21.0], N, ['病员电梯'], 'green'),
      // Continue north through the open lift lobby before turning to a car.
      arrow('inpatient-lift-turn', [41.8, 16.5], N, ['病员电梯'], 'green'),
      arrow('inpatient-imaging', [36.1, 15.44], W, ['急诊医技']),
      arrow('inpatient-exit', [43.15, 21.6], S, ['住院部出口'], 'green'),
    ],
  },
  2: {
    overviews: [
      overview('emergency-lift-lab', [7.8, 9.45], W, 'teal', '检验 · 采样', 'right', [
        item('采样窗口', '沿北侧走廊'), item('急诊检验', '沿北侧走廊'),
      ]),
      overview('emergency-lift-treatment', [7.8, 12.1], W, 'green', '输液 · 手术', 'left', [
        item('成人及儿童输液', '前行后左转'), item('急诊手术'), item('DSA 介入'),
      ]),
      overview('patient-lift-infusion', [39.6, 15.5], S, 'green', '输液 · 手术', 'right', [
        item('成人及儿童输液'), item('急诊手术 · DSA'),
      ]),
      overview('patient-lift-lab', [42, 6.9], N, 'teal', '检验 · 采样', 'right', [
        item('检验大厅', '出北门后右转'), item('采样窗口', '出北门后左转', 'left'),
      ]),
      overview('infusion-zones', [13.3, 15.58], E, 'green', '输液分区', 'up', [
        item('儿童输液 · 雾化', null, 'left'), item('成人输液', null, 'right'), item('护士站'),
      ]),
    ],
    arrows: [
      arrow('lab-west', [13.8, 6.85], E, ['急诊检验', '采样窗口']),
      arrow('sampling', [18.85, 6.85], N, ['采样窗口'], 'teal', null, [.78, 1.45]),
      arrow('lab-west-approach', [25, 6.7], E, ['急诊检验'], 'teal', null, [.78, 1.35]),
      arrow('lab-middle', [33.4, 6.85], E, ['检验大厅']),
      arrow('lab-east-entry', [47, 6.85], N, ['检验大厅'], 'teal', null, [.8, 1.5]),
      arrow('lab-lifts', [37.6, 6.85], E, ['病员电梯'], 'green'),
      arrow('lab-return', [29.2, 6.85], W, ['采样窗口', '急诊电梯'], 'green'),
      arrow('infusion-west', [9.25, 15.58], E, ['输液区'], 'green', null, [.82, 1.65]),
      arrow('infusion-east', [33.5, 15.5], W, ['成人输液', '儿童输液'], 'green'),
      arrow('infusion-adult', [25.35, 15.5], S, ['成人输液'], 'green'),
      arrow('infusion-child', [21.6, 14.7], N, ['儿童输液', '雾化'], 'green', null, [.82, 1.65]),
      // Mark the junction before the column, pointing into the aisle west of the stools.
      arrow('infusion-nebulizer', [26.37, 14.76], .228, ['雾化台'], 'green', null, [.66, 1.14]),
      arrow('surgery-north', [7.5, 18.25], S, ['急诊手术', '介入检查'], 'green', 'DSA'),
      arrow('surgery-entry', [6.9, 23.75], W, ['急诊手术'], 'green', null, [.82, 1.65]),
      arrow('dsa-middle', [7.5, 28.3], S, ['DSA', '介入检查']),
      arrow('dsa-turn', [7.5, 33.9], E, ['DSA', '介入检查']),
      // Guidance ends before the west double door; the scrub area stays clear.
      arrow('dsa-entry', [12.4, 34.0045], E, ['DSA', '介入检查']),
      arrow('surgery-return', [7.5, 25.7], N, ['急诊电梯'], 'green'),
      arrow('infusion-return', [16.2, 15.5], W, ['急诊电梯'], 'green', null, [.82, 1.65]),
    ],
  },
  3: {
    overviews: [
      overview('eicu-lift', [7.7, 10.5], W, 'red', 'EICU 重症监护', 'left', [
        item('EICU', '沿西侧走廊前行'), item('重症监护入口', '前行后右转'),
      ]),
    ],
    arrows: [
      arrow('eicu-north', [7.6, 14.1], S, ['EICU', '重症监护'], 'red'),
      arrow('eicu-approach', [7.5, 18.6], S, ['EICU', '重症监护'], 'red'),
      arrow('eicu-entry', [7.35, 21.55], W, ['EICU', '重症监护'], 'red'),
      arrow('eicu-south', [7.35, 26.9], N, ['EICU', '重症监护'], 'red'),
      arrow('eicu-preparation', [7.35, 33.2], S, ['医护准备'], 'teal', 'EICU'),
    ],
  },
};

export function pharmacyWaitingArea(floor) {
  const window = floor.windows.find(w => w.type === 'pharmacy');
  if (!window) return null;
  const edge = span(window.a, window.b), lineX = edge.x + 1.18;
  return {
    line: rectangle(lineX, edge.z, .045, 1.08),
    label: rectangle(lineX + .30, edge.z, .48, 1.08),
    collection: rectangle(edge.x + .62, edge.z, .47, 1.08),
    turn: rectangle(edge.x + 2.18, edge.z + .21, .54, .74, Math.PI / 2),
    x: lineX, z: edge.z,
  };
}

function pharmacyWaiting(group, floor, collision) {
  const area = pharmacyWaitingArea(floor);
  if (!area) return;
  const openings = openingClearances(floor);
  for (const polygon of [area.line, area.label, area.collection, area.turn]) {
    if (blocksOpening(polygon, openings) || !polygon.every(([x, z]) => collision.clear(x, z, .025, false)))
      throw new Error('急诊药房候药标线侵入门口或墙体');
  }
  const color = '#a78331';
  const line = surface(group, [area.line], .022, new THREE.MeshBasicMaterial({ color, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -6 }));
  line.renderOrder = 7;
  const map = canvasTex(640, 288, (ctx, w, h) => {
    ctx.fillStyle = color; ctx.textAlign = 'center';
    ctx.font = '700 66px "PingFang SC",sans-serif'; ctx.fillText('取药等候', w / 2, 105);
    ctx.font = '500 40px "PingFang SC",sans-serif'; ctx.fillText('请在黄线外等候', w / 2, 182);
    ctx.font = '500 29px sans-serif'; ctx.fillText('PLEASE WAIT BEHIND THE LINE', w / 2, 244);
  });
  const label = new THREE.Mesh(new THREE.PlaneGeometry(1.08, .48),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -8 }));
  label.name = '急诊药房 · 取药等候标线';
  label.rotation.set(-Math.PI / 2, 0, W);
  label.position.set(area.x + .30, .025, area.z);
  label.renderOrder = 10;
  group.add(label);
  const turn = new THREE.Mesh(new THREE.PlaneGeometry(.54, .74),
    floorDecalMaterial('arrow', { labels: ['取药'], theme: 'green' }));
  turn.name = '急诊药房 · 转向取药箭头';
  turn.rotation.set(-Math.PI / 2, 0, W);
  turn.position.set(area.x + 1.0, .025, area.z + .21);
  turn.renderOrder = 10;
  group.add(turn);
  group.userData.pharmacyWaiting = area;
}

function footprintClear(collision, polygon, corridor) {
  // Sample the whole footprint. Corners alone can miss a narrow column, a
  // partition through the centre, or furniture inside a large entrance card.
  const [a, b, , d] = polygon;
  const columns = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .12);
  const rows = Math.ceil(Math.hypot(d[0] - a[0], d[1] - a[1]) / .12);
  for (let i = 0; i <= columns; i++) for (let j = 0; j <= rows; j++) {
    const x = a[0] + (b[0] - a[0]) * i / columns + (d[0] - a[0]) * j / rows;
    const z = a[1] + (b[1] - a[1]) * i / columns + (d[1] - a[1]) * j / rows;
    if (!collision.clear(x, z, .025, false) || corridor && !inPolygon(corridor, x, z)) return false;
  }
  return true;
}

export function* floorWayfinding(group, floor, collision, incremental) {
  const guides = FLOOR_GUIDES[floor.id];
  const waiting = pharmacyWaitingArea(floor);
  const reserved = waiting ? [waiting.line, waiting.label, waiting.collection, waiting.turn] : [];
  const result = [];
  const conflicts = [];
  const corridor = floor.id === 3 ? floor.rooms.find(poly => inPolygon(poly, 7.35, 6.8)) : null;
  for (const [kind, specs] of [['overview', guides.overviews], ['arrow', guides.arrows]]) {
    for (const spec of specs) {
      const polygon = rectangle(...spec.at, ...spec.size, spec.yaw);
      if (!footprintClear(collision, polygon, corridor) || reserved.some(p => footprintsOverlap(p, polygon)))
        conflicts.push(spec.id);
      const material = floorDecalMaterial(kind, spec);
      const decal = new THREE.Mesh(new THREE.PlaneGeometry(...spec.size), material);
      decal.name = `${spec.title ?? spec.labels.join(' · ')} · ${kind === 'overview' ? '入口总览地贴' : '地面箭头'}`;
      decal.rotation.set(-Math.PI / 2, 0, spec.yaw);
      decal.position.set(spec.at[0], .014, spec.at[1]);
      decal.renderOrder = 9;
      decal.userData.keepSeparate = true;
      decal.userData.floorGuide = { id: spec.id, kind, polygon, ...spec };
      group.add(decal);
      result.push(decal.userData.floorGuide);
      reserved.push(polygon);
      if (incremental) yield;
    }
  }
  if (conflicts.length) throw new Error(`${floor.id}F 地贴侵入墙柱、家具或其他标识：${conflicts.join('、')}`);
  group.userData.floorWayfinding = result;
  pharmacyWaiting(group, floor, collision);
  return result;
}
