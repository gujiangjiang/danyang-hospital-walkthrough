import { inPolygon } from '../../scene/spatial/polygons.js';
import { sideChair } from '../../models/furniture/seating/side-chair.js';
import { cabinet as cabinetModel } from '../../models/furniture/storage/cabinet.js';
import { shelving } from '../../models/furniture/storage/shelving.js';
import { examBed } from '../../models/equipment/medical/beds/exam-bed.js';
import { treatmentCart, TREATMENT_CART_SIZE } from '../../models/equipment/medical/carts/treatment-cart.js';
import { scrubStation as scrubSink } from '../../models/sanitary/scrub-station.js';
import { waterDispenser } from '../../models/fixtures/water-dispenser.js';
import { sinkUnit } from '../../models/sanitary/sink-unit.js';
import dutyLayouts from '../staff/duty-layouts.json';
import { dutyBed } from '../../models/furniture/beds/staff-duty-bed.js';
import officeLayouts from '../staff/offices/layouts.json';
import { serviceRoomLayout } from '../service/support/assemble.js';
import { imagingReadingLayout } from '../imaging/reading/assemble.js';
import { workPod } from './counter-workspaces.js';
import { TURN } from '../../scene/spatial/headings.js';
import { furnishDebridement } from '../emergency/debridement.js';
import { furnishReviewedDutyRoom, furnishResuscitationRestRoom, furnishEmergencyDutyRoom,
  furnishEastEmergencyDutyRoom } from '../staff/duty-rooms.js';
import { furnishConsultation } from './consultation.js';

function furnishRoomLabels(rig, floor, labels) {
  const set = new Set();
  for (const { name, kind, poly, x, z } of labels) {
    if (poly && set.has(poly) && kind !== 'clinic' && kind !== 'wc') continue;
    const { place } = rig;
    const zone = (a, b) => !poly || inPolygon(poly, a, b) || Math.hypot(a - x, b - z) < 1.08;
    const hasBasin = [...(floor.washbasins || []), ...(floor.basinBanks || [])]
      .some(b => poly ? inPolygon(poly, ...b.at) : Math.hypot(b.at[0] - x, b.at[1] - z) < 1.5);
    const put = (item, offsets, size, yaw = 0) => {
      item.name ||= `${name} · 室内陈设`;
      for (const [dx, dz] of offsets) {
        const a = x + dx, b = z + dz;
        if (!zone(a, b)) continue;
        if (place(item, a, b, yaw, size)) return true;
      }
      return false;
    };
    const work = [[-.65, -.58], [.58, -.72], [0, -.75], [0, 0], [.8, .3]];
    const tall = [[-.78, .85], [.93, -.92], [-.83, -.9], [.81, .84], [0, -.88], [0, .70]];
    const service = [[-.64, -.75], [0, -.85], [.68, .77], [0, .85], [0, 0]];
    let fitted = false;
    switch (kind) {
      case 'clinic':
        fitted = put(workPod(name, 1.34), work, [1.35, .75]);
        if (fitted) put(sideChair(), [[.14, 1.07], [1.16, .56]], [.42, .46], Math.PI);
        put(examBed(), [[-.82, .02], [-.82, -.22], [-1.69, .70], [-.52, 1.18]], [.72, 1.91], 0);
        if (!hasBasin) put(sinkUnit({ mirror: false, width: .65 }), [[1.32, .85], [-1.22, -.86]], [.67, .48]);
        break;
      case 'control':
        if (name === '控制室') break;
        fitted = put(workPod(name, 1.34), work, [1.35, .75]);
        if (fitted) put(sideChair(), [[.14, 1.07], [1.16, .56]], [.42, .46], Math.PI);
        break;
      case 'office': case 'meeting':
        fitted = put(workPod(name, kind === 'meeting' ? 2.55 : 1.34), work, [kind === 'meeting' ? 2.56 : 1.35, .75]);
        if (fitted) put(sideChair(), [[.14, 1.07], [1.16, .56]], [.42, .46], Math.PI);
        break;
      case 'wc':
        // Reviewed restroom fixtures and entry signs are installed once per
        // room below; do not scatter generic seated toilets around a label.
        break;
      case 'treatment': case 'scrub': case 'wash':
        if (kind === 'scrub') fitted = hasBasin || put(scrubSink(), service, [1.60, .55], Math.PI);
        if (kind !== 'scrub' && !hasBasin) fitted = put(sinkUnit({ width: kind === 'wash' ? .95 : .73 }), service, [.78, .47], TURN) || fitted;
        if (kind === 'treatment') {
          if (floor.id === 1 && name === '清创室') {
            furnishDebridement(rig, floor, put);
          } else {
            const cart = treatmentCart();
            cart.name = `${name} · 蓝色双抽屉治疗车`;
            // 穿刺区紧邻成人输液席，较宽的蓝色车向西退让椅背。
            const cartOffsets = floor.id === 2 && name === '穿刺' ? [[.85, -.92], ...tall] : tall;
            put(cart, cartOffsets, TREATMENT_CART_SIZE);
            put(examBed(), [[-.74, -.55], [.72, .75], [-.32, .51]], [.72, 1.92]);
          }
        }
        break;
      case 'locker': break; // 柜列由原图沿墙方案统一安装。
      case 'duty': {
        const layout = dutyLayouts.find(p => p.floor === floor.id && poly && inPolygon(poly, ...p.anchor));
        if (layout) {
          furnishReviewedDutyRoom(rig, layout);
          fitted = true;
          break;
        }
        if (floor.id === 1 && name === '医务人员休息室') {
          furnishResuscitationRestRoom(rig);
          fitted = true;
          break;
        }
        if (floor.id === 2 && name === '急诊值班' && poly && inPolygon(poly, 45.851, 19.212)) {
          furnishEmergencyDutyRoom(rig);
          fitted = true;
          break;
        }
        if (floor.id === 2 && name === '急诊值班' && poly && inPolygon(poly, 57.616, 14.271)) {
          furnishEastEmergencyDutyRoom(rig);
          fitted = true;
          break;
        }
        const rest = dutyBed(.90, 2.02);
        rest.name = `${name} · 普通值班床`;
        fitted = put(rest, [[-.59, .63], [1.0, .62], [0, 0]], [.90, 2.02], TURN);
        put(workPod(name, 1.03), [[.67, -.98], [-.66, -.82]], [1.03, .71]);
        put(cabinetModel({ w: .66, h: 1.7 }), tall, [.67, .45], TURN);
        break;
      }
      case 'pharmacy':
        // 原图发药桌、窗口和房内设施由专用场景安装，避免散放柜台。
        break;
      case 'store':
        fitted = put(shelving(), tall, [1.22, .50], TURN);
        put(shelving(), service, [1.23, .50]);
        break;
      case 'service':
        fitted = put(waterDispenser(), tall, [.45, .42]);
        put(cabinetModel({ w: .76, h: .86, d: .46 }), service, [.76, .48]);
        break;
      case 'plant': break; // Room-specific plant is fitted once after generic rooms.
      default: break;
    }
    if (poly && fitted) set.add(poly);
  }
}

