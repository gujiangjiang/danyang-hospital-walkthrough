import * as THREE from 'three';
import { MAT } from './render/materials/palette.js';
import { finish } from './render/materials/finishes.js';
import { sign } from './models/signage/framed-sign.js';
import { block } from './render/geometry/mesh-primitives.js';
import { polygonEdges, span } from './scene/spatial/polygons.js';
import { clinicalOpening } from './clinical-layout.js';

// User-requested fit-out on 建筑14/15's existing jambs. Keep the extracted CAD
// doors and reference strokes intact; the walkthrough uses corridor-side tracks.
// M1523: DOOR 4874/4959; M1023: WALL-增加 4938;
// DSA main: ZDM15-Q4; side: M10-Q4 / WALL-增加 4813.
const fitouts = [
  { floor: 1, at: [22.0495, 5.689], room: 'CT', direction: 1, face: 1, footSwitch: false, displayMode: 1 },
  { floor: 1, at: [33.2695, 5.689], room: 'DR', direction: 1, face: 1, footSwitch: false, displayMode: 1 },
  // 建筑15: stop before the fire-door return, including the track's 30 mm
  // end margin. Keep the same panel overlap and flush track as the other doors.
  { floor: 2, at: [2.4425, 24.691], room: '急诊手术室', direction: 1, face: -1,
    openLimit: .92, displayMode: 2 },
  { floor: 2, at: [1.1475, 31.001], room: '急诊手术室', direction: 1, face: 1, switchGap: .17, displayMode: 2 },
  { floor: 2, at: [15.949, 35.399], room: 'DSA', direction: 1, face: -1, displayMode: 2 },
];

export function medicalDoorFitouts(floor) {
  if (floor.id > 2) return floor.doors;
  return floor.doors.map(item => {
    const edge = span(item.a, item.b);
    if (floor.id === 2 && Math.hypot(edge.x + .030, edge.z - 26.3315) < .002) {
      return { ...item, type: 'swing', pair: false, swing: -1, room: '急诊手术室', medicalSwing: true };
    }
    if (floor.id === 2 && Math.hypot(edge.x - 21.300, edge.z - 36.6435) < .002) {
      // 建筑15 M10-Q4: north hinge, opening west into the DSA room.
      return { ...item, type: 'swing', pair: false, swing: 1, room: 'DSA', medicalSwing: true };
    }
    const fitout = fitouts.find(({ at, floor: id }) => id === floor.id && Math.hypot(at[0] - edge.x, at[1] - edge.z) < .002);
    return fitout ? { ...item, type: 'slide', pair: false, room: fitout.room,
      medicalSlide: { direction: fitout.direction, face: fitout.face, footSwitch: fitout.footSwitch !== false,
        standoff: fitout.standoff ?? .055, switchGap: fitout.switchGap ?? .21,
        overlap: fitout.overlap ?? .04, parkGap: fitout.parkGap ?? .02,
        openLimit: fitout.openLimit ?? 1, displayMode: fitout.displayMode ?? 2 } } : item;
  });
}

// openLimit is a fraction of the normal opening travel: 1 = full travel,
// .92 = 92%. It limits motion without shrinking the closed panel's cover.
export function medicalDoorDimensions(width, height = 0,
  { standoff = .055, overlap = .04, parkGap = .02, openLimit = 1 } = {}) {
  const bottom = .008;
  const leafWidth = width + overlap * 2;
  const fullTravel = (width + leafWidth) / 2 + parkGap;
  const limit = Number.isFinite(openLimit) ? THREE.MathUtils.clamp(openLimit, 0, 1) : 1;
  const travel = fullTravel * limit;
  // The casing covers the whole panel's swept width, with 30 mm beyond
  // both the closed and fully parked ends, including the door's overlap.
  return { overlap, bottom, standoff, parkGap, openLimit: limit, fullTravel,
    leafWidth, leafHeight: height + .025 - bottom, travel, trackLength: leafWidth + travel + .06 };
}

export function medicalDoorSeals(node, width, height, depth, fitout) {
  const { bottom } = medicalDoorDimensions(width, height, fitout);
  const sealDepth = .012;
  const normal = fitout.face * (depth / 2 + sealDepth / 2);
  const top = height + .025;
  const frame = new THREE.Group();
  frame.name = '横拉门门边密封框';
  frame.userData.medicalSeal = { depth: sealDepth };
  for (const side of [-1, 1]) block(frame, finish.doorFrame, side * (width / 2 + .012),
    (top + bottom) / 2, normal, .026, top - bottom, sealDepth);
  block(frame, finish.doorFrame, 0, height + .0125, normal, width - .002, .025, sealDepth);
  node.add(frame);
}

