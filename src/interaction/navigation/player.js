import * as THREE from 'three';
import { EYE } from '../../data/floor-levels.js';

const LOOK_SCALE = .00217;
const FIRST_REPEAT_GRACE_MS = 1600;
const REPEAT_GRACE_MS = 600;
const forward = new Set(['KeyW', 'ArrowUp']);
const backward = new Set(['KeyS', 'ArrowDown']);
const opposites = new Map([
  ['KeyW', backward], ['ArrowUp', backward], ['KeyS', forward], ['ArrowDown', forward],
  ['KeyA', ['KeyD']], ['KeyD', ['KeyA']],
  ['ArrowLeft', ['ArrowRight']], ['ArrowRight', ['ArrowLeft']],
]);

export function keyCode(event) {
  if (event.code && event.code !== 'Unidentified') return event.code;
  if (/^[a-z]$/i.test(event.key)) return `Key${event.key.toUpperCase()}`;
  return event.key === 'Shift' ? 'ShiftLeft' : event.key;
}

export class Player {
  constructor(camera, canvas, canMove) {
    this.camera = camera;
    this.canvas = canvas;
    this.canMove = canMove;
    this.position = new THREE.Vector3();
    this.keys = new Set();
    this.keyDeadline = 0;
    this.sprinting = false;
    this.pointerKeys = new Map();
    this.drag = null;
    this.didDrag = false;
    this.yaw = this.pitch = this.walk = this.speed = this.bob = 0;
    this.coarsePointer = window.matchMedia('(pointer: coarse)').matches;
    this.playing = false;
    this.camera.rotation.order = 'YXZ';

    window.addEventListener('keydown', e => {
      const code = keyCode(e);
      if (code === 'Escape') {
        this.resetInput();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.key === 'Process' || e.keyCode === 229
        || e.target.isContentEditable || e.target.closest?.('input, textarea, select')) {
        this.keys.clear();
        this.sprinting = false;
        return;
      }
      if (!this.playing || !canMove()) return;
      this.sprinting = e.shiftKey;
      const opposed = opposites.get(code);
      if (!opposed) return;
      e.preventDefault();
      const now = performance.now();
      this.expireKeys(now);
      if (e.repeat) {
        if (!this.keys.has(code)) return;
      } else {
        // A deliberate change of direction supersedes a missed release.
        this.replaceDirection(code);
      }
      this.keys.add(code);
      this.keyDeadline = now + (e.repeat ? REPEAT_GRACE_MS : FIRST_REPEAT_GRACE_MS);
    }, true);
    window.addEventListener('keyup', e => {
      this.keys.delete(keyCode(e));
      this.sprinting = e.shiftKey;
    }, true);
    window.addEventListener('compositionstart', () => this.resetInput(), true);
    window.addEventListener('blur', () => this.resetInput());
    window.addEventListener('pagehide', () => this.resetInput());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') this.resetInput();
    });
    document.addEventListener('pointerlockchange', () => {
      // Drag-to-look never needs pointer lock. Release a legacy/pending lock
      // instead of letting a late Chrome lock request capture free movement.
      this.resetInput();
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
    });
    const releaseMoveButton = e => this.releaseMoveButton(e.pointerId);
    window.addEventListener('pointerup', releaseMoveButton, true);
    window.addEventListener('pointercancel', releaseMoveButton, true);
    window.addEventListener('pointermove', e => {
      if (!this.pointerKeys.has(e.pointerId)) return;
      this.sprinting = e.shiftKey;
      // Chrome reports primary-button release as pointermove if another button is still down.
      if (e.pointerType !== 'touch' && !(e.buttons & 1)) releaseMoveButton(e);
    }, true);
    canvas.addEventListener('pointerdown', e => {
      if (!this.playing || !canMove() || e.button !== 0 || this.drag) return;
      e.preventDefault();
      this.didDrag = false;
      this.drag = { id: e.pointerId, type: e.pointerType, x: e.clientX, y: e.clientY, distance: 0 };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      const drag = this.drag;
      if (!drag || drag.id !== e.pointerId) return;
      // Chrome may miss pointerup when an OS menu or another window opens.
      // The current buttons bitmask is authoritative for a mouse pointer.
      if (!this.playing || !canMove() || (drag.type === 'mouse' && !(e.buttons & 1))) {
        this.releaseLook();
        return;
      }
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      const sensitivity = this.coarsePointer ? 1.72 : 1.32;
      this.look(dx * sensitivity, dy * sensitivity);
      drag.distance += Math.hypot(dx, dy);
      this.didDrag ||= drag.distance > 5;
      drag.x = e.clientX; drag.y = e.clientY;
    });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      canvas.addEventListener(event, e => {
        if (this.drag?.id === e.pointerId) this.releaseLook();
      });
    }
  }

  expireKeys(now) {
    // Only one of several held keys may auto-repeat. Their shared deadline
    // preserves combinations while bounding movement if Chrome misses a keyup.
    if (now >= this.keyDeadline) this.keys.clear();
  }

  replaceDirection(code) {
    // Keyboard and on-screen controls must agree on the latest direction,
    // including when the opposite source has lost its release event.
    for (const opposite of opposites.get(code) || []) {
      this.keys.delete(opposite);
      for (const [id, held] of this.pointerKeys) {
        if (held.code === opposite) this.releaseMoveButton(id);
      }
    }
  }

  releaseLook() {
    const id = this.drag?.id;
    this.drag = null;
    if (id !== undefined && this.canvas.hasPointerCapture(id)) this.canvas.releasePointerCapture(id);
  }

  resetInput() {
    this.keys.clear();
    this.keyDeadline = 0;
    this.sprinting = false;
    for (const id of this.pointerKeys.keys()) this.releaseMoveButton(id);
    this.releaseLook();
    this.speed = 0;
  }

  releaseMoveButton(id) {
    const held = this.pointerKeys.get(id);
    if (!held) return;
    this.pointerKeys.delete(id);
    if (held.button.hasPointerCapture(id)) held.button.releasePointerCapture(id);
  }

  bindMoveButton(button) {
    button.addEventListener('pointerdown', e => {
      if (!this.playing || !this.canMove() || e.button !== 0) return;
      e.preventDefault();
      this.replaceDirection(button.dataset.move);
      button.setPointerCapture(e.pointerId);
      this.pointerKeys.set(e.pointerId, { button, code: button.dataset.move });
      this.sprinting = e.shiftKey;
    });
    button.addEventListener('lostpointercapture', e => {
      if (this.pointerKeys.get(e.pointerId)?.button === button) this.releaseMoveButton(e.pointerId);
    });
  }

  look(dx, dy) {
    this.yaw -= dx * LOOK_SCALE;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * LOOK_SCALE, -1.38, 1.38);
  }

  moveTo(x, z, y, lookX, lookZ, pitch = .018) {
    this.position.set(x, y, z);
    this.yaw = Math.atan2(x - lookX, z - lookZ);
    this.pitch = pitch;
    this.speed = this.bob = 0;
    this.resetInput();
    this.syncCamera();
  }

  syncCamera() {
    const bump = Math.sin(this.walk) * this.bob;
    this.camera.position.set(this.position.x, this.position.y + EYE + bump, this.position.z);
    this.camera.rotation.set(this.pitch, this.yaw, bump * .15, 'YXZ');
  }

  update(dt, collision, frozen) {
    const active = this.playing && this.canMove() && !frozen;
    if (!active) this.resetInput();
    else if (this.keys.size) this.expireKeys(performance.now());
    const keys = new Set([...this.keys, ...[...this.pointerKeys.values()].map(value => value.code)]);
    if (active) {
      const turn = Number(keys.has('ArrowLeft')) - Number(keys.has('ArrowRight'));
      this.yaw += turn * dt * 1.65;
    }
    const has = pattern => [...pattern].some(key => keys.has(key));
    const z = active ? Number(has(forward)) - Number(has(backward)) : 0;
    const x = active ? Number(keys.has('KeyD')) - Number(keys.has('KeyA')) : 0;
    const length = Math.hypot(x, z);
    this.speed = THREE.MathUtils.damp(this.speed, length ? (this.sprinting ? 3.43 : 1.72) : 0, 12.0, dt);
    let distance = 0;
    if (length) {
      const dx = (Math.cos(this.yaw) * x - Math.sin(this.yaw) * z) / length;
      const dz = (-Math.sin(this.yaw) * x - Math.cos(this.yaw) * z) / length;
      const travel = this.speed * dt;
      const count = Math.max(1, Math.ceil(travel / .068));
      const p = this.position;
      const startX = p.x, startZ = p.z;
      for (let i = 0; i < count; i++) {
        const a = p.x + dx * travel / count, b = p.z + dz * travel / count;
        if (collision.clear(a, b)) {
          p.x = a;
          p.z = b;
        } else {
          if (collision.clear(a, p.z)) p.x = a;
          if (collision.clear(p.x, b)) p.z = b;
        }
        if (collision.height) p.y = collision.height(p.x, p.z);
      }
      distance = Math.hypot(p.x - startX, p.z - startZ);
      this.walk += distance * 7.7;
    }
    this.bob = THREE.MathUtils.damp(this.bob, distance > 0 ? .022 : 0, 11, dt);
    this.syncCamera();
    return distance;
  }
}