export function fitRooms(rig, floor, furnishedClinics) {
  const rooms = new Map();
  for (const room of floor.districts) {
    const { name, poly } = room;
    if (room.clinicDuty || furnishedClinics.has(name)) continue;
    if (['大型输液库', '注射室', '治疗室'].includes(name) || room.sourceLabel === '治疗室') continue;
    if (floor.id === 1 && room.sourceLabel === '洗胃') continue;
    if (poly && officeLayouts.some(p => p.floor === floor.id && inPolygon(poly, ...p.anchor))) continue;
    if (serviceRoomLayout(floor, poly)) continue;
    if (imagingReadingLayout(floor, poly)) continue;
    if (floor.id === 2 && name === '急诊示教会议') continue;
    if (floor.id === 2 && name === '急诊儿科') continue;
    if (floor.id === 2 && room.sourceLabel === '暂存' && poly && inPolygon(poly, 21.06, 4.56)) continue;
    if (room.wardBathroomAnte || room.wardStorage || room.restroomAnte) continue; // Dedicated CAD fixtures and cabinets.
    if (floor.id === 2 && name.includes('更衣室卫生间')) continue;
    if (floor.id === 2 && ['更值', '卫浴', '恢复区'].includes(room.sourceLabel)) continue;
    if (name === '谈话间') {
      rig.defer(name, roomBounds(poly, room.x, room.z), rig => furnishConsultation(rig, floor));
      continue;
    }
    const key = poly || room;
    if (!rooms.has(key)) rooms.set(key, []);
    rooms.get(key).push(room);
  }
  for (const labels of rooms.values()) {
    const first = labels[0];
    rig.defer(first.name, roomBounds(first.poly, first.x, first.z), rig => furnishRoomLabels(rig, floor, labels));
  }
}

function roomBounds(poly, x, z) {
  if (!poly) return [x - 3, z - 3, x + 3, z + 3];
  const points = poly[0];
  return [Math.min(...points.map(p => p[0])), Math.min(...points.map(p => p[1])),
    Math.max(...points.map(p => p[0])), Math.max(...points.map(p => p[1]))];
}
