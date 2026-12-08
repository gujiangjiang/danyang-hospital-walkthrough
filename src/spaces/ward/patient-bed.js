import * as THREE from 'three';
import { hospitalBed } from '../../models/equipment/medical/beds/hospital-bed.js';
import { oxygenPanel } from '../../models/equipment/medical/suspended/oxygen-panel.js';
import { resuscitationPendant } from '../../models/equipment/medical/suspended/resuscitation-pendant.js';
import { curtainTrack } from '../../models/fixtures/privacy-curtain-track.js';
import { clinicalCollision } from '../../scene/spatial/mesh-collision.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { eicuPendant } from '../../models/equipment/medical/suspended/eicu-pendant.js';
import { patientHeadWall } from '../../scene/spatial/wall-mount.js';
import { headwallFacesWindow, headwallRuns, mountBedHeadwall, mountHeadwallRun } from './headwall.js';
import { mountBedsideCabinet } from './bedside-cabinet.js';
import { reusableModel } from '../../render/resources.js';
import { onObject } from '../../scene/placement/mount-object.js';
import { TURN } from '../../scene/spatial/headings.js';
import { mountCriticalBedCurtain } from './critical-bed-privacy.js';

export function placePatientBed(rig, floor, nextIntensiveBedNumber, x, z, yaw,
  { icu = false, resusNumber = null, pendantYaw = 0, beamForward = 0, wardInfo = null } = {}) {
  const { group, collision, place } = rig;
  const resusBedNumber = resusNumber === null ? null : String(resusNumber).padStart(2, '0');
  const item = wardInfo ? reusableModel('ward-patient-bed', () => finishEquipment(hospitalBed())) : hospitalBed({ icu });
  item.name = resusNumber !== null ? `抢救床 ${resusNumber}` : '病房床位';
  const wall = patientHeadWall(floor, x, z, yaw);
  // Leave the original 40 mm finish plus 5 mm clearance behind the ICU
  // bed's 1.005 m end fittings; geometry must not sit on the room boundary.
  // The sill band projects about 112 mm from its CAD wall. Measure the
  // actual bed end, including the headboard, and keep 80 mm beyond the band.
  const sillBand = wardInfo && (wardInfo.headwallBelowWindow ?? headwallFacesWindow(floor, wall));
  const headDepth = icu ? 1.05 : sillBand ? -new THREE.Box3().setFromObject(item).min.z + .192 : 1.12;
  const againstWall = floor.id === 3 && resusBedNumber !== null;
  if (wall.distance < headDepth || againstWall && wall.distance < 3) {
    const offset = headDepth - wall.distance;
    x += Math.sin(yaw) * offset; z += Math.cos(yaw) * offset;
  }
  const room = againstWall ? '抢救室' : wardInfo?.room;
  const number = againstWall ? resusBedNumber : wardInfo?.number;
  item.userData.patientBed = { headDepth, resusNumber, yaw, room, number };
  if (!place(item, x, z, yaw, [1.03, 2.14 * item.scale.z], true, !sillBand)) return false;
  if (icu) clinicalCollision(collision, item);
  x = item.position.x; z = item.position.z;
  const setup = new THREE.Group();
  const head = icu ? -1.17 : -1.10;
  if (againstWall) {
    const [run] = headwallRuns(floor, { code: room, beds: [{ x, z, yaw, number }] });
    mountHeadwallRun(rig, run, { zone: '抢救室', terminals: false });
  } else if (floor.id === 3 && !wardInfo && !icu) {
    mountBedHeadwall(rig, floor, x, z, yaw);
  } else if (floor.id !== 3 && !icu && !wardInfo) {
    const mount = patientHeadWall(floor, x, z, yaw);
    const panel = oxygenPanel({ y: 1.27 });
    // Keep exact triangle provenance in the development audit after batching;
    // this fitting can project beyond the bed's walking footprint at a sill.
    if (import.meta.env.DEV) panel.traverse(mesh => {
      if (mesh.isMesh) mesh.userData.glazingFitting = `${item.name} · 床头供气面板`;
    });
    onObject(setup, panel, 0, 0,
      mount.distance < 1.6 ? -mount.distance + .025 : head);
  }
  let pendant;
  if (resusBedNumber !== null) {
    // Critical-care beds already receive gas and power from this ceiling
    // pendant. The old extra panel had no backing at freestanding beds.
    pendant = resuscitationPendant(floor.ceiling, resusBedNumber, { beamForward });
    // An optional local yaw allows the bed and pendant to be adjusted
    // independently; verify their final world directions, not local angles.
    pendant.rotation.y = pendantYaw;
    setup.add(pendant);
  } else if (icu) {
    pendant = eicuPendant(floor.ceiling, nextIntensiveBedNumber());
    onObject(group, pendant, x, 0, z, yaw); clinicalCollision(collision, pendant);
  }
  if (setup.children.length || !wardInfo && !pendant) onObject(group, setup, x, 0, z, yaw);
  if (resusNumber !== null) clinicalCollision(collision, setup);
  if (pendant) mountCriticalBedCurtain(rig, floor, item, pendant);
  else if (!wardInfo) {
    onObject(setup, curtainTrack(2.0, { y: floor.ceiling - .12, bottom: .12, retracted: .54 }), -.65, 0, 0, TURN);
  }
  if (!icu && !wardInfo && resusNumber === null) mountBedsideCabinet(rig, floor, item);
  return true;
}
