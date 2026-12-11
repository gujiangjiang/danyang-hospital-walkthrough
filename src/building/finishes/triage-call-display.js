import { TRIAGE_CALL_DISPLAY } from '../../data/triage-curtain-wall.js';
import { triageCallDisplay } from '../../models/displays/triage-call-display.js';
import { fireCabinetMounts } from './wall-fixture-mounts.js';

export function buildTriageCallDisplay(group, floor) {
  if (floor.id !== 1) return;
  const { hydrantId, y, horizontalOffset } = TRIAGE_CALL_DISPLAY;
  const mount = fireCabinetMounts(floor).find(item => item.id === hydrantId);
  const display = triageCallDisplay(TRIAGE_CALL_DISPLAY);
  display.position.set(mount.x + Math.cos(mount.yaw) * horizontalOffset,
    y, mount.z - Math.sin(mount.yaw) * horizontalOffset);
  display.rotation.y = mount.yaw;
  group.add(display);
}
