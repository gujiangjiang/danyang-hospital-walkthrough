import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';

export function checkWindowSurrounds(h, T, inPolygon, windowProfile) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const result = { floors: 0, windows: 0, sillRays: 0, headRays: 0, joinedRays: 0 };
  h.scene.updateMatrixWorld(true);
  for (const world of h.built) {
    const floor = world.floor, meshes = [];
    world.group.traverseVisible(o => { if (o.isMesh) meshes.push(o); });
    const cast = (x, y, z, nx, nz) => new T.Raycaster(new T.Vector3(x + nx, floor.y + y, z + nz),
      new T.Vector3(-nx, 0, -nz), 0, 1.05).intersectObjects(meshes, false)[0];
    for (const w of floor.windows.filter(w => w.outside)) {
      const { edge, low, high } = windowProfile(floor, w);
      // The photographed diagonal strip has one full-height surround, with
      // glass infill instead of a projecting stone ledge on every floor.
      if (Math.abs(edge.x - 26.27) < .04 && Math.abs(edge.z - 42.43) < .04) continue;
      const n = [-edge.dz, edge.dx];
      const positive = inPolygon(floor.facade, edge.x + n[0] * .65, edge.z + n[1] * .65);
      const negative = inPolygon(floor.facade, edge.x - n[0] * .65, edge.z - n[1] * .65);
      if (positive === negative) continue;
      const sign = positive ? -1 : 1, nx = n[0] * sign, nz = n[1] * sign;
      for (const fraction of [.27, .73]) {
        const x = w.a[0] + (w.b[0] - w.a[0]) * fraction;
        const z = w.a[1] + (w.b[1] - w.a[1]) * fraction;
        for (const [y, kind] of [[low - .045, 'sill'], [high + .065, 'head']]) {
          if (kind === 'sill' && low < .3) continue;
          const hit = cast(x, y, z, nx, nz);
          const projection = hit && (hit.point.x - x) * nx + (hit.point.z - z) * nz - w.depth / 2;
          assert(hit?.object.material.name === '外立面大理石' && Math.abs(projection - .19) < .015,
            'Exterior stone moulding missing or facing indoors: ' + JSON.stringify([floor.id, w.a, w.b, kind, projection]));
          result[kind + 'Rays']++;
        }
      }
      result.windows++;
    }
    // The 400 mm south structural pier separates the glass, but the two
    // photographed stone ledges must continue across it without a gap.
    if (floor.id === 2) for (const y of [.815, 2.585]) {
      const hit = cast(14.40, y, 43.80, 0, 1);
      assert(hit && hit.point.z > 44.09, 'South window moulding stops at the structural pier');
      result.joinedRays++;
    }
    result.floors++;
  }
  assert(result.windows > 120 && result.sillRays > 200 && result.headRays > 240, 'Exterior window coverage too small');
  return result;
}

