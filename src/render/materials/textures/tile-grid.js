export function drawTileGrid(context, width, height, divisions) {
  for (let index = 0; index <= divisions; index++) {
    const x = index * width / divisions;
    const y = index * height / divisions;
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(width, y);
    context.moveTo(x, 0);
    context.lineTo(x, height);
    context.stroke();
  }
}
