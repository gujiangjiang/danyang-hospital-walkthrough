import assert from 'node:assert/strict';
import { mock } from 'node:test';
import * as THREE from 'three';
import { createServer } from 'vite';

class Surface extends EventTarget {
  captures = new Set();
  dataset = {};
  closest() { return null; }
  setPointerCapture(id) { this.captures.add(id); }
  hasPointerCapture(id) { return this.captures.has(id); }
  releasePointerCapture(id) {
    this.captures.delete(id);
    emit(this, 'lostpointercapture', { pointerId: id });
  }
}
function emit(target, name, values = {}) {
  const event = Object.assign(new Event(name, { cancelable: true }), values);
  target.dispatchEvent(event);
  return event;
}
globalThis.window = new Surface();
window.matchMedia = () => ({ matches: false });
globalThis.document = new Surface();
document.visibilityState = 'visible';
document.pointerLockElement = null;
let lockRequests = 0;
const canvas = new Surface();
canvas.requestPointerLock = () => { lockRequests++; };
document.exitPointerLock = () => { document.pointerLockElement = null; };
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const { Player, keyCode } = await server.ssrLoadModule('/src/interaction/navigation/player.js');
  let now = 0;
  mock.method(performance, 'now', () => now);
  let modal = false;
  const player = new Player(new THREE.PerspectiveCamera(), canvas, () => !modal);
  player.playing = true;
  const step = frozen => player.update(.05, { clear: () => true }, frozen);
  const key = (type, code, values = {}) => emit(window, type, { code, key: code, shiftKey: false, ...values });
  const pointer = (type, values = {}) => emit(canvas, type, {
    pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1, clientX: 100, clientY: 100, ...values,
  });
  const reset = () => player.moveTo(0, 0, 0, 0, -1);
  const pose = () => ({ x: player.position.x, z: player.position.z, yaw: player.yaw });
  const stoppedAfter = message => {
    const before = pose(); step();
    assert.deepEqual(pose(), before, message);
  };

  for (const [code, axis, direction] of [
    ['KeyW', 'z', -1], ['KeyS', 'z', 1], ['KeyA', 'x', -1], ['KeyD', 'x', 1],
    ['ArrowUp', 'z', -1], ['ArrowDown', 'z', 1], ['ArrowLeft', 'yaw', 1], ['ArrowRight', 'yaw', -1],
  ]) {
    reset(); key('keydown', code); step();
    assert.ok(pose()[axis] * direction > 0, `${code} must move or turn in the correct direction`);
    key('keyup', code); stoppedAfter(`${code} release must stop movement and turning`);
  }
  for (const code of ['KeyW', 'ArrowUp']) {
    for (const releaseShiftFirst of [true, false]) {
      reset(); key('keydown', 'ShiftLeft', { shiftKey: true });
      key('keydown', code, { shiftKey: true });
      for (let i = 0; i < 12; i++) step();
      assert.ok(player.speed > 3, `Shift+${code} must run while held`);
      if (releaseShiftFirst) {
        key('keyup', 'ShiftLeft');
        const running = pose();
        for (let i = 0; i < 12; i++) step();
        assert.ok(player.speed < 1.95 && pose().z < running.z, 'Shift release must return to walking');
        key('keyup', code);
      } else {
        key('keyup', code, { shiftKey: true });
      }
      stoppedAfter(`Releasing ${code} must stop regardless of the Shift release order`);
      key('keyup', 'ShiftLeft');
    }
  }
  reset(); key('keydown', 'ShiftLeft', { shiftKey: true });
  key('keydown', 'ShiftRight', { shiftKey: true }); key('keydown', 'KeyW', { shiftKey: true });
  key('keyup', 'ShiftLeft', { shiftKey: true });
  for (let i = 0; i < 12; i++) step();
  assert.ok(player.speed > 3, 'Releasing one Shift must preserve the other held Shift');
  key('keyup', 'KeyW', { shiftKey: true }); stoppedAfter('Two Shift keys must not latch movement');

  for (const code of ['KeyW', 'ArrowUp', 'ArrowLeft']) {
    reset(); key('keydown', code, { shiftKey: true }); step();
    now += 2000;
    stoppedAfter('A missing initial keyup must expire even with Shift held');
    key('keydown', code, { shiftKey: true, repeat: true });
    stoppedAfter('A late repeat must not restart an expired direction');
    key('keyup', code);
    const expired = pose();
    key('keydown', code); step();
    assert.notDeepEqual(pose(), expired, 'A fresh press must recover after expiry');
  }
  reset(); key('keydown', 'KeyW', { shiftKey: true }); key('keydown', 'KeyD', { shiftKey: true });
  for (let i = 0; i < 20; i++) {
    const before = pose();
    now += 120; key('keydown', 'KeyD', { shiftKey: true, repeat: true }); step();
    assert.ok(player.position.x > before.x && player.position.z < before.z,
      'Both held directions must keep moving when only the latest key repeats');
  }
  assert.ok(player.position.x > 0 && player.position.z < 0 && player.speed > 3,
    'One repeating key must sustain a held diagonal sprint');
  now += 1000; stoppedAfter('Losing keyup after repeated input must stop the entire combination');
  key('keydown', 'KeyD', { shiftKey: true, repeat: true });
  stoppedAfter('Late repeats must not revive a stopped combination');

  for (const [first, second, axis, direction] of [
    ['KeyW', 'ArrowDown', 'z', 1], ['ArrowUp', 'KeyS', 'z', 1],
    ['KeyA', 'KeyD', 'x', 1], ['ArrowLeft', 'ArrowRight', 'yaw', -1],
  ]) {
    reset(); key('keydown', first, { shiftKey: true }); step();
    const before = pose(); key('keydown', second, { shiftKey: true }); step();
    assert.ok((pose()[axis] - before[axis]) * direction > 0, 'A new opposite direction must take effect immediately');
    key('keyup', second, { shiftKey: true });
    key('keydown', first, { shiftKey: true, repeat: true });
    stoppedAfter('Releasing a replacement direction must not revive the stale input');
  }
  reset();

  key('keydown', 'KeyW'); step();
  assert.ok(player.position.z < 0, 'W must move forward');
  key('keyup', 'KeyW');
  const stopped = player.position.clone(); step();
  assert.ok(player.position.equals(stopped), 'Releasing W must stop movement');
  key('keydown', 'KeyS'); step();
  assert.ok(player.position.z > stopped.z, 'S must move backward after W');
  reset(); key('keydown', 'ArrowDown'); step();
  assert.ok(player.position.z > 0, 'ArrowDown must move backward');
  for (const event of ['blur', 'pagehide']) {
    reset(); key('keydown', 'KeyW'); emit(window, event); step();
    assert.equal(player.position.z, 0, `${event} must clear held keys`);
  }
  reset(); key('keydown', 'KeyW'); document.visibilityState = 'hidden';
  emit(document, 'visibilitychange'); document.visibilityState = 'visible'; step();
  assert.equal(player.position.z, 0, 'A hidden tab must not retain movement');
  key('keydown', 'KeyW'); modal = true; step(); modal = false; step();
  assert.equal(player.position.z, 0, 'Closing a modal must not resume an old key');
  key('keydown', 'KeyW'); step(true); step();
  assert.equal(player.position.z, 0, 'A lift ride must not retain movement');

  key('keydown', 'KeyW');
  assert.equal(key('keydown', 'KeyW', { key: 'Process', keyCode: 229 }).defaultPrevented, false);
  step();
  assert.equal(player.position.z, 0, 'An IME key must clear rather than latch movement');
  key('keydown', 'KeyW'); emit(window, 'compositionstart'); step();
  assert.equal(player.position.z, 0, 'Starting text composition must clear movement');
  key('keydown', 'KeyW');
  assert.equal(key('keydown', 'ArrowLeft', { altKey: true }).defaultPrevented, false);
  step();
  assert.equal(player.position.z, 0, 'A browser shortcut must not leave movement behind');

  const button = new Surface(); button.dataset.move = 'KeyW'; player.bindMoveButton(button);
  emit(button, 'pointerdown', { pointerId: 7, button: 0 });
  key('keydown', 'KeyW'); key('keyup', 'KeyW'); step();
  assert.ok(player.position.z < 0, 'Keyboard release must not cancel a held touch button');
  emit(window, 'pointercancel', { pointerId: 7 });
  const touchStop = player.position.clone(); step();
  assert.ok(player.position.equals(touchStop), 'Touch cancellation must stop movement');
  emit(button, 'pointerdown', { pointerId: 8, button: 0 }); emit(window, 'blur');
  assert.equal(player.pointerKeys.size, 0, 'Blur must clear touch movement');
  assert.equal(button.captures.size, 0, 'Blur must release touch capture');
  emit(button, 'pointerdown', { pointerId: 9, button: 0 });
  emit(button, 'lostpointercapture', { pointerId: 9 });
  assert.equal(player.pointerKeys.size, 0, 'Losing button capture must clear movement');
  emit(button, 'pointerdown', { pointerId: 10, button: 0 });
  key('keydown', 'KeyW', { shiftKey: true });
  assert.equal(key('keydown', 'Escape').defaultPrevented, false, 'Escape must keep its native dialog action');
  step();
  assert.ok(player.position.equals(touchStop), 'Escape must clear keyboard and pointer movement together');

  const backButton = new Surface(); backButton.dataset.move = 'KeyS'; player.bindMoveButton(backButton);
  reset(); emit(button, 'pointerdown', { pointerId: 11, button: 0 });
  key('keydown', 'ArrowDown'); step();
  assert.ok(player.position.z > 0, 'Keyboard reverse must override a stale forward button');
  key('keyup', 'ArrowDown'); stoppedAfter('A superseded button must not resume on keyboard release');
  reset(); key('keydown', 'ArrowUp');
  emit(backButton, 'pointerdown', { pointerId: 12, button: 0 }); step();
  assert.ok(player.position.z > 0, 'A reverse button must override a stale keyboard direction');
  emit(window, 'pointerup', { pointerId: 12 });
  key('keydown', 'ArrowUp', { repeat: true }); stoppedAfter('A superseded keyboard direction must not resume');
  reset(); emit(button, 'pointerdown', { pointerId: 13, button: 0 });
  emit(backButton, 'pointerdown', { pointerId: 14, button: 0 }); step();
  assert.ok(player.position.z > 0, 'The latest opposing touch button must take effect');
  emit(window, 'pointerup', { pointerId: 14 }); stoppedAfter('An older opposing touch must not resume');
  emit(button, 'pointerdown', { pointerId: 15, button: 0 });
  emit(window, 'pointermove', { pointerId: 15, pointerType: 'mouse', buttons: 2 });
  stoppedAfter('Primary-button release must stop movement while the secondary button stays down');

  reset(); const yaw = player.yaw;
  pointer('pointermove', { buttons: 0, clientX: 200 });
  assert.equal(player.yaw, yaw, 'Hover must not turn the camera');
  pointer('pointerdown'); pointer('pointermove', { clientX: 130 });
  assert.notEqual(player.yaw, yaw, 'Holding left mouse must turn the camera');
  const dragged = player.yaw;
  pointer('pointermove', { pointerId: 2, clientX: 170 });
  assert.equal(player.yaw, dragged, 'Another pointer must not affect the active drag');
  pointer('pointerup', { buttons: 0 }); pointer('pointermove', { buttons: 0, clientX: 190 });
  assert.equal(player.yaw, dragged, 'Mouse release must end camera motion');
  pointer('pointerdown'); pointer('pointermove', { buttons: 0, clientX: 220 });
  assert.equal(player.drag, null, 'Missing pointerup must recover from buttons=0');
  assert.equal(player.yaw, dragged, 'A stale drag must not move the camera');
  for (const type of ['pointercancel', 'lostpointercapture']) {
    pointer('pointerdown'); pointer(type);
    assert.equal(player.drag, null, `${type} must end dragging`);
  }
  pointer('pointerdown', { button: 2, buttons: 2 });
  assert.equal(player.drag, null, 'Right mouse must not capture the view');
  assert.equal(lockRequests, 0, 'Drag-to-look must never request pointer lock');
  assert.equal(keyCode({ code: 'Unidentified', key: 's' }), 'KeyS');
  document.querySelectorAll = () => [];
  const { bindWalkthroughControls } = await server.ssrLoadModule('/src/interaction/input/walkthrough-bindings.js');
  const activated = [];
  let target = { type: 'roomControl', label: '拉合围帘' };
  bindWalkthroughControls({ surface: canvas, player, closeOverview() {}, toggleMap() {},
    activate: action => activated.push(action), getTarget: () => target });
  reset();
  for (const type of ['roomControl', 'door', 'lift', 'exhibit']) {
    target = { type, label: type };
    emit(canvas, 'click', { button: 0 });
    emit(canvas, 'click', { button: 2 });
    assert.equal(activated.length, 0, 'Scene clicks outside the prompt must never activate its target');
  }
  target = { type: 'roomControl', label: '拉合围帘' };
  emit(document, 'keydown', { code: 'KeyE', key: 'e' });
  assert.deepEqual(activated, [target], 'E must activate the current prompt once');
  emit(document, 'keydown', { code: 'KeyE', key: 'e', repeat: true });
  assert.equal(activated.length, 1, 'Holding E must not toggle the curtain repeatedly');
  player.playing = false;
  emit(document, 'keydown', { code: 'KeyE', key: 'e' });
  assert.equal(activated.length, 1, 'E must not activate before walkthrough starts');
  console.log('八向输入、Shift释放顺序、漏松键超时、持续组合键、跨来源反向切换、失焦/隐藏/弹窗/乘梯释放、输入法与快捷键、Esc、触屏、鼠标拖拽及按钮外点击不触发检查通过。');
} finally {
  mock.restoreAll();
  await server.close();
  delete globalThis.window;
  delete globalThis.document;
}
