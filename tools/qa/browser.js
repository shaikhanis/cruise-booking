/**
 * Minimal Chrome DevTools Protocol client used by the QA scripts.
 * Dev-only – not deployed. Requires Node 20+ started with
 * `--experimental-websocket` (Node 22+ has WebSocket built in) and a local
 * Chrome or Edge installation.
 */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const BROWSER_PATHS = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].filter(Boolean);

function wait(ms) {
  return new Promise(function (resolve) {
    setTimeout(resolve, ms);
  });
}

async function launchBrowser(port) {
  const executable = BROWSER_PATHS.find(function (candidate) {
    return fs.existsSync(candidate);
  });

  if (!executable) {
    throw new Error('Chrome or Edge not found. Set CHROME_PATH.');
  }

  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cruise-qa-'));
  const child = spawn(executable, [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--hide-scrollbars',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + profileDir,
    'about:blank'
  ], { stdio: 'ignore' });

  // Wait for the DevTools endpoint
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const response = await fetch('http://127.0.0.1:' + port + '/json/version');
      if (response.ok) {
        return {
          port: port,
          close: function () {
            child.kill();
          }
        };
      }
    } catch (error) {
      // not ready yet
    }
    await wait(200);
  }

  child.kill();
  throw new Error('Browser did not start.');
}

/** Open a new tab and return a small promise-based CDP session. */
async function openTab(browser) {
  const response = await fetch('http://127.0.0.1:' + browser.port + '/json/new?about:blank', { method: 'PUT' });
  const target = await response.json();
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  const pending = new Map();
  const listeners = [];
  let nextId = 1;

  await new Promise(function (resolve, reject) {
    socket.onopen = resolve;
    socket.onerror = reject;
  });

  socket.onmessage = function (event) {
    const message = JSON.parse(event.data);

    if (message.id && pending.has(message.id)) {
      const handlers = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) {
        handlers.reject(new Error(message.error.message));
      } else {
        handlers.resolve(message.result);
      }
      return;
    }

    listeners.forEach(function (listener) {
      listener(message.method, message.params || {});
    });
  };

  function send(method, params) {
    const id = nextId;
    nextId += 1;
    socket.send(JSON.stringify({ id: id, method: method, params: params || {} }));
    return new Promise(function (resolve, reject) {
      pending.set(id, { resolve: resolve, reject: reject });
    });
  }

  /** Evaluate an expression in the page and return its value. */
  async function evaluate(expression) {
    const result = await send('Runtime.evaluate', {
      expression: expression,
      awaitPromise: true,
      returnByValue: true
    });

    if (result.exceptionDetails) {
      throw new Error('Evaluate failed: ' + (result.exceptionDetails.exception && result.exceptionDetails.exception.description));
    }
    return result.result.value;
  }

  async function navigate(url) {
    let loaded = false;
    const listener = function (method) {
      if (method === 'Page.loadEventFired') {
        loaded = true;
      }
    };
    listeners.push(listener);
    await send('Page.navigate', { url: url });

    for (let attempt = 0; attempt < 100 && !loaded; attempt += 1) {
      await wait(100);
    }
    listeners.splice(listeners.indexOf(listener), 1);
    await wait(300);
  }

  async function setViewport(width, height) {
    await send('Emulation.setDeviceMetricsOverride', {
      width: width,
      height: height || 900,
      deviceScaleFactor: 1,
      mobile: width < 768
    });
  }

  async function screenshot(filePath, fullPage) {
    let clip;

    if (fullPage) {
      const size = await evaluate('({ width: document.documentElement.clientWidth, height: document.documentElement.scrollHeight })');
      clip = { x: 0, y: 0, width: size.width, height: Math.min(size.height, 12000), scale: 1 };
    }

    const result = await send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: Boolean(fullPage),
      clip: clip
    });
    fs.writeFileSync(filePath, Buffer.from(result.data, 'base64'));
  }

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Network.enable');

  return {
    send: send,
    evaluate: evaluate,
    navigate: navigate,
    setViewport: setViewport,
    screenshot: screenshot,
    onEvent: function (listener) {
      listeners.push(listener);
    },
    close: async function () {
      socket.close();
      await fetch('http://127.0.0.1:' + browser.port + '/json/close/' + target.id).catch(function () {});
    }
  };
}

module.exports = {
  launchBrowser: launchBrowser,
  openTab: openTab,
  wait: wait
};