export function footSwitchRecesses(floor) {
  const faces = floor.walls.flatMap(polygonEdges).map(([a, b]) => ({ a, b, ...span(a, b) }));
  return floor.doors.flatMap(item => {
    if (!item.medicalSlide?.footSwitch) return [];
    const edge = span(item.a, item.b);
    const along = -item.medicalSlide.direction * (edge.length / 2 + item.medicalSlide.switchGap);
    const clinical = clinicalOpening(floor, item);
    return [-1, 1].map(side => {
      const target = clinical ? side < 0 ? clinical.near : clinical.far : side * item.depth / 2;
      let wall, x, z;
      for (const at of [along, -along]) {
        x = edge.x + edge.dx * at; z = edge.z + edge.dz * at;
        wall = faces.find(face => {
        const normal = -(face.x - edge.x) * edge.dz + (face.z - edge.z) * edge.dx;
        const t = (x - face.a[0]) * face.dx + (z - face.a[1]) * face.dz;
        return Math.abs(face.dx * edge.dx + face.dz * edge.dz) > .999
          && Math.abs(normal - target) < .015 && t > .15 && t < face.length - .15;
        });
        if (wall) break;
      }
      if (!wall) throw new Error(`脚踏槽缺少门边实墙：${item.room} / ${edge.x},${edge.z} / ${side}`);
      const offset = -(wall.x - edge.x) * edge.dz + (wall.z - edge.z) * edge.dx;
      return { item, side, x: x - edge.dz * offset, z: z + edge.dx * offset,
        yaw: edge.yaw + (side < 0 ? Math.PI : 0), width: .26, low: .09, high: .35, depth: .065 };
    });
  });
}

// 0: solid housing, 1: one 360 mm status area, 2: two areas in a 720 mm screen.
export function medicalDoorDisplay({ displayMode = 2 } = {}, warningTitle = '放射中') {
  const mode = !warningTitle ? 0 : [0, 1, 2].includes(displayMode) ? displayMode : 2;
  const labels = mode === 0 ? [] : mode === 1 ? [warningTitle] : ['放射中', '手术中'];
  return { mode, width: mode * .36, height: .125, labels };
}

export function medicalDoorTrack(node, width, height, depth, fitout, warningTitle) {
  const { direction, face } = fitout;
  const { travel, trackLength: length } = medicalDoorDimensions(width, height, fitout);
  const housingDepth = .15, halfDepth = housingDepth / 2;
  const track = new THREE.Group();
  track.name = '横拉门上导轨';
  track.position.set(direction * travel / 2, height + .135,
    face * (depth / 2 + .004 + halfDepth));
  track.rotation.y = face < 0 ? Math.PI : 0;
  const display = medicalDoorDisplay(fitout, warningTitle);
  track.userData.medicalTrack = { length, height: .21, depth: housingDepth, displayMode: display.mode };
  const cap = .025, bodyLength = length - cap * 2;
  if (display.mode) {
    const screenX = -direction * travel / 2 * face;
    const { width: screenWidth, height: screenHeight, labels } = display;
    const openingWidth = screenWidth + .024, openingHeight = screenHeight + .024;
    const left = screenX - openingWidth / 2, right = screenX + openingWidth / 2;
    // A solid rear housing and four front sections form an actual opening.
    // The display face sits 11 mm behind the casing, over the doorway centre.
    // The casing terminates at the INNER cap faces. Previously the full-
    // length casing and caps rendered the same end/top/front surfaces twice.
    const frontDepth = .04, frontZ = halfDepth - frontDepth / 2;
    block(track, finish.doorFrame, 0, 0, -frontDepth / 2, bodyLength, .21, housingDepth - frontDepth);
    block(track, finish.doorFrame, (left - bodyLength / 2) / 2, 0, frontZ, left + bodyLength / 2, .21, frontDepth);
    block(track, finish.doorFrame, (right + bodyLength / 2) / 2, 0, frontZ, bodyLength / 2 - right, .21, frontDepth);
    for (const side of [-1, 1]) block(track, finish.doorFrame, screenX,
      side * (.21 + openingHeight) / 4, frontZ, openingWidth, (.21 - openingHeight) / 2, frontDepth);
    block(track, MAT.plasticDark, screenX, 0, halfDepth - .059, openingWidth, openingHeight, .008);
    const title = labels.join(' / ');
    const screen = sign(track, screenX, 0, halfDepth - .032, 0, screenWidth, screenHeight, title, '',
      { kind: 'warning', items: labels.map(label => ({ label, theme: label === '放射中' ? 'clinical' : 'emergency' })) });
    screen.userData.medicalDisplay = display;
    screen.name = `${title} · 轨道内嵌滚动屏`;
  } else block(track, finish.doorFrame, 0, 0, 0, bodyLength, .21, housingDepth);
  block(track, MAT.steel, 0, -.111, 0, bodyLength - .005, .012, .055);
  for (const end of [-1, 1]) {
    const panel = block(track, finish.frame, end * (length - cap) / 2, 0, 0, cap, .21, housingDepth);
    panel.userData.medicalTrackCap = true;
  }
  node.add(track);
  return track;
}

