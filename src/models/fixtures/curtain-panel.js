import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAT } from '../../render/materials/palette.js';
import { CURTAIN_RAIL_DROP } from './curtain-rail.js';

function dynamicMesh(group, geometry, material, name) {
  for (const attribute of ['position', 'normal']) geometry.attributes[attribute].setUsage(THREE.DynamicDrawUsage);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.userData.keepSeparate = true;
  mesh.renderOrder = material.userData.order ?? 0;
  group.add(mesh);
}

function updateBounds(geometry) {
  geometry.attributes.position.needsUpdate = true;
  geometry.boundingBox = null;
  geometry.computeBoundingSphere();
}

export function addCurtainPanel(group, path, ceiling, { opaque = false, floorGap = .15,
  foldDepth = .044, extendedFoldDepth = foldDepth, pleats = 7,
  extended = [0, path.getLength()], gathered = extended, runnerRange = extended,
  channelBottom = ceiling - CURTAIN_RAIL_DROP } = {}) {
  const length = path.getLength(), slices = pleats * 8, rows = 5;
  const top = channelBottom - .036;
  const cloth = new THREE.PlaneGeometry(1, 1, slices, rows);
  const clothPosition = cloth.attributes.position;
  dynamicMesh(group, cloth, opaque ? MAT.privacyCurtain : MAT.curtain, '床旁帘布');

  // The clips travel with the pleats, in one mesh per panel rather than one draw per clip.
  const slider = new THREE.BoxGeometry(.013, .037, .018).translate(0, channelBottom - .012, 0);
  const hook = new THREE.BoxGeometry(.019, .026, .016).translate(0, top + .005, 0);
  const clip = mergeGeometries([slider, hook]);
  const runners = mergeGeometries(Array(pleats + 1).fill(clip));
  dynamicMesh(group, runners, MAT.plasticWhite, '帘轨滑扣');
  const { position: clipPosition, normal: clipNormal } = clip.attributes;
  const { position: runnerPosition, normal: runnerNormal } = runners.attributes;
  const point = new THREE.Vector2(), tangent = new THREE.Vector2();
  const sample = distance => {
    const t = THREE.MathUtils.clamp(distance / length, 0, 1);
    path.getPoint(t, point);
    path.getTangent(t, tangent);
  };

  const draw = amount => {
    const start = THREE.MathUtils.lerp(gathered[0], extended[0], amount);
    const end = THREE.MathUtils.lerp(gathered[1], extended[1], amount);
    const depth = THREE.MathUtils.lerp(foldDepth, extendedFoldDepth, amount);
    for (let column = 0; column <= slices; column++) {
      sample(start + (end - start) * column / slices);
      const phase = column / 8 * Math.PI * 2;
      for (let row = 0; row <= rows; row++) {
        const drop = row / rows;
        const fold = Math.sin(phase) * depth * (.39 + .61 * drop);
        const y = THREE.MathUtils.lerp(top, floorGap, drop) + drop ** 4 * .012 * Math.cos(phase);
        clothPosition.setXYZ(row * (slices + 1) + column, point.x + tangent.y * fold, y, point.y - tangent.x * fold);
      }
    }
    cloth.computeVertexNormals();
    updateBounds(cloth);

    const first = Math.max(start, runnerRange[0]), last = Math.min(end, runnerRange[1]);
    for (let i = 0; i <= pleats; i++) {
      sample(THREE.MathUtils.lerp(first, last, i / pleats));
      const c = tangent.y, s = tangent.x;
      for (let j = 0; j < clipPosition.count; j++) {
        const index = i * clipPosition.count + j;
        const x = clipPosition.getX(j), z = clipPosition.getZ(j);
        runnerPosition.setXYZ(index, point.x + c * x + s * z, clipPosition.getY(j), point.y - s * x + c * z);
        const nx = clipNormal.getX(j), nz = clipNormal.getZ(j);
        runnerNormal.setXYZ(index, c * nx + s * nz, clipNormal.getY(j), -s * nx + c * nz);
      }
    }
    runnerNormal.needsUpdate = true;
    updateBounds(runners);
  };
  draw(0);
  return draw;
}
