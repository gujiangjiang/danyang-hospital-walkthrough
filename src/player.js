import * as THREE from 'three';
import { EYE } from './plan.js';

const LOOK_SCALE = .00217;
const forward = new Set(['KeyW', 'ArrowUp']);
const backward = new Set(['KeyS', 'ArrowDown']);

export function keyCode(event) {
  if (event.code) return event.code;
  if (/^[a-z]$/i.test(event.key)) return `Key${event.key.toUpperCase()}`;
  return event.key === 'Shift' ? 'ShiftLeft' : event.key;
}

export class Player {
  constructor(camera, canvas, onLock, canMove) {
    this.camera = camera;
    this.canvas = canvas;
    this.canMove = canMove;
    this.position = new THREE.Vector3();
    this.keys = new Set();
    this.yaw = this.pitch = this.walk = this.speed = this.bob = 0;
    this.coarsePointer = window.matchMedia('(pointer: coarse)').matches;
    this.playing = false;
    this.camera.rotation.order = 'YXZ';

    window.addEventListener('keydown', e => {
      if (!this.playing || !canMove() || e.target.matches?.('input, textarea, select')) return;
      const code = keyCode(e);
      if (forward.has(code) || backward.has(code) || code.startsWith('Arrow')) e.preventDefault();
      this.keys.add(code);
    });
    window.addEventListener('keyup', e => this.keys.delete(keyCode(e)));
    window.addEventListener('blur', () => this.keys.clear());
    document.addEventListener('pointerlockchange', () => {
      this.drag = null;
      onLock(document.pointerLockElement === canvas);
    });
    document.addEventListener('mousemove', e => {
      if (this.playing && canMove() && document.pointerLockElement === canvas) this.look(e.movementX, e.movementY);
    });
    canvas.addEventListener('pointerdown', e => {
      if (!this.playing || !canMove() || document.pointerLockElement === canvas) return;
      if (e.button !== 0) return;
      this.drag = [e.clientX, e.clientY];
      canvas.setPointerCapture(e.pointerId);
      if (e.pointerType === 'mouse') this.capture();
    });
    canvas.addEventListener('pointermove', e => {
      if (!this.drag || !canMove()) return;
      const sensitivity = this.coarsePointer ? 1.72 : 1.32;
      this.look((e.clientX - this.drag[0]) * sensitivity, (e.clientY - this.drag[1]) * sensitivity);
      this.drag = [e.clientX, e.clientY];
    });
    canvas.addEventListener('pointerup', () => { this.drag = null; });
    canvas.addEventListener('pointercancel', () => { this.drag = null; });
  }

  capture() {
    if (document.pointerLockElement !== this.canvas) {
      try { this.canvas.requestPointerLock?.()?.catch(() => {}); } catch { /* Drag-to-look stays available. */ }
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
    this.keys.clear();
    this.syncCamera();
  }

  syncCamera() {
    const bump = Math.sin(this.walk) * this.bob;
    this.camera.position.set(this.position.x, this.position.y + EYE + bump, this.position.z);
    this.camera.rotation.set(this.pitch, this.yaw, bump * .15, 'YXZ');
  }

  update(dt, collision, frozen) {
    const keys = this.keys;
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
