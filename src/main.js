import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildFloor, buildFloorEnvelope, buildOverviewWalls } from './building.js';
import { createElevators } from './elevators.js';
import { buildExterior } from './exterior.js';
import { buildWardStructure } from './facade.js';
import { finishMaterials, updateSignAnimations } from './finishes.js';
import { initMaterials } from './materials.js';
import { currentRoom, department, FLOORS, LEVELS, MAP_VIEW, STOREY, floorLabel } from './plan.js';
import { keyCode, Player } from './player.js';
import { updateBedsideDisplay } from './props.js';
import { updateOperatingRoom } from './operating-room.js';
import { updateDsa } from './dsa.js';
import { updateEquipmentRooms } from './equipment-rooms.js';
import { addUI } from './ui.js';
import { createStaircases } from './stairs.js';
import { initializeIcons, setIcon } from './icons.js';
import { outdoorHeight } from './outdoor-access.js';
import { createSky, SKY_HORIZON } from './sky.js';
import { DetailStream, nextFrame } from './streaming.js';
import './styles.css';

initializeIcons();

const surface = document.getElementById('scene');
const fade = document.getElementById('entryFade');
const clock = new THREE.Clock();
const doorPreference = 'danyang-walkthrough:door-mode';

// Native selection, image dragging and long-press/context menus interrupt
// the walkthrough's pointer gestures. Keep buttons and keyboard focus usable.
for (const type of ['contextmenu', 'selectstart', 'dragstart']) {
  document.addEventListener(type, event => event.preventDefault(), { capture: true });
}

function contactLighting(renderer, scene, camera, { mobile = false } = {}) {
  // Safari on iOS commonly exposes EXT_color_buffer_float, but the full-size
  // render target plus GTAO pass is still a very expensive three-pass frame.
  // Do not use the extension as a proxy for mobile GPU capacity: a direct
  // render keeps the image crisp while avoiding the source of the hitching.
  if (mobile || !renderer.extensions.has('EXT_color_buffer_float')) {
    return { resize() {}, draw: () => renderer.render(scene, camera) };
  }
  const frame = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(1, 1), samples: 2,
  });
  const composed = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const ao = new GTAOPass(scene, camera, 1, 1);
  ao.setGBuffer(frame.depthTexture);
  ao.updateGtaoMaterial({ radius: .48, thickness: .29, distanceFallOff: .75, samples: 12, scale: 1.25 });
  ao.updatePdMaterial({ samples: 10, radius: 3.5, depthPhi: 2.3 });
  ao.blendIntensity = .93;
  const output = new OutputPass();
  output.renderToScreen = true;
  const dimensions = new THREE.Vector2();
  return {
    resize() {
      renderer.getDrawingBufferSize(dimensions);
      frame.setSize(dimensions.x, dimensions.y);
      composed.setSize(dimensions.x, dimensions.y);
      ao.setSize(Math.max(1, Math.ceil(dimensions.x * .58)), Math.max(1, Math.ceil(dimensions.y * .58)));
    },
    draw() {
      renderer.setRenderTarget(frame);
      renderer.render(scene, camera);
      ao.render(renderer, composed, frame);
      output.render(renderer, null, composed);
    },
  };
}

function audioSetup() {
  let ac, volume, air, buffer, enabled = false;
  const button = document.getElementById('sound');
  button.addEventListener('click', async () => {
    if (!ac) {
      ac = new AudioContext();
      volume = ac.createGain();
      volume.gain.value = 0;
      volume.connect(ac.destination);
      buffer = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
      const input = buffer.getChannelData(0);
      for (let i = 0; i < input.length; i++) input[i] = Math.random() * 2 - 1;
      air = ac.createBufferSource();
      air.buffer = buffer;
      air.loop = true;
      const soft = ac.createBiquadFilter();
      soft.type = 'lowpass';
      soft.frequency.value = 165;
      const hum = ac.createGain();
      hum.gain.value = .13;
      air.connect(soft).connect(hum).connect(volume);
      air.start();
    }
    await ac.resume();
    enabled = !enabled;
    volume.gain.setTargetAtTime(enabled ? .35 : 0, ac.currentTime, .12);
    button.setAttribute('aria-pressed', String(enabled));
    button.setAttribute('aria-label', enabled ? '关闭环境音' : '开启环境音');
    setIcon(button, enabled ? 'volume-on' : 'volume-off');
  });
  return function sound(type) {
    if (!enabled) return;
    const now = ac.currentTime;
    const gain = ac.createGain();
    gain.connect(volume);
    if (type === 'step') {
      const sample = ac.createBufferSource();
      sample.buffer = buffer;
      const low = ac.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 240 + Math.random() * 110;
      gain.gain.setValueAtTime(.22, now);
      gain.gain.exponentialRampToValueAtTime(.002, now + .14);
      sample.connect(low).connect(gain);
      sample.start(0, Math.random(), .15);
    } else {
      const bell = ac.createOscillator();
      bell.type = 'sine';
      bell.frequency.value = 554;
      gain.gain.setValueAtTime(.11, now);
      gain.gain.exponentialRampToValueAtTime(.001, now + .48);
      bell.connect(gain);
      bell.start(now);
      bell.stop(now + .49);
    }
  };
}

