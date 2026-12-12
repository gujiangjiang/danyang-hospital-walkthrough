import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { onSpan, prism, surface, verticalFace } from '../../render/geometry/mesh-primitives.js';
import { polygonEdges, rectangle, span } from '../../scene/spatial/polygons.js';
import { buildCashierWindow } from './service-windows/cashier.js';
import { STOREY } from '../../data/floor-levels.js';
import { bordersStair } from '../vertical/stair-enclosure.js';
import { buildPharmacyWindow } from '../../spaces/pharmacy/assemble.js';
import { buildSamplingWindow } from '../../spaces/laboratory/assemble.js';
import { windowFrame, windowProfile } from './window-assemblies.js';
import { windowFrameMiters } from './frame-miters.js';
import { bordersLobby } from '../structure/lobby-enclosure.js';
import { ceilingHeight } from '../ceilings/height-at.js';
import { openingFootprint, cladOpening } from './opening-returns.js';
import { skinTop } from '../structure/level-height.js';
import { exteriorWindowNormal } from '../exterior/window-surrounds.js';
import { clinicalWallFace } from '../clinical/shell.js';
import { drawSides, enclosureFaces } from '../structure/wall-faces.js';
import { SKIRTING_HEIGHT } from '../../data/finish-dimensions.js';
import { TRIAGE_CURTAIN, isTriageCurtainWindow, triageGuardrailLayout,
  triageSillFootprint } from '../../data/triage-curtain-wall.js';
import { windowGuardrail } from '../../models/fixtures/window-guardrail.js';

