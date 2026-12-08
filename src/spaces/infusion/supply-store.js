import { infusionSupplyRack } from '../../models/equipment/medical/infusion/supply-rack.js';
import { TURN } from '../../scene/spatial/headings.js';

export function furnishInfusionStore(rig) {
  rig.defer('大型输液库', [16.78, 21.57, 18.42, 25.09], rig => {
    // Tall shelf against the west pier; a lower shelf sits inside the south
    // glass. The full M1023 swing and the centre aisle remain open.
    for (const [x, z, yaw, w, h] of [[17.15, 22.46, TURN, 1.44, 1.67], [17.60, 24.85, Math.PI, 1.24, 1.35]]) {
      const d = .34;
      rig.place(infusionSupplyRack({ w, h, d }), x, z, yaw, [w, d]);
    }
  });
}
