export async function checkStreamNavigation(h, stairs) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const result = { stairRoutes: 0, stairSteps: 0, doorModes: 0, doorwaySteps: 0, elevatorTrips: 0 };
  const settle = (floor, position, adjacent = null) => {
    h.stream.select(floor, position, { adjacent });
    while (h.stream.queue.length || h.built.some(world => world.shellBuild)) h.stream.step(1000);
  };
  try {
    for (const stair of stairs) {
      const low = stair.ascending, high = low === 'north' ? 'south' : 'north';
      const centre = lane => (stair[lane][0] + stair[lane][1]) / 2;
      const west = stair.start - .5, east = stair.end + .32, up = [[west, centre(low)]];
      const bottom = ((stair.firstFloor ?? 0) - 1) * 4.5;
      const top = stair.id === 'LT3' ? 13.5 : 67.5;
      for (let base = bottom; base < top; base += 4.5) {
        up.push([east, centre(low)], [east, centre(high)], [west, centre(high)]);
        if (base < top - 4.5) up.push([west, centre(low)]);
      }
      for (const descending of [false, true]) {
        const route = descending ? [...up].reverse() : up;
        await h.go(descending ? top / 4.5 + 1 : stair.firstFloor ?? 0, ...route[0], ...route[1], descending ? top : bottom);
        const player = h.player, p = player.position;
        for (const point of route.slice(1)) {
          const distance = Math.hypot(point[0] - p.x, point[1] - p.z), count = Math.ceil(distance / .035);
          player.yaw = Math.atan2(p.x - point[0], p.z - point[1]);
          player.keys.add('KeyW'); player.keyDeadline = Infinity;
          for (let i = 0; i < count; i++) {
            const floor = Math.round(p.y / 4.5) + 1;
            const world = h.worlds.get(floor), previous = p.y;
            if (i % 24 === 0 || world.envelope && !world.detailRoot) settle(floor, p, floor < 3 ? floor + 1 : floor - 1);
            player.speed = 1.72;
            player.update(distance / count / 1.72, h.staircases.navigation(world, p), false);
            assert(Math.abs(p.y - previous) <= 2.25 / 14 + .001, `${stair.id} skipped a tread while streaming`);
            result.stairSteps++;
          }
          assert(Math.hypot(p.x - point[0], p.z - point[1]) < .001, `${stair.id} streamed staircase blocked`);
        }
        assert(Math.abs(p.y - (descending ? bottom : top)) < .001, `${stair.id} wrong final elevation`);
        player.resetInput(); result.stairRoutes++;
      }
    }
    for (const floor of [1, 2, 3]) for (const mode of ['auto', 'manual']) {
      const route = [[10.939, 3.65], [10.939, 2], [11.15, 2], [12.30, 2]];
      await h.go(floor, ...route[0], ...route[1]);
      const world = h.built[floor - 1], player = h.player, p = player.position;
      const door = world.doors.find(d => Math.hypot(d.x - 10.939, d.z - 2.701) < .02);
      assert(door, 'Missing streamed LT2 doorway');
      door.hold = 0; door.update(1, null, 'manual');
      assert(!world.collision.clear(door.x, door.z), 'Closed streamed doorway lost collision');
      if (mode === 'manual') door.activate();
      door.update(.5, p, mode);
      for (const point of [...route.slice(1), ...route.slice(0, -1).reverse()]) {
        const distance = Math.hypot(point[0] - p.x, point[1] - p.z), count = Math.ceil(distance / .025);
        player.yaw = Math.atan2(p.x - point[0], p.z - point[1]); player.keys.add('KeyW'); player.keyDeadline = Infinity;
        for (let i = 0; i < count; i++) {
          const dt = distance / count / 1.72;
          if (mode === 'manual') door.activate();
          door.update(dt, p, mode); player.speed = 1.72; player.update(dt, h.staircases.navigation(world, p), false);
          result.doorwaySteps++;
        }
        assert(Math.hypot(p.x - point[0], p.z - point[1]) < .001, 'Streamed doorway blocked in ' + mode);
      }
      player.resetInput(); result.doorModes++;
    }
    const car = h.lifts.cars.find(c => c.id === 'DT1');
    for (const destination of [3, 1]) {
      await h.go(car.floor, car.x - car.nx * .8, car.z - car.nz * .8, car.x, car.z);
      assert(car.request(destination, true), 'Elevator rejected streamed destination');
      let arrived = false, intermediate = false;
      for (let i = 0; i < 1600 && !arrived; i++) {
        settle(destination, h.player.position);
        car.update(.025, car.floor, h.player.position, () => { arrived = true; });
        if (car.y > .05 && car.y < 8.95) intermediate = true;
      }
      assert(arrived && intermediate && h.built[destination - 1].detailRoot, 'Elevator did not prepare real cross-floor destination');
      assert(Array.from({ length: 13 }, (_, i) => i + 4).every(f => car.canRide(f)), 'Upper transport floor remains locked');
      result.elevatorTrips++;
    }
    return result;
  } finally {
    h.player.resetInput();
    const first = h.built[0].floor.views[0]; await h.go(1, first.x, first.z, first.lookX, first.lookZ);
  }
}