export function checkSouthWindowBand(h, T) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const world = h.built[1], result = { exteriorGlassRays: 0, shieldRays: 0, interiorShieldRays: 0,
    fixedCollisions: 0, firstFloorWallRays: 0 };
  h.scene.updateMatrixWorld(true);
  const meshes = [];
  world.group.traverseVisible(o => { if (o.isMesh) meshes.push(o); });
  // Independent source observations: 建筑15 CURTWALL4493–4496 and
  // CURTWALL4358–4361 flank COLUMN at x=14.1986–14.6007.
  for (const [a, b, panes, shielded] of [[9.0085, 14.1986, 4, false], [14.6007, 20.9888, 5, true]]) {
    for (let pane = 0; pane < panes; pane++) for (const fraction of [.25, .5, .75]) {
      const x = a + (b - a) * (pane + fraction) / panes;
      for (const y of [5.8, 6.4, 6.8]) {
        const hits = new T.Raycaster(new T.Vector3(x, y, 44.5), new T.Vector3(0, 0, -1), 0, 1)
          .intersectObjects(meshes, false);
        const glass = hits.findIndex(hit => hit.object.userData.architecturalGlass?.kind === 'window');
        assert(glass >= 0 && hits.slice(0, glass).every(hit => hit.object.material.transparent),
          'An exterior stone wall hides the CAD south window: ' + [x, y]);
        if (shielded) {
          assert(hits[glass].object.userData.sealedExteriorWindow, 'DSA exterior window lost its sealed finish');
          assert(hits.slice(glass + 1).some(hit => !hit.object.material.transparent), 'DSA radiation shield was removed');
          if (y === 6.8 && (!world.envelope || world.detailRoot?.visible)) {
            // Above the inset cupboards and control screens, inspect the
            // continuous clinical face without hitting their glass doors.
            const inside = new T.Raycaster(new T.Vector3(x, 7.2, 43.0), new T.Vector3(0, 0, 1), 0, 1)
              .intersectObjects(meshes, false);
            assert(inside[0] && !inside[0].object.material.transparent && inside[0].point.z < 43.5,
              'DSA must retain the continuous inner protective wall: ' + [x, y]);
            result.interiorShieldRays++;
          }
          result.shieldRays++;
        }
        result.exteriorGlassRays++;
      }
      if (!world.envelope || world.detailRoot?.visible) {
        assert(!world.collision.clear(x, 43.8, .02, false), 'South fixed glass lost collision');
        result.fixedCollisions++;
      }
    }
  }
  for (const x of [19.5, 20.4]) {
    const hit = new T.Raycaster(new T.Vector3(x, 1.7, 44.3), new T.Vector3(0, 0, -1), 0, 1)
      .intersectObject(h.built[0].group, true)[0];
    assert(hit && !hit.object.material.transparent, '建筑14 WALL3557 must remain solid');
    result.firstFloorWallRays++;
  }
  return result;
}

