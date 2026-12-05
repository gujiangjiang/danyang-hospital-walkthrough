import * as THREE from 'three';
import { batch } from './geometry.js';
import { furnishingRig } from './interior.js';
import { wayfinding } from './wayfinding.js';
import { SceneResources } from './resources.js';
import { buildFloorPhases } from './building.js';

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

  ensureShell(world) {
    if (!world.envelope || world.detailRoot || world.shellBuild) return;
    world.shellBuild = { phases: buildFloorPhases(world.floor, { streaming: true }), root: null };
  }

  advanceShell(world) {
    const build = world.shellBuild, next = build.phases.next();
    if (!next.done) { build.root = next.value; return; }
    const detail = next.value;
    detail.group.position.y = 0;
    world.group.add(detail.group);
    this.resources.retain(detail.group);
    world.detailRoot = detail.group;
    world.collision.detail = detail.collision;
    for (const key of ['overhead', 'doors', 'doorControls', 'lights', 'exhibits', 'tasks', 'decks']) world[key] = detail[key];
    for (const task of world.tasks) { task.world = world; task.state = world.taskStates.get(task.order); }
    world.envelope.visible = false;
    world.shellBuild = null;
    if (this.selection) this.select(this.selection.floor, this.selection.position, this.selection);
  }

  releaseShell(world) {
    if (!world.envelope) return;
    for (const task of world.tasks) {
      this.unload(task);
      if (task.state && Object.keys(task.state).length) world.taskStates.set(task.order, task.state);
    }
    if (world.detailRoot) this.resources.release(world.detailRoot);
    if (world.shellBuild) {
      world.shellBuild.phases.return();
      if (world.shellBuild.root) { this.resources.retain(world.shellBuild.root); this.resources.release(world.shellBuild.root); }
    }
    world.detailRoot = world.shellBuild = world.collision.detail = null;
    world.tasks = []; world.doors = []; world.doorControls = []; world.lights = []; world.exhibits = [];
    world.overhead = world.envelope; world.envelope.visible = true;
  }

  load(task) {
    if (task.group) return;
    const world = task.world, group = new THREE.Group();
    group.name = `${world.floor.id}F · ${task.name} · ${task.order}`;
    // Most tasks have no signs. Build their independent mounting-clearance
    // map only on demand; old reservations must not accumulate across visits.
    let signs;
    const lazySigns = new Proxy({}, { get: (_, key) => (signs ??= wayfinding(group, world.floor, world.decks))[key] });
    const collision = world.collision.detail || world.collision;
    const rig = furnishingRig(group, world.floor, collision, lazySigns);
    try {
      collision.withOwner(task, () => task.build(rig));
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
      collision.removeOwner(task);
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
    world.collision.detail?.removeOwner(task);
    world.detailGroups.delete(task.group);
    this.resources.release(task.group);
    task.group = null; task.exhibits = null;
    this.unloads++;
  }

  select(floor, position, { overview = false, adjacent = null } = {}) {
    this.selection = { floor, position: { x: position.x, z: position.z }, overview, adjacent };
    for (const world of this.worlds) {
      if (world.floor.id === floor || world.floor.id === adjacent) this.ensureShell(world);
      else if (world.detailRoot || world.shellBuild) this.releaseShell(world);
    }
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
    while (performance.now() < end) {
      const shell = this.worlds.find(world => world.shellBuild);
      if (shell) this.advanceShell(shell);
      else if (this.queue?.length) this.load(this.queue.shift());
      else break;
    }
  }

  nearReady(floor, position) {
    const world = this.worlds[floor - 1];
    return (!world.envelope || !!world.detailRoot)
      && world.tasks.every(task => task.group || distance(task, position.x, position.z) > 4);
  }

  async prepare(floor, position, options) {
    this.select(floor, position, options);
    while (this.queue.length || this.worlds.some(world => world.shellBuild)) { this.step(6); await nextFrame(); }
  }

  stats() {
    return { ...this.resources.stats(), loaded: this.worlds.map(world => ({ floor: world.floor.id,
      loaded: world.tasks.filter(task => task.group).length, total: world.tasks.length,
      detailedShell: !!world.detailRoot || !world.envelope })),
    queued: this.queue?.length || 0, loads: this.loads, unloads: this.unloads };
  }
}
