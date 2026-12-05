export function checkAccessibleIcon(drawIcon) {
  const assert = (ok, text) => { if (!ok) throw new Error(text); };
  let silhouettes = 0;
  // Independent recognisability checks: separate head, horizontal arm, seat,
  // forward foot and a large hollow rear wheel, including at 24-pixel size.
  for (const size of [24, 48, 96]) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    drawIcon(ctx, 'accessible', size / 2, size / 2, size, '#fff');
    const alpha = (x, y) => ctx.getImageData(Math.floor(x * size / 24), Math.floor(y * size / 24), 1, 1).data[3];
    for (const [label, x, y] of [['头部', 9, 2.5], ['扶臂', 14, 8.5], ['座面', 13, 13.5],
      ['大轮左侧', 3.5, 16], ['大轮底部', 9, 22], ['前伸脚部', 21, 21]])
      assert(alpha(x, y) > 160, '无障碍标志缺少可辨轮廓：' + label + ' / ' + size);
    assert(alpha(9, 18) < 20 && alpha(7, 17) < 20, '轮椅主轮须保留明显中空区域：' + size);
    assert(alpha(.5, 12) === 0 && alpha(23.5, 12) === 0 && alpha(12, .5) === 0,
      '无障碍标志超出图标安全边界：' + size);
    silhouettes++;
  }
  return { silhouettes, minimumPixels: 24, largeHollowWheel: true };
}
