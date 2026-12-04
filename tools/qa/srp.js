/**
 * Search results page (SRP) behaviour test (dev-only).
 *
 * Usage:
 *   node tools/serve.js 8080            (in another terminal)
 *   node --experimental-websocket tools/qa/srp.js
 *
 * Covers: default state (filters closed, 9 cards, 3 per row), Load more,
 * filter panel open/close (2 ↔ 3 columns), grid/list view, filters, chips,
 * clear all, sorting, counts, empty state, mobile drawer, tablet columns,
 * lazy loading, skeletons, Owl Carousel navigation, console errors.
 */
const { launchBrowser, openTab, wait } = require('./browser');

const BASE_URL = process.env.QA_BASE_URL || 'http://localhost:8080/';
const SRP_URL = BASE_URL + 'pages/search-results.html';
const results = [];
const consoleErrors = [];
// True while scripts are blocked on purpose (their load errors are expected)
let ignoreErrors = false;

function check(name, condition, detail) {
  results.push({ name: name, passed: Boolean(condition) });
  console.log((condition ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  – ' + detail : ''));
}

/* ---------- Page expressions ---------- */

const CARD_COUNT = "document.querySelectorAll('#results-list > .cruise-list-item:not([hidden])').length";
const VIEW_MODE = "document.getElementById('srp').getAttribute('data-view-mode')";

// Columns = number of distinct card positions on the first row
const COLUMN_COUNT = `(() => {
  const items = Array.from(document.querySelectorAll('#results-list > .cruise-list-item:not([hidden])'));
  if (!items.length) { return 0; }
  const firstTop = Math.round(items[0].getBoundingClientRect().top);
  return items.filter((item) => Math.abs(Math.round(item.getBoundingClientRect().top) - firstTop) < 4).length;
})()`;

const STATE = `({
  cards: ${CARD_COUNT},
  columns: ${COLUMN_COUNT},
  count: document.getElementById('results-count').textContent,
  progress: document.getElementById('results-progress').textContent,
  loadMoreVisible: !document.getElementById('load-more').hidden && !document.getElementById('results-more').hidden,
  filtersExpanded: document.getElementById('filters-toggle').getAttribute('aria-expanded'),
  panelVisible: getComputedStyle(document.getElementById('filters')).display !== 'none' &&
    document.getElementById('filters').getBoundingClientRect().width > 0,
  url: location.search
})`;

const PRICES = "Array.from(document.querySelectorAll('#results-list > li:not([hidden]) .cruise-card__price')).map((e) => Number(e.lastChild.textContent.replace(/[^0-9]/g, '')))";
const NIGHTS = "Array.from(document.querySelectorAll('#results-list > li:not([hidden]) .meta-list li:first-child')).map((e) => parseInt(e.textContent, 10))";
const DATES = "Array.from(document.querySelectorAll('#results-list > li:not([hidden]) .meta-list li:nth-child(3)')).map((e) => Date.parse(e.textContent.replace('Next: ', '')))";

function isSorted(values, direction) {
  return values.every((value, index) => index === 0 || (direction === 'asc' ? values[index - 1] <= value : values[index - 1] >= value));
}

function click(selector) {
  return `document.querySelector(${JSON.stringify(selector)}).click()`;
}

function setSort(value) {
  return `(() => { const s = document.getElementById('sort-select'); s.value = ${JSON.stringify(value)}; s.dispatchEvent(new Event('change', { bubbles: true })); })()`;
}

async function settle(tab, ms) {
  await wait(ms || 450);
}

/* ---------- Test sections ---------- */

async function testDesktop(tab) {
  await tab.setViewport(1440, 900);
  await tab.navigate(SRP_URL);

  let state = await tab.evaluate(STATE);
  check('1. SRP opens with results', state.count === '24 cruises found', state.count);
  check('2. Filters are closed by default', state.filtersExpanded === 'false' && !state.panelVisible);
  check('3. Exactly 9 cards are shown initially', state.cards === 9, state.cards);
  check('4. Desktop grid shows 3 cards per row', state.columns === 3, state.columns);
  check('   No pagination exists', await tab.evaluate("!document.querySelector('.pagination__list, .results-pagination, [data-page]:not(body)')"));
  check('   Progress shows 9 of 24', state.progress === 'Showing 9 of 24 cruises', state.progress);

  // Load more
  await tab.evaluate(click('#load-more'));
  await settle(tab);
  state = await tab.evaluate(STATE);
  check('5–6. Load more adds the next 9 cards (18)', state.cards === 18, state.cards);
  check('   Focus moves to the first new card', await tab.evaluate("document.activeElement === document.querySelectorAll('#results-list .cruise-card__title a')[9]"));

  await tab.evaluate(click('#load-more'));
  await settle(tab);
  state = await tab.evaluate(STATE);
  check('7. Loading continues until all 24 are shown', state.cards === 24, state.cards);
  check('8. Load more disappears when nothing remains', !(await tab.evaluate("!document.getElementById('load-more').hidden")));
  check('   Completed state is shown', state.progress === 'You have seen all 24 cruises', state.progress);

  // Filter panel
  await tab.evaluate(click('#filters-toggle'));
  await settle(tab);
  state = await tab.evaluate(STATE);
  check('9. Filter panel opens', state.filtersExpanded === 'true' && state.panelVisible);
  check('10. Open filters give 2 cards per row', state.columns === 2, state.columns);
  check('   Filter button widens into the panel header (300px), panel attached below', await tab.evaluate(`(() => {
    const toggle = document.getElementById('filters-toggle').getBoundingClientRect();
    const panel = document.querySelector('.filters__panel').getBoundingClientRect();
    return Math.round(toggle.width) === 300 && Math.abs(panel.top - toggle.bottom) < 2 && Math.abs(panel.left - toggle.left) < 2;
  })()`));
  check('   Opening filters keeps the visible count (24)', state.cards === 24, state.cards);

  await tab.evaluate(click('#filters-toggle'));
  await settle(tab);
  state = await tab.evaluate(STATE);
  check('11. Filter panel closes', state.filtersExpanded === 'false' && !state.panelVisible);
  check('12. Closed filters restore 3 cards per row', state.columns === 3, state.columns);

  // Grid / list
  await tab.evaluate(click('[data-view="list"]'));
  await settle(tab);
  state = await tab.evaluate(STATE);
  const listLayout = await tab.evaluate(`(() => {
    const card = document.querySelector('#results-list .cruise-card');
    const media = card.querySelector('.cruise-card__media').getBoundingClientRect();
    const body = card.querySelector('.cruise-card__body').getBoundingClientRect();
    const price = card.querySelector('.cruise-card__pricing').getBoundingClientRect();
    return media.right <= body.left + 1 && body.right <= price.left + 1;
  })()`);
  check('13–14. List view shows 1 card per row', state.columns === 1, state.columns);
  check('   List card: image left, details middle, price right', listLayout);
  check('   List button shows the active state', await tab.evaluate("document.querySelector('[data-view=list]').getAttribute('aria-pressed') === 'true'"));
  check('   Switching view keeps the visible count (24)', state.cards === 24, state.cards);

  await tab.evaluate(click('#filters-toggle'));
  await settle(tab);
  check('   List view stays list with filters open', (await tab.evaluate(STATE)).columns === 1 && (await tab.evaluate(VIEW_MODE)) === 'list');
  await tab.evaluate(click('#filters-toggle'));
  await settle(tab);
  check('   Bug check: list → open filters → close filters is still list', (await tab.evaluate(STATE)).columns === 1 &&
    (await tab.evaluate(VIEW_MODE)) === 'list' && (await tab.evaluate("document.querySelector('[data-view=list]').getAttribute('aria-pressed')")) === 'true');

  // View mode survives sorting, filtering and Load more
  await tab.evaluate(setSort('price-high'));
  await settle(tab, 300);
  check('   Sorting keeps list view', (await tab.evaluate(VIEW_MODE)) === 'list' && (await tab.evaluate(STATE)).columns === 1);
  await tab.evaluate(click('#filters-toggle'));
  await tab.evaluate(click('#filter-destination-caribbean'));
  await settle(tab, 300);
  check('   Filtering keeps list view (filters open)', (await tab.evaluate(VIEW_MODE)) === 'list' && (await tab.evaluate(STATE)).columns === 1);
  await tab.evaluate(click('.filters__applied-clear'));
  await settle(tab, 300);
  await tab.evaluate(click('#filters-toggle'));
  await tab.evaluate(click('#load-more'));
  await settle(tab, 300);
  check('   Load more keeps list view', (await tab.evaluate(VIEW_MODE)) === 'list' && (await tab.evaluate(CARD_COUNT)) === 18);
  await tab.evaluate(setSort('recommended'));
  await settle(tab, 300);
  await tab.evaluate(click('#load-more'));
  await tab.evaluate(click('#load-more'));
  await settle(tab, 300);

  await tab.evaluate(click('[data-view="grid"]'));
  await settle(tab);
  check('15. Back to grid view (3 per row)', (await tab.evaluate(STATE)).columns === 3);

  // The four layout combinations, set directly through the buttons
  const matrix = [['grid', false, 3], ['grid', true, 2], ['list', false, 1], ['list', true, 1]];
  for (const [view, open, columns] of matrix) {
    await tab.evaluate(click('[data-view="' + view + '"]'));
    const isOpen = (await tab.evaluate("document.getElementById('filters-toggle').getAttribute('aria-expanded')")) === 'true';
    if (isOpen !== open) {
      await tab.evaluate(click('#filters-toggle'));
    }
    await settle(tab, 300);
    check('   Matrix: ' + view + ' + filters ' + (open ? 'open' : 'closed') + ' → ' + columns + ' per row',
      (await tab.evaluate(STATE)).columns === columns && (await tab.evaluate(VIEW_MODE)) === view);
  }
  if ((await tab.evaluate("document.getElementById('filters-toggle').getAttribute('aria-expanded')")) === 'true') {
    await tab.evaluate(click('#filters-toggle'));
  }
  await tab.evaluate(click('[data-view="grid"]'));
  await settle(tab, 300);

  // Filters
  await tab.evaluate(click('#filters-toggle'));
  await settle(tab);
  const alaskaCount = await tab.evaluate("Number(document.querySelector('[data-count-for=\"filter-destination-alaska\"]').textContent)");
  await tab.evaluate(click('#filter-destination-alaska'));
  await settle(tab);
  state = await tab.evaluate(STATE);
  check('20. Option count matches the results it gives', state.count === alaskaCount + ' cruises found', state.count + ' vs ' + alaskaCount);
  check('   A filter change resets to the first results', state.cards <= 9 && !/show=/.test(state.url), state.url);

  await tab.evaluate(click('#filter-destination-norwegian-fjords'));
  await settle(tab);
  const destinations = await tab.evaluate("Array.from(document.querySelectorAll('#results-list > li:not([hidden]) .meta-list li:nth-child(4)')).map((e) => e.textContent.trim())");
  state = await tab.evaluate(STATE);
  check('16. Multiple filters apply (Alaska + Norwegian Fjords)',
    destinations.length > 0 && destinations.every((name) => name === 'Alaska' || name === 'Norwegian Fjords'), destinations.join(', '));
  check('   Applied filter chips are shown', (await tab.evaluate("document.querySelectorAll('#active-filters .filter-chip').length")) === 2);
  check('   Filters button shows the active count', (await tab.evaluate("document.getElementById('filters-count').textContent")) === '2');

  await tab.evaluate(click('[data-filter-group="duration"] .filter-group__toggle'));
  await settle(tab, 350);
  check('   Accordion section expands', await tab.evaluate("document.querySelector('[data-filter-group=\"duration\"] .filter-group__toggle').getAttribute('aria-expanded') === 'true'"));
  const durationEnabled = await tab.evaluate("Array.from(document.querySelectorAll('#filters-form input[name=duration]')).find((i) => !i.disabled).id");
  await tab.evaluate(click('#' + durationEnabled));
  await settle(tab);
  const combined = await tab.evaluate(STATE);
  check('   Filters across groups combine (destination + nights)', combined.cards > 0 && Number(combined.count.split(' ')[0]) <= Number(state.count.split(' ')[0]), combined.count);

  await tab.evaluate(click('#active-filters [data-chip-value="alaska"]'));
  await settle(tab);
  check('17. Removing one chip removes that filter', !(await tab.evaluate("document.getElementById('filter-destination-alaska').checked")) &&
    (await tab.evaluate("document.querySelectorAll('#active-filters .filter-chip').length")) === 2, await tab.evaluate("Array.from(document.querySelectorAll('#active-filters .filter-chip')).map((c) => c.dataset.chipValue).join() + ' alaska:' + document.getElementById('filter-destination-alaska').checked"));

  await tab.evaluate("document.querySelector('[data-filter-group=\"ship\"] .filter-group__toggle').click()");
  await tab.evaluate(`(() => { const box = document.getElementById('filter-search-ship'); box.value = 'azure'; box.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  const shipOptions = await tab.evaluate("Array.from(document.querySelectorAll('[data-filter-group=ship] .filter-option')).filter((o) => !o.hidden).map((o) => o.textContent.toLowerCase())");
  check('   Search inside a long list narrows the options', shipOptions.length > 0 && shipOptions.every((text) => text.includes('azure')), shipOptions.length + ' shown');

  await tab.evaluate(click('.filters__applied-clear'));
  await settle(tab);
  state = await tab.evaluate(STATE);
  check('18. Clear all restores every cruise', state.count === '24 cruises found' && (await tab.evaluate("document.querySelectorAll('#active-filters .filter-chip').length")) === 0, state.count);

  await tab.evaluate(click('.filters__applied-clear'));
  await settle(tab);
  await tab.evaluate(click('#filters-toggle'));

  // Category tabs (quick filters)
  await tab.evaluate(click('[data-category="bestseller"]'));
  await settle(tab, 300);
  check('   Category tab filters the results (Bestsellers: 6)', (await tab.evaluate(STATE)).count === '6 cruises found' &&
    (await tab.evaluate("document.querySelector('[data-category=bestseller]').getAttribute('aria-pressed')")) === 'true');
  await tab.evaluate(click('[data-category=""]'));
  await settle(tab, 300);
  check('   "All cruises" tab restores every cruise', (await tab.evaluate(STATE)).count === '24 cruises found');

  // Compare
  await tab.evaluate(click('#compare-toggle'));
  await tab.evaluate("document.querySelectorAll('#results-list [data-compare-id]')[0].click()");
  await tab.evaluate("document.querySelectorAll('#results-list [data-compare-id]')[1].click()");
  await settle(tab, 300);
  check('   Compare: tray shows 2 selected', (await tab.evaluate("!document.getElementById('compare-tray').hidden && document.getElementById('compare-count').textContent")) === '2 of 3 selected');
  await tab.evaluate("document.querySelectorAll('#results-list [data-compare-id]')[2].click()");
  await tab.evaluate("document.querySelectorAll('#results-list [data-compare-id]')[3].click()");
  await settle(tab, 300);
  check('   Compare: a 4th cruise is refused', (await tab.evaluate("document.querySelectorAll('#results-list [data-compare-id]:checked').length")) === 3);
  await tab.evaluate(click('#compare-open'));
  await settle(tab, 600);
  check('   Compare: table opens with 3 cruises', (await tab.evaluate("document.querySelectorAll('#compareModal.show .compare-table thead th').length")) === 4);
  await tab.evaluate("bootstrap.Modal.getInstance(document.getElementById('compareModal')).hide()");
  await settle(tab, 500);
  await tab.evaluate(click('#compare-toggle'));
  await settle(tab, 200);
  check('   Compare: turning it off clears the tray', await tab.evaluate("document.getElementById('compare-tray').hidden && !document.body.classList.contains('has-compare-tray')"));

  // Sorting (all 24 loaded so the whole order is checked)
  const sorts = [['price-low', PRICES, 'asc'], ['price-high', PRICES, 'desc'], ['duration-short', NIGHTS, 'asc'], ['duration-long', NIGHTS, 'desc'], ['departure', DATES, 'asc']];
  for (const [sortId, expression, direction] of sorts) {
    await tab.evaluate(setSort(sortId));
    await settle(tab, 300);
    check('19. Sort ' + sortId + ' resets to 9 results', (await tab.evaluate(CARD_COUNT)) === 9);
    await tab.evaluate(click('#load-more'));
    await tab.evaluate(click('#load-more'));
    await settle(tab, 300);
    const values = await tab.evaluate(expression);
    check('    Sort ' + sortId + ' order is correct over all 24', values.length === 24 && isSorted(values, direction), values.slice(0, 5).join(','));
  }
  await tab.evaluate(setSort('price-low'));
  const firstOrder = await tab.evaluate("Array.from(document.querySelectorAll('#results-list .cruise-list-item')).map((e) => e.dataset.cruiseId).join()");
  await tab.evaluate(setSort('recommended'));
  await tab.evaluate(setSort('price-low'));
  check('   Sorting is stable (same order every time)', firstOrder === (await tab.evaluate("Array.from(document.querySelectorAll('#results-list .cruise-list-item')).map((e) => e.dataset.cruiseId).join()")));

  // Empty state
  await tab.navigate(SRP_URL + '?destination=alaska&port=mumbai');
  state = await tab.evaluate(STATE);
  check('21. Empty state appears with no results', state.cards === 0 && (await tab.evaluate("!document.getElementById('results-empty').hidden")) && !state.loadMoreVisible);
  await tab.evaluate(click('#results-empty [data-clear-filters]'));
  await settle(tab);
  check('   Empty state "Clear all filters" recovers results', (await tab.evaluate(CARD_COUNT)) === 9);

  // Lazy loading
  await tab.navigate(SRP_URL);
  const loading = await tab.evaluate(`(() => {
    const images = Array.from(document.querySelectorAll('#results-list .cruise-card__image'));
    return {
      eager: images.slice(0, 3).every((i) => i.loading === 'eager'),
      priority: images[0].getAttribute('fetchpriority') === 'high' && images.filter((i) => i.getAttribute('fetchpriority')).length === 1,
      lazy: images.slice(3).every((i) => i.loading === 'lazy'),
      sized: images.every((i) => i.getAttribute('width') && i.getAttribute('height') && i.alt)
    };
  })()`);
  check('23. First row images load eagerly, the first with high priority', loading.eager && loading.priority);
  check('    Other card images are lazy, all sized with alt text', loading.lazy && loading.sized);

  // Static page: every card is in the HTML, so no skeletons are needed
  check('24. All 24 cruise cards are in the HTML (static), no skeletons', (await tab.evaluate("document.querySelectorAll('#results-list > .cruise-list-item').length")) === 24 &&
    (await tab.evaluate("document.querySelectorAll('[data-skeleton], .skeleton-card').length")) === 0);
}

async function testMobile(tab) {
  await tab.setViewport(390, 844);
  await tab.navigate(SRP_URL);
  let state = await tab.evaluate(STATE);
  check('22. Mobile: one card per row', state.columns === 1, state.columns);

  // Chrome starts lazy images ~1250px before they scroll into view, so this
  // is checked on a phone, where the 9th card is several screens down
  const ninthImageLoaded = "performance.getEntriesByType('resource').some((r) => r.name === document.querySelectorAll('#results-list .cruise-card__image')[8].src)";
  check('23. Below-the-fold card image is not downloaded at first', !(await tab.evaluate(ninthImageLoaded)));
  await tab.evaluate("document.querySelectorAll('#results-list .cruise-card')[8].scrollIntoView()");
  await settle(tab, 1200);
  check('    It downloads when scrolled into view', await tab.evaluate(ninthImageLoaded));
  await tab.evaluate('window.scrollTo(0, 0)');
  check('    Mobile: compact "← Cruise Search" bar replaces the header', await tab.evaluate("getComputedStyle(document.querySelector('.srp_header')).display !== 'none' && getComputedStyle(document.querySelector('.header')).display === 'none'"));
  check('    Mobile: no horizontal overflow', (await tab.evaluate('document.documentElement.scrollWidth')) <= 390);

  await tab.evaluate(click('#filters-toggle'));
  await settle(tab);
  const drawer = await tab.evaluate(`({
    open: document.getElementById('filters').classList.contains('is-open'),
    locked: document.body.classList.contains('is-scroll-locked'),
    focusInside: document.querySelector('.filters__panel').contains(document.activeElement),
    onScreen: document.querySelector('.filters__panel').getBoundingClientRect().left >= 0
  })`);
  check('    Mobile: filter drawer opens, locks scroll and holds focus', drawer.open && drawer.locked && drawer.focusInside && drawer.onScreen, JSON.stringify(drawer));

  await tab.evaluate(click('#filter-destination-caribbean'));
  await settle(tab);
  check('    Mobile: drawer button shows the live result count', /^Show \d+ cruises?$/.test(await tab.evaluate("document.getElementById('filters-apply').textContent")));
  await tab.evaluate("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))");
  await settle(tab);
  check('    Mobile: Escape closes the drawer and returns focus', !(await tab.evaluate("document.getElementById('filters').classList.contains('is-open')")) &&
    (await tab.evaluate("document.activeElement.id === 'filters-toggle' && !document.body.classList.contains('is-scroll-locked')")));

  await tab.evaluate(click('[data-view="list"]'));
  await settle(tab);
  check('    Mobile: list view is a compact horizontal card', await tab.evaluate(`(() => {
    const card = document.querySelector('#results-list .cruise-card');
    return card.querySelector('.cruise-card__media').getBoundingClientRect().right <= card.querySelector('.cruise-card__body').getBoundingClientRect().left + 1;
  })()`));

  await tab.setViewport(768, 1024);
  await tab.navigate(SRP_URL);
  check('    Tablet: two cards per row', (await tab.evaluate(STATE)).columns === 2);
  await tab.setViewport(320, 640);
  await tab.navigate(SRP_URL + '?view=list');
  check('    320px: no horizontal overflow in list view', (await tab.evaluate('document.documentElement.scrollWidth')) <= 320);
}

async function testCarousel(tab) {
  await tab.setViewport(1440, 900);
  await tab.navigate(BASE_URL + 'index.html');
  const before = await tab.evaluate(`(() => {
    const carousel = document.getElementById('home-featured');
    const next = carousel.querySelector('.owl-next');
    return {
      loaded: carousel.classList.contains('owl-loaded'),
      instances: document.querySelectorAll('#home-featured .owl-stage-outer').length,
      role: next.getAttribute('role'),
      label: next.getAttribute('aria-label'),
      prevDisabled: carousel.querySelector('.owl-prev').getAttribute('aria-disabled'),
      transform: carousel.querySelector('.owl-stage').style.transform
    };
  })()`);
  check('25. Owl Carousel initialises once on the home page', before.loaded && before.instances === 1);
  check('    Arrows are labelled buttons (no role="presentation")', before.role === null && /Next/.test(before.label) && before.prevDisabled === 'true', JSON.stringify(before));
  await tab.evaluate("document.querySelector('#home-featured .owl-next').click()");
  await settle(tab, 800);
  const after = await tab.evaluate("({ transform: document.querySelector('#home-featured .owl-stage').style.transform, prevDisabled: document.querySelector('#home-featured .owl-prev').getAttribute('aria-disabled') })");
  check('    Next arrow moves the carousel', after.transform !== before.transform && after.prevDisabled === 'false', after.transform);
  check('    No skeletons left on the home page', (await tab.evaluate("document.querySelectorAll('[data-skeleton]').length")) === 0);
}

async function testRoute(tab) {
  await tab.setViewport(1440, 900);
  await tab.navigate(SRP_URL + '?adults=2&children=1&ages=9');
  const href = await tab.evaluate("document.querySelector('#results-list .cruise-card .btn_primary').getAttribute('href')");
  await tab.navigate(new URL(href, SRP_URL).href);
  check('27. Card link opens the static cruise details page', /cruise-details\.html\?id=\w+/.test(href) &&
    (await tab.evaluate("document.querySelector('h1') !== null && document.title.indexOf('not found') === -1")), href);
}

(async function main() {
  const browser = await launchBrowser(9241);
  const tab = await openTab(browser);

  tab.onEvent(function (method, params) {
    if (ignoreErrors) {
      return;
    }
    if (method === 'Runtime.exceptionThrown') {
      consoleErrors.push(params.exceptionDetails.exception ? params.exceptionDetails.exception.description : params.exceptionDetails.text);
    }
    if (method === 'Log.entryAdded' && params.entry.level === 'error' && !/ERR_BLOCKED_BY_CLIENT/.test(params.entry.text)) {
      consoleErrors.push(params.entry.text);
    }
    if (method === 'Runtime.consoleAPICalled' && params.type === 'error') {
      consoleErrors.push(params.args.map((arg) => arg.value || arg.description).join(' '));
    }
  });

  try {
    await testDesktop(tab);
    ignoreErrors = true;
    ignoreErrors = false;
    await testMobile(tab);
    await testCarousel(tab);
    await testRoute(tab);
  } catch (error) {
    check('Test run finished without a script error', false, error.message);
  }

  check('26. No console errors', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));

  await tab.close();
  browser.close();

  const failed = results.filter((result) => !result.passed);
  console.log('\n' + (results.length - failed.length) + '/' + results.length + ' checks passed');
  process.exit(failed.length ? 1 : 0);
})();
