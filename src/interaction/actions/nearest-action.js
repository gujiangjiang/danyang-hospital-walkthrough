function aimsAtCallPanel(item, floor, player, frontX, frontZ) {
  const { car } = item;
  const call = car.landings.find(landing => landing.floor === floor)?.call;
  if (!call) return false;
  const { x, z } = player.position;
  const facing = -(frontX * car.nx + frontZ * car.nz);
  if (facing <= 0) return false;
  const distance = ((x - call.x) * car.nx + (z - call.z) * car.nz) / facing;
  if (distance <= .10 || distance >= item.range) return false;
  const along = (x + frontX * distance - call.x) * car.nz - (z + frontZ * distance - call.z) * car.nx;
  return Math.abs(along) < .075;
}

export function nearestAction(world, floor, player, lifts, doorMode) {
  const p = player.position;
  if (Math.abs(p.y - world.floor.y) > .35) return null;
  const car = lifts.inside(floor, p);
  if (car) return { type: 'panel', car, label: `${car.id} · 选择楼层` };
  const frontX = -Math.sin(player.yaw), frontZ = -Math.cos(player.yaw);
  let best = null, score = Infinity;
  for (const item of [...world.doorControls, ...world.doors, ...world.exhibits, ...lifts.lobbyTargets]) {
    if (item.type === 'lift') {
      if (!item.car.canRide(floor)) continue;
      // Facing an individual panel takes priority over the proximity of the
      // two doors. The door-centre targets still work when approaching a car.
      if (aimsAtCallPanel(item, floor, player, frontX, frontZ)) return item;
    }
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
