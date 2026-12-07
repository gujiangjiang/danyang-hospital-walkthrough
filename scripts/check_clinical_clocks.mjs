export function clinicalControls(h) {
  const controls = new Set();
  h.built[1].group.traverse(o => { if (o.userData.control?.display?.userData.operatingControlDisplay) controls.add(o.userData.control); });
  return [...controls];
}

export function checkClinicalClocks(h) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const controls = clinicalControls(h), NativeDate = Date;
  assert(controls.length === 2, '手术室与DSA各须有一块三时间中控屏');
  let now = new NativeDate(2026, 11, 7, 3, 0, 0).getTime();
  const result = { screens: controls.length, localTimeCases: 0, drawnTimeFields: 0, pauseResume: 0 };
  window.Date = class extends NativeDate {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  };
  try {
    for (const control of controls) {
      const saved = { ...control.state }, context = control.display.material.map.image.getContext('2d');
      const fillText = context.fillText, text = [];
      context.fillText = function (value, x, y, ...rest) {
        text.push({ value, x, y, width: this.measureText(value).width });
        return fillText.call(this, value, x, y, ...rest);
      };
      try {
        control.state.running = false;
        for (const [day, hh, mm, ss, expected] of [[7, 3, 0, 0, '03:00:00'], [7, 6, 30, 15, '06:30:15'],
          [7, 23, 59, 59, '23:59:59'], [8, 0, 0, 0, '00:00:00'], [7, 2, 10, 5, '02:10:05']]) {
          now = new NativeDate(2026, 11, day, hh, mm, ss).getTime();
          text.length = 0; control.setBrightness(saved.brightness);
          assert(control.state.currentTime === expected, '中控当前时间须直接读取本地系统时钟');
          const labels = text.filter(t => ['当前时间', '手术时间', '麻醉时间'].includes(t.value));
          const values = text.filter(t => /^\d{2}:\d{2}:\d{2}$/.test(t.value));
          assert(labels.length === 3 && labels.map(t => t.value).join('|') === '当前时间|手术时间|麻醉时间'
            && values.length === 3 && values[0].value === expected, '实际画布须并列绘制三个时间标签与数值');
          assert(values.every((t, i) => t.x + t.width < (values[i + 1]?.x ?? 1024) - 20), '三时间文本相互重叠或超出大屏');
          result.localTimeCases++; result.drawnTimeFields += values.length;
        }
        const operating = control.state.operating, anesthesia = control.state.anesthesia;
        control.state.running = true; control.state.started = null;
        control.update(100); assert(control.state.operating === operating, '初次更新不可累加全局计时');
        control.update(102);
        assert(control.state.operating === operating + 2 && control.state.anesthesia === anesthesia + 2, '手术麻醉计时须正常递增');
        control.toggleTimer(); now += 1000; control.update(105);
        assert(control.state.operating === operating + 2 && control.state.anesthesia === anesthesia + 2
          && control.state.currentTime === '02:10:06', '暂停只可停止手术麻醉计时，当前时间须继续同步');
        control.toggleTimer(); control.update(106);
        assert(control.state.operating === operating + 3 && control.state.anesthesia === anesthesia + 3, '恢复计时不可补加暂停时长');
        result.pauseResume++;
      } finally {
        context.fillText = fillText; Object.assign(control.state, saved);
        window.Date = NativeDate; control.setBrightness(saved.brightness);
        window.Date = class extends NativeDate {
          constructor(...args) { super(...(args.length ? args : [now])); }
          static now() { return now; }
        };
      }
    }
  } finally { window.Date = NativeDate; controls.forEach(c => c.setBrightness(c.state.brightness)); }
  return result;
}

export async function checkClinicalClockLoop(h) {
  const controls = clinicalControls(h), NativeDate = Date;
  const saved = controls.map(c => ({ ...c.state }));
  let now = new NativeDate(2026, 11, 7, 23, 59, 59).getTime();
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const expect = async value => {
    const end = performance.now() + 5000;
    while (controls.some(c => c.state.currentTime !== value)) {
      if (performance.now() > end) throw new Error('应用渲染循环未对时：' + value);
      await frame();
    }
  };
  window.Date = class extends NativeDate {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  };
  try {
    controls.forEach(c => { c.state.running = false; });
    await expect('23:59:59');
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    now = new NativeDate(2026, 11, 8, 0, 0, 0).getTime();
    await frame(); await frame();
    if (controls.some(c => c.state.currentTime !== '23:59:59')) throw new Error('后台测试未进入暂停渲染状态');
    delete document.hidden;
    await expect('00:00:00');
    now = new NativeDate(2026, 11, 7, 6, 30, 15).getTime();
    await expect('06:30:15');
    return { systemTimeCorrection: true, midnightResync: true, pausedTimersStillSync: true };
  } finally {
    delete document.hidden; window.Date = NativeDate;
    controls.forEach((c, i) => { Object.assign(c.state, saved[i]); c.setBrightness(c.state.brightness); });
  }
}
