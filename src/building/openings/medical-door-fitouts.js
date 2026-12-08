import * as THREE from 'three';
import { polygonEdges, span } from '../../scene/spatial/polygons.js';
import { clinicalOpening } from '../clinical/layout.js';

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
