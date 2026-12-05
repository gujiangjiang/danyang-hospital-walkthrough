import * as THREE from 'three';
import { batch } from './geometry.js';
import { furnishingRig } from './interior.js';
import { wayfinding } from './wayfinding.js';
import { SceneResources } from './resources.js';

export const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
const distance = (task, x, z) => Math.hypot(Math.max(task.bounds[0] - x, 0, x - task.bounds[2]),
  Math.max(task.bounds[1] - z, 0, z - task.bounds[3]));

function controls(root, apply) {
  root.traverse(object => {
    const control = object.userData.control;
    if (control?.state) apply(object.name, control);
  });
}

export class DetailStream {
  constructor(worlds, { mobile = false, scene = null } = {}) {
    this.worlds = worlds;
    this.resources = new SceneResources();
    this.radius = mobile ? 14 : 18;
    this.keepRadius = this.radius + 8;
    this.loads = 0; this.unloads = 0;
    if (scene) this.resources.retain(scene);
    for (const world of worlds) {
      if (!scene) this.resources.retain(world.group);
      for (const task of world.tasks) task.world = world;
    }
  }

  load(task) {
    if (task.group) return;
    const world = task.world, group = new THREE.Group();
    group.name = `${world.floor.id}F · ${task.name} · ${task.order}`;
    // Most tasks have no signs. Build their independent mounting-clearance
    // map only on demand; old reservations must not accumulate across visits.
    let signs;
    const lazySigns = new Proxy({}, { get: (_, key) => (signs ??= wayfinding(group, world.floor, world.decks))[key] });
    const rig = furnishingRig(group, world.floor, world.collision, lazySigns);
    try {
      world.collision.withOwner(task, () => task.build(rig));
      batch(group);
      if (task.state) controls(group, (name, control) => {
        if (task.state[name]) Object.assign(control.state, task.state[name]);
        control.setBrightness(control.state.brightness);
      });
      const operating = group.userData.operatingRoom;
      if (operating) operating.lights.userData.setBrightness(operating.control.state.brightness);
      const dsa = group.userData.dsaSuite;
      if (dsa) group.userData.dsaRoomLighting?.setBrightness?.(dsa.control.state.brightness);
      this.resources.retain(group);
      world.group.children[0].add(group);
      world.detailGroups.add(group);
      task.group = group;
      task.exhibits = rig.exhibits;
      world.exhibits.push(...rig.exhibits);
      this.loads++;
    } catch (error) {
      world.collision.removeOwner(task);
      this.resources.retain(group); this.resources.release(group);
      throw error;
    }
  }

  unload(task) {
    if (!task.group) return;
    task.state = {};
    controls(task.group, (name, control) => { task.state[name] = { ...control.state }; });
    const world = task.world, exhibits = new Set(task.exhibits);
    world.exhibits = world.exhibits.filter(item => !exhibits.has(item));
    world.collision.removeOwner(task);
    world.detailGroups.delete(task.group);
    this.resources.release(task.group);
    task.group = null; task.exhibits = null;
    this.unloads++;
  }

  select(floor, position, { overview = false, adjacent = null } = {}) {
    this.selection = { floor, position: { x: position.x, z: position.z }, overview, adjacent };
    const wanted = [];
    for (const world of this.worlds) for (const task of world.tasks) {
      const onFloor = world.floor.id === floor;
      const near = distance(task, position.x, position.z);
      const required = onFloor && (overview || near <= this.radius)
        || world.floor.id === adjacent && near <= 7;
      if (required && !task.group) wanted.push(task);
      if (task.group && !required && (!onFloor || !overview && near > this.keepRadius)) this.unload(task);
    }
    // Keep the original placement order for neighbours with shared clearances.
    this.queue = wanted;
  }

  step(budget = 5) {
    const end = performance.now() + budget;
    while (this.queue?.length && performance.now() < end) this.load(this.queue.shift());
  }

  nearReady(floor, position) {
    return this.worlds[floor - 1].tasks.every(task => task.group || distance(task, position.x, position.z) > 4);
  }

  async prepare(floor, position, options) {
    this.select(floor, position, options);
    while (this.queue.length) { this.step(6); await nextFrame(); }
  }

  stats() {
    return { ...this.resources.stats(), loaded: this.worlds.map(world => ({ floor: world.floor.id,
      loaded: world.tasks.filter(task => task.group).length, total: world.tasks.length })),
    queued: this.queue?.length || 0, loads: this.loads, unloads: this.unloads };
  }
}
