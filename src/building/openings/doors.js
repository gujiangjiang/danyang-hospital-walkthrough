import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { block, onSpan, pane, prism } from '../../render/geometry/mesh-primitives.js';
import { boundaryDistanceSq, inPolygon, rectangle, span } from '../../scene/spatial/polygons.js';
import { STOREY } from '../../data/floor-levels.js';
import { surgicalDoorSign } from '../../spaces/wayfinding/surgical-door-signs.js';
import { DOOR_FRAME_FACE, doorDesign, doorLeafHeight, doorRoom, suiteRoomEntrance } from './door-specs.js';
import { gastricLavageDoor } from '../../spaces/emergency/gastric-lavage.js';
import { bordersStair } from '../vertical/stair-enclosure.js';
import { restroomAtDoor } from '../../spaces/restrooms/public-layouts.js';
import { footSwitch } from '../../interaction/doors/foot-switch.js';
import { medicalDoorDimensions } from './medical-door-fitouts.js';
import { medicalDoorSeals, medicalDoorTrack } from '../../models/doors/medical-track.js';
import { clinicalOpening } from '../clinical/layout.js';
import { clinicalFinish, clinicalWallFace } from '../clinical/shell.js';
import { bordersLobby } from '../structure/lobby-enclosure.js';
import { createDoorMotion } from '../../interaction/doors/door-motion.js';
import { registerDoorCollision } from '../../interaction/doors/door-collision.js';
import { buildDoorLeaves } from '../../models/doors/door-leaves.js';
import { cladOpening, openingFootprint } from './opening-returns.js';
import { skinTop } from '../structure/level-height.js';
import { enclosureFaces, drawSides } from '../structure/wall-faces.js';
import { isOutpatientDepartment } from '../../spaces/wayfinding/room-plaque-mounts.js';
import { entranceIdentity } from '../../spaces/wayfinding/entrance-identity.js';
import { internalEntrances } from '../../spaces/wayfinding/internal-entrances.js';

