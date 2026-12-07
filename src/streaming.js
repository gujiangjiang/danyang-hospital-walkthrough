import * as THREE from 'three';
import { batch } from './geometry.js';
import { furnishingRig } from './interior.js';
import { wayfinding } from './wayfinding.js';
import { SceneResources } from './resources.js';
import { buildFloorPhases } from './building.js';
import { lobbyVisibleFrom, visibleThroughLobbyWindow } from './lobby-enclosure.js';
import { WindowVisibility } from './view-visibility.js';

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
    this.loads = 0; this.unloads = 0;
    this.visibility = new WindowVisibility(worlds);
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
    const host = world.detailRoot || world.group;
    if (world.envelope && !world.detailRoot) throw new Error('楼层建筑尚未准备完成');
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
      // The first child of a streamed floor is its hidden distant envelope.
      // Furniture belongs to the active shell, at the floor's local height.
      host.add(group);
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

  select(floor, position, { overview = false, adjacent = null, camera = null } = {}) {
    const changedFloor = this.selection?.floor !== floor;
    this.selection = { floor, position: { x: position.x, z: position.z }, overview, adjacent, camera };
    const view = camera && !overview ? this.visibility.select(camera) : new Map();
    this.view = view;
    const lobby = !overview && lobbyVisibleFrom(floor, position);
    for (const world of this.worlds) {
      if (world.floor.id === floor || world.floor.id === adjacent || view.has(world.floor.id) || lobby && [1, 2].includes(world.floor.id)) {
        world.lastViewNeeded = performance.now();
        this.ensureShell(world);
        if (world.detailRoot) { world.detailRoot.visible = true; world.envelope.visible = false; }
      }
      else if (world.detailRoot || world.shellBuild) {
        if (camera && !changedFloor && performance.now() - (world.lastViewNeeded || 0) < 1600) {
          if (world.detailRoot) world.detailRoot.visible = false;
          world.envelope.visible = true;
        } else this.releaseShell(world);
      }
    }
    const wanted = [];
    for (const world of this.worlds) for (const task of world.tasks) {
      const onFloor = world.floor.id === floor;
      const near = distance(task, position.x, position.z);
      const required = onFloor && (overview || near <= this.radius)
        || world.floor.id === adjacent && near <= 7 || lobby && visibleThroughLobbyWindow(task)
        || this.visibility.taskVisible(task, view.get(world.floor.id));
      if (required) { task.lastViewNeeded = performance.now(); if (task.group) task.group.visible = true; }
      if (required && !this.taskReady(task)) {
        if (task.group) this.unload(task);
        wanted.push(task);
      }
      if (task.group && !required) {
        task.group.visible = false;
        if (!camera || changedFloor || performance.now() - (task.lastViewNeeded || 0) > 1600) this.unload(task);
      }
    }
    // Keep the original placement order for neighbours with shared clearances.
    this.queue = wanted;
  }

  step(budget = 5) {
    const end = performance.now() + budget;
    while (performance.now() < end) {
      const shell = this.worlds.find(world => world.shellBuild);
      if (shell) {
        try { this.advanceShell(shell); }
        catch (error) {
          // A failed generator cannot resume. Dispose its partial shell so
          // the next preparation can rebuild it without keeping stale tasks.
          this.releaseShell(shell);
          this.queue = (this.queue || []).filter(task => task.world !== shell);
          throw error;
        }
      } else if (this.queue?.length) {
        // Keep failed work queued: an exception is never a completed load.
        this.load(this.queue[0]);
        this.queue.shift();
      } else break;
    }
  }

  taskReady(task) {
    let object = task.group;
    while (object && object !== task.world.group) {
      if (!object.visible) return false;
      object = object.parent;
    }
    return object === task.world.group;
  }

  nearReady(floor, position, radius = 4, overview = false) {
    if (floor === 0) return true; // The basement shell is always loaded.
    const lobby = !overview && lobbyVisibleFrom(floor, position);
    const view = !overview && this.selection?.floor === floor ? this.view : null;
    return this.worlds.every(world => {
      const onFloor = world.floor.id === floor;
      if (!onFloor && !view?.has(world.floor.id) && !(lobby && [1, 2].includes(world.floor.id))) return true;
      // The destination includes everything visible through a cross-floor
      // opening. An unfinished remote shell or hidden furnishing group must
      // keep the loading cover and participate in the normal retry flow.
      return (!world.envelope || world.detailRoot?.parent === world.group && world.detailRoot.visible)
        && world.tasks.every(task => !(onFloor && (overview || distance(task, position.x, position.z) <= radius)
          || lobby && visibleThroughLobbyWindow(task)
          || this.visibility.taskVisible(task, view?.get(world.floor.id))) || this.taskReady(task));
    });
  }

  async prepare(floor, position, options) {
    for (let attempt = 0; ; attempt++) {
      this.select(floor, position, options);
      try {
        while (this.queue.length || this.worlds.some(world => world.shellBuild)) { this.step(6); await nextFrame(); }
        if (!this.nearReady(floor, position, this.radius, options?.overview)) throw new Error('目的地区域尚未可见');
        return;
      } catch (error) {
        if (attempt >= 1) throw error;
        await nextFrame();
      }
    }
  }

  stats() {
    return { ...this.resources.stats(), loaded: this.worlds.map(world => ({ floor: world.floor.id,
      loaded: world.tasks.filter(task => task.group).length, total: world.tasks.length,
      visible: world.tasks.filter(task => this.taskReady(task)).length,
      detailedShell: !!world.detailRoot || !world.envelope })),
    queued: this.queue?.length || 0, loads: this.loads, unloads: this.unloads };
  }
}
