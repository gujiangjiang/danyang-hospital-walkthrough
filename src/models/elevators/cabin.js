import { MAT } from '../../render/materials/palette.js';
import { elevatorFinishes } from '../../render/materials/elevator-finishes.js';
import { block, pane } from '../../render/geometry/mesh-primitives.js';
import { cylinder } from '../../render/geometry/component-primitives.js';
import { batch } from '../../render/geometry/batch.js';
import { elevatorIndexPrint } from '../../render/screens/elevator-cabin.js';
import { rectangle } from '../../scene/spatial/polygons.js';
import { buildCeilingTray } from '../../building/ceilings/assemble.js';
import { LIFT_HEIGHT, slidingPanels } from './sliding-panels.js';
import { elevatorControlPanel } from './control-panel.js';

export function buildElevatorCabin(g, { cabinWidth: w, depth: d, width, id, name, stops, indexRows, displayMaterial, canRide }) {
  const metal = elevatorFinishes();
  g.name = `${id} · 电梯轿厢`;
  block(g, MAT.darkMetal, 0, -.037, -d / 2, w, .075, d);
  block(g, MAT.stone, 0, -.012, -d / 2, w - .16, .026, d - .16);
  // Thin dark stone border with a quiet green inlay ties into the hospital palette.
  for (const s of [-1, 1]) {
    block(g, MAT.darkMetal, s * (w / 2 - .057), .002, -d / 2, .055, .007, d - .07);
    block(g, MAT.greenAccent, s * (w / 2 - .09), .002, -d / 2, .006, .007, d - .17);
    block(g, MAT.darkMetal, 0, .002, -d / 2 + s * (d / 2 - .057), w - .15, .007, .055);
  }
  block(g, metal.steel, 0, 2.51, -d / 2, w, .04, d);
  const lights = [-w * .28, w * .28].flatMap(x => [.30, .60].map(at => ['downlight', x, -d * at, .14, .14]));
  // Keep the moving cabin ceiling 30 mm above the landing header's 2.410 m
  // soffit. Coplanar steel/cladding surfaces flickered from inside an open car.
  buildCeilingTray(g, [rectangle(0, -d / 2, w, d)], 2.44, 2.49, metal.steel,
    [...lights, ['return', 0, -d * .83, .48, .14]]);
  block(g, MAT.darkMetal, 0, 1.2, -d, w, 2.41, .065);
  const backWidths = [(w - .70) / 2, .70, (w - .70) / 2];
  let edge = -w / 2;
  for (const span of backWidths) {
    const panel = block(g, metal.steel, edge + span / 2, 1.24, -d + .036, span - .005, 2.26, .012);
    panel.name = '轿厢背墙拉丝板'; edge += span;
  }
  const boardWidth = Math.min(.68, w - .30), boardHeight = boardWidth * 2;
  block(g, MAT.aluminium, 0, 1.63, -d + .048, boardWidth + .014, boardHeight + .014, .014);
  const index = pane(g, elevatorIndexPrint(id, indexRows), 0, 1.63, -d + .057, boardWidth, boardHeight);
  index.name = '轿厢楼层索引';
  index.userData.keepSeparate = true;
  index.userData.elevatorIndex = { id, stops: [...stops], width: boardWidth, height: boardHeight };
  for (const s of [-1, 1]) {
    block(g, MAT.darkMetal, s * w / 2, 1.20, -d / 2, .064, 2.43, d);
    const bays = [-.10, -.305, -.735];
    const count = Math.max(1, Math.ceil((d - .80) / .68));
    for (let i = 0; i <= count; i++) bays.push(-.80 - (d - .85) * i / count);
    for (let i = 0; i < bays.length - 1; i++) {
      const panel = block(g, metal.steel, s * (w / 2 - .036), 1.24, (bays[i] + bays[i + 1]) / 2,
        .012, 2.26, bays[i] - bays[i + 1] - .005);
      panel.name = '轿厢侧墙拉丝板';
    }
    block(g, MAT.darkMetal, s * (w / 2 - .04), .065, -d / 2, .018, .13, d - .08);
    block(g, metal.steel, s * (w / 2 - .051), .078, -d / 2, .008, .075, d - .09);
    block(g, MAT.black, s * (w / 2 - .039), 2.405, -d / 2, .028, .07, d);
    block(g, MAT.lightWarm, s * (w / 2 - .056), 2.399, -d / 2, .008, .011, d - .26);
    const railStart = -.84, railEnd = -d + .18;
    cylinder(g, metal.steel, s * (w / 2 - .096), .85, (railStart + railEnd) / 2, .024, railStart - railEnd, 'z');
    for (const z of [railStart - .06, railEnd + .06])
      cylinder(g, MAT.aluminium, s * (w / 2 - .069), .85, z, .012, .055, 'x');
    const jamb = s * (w + width) / 4;
    // Close the view between the sidewall and the jamb. The existing DT2
    // shaft return reaches z=-.162; keep the front at the same door plane.
    const jambDepth = .170;
    block(g, metal.steel, jamb, 1.21, -.0025 - jambDepth / 2, (w - width) / 2 + .026, LIFT_HEIGHT, jambDepth);
  }
  block(g, MAT.black, 0, 2.405, -d + .038, w - .08, .07, .028);
  block(g, MAT.lightWarm, 0, 2.399, -d + .057, w - .14, .011, .008);
  block(g, metal.steel, 0, .078, -d + .049, w - .08, .075, .008);
  cylinder(g, metal.steel, 0, .85, -d + .106, .024, w - .28, 'x');
  for (const x of [-w / 2 + .22, w / 2 - .22])
    cylinder(g, MAT.aluminium, x, .85, -d + .077, .012, .058, 'z');
  const controls = [-1, 1].map(side => elevatorControlPanel(g, { side, cabinWidth: w,
    id, name, stops, displayMaterial, canRide }));
  // Only the button light rings and sliding leaves change after construction.
  batch(g);
  return {
    panels: slidingPanels(g, width, -.064, LIFT_HEIGHT, metal.steel),
    updateButtons: (floor, target) => controls.forEach(update => update(floor, target)),
  };
}
