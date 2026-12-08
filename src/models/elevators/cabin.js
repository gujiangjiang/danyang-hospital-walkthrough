import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { sign } from '../signage/framed-sign.js';
import { rectangle } from '../../scene/spatial/polygons.js';
import { buildCeilingTray } from '../../building/ceilings/assemble.js';
import { LIFT_HEIGHT, slidingPanels } from './sliding-panels.js';

export function buildElevatorCabin(g, { cabinWidth: w, depth: d, width, stops, displayMaterial, canRide }) {
  block(g, MAT.stone, 0, -.034, -d / 2, w, .075, d);
  block(g, MAT.steel, 0, 2.51, -d / 2, w, .04, d);
  const panels = [-.40, .40].flatMap(x => [.30, .60].map(at => ['panel', x, -d * at, .60, .30]));
  // Keep the moving cabin ceiling 30 mm above the landing header's 2.410 m
  // soffit. Coplanar steel/cladding surfaces flickered from inside an open car.
  buildCeilingTray(g, [rectangle(0, -d / 2, w, d)], 2.44, 2.49, MAT.steel,
    [...panels, ['return', 0, -d * .83, .60, .30]]);
  block(g, MAT.steel, 0, 1.2, -d, w, 2.41, .065);
  block(g, finish.greige, 0, 1.61, -d + .047, w * .74, .87, .035);
  block(g, MAT.mirror, 0, 1.67, -d + .068, w * .67, .69, .009);
  block(g, MAT.wood, 0, .46, -d + .048, w * .88, .69, .045);
  for (const s of [-1, 1]) {
    block(g, MAT.steel, s * w / 2, 1.20, -d / 2, .064, 2.43, d);
    block(g, MAT.wood, s * (w / 2 - .043), .51, -d / 2, .035, .77, d - .134);
    block(g, MAT.aluminium, s * (w / 2 - .103), .94, -d / 2, .055, .05, d - .35);
    const jamb = s * (w + width) / 4;
    block(g, MAT.steel, jamb, 1.21, -.07, (w - width) / 2 + .026, LIFT_HEIGHT, .135);
  }
  block(g, MAT.steel, 0, .94, -d + .115, w - .2, .047, .060);
  const directions = `${stops[0] === 0 ? 'B1 / ' : ''}1–${stops.at(-1)}F`;
  sign(g, 0, 1.0, -d + .071, 0, Math.min(w - .18, 1.12), .206, '丹阳市人民医院', directions,
    { theme: 'light', kind: 'room' });
  block(g, MAT.steel, w / 2 - .04, 1.25, -.36, .035, .79, .36);
  block(g, displayMaterial, w / 2 - .061, 1.69, -.34, .008, .106, .28);
  for (const [i, floor] of stops.entries()) {
    const xx = w / 2 - .062;
    const yy = 1.0 + Math.floor(i / 3) * .094;
    const zz = -.459 + i % 3 * .111;
    block(g, canRide(floor) ? MAT.ledGreen : MAT.wallDark, xx, yy, zz, .012, .042, .065);
    sign(g, xx - .012, yy, zz, -Math.PI / 2, .053, .034, floor === 0 ? 'B1' : String(floor), '',
      { theme: canRide(floor) ? 'inpatient' : 'staff', kind: 'room' });
  }
  return slidingPanels(g, width, -.064, LIFT_HEIGHT, MAT.steel);
}