export function medicalPullHandles(leaf, width, direction, face) {
  for (const side of [-1, 1]) {
    const handle = new THREE.Group();
    handle.name = '横拉门手动拉手';
    handle.position.set(-direction * (width / 2 - .14), 1.02, 0);
    handle.userData.pullHandle = { side };
    block(handle, MAT.steel, 0, 0, side * .031, .085, .46, .01);
    if (side === face) {
      for (const y of [-.18, .18]) block(handle, MAT.steel, 0, y, side * .06, .028, .025, .058);
      block(handle, MAT.steel, 0, 0, side * .089, .026, .385, .026);
    } else {
      // A low-profile finger pull clears the wall when this face parks over
      // it. A second projecting bar would otherwise slide into the masonry.
      block(handle, MAT.plasticDark, 0, 0, side * .037, .052, .29, .002);
      for (const edge of [-1, 1]) {
        block(handle, MAT.steel, edge * .032, 0, side * .041, .012, .31, .01);
        block(handle, MAT.steel, 0, edge * .15, side * .041, .052, .012, .01);
      }
      block(handle, MAT.steel, .015, 0, side * .045, .015, .23, .012);
    }
    leaf.add(handle);
  }
}

export function footSwitch(group, recess, door) {
  const root = new THREE.Group();
  root.name = `${recess.item.room} · 墙脚方形脚踏槽`;
  root.position.set(recess.x, (recess.low + recess.high) / 2, recess.z);
  root.rotation.y = recess.yaw;
  root.userData.footSwitch = { width: recess.width, depth: recess.depth, side: recess.side };
  const size = recess.width;
  block(root, MAT.plasticDark, 0, 0, -recess.depth - .004, size, size, .008);
  for (const side of [-1, 1]) {
    block(root, MAT.steel, side * (size + .014) / 2, 0, -.026, .014, size + .028, .078);
    block(root, MAT.steel, 0, side * (size + .014) / 2, -.026, size, .014, .078);
    block(root, finish.doorFrame, side * (size + .024) / 2, 0, .006, .024, size + .048, .012);
    block(root, finish.doorFrame, 0, side * (size + .024) / 2, .006, size, .024, .012);
  }
  const pedal = block(root, MAT.steel, 0, -.083, -.027, .20, .019, .072);
  pedal.name = '脚踏压板';
  pedal.userData.keepSeparate = true;
  pedal.rotation.x = -.16;
  block(root, finish.exit, 0, .112, -.006, .084, .009, .009);
  sign(root, 0, .218, .013, 0, .30, .10, '脚踩开门', '', { theme: 'light', kind: 'room' });
  group.add(root);
  const nx = Math.sin(recess.yaw), nz = Math.cos(recess.yaw);
  return {
    type: 'footSwitch', x: recess.x + nx * .045, z: recess.z + nz * .045,
    targetHeight: root.position.y, range: 1.05, label: `${recess.item.room} · 脚踩开门`, door, root, pressed: 0,
    activate() { this.pressed = .32; door.activate(); },
    canReach(pos) {
      if ((pos.x - recess.x) * nx + (pos.z - recess.z) * nz < .02) return false;
      for (const t of [.25, .5, .75, .93]) {
        if (!door.collision.clear(THREE.MathUtils.lerp(pos.x, this.x, t),
          THREE.MathUtils.lerp(pos.z, this.z, t), .025, false, root.position.y)) return false;
      }
      return true;
    },
    update(dt, pos) {
      if (pos) {
        const dx = pos.x - recess.x, dz = pos.z - recess.z;
        const across = dx * nx + dz * nz, along = dx * nz - dz * nx;
        if (across > .20 && across < .48 && Math.abs(along) < .21 && this.canReach(pos)) this.activate();
      }
      this.pressed = Math.max(0, this.pressed - dt);
      pedal.rotation.x = this.pressed ? .06 : -.16;
    },
  };
}
