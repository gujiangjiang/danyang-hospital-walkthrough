import { setIcon } from '../../ui/icons.js';

export function audioSetup() {
  let ac, volume, air, buffer, enabled = false;
  const button = document.getElementById('sound');
  button.addEventListener('click', async () => {
    if (!ac) {
      ac = new AudioContext();
      volume = ac.createGain();
      volume.gain.value = 0;
      volume.connect(ac.destination);
      buffer = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
      const input = buffer.getChannelData(0);
      for (let i = 0; i < input.length; i++) input[i] = Math.random() * 2 - 1;
      air = ac.createBufferSource();
      air.buffer = buffer;
      air.loop = true;
      const soft = ac.createBiquadFilter();
      soft.type = 'lowpass';
      soft.frequency.value = 165;
      const hum = ac.createGain();
      hum.gain.value = .13;
      air.connect(soft).connect(hum).connect(volume);
      air.start();
    }
    await ac.resume();
    enabled = !enabled;
    volume.gain.setTargetAtTime(enabled ? .35 : 0, ac.currentTime, .12);
    button.setAttribute('aria-pressed', String(enabled));
    button.setAttribute('aria-label', enabled ? '关闭环境音' : '开启环境音');
    setIcon(button, enabled ? 'volume-on' : 'volume-off');
  });
  return function sound(type) {
    if (!enabled) return;
    const now = ac.currentTime;
    const gain = ac.createGain();
    gain.connect(volume);
    if (type === 'step') {
      const sample = ac.createBufferSource();
      sample.buffer = buffer;
      const low = ac.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 240 + Math.random() * 110;
      gain.gain.setValueAtTime(.22, now);
      gain.gain.exponentialRampToValueAtTime(.002, now + .14);
      sample.connect(low).connect(gain);
      sample.start(0, Math.random(), .15);
    } else {
      const bell = ac.createOscillator();
      bell.type = 'sine';
      bell.frequency.value = 554;
      gain.gain.setValueAtTime(.11, now);
      gain.gain.exponentialRampToValueAtTime(.001, now + .48);
      bell.connect(gain);
      bell.start(now);
      bell.stop(now + .49);
    }
  };
}
