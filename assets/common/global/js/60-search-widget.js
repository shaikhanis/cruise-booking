/* =====================================================================
   60 · SEARCH WIDGET – composed of TC.Select, TC.MonthPicker, TC.Travellers
   ===================================================================== */
(function (TC, window, document) {
  'use strict';
  var POPULAR = ['mediterranean', 'southeast-asia', 'arabian-gulf', 'indian-coast'];

  /**
   * Render the cruise search widget.
   * Destination and month are required (an explicit "All destinations" / "I'm flexible" choice satisfies them).
   * Submits to search-result with params: destination ('all' or id), port, month ('YYYY-MM' | 'flexible'),
   * duration, adults, children, infants.
   * @param {Element|string|jQuery} el container
   * @param {Object} d indexed data
   * @param {{compact?:boolean, values?:Object, onSubmit?:Function, require?:{destination:boolean, month:boolean}}} [opts]
   * @returns {{root:Element, fields:Object, values:Function}}
   */
  TC.searchWidget = function (el, d, opts) {
    opts = opts || {};
    el = typeof el === 'string' ? document.querySelector(el) : (el && el.jquery ? el[0] : el);
    if (!el) return null;
    // re-render (e.g. SRP back/forward): close any open sheet first – it lives in <body>, outside el
    if (TC.closePopovers) TC.closePopovers();
    var req = TC.util.extend({ destination: true, month: true }, opts.require || {});
    var q = function (k) { return TC.qs(k) || ''; };
    var v = TC.util.extend({ destination: q('destination'), port: q('port'), month: q('month'), duration: q('duration'), adults: q('adults') || 2, children: q('children') || 0, infants: q('infants') || 0 }, opts.values || {});
    if (v.destination && v.destination.indexOf(',') > -1) v.destination = '';

    el.innerHTML = '<div class="search_widget' + (opts.compact ? ' compact' : '') + '"><form role="search" aria-label="Search cruises" novalidate>' +
      '<div data-slot="destination"></div><div data-slot="port"></div><div data-slot="month"></div><div data-slot="duration"></div><div data-slot="travellers"></div>' +
      '<button type="submit" class="btn btn_accent btn_search">' + TC.icon('search') + '<span>Search Cruises</span></button></form></div>';
    var root = el.firstElementChild, form = root.querySelector('form'), slot = function (n) { return form.querySelector('[data-slot="' + n + '"]'); };

    var destOpts = [{ value: 'all', label: 'All destinations', sub: d.cruises.length + ' cruises worldwide', icon: 'globe', group: 'Popular' }];
    POPULAR.forEach(function (id) { var x = d.byId.destinations[id]; if (x) destOpts.push({ value: x.id, label: x.name, sub: x.cruiseCount + ' cruises · from ' + TC.fmt.price(x.fromPrice), image: x.image, group: 'Popular' }); });
    d.destinations.filter(function (x) { return POPULAR.indexOf(x.id) < 0; }).forEach(function (x) {
      destOpts.push({ value: x.id, label: x.name, sub: x.cruiseCount + ' cruises · from ' + TC.fmt.price(x.fromPrice), image: x.image, group: 'More destinations' });
    });
    var fields = {};
    fields.destination = new TC.Select(slot('destination'), {
      name: 'destination', label: 'Destination', icon: 'globe', placeholder: 'Where to?', options: destOpts, value: v.destination,
      searchable: true, searchPlaceholder: 'Search destinations', required: req.destination, sheetTitle: 'Choose a destination'
    });
    fields.port = new TC.Select(slot('port'), {
      name: 'port', label: 'Departure port', icon: 'anchor', placeholder: 'Any port', value: v.port, sheetTitle: 'Departure port',
      options: [{ value: '', label: 'Any port', icon: 'anchor' }].concat(d.departurePorts.map(function (p) { return { value: p.id, label: p.name, sub: p.country, icon: 'map-pin' }; }))
    });
    fields.month = new TC.MonthPicker(slot('month'), { name: 'month', label: 'Month', sheetTitle: 'Choose departure month', value: v.month, required: req.month });
    fields.duration = new TC.Select(slot('duration'), {
      name: 'duration', label: 'Duration', icon: 'moon', placeholder: 'Any length', value: v.duration, sheetTitle: 'Cruise length',
      options: [
        { value: '', label: 'Any length', icon: 'moon' },
        { value: '1-4', label: '1 – 4 nights', sub: 'Short getaways', icon: 'clock' },
        { value: '5-7', label: '5 – 7 nights', sub: 'Most popular', icon: 'sun' },
        { value: '8-10', label: '8 – 10 nights', sub: 'Classic voyages', icon: 'compass' },
        { value: '11-30', label: '11+ nights', sub: 'Grand voyages', icon: 'globe' }
      ]
    });
    fields.travellers = new TC.Travellers(slot('travellers'), { adults: v.adults, children: v.children, infants: v.infants });
    // replace slot wrappers by their field so the grid has 6 direct children
    ['destination', 'port', 'month', 'duration', 'travellers'].forEach(function (n) { var s = slot(n); s.replaceWith(s.firstElementChild); });

    /** @returns {Object} current params */
    function values() {
      var p = {};
      new FormData(form).forEach(function (val, key) { if (val !== '' && val != null) p[key] = val; });
      if (p.children === '0') delete p.children;
      if (p.infants === '0') delete p.infants;
      return p;
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!TC.validateForm(form)) return;
      var p = values();
      if (typeof opts.onSubmit === 'function') { opts.onSubmit(p); return; }
      TC.setBusy(form.querySelector('.btn_search'), true);
      window.location.href = TC.url('search-result', p);
    });
    // returning via back/forward cache: clear busy state
    if (!el.dataset.tcPageshow) { // bind once per host element, not once per re-render
      el.dataset.tcPageshow = '1';
      window.addEventListener('pageshow', function () { var b = el.querySelector('.btn_search'); if (b) TC.setBusy(b, false); });
    }
    return { root: root, form: form, fields: fields, values: values };
  };
})(window.TC, window, document);
