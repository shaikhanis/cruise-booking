/* Dev-only QA helper (not shipped to users).
   Drives local headless Chrome over the DevTools protocol to:
   - capture full-page screenshots at given widths
   - report console errors / uncaught exceptions / failed resource loads
   - detect horizontal overflow (document wider than viewport)
   Usage: node --experimental-websocket tools/qa-shot.js <outDir> <page[?query]>... <width>... [--noshot]
   Example: node --experimental-websocket tools/qa-shot.js ./shots index.html search-result/index.html 360 768 1024 1440 */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ROOT = path.resolve(__dirname, '..').replace(/\\/g, '/');
const args = process.argv.slice(2);
const outDir = args.shift();
const noShot = args.includes('--noshot');
const maxH = +((args.find((a) => a.startsWith('--maxh=')) || '').split('=')[1] || 9000);
const pages = args.filter((a) => !/^\d+$/.test(a) && !a.startsWith('--'));
const widths = args.filter((a) => /^\d+$/.test(a)).map(Number);
fs.mkdirSync(outDir, { recursive: true });
const PORT = 9300 + Math.floor(Math.random() * 500);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const HTTP = PORT + 1;
  const server = spawn(process.execPath, [path.join(__dirname, 'serve.js'), String(HTTP)]);
  await sleep(400);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'tcqa-'));
  const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
    '--allow-file-access-from-files', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, 'about:blank']);
  let target;
  for (let i = 0; i < 40 && !target; i++) {
    await sleep(250);
    try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page'); } catch (e) { /* not ready */ }
  }
  if (!target) { console.error('Chrome did not start'); chrome.kill(); process.exit(1); }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0; const pending = new Map(); let logs = [];
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m); pending.delete(m.id); return; }
    if (m.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split('\n')[0]);
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(m.params.type)) logs.push('CONSOLE.' + m.params.type + ' ' + m.params.args.map((a) => a.value ?? a.description).join(' '));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') logs.push('LOG ' + m.params.entry.text + (m.params.entry.url ? ' ' + m.params.entry.url : ''));
  });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
  // test what most users see: animations on (override with QA_REDUCED=1)
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: process.env.QA_REDUCED ? 'reduce' : 'no-preference' }] });
  // Web-vitals style metrics collected from page start
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__qa={cls:0,lcp:0,longTasks:0,tbt:0,shifts:[]};
    try{new PerformanceObserver(l=>{for(const e of l.getEntries()){if(!e.hadRecentInput){window.__qa.cls+=e.value; if(e.value>0.001) window.__qa.shifts.push('@'+Math.round(e.startTime)+'ms '+(e.sources||[]).map(s=>(s.node&&s.node.nodeName?(s.node.nodeName.toLowerCase()+(s.node.id?'#'+s.node.id:'')+(s.node.className&&typeof s.node.className==='string'?'.'+s.node.className.split(' ')[0]:'')):'?')+'['+Math.round(s.previousRect.y)+'→'+Math.round(s.currentRect.y)+' h'+Math.round(s.previousRect.height)+'→'+Math.round(s.currentRect.height)+']').join('+')+':'+e.value.toFixed(3));}}}).observe({type:'layout-shift',buffered:true});
    new PerformanceObserver(l=>{const e=l.getEntries().pop(); if(e) window.__qa.lcp=Math.round(e.startTime);}).observe({type:'largest-contentful-paint',buffered:true});
    new PerformanceObserver(l=>{for(const e of l.getEntries()){window.__qa.longTasks++; window.__qa.tbt+=Math.max(0,e.duration-50);}}).observe({type:'longtask',buffered:true});}catch(e){}` });

  for (const pg of pages) {
    for (const w of widths) {
      logs = [];
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 992 });
      await send('Network.clearBrowserCache');
      await send('Page.navigate', { url: process.env.QA_FILE ? `file:///${ROOT}/${pg}` : `http://127.0.0.1:${HTTP}/${pg}` });
      if (process.env.QA_EARLY) {
        await sleep(+process.env.QA_EARLY);
        const e = await send('Page.captureScreenshot', { format: 'jpeg', quality: 50 });
        if (e.data) fs.writeFileSync(path.join(outDir, pg.replace(/[/?=&.]+/g, '_') + '-' + w + '-early.jpg'), Buffer.from(e.data, 'base64'));
      }
      await sleep(2200);
      const r = await send('Runtime.evaluate', { returnByValue: true, expression: `(() => {
        const de = document.documentElement; const vw = de.clientWidth;
        const wide = [...document.querySelectorAll('body *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.right > vw + 1 && getComputedStyle(e).position !== 'fixed' && !e.closest('.owl-stage, .owl-stage-outer, .tc_carousel_track, .mobile_menu, [aria-hidden=true], .tc_tabs, .table-responsive, .scroll_x, .tc_popover, .svg_sprite'); })
          .slice(0, 4).map(e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\\s+/).slice(0,2).join('.') : '') + ' r=' + Math.round(e.getBoundingClientRect().right));
        const imgs = [...document.images].filter(i => i.complete && i.naturalWidth === 0 && i.loading !== 'lazy').map(i => i.getAttribute('src')).slice(0, 5);
        const noAlt = [...document.images].filter(i => !i.hasAttribute('alt')).length;
        const smallEls = [...document.querySelectorAll('a, button, input, select, [role=tab]')].filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && (b.height < 24) && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.breadcrumb_nav, p, li, td, .footer, .rating, .meta_row, label'); });
        const small = smallEls.length; const smallList = smallEls.slice(0, 6).map(e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + '.' + String(e.className).trim().split(/\s+/).slice(0,2).join('.') + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height));
        const q = window.__qa || {};
        return { cls: +(q.cls||0).toFixed(3), lcp: q.lcp, longTasks: q.longTasks, tbt: Math.round(q.tbt||0), shifts: (q.shifts||[]).slice(0,4), inlineStyles: document.querySelectorAll('main [style]:not(.tc_carousel):not(.hero_carousel_root):not(.ripple):not(.hero_slide_media)').length, scrollW: de.scrollWidth, vw, h: de.scrollHeight, wide, brokenImgs: imgs, noAlt, smallTargets: small, smallList, title: document.title, h1: document.querySelectorAll('h1').length };
      })()` });
      const v = r.result?.value || {};
      const overflow = v.scrollW > v.vw;
      let shotName = '';
      if (!noShot) {
        const h = Math.min(v.h || 2000, maxH);
        await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 992 });
        await sleep(400);
        const s = await send('Page.captureScreenshot', { format: 'jpeg', quality: 60, captureBeyondViewport: false });
        if (!s.data) { console.log('   screenshot error:', JSON.stringify(s).slice(0, 300)); continue; }
        shotName = pg.replace(/[/?=&.]+/g, '_') + '-' + w + '.jpg';
        fs.writeFileSync(path.join(outDir, shotName), Buffer.from(s.data, 'base64'));
      }
      console.log(`${overflow || logs.length || v.cls > 0.1 || (v.brokenImgs || []).length ? 'WARN' : 'OK  '} ${pg} @${w} h=${v.h} h1=${v.h1} overflow=${overflow ? v.scrollW + '>' + v.vw + ' ' + v.wide.join(', ') : 'no'} CLS=${v.cls} LCP=${v.lcp}ms longTasks=${v.longTasks} TBT=${v.tbt}ms styleAttrs=${v.inlineStyles} noAlt=${v.noAlt} smallTargets=${v.smallTargets}${process.env.QA_SMALL && v.smallTargets ? ' [' + v.smallList.join(' | ') + ']' : ''}` +
        ((v.shifts || []).length && v.cls > 0.01 ? `
   shifts: ${v.shifts.join(', ')}` : '') + ((v.brokenImgs || []).length ? `\n   broken imgs: ${v.brokenImgs.join(', ')}` : '') + (logs.length ? '\n   ' + [...new Set(logs)].join('\n   ') : ''));
    }
  }
  ws.close(); chrome.kill(); server.kill();
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* ignore */ }
})();
