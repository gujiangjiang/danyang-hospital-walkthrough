import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Isolated CDP connection, never the user's browser profile. Shared by focused
// streaming/resource checks rather than importing the full CAD regression.
export async function browserSession({ mobile = false } = {}) {
  const output = process.env.TEST_ARTIFACTS || path.join(os.tmpdir(), 'opencode');
  fs.mkdirSync(output, { recursive: true });
  const profile = fs.mkdtempSync(path.join(output, 'hospital-stream-'));
  const child = spawn(process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--enable-precise-memory-info',
      '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const endpoint = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Chrome startup timed out')), 15000);
    let log = '';
    child.once('error', reject);
    child.stderr.on('data', chunk => {
      log += chunk;
      const match = log.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) { clearTimeout(timer); resolve(match[1]); }
    });
  });
  const socket = new WebSocket(endpoint);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true });
  });
  const pending = new Map(), errors = [];
  let next = 0;
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails);
    const entry = pending.get(message.id);
    if (!entry) return;
    pending.delete(message.id); clearTimeout(entry.timer);
    message.error ? entry.reject(new Error(JSON.stringify(message.error))) : entry.resolve(message.result);
  });
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = ++next, timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 180000);
    pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
  const version = await send('Browser.getVersion');
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const command = (method, params) => send(method, params, sessionId);
  const evaluate = async expression => {
    const result = await command('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  };
  await command('Runtime.enable'); await command('Page.enable');
  await command('Emulation.setDeviceMetricsOverride', mobile
    ? { width: 390, height: 844, deviceScaleFactor: 3, mobile: true }
    : { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await command('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: mobile ? 5 : 1 });
  return {
    command, browserCommand: send, evaluate, errors, version, output,
    async navigate(url) {
      // Page.navigate returns before the new execution context exists. Wait
      // for its load event so the ready probe never runs in the old document.
      let timer, loaded;
      const ready = new Promise((resolve, reject) => {
        timer = setTimeout(() => reject(new Error('Page load timed out: ' + url)), 90000);
        loaded = resolve;
      });
      let navigated = false;
      const onLoad = ({ data }) => {
        const message = JSON.parse(data);
        if (message.sessionId !== sessionId) return;
        if (message.method === 'Page.frameNavigated' && !message.params.frame.parentId) navigated = true;
        if (navigated && message.method === 'Page.loadEventFired') loaded();
      };
      socket.addEventListener('message', onLoad);
      try {
        const navigation = await command('Page.navigate', { url });
        if (navigation.errorText) throw new Error(navigation.errorText);
        await ready;
      } finally { clearTimeout(timer); socket.removeEventListener('message', onLoad); }
      return evaluate(`new Promise((resolve,reject)=>{const end=performance.now()+90000;function check(){
        const button=document.getElementById('enter');
        if(button&&!button.disabled)return resolve(true);
        if(button?.textContent.includes('暂不可用')||performance.now()>end)return reject(new Error(document.getElementById('coverHint')?.textContent||'Scene timeout'));
        requestAnimationFrame(check);}check();})`);
    },
    async capture(name) {
      const { data } = await command('Page.captureScreenshot', { format: 'png' });
      const file = path.join(output, name + '.png'); fs.writeFileSync(file, Buffer.from(data, 'base64')); return file;
    },
    async close() {
      socket.close();
      if (child.exitCode === null && child.signalCode === null) {
        const exited = new Promise(resolve => child.once('exit', resolve)); child.kill('SIGTERM');
        const timer = setTimeout(() => child.kill('SIGKILL'), 3000);
        try { await exited; } finally { clearTimeout(timer); }
      }
      child.stderr.destroy();
      try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
      catch (error) { console.error('Temporary Chrome profile cleanup:', error.message); }
    },
  };
}
