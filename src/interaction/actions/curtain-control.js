import * as THREE from 'three';
import { inPolygon } from '../../scene/spatial/polygons.js';

const TRAVEL_SECONDS = .62;

export function registerCurtainControl(rig, floor, curtain, {
  handle = [0, 0], initiallyClosed = curtain.userData.curtainInitiallyClosed ?? false,
} = {}) {
  const anchor = curtain.localToWorld(new THREE.Vector3(handle[0], 0, handle[1]));
  const origin = curtain.getWorldPosition(new THREE.Vector3());
  const room = floor.rooms.find(poly => inPolygon(poly, origin.x, origin.z));
  if (!room) throw new Error('围帘缺少所在房间：' + curtain.name);

  const draw = curtain.userData.drawCurtain;
  const state = { closed: initiallyClosed };
  let progress;
  const restore = () => { progress = Number(state.closed); draw(progress); };
  curtain.userData.control = { state, restore };
  restore();

  rig.exhibits.push({
    curtain, x: anchor.x, z: anchor.z, range: 1.95, type: 'roomControl',
    canReach: p => inPolygon(room, p.x, p.z),
    get label() { return state.closed ? '拉开围帘' : '拉合围帘'; },
    activate() { state.closed = !state.closed; },
    updateCurtain(dt) {
      const target = Number(state.closed);
      if (progress === target) return;
      const step = dt / TRAVEL_SECONDS;
      progress += Math.sign(target - progress) * Math.min(step, Math.abs(target - progress));
      draw(THREE.MathUtils.smoothstep(progress, 0, 1));
    },
  });
}

export function updateCurtains(worlds, dt) {
  for (const { exhibits } of worlds) for (const item of exhibits) item.updateCurtain?.(dt);
}