export function* doors(group, moving, floor, collision, signs, recesses, incremental) {
  const live = [], controls = [];
  const facade = floor.facade ?? [floor.slab[0][0], floor.court];
  const departments = new Set();
  const sanitary = floor.districts.filter(room => room.poly && (room.kind === 'wc' || room.wardBathroom
    || room.wardBathroomAnte || room.restroomAnte || room.kind === 'wash' && /卫生|淋浴|盥洗/.test(room.name)));
  const jambs = new Set();
  if (floor.id === 1) {
    const lobby = { ...span([39.751, 29.936], [44.251, 29.936]), depth: .241 };
    const emergency = { ...span([15.955, 43.799], [18.359, 43.799]), depth: .241 };
    signs.header(lobby, 2.75, 1, 3.32, .31, '内科住院部入口', 'INPATIENT ENTRANCE', { theme: 'inpatient' });
    signs.header(emergency, 2.75, 1, 2.20, .31, '急 诊 急 救', 'EMERGENCY DEPARTMENT', { theme: 'emergency' });
  }
  for (const opening of floor.passages || []) {
    const edge = span(opening.a, opening.b);
    const polygon = [rectangle(edge.x, edge.z, edge.length, opening.depth, edge.yaw)];
    cladOpening(group, MAT.wall, openingFootprint(edge, opening.depth, facade), opening.height,
      bordersStair(polygon) || bordersLobby(floor, polygon) ? STOREY : floor.ceiling + .09, facade);
  }
  let processed = 0;
  for (const item of floor.doors) {
    if (incremental && ++processed % 8 === 0) yield;
    const edge = span(item.a, item.b);
    const depth = item.depth || .18;
    edge.depth = depth;
    const clinical = clinicalOpening(floor, item);
    const liningOffset = clinical ? (clinical.near + clinical.far) / 2 : 0;
    const liningDepth = clinical ? clinical.far - clinical.near : depth;
    // Name plaques belong to the approach outside the operating room. Sample
    // beyond the measured thick reveal to distinguish its two approaches.
    const insideSurgery = side => clinical && inPolygon(clinical.room.inner,
      edge.x - edge.dz * side * (Math.max(Math.abs(clinical.near), Math.abs(clinical.far)) + .30),
      edge.z + edge.dx * side * (Math.max(Math.abs(clinical.near), Math.abs(clinical.far)) + .30));
    const lining = { ...edge, x: edge.x - edge.dz * liningOffset, z: edge.z + edge.dx * liningOffset };
    const lavageDoor = gastricLavageDoor(floor, edge);
    const lavageEntrance = lavageDoor && !lavageDoor.internal;
    const suiteEntrance = suiteRoomEntrance(floor, edge);
    const doorSign = surgicalDoorSign(floor, edge);
    const { room: nearest, outward: roomOutward, primaryEntrance, wardEntrance, wardSupportHeaders } = lavageDoor || doorRoom(floor, item, edge);
    const restroom = restroomAtDoor(floor.id, item);
    // Public toilet entries pass through washrooms, which are not always
    // matched by doorRoom. Face their own entrance away from the toilet anchor.
    const outward = doorSign ? Math.sign(-edge.dz * doorSign.normal[0] + edge.dx * doorSign.normal[1])
      : restroom ? ((restroom.anchor[0] - edge.x) * -edge.dz
      + (restroom.anchor[1] - edge.z) * edge.dx > 0 ? -1 : 1) : roomOutward;
    const design = doorDesign(floor, item, edge, nearest);
    const identity = doorSign || restroom || lavageDoor || suiteEntrance || wardEntrance || wardSupportHeaders?.length
      ? { room: nearest, outward } : entranceIdentity(floor, item, edge, nearest, outward);
    const signRoom = identity.room, signOutward = identity.outward;
    const connectedRooms = internalEntrances(floor, item, edge), namedSides = new Set();
    const roomTitle = nearest?.wardBathroom ? '卫生间' : nearest?.name;
    const high = doorLeafHeight(item, edge.length);
    const node = new THREE.Group();
    node.rotation.y = edge.yaw;
    node.position.set(edge.x, 0, edge.z);
    moving.add(node);
    const sliding = item.type === 'auto' || item.type === 'slide';
    const glazed = design.glazed;
    const frame = finish.doorFrame;
    const width = edge.length;
    const warningTitle = width > 1.2 && ['or', 'dsa', 'shielded'].includes(design.kind)
      ? design.kind === 'or' ? '手术中' : '放射中' : null;
    node.name = `${nearest?.name || '通道'} · ${design.kind} 门`;
    const medicalSize = item.medicalSlide ? medicalDoorDimensions(width, high, item.medicalSlide) : null;
    if (item.medicalSlide) {
      node.userData.medicalSlide = { ...item.medicalSlide, ...medicalSize, width, depth, height: high };
      medicalDoorTrack(node, width, high, depth, item.medicalSlide, warningTitle);
      medicalDoorSeals(node, width, high, depth, item.medicalSlide);
    }
    const side = [-1, 1];
    const jambFace = DOOR_FRAME_FACE;
    const glazedOpening = Boolean(item.glazed && item.type !== 'auto' && design.kind !== 'shaft');
    const glassHead = Math.min(floor.ceiling - .19, STOREY - .29);
    const top = item.type === 'auto' ? 2.68 : glazedOpening ? glassHead : high + jambFace;
    const sharesCap = point => floor.doors.some(other => other !== item
      && [other.a, other.b].some(end => String(end) === String(point))
      && other.type === item.type && Boolean(other.glazed) === Boolean(item.glazed)
      && (other.depth || .18) === depth
      && doorLeafHeight(other, span(other.a, other.b).length) === high
      && Math.abs(span(other.a, other.b).dx * edge.dx + span(other.a, other.b).dz * edge.dz) > .999);
    const capLeft = item.sharedJamb === 'a' || sharesCap(item.a) ? 0 : jambFace / 2;
    const capRight = item.sharedJamb === 'b' || sharesCap(item.b) ? 0 : jambFace / 2;
    const capLining = { ...lining, length: width + capLeft + capRight,
      x: lining.x + edge.dx * (capRight - capLeft) / 2, z: lining.z + edge.dz * (capRight - capLeft) / 2 };
    const exterior = boundaryDistanceSq([floor.slab[0][0], floor.court], edge.x, edge.z) < .30 ** 2;
    const doorBody = [rectangle(edge.x, edge.z, edge.length, depth, edge.yaw)];
    const wallTop = bordersStair(doorBody) || bordersLobby(floor, doorBody)
      ? STOREY : exterior ? skinTop : floor.ceiling + .09;
    const screenFrame = glazedOpening && item.type !== 'entrance' ? finish.frame : frame;
    if (clinical?.polygons) {
      for (const polygon of clinical.polygons) {
        if (item.medicalSlide) {
          // Surface-mounted sliding doors already have a separate perimeter
          // seal. Keep the deep/curved masonry reveal in the wall finish;
          // extruding the whole opening as metal makes a bulky second frame.
          cladOpening(group, clinicalFinish, polygon, high, wallTop, facade);
          continue;
        }
        const faces = enclosureFaces(polygon, facade).map(face => ({ ...face,
          clinical: clinicalWallFace(floor, face.a, face.b) }));
        drawSides(group, faces, top, wallTop, MAT.wall, skinTop);
        // Extend the trim to the outside of both jambs, retaining the original
        // curved/thick clinical reveal rather than replacing it with a box.
        const trim = polygon.map(ring => ring.map(([x, z]) => {
          let along = (x - edge.x) * edge.dx + (z - edge.z) * edge.dz;
          let normal = -(x - edge.x) * edge.dz + (z - edge.z) * edge.dx;
          if (Math.abs(Math.abs(along) - width / 2) < .002) along = Math.sign(along) * width / 2;
          normal += Math.sign(normal - liningOffset) * .0055;
          return [edge.x + edge.dx * along - edge.dz * normal, edge.z + edge.dz * along + edge.dx * normal];
        }));
        prism(group, trim, high, high + jambFace, frame);
      }
    } else cladOpening(group, glazedOpening && item.type !== 'entrance' ? screenFrame : MAT.wall,
      openingFootprint(lining, liningDepth, facade), top, wallTop, facade);
    if (glazedOpening && glassHead > high + jambFace) {
      const glass = pane(group, item.privacy ? finish.privacyGlass : finish.glass, edge.x, (high + jambFace + glassHead - .035) / 2,
        edge.z, edge.length, glassHead - .035 - high - jambFace, edge.yaw);
      glass.name = '门上固定玻璃';
      glass.userData.doorGlass = 'transom';
      onSpan(group, frame, capLining, glassHead - .035, glassHead, liningDepth + .011);
    }
    if (item.type === 'auto') {
      const glass = pane(group, finish.glass, edge.x, (high + .051 + top - .032) / 2,
        edge.z, edge.length, top - .032 - high - .051, edge.yaw);
      glass.name = '自动门上固定玻璃';
      glass.userData.doorGlass = 'transom';
      onSpan(group, frame, capLining, top - .041, top + .009, liningDepth + .011);
      block(node, frame, 0, (high + jambFace + top - .041) / 2, 0, .042, top - .041 - high - jambFace, .16);
      const emergency = edge.x < 30;
      signs.header(edge, 2.92, 1, width - .13, .31, emergency ? '急 诊 急 救' : '内科住院部入口',
        emergency ? 'EMERGENCY DEPARTMENT' : 'INPATIENT ENTRANCE', { theme: emergency ? 'emergency' : 'inpatient' });
    }
    const jambTop = item.type === 'auto' ? top - .041 : glazedOpening ? glassHead - .035 : high;
    // The cap covers the full outside width; a transom crossbar fits between
    // the uprights. Their front/back faces meet without a stepped corner or overlap.
    if (!clinical?.polygons) onSpan(group, frame, jambTop > high ? { ...lining, length: width - jambFace } : capLining,
      high, high + jambFace, liningDepth + .011);
    side.forEach((s, index) => {
      const end = index ? 'b' : 'a';
      // At the shared stop the window supplies the other half of the trim.
      // Keep the door's inner face in place so the leaf still clears the jamb.
      const jambWidth = item.sharedJamb === end ? jambFace / 2 : jambFace;
      const l = (width - jambFace + jambWidth) / 2 * s;
      const jamb = clinical?.jambs[index];
      const offset = jamb ? (jamb.near + jamb.far) / 2 : liningOffset;
      const bodyDepth = jamb ? jamb.far - jamb.near : liningDepth;
      const x = edge.x - edge.dz * offset + edge.dx * l;
      const z = edge.z + edge.dx * offset + edge.dz * l;
      if (clinical?.polygons && !item.medicalSlide) block(group, frame, x + edge.dx * s * jambFace / 4,
        high + jambFace / 2, z + edge.dz * s * jambFace / 4,
        jambFace / 2, jambFace, bodyDepth + .011, edge.yaw);
      const key = String(item[end]);
      if (jambs.has(key)) return;
      jambs.add(key);
      if (!clinical?.polygons || !item.medicalSlide)
        block(group, frame, x, jambTop / 2, z, jambWidth, jambTop, bodyDepth + .011, edge.yaw);
      collision.add([rectangle(x, z, jambWidth, bodyDepth, edge.yaw)]);
    });

    const leaves = buildDoorLeaves(node, item, design, { depth, frame, high, jambFace, medicalSize, outward, side, sliding, width });

    if (isOutpatientDepartment(nearest) && !connectedRooms.length
      && !departments.has(nearest) && !item.glazed && item.type !== 'entrance') {
      if (signs.department(edge, outward, nearest.name, item.medicalSlide)) {
        departments.add(nearest);
      }
    }

    const innerRestroom = restroom?.innerEntries?.some(([x, z]) => Math.hypot(edge.x - x, edge.z - z) < .035);
    const audience = (depth / 2 + .30) * signOutward;
    const insideBathroom = sanitary.some(room => inPolygon(room.poly, edge.x - edge.dz * audience, edge.z + edge.dx * audience));
    if (innerRestroom || !identity.sanitaryEntrance && nearest && (nearest.kind === 'wc' && !restroom || nearest.wardBathroom || nearest.privateRestroom
      || nearest.kind === 'ward' && !wardEntrance || insideBathroom)) {
      signs.omitRoomName(edge, roomTitle, '内部厕门、卫浴来向或病房内部次门不设置房间名称牌');
    }
    if (restroom && !innerRestroom) {
      const title = restroom.name;
      const plate = signs.roomName(edge, high + .20, outward, Math.min(width - .02, 1.16), .25,
        title, '', { kind: 'room', theme: 'clinical', icons: restroom.icons });
      if (plate) plate.name = `${restroom.id} · ${title}`;
    }
    if (doorSign) {
      // A matching narrow plaque above the door handles short piers and glass.
      const plate = signs.roomName(edge, high + (item.medicalSlide ? .47 : .20), outward,
        Math.min(width - .075, 1.07), .205, doorSign.title, '', { kind: 'room', theme: 'clinical', sliding: item.medicalSlide });
      if (!plate) throw new Error(`手术区门牌无可用净空：${doorSign.title}`);
      plate.name = `${doorSign.title} · 入口门牌`;
      plate.userData.surgicalDoorSign = { at: [edge.x, edge.z], outward, title: doorSign.title };
      namedSides.add(outward);
    }
    for (const { room, outward } of wardSupportHeaders ?? []) {
      const plate = signs.roomName(edge, high + .20, outward, Math.min(width - .075, 1.07), .205, room.name, '',
        { kind: 'room', theme: 'clinical' });
      if (!plate) throw new Error('病区配套门牌无可用净空：' + room.name);
      plate.name = `${room.name} · 病区配套门牌`;
      plate.userData.wardSupportSign = { at: [edge.x, edge.z], outward, title: room.name };
      namedSides.add(outward);
    }
    if (!doorSign && !restroom && !wardSupportHeaders?.length && !lavageDoor?.internal && signRoom && (!signRoom.noDoorSign || identity.sanitaryEntrance)
      && (!isOutpatientDepartment(signRoom) || identity.secondaryDepartment) && (signRoom.kind !== 'wc' && !signRoom.privateRestroom || identity.sanitaryEntrance) && !signRoom.wardBathroom
      && !insideBathroom && !insideSurgery(signOutward) && (signRoom.kind !== 'ward' || wardEntrance)
      && item.type !== 'auto' && item.type !== 'entrance' && !design.lettering
      && !['or', 'dsa', 'shielded'].includes(design.kind)) {
      const name = primaryEntrance ? '抢救室' : signRoom.wardBathroom ? '卫生间' : signRoom.name;
      const size = lavageEntrance ? .92 : suiteEntrance ? Math.min(width + .30, 1.40) : Math.min(width - .075, 1.07);
      // The three infusion rooms have glass transoms. Fasten their room
      // plates to the fixed crossbar rather than floating in front of glass.
      const infusionEntry = floor.id === 2 && ['治疗室', '大型输液库', '注射室'].includes(item.room);
      const plate = signs.roomName(edge, high + .20, signOutward, size, .205, name, '',
        { kind: 'room', theme: signRoom.kind === 'resus' ? 'emergency' : 'clinical', sliding: item.medicalSlide,
          headerOnly: wardEntrance, glassDoor: glazedOpening || infusionEntry,
          roomPolygon: signRoom.poly,
          ...((infusionEntry || glazedOpening) && { frameHeight: high, frameDepth: liningDepth + .011 }) });
      if (plate) {
        namedSides.add(signOutward);
        if (wardEntrance) {
          plate.name = `${name} · 病房入口门牌`;
          plate.userData.wardRoomSign = { room: nearest.ward, at: [edge.x, edge.z], outward };
        }
        if (primaryEntrance) { plate.name = '抢救室 · 通道外门牌'; plate.userData.resuscitationEntrance = true; }
        if (identity.sanitaryEntrance) plate.userData.sanitaryEntrance = true;
        if (identity.required) plate.userData.entranceIdentity = { kind: signRoom.kind, title: name };
        if (lavageEntrance) {
          plate.name = '洗胃室 · 入口门牌';
          plate.userData.gastricLavageEntrance = { at: [edge.x, edge.z], outward };
        }
        if (suiteEntrance) {
          plate.name = `${name} · 入口门牌`;
          plate.userData.suiteRoomEntrance = { at: [edge.x, edge.z], outward, title: name };
        }
      }
      if (suiteEntrance && !plate) throw new Error('二层配套用房门牌无可用净空：' + name);
      if (wardEntrance && !plate) throw new Error('普通病房门牌无可用净空：' + name);
    }
    if (!doorSign && nearest && ['or', 'dsa', 'shielded'].includes(design.kind)
      && !insideSurgery(outward) && !['ct', 'dr', 'or'].includes(nearest.kind)) {
      signs.roomSide(edge, outward, nearest.name, item.medicalSlide);
    }
    for (const connection of connectedRooms) {
      if (namedSides.has(connection.outward) || insideSurgery(connection.outward)) continue;
      const face = clinical ? connection.outward > 0 ? clinical.far : -clinical.near : liningDepth / 2;
      const plate = signs.roomName(edge, high + .20, connection.outward,
        Math.min(width - .075, 1.07), .205, connection.title, '', {
          kind: 'room', theme: 'clinical', sliding: item.medicalSlide,
          roomPolygon: connection.room.poly, glassDoor: glazedOpening,
          frameDepth: face * 2 + .011,
          ...(glazedOpening && { frameHeight: high }),
        });
      if (!plate) throw new Error('内部功能入口缺少门牌：' + connection.title);
      plate.userData.internalEntrance = { at: [edge.x, edge.z], outward: connection.outward, title: connection.title };
      namedSides.add(connection.outward);
    }
    if (warningTitle && !item.medicalSlide) {
      signs.warning(edge, high, outward, warningTitle);
    }
    const label = doorSign ? `${doorSign.title} · ${item.medicalSlide ? '拉手开门' : '开门'}`
        : restroom ? `${restroom.name} · 开门`
        : item.medicalSlide ? `${nearest.name} · 拉手开门`
         : identity.required ? `${signRoom.name} · 开门` : nearest ? `${roomTitle} · 开门` : glazed ? '打开玻璃门' : '开门';
    const door = createDoorMotion({ edge, width, sliding, leaves, swing: item.swing, collision, label });
    for (const recess of recesses.filter(recess => recess.item === item)) {
      const control = footSwitch(group, recess, door);
      door.controls.push(control);
      controls.push(control);
    }
    registerDoorCollision({ collision, edge, width, depth, medicalSize, medicalSlide: item.medicalSlide, door });
    live.push(door);
  }
  return { live, controls };
}
