import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { canvasTex } from '../../render/materials/canvas-texture.js';
import { finish } from '../../render/materials/finishes.js';
import { sign } from '../../models/signage/framed-sign.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { rectangle } from '../../scene/spatial/polygons.js';
import { drawIcon } from '../../ui/icons.js';
import { LIFT_STOPS } from '../../data/elevator-stops.js';
import { STOREY, floorElevation, floorLabel } from '../../data/floor-levels.js';
import { buildCeilingTray } from '../../building/ceilings/assemble.js';

const LIFT_HEIGHT = 2.42;
const approach = (car, distance) => [car.x + car.nx * distance, car.z + car.nz * distance];

function slidingPanels(group, width, z, height, material) {
  return [-1, 1].map(s => {
    const mesh = block(group, material, s * width / 4, height / 2, z, width / 2 - .006, height - .025, .065);
    return { mesh, s, width };
  });
}

function showPanels(panels, t) {
  const smooth = t * t * (3 - 2 * t);
  for (const { mesh, s, width } of panels) {
    mesh.position.x = s * (width / 4 + smooth * width / 2);
    mesh.visible = t < .991;
  }
}

function floorDisplay() {
  let pen;
  const tex = canvasTex(256, 112, ctx => { pen = ctx; });
  const material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  return {
    material,
    show(value, arrow) {
      pen.fillStyle = '#142328';
      pen.fillRect(0, 0, 256, 112);
      pen.font = 'bold 65px monospace';
      pen.fillStyle = '#a1f0cf';
      pen.textBaseline = 'middle';
      pen.textAlign = 'center';
      pen.fillText(floorLabel(value), 103, 56);
      drawIcon(pen, arrow || 'dot', 203, 56, arrow ? 42 : 14, '#a1f0cf');
      tex.needsUpdate = true;
    },
  };
}

class Car {
  constructor(root, byFloor, coordinates, notify) {
    const [x, z] = coordinates.front;
    const [nx, nz] = coordinates.normal;
    const [left, north, right, south] = coordinates.bounds;
    this.x = x;
    this.z = z;
    this.nx = nx;
    this.nz = nz;
    this.angle = Math.atan2(nx, nz);
    this.id = coordinates.id;
    this.stops = LIFT_STOPS[this.id];
    this.width = coordinates.width;
    this.depth = (nx ? right - left : south - north) + .31;
    this.cabinWidth = Math.max(this.width + .23, (nx ? south - north : right - left) + .10);
    this.name = this.id.startsWith('JZ') ? '急诊电梯' : this.id === 'DT5' ? '污物电梯' : '病员电梯';
    this.floor = this.id === 'DT2' || this.id === 'JZ2' ? 2 : 1;
    this.stop = this.floor;
    this.y = floorElevation(this.floor);
    this.door = 0;
    this.state = 'idle';
    this.notify = notify;
    this.display = floorDisplay();
    this.landings = [];
    this.cabin = this.buildCabin(root);
    for (const entry of byFloor) this.buildLanding(entry);
    this.display.show(this.floor);
  }

  oriented(root, y) {
    const node = new THREE.Group();
    node.rotation.y = this.angle;
    node.position.set(this.x, y, this.z);
    root.add(node);
    return node;
  }

