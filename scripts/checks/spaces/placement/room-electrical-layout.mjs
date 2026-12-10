import * as THREE from 'three';
import { MAT } from '../../../../src/render/materials/palette.js';
import { finish } from '../../../../src/render/materials/finishes.js';
import { clinicalFinish } from '../../../../src/building/clinical/shell.js';
import { medicalDoorDimensions } from '../../../../src/building/openings/medical-door-fitouts.js';
import { windowProfile } from '../../../../src/building/openings/window-assemblies.js';
import { ELECTRICAL_PLATE } from '../../../../src/models/fixtures/electrical/faceplate.js';
import { FLOOR_BOX_SIZE, WORKSTATION_SPACING } from '../../../../src/models/fixtures/electrical/workstation-outlets.js';
import { blocksOpening, openingClearances } from '../../../../src/scene/spatial/opening-clearance.js';
import { inPolygon, polygonEdges, rectangle, span } from '../../../../src/scene/spatial/polygons.js';

const WALL_REACH = .32;
const STATION_WIDTH = ELECTRICAL_PLATE + WORKSTATION_SPACING;
const STATION_REACH = 1.35;
const metres = value => +value.toFixed(4);
const at = ({ x, z }) => [metres(x), metres(z)];
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const degrees = yaw => +THREE.MathUtils.radToDeg(yaw).toFixed(3);

function roomCatalogue(floor) {
  const catalogue = floor.rooms.map(poly => ({ poly, doors: [], samples: [] }));
  const locate = (x, z) => catalogue.find(room => inPolygon(room.poly, x, z));
  for (const opening of [...floor.doors, ...(floor.passages ?? [])]) {
    const door = span(opening.a, opening.b);
    for (const side of [-1, 1]) for (const margin of [.07, .26, .56]) {
      const d = ((opening.depth || .18) / 2 + margin) * side;
      const anchor = { x: door.x - door.dz * d, z: door.z + door.dx * d };
      const room = locate(anchor.x, anchor.z);
      if (!room) continue;
      room.doors.push({ door, side, anchor, opening });
      break;
    }
  }
  for (const room of catalogue) {
    const labels = floor.districts.filter(({ locationPoly, poly }) => (locationPoly ?? poly) === room.poly);
    const label = labels.find(({ kind }) => !['shaft', 'balcony'].includes(kind));
    room.label = label;
    room.anchor = label || room.doors[0]?.anchor;
    room.wet = labels.some(({ kind }) => ['wc', 'wash', 'scrub'].includes(kind));
    // Include door-connected, unlabelled rooms and vestibules; exclude the
    // unlabelled slivers within the vertical shafts and plan cutouts.
    const [ring] = room.poly;
    const area = Math.abs(ring.reduce((sum, [x, z], i) => {
      const [a, b] = ring[(i + 1) % ring.length];
      return sum + x * b - z * a;
    }, 0)) / 2;
    room.eligible = Boolean(label || !labels.length && room.doors.length && area >= 1.3);
  }
  return { catalogue, locate };
}

function wallSamples(floor, locate) {
  const windows = floor.windows.map(window => {
    const { body, depth } = windowProfile(floor, window);
    return [rectangle(body.x, body.z, body.length, depth, body.yaw)];
  });
  const samples = [];
  for (const poly of [...floor.walls, ...floor.columns, ...(floor.partitions ?? []),
    ...(floor.id === 3 ? floor.glassPartitions ?? [] : []), ...windows]) {
    for (const [a, b] of polygonEdges(poly)) {
      const { dx, dz, yaw, length } = span(a, b);
      if (length < .14) continue;
      const margin = Math.min(.13, length / 2), count = Math.max(1, Math.ceil((length - margin * 2) / .18));
      for (let i = 0; i <= count; i++) {
        const t = THREE.MathUtils.lerp(margin, length - margin, i / count);
        const x = a[0] + dx * t, z = a[1] + dz * t;
        const room = locate(x - dz * .075, z + dx * .075) ?? locate(x - dz * .16, z + dx * .16);
        const sample = { x, z, yaw, room };
        room?.samples.push(sample);
        samples.push(sample);
      }
    }
  }
  return samples;
}

function openingZones(floor) {
  const zones = openingClearances(floor);
  for (const { item, x, z, dx, dz, yaw, length } of [...zones]) {
    if (!['auto', 'slide'].includes(item.type)) continue;
    const slide = item.medicalSlide, size = slide && medicalDoorDimensions(length, 0, slide);
    const normal = slide ? slide.face * (item.depth / 2 + size.standoff) : item.type === 'slide' ? item.depth / 2 + .032 : 0;
    const along = size ? slide.direction * size.travel / 2 : 0;
    const width = size ? size.leafWidth + size.travel : length * 2 + .12;
    const a = x + dx * along - dz * normal, b = z + dz * along + dx * normal;
    zones.push({ x: a, z: b, length: width, polygon: rectangle(a, b, width + .12, .24, yaw) });
  }
  return (x, z, yaw, width, depth) => blocksOpening(rectangle(x, z, width + .09, depth, yaw),
    zones.filter(zone => Math.abs(zone.x - x) < zone.length + 1.8 && Math.abs(zone.z - z) < zone.length + 1.8));
}

