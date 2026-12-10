import * as THREE from 'three';
import { rectangle } from '../../scene/spatial/polygons.js';
import { buildElevatorCabin } from '../../models/elevators/cabin.js';
import { buildElevatorLanding } from '../../models/elevators/landing.js';
import { createElevatorDisplay } from '../../render/screens/elevator-floor.js';
import { LIFT_STOPS } from '../../data/elevator-stops.js';
import { STOREY, floorElevation, floorLabel } from '../../data/floor-levels.js';
import { floorIndexRows } from '../../spaces/wayfinding/floor-index-content.js';

const approach = (car, distance) => [car.x + car.nx * distance, car.z + car.nz * distance];

function showPanels(panels, t) {
  const smooth = t * t * (3 - 2 * t);
  for (const { mesh, s, width } of panels) {
    mesh.position.x = s * (width / 4 + smooth * width / 2);
    mesh.visible = t < .991;
  }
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
    this.display = createElevatorDisplay();
    this.cabinDisplay = createElevatorDisplay({ vertical: true });
    this.landings = [];
    this.cabin = this.oriented(root, this.y);
    const interior = buildElevatorCabin(this.cabin, {
      cabinWidth: this.cabinWidth, depth: this.depth, width: this.width, stops: this.stops,
      id: this.id, name: this.name, indexRows: floorIndexRows([this.id]),
      displayMaterial: this.cabinDisplay.material, canRide: floor => this.canRide(floor),
    });
    this.innerPanels = interior.panels;
    this.updateButtons = interior.updateButtons;
    // Use the moving cabin's own bounds and height while carrying a passenger.
    this.navigation = {
      clear: (x, z, radius = .235) => {
        const depth = -((x - this.x) * this.nx + (z - this.z) * this.nz);
        const side = (x - this.x) * this.nz - (z - this.z) * this.nx;
        return depth >= .14 + radius && depth <= this.depth - .08 - radius
          && Math.abs(side) <= this.cabinWidth / 2 - .07 - radius;
      },
      height: () => this.y,
    };
    for (const entry of byFloor) this.buildLanding(entry);
    this.display.show(this.floor);
    this.cabinDisplay.show(this.floor);
    this.updateButtons(this.floor);
  }

  oriented(root, y) {
    const node = new THREE.Group();
    node.rotation.y = this.angle;
    node.position.set(this.x, y, this.z);
    root.add(node);
    return node;
  }

  buildLanding(entry) {
    const floor = entry.floor.id;
    const group = this.oriented(entry.group, 0);
    const { panels, callPosition, jambs } = buildElevatorLanding(group, {
      floor, layoutFloor: entry.floor.access ? 3 : floor, ceiling: entry.floor.ceiling, title: entry.floor.title, id: this.id, name: this.name,
      width: this.width, stops: this.stops, displayMaterial: this.display.material,
    });
    const [sideX, sideZ] = approach(this, -this.depth / 2);
    if (entry.floor.structure) entry.collision.slab.push([rectangle(sideX, sideZ, this.cabinWidth, this.depth, this.angle)]);
    for (const side of [-1, 1]) {
      const x = sideX + this.nz * side * this.cabinWidth * .5;
      const z = sideZ - this.nx * side * this.cabinWidth * .5;
      entry.collision.add([rectangle(x, z, .092, this.depth, this.angle)]);
    }
    const [backX, backZ] = approach(this, -this.depth);
    entry.collision.add([rectangle(backX, backZ, this.cabinWidth, .12, this.angle)]);
    for (const jamb of jambs) {
      const { x, z } = group.localToWorld(jamb.position.clone());
      entry.collision.add([rectangle(x, z, jamb.scale.x, jamb.scale.z, this.angle)]);
    }
    this.landings.push({ floor, panels, call: callPosition ? group.localToWorld(callPosition.clone()) : null });
    entry.collision.add([rectangle(this.x, this.z, this.width + .018, .105, this.angle)],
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
    return this.stops.includes(floor);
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
      this.cabinDisplay.show(shown, arrow);
    }
    const target = this.state === 'travel' || this.state === 'closing' ? this.stop : null;
    const buttonState = `${this.floor}:${target}`;
    if (this.lastButtonState !== buttonState) {
      this.lastButtonState = buttonState;
      this.updateButtons(this.floor, target);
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
