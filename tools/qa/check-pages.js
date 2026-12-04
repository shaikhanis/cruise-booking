/**
 * Page health check (dev-only).
 *
 * Usage:
 *   node tools/serve.js 8080            (in another terminal)
 *   node --experimental-websocket tools/qa/check-pages.js [--shots <dir>] [--widths 1440,390] [--only path,path]
 *
 * For every route and viewport width it reports:
 *   - console errors, uncaught exceptions and CSP violations
 *   - network requests that failed or returned >= 400, and any XHR/fetch request
 *   - horizontal overflow (document wider than the viewport)
 *   - broken images and images without an alt attribute
 *   - pages without exactly one <h1>
 */
const fs = require('fs');
const path = require('path');
const { launchBrowser, openTab } = require('./browser');

const BASE_URL = process.env.QA_BASE_URL || 'http://localhost:8080/';

const ROUTES = [
  'index.html',
  'pages/search-results.html',
  'pages/search-results.html?destination=mediterranean&adults=2&children=1',
  'pages/search-results.html?destination=alaska&month=1999-01',
  'pages/search-results.html?view=list&sort=price-low',
  'pages/cruise-details.html?id=TCC1004',
  'pages/tour-details.html',
  'pages/passenger-details.html',
  'pages/payment.html',
  'pages/confirmation.html',
  'pages/booking-failed.html',
  'pages/destinations.html',
  'pages/destination-details.html',
  'pages/cruise-lines.html',
  'pages/ship-details.html',
  'pages/about-us.html',
  'pages/contact-us.html',
  'pages/faq.html',
  'pages/terms-and-conditions.html',
  'pages/privacy-policy.html',
  'pages/cancellation-policy.html',
  '404.html',
  'this-page-does-not-exist'
];

function readArgument(name, fallback) {
  const index = process.argv.indexOf('--' + name);
  return index > -1 ? process.argv[index + 1] : fallback;
}

const PAGE_CHECKS = `(() => {
  const images = Array.from(document.images);
  const overflowing = Array.from(document.querySelectorAll('body *')).filter((el) => {
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    if (style.position === 'fixed' || rect.width === 0) return false;
    if (el.closest('.card-rail, .table-scroll, .gallery__thumbs, .section-tabs, [hidden], dialog:not([open]), .mobile-nav')) return false;
    return rect.right > document.documentElement.clientWidth + 1;
  }).slice(0, 3).map((el) => el.tagName.toLowerCase() + '.' + String(el.className).split(' ').join('.'));
  return {
    title: document.title,
    overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    overflowing: overflowing,
    brokenImages: images.filter((img) => img.complete && img.naturalWidth === 0 && img.loading !== 'lazy').map((img) => img.getAttribute('src')),
    missingAlt: images.filter((img) => !img.hasAttribute('alt')).map((img) => img.getAttribute('src')),
    h1Count: Array.from(document.querySelectorAll('h1')).filter((h) => h.getClientRects().length > 0).length,
    emptyLinks: Array.from(document.querySelectorAll('a')).filter((a) => !a.getAttribute('href') || a.getAttribute('href') === '#').length
  };
})()`;

async function checkRoute(tab, route, width, shotsDir) {
  const problems = [];

  tab.currentRoute = route;
  tab.currentProblems = problems;

  await tab.setViewport(width, 900);
  await tab.navigate(BASE_URL + route);

  // Scroll through the page so lazy images load before checking them
  await tab.evaluate('(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); } window.scrollTo(0, 0); await new Promise(r => setTimeout(r, 200)); })()');

  const result = await tab.evaluate(PAGE_CHECKS);
  const lazyBroken = await tab.evaluate('Array.from(document.images).filter((img) => img.complete && img.naturalWidth === 0).map((img) => img.getAttribute("src"))');

  if (result.overflowX > 0) {
    problems.push('horizontal overflow ' + result.overflowX + 'px ' + result.overflowing.join(', '));
  }
  if (lazyBroken.length) {
    problems.push('broken images: ' + lazyBroken.join(', '));
  }
  if (result.missingAlt.length) {
    problems.push('images without alt: ' + result.missingAlt.join(', '));
  }
  if (result.h1Count !== 1) {
    problems.push('h1 count = ' + result.h1Count);
  }
  if (result.emptyLinks) {
    problems.push(result.emptyLinks + ' links without a real href');
  }

  if (shotsDir) {
    const name = route.replace(/[^a-z0-9]+/gi, '_').slice(0, 80) + '_' + width + '.png';
    await tab.screenshot(path.join(shotsDir, name), true);
  }

  return { title: result.title, problems: problems };
}

async function main() {
  const shotsDir = readArgument('shots', '');
  const widths = readArgument('widths', '1920,1440,1366,1024,768,390,360').split(',').map(Number);
  const only = readArgument('only', '');
  const routes = only ? ROUTES.filter((route) => only.split(',').some((part) => route.indexOf(part) > -1)) : ROUTES;

  if (shotsDir) {
    fs.mkdirSync(shotsDir, { recursive: true });
  }

  const browser = await launchBrowser(9333);
  const tab = await openTab(browser);
  let failures = 0;

  // Collect console errors, exceptions and network problems for the current route
  tab.onEvent(function (method, params) {
    const problems = tab.currentProblems;
    if (!problems) {
      return;
    }
    if (method === 'Runtime.exceptionThrown') {
      problems.push('exception: ' + (params.exceptionDetails.exception ? params.exceptionDetails.exception.description : params.exceptionDetails.text));
    }
    if (method === 'Runtime.consoleAPICalled' && (params.type === 'error' || params.type === 'warning')) {
      problems.push('console.' + params.type + ': ' + params.args.map((arg) => arg.value || arg.description).join(' '));
    }
    if (method === 'Log.entryAdded' && params.entry.level === 'error' && params.entry.url && !/this-page-does-not-exist/.test(params.entry.url)) {
      problems.push('log: ' + params.entry.text + ' ' + params.entry.url);
    }
    if (method === 'Network.requestWillBeSent' && (params.type === 'XHR' || params.type === 'Fetch' || params.type === 'WebSocket')) {
      problems.push('API-style request detected: ' + params.type + ' ' + params.request.url);
    }
    if (method === 'Network.loadingFailed' && !params.canceled) {
      problems.push('request failed: ' + params.errorText);
    }
    if (method === 'Network.responseReceived' && params.response.status >= 400 && !/this-page-does-not-exist/.test(params.response.url)) {
      problems.push('HTTP ' + params.response.status + ' ' + params.response.url);
    }
  });

  for (const route of routes) {
    for (const width of widths) {
      const outcome = await checkRoute(tab, route, width, shotsDir);
      const status = outcome.problems.length ? 'FAIL' : 'ok  ';
      if (outcome.problems.length) {
        failures += 1;
      }
      console.log(status + ' ' + String(width).padStart(4) + '  ' + route + '  – ' + outcome.title);
      outcome.problems.forEach((problem) => console.log('        ' + problem));
    }
  }

  await tab.close();
  browser.close();
  console.log('\n' + (failures ? failures + ' check(s) failed' : 'All checks passed'));
  process.exitCode = failures ? 1 : 0;
}

main().catch(function (error) {
  console.error(error);
  process.exit(1);
});
