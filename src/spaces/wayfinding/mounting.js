import { MAT } from '../../render/materials/palette.js';
import { sign } from '../../models/signage/framed-sign.js';
import { ROOM_SIDE_SIGN, roomSideSign } from '../../models/signage/room-side-sign.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { CollisionMap } from '../../scene/spatial/collision-map.js';
import { distanceToSegmentSq, inPolygon, rectangle, span } from '../../scene/spatial/polygons.js';
import { queueDisplay } from '../../models/displays/queue-display.js';
import { fireCabinetMounts } from '../../building/finishes/wall-fixture-mounts.js';
import { medicalDoorDimensions } from '../../building/openings/medical-door-fitouts.js';
import { emergencyExitSign } from '../../models/signage/emergency-exit-sign.js';
import { EMERGENCY_SIGN_SIZE } from '../../models/signage/emergency-sign-dimensions.js';
import { emergencyRouteMounts } from './emergency-route-mounts.js';
import { roomPlaqueMounts } from './room-plaque-mounts.js';
import { roomHeaderPlaque } from '../../models/signage/room-wall-plaque.js';
import { departmentMountLayout, roomHeaderLayout } from './room-plaque-layouts.js';
import { DOOR_FRAME_FACE } from '../../building/openings/door-specs.js';
import { STOREY } from '../../data/floor-levels.js';
import { roomSignTitle } from './room-sign-titles.js';

// Purpose controls colour independently of the face layout (kind).
const hangingThemes = { direction: 'wayfinding', reminder: 'emergency', identity: 'clinical' };
const WALL_SIGN_OFFSET = .038;