function surfaces(world) {
  const { floor, group } = world;
  const bins = new Map(), ray = new THREE.Raycaster(), normal = new THREE.Matrix3();
  const wallMaterials = new Set([MAT.wall, MAT.wallTile, finish.panel, finish.cladding, finish.columnGuard, clinicalFinish]);
  function indexMesh(mesh) {
    if (!mesh.isMesh || [MAT.contactShadow, finish.shadow].includes(mesh.material)) return;
    const { min, max } = new THREE.Box3().setFromObject(mesh);
    if (max.y < floor.y - .04 || min.y > floor.y + 1.65) return;
    for (let x = Math.floor(min.x - .50); x <= Math.floor(max.x + .50); x++) {
      for (let z = Math.floor(min.z - .50); z <= Math.floor(max.z + .50); z++) {
        const key = `${x},${z}`;
        if (!bins.has(key)) bins.set(key, []);
        bins.get(key).push({ mesh, min, max });
      }
    }
  }
  function indexNode(node) {
    if (node.userData.roomElectrical) return;
    indexMesh(node);
    node.children.forEach(indexNode);
  }
  indexNode(group);
  const nearOpening = openingZones(floor);
  function probe(x, y, z, dx, dy, dz, reach, tolerance, wall) {
    const candidates = bins.get(`${Math.floor(x)},${Math.floor(z)}`) ?? [];
    const height = floor.y + y;
    ray.ray.origin.set(x + dx * reach, height + dy * reach, z + dz * reach);
    ray.ray.direction.set(-dx, -dy, -dz);
    ray.far = reach + tolerance;
    const [hit] = ray.intersectObjects(candidates.filter(({ min, max }) =>
      min.x <= x + reach + .04 && max.x >= x - reach - .04 && min.z <= z + reach + .04 && max.z >= z - reach - .04
      && min.y <= height + (dy ? reach : .001) && max.y >= height - (dy ? tolerance : .001)).map(entry => entry.mesh));
    if (!hit || Math.abs(reach - hit.distance) > tolerance || wall && !wallMaterials.has(hit.object.material)) return null;
    const direction = hit.face.normal.clone().applyNormalMatrix(normal.getNormalMatrix(hit.object.matrixWorld));
    return direction.dot(ray.ray.direction) < -.98 ? reach - hit.distance : null;
  }
  function wall({ x, z, yaw }, y, width, reach = WALL_REACH) {
    const nx = Math.sin(yaw), nz = Math.cos(yaw);
    if (nearOpening(x + nx * .063, z + nz * .063, yaw, width, .14)) return null;
    const delta = probe(x, y, z, nx, 0, nz, reach, .045, true);
    if (delta === null) return null;
    for (const side of [-1, 1]) for (const rise of [-.038, .038]) {
      const offset = side * (width / 2 - .004);
      const backing = probe(x + offset * nz, y + rise, z - offset * nx, nx, 0, nz, reach, .045, true);
      if (backing === null || Math.abs(backing - delta) > .003) return null;
    }
    return [metres(x + nx * (delta + .0006)), metres(y), metres(z + nz * (delta + .0006)), degrees(yaw)];
  }
  function floorBox({ x, z, yaw }) {
    const [w, d] = FLOOR_BOX_SIZE;
    if (nearOpening(x, z, yaw, w, d + .05)) return null;
    const y = probe(x, 0, z, 0, 1, 0, .14, .026, false);
    if (y === null || rectangle(x, z, w - .006, d - .006, yaw).some(([a, b]) => {
      const corner = probe(a, 0, b, 0, 1, 0, .14, .026, false);
      return corner === null || Math.abs(y - corner) > .002;
    })) return null;
    return [metres(x), metres(y + .0009), metres(z), degrees(yaw)];
  }
  return { wall, floorBox };
}

