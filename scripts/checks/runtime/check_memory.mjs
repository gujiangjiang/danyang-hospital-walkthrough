import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { browserSession } from '../shared/browser-session.mjs';

const cases = [
  ...(process.env.TEST_BASELINE_URL ? [['baseline', process.env.TEST_BASELINE_URL]] : []),
  ['current', process.env.TEST_URL || new URL('../../../dist/index.html', import.meta.url).href],
];
const results = [];
for (const [label, url] of cases) {
  const browser = await browserSession({ mobile: true });
  try {
    await browser.command('Page.addScriptToEvaluateOnNewDocument', { source: `
      window.__memoryAudit={canvases:[],buffers:new Map(),tasks:[]};
      const audit=window.__memoryAudit,seen=new WeakSet(),original=HTMLCanvasElement.prototype.getContext;
      new PerformanceObserver(list=>{for(const t of list.getEntries())audit.tasks.push({start:t.startTime,duration:t.duration});}).observe({type:'longtask',buffered:true});
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        const context=original.call(this,type,...args);
        if(context&&type==='2d'&&!seen.has(this)){seen.add(this);audit.canvases.push(new WeakRef(this));}
        if(context&&(type==='webgl2'||type==='webgl')&&!context.__memoryAudited){
          const gl=context,bound=new Map();gl.__memoryAudited=true;
          const bind=gl.bindBuffer.bind(gl),data=gl.bufferData.bind(gl),del=gl.deleteBuffer.bind(gl);
          gl.bindBuffer=(target,buffer)=>{bound.set(target,buffer);return bind(target,buffer);};
          gl.bufferData=(target,size,...args)=>{if(bound.get(target))audit.buffers.set(bound.get(target),typeof size==='number'?size:size?.byteLength||0);return data(target,size,...args);};
          gl.deleteBuffer=buffer=>{audit.buffers.delete(buffer);return del(buffer);};
        }
        return context;
      };
    ` });
    await browser.navigate(url);
    await browser.evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
    await browser.command('HeapProfiler.collectGarbage');
    const metrics = await browser.evaluate(`(()=>{
      const audit=window.__memoryAudit,canvases=audit.canvases.map(ref=>ref.deref()).filter(Boolean);
      return {readyAtMs:performance.now(),coarse:matchMedia('(pointer:coarse)').matches,
        canvasCount:canvases.length,canvasRGBABytes:canvases.reduce((sum,c)=>sum+c.width*c.height*4,0),
        gpuBufferBytes:[...audit.buffers.values()].reduce((a,b)=>a+b,0),gpuBufferCount:audit.buffers.size,
        longestTaskMs:Math.max(0,...audit.tasks.map(t=>t.duration)),longTasks:audit.tasks};
    })()`);
    const heap = await browser.command('Runtime.getHeapUsage');
    const processInfo = (await browser.browserCommand('SystemInfo.getProcessInfo')).processInfo;
    const rss = process.platform === 'darwin' ? processInfo.filter(p => ['renderer', 'GPU'].includes(p.type)).map(p => {
      const value = Number(execFileSync('ps', ['-o', 'rss=', '-p', String(p.id)], { encoding: 'utf8' }).trim());
      return { type: p.type, bytes: value * 1024 };
    }) : [];
    assert.deepEqual(browser.errors, []);
    results.push({ label, url, browser: browser.version.product, device: { width: 390, height: 844, dpr: 3, touch: true },
      ...metrics, heap, largestRendererRSSBytes: Math.max(0, ...rss.filter(p => p.type === 'renderer').map(p => p.bytes)),
      gpuProcessRSSBytes: Math.max(0, ...rss.filter(p => p.type === 'GPU').map(p => p.bytes)),
      note: 'Mac Chrome touch emulation, not an iPhone measurement. RSS values include engine/driver overhead and must not be added to the buffer/canvas estimates.' });
  } finally { await browser.close(); }
}
const output = process.env.TEST_ARTIFACTS || path.join(os.tmpdir(), 'opencode');
fs.mkdirSync(output, { recursive: true });
const file = path.join(output, 'memory-validation.json');
fs.writeFileSync(file, JSON.stringify(results, null, 2));
console.log(JSON.stringify({ file, results }, null, 2));
