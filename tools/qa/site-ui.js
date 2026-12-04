/**
 * Shared UI test (dev-only): header, menus, modals, forms and sliders.
 *
 * Usage:
 *   node tools/serve.js 8080            (in another terminal)
 *   node --experimental-websocket tools/qa/site-ui.js
 */
const fs = require('fs');
const path = require('path');
const { launchBrowser, openTab, wait } = require('./browser');

const BASE_URL = process.env.QA_BASE_URL || 'http://localhost:8080/';
const ROOT = path.resolve(__dirname, '..', '..');
const PAGES = ['index.html', '404.html'].concat(fs.readdirSync(path.join(ROOT, 'pages')).filter((name) => name.endsWith('.html')).map((name) => 'pages/' + name));
const results = [];
const problems = [];

function check(name, condition, detail) {
  results.push(Boolean(condition));
  console.log((condition ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  – ' + detail : ''));
}

function click(selector) {
  return `document.querySelector(${JSON.stringify(selector)}).click()`;
}

const OPEN_ON_LOAD = `({
  modals: document.querySelectorAll('.modal.show').length,
  backdrops: document.querySelectorAll('.modal-backdrop, .custom-backdrop.show').length,
  locked: document.body.classList.contains('modal-open') || document.body.classList.contains('menu-open') || getComputedStyle(document.body).overflow === 'hidden',
  loader: !document.getElementById('page-loader').hidden
})`;

async function main() {
  const browser = await launchBrowser(9271);
  const tab = await openTab(browser);

  tab.onEvent(function (method, params) {
    if (method === 'Runtime.exceptionThrown') {
      problems.push('exception: ' + (params.exceptionDetails.exception ? params.exceptionDetails.exception.description : params.exceptionDetails.text));
    }
    if (method === 'Runtime.consoleAPICalled' && params.type === 'error') {
      problems.push('console.error: ' + params.args.map((arg) => arg.value || arg.description).join(' '));
    }
  });

  // 1. Initial state of every page: nothing open, nothing locked
  await tab.setViewport(1440, 900);
  const dirty = [];
  for (const page of PAGES) {
    await tab.navigate(BASE_URL + page);
    const state = await tab.evaluate(OPEN_ON_LOAD);
    if (state.modals || state.backdrops || state.locked || state.loader) {
      dirty.push(page + ' ' + JSON.stringify(state));
    }
  }
  check('1. No modal, backdrop, loader or scroll lock on load (' + PAGES.length + ' pages)', dirty.length === 0, dirty.join(' | '));

  // 2. Header (desktop)
  await tab.navigate(BASE_URL + 'pages/faq.html');
  const header = await tab.evaluate(`({
    height: Math.round(document.querySelector('header.header').getBoundingClientRect().height),
    position: getComputedStyle(document.querySelector('header.header')).position,
    agent: document.querySelector('.nav-right.d-md-block .user_btn .full_name').textContent.trim(),
    agentVisible: document.querySelector('.nav-right.d-md-block .user_btn').getBoundingClientRect().width > 0,
    customerId: document.querySelector('.profile_dropdown [data-customer-id]').textContent.trim()
  })`);
  check('2. Header: 84px, static, signed-in agent shown', header.height === 84 && header.position !== 'fixed' && header.agentVisible && header.agent === 'Rahul Mehta', JSON.stringify(header));
  check('   Customer ID is masked (last 4 only)', /^•{4}\d{4}$/.test(header.customerId), header.customerId);

  await tab.evaluate(click('.has-megamenu > a'));
  await wait(200);
  check('3. Holidays mega menu opens on click', await tab.evaluate("document.querySelector('.holiday_megaMenu').classList.contains('open') && document.querySelector('.has-megamenu > a').getAttribute('aria-expanded') === 'true'"));
  await tab.evaluate("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))");
  check('   Escape closes it', await tab.evaluate("!document.querySelector('.holiday_megaMenu').classList.contains('open')"));

  await tab.evaluate(click('.nav-right.d-md-block .user_btn'));
  await wait(150);
  check('4. Agent profile menu opens with Customer ID, bookings and log out', await tab.evaluate(`(() => {
    const menu = document.getElementById('profile-menu-desktop');
    const text = menu.textContent;
    return menu.classList.contains('open') && /Change Customer ID/.test(text) && /My Onbehalf Bookings/.test(text) && /Adhoc Bookings/.test(text) && /Log Out/.test(text);
  })()`));

  // 3. Change Customer ID modal
  await tab.evaluate(click('#profile-menu-desktop a[href="#customerIdModal"]'));
  await wait(500);
  check('5. Change Customer ID opens its modal (menu closes)', await tab.evaluate("document.getElementById('customerIdModal').classList.contains('show') && !document.getElementById('profile-menu-desktop').classList.contains('open')"));
  await tab.evaluate("document.getElementById('customer-id-input').value = 'ab'");
  await tab.evaluate(click('#customer-id-form button[type=submit]'));
  check('   Too-short ID shows an error', (await tab.evaluate("document.getElementById('customer-id-error').textContent")).length > 0);
  await tab.evaluate("(() => { const i = document.getElementById('customer-id-input'); i.value = 'CUST987654'; i.dispatchEvent(new Event('input', { bubbles: true })); })()");
  await tab.evaluate(click('#customer-id-form button[type=submit]'));
  await wait(500);
  check('   Valid ID: modal closes, header shows ••••7654, input cleared', await tab.evaluate(`(() => {
    const shown = Array.from(document.querySelectorAll('[data-customer-id]')).every((el) => el.textContent === '\\u2022\\u2022\\u2022\\u20227654');
    return shown && !document.getElementById('customerIdModal').classList.contains('show') && document.getElementById('customer-id-input').value === '';
  })()`));

  // 4. Login modal (opened from Log Out)
  await tab.evaluate(click('.nav-right.d-md-block .user_btn'));
  await tab.evaluate(click('#profile-menu-desktop .btn_logout'));
  await wait(500);
  check('6. Log Out opens the agent login modal', await tab.evaluate("document.getElementById('loginModal').classList.contains('show')"));
  await tab.evaluate("(() => { const i = document.getElementById('login-identity'); i.value = '12345'; i.dispatchEvent(new Event('input', { bubbles: true })); })()");
  await tab.evaluate("document.querySelector('[data-login-step=identify]').requestSubmit()");
  check('   Invalid mobile number is rejected', /10-digit/.test(await tab.evaluate("document.getElementById('login-identity-error').textContent")));
  await tab.evaluate("(() => { const i = document.getElementById('login-identity'); i.value = 'agent@example.com'; i.dispatchEvent(new Event('input', { bubbles: true })); })()");
  await tab.evaluate("document.querySelector('[data-login-step=identify]').requestSubmit()");
  check('   Valid email moves to the OTP step (address partly masked)', await tab.evaluate("!document.querySelector('[data-login-step=otp]').hidden && document.querySelector('[data-otp-target]').textContent === 'a\\u2022\\u2022\\u2022@example.com'"));
  await tab.evaluate("document.querySelectorAll('.otp_fill input').forEach((input, i) => { input.value = String(i + 1); input.dispatchEvent(new Event('input', { bubbles: true })); })");
  await tab.evaluate("document.querySelector('[data-login-step=otp]').requestSubmit()");
  check('   OTP step ends on the static demo notice (no sign-in performed)', await tab.evaluate("!document.querySelector('[data-login-step=success]').hidden"));
  await tab.evaluate("bootstrap.Modal.getInstance(document.getElementById('loginModal')).hide()");
  await wait(500);
  check('   Closing resets the modal and leaves no backdrop', await tab.evaluate("!document.querySelector('.modal-backdrop') && !document.body.classList.contains('modal-open') && !document.querySelector('[data-login-step=identify]').hidden"));

  // 5. Footer and newsletter
  check('7. Footer has the six reference column groups', await tab.evaluate(`(() => {
    const text = document.querySelector('footer.footer').textContent;
    return ['About the Site', 'Products & Services', 'Quick Links', 'Sitemaps', 'Trending Holiday Theme', 'Travel Guidelines'].every((title) => text.indexOf(title) > -1);
  })()`));
  await tab.evaluate("document.getElementById('newsletter-email').value = 'not-an-email'");
  await tab.evaluate("document.getElementById('newsletter-form').requestSubmit()");
  await wait(200);
  check('   Newsletter rejects an invalid email', await tab.evaluate("document.getElementById('site-toast').classList.contains('tc-toast--error')"));

  // 6. Home: search bar, guests, sliders, reviews section
  await tab.navigate(BASE_URL + 'index.html');
  check('8. Home sliders start once each (Owl), no autoplay', await tab.evaluate("document.querySelectorAll('[data-carousel].owl-loaded').length === document.querySelectorAll('[data-carousel]').length && document.querySelectorAll('.owl-carousel .owl-carousel').length === 0"));
  check('   Why Customers Love Thomas Cook: 4 stats and review slider', await tab.evaluate("document.querySelectorAll('.customer_love .stats_item').length === 4 && document.querySelector('.customer_slide.owl-loaded') !== null"));
  await tab.evaluate(click('.tc-guests__trigger'));
  await tab.evaluate(click('[data-guest-step="children"][data-change="1"]'));
  check('9. Guest selector adds a child and asks for the age', await tab.evaluate("document.querySelector('[data-guest-summary]').textContent === '2 Adults, 1 Child' && !document.querySelector('[data-child-age=\"1\"]').hidden"));
  await tab.evaluate(click('[data-guest-done]'));
  check('   "Done" needs the child age', (await tab.evaluate("document.querySelector('[data-guest-error]').textContent")).length > 0);
  await tab.evaluate("(() => { const s = document.getElementById('child-age-1'); s.value = '9'; })()");
  await tab.evaluate(click('[data-guest-done]'));
  await tab.evaluate(click('#search-port-list li[data-value="mumbai"]'));
  await tab.evaluate(click('#cruise-search-form button[type=submit]'));
  // Wait until the results page has loaded and its script has run
  for (let i = 0; i < 50; i += 1) {
    const ready = await tab.evaluate("/search-results/.test(location.href) && document.readyState === 'complete' && Boolean(window.jQuery)").catch(() => false);
    if (ready) {
      break;
    }
    await wait(100);
  }
  await wait(300);
  const href = await tab.evaluate('location.href');
  check('10. Search submits only the filled fields to the results page', /search-results\.html\?port=mumbai&adults=2&children=1&childAge1=9$/.test(href), href);
  check('    Results show Mumbai departures', await tab.evaluate("document.getElementById('filter-port-mumbai').checked && document.querySelector('[data-criteria=port]').textContent === 'Mumbai, India'"), await tab.evaluate("location.href + ' ' + document.readyState + ' ' + (document.getElementById('filter-port-mumbai') || {}).checked + ' ' + (document.querySelector('[data-criteria=port]') || {}).textContent"));

  // 6b. Layering: open dropdowns are on top of everything below them
  const TOPMOST_PANEL = `(() => {
    const panel = Array.from(document.querySelectorAll('.tc-select__panel, .tc-guests__panel')).find((el) => !el.hidden);
    const box = panel.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = Math.min(box.bottom - 12, window.innerHeight - 12);
    return panel.contains(document.elementFromPoint(x, y));
  })()`;
  await tab.navigate(BASE_URL + 'index.html');
  await tab.evaluate("window.scrollTo(0, 250); document.querySelector('#search-destination').closest('[data-select]').querySelector('.tc-select__trigger').click()");
  check('    Home search dropdown opens above the sections below it', await tab.evaluate(TOPMOST_PANEL));
  await tab.navigate(BASE_URL + 'pages/search-results.html');
  await tab.evaluate("document.getElementById('modify-search-toggle').click(); document.querySelector('#search-port').closest('[data-select]').querySelector('.tc-select__trigger').click()");
  check('    Modify-search dropdown opens above the sticky toolbar and results', await tab.evaluate(TOPMOST_PANEL));
  await tab.evaluate("document.getElementById('compare-toggle').click(); document.querySelectorAll('[data-compare-id]')[0].click(); window.scrollTo(0, 900)");
  await wait(200);
  check('    Floating buttons sit above the compare tray (no overlap)', await tab.evaluate(`(() => {
    const tray = document.getElementById('compare-tray').getBoundingClientRect();
    const buttons = document.querySelector('.fixed_btn').getBoundingClientRect();
    return !document.getElementById('compare-tray').hidden && buttons.bottom <= tray.top;
  })()`));

  // 7. Mobile menu
  await tab.setViewport(390, 844);
  await tab.navigate(BASE_URL + 'pages/about-us.html');
  await tab.evaluate(click('.menu_btn'));
  await wait(200);
  check('11. Mobile menu opens with backdrop, locks the page, shows the agent', await tab.evaluate("document.getElementById('mobile-menu').classList.contains('open') && !document.getElementById('menu-backdrop').hidden && document.body.classList.contains('menu-open') && /Rahul Mehta/.test(document.getElementById('mobile-menu').textContent)"));
  await tab.evaluate(click('#menu-backdrop'));
  await wait(200);
  check('    Backdrop click closes it and unlocks the page', await tab.evaluate("!document.getElementById('mobile-menu').classList.contains('open') && document.getElementById('menu-backdrop').hidden && !document.body.classList.contains('menu-open')"));

  // 8. FAQ accordion
  await tab.setViewport(1440, 900);
  await tab.navigate(BASE_URL + 'pages/faq.html');
  await tab.evaluate(click('.accordion__trigger'));
  check('12. Accordion item opens and closes', await tab.evaluate("(() => { const t = document.querySelector('.accordion__trigger'); const open = t.getAttribute('aria-expanded') === 'true' && !document.getElementById(t.getAttribute('aria-controls')).hidden; t.click(); return open && t.getAttribute('aria-expanded') === 'false'; })()"));

  await tab.close();
  browser.close();

  check('13. No console errors', problems.length === 0, problems.slice(0, 5).join(' | '));
  const passed = results.filter(Boolean).length;
  console.log('\n' + passed + '/' + results.length + ' checks passed');
  process.exitCode = passed === results.length ? 0 : 1;
}

main().catch(function (error) {
  console.error(error);
  process.exit(1);
});
