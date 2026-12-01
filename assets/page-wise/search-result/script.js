/* ========== Search Result page ========== */
$(function () {
  'use strict';

  var INITIAL_COUNT = 6;
  var LOAD_STEP = 3;
  var SKELETON_MIN_MS = 180;
  var PRICE_MIN = 20000, PRICE_MAX = 365000, PRICE_STEP = 5000;
  var DURATIONS = [
    { id: '1-4', label: '1–4 nights', min: 1, max: 4 },
    { id: '5-7', label: '5–7 nights', min: 5, max: 7 },
    { id: '8-10', label: '8–10 nights', min: 8, max: 10 },
    { id: '11-30', label: '11+ nights', min: 11, max: 30 }
  ];
  var SORTS = [
    { id: 'recommended', label: 'Recommended' },
    { id: 'price-asc', label: 'Price: low to high' },
    { id: 'price-desc', label: 'Price: high to low' },
    { id: 'duration', label: 'Duration: shortest first' },
    { id: 'rating', label: 'Guest rating' },
    { id: 'departure', label: 'Departure date: soonest' }
  ];
  var MULTI = ['destination', 'port', 'duration', 'theme', 'line', 'ship', 'amenities'];

  var $grid = $('#resultsGrid');
  var initialRenderTimer = 0;
  if (!$grid.children().length) $grid.html(TC.skeletonCards(6, 'col-12 col-sm-6 col-xl-4'));
  var visibleCount = INITIAL_COUNT;
  var loadingMore = false;

  function isDesktop() { return window.matchMedia('(min-width: 992px)').matches; }

  TC.ready.then(function (d) {
    var widget = null;
    var state = parseState(window.location.search);

    /* ========== URL <-> state ========== */
    function validIds(list, dict) { return list.filter(function (x) { return dict(x); }); }
    function parseState(search) {
      var p = new URLSearchParams(search);
      var arr = function (k) { var v = p.get(k); return v ? v.split(',').map(function (s) { return s.trim(); }).filter(Boolean) : []; };
      var num = function (k) { var v = p.get(k); return v !== null && v !== '' && !isNaN(+v) ? +v : null; };
      var s = {
        destination: validIds(arr('destination'), function (x) { return d.byId.destinations[x]; }),
        port: validIds(arr('port'), function (x) { return d.departurePorts.some(function (dp) { return dp.id === x; }); }),
        month: /^\d{4}-\d{2}$/.test(p.get('month') || '') ? p.get('month') : '',
        duration: validIds(arr('duration'), function (x) { return DURATIONS.some(function (r) { return r.id === x; }); }),
        adults: num('adults'),
        children: num('children'),
        theme: validIds(arr('theme'), function (x) { return d.byId.themes[x]; }),
        line: validIds(arr('line'), function (x) { return d.byId.lines[x]; }),
        ship: validIds(arr('ship'), function (x) { return d.byId.ships[x]; }),
        amenities: validIds(arr('amenities'), function (x) { return d.byId.amenities[x]; }),
        rating: ['4', '4.5'].indexOf(p.get('rating')) > -1 ? p.get('rating') : '',
        deal: p.get('deal') === '1',
        q: (p.get('q') || '').slice(0, 80),
        sort: SORTS.some(function (x) { return x.id === p.get('sort'); }) ? p.get('sort') : 'recommended',
        view: p.get('view') === 'list' ? 'list' : 'grid',
        minPrice: num('minPrice'),
        maxPrice: num('maxPrice')
      };
      if (s.adults !== null) s.adults = Math.min(4, Math.max(1, Math.round(s.adults)));
      if (s.children !== null) s.children = Math.min(3, Math.max(0, Math.round(s.children)));
      if (s.minPrice !== null && (s.minPrice <= PRICE_MIN)) s.minPrice = null;
      if (s.maxPrice !== null && (s.maxPrice >= PRICE_MAX)) s.maxPrice = null;
      return s;
    }
    function toParams(s) {
      var o = {};
      MULTI.forEach(function (k) { if (s[k].length) o[k] = s[k].join(','); });
      if (s.month) o.month = s.month;
      if (s.adults !== null) o.adults = s.adults;
      if (s.children) o.children = s.children;
      if (s.rating) o.rating = s.rating;
      if (s.deal) o.deal = 1;
      if (s.q) o.q = s.q;
      if (s.minPrice !== null) o.minPrice = s.minPrice;
      if (s.maxPrice !== null) o.maxPrice = s.maxPrice;
      if (s.sort !== 'recommended') o.sort = s.sort;
      if (s.view !== 'grid') o.view = s.view;
      return o;
    }
    function commit(next, opts) {
      opts = opts || {};
      if (initialRenderTimer) {
        window.clearTimeout(initialRenderTimer);
        initialRenderTimer = 0;
      }
      state = next;
      if (!opts.keepVisible) visibleCount = INITIAL_COUNT;
      var q = $.param(toParams(state));
      var url = window.location.pathname + (q ? '?' + q : '');
      try { window.history[opts.replace ? 'replaceState' : 'pushState']({ sr: 1 }, '', url); } catch (e) { /* history blocked */ }
      syncUI();
      render(opts);
    }
    function clearedState(s) {
      return $.extend({}, s, { destination: [], port: [], month: '', duration: [], adults: null, children: null, theme: [], line: [], ship: [], amenities: [], rating: '', deal: false, q: '', minPrice: null, maxPrice: null });
    }

    /* ========== Filtering & sorting ========== */
    var haystack = {};
    d.cruises.forEach(function (c) {
      var ship = d.byId.ships[c.shipId], line = d.byId.lines[c.lineId], port = d.byId.ports[c.departurePortId], dest = d.byId.destinations[c.destinationId];
      haystack[c.id] = [c.title, c.portsOfCall.join(' '), c.itinerary.map(function (i) { return i.port + ' ' + i.country; }).join(' '),
        dest ? dest.name : '', ship ? ship.name : '', line ? line.name : '', port ? port.name : ''].join(' ').toLowerCase();
    });
    function matches(c, s, skip) {
      if (skip !== 'destination' && s.destination.length && s.destination.indexOf(c.destinationId) < 0) return false;
      if (skip !== 'port' && s.port.length && s.port.indexOf(c.departurePortId) < 0) return false;
      if (s.month && !c.departureDates.some(function (x) { return x.slice(0, 7) === s.month; })) return false;
      if (skip !== 'duration' && s.duration.length && !s.duration.some(function (id) {
        var r = DURATIONS.filter(function (x) { return x.id === id; })[0];
        return r && c.nights >= r.min && c.nights <= r.max;
      })) return false;
      if (s.adults !== null) {
        var total = s.adults + (s.children || 0);
        if (!c.cabins.some(function (cb) { return cb.available > 0 && cb.maxOccupancy >= total; })) return false;
      }
      if (skip !== 'theme' && s.theme.length && !s.theme.some(function (t) { return c.themes.indexOf(t) > -1; })) return false;
      if (skip !== 'line' && s.line.length && s.line.indexOf(c.lineId) < 0) return false;
      if (skip !== 'ship' && s.ship.length && s.ship.indexOf(c.shipId) < 0) return false;
      if (skip !== 'amenities' && s.amenities.length && !s.amenities.every(function (a) { return c.amenities.indexOf(a) > -1; })) return false;
      if (skip !== 'rating' && s.rating && c.rating < +s.rating) return false;
      if (skip !== 'deal' && s.deal && !(c.discountPercent > 0 || c.tags.indexOf('deal') > -1)) return false;
      if (s.q) {
        var hs = haystack[c.id];
        if (!s.q.toLowerCase().split(/\s+/).filter(Boolean).every(function (w) { return hs.indexOf(w) > -1; })) return false;
      }
      if (skip !== 'price') {
        if (s.minPrice !== null && c.priceFrom < s.minPrice) return false;
        if (s.maxPrice !== null && c.priceFrom > s.maxPrice) return false;
      }
      return true;
    }
    function filterList(s, skip) { return d.cruises.filter(function (c) { return matches(c, s, skip); }); }
    function nextDeparture(c) { return c.departureDates.slice().sort()[0] || '9999'; }
    function sortList(list, sort) {
      var score = function (c) { return c.rating * 20 + (c.tags.indexOf('bestseller') > -1 ? 12 : 0) + c.discountPercent * 0.3 + (c.tags.indexOf('new') > -1 ? 4 : 0); };
      var fns = {
        recommended: function (a, b) { return score(b) - score(a); },
        'price-asc': function (a, b) { return a.priceFrom - b.priceFrom; },
        'price-desc': function (a, b) { return b.priceFrom - a.priceFrom; },
        duration: function (a, b) { return (a.nights - b.nights) || (a.priceFrom - b.priceFrom); },
        rating: function (a, b) { return (b.rating - a.rating) || (b.reviewsCount - a.reviewsCount); },
        departure: function (a, b) { return nextDeparture(a) < nextDeparture(b) ? -1 : nextDeparture(a) > nextDeparture(b) ? 1 : 0; }
      };
      return list.slice().sort(fns[sort] || fns.recommended);
    }

    /* ========== Search widget ========== */
    function buildWidget() {
      widget = TC.searchWidget('#srSearch', d, {
        compact: true,
        values: {
          destination: state.destination.length === 1 ? state.destination[0] : '',
          port: state.port.length === 1 ? state.port[0] : '',
          month: state.month,
          duration: state.duration.length === 1 ? state.duration[0] : '',
          adults: state.adults !== null ? state.adults : 2,
          children: state.children || 0
        },
        onSubmit: function (p) {
          $('#srModify').attr('aria-expanded', 'false'); $('#srSearch').addClass('is_collapsed');
          var split = function (v) { return v ? String(v).split(',').filter(Boolean) : []; };
          commit($.extend({}, state, {
            destination: split(p.destination).filter(function (x) { return d.byId.destinations[x]; }),
            port: split(p.port), duration: split(p.duration),
            month: p.month || '', adults: +p.adults || 2, children: +p.children || 0
          }), { scroll: true });
        }
      });
      syncWidget();
    }
    /* Reflect multi-value selections in the widget's single selects with a "n selected" option. */
    function setSelect(name, values) {
      var field = widget && widget.fields[name];
      if (!field) return;
      if (values.length > 1) {
        field.input.value = values.join(',');
        var display = field.root.querySelector('.tc_field_value');
        display.textContent = values.length + ' selected';
        display.classList.remove('is_placeholder');
      } else {
        field.set(values[0] || '', true);
      }
    }
    function paintSummary() {
      var dest = state.destination.length === 1 ? d.byId.destinations[state.destination[0]].name : state.destination.length ? state.destination.length + ' destinations' : 'Any destination';
      var g = state.adults !== null ? state.adults + (state.children || 0) : 2;
      $('#srSummary').text([dest, state.month ? TC.fmt.month(state.month) : 'Any month', g + ' guest' + (g > 1 ? 's' : '')].join(' · '));
    }
    $('#srModify').on('click', function () {
      var open = $(this).attr('aria-expanded') !== 'true';
      $(this).attr('aria-expanded', String(open));
      $('#srSearch').toggleClass('is_collapsed', !open);
      if (open) $('#srSearch select').first().trigger('focus');
    });
    function syncWidget() {
      paintSummary();
      setSelect('destination', state.destination);
      setSelect('port', state.port);
      setSelect('duration', state.duration);
      if (widget) widget.fields.month.set(state.month, true);
    }

    /* ========== Sidebar ========== */
    var depPorts = d.departurePorts;
    function group(id, title, body, open) {
      return '<div class="fs_group">' +
        '<h3 class="fs_gtitle"><button type="button" aria-expanded="' + (open !== false) + '" aria-controls="fg-' + id + '">' + title + '<img class="chev" src="' + TC.iconSrc('chevron-down') + '" alt="" aria-hidden="true" width="16" height="16"></button></h3>' +
        '<fieldset class="fs_gbody" id="fg-' + id + '"' + (open === false ? ' hidden' : '') + '><legend class="visually-hidden">' + title + '</legend>' + body + '</fieldset></div>';
    }
    function checks(key, items, extraCls) {
      return '<ul class="fs_checks ' + (extraCls || '') + '">' + items.map(function (it, i) {
        var id = 'f-' + key + '-' + it.id;
        return '<li' + (it.hidden ? ' class="fs_more_item" hidden' : '') + '><div class="form-check">' +
          '<input class="form-check-input" type="checkbox" id="' + id + '" name="' + key + '" value="' + TC.esc(it.id) + '">' +
          '<label class="form-check-label" for="' + id + '">' + (it.icon || '') + '<span class="lbl_txt">' + TC.esc(it.label) + '</span><span class="fcount" data-count-for="' + key + ':' + TC.esc(it.id) + '"></span></label>' +
          '</div></li>';
      }).join('') + '</ul>';
    }
    function buildSidebar() {
      var amenIcon = function (a) { return '<img class="ic ic_sm" src="' + TC.iconSrc(a.icon) + '" alt="" aria-hidden="true" width="16" height="16">'; };
      var html = '' +
        group('quick', 'Quick filters',
          '<div class="form-check fs_switch"><input class="form-check-input" type="checkbox" id="f-deal" name="deal" value="1"><label class="form-check-label" for="f-deal">' + TC.icon('tag-primary', 'ic_sm') + '<span class="lbl_txt">Deals &amp; offers only</span><span class="fcount" data-count-for="deal:1"></span></label></div>') +
        group('destination', 'Destination', checks('destination', d.destinations.map(function (x) { return { id: x.id, label: x.name }; }))) +
        group('duration', 'Duration', checks('duration', DURATIONS.map(function (x) { return { id: x.id, label: x.label }; }))) +
        group('price', 'Price per person',
          '<div class="price_range" id="priceRange">' +
          '<div class="pr_values" aria-hidden="true"><output id="priceMinOut"></output><span>–</span><output id="priceMaxOut"></output></div>' +
          '<div class="pr_track"><span class="pr_fill"></span>' +
          '<label class="visually-hidden" for="priceMin">Minimum price per person</label>' +
          '<input type="range" id="priceMin" name="minPrice" min="' + PRICE_MIN + '" max="' + PRICE_MAX + '" step="' + PRICE_STEP + '" value="' + PRICE_MIN + '">' +
          '<label class="visually-hidden" for="priceMax">Maximum price per person</label>' +
          '<input type="range" id="priceMax" name="maxPrice" min="' + PRICE_MIN + '" max="' + PRICE_MAX + '" step="' + PRICE_STEP + '" value="' + PRICE_MAX + '">' +
          '</div><p class="form_hint mb-0">Lowest fare per person, twin sharing</p></div>') +
        group('line', 'Cruise line', checks('line', d.cruiseLines.map(function (x) { return { id: x.id, label: x.name }; }))) +
        group('ship', 'Ship', checks('ship', d.ships.map(function (x) { return { id: x.id, label: x.name }; })), false) +
        group('port', 'Departure port', checks('port', depPorts.map(function (x, i) { return { id: x.id, label: x.name + ', ' + x.country, hidden: i >= 6 }; })) +
          (depPorts.length > 6 ? '<button type="button" class="btn_link fs_more" aria-expanded="false" data-more="port">Show all ' + depPorts.length + ' ports</button>' : '')) +
        group('amenities', 'Onboard amenities', checks('amenities', d.amenities.map(function (a) { return { id: a.id, label: a.name, icon: amenIcon(a) }; })), false) +
        group('rating', 'Guest rating',
          '<ul class="fs_checks">' + [['', 'Any rating'], ['4', '4.0 & above'], ['4.5', '4.5 & above']].map(function (r, i) {
            return '<li><div class="form-check"><input class="form-check-input" type="radio" name="rating" id="f-rating-' + i + '" value="' + r[0] + '"><label class="form-check-label" for="f-rating-' + i + '">' + (r[0] ? '<img class="ic ic_sm" src="' + TC.iconSrc('star') + '" alt="" aria-hidden="true" width="16" height="16">' : '') + '<span class="lbl_txt">' + r[1] + '</span>' + (r[0] ? '<span class="fcount" data-count-for="rating:' + r[0] + '"></span>' : '') + '</label></div></li>';
          }).join('') + '</ul>') +
        group('theme', 'Cruise theme', checks('theme', d.themes.map(function (t) { return { id: t.id, label: t.name }; })));
      $('#filterForm').html(html);
    }
    function readForm() {
      var $f = $('#filterForm');
      var s = $.extend({}, state);
      ['destination', 'duration', 'line', 'ship', 'port', 'amenities', 'theme'].forEach(function (k) {
        s[k] = $f.find('input[name="' + k + '"]:checked').map(function () { return this.value; }).get();
      });
      s.deal = $('#f-deal').prop('checked');
      s.rating = $f.find('input[name="rating"]:checked').val() || '';
      var mn = +$('#priceMin').val(), mx = +$('#priceMax').val();
      s.minPrice = mn > PRICE_MIN ? mn : null;
      s.maxPrice = mx < PRICE_MAX ? mx : null;
      return s;
    }
    function syncForm(s) {
      var $f = $('#filterForm');
      ['destination', 'duration', 'line', 'ship', 'port', 'amenities', 'theme'].forEach(function (k) {
        $f.find('input[name="' + k + '"]').each(function () { this.checked = s[k].indexOf(this.value) > -1; });
      });
      // Ensure checked departure ports beyond the first 6 are visible
      if ($f.find('.fs_more_item input:checked').length) revealMore('port');
      $('#f-deal').prop('checked', s.deal);
      $f.find('input[name="rating"]').each(function () { this.checked = this.value === (s.rating || ''); });
      $('#priceMin').val(s.minPrice !== null ? s.minPrice : PRICE_MIN);
      $('#priceMax').val(s.maxPrice !== null ? s.maxPrice : PRICE_MAX);
      paintPrice();
      updateCounts(s);
    }
    function paintPrice() {
      var $mn = $('#priceMin'), $mx = $('#priceMax');
      var mn = +$mn.val(), mx = +$mx.val();
      var lo = TC.fmt.price(mn), hi = TC.fmt.price(mx) + (mx >= PRICE_MAX ? '+' : '');
      $('#priceMinOut').text(lo); $('#priceMaxOut').text(hi);
      $mn.attr('aria-valuetext', lo); $mx.attr('aria-valuetext', hi);
      var span = PRICE_MAX - PRICE_MIN;
      var el = document.getElementById('priceRange');
      if (el) { el.style.setProperty('--pr-lo', ((mn - PRICE_MIN) / span).toFixed(4)); el.style.setProperty('--pr-hi', ((mx - PRICE_MIN) / span).toFixed(4)); }
    }
    function updateCounts(s) {
      ['destination', 'duration', 'line', 'ship', 'port', 'amenities', 'theme'].forEach(function (k) {
        var base = filterList(s, k);
        $('[data-count-for^="' + k + ':"]').each(function () {
          var v = $(this).attr('data-count-for').split(':')[1];
          var n = base.filter(function (c) {
            if (k === 'destination') return c.destinationId === v;
            if (k === 'line') return c.lineId === v;
            if (k === 'ship') return c.shipId === v;
            if (k === 'port') return c.departurePortId === v;
            if (k === 'theme') return c.themes.indexOf(v) > -1;
            if (k === 'amenities') return c.amenities.indexOf(v) > -1;
            var r = DURATIONS.filter(function (x) { return x.id === v; })[0];
            return c.nights >= r.min && c.nights <= r.max;
          }).length;
          $(this).text('(' + n + ')').closest('li').toggleClass('is_zero', n === 0);
        });
      });
      var dealBase = filterList(s, 'deal');
      $('[data-count-for="deal:1"]').text('(' + dealBase.filter(function (c) { return c.discountPercent > 0 || c.tags.indexOf('deal') > -1; }).length + ')');
      var rBase = filterList(s, 'rating');
      ['4', '4.5'].forEach(function (r) { $('[data-count-for="rating:' + r + '"]').text('(' + rBase.filter(function (c) { return c.rating >= +r; }).length + ')'); });
      // Live preview count on the drawer's Apply button
      var n = filterList(s).length;
      $('#fsApply').text(n ? 'Show ' + n + ' cruise' + (n > 1 ? 's' : '') : 'No matching cruises');
    }
    function revealMore(key) {
      var $btn = $('.fs_more[data-more="' + key + '"]');
      $('#fg-' + key + ' .fs_more_item').prop('hidden', false);
      $btn.attr('aria-expanded', 'true').text('Show fewer ports');
    }

    /* ========== Active chips ========== */
    function activeList(s) {
      var out = [];
      var push = function (key, value, label) { out.push({ key: key, value: value, label: label }); };
      s.destination.forEach(function (x) { push('destination', x, d.byId.destinations[x].name); });
      s.port.forEach(function (x) { var p = depPorts.filter(function (dp) { return dp.id === x; })[0]; push('port', x, 'From ' + (p ? p.name : x)); });
      if (s.month) push('month', s.month, TC.fmt.month(s.month));
      s.duration.forEach(function (x) { push('duration', x, DURATIONS.filter(function (r) { return r.id === x; })[0].label); });
      if (s.adults !== null) { var g = s.adults + (s.children || 0); push('guests', '', g + ' guest' + (g > 1 ? 's' : '')); }
      if (s.minPrice !== null || s.maxPrice !== null) push('price', '', TC.fmt.price(s.minPrice !== null ? s.minPrice : PRICE_MIN) + ' – ' + (s.maxPrice !== null ? TC.fmt.price(s.maxPrice) : TC.fmt.price(PRICE_MAX) + '+'));
      s.line.forEach(function (x) { push('line', x, d.byId.lines[x].short || d.byId.lines[x].name); });
      s.ship.forEach(function (x) { push('ship', x, d.byId.ships[x].name); });
      s.amenities.forEach(function (x) { push('amenities', x, d.byId.amenities[x].name); });
      if (s.rating) push('rating', '', s.rating + '+ rating');
      s.theme.forEach(function (x) { push('theme', x, d.byId.themes[x].name); });
      if (s.deal) push('deal', '', 'Deals only');
      if (s.q) push('q', '', '“' + s.q + '”');
      return out;
    }
    function removeFilter(key, value) {
      var s = $.extend({}, state);
      if (MULTI.indexOf(key) > -1) s[key] = s[key].filter(function (x) { return x !== value; });
      else if (key === 'guests') { s.adults = null; s.children = null; }
      else if (key === 'price') { s.minPrice = null; s.maxPrice = null; }
      else if (key === 'deal') s.deal = false;
      else s[key] = '';
      commit(s);
    }
    function renderChips() {
      var list = activeList(state);
      var $wrap = $('#activeFilters');
      $('#filterCountBadge').text(list.length ? '(' + list.length + ')' : '');
      $('#openFilters').attr('aria-label', 'Filters' + (list.length ? ', ' + list.length + ' active' : ''));
      if (!list.length) { $wrap.prop('hidden', true).empty(); return; }
      $wrap.prop('hidden', false).html('<span class="af_label">Active filters:</span><ul class="af_list">' + list.map(function (f) {
        return '<li class="chip">' + TC.esc(f.label) + '<button type="button" data-remove="' + f.key + '" data-value="' + TC.esc(f.value) + '" aria-label="Remove filter: ' + TC.esc(f.label) + '">' + TC.icon('x', 'ic_sm') + '</button></li>';
      }).join('') + '</ul><button type="button" class="btn_link af_clear" data-clear-all>Clear all</button>');
    }

    /* ========== Headings & meta ========== */
    function renderHeading(n) {
      var title = 'Find your perfect cruise', sub = 'Compare itineraries, ships and fares across our handpicked sailings.';
      if (state.destination.length === 1) {
        var dest = d.byId.destinations[state.destination[0]];
        title = dest.name + ' cruises'; sub = dest.tagline + '.';
      } else if (state.theme.length === 1 && !state.destination.length) {
        var th = d.byId.themes[state.theme[0]];
        title = th.name; sub = th.description;
      } else if (state.line.length === 1 && !state.destination.length) {
        title = d.byId.lines[state.line[0]].name + ' cruises';
      } else if (state.deal) {
        title = 'Cruise deals & offers';
      }
      $('#srTitle').text(title);
      $('#srSubtitle').text(sub);
      document.title = title + (n ? ' (' + n + ')' : '') + ' | Thomas Cook Cruises';
    }

    /* ========== Results ========== */
    function render(opts) {
      opts = opts || {};
      var list = sortList(filterList(state), state.sort);
      var total = list.length, slice = list.slice(0, Math.min(visibleCount, total));

      renderHeading(total);
      $('#resultCount').text(total ? total + ' cruise' + (total > 1 ? 's' : '') + ' found' : 'No cruises found');
      $('#resultRange').text(total ? 'Showing ' + slice.length + ' of ' + total : '');
      $('#sortSelect').val(state.sort);
      $('#sortRadios input').each(function () { this.checked = this.value === state.sort; });
      $('.view_toggle [data-view]').each(function () { $(this).attr('aria-pressed', String($(this).data('view') === state.view)); });
      renderChips();

      $grid.attr('aria-busy', 'false').toggleClass('is_list', state.view === 'list');
      if (!total) {
        $grid.html(emptyState());
      } else {
        var col = state.view === 'list' ? 'col-12' : 'col-12 col-sm-6';
        $grid.html(slice.map(function (c, i) {
          return '<div class="' + col + '" data-reveal="fade-in" data-delay="' + (i % 4) + '">' + TC.cruiseCard(c, d, { variant: state.view }) + '</div>';
        }).join(''));
        TC.lazyImages($grid[0]);
        TC.reveal($grid[0]);
      }
      var hasMore = total > INITIAL_COUNT && visibleCount < total;
      var canCollapse = total > INITIAL_COUNT && visibleCount >= total;
      $('#loadMoreWrap').prop('hidden', !(hasMore || canCollapse));
      $('#loadMoreCount').text(total ? 'Showing ' + slice.length + ' of ' + total : '');
      $('#loadMoreButton .load_more_label').text(canCollapse ? 'Show Less' : 'Load More');
      $('#loadMoreButton').prop('disabled', loadingMore || !hasMore && !canCollapse).toggleClass('is_loading', loadingMore);
      if (opts.scroll) scrollToResults(opts.focus);
    }
    function emptyState() {
      var popular = d.destinations.slice().sort(function (a, b) { return b.cruiseCount - a.cruiseCount; }).slice(0, 4);
      var hasFilters = activeList(state).length > 0;
      return '<div class="col-12"><div class="empty_state">' +
        '<img src="' + TC.img('hero/404-ship.svg') + '" alt="" width="160" height="120">' +
        '<h3>No cruises match your search</h3>' +
        '<p>Try removing a filter, widening your price range or choosing a different month. Our experts can also find sailings that are not listed online.</p>' +
        '<div class="d-flex flex-wrap justify-content-center gap-2 mb-3">' +
        (hasFilters ? '<button type="button" class="btn btn_primary" data-clear-all>Clear filters</button>' : '') +
        '<a class="btn btn_outline" href="' + TC.url('contact-us') + '">Ask a cruise expert</a></div>' +
        '<p class="small mb-2"><strong>Popular destinations</strong></p>' +
        '<ul class="suggest_list">' + popular.map(function (x) {
          return '<li><a class="chip" href="' + TC.url('search-result', { destination: x.id }) + '" data-dest="' + x.id + '">' + TC.esc(x.name) + '</a></li>';
        }).join('') + '</ul></div></div>';
    }
    function scrollToResults(focus) {
      var top = $('#resultsTop').offset().top - ($('.header').outerHeight() || 64) - 12;
      $('html, body').stop().animate({ scrollTop: Math.max(0, top) }, 350);
      if (focus) { try { document.getElementById('resultsTop').focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    }

    /* ========== Drawers (filters + sort sheet) ========== */
    var drawer = { $el: null, $trigger: null };
    function focusables($el) { return $el.find('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex="0"]').filter(':visible'); }
    function openDrawer($el, $trigger) {
      if (drawer.$el) closeDrawer({ silent: true });
      drawer = { $el: $el, $trigger: $trigger };
      // Backdrop first in the DOM, drawer above it via z-index tokens (backdrop 1045 < drawer 1050).
      var $b = $('.custom-backdrop[data-backdrop-for="drawer"]');
      if (!$b.length) $b = $('<div class="custom-backdrop" data-backdrop-for="drawer" aria-hidden="true"></div>').appendTo('body');
      $el.attr({ role: 'dialog', 'aria-modal': 'true' }).addClass('open');
      $trigger.attr('aria-expanded', 'true');
      $('body').addClass('drawer-open');
      // double rAF: guarantees the start state is painted so the fade/slide transition always runs
      requestAnimationFrame(function () { requestAnimationFrame(function () { $b.addClass('show'); }); });
      setTimeout(function () {
        var $f = focusables($el), target = ($f.length ? $f : $el)[0];
        try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
      }, 60);
    }
    /* opts.silent: don't return focus to the trigger. opts.keepStaged: don't reset the form (used by Apply). */
    function closeDrawer(opts) {
      opts = opts || {};
      if (!drawer.$el) return;
      var $el = drawer.$el, $t = drawer.$trigger;
      $el.removeClass('open').removeAttr('role aria-modal');
      $t.attr('aria-expanded', 'false');
      $('body').removeClass('drawer-open');
      var $b = $('.custom-backdrop[data-backdrop-for="drawer"]').removeClass('show');
      setTimeout(function () { if (!drawer.$el) $b.remove(); }, 320);
      if ($el.is('#filterSidebar') && !opts.keepStaged) syncForm(state); // discard staged changes
      drawer = { $el: null, $trigger: null };
      if (!opts.silent) $t.trigger('focus');
    }
    $(document).on('keydown', function (e) {
      if (!drawer.$el) return;
      if (e.key === 'Escape') { e.preventDefault(); closeDrawer(); return; }
      if (e.key !== 'Tab') return;
      var $f = focusables(drawer.$el), first = $f[0], last = $f[$f.length - 1];
      if (!first) return;
      if (e.shiftKey && (document.activeElement === first || document.activeElement === drawer.$el[0])) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    $(document).on('click', '.custom-backdrop[data-backdrop-for="drawer"]', function () { closeDrawer(); });
    function toggleDesktopFilters($button) {
      var open = !$('.sr_layout').hasClass('filters_open');
      $('.sr_layout').toggleClass('filters_open', open);
      $('#toggleFilters').attr('aria-expanded', String(open));
      if (open) syncForm(state);
      $button.trigger('focus');
    }
    function openFiltersForViewChange() {
      if (isDesktop()) {
        if (!$('.sr_layout').hasClass('filters_open')) toggleDesktopFilters($('#toggleFilters'));
        return;
      }
      if (drawer.$el && drawer.$el.is('#filterSidebar')) return;
      syncForm(state);
      openDrawer($('#filterSidebar'), $('#openFilters'));
    }
    $('#openFilters').on('click', function () {
      if (isDesktop()) { toggleDesktopFilters($(this)); return; }
      syncForm(state); openDrawer($('#filterSidebar'), $(this));
    });
    $('#toggleFilters').on('click', function () { toggleDesktopFilters($(this)); });
    $('#fsClose').on('click', function () {
      if (drawer.$el) { closeDrawer(); return; }
      if (isDesktop()) {
        $('.sr_layout').removeClass('filters_open');
        $('#toggleFilters').attr('aria-expanded', 'false').trigger('focus');
      }
    });
    $('#openSort').on('click', function () { openDrawer($('#sortSheet'), $(this)); });
    $('#sortClose').on('click', function () { closeDrawer(); });
    $('#fsApply').on('click', function () {
      var s = readForm();
      closeDrawer({ silent: true, keepStaged: true });
      commit(s, { scroll: true, focus: true });
    });
    $('#fsReset').on('click', function () {
      syncForm(clearedState(state));
      updateCounts(readForm());
      TC.toast('Filters reset – tap “Show cruises” to apply.');
    });
    var mqDesktop = window.matchMedia('(min-width: 992px)');
    var onBreakpoint = function () { if (mqDesktop.matches && drawer.$el) closeDrawer({ silent: true }); };
    if (mqDesktop.addEventListener) mqDesktop.addEventListener('change', onBreakpoint); else mqDesktop.addListener(onBreakpoint);

    /* ========== Events ========== */
    $('#filterForm').on('click', '.fs_gtitle button', function () {
      var exp = $(this).attr('aria-expanded') === 'true';
      $(this).attr('aria-expanded', String(!exp));
      $('#' + $(this).attr('aria-controls')).prop('hidden', exp);
    });
    $('#filterForm').on('click', '.fs_more', function () {
      var key = $(this).data('more');
      if ($(this).attr('aria-expanded') === 'true') {
        $('#fg-' + key + ' .fs_more_item').filter(function () { return !$(this).find('input').prop('checked'); }).prop('hidden', true);
        $(this).attr('aria-expanded', 'false').text('Show all ' + depPorts.length + ' ports');
      } else revealMore(key);
    });
    $('#filterForm').on('input', 'input[type="range"]', function () {
      var $mn = $('#priceMin'), $mx = $('#priceMax');
      if (+$mn.val() > +$mx.val() - PRICE_STEP) {
        if (this.id === 'priceMin') $mn.val(+$mx.val() - PRICE_STEP); else $mx.val(+$mn.val() + PRICE_STEP);
      }
      paintPrice();
    });
    $('#filterForm').on('change', 'input', function () {
      var s = readForm();
      if (isDesktop() && !drawer.$el) commit(s);
      else updateCounts(s);
    });
    $('#filterForm').on('submit', function (e) { e.preventDefault(); });
    $('#fsClearTop').on('click', function () { commit(clearedState(state)); });
    $(document).on('click', '[data-clear-all]', function () { commit(clearedState(state), { scroll: true }); });
    $('#activeFilters').on('click', '[data-remove]', function () {
      var idx = $(this).closest('li').index();
      removeFilter($(this).attr('data-remove'), $(this).attr('data-value'));
      // keep keyboard focus within the chip list
      var $btns = $('#activeFilters [data-remove]');
      ($btns.eq(Math.min(idx, $btns.length - 1)).length ? $btns.eq(Math.min(idx, $btns.length - 1)) : $('#resultsTop')).trigger('focus');
    });
    $('#sortSelect').on('change', function () { commit($.extend({}, state, { sort: this.value })); });
    $('#sortRadios').html(SORTS.map(function (s) {
      return '<div class="form-check"><input class="form-check-input" type="radio" name="sortRadio" id="ss-' + s.id + '" value="' + s.id + '"><label class="form-check-label" for="ss-' + s.id + '">' + s.label + '</label></div>';
    }).join('')).on('change', 'input', function () {
      var v = this.value;
      closeDrawer();
      commit($.extend({}, state, { sort: v }), { scroll: true });
    });
    $('.view_toggle').on('click', '[data-view]', function () {
      var v = $(this).data('view');
      if (v !== state.view) commit($.extend({}, state, { view: v }), { replace: true, keepVisible: true });
      openFiltersForViewChange();
    });
    $('#loadMoreButton').on('click', function () {
      if (loadingMore) return;
      var total = filterList(state).length;
      if (visibleCount >= total) {
        visibleCount = INITIAL_COUNT;
        render();
        scrollToResults();
        return;
      }
      loadingMore = true;
      render();
      window.setTimeout(function () {
        visibleCount = Math.min(visibleCount + LOAD_STEP, total);
        loadingMore = false;
        render();
      }, 280);
    });
    $grid.on('click', 'a[data-dest]', function (e) {
      e.preventDefault();
      commit($.extend(clearedState(state), { destination: [$(this).data('dest')] }), { scroll: true });
    });
    $(window).on('popstate', function () {
      state = parseState(window.location.search);
      visibleCount = INITIAL_COUNT;
      buildWidget();
      syncUI();
      render();
    });

    function syncUI() { syncForm(state); syncWidget(); }

    /* ========== Init ========== */
    buildWidget();
    buildSidebar();
    $('body').addClass('has_sticky_bar');
    syncForm(state);
    // Normalise the URL (drops invalid params) without adding a history entry
    initialRenderTimer = window.setTimeout(function () {
      initialRenderTimer = 0;
      commit(state, { replace: true });
    }, SKELETON_MIN_MS);
  }).catch(function () {
    $grid.attr('aria-busy', 'false').html('<div class="col-12"><div class="empty_state"><h3>We could not load cruises</h3><p>Please check your connection and refresh the page.</p><button type="button" class="btn btn_primary" data-retry>Retry</button></div></div>');
  });
});
