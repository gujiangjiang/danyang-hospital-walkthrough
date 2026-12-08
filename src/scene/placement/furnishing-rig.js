import * as THREE from 'three';
import { finish } from '../../render/materials/finishes.js';
import { inPolygon, rectangle } from '../spatial/polygons.js';
import { blocksOpening, openingClearances } from '../spatial/opening-clearance.js';
import { onObject } from './mount-object.js';
import { placePatientBed } from '../../spaces/ward/patient-bed.js';

function groundShadow(root, x, z, w, d, yaw) {
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.34, d * 1.38), finish.shadow);
  plane.rotation.set(-Math.PI / 2, 0, yaw);
  plane.position.set(x, .008, z);
  root.add(plane);
}

export function furnishingRig(group, floor, collision, signs, defer = null) {
  const exhibits = [];
  const placedObjects = new Set();
  const clearances = openingClearances(floor);
  const audit = { placed: [], relocated: [], rejected: [], basins: [], restrooms: [], floorItems: [] };
  if (import.meta.env.DEV) group.userData.furnitureClearance = audit;
  const reserve = (polygon, name) => {
    if (blocksOpening(polygon, clearances)) {
      if (import.meta.env.DEV) audit.rejected.push({ name, polygon });
      return false;
    }
    if (import.meta.env.DEV) audit.placed.push({ name, polygon });
    return true;
  };
  const place = (item, x, z, yaw = 0, size = null, check = true, relocate = false) => {
    if (size) {
      const bounds = new THREE.Box3().setFromObject(item);
      const left = Math.min(-size[0] / 2, bounds.min.x), right = Math.max(size[0] / 2, bounds.max.x);
      const north = Math.min(-size[1] / 2, bounds.min.z), south = Math.max(size[1] / 2, bounds.max.z);
      const footprint = (a, b) => rectangle(a + (left + right) / 2 * Math.cos(yaw) + (north + south) / 2 * Math.sin(yaw),
        b - (left + right) / 2 * Math.sin(yaw) + (north + south) / 2 * Math.cos(yaw), right - left, south - north, yaw);
      const halfW = size[0] * .455, halfD = size[1] * .435;
      const nx = Math.max(1, Math.ceil(size[0] * .91 / .14));
      const nz = Math.max(1, Math.ceil(size[1] * .87 / .14));
      const fits = (cx, cz) => {
        for (let ix = 0; ix <= nx; ix++) for (let iz = 0; iz <= nz; iz++) {
          const a = (ix / nx * 2 - 1) * halfW;
          const b = (iz / nz * 2 - 1) * halfD;
          const px = cx + a * Math.cos(yaw) + b * Math.sin(yaw);
          const pz = cz - a * Math.sin(yaw) + b * Math.cos(yaw);
          if (!collision.clear(px, pz, .025, false)) return false;
        }
        return true;
      };
      if (blocksOpening(footprint(x, z), clearances)) {
        if (check && !relocate) return false;
        // Fixed preview furniture must obey the same doorway rule. Try the
        // nearest clear location in its original room, never across a wall.
        const room = floor.rooms.find(poly => inPolygon(poly, x, z));
        const offsets = [];
        for (let dx = -1.8; dx <= 1.81; dx += .2) for (let dz = -1.8; dz <= 1.81; dz += .2)
          offsets.push([dx, dz]);
        offsets.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
        const at = offsets.find(([dx, dz]) => (!room || inPolygon(room, x + dx, z + dz))
          && !blocksOpening(footprint(x + dx, z + dz), clearances) && fits(x + dx, z + dz));
        if (!at) {
          if (import.meta.env.DEV) audit.rejected.push({ name: item.name || '固定家具', x, z });
          return false;
        }
        if (import.meta.env.DEV) audit.relocated.push({ name: item.name || '固定家具', from: [x, z], to: [x + at[0], z + at[1]] });
        x += at[0]; z += at[1];
      }
      if (check && !fits(x, z)) return false;
      reserve(footprint(x, z), item.name || '室内家具');
      collision.add([rectangle(x, z, ...size, yaw)]);
      groundShadow(group, x, z, ...size, yaw);
    }
    if (import.meta.env.DEV && size) {
      const bounds = new THREE.Box3().setFromObject(item);
      audit.floorItems.push({ name: item.name || '室内家具', x, z, low: bounds.min.y, high: bounds.max.y,
        mount: item.userData.fixtureMount ?? 'floor' });
    }
    onObject(group, item, x, 0, z, yaw);
    placedObjects.add(item);
    return true;
  };
  const exhibit = (label, section, detail, x, z) => exhibits.push({ label, section, detail, x, z, type: 'exhibit', range: 2.15, targetHeight: 1.1 });
  let intensiveBeds = 0;
  const nextIntensiveBedNumber = () => rig.intensiveBedNumber ?? ++intensiveBeds;
  const bed = (...args) => placePatientBed(rig, floor, nextIntensiveBedNumber, ...args);
  const rig = { group, place, exhibit, exhibits, bed, collision, signs, reserve, placedObjects, basinAudit: audit.basins, restroomAudit: audit.restrooms,
    defer: defer || ((name, bounds, build) => build(rig)) };
  return rig;
}