export function checkTriageWindowBand(h, T) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const result = { openingRays: 0, singleGlassRays: 0, fullHeightRays: 0, innerFrameRays: 0,
    infillRays: 0, horizontalJointRays: 0, guardRays: 0, guardFloorRays: 0,
    wallBackings: 0, fixedCollisions: 0, surroundRays: 0, mapOpenings: 0,
    raisedBaseRays: 0, glassBounds: 0, guardExtensions: 0, guardClearances: 0,
    flushSillRays: 0, marbleSillRays: 0, sillDepthChecks: 0, formerPlatformClearances: 0,
    flushHeadRays: 0, absentFirstFloorGuard: 0,
    guardBendRays: 0, guardReturnRays: 0, guardWallJoints: 0, guardReturnCollisions: 0 };
  h.scene.updateMatrixWorld(true);
  const meshes = [];
  for (const world of h.built) world.group.traverseVisible(o => { if (o.isMesh) meshes.push(o); });
  // Independent CAD aperture observations, including the first-floor offset.
  const windows = [[25.626, 43.071, 26.9, 41.797], [25.638, 43.058, 26.91, 41.786],
    [25.638, 43.058, 26.91, 41.786]];
  const n = Math.SQRT1_2;
  const cast = (x, y, z, inside = false) => new T.Raycaster(
    new T.Vector3(x + (inside ? -.5 : .7) * n, y, z + (inside ? -.5 : .7) * n),
    new T.Vector3((inside ? 1 : -1) * n, 0, (inside ? 1 : -1) * n), 0, 1).intersectObjects(meshes, false);
  for (const [index, [ax, az, bx, bz]] of windows.entries()) {
    const world = h.built[index];
    const ceil = [3.18, 3.02, 3.00][index];
    const opening = world.floor.windows.find(w => Math.abs((w.a[0] + w.b[0]) / 2 - 26.27) < .04
      && Math.abs((w.a[1] + w.b[1]) / 2 - 42.43) < .04);
    assert(opening?.curtainOpening && opening.low === 0 && Math.hypot(opening.a[0] - ax, opening.a[1] - az) < .002
      && Math.hypot(opening.b[0] - bx, opening.b[1] - bz) < .002,
    'Map must retain the measured jambs and mark the full-height guarded opening');
    result.mapOpenings++;
    const guardX = (ax + bx) / 2 - .28 * n;
    const guardZ = (az + bz) / 2 - .28 * n;
    const frameWidth = Math.hypot(bx - ax, bz - az) + .028;
    const guardWidth = frameWidth + .20;
    const guardCast = (along, localY) => new T.Raycaster(new T.Vector3(
      guardX + along * n - .10 * n, index * 4.5 + localY, guardZ - along * n - .10 * n),
    new T.Vector3(n, 0, n), 0, .15).intersectObjects(meshes, false);
    for (const fraction of [.15, .35, .5, .65, .85]) {
      const x = ax + (bx - ax) * fraction, z = az + (bz - az) * fraction;
      for (const localY of [1.65, 1.93, 2.35, 2.82, ceil - .06]) {
        const hits = cast(x, index * 4.5 + localY, z);
        const glass = hits.filter(hit => hit.object.userData.architecturalGlass);
        assert(glass.length === 1 && glass[0].object.userData.architecturalGlass.kind === 'curtain-wall'
          && Math.abs(((glass[0].point.x - x) + (glass[0].point.z - z)) * n - .144) < .003,
        'Aperture must have only one outer curtain glass surface: ' + [index + 1, fraction, localY]);
        const inside = cast(x, index * 4.5 + localY, z, true);
        assert(inside[0]?.object === glass[0].object,
          'An inner sash, glass layer or centre mullion still blocks the opening: ' + [index + 1, fraction, localY]);
        result.openingRays++;
        result.singleGlassRays++;
      }
      if (!world.envelope || world.detailRoot?.visible) {
        assert(!world.collision.clear(x, z, .02, false), 'Guarded curtain opening lost its collision');
        result.fixedCollisions++;
      }
      // The full-width rails are 1.10 m and 75 mm above the floor. A 600 mm
      // sill-mounted rail would miss both independent height observations.
      if (index !== 0) for (const localY of [1.082, .075]) {
        const hit = guardCast((fraction - .5) * frameWidth, localY)[0];
        const offset = hit && ((hit.point.x - guardX) + (hit.point.z - guardZ)) * n;
        assert(hit?.object.material.color?.getHex() === 0xdfe4e6 && offset > -.022 && offset < -.008,
          'Missing indoor aperture guardrail: ' + [index + 1, fraction, localY, offset]);
        result.guardRays++;
      }
      if (index !== 0) for (const localY of [.04, .20, .52, .82]) {
        const hits = cast(x, index * 4.5 + localY, z, true);
        assert(hits.every(hit => hit.object.material.transparent || hit.object.material.color?.getHex() === 0xdfe4e6)
          && hits.some(hit => hit.object.userData.architecturalGlass?.kind === 'curtain-wall'),
        'Floor-to-ceiling opening still has a sill, wall, stone cap or backing: ' + [index + 1, fraction, localY,
          hits.map(hit => hit.object.material.name)]);
        result.fullHeightRays++;
      }
      const top = cast(x, index * 4.5 + ceil - .014, z, true)[0];
      assert(top && !top.object.material.transparent
        && Math.abs(((top.point.x - x) + (top.point.z - z)) * n + .103) < .003,
      'Inner head trim must meet the actual ceiling');
      result.innerFrameRays++;
    }
    for (const fraction of [0, 1]) {
      const x = ax + (bx - ax) * fraction, z = az + (bz - az) * fraction;
      for (const localY of [index === 0 ? 1.14 : .04, index === 0 ? 1.30 : .52, 1.65, 2.82, ceil - .04]) {
        const hits = cast(x, index * 4.5 + localY, z, true);
        assert(hits.some(hit => !hit.object.material.transparent
          && Math.abs(((hit.point.x - x) + (hit.point.z - z)) * n + .103) < .003),
        'Inner jamb trim must run continuously from floor to ceiling: ' + [index + 1, fraction, localY]);
        result.innerFrameRays++;
      }
    }
    const guardRoot = world.group.getObjectByName('幕墙洞口 · 室内防护栏杆');
    if (index === 0) {
      assert(!guardRoot, 'First-floor solid window sill must not retain a guardrail');
      result.absentFirstFloorGuard++;
      // Observe the actual 240 mm window reveal, independently of the much
      // farther indoor decorative frame that previously created a platform.
      const x = (ax + bx) / 2, z = (az + bz) / 2;
      const point = (along, offset, y) => new T.Vector3(x + (along + offset) * n,
        y, z + (-along + offset) * n);
      const detailed = !world.envelope || world.detailRoot?.visible;
      for (const along of [-.70, -.35, 0, .35, .70]) {
        for (const y of [.20, .60, 1.04]) {
          const hit = new T.Raycaster(point(along, -.50, y), new T.Vector3(n, 0, n), 0, .6)
            .intersectObjects(meshes, false)[0];
          assert(hit && Math.abs(hit.distance - .38) < .002
            && hit.object.material.color?.getHex() === (y < .96 ? 0xe0e8de : 0xf3f1ea),
          'First-floor sill wall must stay on the original inner wall face');
          result.flushSillRays++;
        }
        for (const offset of [-.115, -.03, .08]) {
          const hit = new T.Raycaster(point(along, offset, 1.25), new T.Vector3(0, -1, 0), 0, .3)
            .intersectObjects(meshes, false)[0];
          assert(hit?.object.material.name === '分诊窗台 · 浅色整板大理石' && Math.abs(hit.point.y - 1.10) < .001,
            'Thin marble sill must sit immediately under the actual window frame: ' + [along, offset,
              hit?.point.y, hit?.object.material.name]);
          result.marbleSillRays++;
        }
        for (const offset of [-.75, -.45, -.18]) {
          const hit = new T.Raycaster(point(along, offset, 1.25), new T.Vector3(0, -1, 0), 0, .3)
            .intersectObjects(meshes, false)[0];
          assert(!hit, 'The old deep indoor sill platform must be removed');
          result.formerPlatformClearances++;
        }
      }
      const marbleVertices = [];
      for (const mesh of meshes) if (mesh.material.name === '分诊窗台 · 浅色整板大理石') {
        const position = mesh.geometry.getAttribute('position');
        for (let i = 0; i < position.count; i++)
          marbleVertices.push(new T.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
      }
      const bounds = new T.Box3().setFromPoints(marbleVertices);
      const depths = marbleVertices.map(p => ((p.x - x) + (p.z - z)) * n);
      assert(Math.abs(bounds.max.y - 1.10) < .001 && Math.abs(bounds.max.y - bounds.min.y - .02) < .001
        && Math.abs(Math.min(...depths) + .12) < .002 && Math.abs(Math.max(...depths) - .108) < .002,
      'Marble must be only 20 mm thick and confined to the 228 mm reveal');
      result.sillDepthChecks++;
      if (detailed) {
        const centre = point(0, -.10, 0), former = point(0, -.65, 0);
        assert(!world.collision.clear(centre.x, centre.z, .02, false)
          && world.collision.clear(former.x, former.z, .02, false),
        'Sill collision must follow the original wall and clear the former indoor platform');
        result.fixedCollisions++;
      }
      continue;
    }
    const guardPosition = guardRoot?.getWorldPosition(new T.Vector3());
    assert(guardPosition && Math.abs(guardPosition.y - index * 4.5) < .001
      && Math.hypot(guardPosition.x - guardX, guardPosition.z - guardZ) < .002,
    'Guardrail must stand on the room-side floor outside the inner frame');
    for (const side of [-1, 1]) {
      const hit = guardCast(side * (frameWidth / 2 + .04), 1.082)[0];
      assert(hit?.object.material.color?.getHex() === 0xdfe4e6,
        'Independent guard must extend beyond both sides of its inner frame');
      result.guardExtensions++;
    }
    for (const side of [-1, 1]) {
      const half = guardWidth / 2 - .026;
      const point = (along, depth, y) => new T.Vector3(guardX + (along + depth) * n,
        index * 4.5 + y, guardZ + (-along + depth) * n);
      // Sample the real curved surface from above; observing only its bounds
      // would also accept a squared elbow or a floating straight end cap.
      for (const angle of [Math.PI / 12, Math.PI / 6, Math.PI / 4, Math.PI / 3, 5 * Math.PI / 12]) {
        const along = side * (half + .08 * Math.cos(angle)), depth = .08 * (1 - Math.sin(angle));
        const hit = new T.Raycaster(point(along, depth, 1.18), new T.Vector3(0, -1, 0), 0, .13)
          .intersectObjects(meshes, false)[0];
        assert(hit?.object.material.color?.getHex() === 0xdfe4e6
          && Math.abs(hit.point.y - index * 4.5 - 1.10) < .002,
        'Top handrail must turn through a continuous round elbow: ' + [index, side, angle]);
        result.guardBendRays++;
      }
      const along = side * (half + .08);
      for (const depth of [.105, .135]) {
        const hit = new T.Raycaster(point(along, depth, 1.18), new T.Vector3(0, -1, 0), 0, .13)
          .intersectObjects(meshes, false)[0];
        assert(hit?.object.material.color?.getHex() === 0xdfe4e6
          && Math.abs(hit.point.y - index * 4.5 - 1.10) < .002,
        'Bent handrail must continue back to the side wall');
        result.guardReturnRays++;
      }
      const wall = new T.Raycaster(point(along, .10, 1.15), new T.Vector3(n, 0, n), 0, .15)
        .intersectObjects(meshes, false)[0];
      const collar = new T.Raycaster(point(along + .026, .10, 1.082), new T.Vector3(n, 0, n), 0, .15)
        .intersectObjects(meshes, false)[0];
      const detailed = !world.envelope || world.detailRoot?.visible;
      assert((!detailed || wall && !wall.object.material.transparent && Math.abs(wall.distance - .06) < .003)
        && collar?.object.material.color?.getHex() === 0xdfe4e6 && Math.abs(collar.distance - .052) < .003,
      'Each return must meet a solid side wall with a fitted circular collar: ' + [index, side,
        wall?.distance, wall?.object.material.name, collar?.distance, collar?.object.material.color?.getHexString()]);
      if (detailed) {
        result.guardWallJoints++;
        const p = point(along, .10, 0);
        assert(!world.collision.clear(p.x, p.z, .02, false), 'Wall returns must also block a side approach');
        result.guardReturnCollisions++;
      }
    }
    // Inspect both actual circular base plates with vertical rays after batching.
    for (const side of [-1, 1]) {
      const along = side * (guardWidth / 2 - .026);
      const x = guardX + along * n, z = guardZ - along * n;
      const hit = new T.Raycaster(new T.Vector3(x, index * 4.5 + .06, z),
        new T.Vector3(0, -1, 0), 0, .08).intersectObjects(meshes, false)[0];
      assert(hit?.object.material.color?.getHex() === 0xdfe4e6 && Math.abs(hit.point.y - index * 4.5 - .016) < .002,
        'Indoor guard base plate must sit on the floor');
      result.guardFloorRays++;
      const floorHit = new T.Raycaster(new T.Vector3(x - .04 * n, index * 4.5 + .06, z - .04 * n),
        new T.Vector3(0, -1, 0), 0, .08).intersectObjects(meshes, false)[0];
      assert(floorHit && Math.abs(floorHit.point.y - index * 4.5) < .012,
        'Both guard feet must be supported by the room floor, outside the frame');
      // A narrow cast behind each projecting foot detects wall/frame/trim
      // intersection independently of its group origin or declared width.
      const clearance = new T.Raycaster(new T.Vector3(x + .03 * n, index * 4.5 + .50, z + .03 * n),
        new T.Vector3(n, 0, n), 0, index === 0 ? .045 : .09).intersectObjects(meshes, false);
      assert(!clearance.length, 'Projecting guard posts intersect the inner frame or wall finish');
      result.guardClearances++;
    }
    if (!world.envelope || world.detailRoot?.visible) {
      assert(!world.collision.clear(guardX, guardZ, .02, false),
        'Moving the guard outside the frame must also move its collision');
      result.fixedCollisions++;
    }
  }
  for (const fraction of [.2, .4, .6, .8]) {
    const x = 25.638 + 1.272 * fraction, z = 43.058 - 1.272 * fraction;
    // Cross both slab seams and both new end panels. Existing horizontal
    // joints retain their original heights, pitch, material and outer plane.
    for (const y of [1.14, 1.40, 2.65, 3.1, 3.9, 4.495, 4.505, 4.9, 5.25, 7.15, 7.5, 8.3,
      8.995, 9.005, 9.4, 9.70, 11.60, 11.94]) {
      const hit = cast(x, y, z)[0];
      const offset = hit && ((hit.point.x - x) + (hit.point.z - z)) * n;
      assert(hit?.object.userData.architecturalGlass?.kind === 'curtain-wall' && Math.abs(offset - .144) < .003,
        'Three-floor triage glass band is interrupted: ' + [fraction, y, offset]);
      result.infillRays++;
    }
    for (const y of [3.40, 3.90, 7.80, 8.30]) {
      const hit = cast(x, y, z, true)[0];
      assert(hit && !hit.object.material.transparent && hit.object.material.name !== '幕墙层间不透光背板'
        && ((hit.point.x - x) + (hit.point.z - z)) * n < -.1,
      'Only the ceiling plenum may retain its original backing: ' + [fraction, y]);
      result.wallBackings++;
    }
    for (const y of [1.055, 12.065]) {
      assert(cast(x, y, z)[0]?.object.material.name === '外立面大理石', 'Continuous strip lost its end moulding');
      result.surroundRays++;
    }
    for (const y of [.04, .30, .52, .86]) {
      const hit = cast(x, y, z)[0];
      assert(hit?.object.material.name === '外立面大理石' && Math.abs(((hit.point.x - x) + (hit.point.z - z)) * n - .12) < .003
        && !cast(x, y, z).some(hit => hit.object.userData.architecturalGlass),
      'First-floor exterior glass must start above the closed stone apron: ' + [fraction, y]);
      result.raisedBaseRays++;
    }
    // The third-floor glass ends at the actual ceiling. Above it, compare
    // the opaque head against both side walls, well above the metal trim.
    for (const y of [12.05, 12.30, 12.90, 13.10]) {
      const hit = cast(x, y, z, true)[0];
      const left = cast(26.274 - 1.25 * n, y, 42.422 + 1.25 * n, true)[0];
      const right = cast(26.274 + 1.25 * n, y, 42.422 - 1.25 * n, true)[0];
      const offset = (h, a, b) => h && ((h.point.x - a) + (h.point.z - b)) * n;
      const detailed = !h.built[2].envelope || h.built[2].detailRoot?.visible;
      assert(hit && !hit.object.material.transparent && Math.abs(offset(hit, x, z) + .12) < .003
        && (!detailed || left && right
          && Math.abs(offset(hit, x, z) - offset(left, 26.274 - 1.25 * n, 42.422 + 1.25 * n)) < .003
          && Math.abs(offset(hit, x, z) - offset(right, 26.274 + 1.25 * n, 42.422 - 1.25 * n)) < .003),
      'Third-floor opaque head must be flush with both adjacent wall faces: ' + [fraction, y,
        offset(hit, x, z), offset(left, 26.274 - 1.25 * n, 42.422 + 1.25 * n),
        offset(right, 26.274 + 1.25 * n, 42.422 - 1.25 * n)]);
      result.flushHeadRays++;
    }
  }
  const glassBounds = new T.Box3();
  for (const mesh of meshes) if (mesh.userData.architecturalGlass?.kind === 'curtain-wall')
    glassBounds.union(new T.Box3().setFromObject(mesh));
  const roofTop = h.built[2].floor.y + h.built[2].floor.openColonnade.beamTop;
  assert(Math.abs(glassBounds.min.y - 1.10) < .001 && Math.abs(glassBounds.max.y - 12.00) < .001
    && Math.abs(roofTop - glassBounds.max.y - 1.50) < .001,
  'First-floor glass must be lowered to 1.10 m, with the existing 12 m head retained');
  result.glassBounds++;
  // Every surviving original horizontal line retains its old height and pitch.
  for (let row = 1; row <= 12; row++) for (const fraction of [.25, .5, .75]) {
    const x = 25.638 + 1.272 * fraction, z = 43.058 - 1.272 * fraction;
    const y = .86 + row * (11.52 - .86) / 12;
    const hit = cast(x, y, z)[0];
    const offset = hit && ((hit.point.x - x) + (hit.point.z - z)) * n;
    assert(hit && !hit.object.material.transparent && Math.abs(offset - .156) < .003,
      'Curtain wall horizontal joint is missing or interrupted: ' + [row, fraction]);
    result.horizontalJointRays++;
  }
  for (const side of [-1, 1]) for (const y of [1.7, 4.495, 4.505, 6.2, 8.995, 9.005, 10.7]) {
    const shift = side * (1.79888 / 2 + .05);
    const hit = cast(26.274 + n * shift, y, 42.422 - n * shift)[0];
    assert(hit?.object.material.name === '外立面大理石', 'Vertical stone surround has a gap: ' + [side, y]);
    result.surroundRays++;
  }
  return result;
}