// Signs have their own clearance check: a door appears as a header at sign
// height, but a sign should never add an obstacle to the walking collision map.
export function wayfinding(group, floor, decks) {
  let lowRouteMount;
  let roomPlaques;
  const lowRouteObstacles = [];
  const clearance = new CollisionMap([...floor.slab, ...decks]);
  const cabinetClearance = new CollisionMap([...floor.slab, ...decks]);
  const medicalClearance = new CollisionMap([...floor.slab, ...decks]);
  const structure = new CollisionMap(floor.soffit);
  const solid = [...floor.walls, ...floor.columns, ...(floor.glassPartitions || [])];
  const addStructure = polygon => { clearance.add(polygon); structure.add(polygon); };
  for (const polygon of solid) addStructure(polygon);
  // Glazing occupies its original opening; retrofit-frame reference strokes
  // must not add another obstruction on the corridor side.
  for (const opening of [...floor.windows, ...floor.doors]) {
    const edge = span(opening.a, opening.b);
    const depth = Math.max(.055, opening.depth || .18);
    addStructure([rectangle(edge.x, edge.z, edge.length, depth, edge.yaw)]);
  }
  for (const lift of floor.lifts) {
    // Include the landing face: an open shaft must not widen the measured aisle.
    const [x, z] = lift.front, [nx, nz] = lift.normal;
    const [a, b, c, d] = lift.bounds;
    const left = nx < 0 ? Math.min(a, x - .12) : a;
    const right = nx > 0 ? Math.max(c, x + .12) : c;
    const north = nz < 0 ? Math.min(b, z - .12) : b;
    const south = nz > 0 ? Math.max(d, z + .12) : d;
    structure.add([rectangle((left + right) / 2, (north + south) / 2, right - left, south - north)]);
  }
  const cabinets = fireCabinetMounts(floor.id);
  const cabinetTop = Math.max(0, ...cabinets.map(cabinet => cabinet.y + cabinet.height / 2));
  for (const cabinet of cabinets) {
    cabinetClearance.add([rectangle(cabinet.x, cabinet.z, cabinet.width + .24, .32, cabinet.yaw)]);
  }
  // Keep wall boards and queue displays outside the parked medical leaf and
  // its operator housing. This reservation affects signs, not walking space.
  for (const opening of floor.doors.filter(d => d.medicalSlide)) {
    const edge = span(opening.a, opening.b);
    const { direction, face } = opening.medicalSlide;
    const { travel, leafWidth, standoff } = medicalDoorDimensions(edge.length, 0, opening.medicalSlide);
    const along = direction * travel, normal = face * (opening.depth / 2 + standoff + .055);
    medicalClearance.add([rectangle(edge.x + edge.dx * along - edge.dz * normal,
      edge.z + edge.dz * along + edge.dx * normal, leafWidth + .10, .22, edge.yaw)]);
  }

  const faces = [];
  for (const polygon of [...floor.walls, ...floor.columns]) {
    for (const ring of polygon) {
      for (let i = 0; i < ring.length; i++) {
        const start = ring[i];
        const edge = span(start, ring[(i + 1) % ring.length]);
        if (edge.length >= .02) faces.push({ start, ...edge });
      }
    }
  }
  // A flush column and its adjoining wall form one mounting face. Keeping
  // their CAD polygons separate must not discard a usable narrow door pier.
  const departmentFaces = [];
  for (const source of faces) {
    let face = { ...source }, merged;
    do {
      merged = false;
      for (const [i, other] of departmentFaces.entries()) {
        if (face.dx * other.dx + face.dz * other.dz < .99999) continue;
        const x = other.start[0] - face.start[0], z = other.start[1] - face.start[1];
        const from = x * face.dx + z * face.dz, to = from + other.length;
        if (Math.abs(x * face.dz - z * face.dx) > .003 || from > face.length + .004 || to < -.004) continue;
        const first = Math.min(0, from), last = Math.max(face.length, to);
        face.start = [face.start[0] + first * face.dx, face.start[1] + first * face.dz];
        face.length = last - first;
        face.x = face.start[0] + face.dx * face.length / 2; face.z = face.start[1] + face.dz * face.length / 2;
        departmentFaces.splice(i, 1); merged = true; break;
      }
    } while (merged);
    departmentFaces.push(face);
  }

  // Clearance alone cannot distinguish an aisle from the inside of a DSA,
  // isolation room or laboratory. Direction boards belong on the approach.
  const clinicalRooms = floor.districts.filter(room => room.poly
    && ['or', 'dsa', 'scrub', 'ct', 'dr', 'control', 'resus', 'lab', 'ward', 'clinic', 'ecg',
      'dental', 'ultrasound', 'treatment', 'pharmacy'].includes(room.kind));
  const publicRooms = floor.districts.filter(room => room.poly
    && ['hall', 'inpatient', 'corridor', 'waiting', 'lift', 'infusion'].includes(room.kind));
  const publicApproach = (x, z) => !clinicalRooms.some(room => inPolygon(room.poly, x, z))
    || publicRooms.some(room => inPolygon(room.poly, x, z));

  function fits(x, z, yaw, width, suspended = false, highLobby = false, aboveCabinets = false) {
    const pieces = Math.ceil(width / .072);
    for (let i = 0; i <= pieces; i++) {
      const offset = (i / pieces - .5) * width;
      const a = x + Math.cos(yaw) * offset;
      const b = z - Math.sin(yaw) * offset;
      if (!clearance.clear(a, b, .025)) return false;
      if (!aboveCabinets && !cabinetClearance.clear(a, b, .025)) return false;
      if (!suspended && !medicalClearance.clear(a, b, .025)) return false;
      if (suspended && !floor.soffit.some(p => inPolygon(p, a, b))
        && !(highLobby && floor.id === 1 && inPolygon([floor.atrium], a, b))) return false;
    }
    return true;
  }

  function reserve(x, z, yaw, width) {
    clearance.add([rectangle(x, z, width, .048, yaw)]);
  }

  function corridorCenter(x, z, requestedAxis) {
    if (!structure.clear(x, z, 0)) return null;
    const spans = [];
    for (const axis of requestedAxis ? [requestedAxis] : ['x', 'z']) {
      const dx = axis === 'x' ? 1 : 0, dz = axis === 'z' ? 1 : 0;
      const edge = direction => {
        let near = 0, far = 0;
        while (far < 12 && structure.clear(x + dx * far * direction, z + dz * far * direction, 0)) {
          near = far; far += .08;
        }
        if (far >= 12) return null;
        for (let i = 0; i < 12; i++) {
          const middle = (near + far) / 2;
          if (structure.clear(x + dx * middle * direction, z + dz * middle * direction, 0)) near = middle;
          else far = middle;
        }
        return (axis === 'x' ? x : z) + direction * (near + far) / 2;
      };
      const min = edge(-1), max = edge(1);
      if (min === null || max === null || max - min < 1.8 || max - min > 8) continue;
      spans.push({ axis, min, max, middle: (min + max) / 2, width: max - min });
    }
    return spans.sort((a, b) => a.width - b.width)[0] || null;
  }

  function clearSight(ax, az, bx, bz) {
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / .06));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      if (!structure.clear(ax + (bx - ax) * t, az + (bz - az) * t, .025)) return false;
    }
    return true;
  }

  function aisleSight(x, z, yaw, width, center) {
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    // The measured axis is the aisle's width, so the board must span that
    // axis. The old early return silently accepted boards parallel to travel.
    if (Math.abs(center.axis === 'x' ? cos : sin) < .985) return false;
    for (const direction of [-1, 1]) {
      let ax = x + (center.axis === 'z' ? direction * 4 : 0);
      let az = z + (center.axis === 'x' ? direction * 4 : 0);
      const approach = corridorCenter(ax, az, center.axis);
      if (!approach || approach.axis !== center.axis) continue;
      if (center.axis === 'x') ax = approach.middle;
      else az = approach.middle;
      if (!clearSight(ax, az, x, z)) continue;
      for (let i = 0; i <= 8; i++) {
        const across = (i / 8 - .5) * width;
        if (!clearSight(ax, az, x + cos * across, z - sin * across)) return false;
      }
    }
    return true;
  }

  // Select the nearest usable face parallel to the intended sign. The rear
  // edge of the board sits just in front of it, with a small mounting gap.
  function wallPose(x, z, yaw, width, fixedWidth = false, maxDistance = 1.65, aboveCabinets = false, margin = .03, surfaces = faces) {
    const tx = Math.cos(yaw);
    const tz = -Math.sin(yaw);
    let best;
    for (const edge of surfaces) {
      const align = edge.dx * tx + edge.dz * tz;
      if (Math.abs(align) < .985 || Math.hypot(edge.x - x, edge.z - z) > edge.length / 2 + 1.9) continue;
      const size = Math.min(width, edge.length - margin * 2);
      if (size < width * (fixedWidth ? .999 : .68)) continue;
      const [sx, sz] = edge.start;
      const projected = (x - sx) * edge.dx + (z - sz) * edge.dz;
      for (const shift of [0, -.40, .40, -.80, .80, -1.20, 1.20]) {
        const t = Math.max(size / 2 + margin, Math.min(edge.length - size / 2 - margin, projected + shift));
        const px = sx + t * edge.dx - Math.sign(align) * edge.dz * WALL_SIGN_OFFSET;
        const pz = sz + t * edge.dz + Math.sign(align) * edge.dx * WALL_SIGN_OFFSET;
        const heading = edge.yaw + (align < 0 ? Math.PI : 0);
        const distance = Math.hypot(x - px, z - pz);
        const score = distance + (width - size) * .34;
        if (distance > maxDistance || (best && score >= best.score)
          || !fits(px, pz, heading, size, false, false, aboveCabinets)) continue;
        best = { x: px, z: pz, yaw: heading, width: size, score };
      }
    }
    return best;
  }

  function mountRoomSideSign(p, y, title) {
    const nx = Math.sin(p.yaw), nz = Math.cos(p.yaw);
    const reach = ROOM_SIDE_SIGN.projection - WALL_SIGN_OFFSET;
    if (!fits(p.x + nx * reach, p.z + nz * reach, p.yaw, ROOM_SIDE_SIGN.width)) return null;
    const plate = roomSideSign(title);
    plate.position.set(p.x - nx * WALL_SIGN_OFFSET, y, p.z - nz * WALL_SIGN_OFFSET);
    plate.rotation.y = p.yaw;
    group.add(plate);
    return plate;
  }

  return {
    reserveLowRoute(x, z, width, depth, yaw = 0) {
      lowRouteObstacles.push([rectangle(x, z, width, depth, yaw)]);
    },
    mounted(item, x, y, z, yaw, width) {
      width = Math.max(width, item.userData.wallMounted?.width || 0);
      const p = wallPose(x, z, yaw, width, true);
      if (!p) return;
      reserve(p.x, p.z, p.yaw, p.width);
      item.position.set(p.x, y, p.z);
      item.rotation.y = p.yaw;
      group.add(item);
      return item;
    },
    wall(x, y, z, yaw, width, height, title, sub, options) {
      const p = wallPose(x, z, yaw, width);
      if (!p) return null;
      reserve(p.x, p.z, p.yaw, p.width);
      return sign(group, p.x, y, p.z, p.yaw, p.width, height, title, sub, options);
    },
    plaqueRow(x, z, yaw, width, plaques) {
      const p = wallPose(x, z, yaw, width);
      if (!p) return [];
      reserve(p.x, p.z, p.yaw, p.width);
      const gap = .14;
      const size = (p.width - gap * (plaques.length - 1)) / plaques.length;
      const height = size * 3 / 4;
      return plaques.map(({ title, sub = '' }, i) => {
        const shift = (i - (plaques.length - 1) / 2) * (size + gap);
        return sign(group, p.x + Math.cos(p.yaw) * shift, 2.08, p.z - Math.sin(p.yaw) * shift,
          p.yaw, size, height, title, sub, { theme: 'brass', kind: 'plaque' });
      });
    },
    header(edge, y, outward, width, height, title, sub, options) {
      const yaw = edge.yaw + (outward < 0 ? Math.PI : 0);
      const face = (edge.depth || .23) / 2;
      for (const factor of [1, .86, .72]) {
        const size = width * factor;
        for (const gap of [.035, .065, .105, .145, .205, .265]) {
          const offset = face + gap;
          const x = edge.x - edge.dz * offset * outward;
          const z = edge.z + edge.dx * offset * outward;
          if (!fits(x, z, yaw, size, false, false, y - height / 2 > cabinetTop + .04)) continue;
          reserve(x, z, yaw, size);
          const plate = sign(group, x, y, z, yaw, size, height, title, sub, options);
          for (const side of [-1, 1]) block(plate, MAT.steel, side * size * .34, 0,
            -gap / 2, .031, .031, gap);
          return plate;
        }
      }
      return null;
    },
    roomName(edge, y, outward, width, height, title, sub, options = {}) {
      title = roomSignTitle(title);
      roomPlaques ??= roomPlaqueMounts(group, floor);
      const plate = roomPlaques.mount(edge, outward, title, options);
      if (plate) {
        const nx = Math.sin(plate.rotation.y), nz = Math.cos(plate.rotation.y);
        reserve(plate.position.x + nx * WALL_SIGN_OFFSET, plate.position.z + nz * WALL_SIGN_OFFSET,
          plate.rotation.y, plate.userData.sign.width);
        return plate;
      }
      const exception = group.userData.roomPlaqueAudit.at(-1);
      if (exception.existingGuide) return null;
      const headerHeight = .18;
      const size = Math.max(.60, Math.min(width, edge.length - .06, 1.16));
      const yaw = edge.yaw + (outward < 0 ? Math.PI : 0);
      const nx = -edge.dz * outward, nz = edge.dx * outward;
      // A fixed transom uses two short tabs anchored to its crossbar. Never
      // attach to the moving leaf or pretend glazing is a solid wall backing.
      const frame = options.frameHeight;
      const layout = roomHeaderLayout(floor, edge);
      const center = Math.min(layout?.height ?? Math.max(y, frame ? frame + headerHeight / 2 + .055 : 0), floor.ceiling - .15);
      const face = layout?.normalOffset ?? (options.frameDepth || edge.depth || .18) / 2;
      const gap = .006;
      const header = roomHeaderPlaque(title, { width: size, height: headerHeight, icons: options.icons });
      header.position.set(edge.x + nx * (face + gap), center, edge.z + nz * (face + gap));
      header.rotation.y = yaw;
      const bottom = frame ? frame + .010 - center : -.035;
      for (const side of [-1, 1]) block(header, MAT.steel, side * size * .34, (bottom + .035) / 2,
        -gap / 2, .025, .035 - bottom, gap + .004);
      Object.assign(header.userData.roomHeaderPlaque, { at: [edge.x, edge.z], outward,
        mount: frame ? 'fixed-transom' : 'door-lintel', frameHeight: frame, reason: exception.reason });
      Object.assign(exception, { status: 'header', position: header.position.toArray(), width: size,
        mount: header.userData.roomHeaderPlaque.mount });
      group.add(header);
      return header;
    },
    omitRoomName(edge, title, reason) {
      (group.userData.roomPlaqueOmissions ??= []).push({ at: [edge.x, edge.z], title, reason });
    },
    department(edge, outward, name, sliding) {
      const yaw = edge.yaw + (outward < 0 ? Math.PI : 0);
      const nx = -edge.dz * outward, nz = edge.dx * outward;
      const size = sliding ? medicalDoorDimensions(edge.length, 0, sliding) : null;
      const parkingEnd = size ? size.travel + size.overlap : 0;
      const layout = departmentMountLayout(floor, edge);
      const room = floor.districts.find(room => room.name === name && room.poly);
      const candidates = [];
      for (const side of sliding ? [-sliding.direction, sliding.direction] : [1, -1]) {
        const parking = sliding && side === sliding.direction ? parkingEnd : 0;
        for (const extra of (layout?.jambGaps || [.40, .72, 1.04]).map(gap => gap + parking)) {
          const along = side * (edge.length / 2 + extra);
          const x = edge.x + edge.dx * along + nx * .15;
          const z = edge.z + edge.dz * along + nz * .15;
          // The 620 mm screen fits the oral clinic's 648 mm CAD pier with
          // 14 mm at each end. A blanket 30 mm margin skipped this entire pier.
          const p = wallPose(x, z, yaw, .62, true, .82, false, .01, departmentFaces);
          if (!p || Math.hypot(p.x - x, p.z - z) > .82) continue;
          const tangent = (p.x - edge.x) * edge.dx + (p.z - edge.z) * edge.dz;
          if (Math.abs(tangent) < edge.length / 2 + .32) continue;
          if (sliding && tangent * sliding.direction > 0
            && tangent * sliding.direction < edge.length / 2 + parkingEnd + .34) continue;
          const jambGap = Math.abs(tangent) - edge.length / 2;
          if (jambGap > (layout?.maxJambGap ?? 1.0) + parking) continue;
          const normal = Math.abs((p.x - edge.x) * nx + (p.z - edge.z) * nz);
          if (room && ![-.25, 0, .25].some(shift => [.30, .60, 1.0].some(depth => inPolygon(room.poly,
            p.x + edge.dx * shift - nx * (normal + depth), p.z + edge.dz * shift - nz * (normal + depth))))) continue;
          const ownDistance = Math.hypot(Math.max(0, Math.abs(tangent) - edge.length / 2), normal);
          if (floor.doors.some(door => {
            const other = span(door.a, door.b);
            return Math.hypot(other.x - edge.x, other.z - edge.z) > .02
              && Math.abs(other.dx * edge.dx + other.dz * edge.dz) > .995
              && Math.sqrt(distanceToSegmentSq(p.x, p.z, door.a, door.b)) + .02 < ownDistance;
          })) continue;
          candidates.push({ ...p, score: Math.hypot(p.x - edge.x, p.z - edge.z) });
        }
      }
      for (const p of candidates.sort((a, b) => a.score - b.score)) {
          const screenY = Math.min(1.50, floor.ceiling - .15 - ROOM_SIDE_SIGN.height - .12 - 1.09 / 2);
          const bottom = screenY + 1.09 / 2 + .12;
          const blade = mountRoomSideSign(p, bottom + ROOM_SIDE_SIGN.height / 2, name);
          if (!blade) continue;
          blade.name = `${name} · 双面侧向科室牌`;
          blade.userData.departmentBlade = name;
          blade.userData.departmentEntrance = { at: [edge.x, edge.z], outward,
            jambGap: Math.abs((p.x - edge.x) * edge.dx + (p.z - edge.z) * edge.dz) - edge.length / 2 };
          reserve(p.x, p.z, p.yaw, .64);
          const screen = queueDisplay(name);
          screen.userData.queueDisplay = { department: name, width: .62, height: 1.09 };
          screen.position.set(p.x, screenY, p.z);
          screen.rotation.y = p.yaw;
          group.add(screen);
          roomPlaques ??= roomPlaqueMounts(group, floor);
          roomPlaques.reserve(p.x, p.z, .70);
          return { screen, blade };
      }
      return null;
    },
    roomSide(edge, outward, name, sliding) {
      const yaw = edge.yaw + (outward < 0 ? Math.PI : 0);
      const nx = -edge.dz * outward, nz = edge.dx * outward;
      // Include the track's overhang when selecting a wall beside a sliding door.
      const cover = sliding ? medicalDoorDimensions(edge.length, 0, sliding).overlap + .07 : 0;
      const offset = (edge.depth || .18) / 2 + WALL_SIGN_OFFSET;
      for (const side of [-1, 1]) {
        for (const gap of [.20, .34, .48, .62].map(value => value + cover)) {
          const along = side * (edge.length / 2 + gap);
          const x = edge.x + edge.dx * along + nx * offset;
          const z = edge.z + edge.dz * along + nz * offset;
          const p = wallPose(x, z, yaw, ROOM_SIDE_SIGN.width, true, .14);
          if (!p) continue;
          const plate = mountRoomSideSign(p, Math.min(2.02, floor.ceiling - .70), name);
          if (!plate) continue;
          plate.name = `${name} · 侧边竖牌`;
          reserve(p.x, p.z, p.yaw, p.width);
          return plate;
        }
      }
      return null;
    },
    warning(edge, doorHeight, outward, title) {
      const light = this.header(edge, Math.min(doorHeight + .51, floor.ceiling - .16), outward,
        1.12, .23, title, '', { theme: title === '放射中' ? 'clinical' : 'emergency', kind: 'warning' });
      if (!light) return null;
      light.name = `${title} · 滚动电子屏`;
      block(light, MAT.plasticDark, 0, 0, -.023, 1.16, .27, .075);
      return light;
    },
    emergencyHeader(edge, doorHeight, outward, id) {
      const { width, height, thickness } = EMERGENCY_SIGN_SIZE;
      const yaw = edge.yaw + (outward < 0 ? Math.PI : 0);
      const opening = floor.doors.find(door => distanceToSegmentSq(edge.x, edge.z, door.a, door.b) < .02 ** 2
        && Math.abs(span(door.a, door.b).dx * edge.dx + span(door.a, door.b).dz * edge.dz) > .999);
      if (!opening || edge.length < width + .04) return null;
      // The wall starts above the cap or fixed transom, as in doors.js.
      // Plan-view walking clearance treats the whole doorway as solid and
      // incorrectly pushes a thin header away from its actual backing wall.
      const wallBottom = opening.type === 'auto' ? 2.68 : opening.glazed
        ? Math.min(floor.ceiling - .19, STOREY - .29) : doorHeight + DOOR_FRAME_FACE;
      const y = wallBottom + height / 2 + .02;
      if (y + height / 2 > floor.ceiling - .02) return null;
      // Leave 1 mm behind the rear printed face (0.5 mm beyond the enclosure).
      const offset = (edge.depth || .18) / 2 + thickness / 2 + .0005 + .001;
      const x = edge.x - edge.dz * offset * outward;
      const z = edge.z + edge.dx * offset * outward;
      reserve(x, z, yaw, width);
      const board = emergencyExitSign({ doubleSided: true });
      board.position.set(x, y, z); board.rotation.y = yaw;
      board.userData.emergencyExitSign.exitId = id;
      board.userData.emergencyExitSign.mount = 'door-header';
      group.add(board);
      return board;
    },
    emergencyRoute(x, z, direction, id) {
      lowRouteMount ??= emergencyRouteMounts(floor, decks, lowRouteObstacles);
      const pose = lowRouteMount(x, z, direction);
      if (!pose) return null;
      const axisX = Math.cos(pose.yaw), axisZ = -Math.sin(pose.yaw);
      const arrow = direction[0] * axisX + direction[1] * axisZ >= 0 ? 'right' : 'left';
      const board = emergencyExitSign({ arrow });
      board.position.set(pose.x, pose.y, pose.z);
      board.rotation.y = pose.yaw;
      Object.assign(board.userData.emergencyExitSign, {
        routeId: id, direction, mount: 'route-low-wall', surface: pose.surface, source: [x, z],
      });
      group.add(board);
      return board;
    },
    gateway(gate, edge, side) {
      const [doorX, doorZ] = gate.normal;
      const turn = side < 0 && gate.corridorTurn;
      const corridor = turn ? corridorCenter(edge.x - doorX * .78, edge.z - doorZ * .78, doorX ? 'x' : 'z') : null;
      if (turn && !corridor) throw new Error(`电梯入口吊牌缺少走廊净空：${floor.id}F / ${gate.id}`);
      // A side door is a turn from the aisle. Rotate the corridor-side sign
      // so its front's left and its back's right both point into the doorway.
      const [nx, nz] = corridor ? [doorZ, -doorX] : [doorX * side, doorZ * side];
      const originX = corridor?.axis === 'x' ? corridor.middle : edge.x;
      const originZ = corridor?.axis === 'z' ? corridor.middle : edge.z;
      const yaw = Math.atan2(nx, nz), height = gate.height ?? .36, y = floor.ceiling - .09 - height / 2;
      const title = side > 0 ? gate.front : gate.rear;
      const sub = turn ? 'INPATIENT LIFTS' : side > 0 ? gate.sub : gate.backSub;
      const arrow = turn ? 'arrow-left' : (side > 0 ? gate.arrow : gate.backArrow) || 'arrow-up';
      const back = turn ? { title, sub, arrow: 'arrow-right' } : {
        title: side > 0 ? gate.rear : gate.front, sub: side > 0 ? gate.backSub : gate.sub,
        arrow: (side > 0 ? gate.backArrow : gate.arrow) || 'arrow-up', kind: 'standard', items: [],
      };
      const maxWidth = corridor ? Math.min(gate.width, corridor.width - .52) : gate.width;
      const offsets = corridor ? [0, .24, -.24, .48, -.48] : [.48, .64, .82, 1.0];
      for (const factor of [1, .88, .76, .68, .56]) {
        const width = maxWidth * factor;
        for (const offset of offsets) {
          const x = originX + nx * offset, z = originZ + nz * offset;
          if (!publicApproach(x, z) || !fits(x, z, yaw, width, true, true)
            || corridor && !aisleSight(x, z, yaw, width, corridor)) continue;
          reserve(x, z, yaw, width);
          const board = sign(group, x, y, z, yaw, width, height, title, sub,
            { theme: hangingThemes.direction, kind: gate.items ? 'routes' : 'standard', items: gate.items,
              arrow, back: { ...back, theme: hangingThemes.direction } });
          board.name = `区域导向 · ${gate.id} · ${side > 0 ? '去向' : '返回'}`;
          board.userData.hanging = { category: 'direction', theme: hangingThemes.direction, corridor };
          board.userData.areaGate = { id: gate.id, side, at: [edge.x, edge.z], normal: [nx, nz], offset,
            title, sub, arrow, back, suspended: true };
          const roof = floor.id === 1 && inPolygon([floor.atrium], x, z) ? 7.5 : floor.ceiling;
          const rod = roof - y - height / 2 + .01;
          for (const end of [-1, 1]) block(board, MAT.steel, end * width * .37,
            height / 2 + rod / 2, 0, .018, rod, .018);
          return board;
        }
      }
      throw new Error(`区域入口吊牌无可用净空：${floor.id}F / ${gate.id} / ${side}`);
    },
    hanging(x, z, yaw, width, title, sub, options = {}) {
      const { category } = options;
      const theme = hangingThemes[category];
      if (!Object.hasOwn(hangingThemes, category)) throw new Error(`吊牌「${title}」缺少有效分类`);
      options = {
        ...options, theme,
        back: options.back && { ...options.back, theme },
      };
      const y = floor.ceiling - .53;
      const height = options.kind === 'room' ? .225 : .405;
      if (options.kind !== 'multiway') {
        const estimate = text => [...(text || '')].reduce((sum, char) =>
          sum + (char.charCodeAt(0) > 255 ? .19 : /[A-Z]/.test(char) ? .105 : .075), 0) + .86;
        width = Math.min(width, Math.max(2.05, estimate(title), estimate(sub)));
      }
      const rod = .54 - height / 2;
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      const reference = typeof options.centered === 'object' ? options.centered : null;
      const center = options.centered ? corridorCenter(reference?.x ?? x, reference?.z ?? z,
        reference?.axis ?? (typeof options.centered === 'string' ? options.centered : null)) : null;
      if (center) {
        if (center.axis === 'x') x = center.middle;
        else z = center.middle;
        // Keep the ends clear of projecting room blades on both aisle walls.
        const across = Math.abs(center.axis === 'x' ? cos : sin);
        if (across > .01) width = Math.min(width, (center.width - 1.10) / across);
      }
      for (const factor of [1, .87, .73, .61]) {
        const size = width * factor;
        for (const normal of [0, .38, -.38, .76, -.76, 1.12, -1.12]) {
          for (const sideways of center ? [0] : [0, .28, -.28, .57, -.57, .91, -.91]) {
            // A centred sign may move along the aisle or shrink, never drift sideways.
            const a = center ? x + (center.axis === 'z' ? normal : 0) : x + cos * sideways + sin * normal;
            const b = center ? z + (center.axis === 'x' ? normal : 0) : z - sin * sideways + cos * normal;
            if (category === 'direction' && !publicApproach(a, b)) continue;
            if (!fits(a, b, yaw, size, true)) continue;
            if (center && !aisleSight(a, b, yaw, size, center)) continue;
            reserve(a, b, yaw, size);
            const board = sign(group, a, y, b, yaw, size, height, title, sub, options);
            board.userData.hanging = { category, corridor: center, theme };
            for (const side of [-1, 1]) block(board, MAT.steel, side * size * .37, height / 2 + rod / 2, 0, .018, rod, .018);
            return board;
          }
        }
      }
      const board = this.wall(x, y, z, yaw, width, height, title, sub, { ...options, back: undefined });
      if (board) board.userData.hanging = { category, corridor: null, theme };
      return board;
    },
  };
}
