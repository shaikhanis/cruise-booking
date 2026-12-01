/* Dev-only interaction tester: runs a JSON list of steps in headless Chrome against tools/serve.js.
   Usage: node --experimental-websocket tools/qa-flow.js <outDir> <steps.json>
   steps.json: { "page": "index.html", "width": 1440, "height": 900, "steps": [
       { "eval": "JS expression (may return a value / Promise)", "label": "what" },
       { "click": "css selector" }, { "key": "Escape" | "ArrowDown" | "Tab" ... },
       { "type": "text" }, { "wait": 300 }, { "shot": "name" } ] }
   Prints each step result plus console errors. */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const [outDir, stepsFile] = process.argv.slice(2);
const spec = JSON.parse(fs.readFileSync(stepsFile, 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = 9500 + Math.floor(Math.random() * 300);
fs.mkdirSync(outDir, { recursive: true });

(async () => {
  const server = spawn(process.execPath, [path.join(__dirname, 'serve.js'), String(PORT + 1)]);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'tcflow-'));
  const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, 'about:blank']);
  let t;
  for (let i = 0; i < 40 && !t; i++) { await sleep(250); try { t = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((x) => x.type === 'page'); } catch (e) { /* wait */ } }
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0; const pend = new Map(); const logs = [];
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result || m); pend.delete(m.id); return; }
    if (m.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split('\n')[0]);
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) logs.push('CONSOLE ' + m.params.args.map((a) => a.value ?? a.description).join(' '));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') logs.push('LOG ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
  });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
  // test what most users see: animations on (override with QA_REDUCED=1)
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: process.env.QA_REDUCED ? 'reduce' : 'no-preference' }] });
  await send('Emulation.setDeviceMetricsOverride', { width: spec.width || 1440, height: spec.height || 900, deviceScaleFactor: 1, mobile: (spec.width || 1440) < 992 });
  await send('Page.navigate', { url: `http://127.0.0.1:${PORT + 1}/${spec.page}` });
  await sleep(spec.loadWait || 2000);
  const evaluate = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    return r.exceptionDetails ? 'ERR ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text).split('\n')[0] : r.result?.value;
  };
  for (const st of spec.steps) {
    if (st.eval) console.log(`• ${st.label || st.eval.slice(0, 60)} →`, JSON.stringify(await evaluate(st.eval)));
    if (st.click) {
      const box = await evaluate(`(() => { const e = document.querySelector(${JSON.stringify(st.click)}); if (!e) return null; e.scrollIntoView({block:'center'}); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
      if (!box) { console.log(`• click ${st.click} → NOT FOUND`); continue; }
      await sleep(120);
      for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: box[0], y: box[1], button: 'left', clickCount: 1, pointerType: 'mouse' });
      console.log(`• click ${st.click}`);
    }
    if (st.key) {
      const map = { Escape: 27, Enter: 13, Tab: 9, ArrowDown: 40, ArrowUp: 38, ArrowLeft: 37, ArrowRight: 39, Home: 36, End: 35, ' ': 32 };
      for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: st.key, code: st.key, windowsVirtualKeyCode: map[st.key] || 0, text: type === 'keyDown' && st.key === 'Enter' ? '\r' : undefined });
      console.log(`• key ${st.key}`);
    }
    if (st.type) { await send('Input.insertText', { text: st.type }); console.log(`• type "${st.type}"`); }
    if (st.wait) await sleep(st.wait);
    if (st.shot) {
      const s = await send('Page.captureScreenshot', { format: 'jpeg', quality: 70 });
      fs.writeFileSync(path.join(outDir, st.shot + '.jpg'), Buffer.from(s.data, 'base64'));
      console.log(`• shot ${st.shot}.jpg`);
    }
  }
  console.log(logs.length ? 'CONSOLE ISSUES:\n  ' + [...new Set(logs)].join('\n  ') : 'No console errors');
  ws.close(); chrome.kill(); server.kill();
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* ignore */ }
})();
