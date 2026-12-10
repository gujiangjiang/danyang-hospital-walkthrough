import * as THREE from 'three';
import { buildFloor } from '../scene/floors/assemble.js';
import { buildFloorEnvelope } from '../scene/floors/envelope.js';
import { createElevators } from '../interaction/elevators/elevators.js';
import { buildExterior } from '../building/exterior/grounds.js';
import { buildWardStructure } from '../building/exterior/tower.js';
import { updateSignAnimations } from '../render/screens/sign-face.js';
import { currentRoom, department } from '../interaction/navigation/room-location.js';
import { FLOORS } from '../data/plan.js';
import { LEVELS, STOREY, floorLabel } from '../data/floor-levels.js';
import { Player } from '../interaction/navigation/player.js';
import { updateBedsideDisplay } from '../render/screens/vitals.js';
import { updateOperatingRoom } from '../spaces/surgery/operating-room/assemble.js';
import { updateDsa } from '../spaces/surgery/dsa/assemble.js';
import { updateEquipmentRooms } from '../render/screens/network-leds.js';
import { updateWallClocks } from '../models/fixtures/wall-clock.js';
import { updateWardDisplays } from '../render/screens/ward-corridor.js';
import { updateNursingClocks } from '../render/screens/nursing-summary.js';
import { addUI } from '../ui/interface.js';
import { createStaircases } from '../building/vertical/stairs.js';
import { outdoorHeight } from '../scene/spatial/outdoor-surfaces.js';
import { DetailStream, nextFrame } from '../scene/streaming/detail-stream.js';
import { createViewport } from '../render/viewport/viewport.js';
import { createFloorOverview } from '../render/viewport/floor-overview.js';
import { audioSetup } from '../interaction/audio/ambience.js';
import { nearestAction } from '../interaction/actions/nearest-action.js';
import { activateAction } from '../interaction/actions/activate.js';
import { updateCurtains } from '../interaction/actions/curtain-control.js';
import { bindWalkthroughControls } from '../interaction/input/walkthrough-bindings.js';

const clock = new THREE.Clock();
const doorPreference = 'danyang-walkthrough:door-mode';

