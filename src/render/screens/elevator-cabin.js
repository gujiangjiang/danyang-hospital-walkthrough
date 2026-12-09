import { WAYFINDING as C, wayfindingPrint } from '../../models/signage/wayfinding-board.js';
import { drawIcon } from '../../ui/icons.js';

export function elevatorButtonFace(label, enabled, kind = 'floor') {
  return wayfindingPrint(`lift-button:${kind}:${label}:${enabled}`, 128, 128, ctx => {
    ctx.clearRect(0, 0, 128, 128);
    ctx.fillStyle = enabled ? '#e1e5e3' : '#b9c0bf';
    ctx.beginPath(); ctx.arc(64, 64, 64, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = enabled ? '#253f44' : '#6b7677';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (kind === 'floor') {
      ctx.font = `600 ${label.length > 1 ? 43 : 51}px ${C.font}`;
      ctx.fillText(label, 64, 56);
      if (!enabled) drawIcon(ctx, 'lock', 64, 100, 17, '#788180');
    } else if (kind === 'alarm') {
      ctx.fillStyle = '#e4c254'; ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#4d5144'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(35, 84); ctx.lineTo(43, 72); ctx.lineTo(43, 48);
      ctx.bezierCurveTo(43, 19, 85, 19, 85, 48); ctx.lineTo(85, 72); ctx.lineTo(93, 84);
      ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(64, 97, 7, 0, Math.PI * 2); ctx.stroke();
    } else {
      const open = kind === 'open';
      ctx.strokeStyle = '#33494b'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(25, 32); ctx.lineTo(25, 96); ctx.moveTo(103, 32); ctx.lineTo(103, 96); ctx.stroke();
      drawIcon(ctx, open ? 'arrow-left' : 'arrow-right', 47, 64, 41, '#33494b');
      drawIcon(ctx, open ? 'arrow-right' : 'arrow-left', 81, 64, 41, '#33494b');
    }
  });
}

export function elevatorPanelPrint(id, name) {
  return wayfindingPrint(`lift-panel:${id}:${name}`, 768, 320, ctx => {
    ctx.fillStyle = '#0d1519'; ctx.fillRect(0, 0, 768, 320);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#edf3ef'; ctx.font = `600 55px ${C.font}`;
    ctx.fillText(`${id}  ${name}`, 384, 65);
    ctx.fillStyle = '#a9c2bc'; ctx.font = `500 34px ${C.font}`;
    ctx.fillText('丹阳市人民医院', 384, 140);
    ctx.fillStyle = '#d4deda'; ctx.font = `500 30px ${C.font}`;
    ctx.fillText('文明乘梯  ·  请勿倚门', 384, 229);
    ctx.fillStyle = '#7daba1'; ctx.fillRect(110, 298, 548, 2);
  });
}

export function elevatorSafetyPrint() {
  return wayfindingPrint('lift-emergency-call', 640, 160, ctx => {
    ctx.fillStyle = '#e5cd76'; ctx.fillRect(0, 0, 640, 160);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#3e5346';
    ctx.font = `650 49px ${C.font}`; ctx.fillText('紧急呼叫', 320, 52);
    ctx.font = `500 27px ${C.font}`; ctx.fillText('非紧急情况请勿触碰', 320, 116);
  });
}

export function elevatorIndexPrint(id, rows) {
  return wayfindingPrint(`lift-cabin-index:${id}:${JSON.stringify(rows)}`, 896, 1792, ctx => {
    ctx.fillStyle = '#e5e8e1'; ctx.fillRect(0, 0, 896, 1792);
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillStyle = C.green; ctx.font = `650 44px ${C.font}`;
    ctx.fillText('丹阳市人民医院', 64, 74);
    ctx.fillStyle = '#213c36'; ctx.font = `700 77px ${C.font}`;
    ctx.fillText('楼层索引', 64, 165);
    ctx.fillStyle = C.muted; ctx.font = `500 25px ${C.font}`;
    ctx.fillText(`FLOOR DIRECTORY  /  ${id}`, 67, 230);
    ctx.fillStyle = C.teal; ctx.fillRect(64, 281, 768, 4);
    const top = 326, step = 74;
    for (const [i, row] of rows.entries()) {
      const y = top + i * step, locked = row.floors[0] >= 4;
      ctx.fillStyle = locked ? '#5a766d' : C.teal;
      ctx.beginPath(); ctx.arc(103, y + 16, 29, 0, Math.PI * 2); ctx.fill();
      ctx.textAlign = 'center'; ctx.fillStyle = '#f8f8ed';
      ctx.font = `600 27px ${C.font}`; ctx.fillText(row.label.replace('F', ''), 103, y + 17);
      ctx.textAlign = 'left'; ctx.fillStyle = locked ? '#4f635c' : '#223f36';
      ctx.font = `600 33px ${C.font}`; ctx.fillText(row.title, 159, y + 10, 546);
      ctx.fillStyle = C.muted; ctx.font = `500 22px ${C.font}`;
      ctx.fillText(locked ? '预留' : row.detail, locked ? 757 : 159, y + (locked ? 10 : 43), locked ? 72 : 640);
      ctx.fillStyle = '#c1ccc2'; ctx.fillRect(159, y + 61, 670, 1);
    }
    ctx.fillStyle = C.teal; ctx.fillRect(64, 1643, 768, 3);
    ctx.fillStyle = C.green; ctx.font = `550 29px ${C.font}`;
    ctx.fillText('先下后上  ·  文明乘梯', 64, 1700);
    ctx.fillStyle = C.muted; ctx.font = `500 22px ${C.font}`;
    ctx.fillText('请勿倚门  /  请勿吸烟', 64, 1746);
  });
}
