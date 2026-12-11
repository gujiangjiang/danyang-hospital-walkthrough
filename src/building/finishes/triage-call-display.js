import { TRIAGE_CALL_DISPLAY } from '../../data/triage-curtain-wall.js';
import { triageCallDisplay } from '../../models/displays/triage-call-display.js';
import { fireCabinetMounts } from './wall-fixture-mounts.js';

export function buildTriageCallDisplayRecess(group, floor) {
  if (floor.id !== 1) return [];
  const { hydrantId, width, height, y } = TRIAGE_CALL_DISPLAY;
  const mount = fireCabinetMounts(floor).find(item => item.id === hydrantId);
  const display = triageCallDisplay(TRIAGE_CALL_DISPLAY);
  display.position.set(mount.x, y, mount.z);
  display.rotation.y = mount.yaw;
  group.add(display);
  // Cut only this finished wall face; the CAD wall and its collision remain
  // continuous behind the shallow device recess, as for the fire cabinet.
  return [{ x: mount.x, z: mount.z, faceYaw: mount.yaw, width, low: y - height / 2, high: y + height / 2 }];
}
