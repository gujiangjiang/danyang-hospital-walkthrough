import { treatmentCart, TREATMENT_CART_SIZE } from '../../models/equipment/medical/carts/treatment-cart.js';
import { stretcher } from '../../models/equipment/medical/beds/stretcher.js';
import { linenTrolley } from '../../models/furniture/trolleys/linen-trolley.js';
import { TURN, E } from '../../scene/spatial/headings.js';
import { CRITICAL_CURTAIN_FOOT } from '../../models/fixtures/critical-bed-curtain.js';

export function furnishResuscitationHall(rig, { fixed, place, bed }) {
  const { exhibit, signs } = rig;
  fixed(stretcher, 28.87, 33.15, TURN, [.85, 2.08]);
  // Rotate only the two preview beds a quarter-turn around their CAD centres.
  // Their pendants keep the released world yaw (3π/4) and position: the head
  // now sits beside the tower and the bed axis is perpendicular to its beam.
  const diagonalBedYaw = 3 * Math.PI / 4;
  const resuscitationBeds = [[25.68, 11.62, E], [25.68, 14.27, E], [25.68, 17.42, E],
    [17.99, 15.54, 0], [20.81, 15.62, 0],
    [13.43, 16.24, diagonalBedYaw], [15.32, 18.31, diagonalBedYaw],
    [18.20, 20.82, Math.PI], [21.1, 20.82, Math.PI], [18.55, 24.45, 0],
    [18.25, 28.07, Math.PI], [21.00, 28.13, Math.PI], [29.08, 24.32, 0],
    [26.26, 28.34, Math.PI], [29.08, 28.48, Math.PI], [26.26, 31.33, 0]];
  resuscitationBeds.forEach(([x, z, yaw, pendantYaw = 0], i) => bed(x, z, yaw, { icu: true, resusNumber: i + 1, pendantYaw }));
  fixed(treatmentCart, 22.1, 24.67, Math.PI, TREATMENT_CART_SIZE);
  fixed(treatmentCart, 22.2, 18.53, .08, TREATMENT_CART_SIZE);
  // Park in the hall: the former position occupied the treatment counter's footprint.
  place(() => {
    const trolley = linenTrolley();
    trolley.name = '抢救大厅 · 布草车';
    return trolley;
  }, 30.62, 24.50, TURN, [.76, .58]);
   // Keep the three clinical sub-zone tags readable from the aisle. They
   // used to sit above the bed heads, where the horizontal pendant beams
   // hid them. Put each tag just beyond the corresponding bed foot instead;
   // the ceiling suspension remains over the head end and no equipment is
   // moved into the treatment footprint.
   for (const [x, z, yaw, title] of [
     [18.25, 28.07, Math.PI, '胸痛'],
     [21.00, 28.13, Math.PI, '心肺'],
     [26.26, 28.34, Math.PI, '卒中'],
   ]) {
      const tail = CRITICAL_CURTAIN_FOOT + .17;
     signs.hanging(x + Math.sin(yaw) * tail, z + Math.cos(yaw) * tail,
       yaw, .98, title, '抢救床位', {
         category: 'reminder', kind: 'room', back: { title, sub: '抢救床位' },
       });
   }
  exhibit('抢救与床旁监护', '一层 / 急诊急救', '从床尾看，吊臂左侧上层是呼吸机、下层是输液泵；右侧上层是监护仪，下方两层可置物。两侧均带输液架和气电接口。', 22.68, 26.21);
}