  buildCabin(root) {
    const g = this.oriented(root, this.y);
    const w = this.cabinWidth;
    const d = this.depth;
    block(g, MAT.stone, 0, -.034, -d / 2, w, .075, d);
    block(g, MAT.steel, 0, 2.51, -d / 2, w, .04, d);
    const panels = [-.40, .40].flatMap(x => [.30, .60].map(at => ['panel', x, -d * at, .60, .30]));
    buildCeilingTray(g, [rectangle(0, -d / 2, w, d)], 2.41, 2.49, MAT.steel,
      [...panels, ['return', 0, -d * .83, .60, .30]]);
    block(g, MAT.steel, 0, 1.2, -d, w, 2.41, .065);
    block(g, finish.greige, 0, 1.61, -d + .047, w * .74, .87, .035);
    block(g, MAT.mirror, 0, 1.67, -d + .068, w * .67, .69, .009);
    block(g, MAT.wood, 0, .46, -d + .048, w * .88, .69, .045);
    for (const s of [-1, 1]) {
      block(g, MAT.steel, s * w / 2, 1.20, -d / 2, .064, 2.43, d);
      block(g, MAT.wood, s * (w / 2 - .043), .51, -d / 2, .035, .77, d - .134);
      block(g, MAT.aluminium, s * (w / 2 - .103), .94, -d / 2, .055, .05, d - .35);
      const jamb = s * (w + this.width) / 4;
      block(g, MAT.steel, jamb, 1.21, -.07, (w - this.width) / 2 + .026, LIFT_HEIGHT, .135);
    }
    block(g, MAT.steel, 0, .94, -d + .115, w - .2, .047, .060);
    const directions = `${this.stops[0] === 0 ? 'B1 / ' : ''}1–${this.stops.at(-1)}F`;
    sign(g, 0, 1.0, -d + .071, 0, Math.min(w - .18, 1.12), .206, '丹阳市人民医院', directions,
      { theme: 'light', kind: 'room' });
    block(g, MAT.steel, w / 2 - .04, 1.25, -.36, .035, .79, .36);
    block(g, this.display.material, w / 2 - .061, 1.69, -.34, .008, .106, .28);
    for (const [i, floor] of this.stops.entries()) {
      const xx = w / 2 - .062;
      const yy = 1.0 + Math.floor(i / 3) * .094;
      const zz = -.459 + i % 3 * .111;
      block(g, this.canRide(floor) ? MAT.ledGreen : MAT.wallDark, xx, yy, zz, .012, .042, .065);
      sign(g, xx - .012, yy, zz, -Math.PI / 2, .053, .034, floor === 0 ? 'B1' : String(floor), '',
        { theme: this.canRide(floor) ? 'inpatient' : 'staff', kind: 'room' });
    }
    this.innerPanels = slidingPanels(g, this.width, -.064, LIFT_HEIGHT, MAT.steel);
    return g;
  }

