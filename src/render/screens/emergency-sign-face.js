import { drawIcon } from '../../ui/icons.js';

const FOREGROUND = '#ffffff';
const BACKGROUND = '#087b50';
const FONT = '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';

function trackedText(ctx, text, x, y, width) {
  const letters = [...text];
  const widths = letters.map(letter => ctx.measureText(letter).width);
  const gap = (width - widths.reduce((sum, value) => sum + value, 0)) / (letters.length - 1);
  let left = x - width / 2;
  for (let i = 0; i < letters.length; i++) {
    ctx.fillText(letters[i], left + widths[i] / 2, y);
    left += widths[i] + gap;
  }
}

function exitLabel(ctx, x, width, height, header = false) {
  ctx.fillStyle = FOREGROUND;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${height * (header ? .30 : .18)}px ${FONT}`;
  trackedText(ctx, '安全出口', x, height * (header ? .34 : .38), width * (header ? .72 : .79));
  ctx.font = `700 ${height * (header ? .28 : .21)}px ${FONT}`;
  trackedText(ctx, 'EXIT', x, height * (header ? .72 : .68), width * (header ? .46 : .65));
}

function exitPictogram(ctx, x, height, left) {
  ctx.save();
  ctx.translate(x, height / 2);
  ctx.scale(left ? -1 : 1, 1);
  const size = height * .88;
  drawIcon(ctx, 'emergency-door', 0, 0, size, FOREGROUND);
  drawIcon(ctx, 'emergency-runner-outline', 0, 0, size, FOREGROUND);
  drawIcon(ctx, 'emergency-runner', 0, 0, size, BACKGROUND);
  ctx.restore();
}

// Door headers use the two-line text panel. Route signs combine the same three
// components, with both the runner and the arrow facing the route direction.
export function drawEmergencySignFace(ctx, width, height, arrow = null) {
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = FOREGROUND;
  ctx.lineWidth = height * .05;
  const inset = ctx.lineWidth * .65;
  ctx.beginPath();
  ctx.roundRect(inset, inset, width - inset * 2, height - inset * 2, ctx.lineWidth * .55);
  ctx.stroke();
  if (!arrow) {
    exitLabel(ctx, width / 2, width, height, true);
    return;
  }

  const left = arrow === 'left';
  const cell = width / 3;
  ctx.beginPath();
  for (const x of [cell, cell * 2]) {
    ctx.moveTo(x, inset);
    ctx.lineTo(x, height - inset);
  }
  ctx.stroke();
  exitLabel(ctx, cell * (left ? 2.5 : .5), cell, height);
  exitPictogram(ctx, width / 2, height, left);
  ctx.save();
  ctx.translate(cell * (left ? .5 : 2.5), height / 2);
  ctx.scale(left ? -1 : 1, 1);
  drawIcon(ctx, 'emergency-arrow', 0, 0, height * .94, FOREGROUND);
  ctx.restore();
}