async function run() {
  const renderer = new THREE.WebGLRenderer({ canvas: surface, antialias: true, powerPreference: 'high-performance', alpha: false });
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
  // The old 1.15 cap made a high-DPR iPhone render visibly soft. Mobile now
  // gets a sharper 1.5 cap; skipping GTAO above more than pays for the extra
  // pixels and avoids the frame-time spikes seen in iOS Safari.
  const pixelCap = coarsePointer ? 1.5 : window.innerWidth > 1700 ? 1.2 : 1.45;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, pixelCap));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY_HORIZON);
  scene.fog = new THREE.Fog(SKY_HORIZON, 95, 235);
  const camera = new THREE.PerspectiveCamera(63, 1, .035, 260);
  const overviewCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 80);
  overviewCamera.up.set(0, 0, -1);
  const sky = createSky(scene, camera);
  initMaterials();
  finishMaterials();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new RoomEnvironment();
  const lighting = pmrem.fromScene(env, .034);
  scene.environment = lighting.texture;
  scene.environmentIntensity = .58;
  env.dispose();
  pmrem.dispose();
  scene.add(new THREE.HemisphereLight(0xe5f1f3, 0xc5bcae, 1.14));
  const sun = new THREE.DirectionalLight(0xffedcf, 1.35);
  sun.position.set(-17, 23, 14);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xd9ecff, .42);
  fill.position.set(6, 11, -18);
  scene.add(fill);
  const lightingRenderer = contactLighting(renderer, scene, camera, { mobile: coarsePointer });
  const localLights = Array.from({ length: 5 }, () => {
    const light = new THREE.PointLight(0xfff0de, 0, 5.3, 2);
    scene.add(light);
    return light;
  });

  buildExterior(scene, FLOORS);
  const { group: facade, basement } = buildWardStructure(scene);
  // Full construction is a development-only reference used by CAD/geometry
  // regression. Published and offline builds always stream room details.
  const streaming = !(import.meta.env.DEV && new URLSearchParams(location.search).get('scene') === 'full');
  const built = [];
  for (const f of FLOORS) {
    const world = streaming ? buildFloorEnvelope(f) : buildFloor(f);
    built.push(world); scene.add(world.group);
    await nextFrame();
  }
  const staircases = createStaircases(scene, basement);
  const worldAt = id => id === 0 ? basement : built[id - 1];
  let floor = 1, traveling = null, target = null, foot = 0;
  let overview = false, transition = false;
  const hiddenForOverview = new Map();
  const overviewWalls = new Map();
  const walkthroughBackground = scene.background;
  const overviewBackground = new THREE.Color(0xe0ebe3);
  function setOverview(active) {
    if (active === overview) return;
    const p = player.position;
    if (active && (traveling || (floor !== 0 && staircases.at(p.x, p.z) && (p.y < -.2 || p.y > 9.2)))) {
      ui.toast('请在楼层停稳后切换俯视');
      return;
    }
    overview = active;
    player.resetInput();
    document.exitPointerLock?.();
    target = null;
    ui.prompt(null);
    if (active) {
      const world = worldAt(floor);
      const hide = object => { hiddenForOverview.set(object, object.visible); object.visible = false; };
      const visible = floor === 0 ? facade : world.group;
      for (const child of scene.children) if (child !== visible && !child.isLight) hide(child);
      if (floor === 0) for (const child of facade.children) if (child !== world.group) hide(child);
      hide(world.overhead);
      world.group.traverse(object => { if (object.userData.clinicalCeiling) hide(object); });
      if (!overviewWalls.has(floor)) {
        const walls = buildOverviewWalls(world.floor);
        overviewWalls.set(floor, walls);
        stream?.resources.retain(walls);
      }
      scene.add(overviewWalls.get(floor));
      const [x, z, width, height] = MAP_VIEW;
      const centreX = x + width / 2, centreZ = z + height / 2;
      overviewCamera.position.set(centreX, world.floor.y + 40, centreZ);
      overviewCamera.lookAt(centreX, world.floor.y, centreZ);
    } else {
      scene.remove(overviewWalls.get(floor));
      for (const [object, visible] of hiddenForOverview) object.visible = visible;
      hiddenForOverview.clear();
      if (stream) { stream.resources.release(overviewWalls.get(floor)); overviewWalls.delete(floor); }
    }
    scene.background = active ? overviewBackground : walkthroughBackground;
    ui.overview(active ? floor : null);
    if (!active && stream) stream.select(floor, player.position);
  }
  let doorMode = 'auto';
  try {
    if (localStorage.getItem(doorPreference) === 'manual') doorMode = 'manual';
  } catch { /* The setting still works for this visit in a restricted file preview. */ }
  const sound = audioSetup();
  const player = new Player(camera, surface, () => !traveling && !overview && !transition && !ui.modalOpen());
  const lifts = createElevators(scene, [...built, basement], text => ui.toast(text));
  const stream = streaming ? new DetailStream(built, { mobile: coarsePointer, scene }) : null;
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
      if (traveling || transition) { ui.toast('正在前往目的地，请稍候'); return false; }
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
    toggleOverview() {
      if (transition) return;
      if (!stream || overview) { setOverview(!overview); return; }
      return withTransition(async () => {
        await stream.prepare(floor, player.position, { overview: true });
        setOverview(true);
      });
    },
    ride(car, id) {
      if (traveling || lifts.inside(floor, player.position) !== car) return false;
      if (!car.request(id, id !== floor)) return false;
      if (id === floor) { ui.toast(`已在 ${floorLabel(floor)}，电梯开门`); return true; }
      traveling = car;
      player.resetInput();
      ui.toast(`电梯 ${car.id} · 前往 ${floorLabel(id)}`);
      return true;
    },
    modal() { player.resetInput(); document.exitPointerLock?.(); },
    activate,
  });

  async function withTransition(action) {
    transition = true;
    player.resetInput();
    fade.classList.add('loading');
    fade.classList.remove('failed');
    const english = document.documentElement.lang === 'en';
    const message = document.getElementById('loadMessage'), retry = document.getElementById('retryLoad');
    message.textContent = english ? 'Loading rooms and furnishings…' : '正在加载房间与室内陈设…';
    retry.hidden = true;
    retry.onclick = () => withTransition(action);
    fade.setAttribute('aria-hidden', 'false');
    surface.setAttribute('aria-busy', 'true');
    // Give the opaque loading screen a paint before constructing the room.
    await nextFrame(); await nextFrame();
    try {
      const result = await action();
      if (result === false) throw new Error('目的地暂不可用');
      // Submit a frame with the new visible scene before revealing it.
      sky.update(0);
      if (overview) renderer.render(scene, overviewCamera);
      else lightingRenderer.draw();
      await nextFrame();
      transition = false;
      fade.classList.remove('loading');
      fade.setAttribute('aria-hidden', 'true');
      surface.removeAttribute('aria-busy');
      retry.onclick = null;
      return result;
    } catch (error) {
      console.error(error);
      fade.classList.add('failed');
      message.textContent = english ? 'This area could not load. Please retry.' : '该区域加载未完成，请重试。';
      retry.textContent = english ? 'Retry loading' : '重试加载';
      retry.hidden = false;
      // Keep the incomplete scene covered and movement paused until a retry
      // succeeds; a failed load must never reveal an empty room.
      return false;
    } finally { clock.getDelta(); }
  }

  async function visit(id, viewpoint) {
    return withTransition(async () => {
      setOverview(false);
      await stream.prepare(id, viewpoint);
      const state = worldAt(id);
      const at = state.collision.closest(viewpoint.x, viewpoint.z, 2.3);
      if (!at) throw new Error('该观察点暂不可站立');
      floor = id; target = null;
      player.moveTo(...at, viewpoint.y ?? outdoorHeight(state.floor, ...at) ?? LEVELS[id], viewpoint.lookX, viewpoint.lookZ, viewpoint.pitch);
      start();
      return true;
    });
  }

  function flash() {
    fade.classList.add('flash');
    window.setTimeout(() => fade.classList.remove('flash'), 265);
  }

  function activate(item) {
    if (!item || traveling || overview || ui.modalOpen()) return;
    if (item.type === 'lift') {
      const car = item.car;
      if (car.request(floor)) {
        ui.toast(car.floor === floor ? `${car.id} 开门，走入轿厢后按 E 选层` : `${car.id} 正在前往 ${floorLabel(floor)}`);
        sound('bell');
      } else ui.toast(`${car.id} 正在运行`);
    } else if (item.type === 'panel') ui.elevator(item.car);
    else if (item.type === 'exhibit') ui.examine(item);
    else if (item.type === 'roomControl') {
      const message = item.activate(); if (message) ui.toast(message);
    } else if (item.type === 'footSwitch' || doorMode === 'manual') item.activate();
  }

  function start() {
    if (player.playing) return;
    player.playing = true;
    ui.start();
  }

  document.addEventListener('keydown', event => {
    if (event.repeat || !player.playing) return;
    const code = keyCode(event);
    if (code === 'Escape' && overview && !ui.modalOpen()) setOverview(false);
    if (code === 'KeyM') {
      if (document.getElementById('guide').open) ui.closeGuide();
      else if (!ui.modalOpen()) ui.guide(floor);
    }
    if (code === 'KeyE') activate(target);
  });
  surface.addEventListener('click', event => {
    if (event.button === 0 && !player.didDrag && target) activate(target);
  });
  for (const button of document.querySelectorAll('[data-move]')) {
    player.bindMoveButton(button);
  }

  function nearestAction(world) {
    const p = player.position;
    if (Math.abs(p.y - world.floor.y) > .35) return null;
    const car = lifts.inside(floor, p);
    if (car) return { type: 'panel', car, label: `${car.id} · 选择楼层` };
    const frontX = -Math.sin(player.yaw), frontZ = -Math.cos(player.yaw);
    let best = null, score = Infinity;
    for (const item of [...world.doorControls, ...world.doors, ...world.exhibits, ...lifts.lobbyTargets]) {
      if (item.type === 'lift' && !item.car.canRide(floor)) continue;
      if (item.type === 'door' && (doorMode === 'auto' || item.open > .42 || item.target)) continue;
      if (item.type === 'footSwitch' && (item.door.open > .42 || item.door.target)) continue;
      const dx = item.x - p.x, dz = item.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d >= item.range) continue;
      const alignment = (dx * frontX + dz * frontZ) / Math.max(d, .001);
      if (alignment < (d > .85 ? .49 : -.12)) continue;
      if (item.canReach && !item.canReach(p)) continue;
      const rank = d + (1 - alignment) * .64 + (item.type === 'door' ? .08 : 0);
      if (rank < score) { score = rank; best = item; }
    }
    return best;
  }

  function arrive(car) {
    floor = car.floor;
    player.position.y = LEVELS[floor];
    traveling = null;
    sound('bell');
    ui.toast(`已到达 ${floorLabel(floor)} · ${worldAt(floor).floor.title}`);
  }

  function resize() {
    const width = Math.round(window.visualViewport?.width || window.innerWidth);
    const height = Math.round(window.visualViewport?.height || window.innerHeight);
    renderer.setSize(width, height, false);
    lightingRenderer.resize();
    camera.aspect = width / height;
    camera.fov = coarsePointer
      ? width < height ? 78 : camera.aspect > 1.75 ? 64 : 67
      : camera.aspect < .92 ? 73 : 63;
    camera.updateProjectionMatrix();
    const overviewHeight = Math.max(MAP_VIEW[3] + 4, (MAP_VIEW[2] + 4) / camera.aspect);
    const overviewWidth = overviewHeight * camera.aspect;
    overviewCamera.left = -overviewWidth / 2;
    overviewCamera.right = overviewWidth / 2;
    overviewCamera.top = overviewHeight / 2;
    overviewCamera.bottom = -overviewHeight / 2;
    overviewCamera.updateProjectionMatrix();
    ui.resize();
  }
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
  let statusTime = 0, streamTime = 0;

  function render() {
    requestAnimationFrame(render);
    if (document.hidden) { clock.getDelta(); return; }
    const dt = Math.min(.085, clock.getDelta());
    if (overview) {
      renderer.setRenderTarget(null);
      renderer.render(scene, overviewCamera);
      return;
    }
    updateSignAnimations(dt);
    const p = player.position;
    if (stream && !transition) {
      streamTime -= dt;
      if (streamTime <= 0) {
        streamTime = .2;
        const lower = THREE.MathUtils.clamp(Math.floor(p.y / STOREY) + 1, 1, 3);
        const upper = THREE.MathUtils.clamp(Math.ceil(p.y / STOREY) + 1, 1, 3);
        const adjacent = floor !== 0 && staircases.at(p.x, p.z) ? lower === upper
          ? floor < built.length ? floor + 1 : floor - 1
          : floor === lower ? upper : lower : null;
        stream.select(traveling?.stop ?? floor, p, { adjacent });
      }
      const prepareCurrent = () => stream.prepare(floor, { x: p.x, z: p.z }, { adjacent: stream.selection?.adjacent });
      try { stream.step(); }
      catch (error) { console.error(error); void withTransition(prepareCurrent); }
      if (!transition && player.playing && !traveling && !stream.nearReady(floor, p)) void withTransition(prepareCurrent);
    }
    lifts.update(dt, floor, p, arrive);
    const world = worldAt(floor);
    updateEquipmentRooms(world, clock.elapsedTime);
    if (traveling) p.y = traveling.y;
    for (const entry of built) {
      const observer = player.playing && !traveling && entry === world && Math.abs(p.y - entry.floor.y) < .35 ? p : null;
      for (const door of entry.doors) door.update(dt, observer, doorMode);
    }
    if (!transition && (!stream || traveling || stream.nearReady(floor, p)))
      foot += player.update(dt, staircases.navigation(world, p), traveling);
    if (!traveling && floor !== 0 && staircases.at(p.x, p.z)) floor = THREE.MathUtils.clamp(Math.round(p.y / STOREY) + 1, 1, 3);
    if (foot > .74) { sound('step'); foot %= .74; }
    if (player.playing && !traveling && !ui.modalOpen()) target = nearestAction(world);
    else target = null;

    statusTime -= dt;
    if (statusTime <= 0) {
      statusTime = .105;
      if (player.playing) {
        const car = traveling || lifts.inside(floor, p);
        const info = currentRoom(world.floor, p.x, p.z);
        if (['resus', 'ecg', 'or', 'dsa'].includes(info.kind)) updateBedsideDisplay(clock.elapsedTime);
        if (floor === 2) {
          updateOperatingRoom(world, clock.elapsedTime);
          updateDsa(world, clock.elapsedTime);
        }
        const wing = car ? `${car.id} · ${car.name}` : department(world.floor, info, p.x, p.z);
        const stair = floor !== 0 && staircases.at(p.x, p.z);
        const reserved = stair && (p.y < -.2 || p.y > 9.2);
        const level = reserved ? { ...world.floor, id: p.y < 0 ? 0 : 4, y: p.y < 0 ? -4.5 : 13.5 } : world.floor;
        const stairRange = stair && `楼梯 · ${floorLabel(stair.firstFloor ?? 0)}–4F`;
        ui.location(level, stair ? `${stair.id} · 楼梯间` : wing,
          traveling ? `前往 ${floorLabel(traveling.stop)}` : car ? '电梯轿厢' : stair ? reserved ? '预留楼梯间 · 外门锁定' : stairRange : info.name, p, player.yaw);
        ui.prompt(target);
      }
      const close = world.lights.map(([x, y, z]) => [x, y, z, (p.x - x) ** 2 + (p.z - z) ** 2]).sort((a, b) => a[3] - b[3]);
      localLights.forEach((light, index) => {
        const spot = close[index];
        if (!spot || traveling || spot[3] > 34) { light.intensity = 0; return; }
        const [x, y, z] = spot;
        light.position.set(x, y + LEVELS[floor], z);
        light.intensity = 7.5;
      });
      // The cabin contains its own enclosure while moving; leave the building
      // stacked during the walkthrough so daylight and the light well read correctly.
      built.forEach((entry, i) => { entry.group.visible = !traveling || i === floor - 1 || i === traveling.stop - 1; });
    }
    sky.update(dt);
    lightingRenderer.draw();
  }

  surface.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    ui.toast('图形设备暂不可用，请重新载入本页');
  });
  render();
  ui.ready();
  if (import.meta.env.DEV) window.__hospital = {
    built, basement, player, scene, camera, renderer, lifts, staircases, ui, sky, facade, stream,
    go(id, x, z, lookX, lookZ, y = LEVELS[id], pitch = .018) {
      if (stream) return visit(id, { x, z, lookX, lookZ, pitch, y });
      setOverview(false); floor = id; traveling = null; player.moveTo(x, z, y, lookX, lookZ, pitch); start();
    },
  };
}

requestAnimationFrame(() => window.setTimeout(() => {
  run().catch(error => {
    console.error(error);
    document.getElementById('coverHint').textContent = '场景未能初始化；请使用带硬件加速的 Chrome、Edge 或 Safari 打开。';
    document.getElementById('enter').textContent = '三维场景暂不可用';
  });
}, 35));
