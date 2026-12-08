// Plan outline for a rounded corner, from the public face (+Z) to a side.
export function counterCorner(x, z, side, radius) {
  return Array.from({ length: 17 }, (_, i) => {
    const angle = i * Math.PI / 32;
    return [x + side * radius * Math.sin(angle), z + radius * Math.cos(angle)];
  });
}
