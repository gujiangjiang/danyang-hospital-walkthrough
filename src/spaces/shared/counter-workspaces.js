import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { sign } from '../../models/signage/framed-sign.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { rectangle } from '../../scene/spatial/polygons.js';
import { desk as deskModel } from '../../models/furniture/desks/office-desk.js';
import { computer as computerModel } from '../../models/equipment/office/computer.js';
import { officeChair } from '../../models/furniture/seating/office-chair.js';
import { rounded } from '../../render/geometry/component-primitives.js';
import { placePhone, placePrinter } from '../../scene/placement/office-devices.js';
import { onObject } from '../../scene/placement/mount-object.js';
import { SKIRTING_HEIGHT } from '../../data/finish-dimensions.js';

export function workPod(name, width = 1.4) {
  const g = deskModel({ w: width, d: .70, mat: MAT.laminate });
  onObject(g, computerModel({ scale: .92 }), -.18, .757, -.06, .1);
  onObject(g, officeChair(), -.22, 0, .58, Math.PI);
  if (width >= 1.30) placePrinter(g, `workpod-${name}`, width / 2 - .25, .7525, -.17, 0, .86, 'opposite-end');
  if (width >= 1.30) placePhone(g, `workpod-${name}`, .30, .7525, .14);
  if (width < 1.30) for (let i = 0; i < 3; i++) block(g, [MAT.blueAccent, MAT.laminate, MAT.blanket][i],
    width * .35, .774 + .012 * i, .18, .22, .013, .31, -.10 * i);
  if (name === '控制室') onObject(g, computerModel({ scale: .79 }), .37, .757, -.18, -.24);
  return g;
}

export function tracedWorktop(rig, runs, seats, plaque, nursing = false) {
  const staffed = Boolean(plaque || nursing);
  const top = staffed ? 1.055 : .76;
  for (const [left, north, right, south] of runs) {
    const x = (left + right) / 2, z = (north + south) / 2;
    const w = right - left, d = south - north;
    if (!rig.reserve(rectangle(x, z, w, d), '原图固定工作台')) continue;
    if (nursing) {
      rounded(rig.group, MAT.corian, x, top - .028, z, w, .056, d, .023);
      rounded(rig.group, finish.quartz, x, (.92 + SKIRTING_HEIGHT) / 2, z, w - .018, .92 - SKIRTING_HEIGHT, d - .018, .024);
      block(rig.group, finish.teal, x, .963, z, w - .020, .075, d - .020);
      block(rig.group, finish.skirting, x, SKIRTING_HEIGHT / 2, z, w - .066, SKIRTING_HEIGHT, d - .066);
    } else if (plaque) {
      block(rig.group, MAT.corian, x, top - .025, z, w, .05, d);
      block(rig.group, finish.greige, x, (1.005 + SKIRTING_HEIGHT) / 2, z, w - .016, 1.005 - SKIRTING_HEIGHT, d - .016);
      block(rig.group, finish.skirting, x, SKIRTING_HEIGHT / 2, z, w - .060, SKIRTING_HEIGHT, d - .060);
    } else {
      block(rig.group, MAT.laminate, x, top - .025, z, w, .05, d);
      for (const [a, b] of rectangle(x, z, w - .15, d - .15)) {
        block(rig.group, finish.frame, a, (top - .05) / 2, b, .048, top - .05, .048);
      }
    }
    rig.collision.add([rectangle(x, z, w, d)]);
  }
  for (const [x, z, yaw] of seats) {
    onObject(rig.group, computerModel({ scale: staffed ? .81 : .88 }), x, top, z, yaw);
    rig.place(officeChair(), x + Math.sin(yaw) * .62, z + Math.cos(yaw) * .62,
      yaw + Math.PI, [.52, .53]);
  }
  if (plaque) {
    const [x, z, yaw, title, theme] = plaque;
    sign(rig.group, x, .62, z, yaw, title.length > 4 ? 1.48 : 1.06, .23, title, '', { theme, kind: 'room' });
  }
}