export async function runWalkthrough(surface, fade) {
  const viewport = createViewport(surface);
  const { renderer, scene, camera, overviewCamera, sky, lightingRenderer, coarsePointer } = viewport;

  buildExterior(scene, FLOORS);
  const { group: facade, basement, frames } = buildWardStructure(scene);
  // Full construction is a development-only reference used by CAD/geometry
  // regression. Published and offline builds always stream room details.
  const streaming = !(import.meta.env.DEV && new URLSearchParams(location.search).get('scene') === 'full');
  const built = [];
  for (const f of FLOORS) {
    const world = streaming ? buildFloorEnvelope(f) : buildFloor(f);
    built.push(world); scene.add(world.group);
    await nextFrame();
  }
  const staircases = createStaircases(scene, frames);
  const worlds = new Map([...built, ...frames].map(world => [world.floor.id, world]));
  const worldAt = id => worlds.get(id);
  let floor = 1, traveling = null, target = null, foot = 0;
  let overview = false, destination = null, failedDestination = null;
  let statusTime = 0, streamTime = 0, lastStreamStep = 0;
  const showOverview = createFloorOverview(scene, facade, overviewCamera);
  function setOverview(active) {
    if (active === overview) return;
    const p = player.position;
    if (active && (traveling || staircases.at(p.x, p.z) && Math.abs(p.y - LEVELS[floor]) > .2)) {
      ui.toast('请在楼层停稳后切换俯视');
      return;
    }
    if (active && stream && !shellReady(floor)) return;
    overview = active;
    player.resetInput();
    document.exitPointerLock?.();
    target = null;
    ui.prompt(null);
    showOverview(active, floor, worldAt(floor), stream?.resources);
    ui.overview(active ? floor : null);
    streamTime = 0;
  }
  let doorMode = 'auto';
  try {
    if (localStorage.getItem(doorPreference) === 'manual') doorMode = 'manual';
  } catch { /* The setting still works for this visit in a restricted file preview. */ }
  const sound = audioSetup();
  const player = new Player(camera, surface, () => !overview && !ui.modalOpen());
  const lifts = createElevators(scene, [...built, ...frames], text => ui.toast(text));
  const stream = streaming ? new DetailStream(built, { mobile: coarsePointer, scene }) : null;
  const shellReady = id => worldAt(id).floor.structure || !stream || !!worldAt(id).detailRoot;
  const canArrive = car => shellReady(car.stop);
  const ui = addUI({
    doorMode,
    setDoorMode(mode) {
      doorMode = mode;
      target = null;
      ui.prompt(null);
      try { localStorage.setItem(doorPreference, mode); } catch { /* Session-only setting. */ }
    },
    enter() {
      start();
    },
    jump(id, viewpoint) {
      if (traveling) { ui.toast('正在前往目的地，请稍候'); return false; }
      if (stream) return visit(id, viewpoint);
      const state = worldAt(id);
      const at = state.collision.closest(viewpoint.x, viewpoint.z, 2.3);
      if (!at) { ui.toast('该观察点暂不可站立'); return false; }
      setOverview(false);
      flash();
      floor = id;
      player.moveTo(...at, outdoorHeight(state.floor, ...at) ?? LEVELS[id], viewpoint.lookX, viewpoint.lookZ, viewpoint.pitch);
      start();
      return true;
    },
    toggleOverview() { setOverview(!overview); },
    ride(car, id) {
      if (traveling) {
        ui.toast(`电梯 ${traveling.id} · 正在前往 ${floorLabel(traveling.stop)}`);
        return false;
      }
      if (lifts.inside(floor, player.position) !== car) return false;
      if (!car.request(id, id !== floor)) return false;
      if (id === floor) { ui.toast(`已在 ${floorLabel(floor)}，电梯开门`); return true; }
      destination?.resolve(false);
      destination = failedDestination = null;
      streamTime = 0;
      traveling = car;
      player.resetInput();
      ui.toast(`电梯 ${car.id} · 前往 ${floorLabel(id)}`);
      return true;
    },
    retryStream() {
      stream.retry();
      if (failedDestination) void visit(failedDestination.id, failedDestination.viewpoint);
    },
    modal() { player.resetInput(); document.exitPointerLock?.(); },
    activate,
  });

  function visit(id, viewpoint) {
    if (traveling) return Promise.resolve(false);
    destination?.resolve(false);
    failedDestination = null;
    streamTime = 0;
    surface.setAttribute('aria-busy', 'true');
    return new Promise(resolve => { destination = { id, viewpoint, resolve }; });
  }

  function finishVisit() {
    const { id, viewpoint, resolve } = destination;
    const readiness = stream.arrivalStatus(id, viewpoint);
    if (readiness === 'loading') return;
    destination = null;
    if (readiness === 'failed') {
      failedDestination = { id, viewpoint };
      selectStream();
      resolve(false);
      return;
    }
    const state = worldAt(id);
    const at = state.collision.closest(viewpoint.x, viewpoint.z, 2.3);
    if (!at) { ui.toast('该观察点暂不可站立'); selectStream(); resolve(false); return; }
    setOverview(false);
    floor = id; target = null; statusTime = 0;
    ui.prompt(null);
    player.moveTo(...at, viewpoint.y ?? outdoorHeight(state.floor, ...at) ?? LEVELS[id], viewpoint.lookX, viewpoint.lookZ, viewpoint.pitch);
    start();
    // Peripheral work can join on the next scan. Show the new pose now.
    selectStream(false);
    resolve(true);
  }

  function flash() {
    fade.classList.add('flash');
    window.setTimeout(() => fade.classList.remove('flash'), 265);
  }

  function activate(item) {
    if (!item || overview || ui.modalOpen()) return;
    activateAction(item, { floor, doorMode, ui, sound });
  }

  function start() {
    if (player.playing) return;
    player.playing = true;
    ui.start();
  }

  bindWalkthroughControls({
    surface, player, activate,
    getTarget: () => target,
    closeOverview() { if (overview && !ui.modalOpen()) setOverview(false); },
    toggleMap() {
      if (document.getElementById('guide').open) ui.closeGuide();
      else if (!ui.modalOpen()) ui.guide(floor);
    },
  });

  function arrive(car) {
    floor = car.floor;
    player.position.y = LEVELS[floor];
    traveling = null;
    streamTime = statusTime = 0;
    sound('bell');
    ui.toast(`已到达 ${floorLabel(floor)} · ${worldAt(floor).floor.title}`);
  }

  function resize() { viewport.resize(); ui.resize(); }
  window.addEventListener('resize', resize);
  window.visualViewport?.addEventListener('resize', resize);
  const first = FLOORS[0].views[0];
  if (stream) {
    document.getElementById('coverHint').textContent = '正在准备急救大厅及附近房间';
    await stream.prepare(1, first);
  }
  const at = built[0].collision.closest(first.x, first.z) || [first.x, first.z];
  player.moveTo(...at, 0, first.lookX, first.lookZ);
  resize();

  function selectStream(preload = !overview && !traveling) {
    const p = player.position;
    const stair = !overview && !traveling ? staircases.at(p.x, p.z) : null;
    const lower = THREE.MathUtils.clamp(Math.floor(p.y / STOREY) + 1, 0, 16);
    const upper = THREE.MathUtils.clamp(Math.ceil(p.y / STOREY) + 1, 0, 16);
    const nextStairFloor = floor < 3 ? floor + 1 : floor - 1;
    const adjacent = stair ? lower === upper ? nextStairFloor : floor === lower ? upper : lower : null;
    const nearStair = !stair && preload && floor !== 0 && staircases.near(p.x, p.z, 5) ? nextStairFloor : null;
    const landing = traveling ? { floor: traveling.stop, position: p }
      : destination ? { floor: destination.id, position: destination.viewpoint } : null;
    stream.select(floor, p, { overview, adjacent, nearStair, camera: traveling || overview ? null : camera,
      preload, landing, discardCache: !preload });
    streamTime = .12;
  }

  function updateStream(dt) {
    if (!stream) return;
    if (!stream.preparing) {
      streamTime -= dt;
      if (streamTime <= 0) selectStream();
      if (destination) finishVisit();
    }
    const state = destination ? 'loading' : failedDestination ? 'failed' : player.playing ? stream.status : null;
    const busy = state === 'loading';
    if (busy !== surface.hasAttribute('aria-busy')) {
      if (busy) surface.setAttribute('aria-busy', 'true');
      else surface.removeAttribute('aria-busy');
    }
    ui.streaming(state);
  }

  function updateWalk(dt) {
    updateSignAnimations(dt);
    const p = player.position;
    lifts.update(dt, floor, p, arrive, canArrive);
    let world = worldAt(floor);
    updateEquipmentRooms(world, clock.elapsedTime);
    if (traveling) p.y = traveling.y;
    for (const entry of worlds.values()) {
      const observer = player.playing && !traveling && entry === world && Math.abs(p.y - entry.floor.y) < .35 ? p : null;
      for (const door of entry.doors) door.update(dt, observer, doorMode);
    }
    foot += player.update(dt, traveling ? traveling.navigation : staircases.navigation(world, p), false);
    const stair = staircases.at(p.x, p.z);
    if (!traveling && stair) {
      const level = THREE.MathUtils.clamp(Math.round(p.y / STOREY) + 1, stair.firstFloor ?? 0, 16);
      if (level !== floor) { floor = level; world = worldAt(floor); streamTime = statusTime = 0; }
    }
    if (foot > .74) { sound('step'); foot %= .74; }
    if (player.playing && !ui.modalOpen()) target = traveling
      ? { type: 'panel', car: traveling, label: `${traveling.id} · 查看楼层` }
      : nearestAction(world, floor, player, lifts, doorMode);
    else target = null;

    statusTime -= dt;
    if (statusTime <= 0) {
      statusTime = .105;
      if (player.playing) {
        const car = traveling || lifts.inside(floor, p);
        const info = currentRoom(world.floor, p.x, p.z, { car });
        if (['resus', 'ecg', 'or', 'dsa'].includes(info.kind)) updateBedsideDisplay(clock.elapsedTime);
        if (floor === 2) {
          updateOperatingRoom(world, clock.elapsedTime);
          updateDsa(world, clock.elapsedTime);
        }
        const wing = car ? `${car.id} · ${car.name}` : department(world.floor, info, p.x, p.z);
        const stairRange = stair && `楼梯 · ${floorLabel(stair.firstFloor ?? 0)}–${stair.id === 'LT3' ? '4F' : '16F'}`;
        ui.location(world.floor, stair ? `${stair.id} · 楼梯间` : wing,
          traveling ? `前往 ${floorLabel(traveling.stop)}` : car ? '电梯轿厢' : stair
            ? `${stairRange}${world.floor.structure ? ' · 出口锁定' : ''}` : info.name,
          p, player.yaw, info.area);
        ui.prompt(target);
      }
      viewport.trackLights(world, p, traveling, stair ? staircases.lights.get(stair.id) : null);
      // The cabin contains its own enclosure while moving; leave the building
      // stacked during the walkthrough so daylight and the light well read correctly.
      built.forEach((entry, i) => { entry.group.visible = !traveling || i === floor - 1 || i === traveling.stop - 1; });
    }
  }

  function render() {
    requestAnimationFrame(render);
    if (document.hidden) { clock.getDelta(); return; }
    const started = performance.now(), dt = Math.min(.085, clock.getDelta());
    updateWallClocks();
    updateNursingClocks();
    updateWardDisplays();
    if (!overview) updateWalk(dt);
    updateStream(dt);
    updateCurtains(built, dt);
    viewport.draw(overview, dt);
    if (stream && !stream.preparing) {
      // Submit the current view first. Keep an escape hatch for busy frames
      // so a slow device still makes progress without building every frame.
      const budget = Math.min(coarsePointer ? 2.5 : 4, 14 - (performance.now() - started));
      if (budget >= 1 || started - lastStreamStep >= 65) {
        stream.step(Math.max(1, budget), budget >= 1);
        lastStreamStep = started;
      }
    }
  }

  surface.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    ui.toast('图形设备暂不可用，请重新载入本页');
  });
  render();
  ui.ready();
  if (import.meta.env.DEV) window.__hospital = {
    built, basement, frames, worlds, player, scene, camera, renderer, lifts, staircases, ui, sky, facade, stream, lightingRenderer,
    async go(id, x, z, lookX, lookZ, y = LEVELS[id], pitch = .018) {
      if (stream) {
        if (!await visit(id, { x, z, lookX, lookZ, pitch, y })) return false;
        try { await stream.prepare(id, player.position, { camera }); return true; }
        catch { return false; }
      }
      setOverview(false); floor = id; traveling = null; player.moveTo(x, z, y, lookX, lookZ, pitch); start();
    },
  };
}
