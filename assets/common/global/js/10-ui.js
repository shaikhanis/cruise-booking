/* =====================================================================
   10 · UI – icons, feedback, busy buttons, ripple, lazy images,
        scroll reveal, counters, lazy-init, header shrink
   ===================================================================== */
(function (TC, window, document) {
  'use strict';
  var U = TC.util;

  /* ---------- Icons (inline SVG sprite, #i-<name>) ---------- */
  var COLOR_SUFFIX = { primary: 'ic_primary', white: 'ic_white', gold: 'ic_gold', danger: 'ic_danger', success: 'ic_success', navy: 'ic_navy' };
  /**
   * Render a sprite icon. Accepts legacy names with colour suffix (e.g. "check-primary").
   * @param {string} name @param {string} [cls] extra classes @param {string} [label] accessible label (omit for decorative)
   * @returns {string} SVG markup
   */
  TC.icon = function (name, cls, label) {
    var m = /^(.*)-(primary|white|gold|danger|success|navy)$/.exec(name), base = name, color = '';
    if (m) { base = m[1]; color = COLOR_SUFFIX[m[2]]; }
    if (base === 'star') color = color || 'ic_star';
    if (base === 'heart-fill') color = color || 'ic_heart';
    var a11y = label ? ' role="img" aria-label="' + TC.esc(label) + '"' : ' aria-hidden="true" focusable="false"';
    return '<svg class="ic ' + color + ' ' + (cls || '') + '" width="20" height="20"' + a11y + '><use href="#i-' + base + '"></use></svg>';
  };
  /** Path to an individual icon file (for <img> / CSS backgrounds). */
  TC.iconSrc = function (name) { return TC.img('icons/' + name + '.svg'); };

  /** Star rating markup. @param {number} rating @param {number} [count] */
  TC.stars = function (rating, count) {
    var full = Math.round(rating), s = '';
    for (var i = 1; i <= 5; i++) s += TC.icon('star', i <= full ? 'ic_star' : 'ic_star_empty');
    return '<span class="rating" role="img" aria-label="Rated ' + rating + ' out of 5' + (count ? ' from ' + count + ' reviews' : '') + '">' +
      '<span class="stars" aria-hidden="true">' + s + '</span><span aria-hidden="true">' + Number(rating).toFixed(1) + (count ? ' <span class="count">(' + count + ')</span>' : '') + '</span></span>';
  };

  /* ---------- Live region & toast ---------- */
  var live;
  /** Announce a message to screen readers (polite). @param {string} msg */
  TC.announce = function (msg) {
    if (!live) { live = document.createElement('div'); live.className = 'visually-hidden'; live.setAttribute('aria-live', 'polite'); live.setAttribute('role', 'status'); document.body.appendChild(live); }
    live.textContent = '';
    window.setTimeout(function () { live.textContent = msg; }, 60);
  };
  /** Show a toast. @param {string} msg @param {'success'|'error'|''} [type] */
  TC.toast = function (msg, type) {
    var wrap = document.querySelector('.toast_wrap');
    if (!wrap) { wrap = U.el('<div class="toast_wrap" role="status" aria-live="polite"></div>'); document.body.appendChild(wrap); }
    var t = U.el('<div class="toast_msg ' + (type || '') + '"></div>');
    t.textContent = msg;
    wrap.appendChild(t);
    window.setTimeout(function () { t.classList.add('is_leaving'); window.setTimeout(function () { t.remove(); }, 320); }, 3200);
  };

  /* ---------- Busy buttons & double-submit guard ---------- */
  /**
   * Toggle a button's loading state (spinner, disabled, aria-busy).
   * @param {Element|jQuery} btn @param {boolean} busy
   */
  TC.setBusy = function (btn, busy) {
    btn = btn && btn.jquery ? btn[0] : btn;
    if (!btn) return;
    btn.classList.toggle('is_busy', !!busy);
    btn.disabled = !!busy;
    btn.setAttribute('aria-busy', busy ? 'true' : 'false');
  };
  /**
   * Validate + submit a form once: prevents double submit and shows a busy state.
   * handler(form, event) may return a Promise; the button stays busy until it settles.
   * @param {HTMLFormElement|jQuery} form @param {Function} handler @param {{validate?:boolean}} [opts]
   */
  TC.guardSubmit = function (form, handler, opts) {
    form = form && form.jquery ? form[0] : form;
    if (!form) return;
    opts = opts || {};
    form.setAttribute('novalidate', '');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (form.dataset.busy === '1') return;
      if (opts.validate !== false && !TC.validateForm(form)) return;
      var btn = form.querySelector('[type="submit"]');
      form.dataset.busy = '1';
      TC.setBusy(btn, true);
      // Promise.resolve().then(): a synchronous throw in handler also lands in catch, so the form never stays busy
      Promise.resolve().then(function () { return handler(form, e); }).catch(function (err) { if (window.console) console.warn('[TC] ' + (err && err.message)); })
        .then(function () { form.dataset.busy = ''; TC.setBusy(btn, false); });
    });
  };

  /* ---------- CSP-safe actions (no inline onclick): [data-retry] reloads, [data-print] prints ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-retry], [data-print]');
    if (!t) return;
    if (t.hasAttribute('data-retry')) window.location.reload(); else window.print();
  });

  /* ---------- Ripple on buttons (transform/opacity only) ---------- */
  document.addEventListener('pointerdown', function (e) {
    var btn = e.target.closest && e.target.closest('.btn');
    if (!btn || btn.disabled || U.reducedMotion()) return;
    var r = btn.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2.2;
    var s = document.createElement('span');
    s.className = 'ripple';
    s.style.width = s.style.height = size + 'px';
    s.style.left = (e.clientX - r.left - size / 2) + 'px';
    s.style.top = (e.clientY - r.top - size / 2) + 'px';
    btn.appendChild(s);
    s.addEventListener('animationend', function () { s.remove(); });
  }, { passive: true });

  /* ---------- Visibility helpers ---------- */
  var hasIO = 'IntersectionObserver' in window;
  /**
   * Run cb once when el first comes near the viewport (lazy-init heavy widgets).
   * @param {Element} el @param {Function} cb @param {string} [margin='200px']
   */
  TC.whenVisible = function (el, cb, margin) {
    if (!el) return;
    if (!hasIO) { cb(el); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { io.disconnect(); cb(el); } });
    }, { rootMargin: margin || '200px 0px' });
    io.observe(el);
  };

  /* ---------- Lazy images: <img data-src> → src with shimmer placeholder ---------- */
  function loadImg(img) {
    var src = img.getAttribute('data-src');
    if (!src) return;
    var done = function () {
      img.classList.add('is_loaded');
      img.removeAttribute('data-src');
      var w = img.closest('.lazy_wrap');
      if (w) w.classList.add('is_loaded');
    };
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
    if (img.getAttribute('data-srcset')) img.srcset = img.getAttribute('data-srcset');
    img.src = src;
    if (img.complete && img.naturalWidth) done();
  }
  var imgIO = hasIO ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) { if (en.isIntersecting) { imgIO.unobserve(en.target); loadImg(en.target); } });
  }, { rootMargin: '300px 0px' }) : null;
  /** Observe lazy images inside root. */
  TC.lazyImages = function (root) {
    (root || document).querySelectorAll('img[data-src]:not([data-lazy-bound])').forEach(function (img) {
      img.setAttribute('data-lazy-bound', '');
      if (!img.getAttribute('decoding')) img.setAttribute('decoding', 'async');
      if (imgIO) imgIO.observe(img); else loadImg(img);
    });
  };
  /** Force-load lazy images inside root (e.g. a modal/carousel slide about to show). */
  TC.loadImagesNow = function (root) { (root || document).querySelectorAll('img[data-src]').forEach(loadImg); };

  /* ---------- Scroll reveal (once) ---------- */
  var revealIO = hasIO && !U.reducedMotion() ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is_revealed'); revealIO.unobserve(en.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }) : null;
  /** Observe [data-reveal] / [data-reveal-stagger] elements inside root. */
  TC.reveal = function (root) {
    (root || document).querySelectorAll('[data-reveal]:not(.is_revealed), [data-reveal-stagger]:not(.is_revealed)').forEach(function (el) {
      if (revealIO) revealIO.observe(el); else el.classList.add('is_revealed');
    });
  };

  /* ---------- Animated counters: <span data-count="250000" data-format="lakh|number|decimal" data-suffix="+"> ---------- */
  function formatCount(v, el) {
    var f = el.getAttribute('data-format') || 'number', suffix = el.getAttribute('data-suffix') || '', prefix = el.getAttribute('data-prefix') || '';
    var out;
    if (f === 'lakh') out = (v / 100000).toFixed(v >= 1000000 ? 0 : 1).replace(/\.0$/, '') + ' lakh';
    else if (f === 'decimal') out = v.toFixed(1);
    else if (f === 'price') out = TC.fmt.price(v);
    else out = TC.fmt.number(v);
    return prefix + out + suffix;
  }
  function runCounter(el) {
    var target = parseFloat(el.getAttribute('data-count')) || 0;
    if (U.reducedMotion()) { el.textContent = formatCount(target, el); return; }
    var start = null, dur = 1400;
    function step(ts) {
      if (start === null) start = ts;
      var p = Math.min(1, (ts - start) / dur), eased = 1 - Math.pow(1 - p, 3);
      el.textContent = formatCount(el.getAttribute('data-format') === 'decimal' ? target * eased : Math.round(target * eased), el);
      if (p < 1) window.requestAnimationFrame(step);
    }
    window.requestAnimationFrame(step);
  }
  /** Animate [data-count] elements when they come into view. */
  TC.counters = function (root) {
    (root || document).querySelectorAll('[data-count]:not([data-count-bound])').forEach(function (el) {
      el.setAttribute('data-count-bound', '');
      el.classList.add('counter_num');
      TC.whenVisible(el, runCounter, '0px');
    });
  };

  /* ---------- Auto-scan: any content added to the DOM gets lazy images, reveals, counters, carousels ---------- */
  var scanners = [TC.lazyImages, TC.reveal, TC.counters];
  /** Register another scanner (e.g. carousel auto-init). @param {Function} fn (root) */
  TC.addScanner = function (fn) { scanners.push(fn); };
  /** Run all scanners on root. */
  TC.scan = function (root) { scanners.forEach(function (fn) { fn(root || document); }); };
  var pending = false;
  if ('MutationObserver' in window) {
    new MutationObserver(function (muts) {
      if (pending) return;
      // Only real element insertions trigger a rescan – text updates (counters, live regions),
      // button ripples and toasts are ignored so hot paths don't rescan the whole document every frame.
      outer: for (var i = 0; i < muts.length; i++) {
        var added = muts[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          var n = added[j];
          if (n.nodeType !== 1 || n.classList.contains('ripple') || n.classList.contains('toast_msg')) continue;
          pending = true;
          window.requestAnimationFrame(function () { pending = false; TC.scan(document); });
          break outer;
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
  }

  /* ---------- Header shrink, shadow & back-to-top (single rAF-throttled scroll listener) ---------- */
  var root = document.documentElement;
  var onScroll = U.rafThrottle(function () {
    var y = window.pageYOffset || root.scrollTop;
    root.classList.toggle('header_compact', y > 80);
    var h = document.querySelector('.header');
    if (h) h.classList.toggle('scrolled', y > 8);
    var b = document.querySelector('.back_toTop');
    if (b) b.classList.toggle('show', y > 600);
  });
  window.addEventListener('scroll', onScroll, { passive: true });
  TC.onScroll = onScroll;

  /** Skeleton cards markup. @param {number} n @param {string} [colClass] */
  TC.skeletonCards = function (n, colClass) {
    var h = '';
    for (var i = 0; i < n; i++) {
      h += '<div class="' + (colClass || 'col-12 col-sm-6 col-lg-4') + '"><div class="skeleton_card" aria-hidden="true"><div class="skeleton sk_media"></div><div class="sk_body"><div class="skeleton sk_line w60"></div><div class="skeleton sk_line w80"></div><div class="skeleton sk_line"></div><div class="skeleton sk_line w40 h24"></div></div></div></div>';
    }
    return h;
  };
})(window.TC, window, document);
