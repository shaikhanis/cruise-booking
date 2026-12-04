/**
 * Static booking journey test (dev-only).
 *
 * Usage:
 *   node tools/serve.js 8080            (in another terminal)
 *   node --experimental-websocket tools/qa/booking-journey.js
 *
 * Walks the static demo journey with real clicks and typing:
 *   home search → search results → cruise details (cabin, sailing, guests,
 *   fare) → itinerary page → passenger details (validation) → payment
 *   (validation, promo, card masking) → confirmation, and the failure path.
 * Every page must load without console errors or network/API requests.
 */
const { launchBrowser, openTab, wait } = require('./browser');

const BASE_URL = process.env.QA_BASE_URL || 'http://localhost:8080/';
const results = [];
const problems = [];

function check(name, condition, detail) {
  results.push(Boolean(condition));
  console.log((condition ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  – ' + detail : ''));
}

// Choose an option in one of the site's custom dropdowns (opens it, clicks the option)
function choose(id, value) {
  // value null = the first real option (after the "Select" placeholder)
  const optionSelector = value === null ? '#' + id + '-list li:nth-child(2)' : '#' + id + '-list li[data-value="' + value + '"]';
  return `(() => {
    document.getElementById(${JSON.stringify(id + '-trigger')}).click();
    document.querySelector(${JSON.stringify(optionSelector)}).click();
  })()`;
}

// Fill a field and fire the events jQuery listens to
function fill(id, value) {
  return `(() => { const el = document.getElementById(${JSON.stringify(id)}); el.value = ${JSON.stringify(value)};
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); })()`;
}

function click(selector) {
  return `document.querySelector(${JSON.stringify(selector)}).click()`;
}

async function navigateAndSettle(tab, url) {
  await tab.navigate(url);
  await wait(300);
}

// Wait until the browser is on the expected page and that page has fully loaded (scripts ran)
async function waitForUrl(tab, pattern) {
  for (let i = 0; i < 50; i += 1) {
    const state = await tab.evaluate("({ href: location.href, ready: document.readyState === 'complete' && Boolean(window.TC) })").catch(() => ({ href: '', ready: false }));
    if (pattern.test(state.href) && state.ready) {
      await wait(300);
      return state.href;
    }
    await wait(100);
  }
  return tab.evaluate('location.href');
}

async function main() {
  const browser = await launchBrowser(9261);
  const tab = await openTab(browser);

  tab.onEvent(function (method, params) {
    if (method === 'Runtime.exceptionThrown') {
      problems.push('exception: ' + (params.exceptionDetails.exception ? params.exceptionDetails.exception.description : params.exceptionDetails.text));
    }
    if (method === 'Runtime.consoleAPICalled' && params.type === 'error') {
      problems.push('console.error: ' + params.args.map((arg) => arg.value || arg.description).join(' '));
    }
    if (method === 'Network.requestWillBeSent' && ['XHR', 'Fetch', 'WebSocket'].indexOf(params.type) > -1) {
      problems.push('API-style request: ' + params.request.url);
    }
    if (method === 'Network.responseReceived' && params.response.status >= 400) {
      problems.push('HTTP ' + params.response.status + ' ' + params.response.url);
    }
  });

  await tab.setViewport(1440, 900);

  // 1. Home search
  await navigateAndSettle(tab, BASE_URL + 'index.html');
  await tab.evaluate(click('#search-destination-list li[data-value="mediterranean"]'));
  await tab.evaluate(click('#cruise-search-form button[type=submit]'));
  let href = await waitForUrl(tab, /search-results\.html/);
  check('1. Home search opens search results with the destination', /search-results\.html\?destination=mediterranean&adults=2&children=0$/.test(href), href);
  check('   Results are filtered (3 Mediterranean cruises)', (await tab.evaluate("document.getElementById('results-count').textContent")) === '3 cruises found');

  // 2. Card → cruise details
  await tab.evaluate(click('.cruise-list-item:not([hidden]) .cruise-card__title a'));
  href = await waitForUrl(tab, /cruise-details\.html/);
  check('2. A cruise card opens the static details page', /cruise-details\.html\?id=TCC\d+/.test(href), href);

  // 3. Cruise details: cabin + continue
  await navigateAndSettle(tab, BASE_URL + 'pages/cruise-details.html?id=TCC1004');
  check('3. No modal or backdrop is open on load', await tab.evaluate("!document.querySelector('.modal.show, .modal-backdrop') && !document.body.classList.contains('modal-open')"));
  const cabinInput = await tab.evaluate("(() => { const r = document.querySelector('input[name=cabin]'); return r ? r.id : ''; })()");
  check('   Cabin options are radio buttons in the HTML', Boolean(cabinInput), cabinInput);
  if (cabinInput) {
    await tab.evaluate(`document.getElementById(${JSON.stringify(cabinInput)}).click()`);
    await wait(200);
  }
  const total = await tab.evaluate("(document.querySelector('[data-fare-total], #fare-total, .fare-total') || {}).textContent || ''");
  check('   Fare total is shown after choosing a cabin', /₹[\d,]+/.test(total), total.trim());
  check('   "View full itinerary" links to the itinerary page', await tab.evaluate("Boolean(document.querySelector('a[href=\"tour-details.html\"]'))"));

  await navigateAndSettle(tab, BASE_URL + 'pages/tour-details.html');
  check('4. Itinerary page lists the days (expand all works)', await tab.evaluate(`(() => {
    const button = document.querySelector('[data-accordion-all="open"]');
    if (!button) { return false; }
    button.click();
    const triggers = document.querySelectorAll('.accordion__trigger');
    return triggers.length >= 7 && Array.from(triggers).every((t) => t.getAttribute('aria-expanded') === 'true');
  })()`));

  // 5. Passenger details
  await navigateAndSettle(tab, BASE_URL + 'pages/passenger-details.html');
  await tab.evaluate(click('#traveller-form button[type=submit]'));
  await wait(200);
  const errorCount = await tab.evaluate("document.querySelectorAll('#traveller-form [aria-invalid=true]').length");
  check('5. Empty passenger form is blocked with field errors', errorCount > 10 && /passenger-details/.test(await tab.evaluate('location.href')), errorCount + ' errors');

  const guests = [['guest-0', 'Mr', 'Arjun', 'Kapoor', '1985-06-12', 'male'], ['guest-1', 'Mrs', 'Neha', 'Kapoor', '1987-02-03', 'female'], ['guest-2', 'Master', 'Vihaan', 'Kapoor', '2016-09-20', 'male']];
  for (const [id, title, first, last, dob, gender] of guests) {
    await tab.evaluate(choose(id + '-title', title));
    await tab.evaluate(fill(id + '-first-name', first));
    await tab.evaluate(fill(id + '-last-name', last));
    // Date of birth through the custom calendar: open it, pick year and month, click the day
    await tab.evaluate(`(() => {
      const q = (selector) => document.querySelector(selector);
      q('#${id}-dob-trigger').click();
      q('#${id}-dob-year-trigger').click();
      q('#${id}-dob-year-list li[data-value="${dob.slice(0, 4)}"]').click();
      q('#${id}-dob-month-trigger').click();
      q('#${id}-dob-month-list li[data-value="${Number(dob.slice(5, 7)) - 1}"]').click();
      q('#${id}-dob-calendar [data-date="${dob}"]').click();
    })()`);
    await tab.evaluate(click('#' + id + '-gender-' + gender));
  }
  check('   Dates of birth are chosen with the custom calendar', await tab.evaluate("document.getElementById('guest-2-dob').value === '2016-09-20' && document.getElementById('guest-2-dob-value').textContent === '20 Sep 2016'"));
  await tab.evaluate(fill('contact-email', 'demo.traveller@example.com'));
  await tab.evaluate(fill('contact-mobile', '9876543210'));
  await tab.evaluate(fill('emergency-name', 'Demo Contact'));
  await tab.evaluate(choose('emergency-relation', null));
  await tab.evaluate(fill('emergency-phone', '9123456780'));
  await tab.evaluate(click('#accept-terms'));
  await tab.evaluate(click('#accept-privacy'));
  await tab.evaluate(click('#traveller-form button[type=submit]'));
  href = await waitForUrl(tab, /payment\.html/);
  if (!/payment/.test(href)) {
    console.log('   still invalid: ' + await tab.evaluate("Array.from(document.querySelectorAll('#traveller-form [aria-invalid=true]')).map((el) => el.id + ': ' + (document.getElementById(el.id + '-error') || {}).textContent).join(' | ')"));
  }
  check('6. Valid passenger form continues to payment', /payment\.html/.test(href), href);

  // 7. Payment
  await navigateAndSettle(tab, BASE_URL + 'pages/payment.html');
  await tab.evaluate(click('#pay-button'));
  await wait(200);
  check('7. Empty payment form is blocked', /payment\.html/.test(await tab.evaluate('location.href')) &&
    (await tab.evaluate("document.querySelectorAll('#payment-form [aria-invalid=true]').length")) > 0);

  await tab.evaluate(fill('promo-code', 'SAIL5'));
  await tab.evaluate("(() => { const b = document.querySelector('#promo-apply, [data-apply-promo], #apply-promo'); if (b) { b.click(); } })()");
  await wait(200);

  await tab.evaluate(fill('card-name', 'Arjun Kapoor'));
  await tab.evaluate(fill('card-number', '4111111111111111'));
  check('   Card number is grouped in fours while typing', /^4111 1111 1111 1111$/.test(await tab.evaluate("document.getElementById('card-number').value")));
  await tab.evaluate(fill('card-expiry', '1230'));
  await tab.evaluate(fill('card-cvv', '123'));
  await tab.evaluate(fill('billing-address', '1 Demo Street'));
  await tab.evaluate(fill('billing-city', 'Mumbai'));
  await tab.evaluate(choose('billing-state', null));
  await tab.evaluate(fill('billing-pincode', '400001'));
  await tab.evaluate(click('#scenario-success'));
  await tab.evaluate(click('#accept-payment-terms'));
  await tab.evaluate(click('#pay-button'));
  href = await waitForUrl(tab, /confirmation\.html/);
  check('8. Successful demo payment opens the confirmation page', /confirmation\.html/.test(href), href);
  check('   The URL never contains card details', !/4111|card-number|cvv/i.test(href));
  const confirmation = await tab.evaluate('document.querySelector("main").innerText');
  check('   Confirmation shows only the card last 4', !/4111\s?1111/.test(confirmation));

  // 9. Failure path
  await navigateAndSettle(tab, BASE_URL + 'pages/booking-failed.html?reason=declined&method=credit-card');
  check('9. Failure page offers a retry link to payment', await tab.evaluate("Boolean(document.querySelector('main a[href^=\"payment.html\"]'))"));

  await tab.close();
  browser.close();

  check('10. No console errors, failed requests or API calls', problems.length === 0, problems.slice(0, 5).join(' | '));
  const passed = results.filter(Boolean).length;
  console.log('\n' + passed + '/' + results.length + ' checks passed');
  process.exitCode = passed === results.length ? 0 : 1;
}

main().catch(function (error) {
  console.error(error);
  process.exit(1);
});