function workpoints(group) {
  const desks = new Map(), standalone = [];
  group.traverse(item => {
    if (item.userData.officeDesk) desks.set(item, desks.get(item) ?? item);
    if (!item.userData.desktopComputer) return;
    let desk = item.parent;
    while (desk && !desk.userData.officeDesk && desk !== group) desk = desk.parent;
    if (!desk?.userData.officeDesk) standalone.push(item);
    else if (desks.get(desk) === desk) desks.set(desk, item);
  });
  // Fitted counters sometimes attach the computer and its desk as siblings.
  // Use the real desktop footprint so both nodes resolve to one workpoint.
  for (const computer of standalone) {
    const p = computer.getWorldPosition(new THREE.Vector3());
    const desk = [...desks].find(([item, target]) => {
      if (item !== target || !item.userData.officeDesk) return false;
      const { x, y, z } = item.worldToLocal(p.clone());
      const { width, depth, height } = item.userData.officeDesk;
      return Math.abs(x) <= width / 2 && Math.abs(z) <= depth / 2 && Math.abs(y - height) < .06;
    })?.[0];
    desks.set(desk ?? computer, computer);
  }
  return [...desks].map(([desk, target]) => {
    const p = target.getWorldPosition(new THREE.Vector3());
    const forward = target.getWorldDirection(new THREE.Vector3());
    return { x: p.x, y: p.y + (target.userData.officeDesk?.height ?? 0), z: p.z,
      yaw: Math.atan2(forward.x, forward.z), name: desk.name || desk.parent.name || '工作台' };
  });
}

function waterPoints(world) {
  const points = [...world.floor.washbasins, ...(world.floor.basinBanks ?? [])].map(({ at: [x, z] }) => ({ x, z }));
  world.group.traverse(item => {
    if (['basin', 'shower'].includes(item.userData.restroomFixture?.kind)
      || ['淋浴', '洗手盆'].includes(item.userData.wardBathroom?.role)
      || item.isGroup && / · (淋浴房|洗手台|洗手盆)$/.test(item.name)) points.push(item.getWorldPosition(new THREE.Vector3()));
  });
  return points;
}

function entryScore(point, room, preferLatch) {
  if (!room.doors.length) return distance(point, room.anchor);
  return .18 * distance(point, room.anchor) + Math.min(...room.doors.flatMap(({ door, opening, side }) => [-1, 1].map(end => {
    const t = end * (door.length / 2 + .26), n = side * ((opening.depth || .18) / 2 + .045);
    return distance(point, { x: door.x + door.dx * t - door.dz * n, z: door.z + door.dz * t + door.dx * n })
      + (preferLatch && end < 0 && opening.type === 'swing' && !opening.pair ? .34 : 0);
  })));
}

function planFloor(world) {
  const { floor, group } = world;
  const { catalogue, locate } = roomCatalogue(floor);
  const samples = wallSamples(floor, locate);
  const backing = surfaces(world), wet = waterPoints(world);
  const used = [], rooms = [], workstations = [], missing = [];
  const available = (p, y, width) => used.every(({ pose: [x, height, z], width: other }) =>
    Math.abs(y - height) > .115 || distance(p, { x, z }) >= (width + other) / 2 + .07);
  function select(candidates, heights, width, score, reach = WALL_REACH) {
    const ordered = candidates.map(p => ({ p, cost: score(p) })).filter(({ cost }) => Number.isFinite(cost))
      .sort((a, b) => a.cost - b.cost);
    for (const y of heights) for (const { p } of ordered) {
      if (!available(p, y, width)) continue;
      const pose = backing.wall(p, y, width, reach);
      if (!pose) continue;
      used.push({ pose, width });
      return pose;
    }
    return null;
  }
  for (const point of workpoints(group)) {
    const room = locate(point.x, point.z);
    const height = point.y - floor.y;
    const target = Math.min(1.21, Math.max(.89, height + .15));
    const wall = select(room?.samples ?? [], [target, target + .13, .47], STATION_WIDTH,
      p => distance(p, point) < STATION_REACH ? distance(p, point) : Infinity);
    const desk = at(point);
    if (wall) { workstations.push({ desk, wall }); continue; }
    const { yaw } = point, nx = Math.sin(yaw), nz = Math.cos(yaw);
    const alternatives = [.22, -.19, .38, -.37, .50, -.49, .66].flatMap(front =>
      [.24, -.24, 0, .43, -.43, .60, -.60].map(side =>
        ({ x: point.x + nx * front + nz * side, z: point.z + nz * front - nx * side, yaw })));
    let floorBox;
    for (const p of alternatives) {
      if (locate(p.x, p.z) !== room || !available(p, 0, FLOOR_BOX_SIZE[0])) continue;
      floorBox = backing.floorBox(p);
      if (floorBox) break;
    }
    if (!floorBox) { missing.push({ desk, name: point.name }); continue; }
    used.push({ pose: floorBox, width: FLOOR_BOX_SIZE[0] });
    workstations.push({ desk, floorBox });
  }
  for (const room of catalogue.filter(room => room.eligible)) {
    const name = room.label?.name ?? '辅助空间', anchor = at(room.anchor);
    const dry = room.wet ? room.samples.filter(p => wet.every(w => distance(w, p) > .66)) : room.samples;
    const entry = samples.filter(p => p.room !== room && p.room?.eligible && room.doors.some(({ anchor }) => distance(anchor, p) < 1.50));
    const dryEntry = entry.filter(p => wet.every(w => distance(w, p) > .66));
    const switchScore = p => entryScore(p, room, true);
    const outletScore = p => room.wet ? entryScore(p, room, false) : distance(p, room.anchor);
    const plate = ELECTRICAL_PLATE, low = [.31, .49, .68, .91, 1.10];
    const light = select(dry, [1.26, 1.18], plate, switchScore)
      ?? select(room.wet ? dryEntry : room.samples, [1.26, 1.12], plate, switchScore, .20);
    const power = select(dry, room.wet ? [1.13, 1.37] : low, plate, outletScore)
      ?? select(room.wet ? dryEntry : room.samples, room.wet ? [1.13, 1.37] : low, plate, outletScore, .20);
    if (!light || !power) { missing.push({ name, anchor, light: Boolean(light), power: Boolean(power), samples: dry.length }); continue; }
    rooms.push({ name, anchor, switch: light, power, ...(room.wet ? { covered: true } : {}) });
  }
  return { layout: { rooms, workstations }, missing };
}

