/* =====================================================================
   Thomas Cook Cruises – shared runtime (bundled by tools/build.js)
   00 · CORE – namespace, config, utilities, formatters, data, storage
   Only one global is created: window.TC.
   ===================================================================== */
(function (window, document) {
  'use strict';

  var body = document.body;
  /** @namespace TC */
  var TC = window.TC = window.TC || {};

  TC.root = (body && body.getAttribute('data-root')) || '';
  TC.page = (body && body.getAttribute('data-page')) || '';

  /** Site-wide configuration – edit contact details & pricing constants here. */
  TC.config = {
    brand: 'Thomas Cook Cruises',
    phone: '1800 123 4567',
    phoneHref: 'tel:18001234567',
    email: 'cruises@example.in',
    hours: 'Mon–Sun, 9:00 AM – 9:00 PM IST',
    gstRate: 0.05,
    portChargePerPaxNight: 1200,
    holdMinutes: 15,
    maxTravellers: 9,
    breakpoints: { sm: 576, md: 768, lg: 992, xl: 1400 }
  };

  /* ---------- Small pure utilities ---------- */
  var util = TC.util = {};

  /**
   * Debounce: run fn once input has been quiet for `wait` ms.
   * @param {Function} fn @param {number} wait @returns {Function}
   */
  util.debounce = function (fn, wait) {
    var t;
    return function () { var ctx = this, args = arguments; clearTimeout(t); t = setTimeout(function () { fn.apply(ctx, args); }, wait); };
  };
  /**
   * Throttle: run fn at most once per `wait` ms (leading + trailing).
   * @param {Function} fn @param {number} wait @returns {Function}
   */
  util.throttle = function (fn, wait) {
    var last = 0, timer = null;
    return function () {
      var ctx = this, args = arguments, now = Date.now(), remain = wait - (now - last);
      if (remain <= 0) { clearTimeout(timer); timer = null; last = now; fn.apply(ctx, args); }
      else if (!timer) timer = setTimeout(function () { last = Date.now(); timer = null; fn.apply(ctx, args); }, remain);
    };
  };
  /**
   * rAF throttle for scroll/resize handlers – at most one call per frame.
   * @param {Function} fn @returns {Function}
   */
  util.rafThrottle = function (fn) {
    var queued = false;
    return function () {
      var ctx = this, args = arguments;
      if (queued) return;
      queued = true;
      window.requestAnimationFrame(function () { queued = false; fn.apply(ctx, args); });
    };
  };
  /** @returns {string} unique id with prefix */
  util.uid = (function () { var n = 0; return function (p) { n += 1; return (p || 'tc') + n + Math.random().toString(36).slice(2, 6); }; })();
  /** @returns {boolean} user prefers reduced motion */
  util.reducedMotion = function () { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); };
  /** @param {string} bp key of TC.config.breakpoints @returns {boolean} viewport is below the breakpoint */
  util.below = function (bp) { return window.innerWidth < TC.config.breakpoints[bp]; };
  /** Parse an HTML string into a single element. @param {string} html @returns {Element} */
  util.el = function (html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  /**
   * Delegated event listener.
   * @param {Element|Document} root @param {string} type @param {string} selector @param {Function} handler (event, matchedEl)
   */
  util.on = function (root, type, selector, handler, opts) {
    root.addEventListener(type, function (e) {
      var m = e.target && e.target.closest ? e.target.closest(selector) : null;
      if (m && root.contains(m)) handler.call(m, e, m);
    }, opts || false);
  };
  /** Clamp a number. */
  util.clamp = function (n, min, max) { return Math.max(min, Math.min(max, n)); };
  /** Shallow merge (Object.assign wrapper for clarity). */
  util.extend = function () { return Object.assign.apply(Object, [{}].concat([].slice.call(arguments))); };

  /* ---------- URL & escaping ---------- */
  /** @param {string} p path under assets/images/ @returns {string} */
  TC.img = function (p) { return TC.root + 'assets/images/' + p; };
  /**
   * Build a page link that works on file:// and on a web server.
   * @param {string} page folder slug ('' = home) @param {Object} [params] query params
   */
  TC.url = function (page, params) {
    var href = TC.root + (page ? page + '/index.html' : 'index.html');
    if (params) {
      var q = new URLSearchParams();
      Object.keys(params).forEach(function (k) { if (params[k] !== '' && params[k] != null) q.append(k, params[k]); });
      var s = q.toString();
      if (s) href += '?' + s;
    }
    return href;
  };
  /** @param {string} name query-string key @returns {string|null} */
  TC.qs = function (name) { return new URLSearchParams(window.location.search).get(name); };
  /** HTML-escape any value for safe template interpolation. */
  TC.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  /* ---------- Formatters ---------- */
  var inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  var num = new Intl.NumberFormat('en-IN');
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  TC.MONTHS = MONTHS;
  TC.MONTHS_LONG = MONTHS_LONG;
  TC.fmt = {
    /** @param {number} n @returns {string} ₹1,23,456 */
    price: function (n) { return inr.format(Math.round(n || 0)); },
    /** @param {number} n @returns {string} 1,23,456 */
    number: function (n) { return num.format(Math.round(n || 0)); },
    /** Strict: anything that isn't YYYY-MM-DD returns '' – so the output is always HTML-safe. @param {string} iso @returns {string} 05 Jan 2027 */
    date: function (iso) { if (!/^\d{4}-\d{2}-\d{2}/.test(iso || '')) return ''; var p = String(iso).slice(0, 10).split('-'); return p[2] + ' ' + MONTHS[+p[1] - 1] + ' ' + p[0]; },
    /** @param {string} ym YYYY-MM @returns {string} Jan 2027 */
    month: function (ym) { if (!/^\d{4}-\d{2}/.test(ym || '')) return ''; var p = String(ym).slice(0, 7).split('-'); return MONTHS[+p[1] - 1] + ' ' + p[0]; },
    /** UTC maths so IST never shifts the date. @param {string} iso @param {number} n */
    addDays: function (iso, n) { var p = iso.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + (n || 0))).toISOString().slice(0, 10); },
    nights: function (n) { return n + (n === 1 ? ' Night' : ' Nights'); },
    /** @returns {string} today as YYYY-MM-DD (local) */
    today: function () { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  };

  /* ---------- Data loader: fetch JSON, fall back to JS object on file:// ---------- */
  var dataPromise = null;
  function indexData(d) {
    d.byId = { cruises: {}, ships: {}, lines: {}, destinations: {}, ports: {}, themes: {}, amenities: {}, addons: {} };
    var map = { cruises: 'cruises', ships: 'ships', lines: 'cruiseLines', destinations: 'destinations', ports: 'ports', themes: 'themes', amenities: 'amenities', addons: 'addons' };
    Object.keys(map).forEach(function (k) { d[map[k]].forEach(function (x) { d.byId[k][x.id] = x; }); });
    return d;
  }
  function loadFallback() {
    return new Promise(function (resolve, reject) {
      if (window.CRUISE_DATA) { resolve(window.CRUISE_DATA); return; }
      var s = document.createElement('script');
      s.src = TC.root + 'assets/data/cruises.js';
      s.onload = function () { if (window.CRUISE_DATA) resolve(window.CRUISE_DATA); else reject(new Error('Fallback data missing')); };
      s.onerror = function () { reject(new Error('Unable to load cruise data')); };
      document.head.appendChild(s);
    });
  }
  /** Load and index cruise data once. @returns {Promise<Object>} */
  TC.loadData = function () {
    if (dataPromise) return dataPromise;
    var viaFetch = (window.location.protocol === 'file:' || !window.fetch)
      ? Promise.reject(new Error('file protocol'))
      : fetch(TC.root + 'assets/data/cruises.json', { credentials: 'same-origin' }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      });
    dataPromise = viaFetch.catch(loadFallback).then(indexData);
    return dataPromise;
  };

  /* ---------- Storage (wrapped: storage can be blocked) ---------- */
  function read(store, key, def) { try { var v = store.getItem(key); return v ? JSON.parse(v) : def; } catch (e) { return def; } }
  function write(store, key, val) { try { store.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; } }
  function remove(store, key) { try { store.removeItem(key); } catch (e) { /* ignore */ } }
  var ss = (function () { try { return window.sessionStorage; } catch (e) { return null; } })();
  var ls = (function () { try { return window.localStorage; } catch (e) { return null; } })();
  TC.storage = { read: read, write: write, remove: remove, session: ss, local: ls };

  /**
   * Booking in progress – sessionStorage "tcc_booking".
   * { cruiseId, sailingDate, cabinType, guests:{adults,children,infants}, passengers:[], contact:{}, addons:[{id}],
   *   coupon:{code,discount}, holdExpires, bookingId, payment:{method,brand,last4}, paidAt, status, total }
   * Privacy: passport numbers stored masked only; card number / CVV never stored.
   */
  TC.booking = {
    get: function () { return read(ss, 'tcc_booking', {}); },
    set: function (obj) { write(ss, 'tcc_booking', obj); return obj; },
    update: function (patch) { return TC.booking.set(util.extend(TC.booking.get(), patch)); },
    clear: function () { remove(ss, 'tcc_booking'); }
  };
  TC.lastBooking = {
    get: function () { return read(ss, 'tcc_last_booking', null); },
    set: function (o) { write(ss, 'tcc_last_booking', o); }
  };
  /** Summaries of completed bookings – localStorage "tcc_bookings" (no sensitive fields). */
  TC.myBookings = {
    list: function () { return read(ls, 'tcc_bookings', []); },
    add: function (b) { var l = TC.myBookings.list().filter(function (x) { return x.bookingId !== b.bookingId; }); l.unshift(b); write(ls, 'tcc_bookings', l.slice(0, 50)); },
    update: function (id, patch) { write(ls, 'tcc_bookings', TC.myBookings.list().map(function (x) { return x.bookingId === id ? util.extend(x, patch) : x; })); }
  };
  /** Wishlist – localStorage "tcc_wishlist" (cruise ids). */
  TC.wishlist = {
    list: function () { return read(ls, 'tcc_wishlist', []); },
    has: function (id) { return TC.wishlist.list().indexOf(id) > -1; },
    toggle: function (id) {
      var l = TC.wishlist.list(), i = l.indexOf(id);
      if (i > -1) l.splice(i, 1); else l.push(id);
      write(ls, 'tcc_wishlist', l);
      if (TC.updateWishCount) TC.updateWishCount();
      return i === -1;
    }
  };
  /** Mock auth – localStorage "tcc_user": {name, role:'b2c'|'b2b', agency?}. Never stores passwords. */
  TC.user = {
    get: function () { return read(ls, 'tcc_user', null); },
    login: function (u) { write(ls, 'tcc_user', u); },
    logout: function () { remove(ls, 'tcc_user'); }
  };

  /** Mask a document number, keeping the last 4 characters. */
  TC.mask = function (s) { s = String(s || ''); return s.length <= 4 ? s : s.slice(0, -4).replace(/./g, '•') + s.slice(-4); };
  /** Mask an email: a•••@domain.com */
  TC.maskEmail = function (e) { e = String(e || ''); var i = e.indexOf('@'); return i < 1 ? e : e.charAt(0) + '•••' + e.slice(i); };
  /** Mask a phone: ••••••3210 */
  TC.maskPhone = function (p) { p = String(p || '').replace(/\D/g, ''); return p.length <= 4 ? p : p.slice(0, -4).replace(/./g, '•') + p.slice(-4); };
})(window, document);
