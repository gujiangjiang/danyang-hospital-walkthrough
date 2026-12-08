export function textureNoise(g, amount, alpha) {
  const img = g.getImageData(0, 0, g.canvas.width, g.canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * amount;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
    if (Math.random() < alpha) d[i] *= 0.97;
  }
  g.putImageData(img, 0, 0);
}