export function generateElectricalLayouts(hospital) {
  hospital.scene.updateMatrixWorld(true);
  return Object.fromEntries(hospital.built.map(world => [world.floor.id, planFloor(world)]));
}

export function checkElectricalLayouts(hospital) {
  hospital.scene.updateMatrixWorld(true);
  return hospital.built.map(world => {
    const { floor, group } = world;
    const { catalogue } = roomCatalogue(floor);
    const rooms = new Map(catalogue.filter(room => room.eligible).map(room => [at(room.anchor).join(','), []]));
    const workstations = new Set(workpoints(group).map(point => at(point).join(',')));
    const expectedDesks = workstations.size, backing = surfaces(world);
    const zoneMeshes = new Map();
    let floorBoxes = 0, checked = 0;
    group.traverse(item => {
      if (item.userData.roomElectrical) {
        const meshes = [];
        item.traverse(child => { if (child.isMesh) meshes.push(child); });
        zoneMeshes.set(item, meshes);
      }
      const mount = item.userData.electricalMount;
      if (!mount) return;
      const require = (condition, problem) => {
        if (!condition) throw Error(`${floor.id}F ${item.name} (${at(item.position)}): ${problem}`);
      };
      const { x, y, z } = item.getWorldPosition(new THREE.Vector3());
      const yaw = item.rotation.y, p = { x, z, yaw };
      if (mount.room) {
        const fixtures = rooms.get(mount.room.join(','));
        require(fixtures, '没有对应的房间');
        fixtures.push(item.userData.electricalFixture);
      } else {
        require(workstations.delete(mount.desk.join(',')), '工位接口重复或没有对应的工作台');
        require(distance(p, { x: mount.desk[0], z: mount.desk[1] }) <= STATION_REACH + .04, '接口离工位过远');
        require(['network', 'power'].every(kind => item.children.some(o => o.userData.electricalFixture === kind)), '缺少电源或网口');
      }
      const width = mount.desk ? STATION_WIDTH : ELECTRICAL_PLATE;
      const pose = mount.floorBox ? backing.floorBox(p)
        : backing.wall(p, y - floor.y, width) ?? backing.wall(p, y - floor.y, width, .20);
      require(pose && Math.hypot(pose[0] - x, pose[1] - (y - floor.y), pose[2] - z) < .004, '开口、家具或饰面净空不足');
      for (const side of mount.desk ? [-.5, .5] : [0]) {
        const origin = item.localToWorld(new THREE.Vector3(side * WORKSTATION_SPACING, 0, .04));
        const direction = item.getWorldDirection(new THREE.Vector3()).negate();
        const [front] = new THREE.Raycaster(origin, direction, 0, .04).intersectObjects(zoneMeshes.get(item.parent));
        const projection = front && .04 - front.distance;
        require(projection >= .001 && projection <= (mount.floorBox ? .010 : .022), '面板缺失或凸出过多');
      }
      floorBoxes += Number(Boolean(mount.floorBox));
      checked++;
    });
    for (const [anchor, fixtures] of rooms) {
      if (fixtures.length !== 2 || !fixtures.includes('switch') || !fixtures.includes('power'))
        throw Error(`${floor.id}F 房间 (${anchor}) 缺失开关或电源插座`);
    }
    if (workstations.size) throw Error(`${floor.id}F 工位缺失电源或网口：${[...workstations].join(' / ')}`);
    return { floor: floor.id, rooms: rooms.size, workstations: expectedDesks, floorBoxes, checked };
  });
}
