import { WARD_CURTAIN_BUNDLE, wardCurtainTrack } from '../../models/fixtures/privacy-curtain-track.js';
import { ceilingIvTrack } from '../../models/equipment/medical/infusion/ceiling-iv-track.js';
import { onObject } from '../../scene/placement/mount-object.js';
import { clinicalCollision } from '../../scene/spatial/mesh-collision.js';
import { blocksOpening, footprintsOverlap, openingClearances } from '../../scene/spatial/opening-clearance.js';
import { inPolygon, rectangle } from '../../scene/spatial/polygons.js';
import { registerCurtainControl } from '../../interaction/actions/curtain-control.js';

export function mountBedsideTracks(rig, floor, layout, cabinets) {
  const halfWidth = .62, clearances = openingClearances(floor);
  const { width, length } = WARD_CURTAIN_BUNDLE;
  for (const { bed, side } of cabinets) {
    const { x, z } = bed.position, yaw = bed.rotation.y;
    const { room, number } = bed.userData.patientBed;
    const label = `${layout.title ?? layout.code} · ${number}床`;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const at = (lateral, along) => [x + lateral * c + along * s, z - lateral * s + along * c];
    const vicinity = rectangle(x, z, 1.50, 3, yaw);
    const doors = clearances.filter(opening => footprintsOverlap(vicinity, opening.polygon));
    const roomPoly = floor.rooms.find(poly => inPolygon(poly, x, z));
    const clear = footprint => !blocksOpening(footprint, doors) && !cabinets.some(({ polygon }) => footprintsOverlap(footprint, polygon));

    // Gather on the straight run away from cabinets and door swings.
    const gatherAt = [.40, .20, -.50].find(along => {
      const footprint = rectangle(...at(-side * halfWidth, along), width + .01, length + .01, yaw);
      return clear(footprint);
    });
    if (gatherAt === undefined) throw new Error('床旁围帘缺少收拢净空：' + label);
    const canExtend = (lateral, along) => {
      const patch = rectangle(...at(lateral, along), width, width);
      return patch.every(p => inPolygon(roomPoly, ...p)) && clear(patch);
    };
    const curtain = wardCurtainTrack(floor.ceiling, -side, halfWidth, gatherAt, canExtend);
    curtain.name = `${label}围帘`;
    curtain.userData.bedsideTrack = { room, number, role: 'curtain' };
    onObject(rig.group, curtain, x, 0, z, yaw);
    registerCurtainControl(rig, floor, curtain, { handle: [-side * halfWidth, gatherAt] });

    const track = ceilingIvTrack(floor.ceiling);
    track.name = `${label}吊装输液架`;
    track.userData.bedsideTrack = { room, number, role: 'iv' };
    // Turn the bag inwards to hang above the bed edge rather than the aisle.
    const [ivX, ivZ] = at(halfWidth * side, -.09);
    onObject(rig.group, track, ivX, 0, ivZ, yaw + (side > 0 ? Math.PI : 0));
    clinicalCollision(rig.collision, track);
  }
}
