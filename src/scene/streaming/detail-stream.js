import * as THREE from 'three';
import { batch } from '../../render/geometry/batch.js';
import { furnishingRig } from '../placement/furnishing-rig.js';
import { wayfinding } from '../../spaces/wayfinding/mounting.js';
import { SceneResources } from '../../render/resources.js';
import { buildFloorPhases } from '../floors/assemble.js';
import { lobbyVisibleFrom, visibleThroughLobbyWindow } from '../../building/structure/lobby-enclosure.js';
import { WindowVisibility } from './window-visibility.js';

export const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
const ENTRY_RADIUS = 4;
const CACHE_MS = 1600;
const NAVIGATION_SHELL = 0, NEARBY = 1, VISIBLE_SHELL = 2, DETAIL = 3, PREFETCH = 4;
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
    this.prefetchLimit = mobile ? 6 : 12;
    this.viewMargin = mobile ? .24 : .35;
    this.queue = [];
    this.shells = [];
    this.failures = new Map();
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
    if (!next.done) { build.root ??= next.value; return; }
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
      this.failures.delete(task);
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
        if (control.restore) control.restore();
        else control.setBrightness(control.state.brightness);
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
    (world.collision.detail || world.collision).removeOwner(task);
    world.detailGroups.delete(task.group);
    this.resources.release(task.group);
    task.group = null; task.exhibits = null;
    this.unloads++;
  }

  select(floor, position, { overview = false, adjacent = null, camera = null, preload = false,
    nearStair = null, landing = null, discardCache = false } = {}) {
    const keepCache = camera && this.selection?.floor === floor && !discardCache;
    this.selection = { floor, position: { x: position.x, z: position.z }, overview, adjacent, camera, preload, nearStair, landing, discardCache };
    const now = performance.now();
    const expired = item => !keepCache || now - (item.lastViewNeeded ?? 0) >= CACHE_MS;
    const view = this.view = camera && !overview ? this.visibility.select(camera, preload ? this.viewMargin : 0) : new Map();
    const peripheral = preload && camera && !overview ? this.visibility.peripheral : null;
    const lobby = !overview && lobbyVisibleFrom(floor, position);
    const approachingLobby = preload && !lobby && lobbyVisibleFrom(floor, position, 4);
    const shown = id => id === floor || id === adjacent || view.has(id) || lobby && (id === 1 || id === 2);
    // Build at most one off-screen floor ahead of a stair, the lobby or a turn.
    const prefetchFloor = preload ? [nearStair, approachingLobby ? 3 - floor : null, ...(peripheral?.keys() ?? [])]
      .find(id => id != null && id !== landing?.floor && !shown(id)) : null;
    const shells = [], wanted = [], speculative = [];
    for (const world of this.worlds) {
      const id = world.floor.id, onFloor = id === floor, nextFloor = id === landing?.floor;
      const showShell = shown(id), keepShell = showShell || nextFloor || id === prefetchFloor;
      if (keepShell) {
        world.lastViewNeeded = now;
        this.ensureShell(world);
        if (world.shellBuild) {
          world.priority = onFloor || nextFloor || id === adjacent ? NAVIGATION_SHELL : showShell ? VISIBLE_SHELL : PREFETCH;
          shells.push(world);
        }
      } else if ((world.shellBuild || world.detailRoot) && expired(world)) {
        this.releaseShell(world);
      }
      if (world.detailRoot) {
        world.detailRoot.visible = showShell;
        world.envelope.visible = !showShell;
      }
      for (const task of world.tasks) {
        const near = distance(task, position.x, position.z);
        const local = onFloor && (overview || near <= this.radius);
        const throughLobby = lobby && visibleThroughLobbyWindow(task);
        const throughPortal = this.visibility.taskVisible(task, view.get(id));
        const entry = nextFloor && distance(task, landing.position.x, landing.position.z) <= ENTRY_RADIUS;
        const host = world.detailRoot || world.group;
        if (task.group && task.group.parent !== host) this.unload(task);
        task.show = local || id === adjacent && near <= 7 || throughLobby || throughPortal;
        task.priority = null;
        if (task.show || entry) {
          task.lastViewNeeded = now;
          task.priority = entry || onFloor && near <= ENTRY_RADIUS ? NEARBY : DETAIL;
          if (!task.group) wanted.push(task);
        } else if (preload && keepShell && (id === nearStair && near <= 7
          || approachingLobby && id !== floor && visibleThroughLobbyWindow(task)
          || this.visibility.taskVisible(task, peripheral?.get(id), true))) {
          speculative.push({ task, near });
        }
        if (task.group) task.group.visible = task.show;
      }
    }

    // Nearby buffered objects and off-axis portal candidates share a small cap.
    speculative.sort((a, b) => a.near - b.near);
    for (const { task } of speculative.slice(0, this.prefetchLimit)) {
      task.lastViewNeeded = now;
      task.priority = PREFETCH;
      if (!task.group) wanted.push(task);
    }
    for (const world of this.worlds) for (const task of world.tasks) {
      if (task.group && task.priority === null && expired(task)) this.unload(task);
    }
    this.shells = shells.sort((a, b) => a.priority - b.priority);
    // Keep the original placement order within each floor and priority.
    this.queue = wanted.sort((a, b) => a.priority - b.priority || a.world.floor.id - b.world.floor.id || a.order - b.order);
    const requested = new Set([...shells, ...wanted]);
    for (const job of this.failures.keys()) if (!requested.has(job)) this.failures.delete(job);
  }

  step(budget = 5, allowPrefetch = true) {
    const end = performance.now() + budget;
    while (performance.now() < end) {
      const now = performance.now();
      const available = job => (allowPrefetch || job.priority < PREFETCH) && (this.failures.get(job)?.retryAt ?? 0) <= now;
      const shell = this.shells.find(available), task = this.queue.find(available);
      const buildShell = shell && (!task || shell.priority <= task.priority);
      const job = buildShell ? shell : task;
      if (!job) break;
      try {
        if (buildShell) this.advanceShell(shell);
        else {
          this.load(task);
          task.group.visible = task.show;
          this.queue.splice(this.queue.indexOf(task), 1);
        }
        if (!job.shellBuild) this.failures.delete(job);
      } catch (error) {
        if (buildShell) {
          // A failed generator cannot resume; dispose the partial shell first.
          this.releaseShell(shell);
          this.ensureShell(shell);
        }
        const retryAt = this.failures.has(job) ? Infinity : now + 250;
        this.failures.set(job, { retryAt, error });
        if (retryAt === Infinity) console.error(error);
      }
    }
  }

  failure(job) {
    const failure = this.failures.get(job);
    return failure?.retryAt === Infinity ? failure.error : null;
  }

  get status() {
    let loading = false;
    for (const jobs of [this.shells, this.queue]) for (const job of jobs) {
      if (job.priority === PREFETCH) break;
      if (this.failure(job)) return 'failed';
      loading = true;
    }
    return loading ? 'loading' : null;
  }

  retry() { this.failures.clear(); }

  arrivalStatus(floor, position) {
    const world = this.worlds.find(world => world.floor.id === floor);
    if (!world?.envelope) return 'ready'; // B1 is always present.
    if (!world.detailRoot) return this.failure(world) ? 'failed' : 'loading';
    let pending = false;
    for (const task of world.tasks) {
      if (task.group || distance(task, position.x, position.z) > ENTRY_RADIUS) continue;
      if (this.failure(task)) return 'failed';
      pending = true;
    }
    return pending ? 'loading' : 'ready';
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
      // opening. A hidden group or unfinished shell is still pending work.
      return (!world.envelope || world.detailRoot?.parent === world.group && world.detailRoot.visible)
        && world.tasks.every(task => !(onFloor && (overview || distance(task, position.x, position.z) <= radius)
          || lobby && visibleThroughLobbyWindow(task)
          || this.visibility.taskVisible(task, view?.get(world.floor.id))) || this.taskReady(task));
    });
  }

  async prepare(floor, position, options) {
    this.preparing = true;
    try {
      this.select(floor, position, options);
      while (this.status === 'loading') {
        this.step(6);
        await nextFrame();
      }
      if (!this.nearReady(floor, position, this.radius, options?.overview)) {
        throw [...this.failures.values()].find(failure => failure.retryAt === Infinity)?.error ?? new Error('目的地区域尚未可见');
      }
    } finally { this.preparing = false; }
  }

  stats() {
    return { ...this.resources.stats(), loaded: this.worlds.map(world => ({ floor: world.floor.id,
      loaded: world.tasks.filter(task => task.group).length, total: world.tasks.length,
      visible: world.tasks.filter(task => this.taskReady(task)).length,
      detailedShell: !!world.detailRoot || !world.envelope })),
    queued: this.queue?.length || 0, loads: this.loads, unloads: this.unloads };
  }
}
