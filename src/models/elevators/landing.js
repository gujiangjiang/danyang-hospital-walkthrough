import * as THREE from 'three';
import { floorLabel, STOREY } from '../../data/floor-levels.js';
import { RENOVATION_NOTICE } from '../../data/transport-access.js';
import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { sign } from '../signage/framed-sign.js';
import { LIFT_HEIGHT, slidingPanels } from './sliding-panels.js';

// Local offsets along the landing and to the measured pier face, by floor
// (B1 first). Each car uses the half of the shared pier nearest its door.
const EMERGENCY_PIER = [.210, .240, .288, .240];
const PATIENT_WEST_PIER = [null, .358, .358, .358];
const PATIENT_EAST_PIER = [null, .180, .180, .180];
const PAIRED_CALL_MOUNTS = {
  JZ1: [.880, EMERGENCY_PIER], JZ2: [-.880, EMERGENCY_PIER],
  DT1: [-.918, PATIENT_WEST_PIER], DT2: [.917, PATIENT_WEST_PIER],
  DT3: [.760, PATIENT_EAST_PIER], DT4: [-.759, PATIENT_EAST_PIER],
};

export function buildElevatorLanding(g, { floor, layoutFloor = floor, ceiling, title, id, name, width: w, stops, displayMaterial }) {
  g.name = `${floorLabel(floor)} · ${id} 厅门`;
  // Repeated halls use the same measured 3F pier and header faces. Floor text
  // and actual lift stops remain specific to this landing.
  const fascia = layoutFloor === 0 || layoutFloor >= 4 ? .10 : 0;
  const headTop = (ceiling ?? STOREY - .29) + .025;
  const serviceLift = id === 'DT5';
  const [offset, depths] = PAIRED_CALL_MOUNTS[id] ?? [];
  const pierFace = depths?.[layoutFloor];
  // Return the steel to the measured hall-side pier, including DT2's deep
  // inner jamb. The back stays ahead of the moving leaf's -96.5 mm surface.
  const returnFront = serviceLift ? .157 : pierFace + .002;
  const returnBack = serviceLift ? -.003 : -.086;
  const jambs = [-1, 1].map(s => {
    // 建筑14–16 DT5's left wall pier stops short of the jamb. Continue the
    // existing cladding above 2.52 m to close the strip up to the ceiling.
    const claddingTop = serviceLift && layoutFloor > 0 && s < 0 ? headTop : 2.52;
    block(g, finish.cladding, s * (w / 2 + .09), claddingTop / 2, .02, .182, claddingTop, .212);
    const metalWidth = serviceLift ? .026 : .059;
    const metalOffset = serviceLift ? s * (w / 2 - metalWidth / 2) : s * w / 2;
    const sideMetal = block(g, MAT.steel, metalOffset, headTop / 2, (returnFront + returnBack) / 2,
      metalWidth, headTop, returnFront - returnBack);
    sideMetal.name = `电梯门侧金属条 · ${s < 0 ? '左' : '右'}`;
    sideMetal.userData.liftSideMetal = { id, floor, bottom: 0, top: headTop, width: metalWidth };
    return sideMetal;
  });
  // Continue the stainless landing surround to the ceiling instead of
  // stopping the metal finish at the 2.42 m door opening. This gives the
  // lobby a single, modern full-height elevator portal; B1 still follows
  // its exposed-slab ceiling height.
  const headBottom = LIFT_HEIGHT - .01;
  // The DT5 shaft is bounded by inward wall returns on both jambs. Its wide
  // header overhang intersects those CAD walls, so it must end at the clear
  // opening while all other lift headers retain their original overhang.
  const headerWidth = serviceLift ? w : w + .37;
  // Keep the hall face at +115 mm and the shaft face beyond the moving
  // cabin door's -96.5 mm inner face, so headers never sweep through it.
  const head = block(g, MAT.steel, 0, (headBottom + headTop) / 2, fascia + .015,
    headerWidth, headTop - headBottom, .20);
  head.name = '电梯门头 · 顶面封板';
  head.userData.liftHeader = { id, floor, bottom: headBottom, top: headTop, width: headerWidth };
  // Preserve the hall edge at +152 mm. The shaft edge stays behind the cabin
  // door's inner face, so the fixed sill cannot sweep across the closed leaf.
  const sill = block(g, MAT.aluminium, 0, .018, .037, w, .035, .23);
  sill.name = '电梯厅门槛';
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(.35, .154), displayMaterial);
  screen.position.set(0, 2.56, .126 + fascia);
  g.add(screen);
  // Keep the plaque inside the clear elevator opening; overhanging the
  // side piers lets the surrounding wall cover its lettering.
  const landingLabel = floor === 1 ? `${stops.includes(0) ? 'B1、' : ''}1–${stops.at(-1)}F · 可达`
    : floor === 0 || floor >= 4 ? `${floorLabel(floor)} · ${RENOVATION_NOTICE}` : `${floorLabel(floor)}  /  ${title}`;
  sign(g, 0, 2.81, .168 + fascia, 0, w - .06, .224, `${id}  ${name}`, landingLabel,
    { theme: id.startsWith('JZ') ? 'emergency' : 'inpatient', kind: 'room' });
  const paired = pierFace != null;
  const depth = paired ? .026 : .065;
  const panel = new THREE.Group();
  panel.name = '厅门呼叫按钮';
  panel.position.set(paired ? offset : w / 2 + .16, 1.24, (pierFace ?? (.1415 + fascia)) + depth);
  g.add(panel);
  block(panel, MAT.steel, 0, 0, -depth / 2, .114, .37, depth);
  block(panel, MAT.ledGreen, 0, .04, .0085, .043, .04, .022);
  block(panel, MAT.plasticDark, 0, -.06, .0075, .043, .04, .020);
  return { panels: slidingPanels(g, w, .005, LIFT_HEIGHT, MAT.steel), callPosition: panel.position, jambs };
}