async function main() {
  const results = [], origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
  for (const mobile of [false, true]) {
    const browser = await browserSession({ mobile });
    try {
      for (const full of [true, false]) {
        await browser.navigate(new URL(full ? '?scene=full' : '', origin).href);
        const result = await browser.evaluate(`(async()=>{
          const h=window.__hospital,T=await import('/node_modules/three/build/three.module.js');
          const {inPolygon}=await import('/src/scene/spatial/polygons.js');
          const {windowProfile}=await import('/src/building/openings/window-assemblies.js');
          return {surrounds:(${checkWindowSurrounds.toString()})(h,T,inPolygon,windowProfile),
            south:(${checkSouthWindowBand.toString()})(h,T), triage:(${checkTriageWindowBand.toString()})(h,T)};
        })()`);
        await browser.evaluate(`window.__hospital.go(1,42,51.7,12,42,-.35,.36)`);
        await browser.evaluate('window.__hospital.player.moveTo(27,53,-.35,12,42,.36)');
        await browser.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
        const screenshot = await browser.capture(`emergency-${mobile ? 'touch' : 'desktop'}-${full ? 'full' : 'streamed'}`);
        await browser.evaluate('window.__hospital.player.moveTo(13,58,-.35,13,40,.4)');
        await browser.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
        const southScreenshot = await browser.capture(`emergency-south-${mobile ? 'touch' : 'desktop'}-${full ? 'full' : 'streamed'}`);
        await browser.evaluate('window.__hospital.player.moveTo(37,53,0,26.27,42.43,.36)');
        await browser.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
        const triageScreenshot = await browser.capture(`triage-band-${mobile ? 'touch' : 'desktop'}-${full ? 'full' : 'streamed'}`);
        const activeSouth = full ? null : await browser.evaluate(`(async()=>{
          const h=window.__hospital,T=await import('/node_modules/three/build/three.module.js');
          const view=h.built[1].floor.views.find(v=>v.name==='DSA');
          if(!view||!await h.go(2,view.x,view.z,view.lookX,view.lookZ))throw new Error('DSA floor could not load');
          return (${checkSouthWindowBand.toString()})(h,T);
        })()`);
        const activeTriage = full ? null : await browser.evaluate(`(async()=>{
          const h=window.__hospital,T=await import('/node_modules/three/build/three.module.js');
          const result=[];
          for(const id of [2,3,1]){
            const view=h.built[id-1].floor.views[0];
            if(!await h.go(id,view.x,view.z,view.lookX,view.lookZ))throw new Error('Triage band floor could not load');
            result.push((${checkTriageWindowBand.toString()})(h,T));
          }
          return result;
        })()`);
        await browser.evaluate('window.__hospital.go(1,24.65,40.8,26.27,42.43,0,.04)');
        await browser.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
        const triageInteriorScreenshot = await browser.capture(`triage-curtain-interior-${mobile ? 'touch' : 'desktop'}-${full ? 'full' : 'streamed'}`);
        assert.deepEqual(browser.errors, []);
        results.push({ mobile, full, ...result, activeSouth, activeTriage, screenshot, southScreenshot, triageScreenshot,
          triageInteriorScreenshot, errors: browser.errors });
      }
    } finally { await browser.close(); }
  }
  const output = process.env.TEST_ARTIFACTS || path.join(process.env.TMPDIR, 'opencode');
  const file = path.join(output, 'emergency-facade-validation.json');
  fs.writeFileSync(file, JSON.stringify(results, null, 2));
  console.log(JSON.stringify({ file, results }, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === new URL(import.meta.url).pathname) await main();
