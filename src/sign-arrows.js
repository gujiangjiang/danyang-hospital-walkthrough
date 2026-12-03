const rotations = {
  '→': 0, '↘': Math.PI / 4, '↓': Math.PI / 2, '↙': Math.PI * 3 / 4,
  '←': Math.PI, '↖': -Math.PI * 3 / 4, '↑': -Math.PI / 2, '↗': -Math.PI / 4,
};

export function drawSignArrow(ctx, arrow, x, y, size) {
  const angle = rotations[arrow];
  if (angle === undefined && arrow !== '⤴') return;
  // Geometry keeps every direction independent of system and emoji fonts.
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.beginPath();
  if (arrow === '⤴') {
    ctx.moveTo(-.43, .30);
    ctx.lineTo(.32, .30);
    ctx.lineTo(.32, -.05);
    ctx.lineTo(.49, -.05);
    ctx.lineTo(.23, -.42);
    ctx.lineTo(-.03, -.05);
    ctx.lineTo(.14, -.05);
    ctx.lineTo(.14, .12);
    ctx.lineTo(-.43, .12);
  } else {
    ctx.rotate(angle);
    ctx.moveTo(-.43, -.09);
    ctx.lineTo(.08, -.09);
    ctx.lineTo(.08, -.27);
    ctx.lineTo(.45, 0);
    ctx.lineTo(.08, .27);
    ctx.lineTo(.08, .09);
    ctx.lineTo(-.43, .09);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
