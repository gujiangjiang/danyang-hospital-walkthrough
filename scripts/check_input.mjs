import assert from 'node:assert/strict';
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
  const { Player, keyCode } = await server.ssrLoadModule('/src/player.js');
  let modal = false;
  const player = new Player(new THREE.PerspectiveCamera(), canvas, () => !modal);
  player.playing = true;
  const step = frozen => player.update(.05, { clear: () => true }, frozen);
  const key = (type, code) => emit(window, type, { code, key: code });
  const pointer = (type, values = {}) => emit(canvas, type, {
    pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1, clientX: 100, clientY: 100, ...values,
  });
  const reset = () => player.moveTo(0, 0, 0, 0, -1);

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

  const button = new Surface(); button.dataset.move = 'KeyW'; player.bindMoveButton(button);
  emit(button, 'pointerdown', { pointerId: 7, button: 0 });
  key('keydown', 'KeyW'); key('keyup', 'KeyW'); step();
  assert.ok(player.position.z < 0, 'Keyboard release must not cancel a held touch button');
  emit(button, 'pointercancel', { pointerId: 7 });
  const touchStop = player.position.clone(); step();
  assert.ok(player.position.equals(touchStop), 'Touch cancellation must stop movement');
  emit(button, 'pointerdown', { pointerId: 8, button: 0 }); emit(window, 'blur');
  assert.equal(player.pointerKeys.size, 0, 'Blur must clear touch movement');
  assert.equal(button.captures.size, 0, 'Blur must release touch capture');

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
  console.log('键盘前进/后退、松键停止、失焦/隐藏/弹窗/乘梯释放、多源按键、触屏取消及鼠标拖拽回归检查通过。');
} finally {
  await server.close();
  delete globalThis.window;
  delete globalThis.document;
}
