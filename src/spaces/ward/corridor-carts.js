import { mobileWorkstation, MOBILE_WORKSTATION_SIZE } from '../../models/equipment/medical/carts/mobile-workstation.js';
import { treatmentCart, TREATMENT_CART_SIZE } from '../../models/equipment/medical/carts/treatment-cart.js';

// Preview equipment, not CAD fixtures. Building 16's north corridor spans
// z=5.792–8.010; the main ward corridor spans z=14.49–16.71.
// Park on separate solid wall bays, beyond the handrails and door approaches.
export const WARD_CORRIDOR_CARTS = [
  { id: 'north-workstation', type: 'workstation', at: [11.70, 7.43], yaw: Math.PI },
  { id: 'north-treatment', type: 'treatment', at: [30.35, 7.43], yaw: Math.PI },
  { id: 'main-treatment', type: 'treatment', at: [29.90, 15.04], yaw: 0 },
  { id: 'main-workstation', type: 'workstation', at: [48.90, 16.13], yaw: Math.PI },
];

export function furnishWardCorridorCarts(rig) {
  for (const { id, type, at: [x, z], yaw } of WARD_CORRIDOR_CARTS) {
    rig.defer('病区走廊移动设备', [x - 1, z - 1, x + 1, z + 1], r => {
      const workstation = type === 'workstation';
      const cart = workstation ? mobileWorkstation() : treatmentCart();
      const size = workstation ? MOBILE_WORKSTATION_SIZE : TREATMENT_CART_SIZE;
      cart.name = `${z < 10 ? '北侧走廊' : '病房主走廊'} · ${cart.name}`;
      cart.userData.wardCart = { ...(cart.userData.wardCart || cart.userData.treatmentCart), id, type };
      if (!r.place(cart, x, z, yaw, size)) throw new Error(`${cart.name}停放净空不足`);
    });
  }
}