export function* glazing(group, floor, collision, incremental = false, miters = windowFrameMiters(floor)) {
  const pale = finish.manifest;
  const facade = floor.facade ?? [floor.slab[0][0], floor.court];
  const stairLevel = floor.stairFinishFloor ?? floor.id;
  const jambs = floor.walls.flat(2);
  for (const joint of floor.glazingJoints ?? []) {
    const edge = span(joint.a, joint.b);
    const ends = [joint.a, joint.b].map((point, index) => {
      const window = floor.windows.find(w => [w.a, w.b].some(p => Math.hypot(p[0] - point[0], p[1] - point[1]) < .002));
      if (!window) return null;
      const end = [window.a, window.b].find(p => Math.hypot(p[0] - point[0], p[1] - point[1]) < .002);
      const { low, high } = windowProfile(floor, window);
      return { low, high, inset: .0215 + (index ? -1 : 1)
        * ((end[0] - point[0]) * edge.dx + (end[1] - point[1]) * edge.dz) };
    });
    // Only the frame's height occupies the outer half of each jamb. Beyond
    // its sill/head the joint still needs its full width up to the ceiling.
    const levels = [...new Set([0, floor.ceiling, ...ends.filter(Boolean).flatMap(end => [end.low, end.high])])]
      .filter(y => y >= 0 && y <= floor.ceiling).sort((a, b) => a - b);
    for (let i = 1; i < levels.length; i++) {
      const low = levels[i - 1], high = levels[i], y = (low + high) / 2;
      const [left, right] = ends.map(end => end && y > end.low && y < end.high ? end.inset : 0);
      const mesh = onSpan(group, finish.frame, { ...edge, length: edge.length - left - right,
        x: edge.x + edge.dx * (left - right) / 2, z: edge.z + edge.dz * (left - right) / 2 }, low, high, joint.depth);
      if (mesh) mesh.name = joint.evidence[1];
    }
    collision.add([rectangle(edge.x, edge.z, edge.length, joint.depth, edge.yaw)]);
  }
  for (const [index, w] of floor.windows.entries()) {
    if (incremental && index % 8 === 0) yield;
    if (w.type === 'cashier') {
      buildCashierWindow(group, floor, w, collision);
      continue;
    }
    if (w.type === 'pharmacy') {
      buildPharmacyWindow(group, floor, w, collision);
      continue;
    }
    if (w.type === 'sampling') {
      buildSamplingWindow(group, floor, w, collision);
      continue;
    }
    const profile = windowProfile(floor, w);
    const { edge, body, low, high, depth: bodyDepth, frameDepth, clinical,
      feature, courtyard, singlePane, glassThickness } = profile;
    const ceil = ceilingHeight(floor, edge.x, edge.z);
    const inner = w.innerFireWindow;
    const sillTop = low > .3 ? low - .028 : low;
    const miter = miters.get(w);
    const lining = openingFootprint(body, bodyDepth, facade, w.outside ? jambs : [], miter?.lining);
    const curtain = isTriageCurtainWindow(floor, w);
    if (low > .3) {
      if (clinical) {
        // The observation window's sill is part of the measured clean wall.
        // Continue its finish above the 75 mm floor cove; the control-room
        // approach keeps its ordinary skirting and panel. Do not cap the
        // intermediate band, which would expose a grey edge on the clean face.
        const faces = enclosureFaces(lining, facade, floor).map(face => ({ ...face,
          clinical: clinicalWallFace(floor, face.a, face.b) }));
        drawSides(group, faces, 0, SKIRTING_HEIGHT, finish.skirting, skinTop, stairLevel);
        drawSides(group, faces, SKIRTING_HEIGHT, sillTop, finish.panel, skinTop, stairLevel);
        surface(group, lining, 0, finish.skirting, 1, true);
        surface(group, lining, sillTop, finish.panel);
      } else {
        cladOpening(group, finish.skirting, lining, 0, SKIRTING_HEIGHT, facade, stairLevel);
        cladOpening(group, finish.panel, lining, SKIRTING_HEIGHT, sillTop, facade, stairLevel);
      }
      cladOpening(group, MAT.corian, lining, sillTop, low, facade, stairLevel);
    } else {
      cladOpening(group, finish.panel, lining, 0, low, facade, stairLevel);
    }
    const windowBody = [rectangle(body.x, body.z, body.length, bodyDepth, body.yaw)];
    const windowTop = bordersStair(windowBody) || bordersLobby(floor, windowBody)
      ? STOREY : w.outside ? skinTop : Math.min(ceil, floor.ceiling);
    // Interior glass screens have one continuous outer frame up to the
    // ceiling. Door-leaf trim may differ, but the fixed top band must not.
    cladOpening(group, feature && (!w.outside || miter) ? finish.frame : MAT.wall, lining, high, windowTop, facade, stairLevel);
    // Finish the original opening's jambs, including oblique window ends.
    // These narrow reveals stay inside the CAD wall thickness.
    if (!feature) for (const side of [-1, 1]) {
      if (w.sharedJamb === (side < 0 ? 'a' : 'b')) continue;
      const shift = side * (body.length / 2 + .003);
      const jamb = [rectangle(body.x + body.dx * shift, body.z + body.dz * shift, .012, bodyDepth, body.yaw)];
      // Only the reveal facing the opening is exposed. A closed return also
      // lays white strips over the adjoining wall/facade at the same depth.
      // The sill and head already close its horizontal ends.
      const [a, b] = polygonEdges(jamb)[side < 0 ? 1 : 3];
      verticalFace(group, MAT.wall, a, b, low, low, high, high);
    }
    if (curtain) {
      // The first-floor sill stays inside the original wall/window depth;
      // upper openings retain their room-side floor guards.
      const normal = exteriorWindowNormal(floor, w, edge);
      const inset = -(w.depth / 2 - .035) * normal;
      const sill = floor.id === 1 ? TRIAGE_CURTAIN.bottom : low;
      const head = Math.min(high, TRIAGE_CURTAIN.top - (floor.id - 1) * STOREY);
      if (floor.id === 1) {
        const footprint = triageSillFootprint(w);
        prism(group, footprint, 0, SKIRTING_HEIGHT, finish.skirting);
        prism(group, footprint, SKIRTING_HEIGHT, .96, finish.panel);
        prism(group, footprint, .96, sill - TRIAGE_CURTAIN.sillThickness, MAT.wall);
        const cap = prism(group, footprint, sill - TRIAGE_CURTAIN.sillThickness, sill, finish.windowSill);
        cap.name = '预检分诊 · 窗框内薄大理石窗台';
        collision.add(footprint, null, sill);
      }
      // Any opaque head below the ceiling occupies the full original wall
      // depth, flush with both jamb faces rather than recessed at the glass.
      cladOpening(group, MAT.wall, lining, head, high, facade, stairLevel);
      for (const side of [-1, 1]) onSpan(group, finish.frame,
        { ...edge, x: edge.x + edge.dx * side * edge.length / 2,
          z: edge.z + edge.dz * side * edge.length / 2, length: .028 }, sill, head, .036, inset);
      onSpan(group, finish.frame, edge, sill, sill + .012, .036, inset);
      onSpan(group, finish.frame, edge, head - .028, head, .036, inset);
      if (floor.id !== 1) {
        const mount = triageGuardrailLayout(floor, w);
        const guard = windowGuardrail(mount.width, TRIAGE_CURTAIN.guardHeight,
          { wallDistance: mount.wallDistance, bendRadius: TRIAGE_CURTAIN.guardBendRadius, embed: TRIAGE_CURTAIN.guardEmbed });
        guard.position.set(mount.x, 0, mount.z);
        guard.rotation.y = mount.yaw;
        group.add(guard);
        collision.add([rectangle(mount.x, mount.z, mount.width, .052, mount.yaw)], null, TRIAGE_CURTAIN.guardHeight);
        // The new returns occupy the side approaches as well as the front
        // rail. Extend their small footprints into the existing jamb walls.
        for (const side of [-1, 1]) {
          const along = side * (mount.width / 2 - .026 + TRIAGE_CURTAIN.guardBendRadius / 2);
          const depth = mount.wallDistance + TRIAGE_CURTAIN.guardEmbed;
          const x = mount.x + Math.cos(mount.yaw) * along + Math.sin(mount.yaw) * depth / 2;
          const z = mount.z - Math.sin(mount.yaw) * along + Math.cos(mount.yaw) * depth / 2;
          collision.add([rectangle(x, z, TRIAGE_CURTAIN.guardBendRadius + .036, depth + .036, mount.yaw)],
            null, TRIAGE_CURTAIN.guardHeight);
        }
      }
      collision.add(lining);
      continue;
    }
    const glass = windowFrame(group, edge, low, high, frameDepth,
      w.radiationProtection ? finish.sealedFacadeGlass
        : w.privacy ? finish.privacyGlass : w.type === 'vision' && edge.x < 5 ? MAT.glassFrost : finish.glass,
      { kind: 'window', index, a: w.a, b: w.b, glassThickness, miter: miter?.frame, sharedJamb: w.sharedJamb,
        count: singlePane ? 1 : Math.max(1, Math.ceil(edge.length / (feature ? 1.38 : 1.30))),
        fireRating: inner?.evidence[1], name: singlePane ? `${w.evidence[1]} · 整块玻璃`
          : inner ? `${inner.evidence[1]} · 防火玻璃一体总成` : '窗玻璃 · 一体总成' });
    if (w.radiationProtection) {
      // 建筑15 CURTWALL4358–4361 and PM-完成面7218–7220 coexist:
      // the exterior window remains visible while the complete inner shield
      // stays opaque. Mount the sealed exterior frame 12 mm off that face;
      // never cut through the clinical wall or move its inset equipment.
      const offset = (w.depth / 2 + .012) * exteriorWindowNormal(floor, w, edge);
      glass.parent.position.set(-edge.dz * offset, 0, edge.dx * offset);
      glass.parent.userData.glazingAssembly.exteriorCoverOffset = offset;
      glass.name = 'DSA南侧 · 原图窗带及连续防护背墙';
      glass.userData.sealedExteriorWindow = true;
    }
    if (singlePane) glass.userData.protectiveWindow = w.evidence[1];
    if (!singlePane && (feature || w.type === 'vision')) {
      onSpan(group, pale, edge, Math.max(low + .06, 1.07), 1.17, .018);
      onSpan(group, pale, edge, Math.max(low + .08, 1.217), 1.245, .019);
    }
    collision.add(lining);
    if (inner) {
      glass.userData.addedFireWindow = { code: inner.evidence[1], low, high };
      if (courtyard) glass.userData.courtyardFireWindow = glass.userData.addedFireWindow;
    }
  }
}