  buildLanding(entry) {
    const floor = entry.floor.id;
    const g = this.oriented(entry.group, 0);
    g.name = `${floorLabel(floor)} · ${this.id} 厅门`;
    const w = this.width;
    const outer = this.cabinWidth;
    // B1 uses full-depth concrete shaft walls. Bring its controls forward to
    // the hall face while leaving the landing opening and sill on the lift axis.
    const fascia = floor === 0 ? .10 : 0;
    for (const s of [-1, 1]) {
      block(g, finish.cladding, s * (w / 2 + .09), 1.26, .02, .182, 2.52, .212);
      block(g, MAT.steel, s * w / 2, LIFT_HEIGHT / 2, .077, .059, LIFT_HEIGHT, .16);
      const [x, z] = approach(this, -this.depth / 2);
      entry.collision.add([rectangle(x + this.nz * s * outer * .5, z - this.nx * s * outer * .5, .092, this.depth, this.angle)]);
    }
    const [x, z] = approach(this, -this.depth);
    entry.collision.add([rectangle(x, z, outer, .12, this.angle)]);
    // Close the entire shaft head up to this landing's ceiling. A fixed
    // 3.01 m top left a visible slot on 1F and a smaller seam on 2F.
    // B1 has an exposed slab instead of a suspended ceiling.
    const headBottom = LIFT_HEIGHT - .01;
    const headTop = (entry.floor.ceiling ?? STOREY - .29) + .025;
    const head = block(g, finish.cladding, 0, (headBottom + headTop) / 2, fascia,
      w + .37, headTop - headBottom, .23);
    head.name = '电梯门头 · 顶面封板';
    head.userData.liftHeader = { id: this.id, floor, bottom: headBottom, top: headTop };
    block(g, MAT.aluminium, 0, .018, .027, w, .035, .25);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(.35, .154), this.display.material);
    screen.position.set(0, 2.56, .126 + fascia);
    g.add(screen);
    // Keep the plaque inside the clear elevator opening; overhanging the
    // side piers lets the surrounding wall cover its lettering.
    const landingLabel = floor === 1 && this.canRide(0) ? 'B1、1–3F · 开放' : floor === 1 ? '1–3F · 开放' : `${floorLabel(floor)}  /  ${entry.floor.title}`;
    sign(g, 0, 2.81, .168 + fascia, 0, w - .06, .224, `${this.id}  ${this.name}`, landingLabel,
      { theme: this.id.startsWith('JZ') ? 'emergency' : 'inpatient', kind: 'room' });
    const buttonX = w / 2 + .16;
    block(g, MAT.steel, buttonX, 1.24, .174 + fascia, .114, .37, .065);
    block(g, MAT.ledGreen, buttonX, 1.28, .215 + fascia, .043, .04, .022);
    block(g, MAT.plasticDark, buttonX, 1.18, .214 + fascia, .043, .04, .020);
    const panels = slidingPanels(g, w, .005, LIFT_HEIGHT, MAT.steel);
    this.landings.push({ floor, panels });
    entry.collision.add([rectangle(this.x, this.z, w + .018, .105, this.angle)],
      () => this.floor !== floor || this.door < .86);
  }

  inside(x, z, margin = .045) {
    const depth = -((x - this.x) * this.nx + (z - this.z) * this.nz);
    const side = (x - this.x) * this.nz - (z - this.z) * this.nx;
    return depth > .22 && depth < this.depth - .08 && Math.abs(side) < this.cabinWidth / 2 - margin;
  }

  request(floor, withPlayer = false) {
    if (!this.canRide(floor)) return false;
    if (this.state === 'travel' || (this.state === 'closing' && this.stop !== this.floor)) return false;
    this.stop = floor;
    this.passenger = withPlayer;
    if (floor === this.floor) {
      this.passenger = false;
      this.state = this.door === 1 ? 'open' : 'opening';
      this.hold = 7.5;
    } else {
      this.state = 'closing';
    }
    return true;
  }

  canRide(floor) {
    return floor <= 3 && this.stops.includes(floor);
  }

  update(dt, playerFloor, position, onArrival, canArrive = () => true) {
    const threshold = playerFloor === this.floor &&
      Math.hypot(position.x - this.x, position.z - this.z) < 1.08;
    switch (this.state) {
      case 'opening':
        this.door = Math.min(1, this.door + dt * 1.42);
        if (this.door === 1) {
          this.state = 'open';
          this.hold = 7.5;
        }
        break;
      case 'open':
        this.hold -= dt;
        if (this.hold <= 0 && !threshold && !(playerFloor === this.floor && this.inside(position.x, position.z))) this.state = 'closing';
        break;
      case 'closing':
        if (this.stop === this.floor && threshold) {
          this.state = 'opening';
          break;
        }
        this.door = Math.max(0, this.door - dt * 1.28);
        if (this.door > 0) break;
        if (this.stop === this.floor) this.state = 'idle';
        else {
          this.state = 'travel';
          this.time = 0;
          this.departure = this.y;
          this.duration = 1.15 + Math.abs(this.stop - this.floor) * 2.05;
        }
        break;
      case 'travel': {
        this.time = Math.min(this.duration, this.time + dt);
        const q = this.time / this.duration;
        this.y = THREE.MathUtils.lerp(this.departure, floorElevation(this.stop), q * q * (3 - 2 * q));
        this.cabin.position.y = this.y;
        if (q === 1 && (!this.passenger || canArrive(this))) {
          this.floor = this.stop;
          this.state = 'opening';
          this.hold = 7.5;
          if (this.passenger) onArrival(this);
          else if (playerFloor === this.floor && Math.hypot(position.x - this.x, position.z - this.z) < 6) this.notify(`电梯 ${this.id} 已到达 ${floorLabel(this.floor)}`);
          this.passenger = false;
        }
        break;
      }
      default: break;
    }
    const shown = this.state === 'travel' ? Math.round(this.y / STOREY) + 1 : this.floor;
    const arrow = this.state === 'travel' ? this.departure < floorElevation(this.stop) ? 'arrow-up' : 'arrow-down' : '';
    const value = `${shown}${arrow}`;
    if (this.lastDisplay !== value) {
      this.lastDisplay = value;
      this.display.show(shown, arrow);
    }
    showPanels(this.innerPanels, this.door);
    for (const landing of this.landings) showPanels(landing.panels, landing.floor === this.floor ? this.door : 0);
  }
}

export function createElevators(scene, floors, notify) {
  const definitions = floors[0].floor.lifts;
  const cars = definitions.map(data => new Car(scene, floors.filter(entry => LIFT_STOPS[data.id].includes(entry.floor.id)), data, notify));
  return {
    cars,
    lobbyTargets: cars.map(car => {
      const [x, z] = approach(car, .25);
      return { x, z, label: `呼叫 ${car.id} · ${car.name}`, car, type: 'lift', range: 1.8, targetHeight: 1.40 };
    }),
    inside: (floor, { x, z }) => cars.find(car => car.floor === floor && car.inside(x, z) && car.state !== 'travel'),
    update: (dt, floor, position, onArrival, canArrive) => cars.forEach(car => car.update(dt, floor, position, onArrival, canArrive)),
  };
}
