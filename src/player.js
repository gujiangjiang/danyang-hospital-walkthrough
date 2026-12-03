import * as THREE from 'three';
import { EYE } from './plan.js';

const LOOK_SCALE = .00217;
const forward = new Set(['KeyW', 'ArrowUp']);
const backward = new Set(['KeyS', 'ArrowDown']);
const movement = new Set([...forward, ...backward, 'KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);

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
    this.pointerKeys = new Map();
    this.drag = null;
    this.didDrag = false;
    this.yaw = this.pitch = this.walk = this.speed = this.bob = 0;
    this.coarsePointer = window.matchMedia('(pointer: coarse)').matches;
    this.playing = false;
    this.camera.rotation.order = 'YXZ';

    window.addEventListener('keydown', e => {
      if (!this.playing || !canMove() || e.ctrlKey || e.metaKey || e.altKey
        || e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      const code = keyCode(e);
      if (!movement.has(code) || (e.repeat && !this.keys.has(code))) return;
      e.preventDefault();
      this.keys.add(code);
    });
    window.addEventListener('keyup', e => this.keys.delete(keyCode(e)));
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

  releaseLook() {
    const id = this.drag?.id;
    this.drag = null;
    if (id !== undefined && this.canvas.hasPointerCapture(id)) this.canvas.releasePointerCapture(id);
  }

  resetInput() {
    this.keys.clear();
    const held = [...this.pointerKeys.entries()];
    this.pointerKeys.clear();
    for (const [id, { button }] of held) {
      if (button.hasPointerCapture(id)) button.releasePointerCapture(id);
    }
    this.releaseLook();
    this.speed = 0;
  }

  bindMoveButton(button) {
    button.addEventListener('pointerdown', e => {
      if (!this.playing || !this.canMove() || e.button !== 0) return;
      e.preventDefault();
      this.pointerKeys.set(e.pointerId, { button, code: button.dataset.move });
      button.setPointerCapture(e.pointerId);
    });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(event, e => {
        this.pointerKeys.delete(e.pointerId);
        if (button.hasPointerCapture(e.pointerId)) button.releasePointerCapture(e.pointerId);
      });
    }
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
    if (!this.playing || !this.canMove() || frozen) this.resetInput();
    const keys = new Set([...this.keys, ...[...this.pointerKeys.values()].map(value => value.code)]);
    if (this.playing && this.canMove()) {
      const turn = Number(keys.has('ArrowLeft')) - Number(keys.has('ArrowRight'));
      this.yaw += turn * dt * 1.65;
    }
    const active = this.playing && this.canMove() && !frozen;
    const has = pattern => [...pattern].some(key => keys.has(key));
    const z = active ? Number(has(forward)) - Number(has(backward)) : 0;
    const x = active ? Number(keys.has('KeyD')) - Number(keys.has('KeyA')) : 0;
    const length = Math.hypot(x, z);
    this.speed = THREE.MathUtils.damp(this.speed, length ? (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 3.43 : 1.72) : 0, 12.0, dt);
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
