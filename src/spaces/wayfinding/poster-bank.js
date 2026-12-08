import { poster } from '../../models/signage/educational-poster.js';

export function posterBank(signs, x, z, yaw, names) {
  names.forEach((title, i) => {
    const shift = (i - (names.length - 1) / 2) * .77;
    signs.mounted(poster({ w: .66, h: .85, title, tint: i % 2 ? '#f3eadb' : '#e5ede5' }),
      x + Math.cos(yaw) * shift, 1.69, z - Math.sin(yaw) * shift, yaw, .66);
  });
}
