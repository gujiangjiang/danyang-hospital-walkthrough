// Insets use the CAD finished faces. None of these modules adds a wall
// in front of that face; their usable depth remains inside the thick wall.
export function clinicalLayout(floor, id) {
  const room = floor.clinicalRooms?.find(room => room.id === id);
  if (!room) return [];
  const [left, north, right, south] = room.bounds;
  const walls = {
    north: { coordinate: north, yaw: 0, normal: [0, 1] },
    east: { coordinate: right, yaw: -Math.PI / 2, normal: [-1, 0] },
    south: { coordinate: south, yaw: Math.PI, normal: [0, -1] },
    west: { coordinate: left, yaw: Math.PI / 2, normal: [1, 0] },
  };
  const definitions = id === 'or' ? [
    ['north-storage', 'storage', 'north', 4.25, 1.55, 1.25, 2.55, .30],
    ['north-anesthesia', 'anesthesia', 'north', 4.25, 1.55, .10, 1.20, .30],
    ['east-control', 'control', 'east', 27.70, 1.68, 1.14, 2.12, .24],
    ['south-nursing', 'nursing', 'south', 2.76, 1.25, .90, 2.22, .30],
    ['south-storage', 'storage', 'south', 3.73, .64, .72, 2.38, .30],
    ['south-warmer', 'warming', 'south', 4.68, .70, .10, 1.86, .30],
  ] : [
    ['north-nursing', 'nursing', 'north', 17.73, 1.40, .90, 2.22, .34],
    ['north-storage', 'storage', 'north', 19.38, 1.40, 1.05, 2.55, .34],
    ['north-supplies', 'supplies', 'north', 19.38, 1.40, .10, .93, .34],
    ['east-catheter', 'catheter', 'east', 38.35, 1.30, .95, 2.55, .36],
    ['south-storage', 'storage', 'south', 16.30, 1.65, .72, 2.38, .32],
    ['south-control', 'control', 'south', 18.62, 1.70, 1.14, 2.12, .26],
    ['south-warmer', 'warming', 'south', 20.12, .70, .10, 1.86, .32],
  ];
  return definitions.map(([key, kind, wall, along, width, low, high, depth]) => {
    const face = walls[wall], horizontal = wall === 'north' || wall === 'south';
    return { id: `${id}-${key}`, room: id, kind, wall, width, low, high, depth,
      x: horizontal ? along : face.coordinate, z: horizontal ? face.coordinate : along,
      yaw: face.yaw, normal: face.normal };
  });
}

export function clinicalRecesses(floor) {
  return ['or', 'dsa'].flatMap(id => clinicalLayout(floor, id));
}

export function clinicalOpening(floor, item) {
  const dx = item.b[0] - item.a[0], dz = item.b[1] - item.a[1], length = Math.hypot(dx, dz);
  const centre = [(item.a[0] + item.b[0]) / 2, (item.a[1] + item.b[1]) / 2];
  for (const room of floor.clinicalRooms ?? []) {
    const opening = room.openings.find(opening => [0, 1].every(i =>
      Math.abs(opening.a[i] - item.a[i]) < .002 && Math.abs(opening.b[i] - item.b[i]) < .002)
      // Four-line window recovery moves the optical axis inside the same
      // original opening. Keep the existing clinical finished face fixed.
      || item.type === 'vision' && opening.kind === 'window'
        && [[item.a, opening.a], [item.b, opening.b]].every(([a, b]) =>
          Math.abs(((a[0] - b[0]) * dx + (a[1] - b[1]) * dz) / length) < .002
          && Math.abs((-(a[0] - b[0]) * dz + (a[1] - b[1]) * dx) / length) < .12));
    if (opening) {
      const shift = (-(centre[0] - (opening.a[0] + opening.b[0]) / 2) * dz
        + (centre[1] - (opening.a[1] + opening.b[1]) / 2) * dx) / length;
      const jambs = [-1, 1].map(side => {
        const offsets = (opening.lining ?? []).flat(2).filter(point =>
          Math.abs(((point[0] - centre[0]) * dx + (point[1] - centre[1]) * dz) / length - side * length / 2) < .002)
          .map(point => (-(point[0] - centre[0]) * dz + (point[1] - centre[1]) * dx) / length);
        return offsets.length ? { near: Math.min(...offsets), far: Math.max(...offsets) } : null;
      });
      return { near: Math.min(-item.depth / 2, opening.finishOffset - shift),
        far: Math.max(item.depth / 2, opening.finishOffset - shift), room, wall: opening.wall, polygons: opening.lining, jambs };
    }
  }
  return null;
}
