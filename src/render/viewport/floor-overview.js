import * as THREE from 'three';
import { MAP_VIEW } from '../../data/floor-levels.js';
import { buildOverviewWalls } from '../../scene/floors/overview-walls.js';

export function createFloorOverview(scene, facade, camera) {
  const hiddenForOverview = new Map();
  const overviewWalls = new Map();
  const walkthroughBackground = scene.background;
  const overviewBackground = new THREE.Color(0xe0ebe3);
  return function showOverview(active, floor, world, resources) {
    if (active) {
      const hide = object => { hiddenForOverview.set(object, object.visible); object.visible = false; };
      const visible = floor === 0 ? facade : world.group;
      for (const child of scene.children) if (child !== visible && !child.isLight) hide(child);
      if (floor === 0) for (const child of facade.children) if (child !== world.group) hide(child);
      hide(world.overhead);
      if (!overviewWalls.has(floor)) {
        const walls = buildOverviewWalls(world.floor);
        overviewWalls.set(floor, walls);
        resources?.retain(walls);
      }
      scene.add(overviewWalls.get(floor));
      const [x, z, width, height] = MAP_VIEW;
      const centreX = x + width / 2, centreZ = z + height / 2;
      camera.position.set(centreX, world.floor.y + 40, centreZ);
      camera.lookAt(centreX, world.floor.y, centreZ);
    } else {
      scene.remove(overviewWalls.get(floor));
      for (const [object, visible] of hiddenForOverview) object.visible = visible;
      hiddenForOverview.clear();
      if (resources) { resources.release(overviewWalls.get(floor)); overviewWalls.delete(floor); }
    }
    scene.background = active ? overviewBackground : walkthroughBackground;
  };
}
