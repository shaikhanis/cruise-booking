/* =====================================================================
   50 · CUSTOM FIELDS – Popover/bottom-sheet, Select (combobox), MonthPicker, Travellers
   No native <select>/<input type=date>. Fully keyboard accessible.
   Each field renders: .tc_field > button.tc_field_btn + hidden input(s) + .tc_popover
   and fires a bubbling "tc:change" CustomEvent with detail {name, value}.
   ===================================================================== */
(function (TC, window, document) {
  'use strict';
  var U = TC.util;

  /* ======================= Popover / bottom sheet ======================= */
  var current = null;
  /**
   * Accessible popover that becomes a bottom sheet below 576px.
   * @class
   * @param {HTMLElement} trigger @param {HTMLElement} panel
   * @param {{onOpen?:Function, onClose?:Function, initialFocus?:Function}} [o]
   */
  function Popover(trigger, panel, o) {
    this.t = trigger; this.p = panel; this.o = o || {};
    this.home = panel.parentNode; this.marker = document.createComment('popover');
    this.isOpen = false;
    var self = this;
    trigger.addEventListener('click', function () { if (self.isOpen) self.close(true); else self.open(); });
    panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); self.close(true); } });
    trigger.addEventListener('keydown', function (e) { if (e.key === 'Escape' && self.isOpen) self.close(true); });
    panel.addEventListener('click', function (e) { if (e.target.closest('[data-pop-close]')) self.close(true); });
  }
  /* Put a sheet panel back in its original place (sync). Safe to call twice. */
  Popover.prototype.restore = function () {
    if (this.closeTimer) { window.clearTimeout(this.closeTimer); this.closeTimer = 0; }
    if (this.pendingBackdrop) { this.pendingBackdrop.remove(); this.pendingBackdrop = null; }
    if (this.marker.parentNode) { this.marker.parentNode.insertBefore(this.p, this.marker); this.marker.remove(); }
    this.p.classList.remove('as_sheet');
    if (this.addedRole) { this.p.removeAttribute('role'); this.addedRole = false; } // only undo what sheet mode added
    this.p.removeAttribute('aria-modal');
  };
  Popover.prototype.open = function () {
    if (current && current !== this) current.close(false);
    this.restore(); // re-opened while the previous close animation was still running
    current = this;
    var p = this.p, sheet = U.below('sm');
    p.classList.remove('is_closed'); // back into layout (closed popovers are display:none so they never widen the page)
    this.sheet = sheet;
    p.classList.toggle('as_sheet', sheet);
    if (sheet) {
      this.home.insertBefore(this.marker, p);
      document.body.appendChild(p);
      this.backdrop = U.el('<div class="tc_sheet_backdrop" data-pop-close></div>');
      var self = this;
      this.backdrop.addEventListener('click', function () { self.close(true); });
      document.body.appendChild(this.backdrop);
      document.body.classList.add('sheet-open');
      // modal bottom sheet: announce as dialog (listbox/grid content keeps its own roles inside)
      if (!p.getAttribute('role')) { p.setAttribute('role', 'dialog'); this.addedRole = true; }
      if (p.getAttribute('role') === 'dialog') p.setAttribute('aria-modal', 'true');
    } else {
      p.classList.remove('align_right');
      var r = this.t.getBoundingClientRect();
      if (r.left + Math.max(p.offsetWidth, 320) > window.innerWidth - 16) p.classList.add('align_right');
    }
    this.isOpen = true;
    this.t.setAttribute('aria-expanded', 'true');
    void p.offsetWidth; // commit the closed state so the open transition runs (also after re-parenting)
    p.classList.add('is_open');
    if (this.backdrop) this.backdrop.classList.add('show');
    if (this.o.onOpen) this.o.onOpen();
    var f = this.o.initialFocus && this.o.initialFocus();
    if (f) {
      f.focus({ preventScroll: true });
      // reduced-motion uses a tiny transition, so the panel may still be hidden this instant – retry
      if (document.activeElement !== f) window.setTimeout(function () { f.focus({ preventScroll: true }); }, 40);
    }
  };
  Popover.prototype.close = function (returnFocus) {
    if (!this.isOpen) return;
    this.isOpen = false;
    if (current === this) current = null;
    var p = this.p, self = this, bd = this.backdrop;
    p.classList.remove('is_open');
    this.t.setAttribute('aria-expanded', 'false');
    if (this.sheet) {
      if (bd) bd.classList.remove('show');
      document.body.classList.remove('sheet-open');
      this.pendingBackdrop = bd;
      this.backdrop = null;
    }
    // after the exit transition: put a sheet back home and take the panel out of layout
    this.closeTimer = window.setTimeout(function () {
      self.closeTimer = 0;
      self.restore();
      if (!self.isOpen) p.classList.add('is_closed');
    }, 320);
    if (this.o.onClose) this.o.onClose();
    if (returnFocus) this.t.focus({ preventScroll: true });
  };
  document.addEventListener('pointerdown', function (e) {
    if (!current || current.sheet) return;
    if (current.t.contains(e.target) || current.p.contains(e.target)) return;
    current.close(false);
  });
  document.addEventListener('focusin', function (e) {
    if (!current || current.sheet) return;
    if (!current.t.contains(e.target) && !current.p.contains(e.target)) current.close(false);
  });
  document.addEventListener('keydown', function (e) {
    if (!current) return;
    if (e.key === 'Escape') { current.close(true); return; }
    // Focus trap for the modal bottom sheet (Tab / Shift+Tab wrap inside the panel)
    if (e.key !== 'Tab' || !current.sheet) return;
    var f = Array.prototype.filter.call(current.p.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),[tabindex]:not([tabindex="-1"])'),
      function (el) { return el.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1], a = document.activeElement;
    if (!current.p.contains(a)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && a === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
  });
  // Only a WIDTH change repositions popovers: mobile URL-bar show/hide and the on-screen keyboard change height only.
  var lastW = window.innerWidth;
  window.addEventListener('resize', U.debounce(function () {
    if (window.innerWidth === lastW) return;
    lastW = window.innerWidth;
    if (current && !current.sheet) current.close(false);
  }, 200));
  /** Close whatever popover is open (used before a widget is re-rendered). */
  TC.closePopovers = function () { if (current) current.close(false); };
  TC.Popover = Popover;

  /* ---------- shared field shell ---------- */
  function shell(o, popupRole) {
    var id = U.uid('fld');
    return {
      id: id,
      html: '<div class="tc_field ' + (o.cls || '') + '" data-field="' + o.name + '">' +
        '<button type="button" class="tc_field_btn" id="' + id + '-btn" aria-haspopup="' + popupRole + '" aria-expanded="false" aria-controls="' + id + '-pop" aria-labelledby="' + id + '-lbl ' + id + '-val">' +
        TC.icon(o.icon || 'search') +
        '<span class="tc_field_label" id="' + id + '-lbl">' + TC.esc(o.label) + (o.required ? '<span class="visually-hidden"> (required)</span>' : '') + '</span>' +
        '<span class="tc_field_value is_placeholder" id="' + id + '-val">' + TC.esc(o.placeholder || 'Select') + '</span></button>' +
        '<input type="hidden" id="' + id + '-input" name="' + o.name + '"' + (o.required ? ' required' : '') + ' data-label="' + TC.esc(o.label) + '">' +
        '<div class="tc_popover is_closed ' + (o.popCls || '') + '" id="' + id + '-pop"' + (popupRole === 'dialog' ? ' role="dialog" aria-label="' + TC.esc(o.sheetTitle || o.label) + '"' : '') + '>' +
        '<div class="tc_sheet_head"><h2>' + TC.esc(o.sheetTitle || o.label) + '</h2><button type="button" class="icon_btn" data-pop-close aria-label="Close">' + TC.icon('x') + '</button></div>' +
        '<div class="tc_pop_body"></div></div></div>'
    };
  }
  function emit(root, name, value) { root.dispatchEvent(new CustomEvent('tc:change', { bubbles: true, detail: { name: name, value: value } })); }
  function setDisplay(f, text, placeholder) {
    var v = f.querySelector('.tc_field_value');
    v.textContent = text || placeholder;
    v.classList.toggle('is_placeholder', !text);
  }
  function mount(container, html) { container = container && container.jquery ? container[0] : container; container.innerHTML = html; return container.firstElementChild; }

  /* ======================= Select (searchable combobox / listbox) ======================= */
  /**
   * Custom select.
   * @class
   * @param {Element} container
   * @param {Object} o {name, label, icon, placeholder, options:[{value,label,sub?,image?,icon?,group?}], value?, searchable?, required?, sheetTitle?, searchPlaceholder?}
   */
  function Select(container, o) {
    this.o = U.extend({ placeholder: 'Select', searchable: false, options: [] }, o);
    var s = shell(this.o, 'listbox');
    this.id = s.id;
    this.root = mount(container, s.html);
    this.btn = this.root.querySelector('.tc_field_btn');
    this.input = this.root.querySelector('input[type=hidden]');
    this.panel = this.root.querySelector('.tc_popover');
    var bodyEl = this.panel.querySelector('.tc_pop_body');
    bodyEl.innerHTML = (this.o.searchable ? '<div class="tc_select_search">' + TC.icon('search') + '<input type="text" role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="' + s.id + '-list" aria-label="Search ' + TC.esc(this.o.label.toLowerCase()) + '" placeholder="' + TC.esc(this.o.searchPlaceholder || 'Type to search') + '" autocomplete="off" spellcheck="false"></div>' : '') +
      '<ul class="tc_listbox" role="listbox" id="' + s.id + '-list" tabindex="-1" aria-label="' + TC.esc(this.o.label) + '"></ul>' +
      '<p class="tc_no_results" role="status" hidden>No matches – try another name.</p>';
    this.list = bodyEl.querySelector('.tc_listbox');
    this.search = bodyEl.querySelector('input');
    this.noRes = bodyEl.querySelector('.tc_no_results');
    this.active = -1;
    var self = this;
    this.pop = new Popover(this.btn, this.panel, {
      onOpen: function () { if (self.search) self.search.value = ''; self.render(''); self.activate(self.selectedIndex(), true); },
      initialFocus: function () { return self.search || self.list; }
    });
    this.bind();
    if (this.o.value != null && this.o.value !== '') this.set(this.o.value, true);
  }
  Select.prototype.visible = function () { return [].slice.call(this.list.querySelectorAll('[role=option]')); };
  Select.prototype.selectedIndex = function () { var v = this.input.value; return Math.max(0, this.visible().findIndex(function (li) { return li.getAttribute('data-value') === v; })); };
  Select.prototype.render = function (q) {
    q = (q || '').trim().toLowerCase();
    var self = this, html = '', lastGroup = null, seen = {}, count = 0, sel = this.input.value;
    var mark = function (t) { if (!q) return TC.esc(t); var i = t.toLowerCase().indexOf(q); return i < 0 ? TC.esc(t) : TC.esc(t.slice(0, i)) + '<mark>' + TC.esc(t.slice(i, i + q.length)) + '</mark>' + TC.esc(t.slice(i + q.length)); };
    this.o.options.forEach(function (op, k) {
      if (q && (op.label + ' ' + (op.sub || '')).toLowerCase().indexOf(q) < 0) return;
      if (q && seen[op.value]) return;
      seen[op.value] = 1;
      if (!q && op.group && op.group !== lastGroup) { html += '<li role="presentation" class="tc_group_label">' + TC.esc(op.group) + '</li>'; lastGroup = op.group; }
      var media = op.image ? '<img class="opt_media" src="' + TC.img(op.image) + '" alt="" width="44" height="32" loading="lazy">' : (op.icon ? '<span class="opt_icon">' + TC.icon(op.icon) + '</span>' : '');
      html += '<li role="option" id="' + self.id + '-o' + k + '" data-value="' + TC.esc(op.value) + '" aria-selected="' + (op.value === sel) + '">' + media +
        '<span class="opt_text">' + mark(op.label) + (op.sub ? '<span class="opt_sub">' + mark(op.sub) + '</span>' : '') + '</span>' + TC.icon('check', 'opt_check') + '</li>';
      count++;
    });
    this.list.innerHTML = html;
    [].forEach.call(this.list.querySelectorAll('[role=option]'), function (li) { li.classList.add('tc_option'); });
    this.noRes.hidden = count > 0;
    this.active = -1;
    this.renderedQ = q;
    (this.search || this.list).removeAttribute('aria-activedescendant'); // never point at a removed option
    if (q && count) this.activate(0);
  };
  Select.prototype.activate = function (i, scroll) {
    var opts = this.visible();
    if (!opts.length) return;
    i = U.clamp(i, 0, opts.length - 1);
    opts.forEach(function (li, k) { li.classList.toggle('is_active', k === i); });
    this.active = i;
    var id = opts[i].id;
    (this.search || this.list).setAttribute('aria-activedescendant', id);
    if (scroll !== false) opts[i].scrollIntoView({ block: 'nearest' });
  };
  /**
   * Set the value. @param {string} v @param {boolean} [silent] skip change event
   */
  Select.prototype.set = function (v, silent) {
    var op = this.o.options.filter(function (x) { return x.value === v; })[0];
    this.input.value = op ? op.value : '';
    setDisplay(this.root, op ? op.label : '', this.o.placeholder);
    if (this.root.classList.contains('is-invalid')) TC.validateField(this.input);
    if (!silent) emit(this.root, this.o.name, this.input.value);
  };
  Select.prototype.value = function () { return this.input.value; };
  Select.prototype.bind = function () {
    var self = this, typed = '', typedT;
    this.list.addEventListener('click', function (e) {
      var li = e.target.closest('[role=option]'); if (!li) return;
      self.set(li.getAttribute('data-value'));
      self.pop.close(true);
    });
    this.list.addEventListener('pointermove', function (e) {
      var li = e.target.closest('[role=option]'); if (li) self.activate(self.visible().indexOf(li), false);
    });
    var keys = function (e) {
      var n = self.visible().length;
      if (e.key === 'ArrowDown') { e.preventDefault(); self.activate(self.active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); self.activate(self.active - 1); }
      else if (e.key === 'Home' && e.target === self.list) { e.preventDefault(); self.activate(0); }
      else if (e.key === 'End' && e.target === self.list) { e.preventDefault(); self.activate(n - 1); }
      else if (e.key === 'Enter' || (e.key === ' ' && e.target === self.list)) {
        e.preventDefault();
        // flush a pending (debounced) search so Enter picks from the list the user actually sees
        if (self.search && self.search.value.trim().toLowerCase() !== (self.renderedQ || '')) self.render(self.search.value);
        var li = self.visible()[self.active]; if (li) { self.set(li.getAttribute('data-value')); self.pop.close(true); }
      } else if (e.key === 'Tab') self.pop.close(false);
      else if (e.target === self.list && e.key.length === 1) { // type-ahead
        clearTimeout(typedT); typed += e.key.toLowerCase(); typedT = setTimeout(function () { typed = ''; }, 600);
        var idx = self.visible().findIndex(function (li) { return li.textContent.trim().toLowerCase().indexOf(typed) === 0; });
        if (idx > -1) self.activate(idx);
      }
    };
    this.list.addEventListener('keydown', keys);
    if (this.search) {
      this.search.addEventListener('keydown', keys);
      this.search.addEventListener('input', U.debounce(function () { self.render(self.search.value); TC.announce(self.visible().length + ' results'); }, 120));
    }
    this.btn.addEventListener('keydown', function (e) {
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !self.pop.isOpen) { e.preventDefault(); self.pop.open(); }
    });
  };
  TC.Select = Select;

  /* ======================= Month picker (4×3 calendar grid) ======================= */
  function ym(y, m) { return y + '-' + String(m + 1).padStart(2, '0'); }
  /**
   * Month calendar picker with year navigation and "Flexible dates".
   * @class
   * @param {Element} container
   * @param {Object} o {name, label, value?:'YYYY-MM'|'flexible', required?, months?:24 (selectable range from current month), allowFlexible?:true, placeholder?}
   */
  function MonthPicker(container, o) {
    this.o = U.extend({ name: 'month', label: 'Departure month', icon: 'calendar', months: 24, allowFlexible: true, placeholder: 'Select month', sheetTitle: 'Choose departure month', popCls: 'tc_month_pop' }, o);
    var s = shell(this.o, 'dialog');
    this.id = s.id;
    this.root = mount(container, s.html);
    this.btn = this.root.querySelector('.tc_field_btn');
    this.input = this.root.querySelector('input[type=hidden]');
    this.panel = this.root.querySelector('.tc_popover');
    var now = new Date();
    this.min = ym(now.getFullYear(), now.getMonth());
    var end = new Date(now.getFullYear(), now.getMonth() + this.o.months - 1, 1);
    this.max = ym(end.getFullYear(), end.getMonth());
    this.minYear = now.getFullYear(); this.maxYear = end.getFullYear();
    this.viewYear = this.minYear;
    var body = this.panel.querySelector('.tc_pop_body');
    body.innerHTML = '<div class="tc_month_body"><div class="tc_month_head">' +
      '<button type="button" class="icon_btn" data-year="-1" aria-label="Previous year">' + TC.icon('chevron-left') + '</button>' +
      '<span class="tc_month_year" id="' + s.id + '-year" aria-live="polite"></span>' +
      '<button type="button" class="icon_btn" data-year="1" aria-label="Next year">' + TC.icon('chevron-right') + '</button></div>' +
      '<div class="tc_month_grid" role="grid" aria-labelledby="' + s.id + '-year"></div>' +
      '<div class="tc_month_foot">' + (this.o.allowFlexible ? '<button type="button" class="btn btn_outline btn_sm tc_flex_btn" aria-pressed="false">' + TC.icon('refresh', 'ic_sm') + 'I\'m flexible</button>' : '<span></span>') +
      '<button type="button" class="btn_link" data-clear>Clear</button></div></div>';
    this.grid = body.querySelector('.tc_month_grid');
    this.yearEl = body.querySelector('.tc_month_year');
    this.flexBtn = body.querySelector('.tc_flex_btn');
    var self = this;
    this.pop = new Popover(this.btn, this.panel, {
      onOpen: function () { var v = self.input.value; self.viewYear = /^\d{4}-\d{2}$/.test(v) ? +v.slice(0, 4) : self.minYear; self.render(); },
      initialFocus: function () { return self.grid.querySelector('[tabindex="0"]') || self.flexBtn; }
    });
    this.bind();
    if (this.o.value) this.set(this.o.value, true);
  }
  MonthPicker.prototype.render = function (focusMonth) {
    var y = this.viewYear, v = this.input.value, today = this.min, html = '', focusIdx = -1, self = this;
    this.yearEl.textContent = y;
    this.panel.querySelector('[data-year="-1"]').disabled = y <= this.minYear;
    this.panel.querySelector('[data-year="1"]').disabled = y >= this.maxYear;
    for (var m = 0; m < 12; m++) {
      var val = ym(y, m), dis = val < self.min || val > self.max, sel = val === v;
      if (m % 4 === 0) html += '<div role="row">';
      html += '<button type="button" role="gridcell" class="tc_month_tile' + (val === today ? ' is_current' : '') + '" data-month="' + val + '" aria-selected="' + sel + '"' +
        ' aria-label="' + TC.MONTHS_LONG[m] + ' ' + y + (dis ? ', unavailable' : '') + '"' + (dis ? ' disabled' : '') + ' tabindex="-1">' + TC.MONTHS[m] + '</button>';
      if (m % 4 === 3) html += '</div>';
    }
    this.grid.innerHTML = html;
    var tiles = this.tiles();
    if (focusMonth != null) focusIdx = focusMonth;
    else focusIdx = tiles.findIndex(function (t) { return t.getAttribute('aria-selected') === 'true'; });
    if (focusIdx < 0 || tiles[focusIdx].disabled) focusIdx = tiles.findIndex(function (t) { return !t.disabled; });
    if (focusIdx > -1) tiles[focusIdx].tabIndex = 0;
    if (this.flexBtn) this.flexBtn.setAttribute('aria-pressed', String(v === 'flexible'));
  };
  MonthPicker.prototype.tiles = function () { return [].slice.call(this.grid.querySelectorAll('.tc_month_tile')); };
  MonthPicker.prototype.focusTile = function (idx) {
    var tiles = this.tiles();
    if (idx < 0 || idx > 11) {
      var dir = idx < 0 ? -1 : 1, ny = this.viewYear + dir;
      if (ny < this.minYear || ny > this.maxYear) return;
      this.viewYear = ny; this.render((idx + 12) % 12); tiles = this.tiles(); idx = (idx + 12) % 12;
    }
    if (tiles[idx].disabled) {
      // target month unavailable: fall back to the roving tab stop render() chose (focus must never drop to <body>)
      var stop = this.grid.querySelector('[tabindex="0"]:not(:disabled)') || tiles.filter(function (t) { return !t.disabled; })[0];
      if (stop && !this.grid.contains(document.activeElement)) stop.focus();
      return;
    }
    tiles.forEach(function (t) { t.tabIndex = -1; });
    tiles[idx].tabIndex = 0; tiles[idx].focus();
  };
  /** @param {string} v 'YYYY-MM' | 'flexible' | '' @param {boolean} [silent] */
  MonthPicker.prototype.set = function (v, silent) {
    if (v && v !== 'flexible' && (!/^\d{4}-\d{2}$/.test(v) || v < this.min || v > this.max)) v = '';
    this.input.value = v || '';
    setDisplay(this.root, v === 'flexible' ? 'Flexible dates' : (v ? TC.fmt.month(v) : ''), this.o.placeholder);
    if (this.root.classList.contains('is-invalid')) TC.validateField(this.input);
    if (!silent) emit(this.root, this.o.name, this.input.value);
  };
  MonthPicker.prototype.value = function () { return this.input.value; };
  MonthPicker.prototype.bind = function () {
    var self = this;
    this.panel.addEventListener('click', function (e) {
      var yb = e.target.closest('[data-year]');
      if (yb && !yb.disabled) { self.viewYear += +yb.getAttribute('data-year'); self.render(); var f = self.grid.querySelector('[tabindex="0"]'); if (f) f.focus(); return; }
      var t = e.target.closest('.tc_month_tile');
      if (t && !t.disabled) { self.set(t.getAttribute('data-month')); self.pop.close(true); return; }
      if (e.target.closest('.tc_flex_btn')) { self.set(self.input.value === 'flexible' ? '' : 'flexible'); self.render(); if (self.input.value) self.pop.close(true); return; }
      if (e.target.closest('[data-clear]')) { self.set(''); self.render(); }
    });
    this.grid.addEventListener('keydown', function (e) {
      var tiles = self.tiles(), i = tiles.indexOf(document.activeElement);
      if (i < 0) return;
      var moves = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 4, ArrowUp: -4 };
      if (moves[e.key] != null) { e.preventDefault(); var n = i + moves[e.key]; while (n >= 0 && n < 12 && tiles[n].disabled) n += moves[e.key] > 0 ? 1 : -1; self.focusTile(n); }
      else if (e.key === 'Home') { e.preventDefault(); self.focusTile(i - (i % 4)); }
      else if (e.key === 'End') { e.preventDefault(); self.focusTile(i - (i % 4) + 3); }
      else if (e.key === 'PageUp' || e.key === 'PageDown') {
        e.preventDefault(); var ny = self.viewYear + (e.key === 'PageDown' ? 1 : -1);
        if (ny >= self.minYear && ny <= self.maxYear) { self.viewYear = ny; self.render(i); self.focusTile(i); }
      }
    });
  };
  TC.MonthPicker = MonthPicker;

  /* ======================= Travellers (adults / children / infants) ======================= */
  /**
   * Travellers picker. Rules: adults 1–9, adults + children ≤ max (9), infants ≤ adults.
   * Writes hidden inputs "adults", "children", "infants".
   * @class
   * @param {Element} container @param {Object} o {label?, adults?, children?, infants?, max?}
   */
  function Travellers(container, o) {
    this.o = U.extend({ name: 'travellers', label: 'Travellers', icon: 'users', max: TC.config.maxTravellers, sheetTitle: 'Who is travelling?', popCls: 'tc_trav_pop' }, o);
    // sanitise URL-fed values: whole numbers, adults 1..max, children ≤ max − adults, infants ≤ adults
    var max = +this.o.max || 9, int = function (x, dflt) { x = parseInt(x, 10); return isNaN(x) ? dflt : x; };
    var ad = U.clamp(int(this.o.adults, 2), 1, max);
    this.v = { adults: ad, children: U.clamp(int(this.o.children, 0), 0, max - ad), infants: U.clamp(int(this.o.infants, 0), 0, ad) };
    var s = shell(this.o, 'dialog');
    this.id = s.id;
    this.root = mount(container, s.html);
    this.btn = this.root.querySelector('.tc_field_btn');
    var hid = this.root.querySelector('input[type=hidden]');
    hid.name = 'adults'; hid.setAttribute('data-label', 'Travellers');
    hid.insertAdjacentHTML('afterend', '<input type="hidden" name="children"><input type="hidden" name="infants">');
    this.inputs = { adults: hid, children: this.root.querySelector('[name=children]'), infants: this.root.querySelector('[name=infants]') };
    var self = this;
    hid.tcValidator = function () { return self.error(); };
    this.panel = this.root.querySelector('.tc_popover');
    var row = function (k, title, sub) {
      return '<div class="counter_row"><div class="lbl" id="' + s.id + k + '"><strong>' + title + '</strong><span>' + sub + '</span></div>' +
        '<div class="counter" data-key="' + k + '" role="group" aria-labelledby="' + s.id + k + '"><button type="button" data-step="-1" aria-label="Remove one ' + k.replace(/s$/, '').replace('childre', 'child') + '">' + TC.icon('minus') + '</button>' +
        '<output aria-live="polite" aria-atomic="true">0</output><button type="button" data-step="1" aria-label="Add one ' + k.replace(/s$/, '').replace('childre', 'child') + '">' + TC.icon('plus') + '</button></div></div>';
    };
    this.panel.querySelector('.tc_pop_body').innerHTML = '<div class="tc_trav_body">' +
      row('adults', 'Adults', '12 years and above') + row('children', 'Children', '2 – 11 years') + row('infants', 'Infants', 'Under 2 years · on an adult\'s lap') +
      '<p class="tc_trav_msg" role="status" aria-live="polite"></p><button type="button" class="btn btn_primary btn_block" data-pop-close>Done</button></div>';
    this.msg = this.panel.querySelector('.tc_trav_msg');
    this.pop = new Popover(this.btn, this.panel, { initialFocus: function () { return self.panel.querySelector('[data-key=adults] [data-step="1"]'); } });
    this.panel.addEventListener('click', function (e) {
      var b = e.target.closest('[data-step]'); if (!b || b.disabled) return;
      var k = b.closest('.counter').getAttribute('data-key');
      self.change(k, +b.getAttribute('data-step'));
    });
    this.paint(true);
  }
  Travellers.prototype.limits = function () {
    var v = this.v, max = this.o.max;
    return {
      adults: [1, max - v.children],
      children: [0, max - v.adults],
      infants: [0, v.adults]
    };
  };
  Travellers.prototype.change = function (k, d) {
    var lim = this.limits()[k], before = this.v[k];
    this.v[k] = U.clamp(this.v[k] + d, lim[0], lim[1]);
    if (k === 'adults' && this.v.infants > this.v.adults) this.v.infants = this.v.adults;
    var msg = '', nowLim = this.limits()[k];
    if (d > 0 && this.v[k] === nowLim[1]) msg = k === 'infants' ? 'You can add one infant per adult.' : 'Maximum ' + this.o.max + ' travellers per booking (adults + children).';
    if (this.v[k] === before) {
      if (k === 'infants' && d > 0) msg = 'Each infant must travel with an adult.';
      else if (d > 0) msg = 'Maximum ' + this.o.max + ' travellers per booking (adults + children).';
      else if (k === 'adults') msg = 'At least 1 adult is required.';
    }
    this.msg.textContent = msg;
    this.paint();
    var out = this.panel.querySelector('[data-key=' + k + '] output');
    out.classList.remove('bump'); void out.offsetWidth; out.classList.add('bump');
    var btn = this.panel.querySelector('[data-key=' + k + '] [data-step="' + d + '"]');
    if (btn.disabled) { var other = this.panel.querySelector('[data-key=' + k + '] [data-step="' + (-d) + '"]'); if (other && !other.disabled) other.focus(); }
  };
  Travellers.prototype.error = function () {
    var v = this.v;
    if (v.adults < 1) return 'At least 1 adult is required.';
    if (v.adults + v.children > this.o.max) return 'Maximum ' + this.o.max + ' travellers (adults + children).';
    if (v.infants > v.adults) return 'Infants cannot be more than adults.';
    return '';
  };
  Travellers.prototype.label = function () {
    var v = this.v, parts = [v.adults + ' Adult' + (v.adults > 1 ? 's' : '')];
    if (v.children) parts.push(v.children + ' Child' + (v.children > 1 ? 'ren' : ''));
    if (v.infants) parts.push(v.infants + ' Infant' + (v.infants > 1 ? 's' : ''));
    return parts.join(', ');
  };
  Travellers.prototype.paint = function (silent) {
    var self = this, lim = this.limits();
    Object.keys(this.v).forEach(function (k) {
      self.inputs[k].value = self.v[k];
      var c = self.panel.querySelector('[data-key=' + k + ']');
      c.querySelector('output').textContent = self.v[k];
      c.querySelector('[data-step="-1"]').disabled = self.v[k] <= lim[k][0];
      c.querySelector('[data-step="1"]').disabled = self.v[k] >= lim[k][1];
    });
    setDisplay(this.root, this.label(), '');
    if (!silent) emit(this.root, 'travellers', U.extend(this.v));
  };
  /** @returns {{adults:number,children:number,infants:number}} */
  Travellers.prototype.value = function () { return U.extend(this.v); };
  TC.Travellers = Travellers;
})(window.TC, window, document);
