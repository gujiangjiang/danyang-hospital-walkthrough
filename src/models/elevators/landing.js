import * as THREE from 'three';
import { floorLabel, STOREY } from '../../data/floor-levels.js';
import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { sign } from '../signage/framed-sign.js';
import { LIFT_HEIGHT, slidingPanels } from './sliding-panels.js';

export function buildElevatorLanding(g, { floor, ceiling, title, id, name, width: w, hasBasement, displayMaterial }) {
  g.name = `${floorLabel(floor)} · ${id} 厅门`;
  // B1 uses full-depth concrete shaft walls. Bring its controls forward to
  // the hall face while leaving the landing opening and sill on the lift axis.
  const fascia = floor === 0 ? .10 : 0;
  for (const s of [-1, 1]) {
    block(g, finish.cladding, s * (w / 2 + .09), 1.26, .02, .182, 2.52, .212);
    block(g, MAT.steel, s * w / 2, LIFT_HEIGHT / 2, .077, .059, LIFT_HEIGHT, .16);
  }
  // Close the entire shaft head up to this landing's ceiling. A fixed
  // 3.01 m top left a visible slot on 1F and a smaller seam on 2F.
  // B1 has an exposed slab instead of a suspended ceiling.
  const headBottom = LIFT_HEIGHT - .01;
  const headTop = (ceiling ?? STOREY - .29) + .025;
  const head = block(g, finish.cladding, 0, (headBottom + headTop) / 2, fascia,
    w + .37, headTop - headBottom, .23);
  head.name = '电梯门头 · 顶面封板';
  head.userData.liftHeader = { id, floor, bottom: headBottom, top: headTop };
  block(g, MAT.aluminium, 0, .018, .027, w, .035, .25);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(.35, .154), displayMaterial);
  screen.position.set(0, 2.56, .126 + fascia);
  g.add(screen);
  // Keep the plaque inside the clear elevator opening; overhanging the
  // side piers lets the surrounding wall cover its lettering.
  const landingLabel = floor === 1 && hasBasement ? 'B1、1–3F · 开放' : floor === 1 ? '1–3F · 开放' : `${floorLabel(floor)}  /  ${title}`;
  sign(g, 0, 2.81, .168 + fascia, 0, w - .06, .224, `${id}  ${name}`, landingLabel,
    { theme: id.startsWith('JZ') ? 'emergency' : 'inpatient', kind: 'room' });
  const buttonX = w / 2 + .16;
  block(g, MAT.steel, buttonX, 1.24, .174 + fascia, .114, .37, .065);
  block(g, MAT.ledGreen, buttonX, 1.28, .215 + fascia, .043, .04, .022);
  block(g, MAT.plasticDark, buttonX, 1.18, .214 + fascia, .043, .04, .020);
  return slidingPanels(g, w, .005, LIFT_HEIGHT, MAT.steel);
}
