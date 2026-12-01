/* Dev-only: rasterise assets/images/brand/og-image.svg → og-image.png (1200x630) with local headless Chrome.
   Usage: node --experimental-websocket tools/rasterize-og.js */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9800 + Math.floor(Math.random() * 100);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = path.join(__dirname, '..', 'assets', 'images', 'brand', 'og-image.png');

(async () => {
  const server = spawn(process.execPath, [path.join(__dirname, 'serve.js'), String(PORT + 1)]);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'tcog-'));
  const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, 'about:blank']);
  let t;
  for (let i = 0; i < 40 && !t; i++) { await sleep(250); try { t = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((x) => x.type === 'page'); } catch (e) { /* wait */ } }
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0; const p = new Map();
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && p.has(m.id)) { p.get(m.id)(m.result); p.delete(m.id); } });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; p.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `http://127.0.0.1:${PORT + 1}/assets/images/brand/og-image.svg` });
  await sleep(1500);
  const s = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(OUT, Buffer.from(s.data, 'base64'));
  console.log('Wrote', OUT, fs.statSync(OUT).size, 'bytes');
  ws.close(); chrome.kill(); server.kill();
})();
