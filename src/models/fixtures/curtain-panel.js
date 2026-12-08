import * as THREE from 'three';
import { block } from '../../render/geometry/mesh-primitives.js';
import { MAT } from '../../render/materials/palette.js';
import { CURTAIN_RAIL_DROP } from './curtain-rail.js';

export function addCurtainPanel(group, path, ceiling, { opaque = false, floorGap = .15,
  foldDepth = .044, pleats = 7, runnerInset = 0 } = {}) {
  const length = path.getLength(), slices = pleats * 8;
  const channelBottom = ceiling - CURTAIN_RAIL_DROP;
  const top = channelBottom - .036, height = top - floorGap;
  const cloth = new THREE.PlaneGeometry(length, height, slices, 5);
  const { position, uv } = cloth.attributes;
  const columns = Array.from({ length: slices + 1 }, (_, i) => ({
    at: path.getPoint(i / slices), tangent: path.getTangent(i / slices), phase: i / 8 * Math.PI * 2,
  }));
  for (let i = 0; i < position.count; i++) {
    const v = uv.getY(i);
    const { at, tangent, phase } = columns[Math.round(uv.getX(i) * slices)];
    const fold = Math.sin(phase) * foldDepth * (1 - .61 * v);
    position.setXYZ(i, at.x + tangent.y * fold, top - (1 - v) * height + (1 - v) ** 4 * .012 * Math.cos(phase),
      at.y - tangent.x * fold);
  }
  cloth.computeVertexNormals();
  const mesh = new THREE.Mesh(cloth, opaque ? MAT.privacyCurtain : MAT.curtain);
  mesh.name = '床旁帘布';
  group.add(mesh);
  const inset = runnerInset / length;
  for (let i = 0; i <= pleats; i++) {
    const t = inset + (1 - 2 * inset) * i / pleats;
    const p = path.getPoint(t), direction = path.getTangent(t);
    const yaw = Math.atan2(direction.x, direction.y);
    block(group, MAT.plasticWhite, p.x, channelBottom - .012, p.y, .013, .037, .018, yaw);
    block(group, MAT.plasticWhite, p.x, top + .005, p.y, .019, .026, .016, yaw);
  }
}
