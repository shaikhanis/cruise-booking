/* =====================================================================
   Travel Agent Dashboard (B2B)
   - Sample client bookings are generated deterministically from cruise data
     (client names masked, e.g. "R. Sharma").
   - Markup settings persist in localStorage 'tcc_b2b_markup' (non-personal).
   - Agency profile is kept in sessionStorage 'tcc_agency_demo' (demo only);
     only the agency name is copied to TC.user.
   Demo/QA flag: ?demo=1 signs in the demo agent. Harmless.
   ===================================================================== */
$(function () {
  'use strict';
  var A = window.TCAcct;
  var MARKUP_KEY = 'tcc_b2b_markup', AGENCY_KEY = 'tcc_agency_demo';
  var COMMISSION = { 'azure-horizon': 10, 'grand-meridian': 9, 'lumina-seaways': 8, 'nordic-star': 12, 'coral-crown': 8, 'pearl-orient': 11 };
  var CLIENTS = ['R. Sharma', 'P. Iyer', 'A. Khan', 'S. Mehta', 'N. Reddy', 'K. Das', 'V. Nair', 'M. Kapoor', 'J. Fernandes', 'T. Banerjee', 'H. Patel', 'L. Singh', 'D. Joshi', 'G. Menon', 'Y. Chopra', 'B. Rao', 'F. Shaikh', 'C. Pillai'];
  var CABINS = ['inside', 'oceanview', 'balcony', 'suite'];
  var D = null, BOOKINGS = [];

  TC.ready.then(function (d) {
    D = d;
    if (TC.qs('demo') === '1' && (TC.user.get() || {}).role !== 'b2b') TC.user.login({ name: 'Agent', role: 'b2b', agency: 'Demo Travels' });
    $('#acctLoading').remove();
    var u = TC.user.get();
    if (!u || u.role !== 'b2b') { showGate(u); return; }
    initApp(u);
  }).catch(function () {
    $('#acctLoading').replaceWith('<div class="empty_state"><h2 class="h4">We could not load the dashboard</h2><p>Please refresh the page or try again later.</p></div>');
  });

  function showGate(u) {
    if (u) {
      $('#gateTitle').text('This dashboard is for travel agents');
      $('#gateText').text('You are signed in as ' + (u.name || 'a customer') + ' with a customer account. Switch to the demo agent account to explore the partner tools, or go back to your account.');
      $('#gateLogin').attr('href', TC.url('my-account-b2c')).text('Go to my account');
    }
    $('#acctGate').prop('hidden', false);
  }
  $('#demoAgentBtn').on('click', function () {
    TC.user.login({ name: 'Agent', role: 'b2b', agency: 'Demo Travels' });
    TC.toast('Signed in as demo agent.', 'success');
    setTimeout(function () { window.location.reload(); }, 500);
  });

  /* ========== Init ========== */
  function initApp(u) {
    $('#acctApp').prop('hidden', false);
    paintUser(u);
    BOOKINGS = buildBookings(D);
    A.initTabs();
    renderDashboard();
    renderTable();
    renderCommission();
    initMarkup();
    initQuote();
    initAgency(u);
    $('.tc_phone').attr('href', TC.config.phoneHref).text(TC.config.phone);
    $('.tc_email').attr('href', 'mailto:' + TC.config.email).text(TC.config.email);
    $('.tc_hours').text(TC.config.hours);
  }
  function paintUser(u) {
    $('#sideName').text(u.name || 'Agent');
    $('#sideAvatar').text((u.name || 'A').charAt(0).toUpperCase());
    $('#sideAgency').text(u.agency || 'Travel agent');
    $('#dashWelcome').text('Welcome back, ' + (u.name || 'Agent'));
    $('#acctGreeting').text((u.agency ? u.agency + ' · ' : '') + 'Quote, book and track commission on cruise holidays for your clients.');
  }

  /* ========== Sample data ========== */
  function iso(dt) { return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0'); }
  function buildBookings(d) {
    var today = A.today(), list = [];
    for (var i = 0; i < 18; i++) {
      var c = d.cruises[(i * 7 + 3) % d.cruises.length];
      var booked = new Date(today);
      if (i < 3) booked.setDate(Math.max(1, today.getDate() - i)); // this month
      else booked.setDate(today.getDate() - (i * 9 - 10));
      var bookedIso = iso(booked), daysAgo = Math.round((today - booked) / 86400000);
      var cabin = CABINS[(i * 3) % 4], adults = 1 + (i % 3 === 0 ? 1 : (i % 2) + 1), children = i % 5 === 0 ? 1 : 0;
      if (adults + children > 4) children = 0;
      var status, sailing = c.departureDates[i % c.departureDates.length];
      if (i % 6 === 5) status = 'Cancelled';
      else if (daysAgo >= 70 && i % 2 === 1) { status = 'Completed'; sailing = TC.fmt.addDays(bookedIso, 45); }
      else if (i % 4 === 2) status = 'Pending payment';
      else status = 'Confirmed';
      var p = TC.pricing({ cruiseId: c.id, cabinType: cabin, guests: { adults: adults, children: children } }, d);
      var rate = COMMISSION[c.lineId] || 8;
      list.push({
        id: 'AGB' + (7301 + i * 13), client: CLIENTS[i % CLIENTS.length], cruise: c, cabin: p.cabin, pax: adults + children,
        sailing: sailing, booked: bookedIso, status: status, gross: p.total, fare: p.cruiseFare, rate: rate,
        commission: status === 'Cancelled' ? 0 : Math.round(p.cruiseFare * rate / 100)
      });
    }
    return list;
  }

  /* ========== Dashboard ========== */
  function renderDashboard() {
    var now = A.today(), ym = iso(now).slice(0, 7);
    var active = BOOKINGS.filter(function (b) { return b.status !== 'Cancelled'; });
    var thisMonth = BOOKINGS.filter(function (b) { return b.booked.slice(0, 7) === ym; });
    var gross = active.reduce(function (s, b) { return s + b.gross; }, 0);
    var earned = active.reduce(function (s, b) { return s + b.commission; }, 0);
    var pending = active.filter(function (b) { return b.status !== 'Completed'; }).reduce(function (s, b) { return s + b.commission; }, 0);
    var tile = function (icon, label, value, sub) {
      return '<div class="stat_tile"><span class="s_icon">' + TC.icon(icon + '-primary') + '</span><span class="s_label">' + label + '</span><span class="s_value">' + value + '</span><span class="s_sub">' + sub + '</span></div>';
    };
    $('#kpiGrid').html(
      tile('ticket', 'Bookings this month', thisMonth.length, BOOKINGS.length + ' in the last 6 months') +
      tile('rupee', 'Gross sales', TC.fmt.price(gross), 'Excludes cancellations') +
      tile('percent', 'Commission earned', TC.fmt.price(earned), 'On cruise fare') +
      tile('wallet', 'Pending payouts', TC.fmt.price(pending), 'Released after sailing'));

    // Monthly gross sales – last 6 months (single series, one hue)
    var months = [];
    for (var m = 5; m >= 0; m--) { var dt = new Date(now.getFullYear(), now.getMonth() - m, 1); months.push(iso(dt).slice(0, 7)); }
    var series = months.map(function (k) {
      return { k: k, v: active.filter(function (b) { return b.booked.slice(0, 7) === k; }).reduce(function (s, b) { return s + b.gross; }, 0) };
    });
    var max = Math.max.apply(null, series.map(function (x) { return x.v; })) || 1;
    var short = function (v) { return v >= 100000 ? '₹' + (v / 100000).toFixed(1) + 'L' : v ? '₹' + Math.round(v / 1000) + 'k' : '₹0'; };
    $('#barChart').html('<div class="bc_plot">' + series.map(function (x) {
      return '<div class="bc_col" title="' + TC.fmt.month(x.k) + ': ' + TC.fmt.price(x.v) + '"><span class="bc_val">' + short(x.v) + '</span><span class="bc_bar" style="height:' + Math.max(2, Math.round(x.v / max * 100)) + '%"></span></div>';
    }).join('') + '</div><div class="bc_axis">' + series.map(function (x) { return '<span>' + TC.fmt.month(x.k).split(' ')[0] + '</span>'; }).join('') + '</div>');
    var best = series.reduce(function (a, b) { return b.v > a.v ? b : a; });
    $('#chartSummary').text('Bar chart of gross sales for the last six months. Highest month: ' + TC.fmt.month(best.k) + ' at ' + TC.fmt.price(best.v) + '. Use "Show data table" for all values.');
    $('#chartTable').html('<table class="table data_table mb-0"><caption class="visually-hidden">Gross sales by month</caption><thead><tr><th scope="col">Month</th><th scope="col" class="text-end">Gross sales</th></tr></thead><tbody>' +
      series.map(function (x) { return '<tr><th scope="row">' + TC.fmt.month(x.k) + '</th><td class="text-end">' + TC.fmt.price(x.v) + '</td></tr>'; }).join('') + '</tbody></table>');

    $('#recentList').html(BOOKINGS.slice(0, 4).map(function (b) {
      return '<li><div><strong>' + TC.esc(b.client) + '</strong><span>' + TC.esc(b.cruise.title) + ' · ' + TC.fmt.date(b.sailing) + '</span></div><div class="text-end"><strong>' + TC.fmt.price(b.gross) + '</strong>' + A.badge(b.status) + '</div></li>';
    }).join(''));
  }
  $('#chartTableToggle').on('click', function () {
    var open = $(this).attr('aria-expanded') !== 'true';
    $(this).attr('aria-expanded', String(open)).text(open ? 'Hide data table' : 'Show data table');
    $('#chartTable').prop('hidden', !open);
  });

  /* ========== Bookings table ========== */
  function visibleRows() {
    var q = $.trim($('#bkSearch').val()).toLowerCase(), st = $('#bkStatus').val();
    return BOOKINGS.filter(function (b) {
      if (st && b.status !== st) return false;
      if (!q) return true;
      return (b.id + ' ' + b.client + ' ' + b.cruise.title).toLowerCase().indexOf(q) > -1;
    });
  }
  function renderTable() {
    var rows = visibleRows();
    $('#bkTable tbody').html(rows.map(function (b) {
      return '<tr><td class="nowrap"><strong>' + TC.esc(b.id) + '</strong></td><td class="nowrap">' + TC.esc(b.client) + '</td>' +
        '<td class="cruise_cell"><a href="' + TC.url('cruise-details', { id: b.cruise.id }) + '">' + TC.esc(b.cruise.title) + '</a></td>' +
        '<td class="nowrap">' + TC.fmt.date(b.sailing) + '</td><td class="nowrap">' + TC.esc(b.cabin.name) + '</td><td class="text-end">' + b.pax + '</td>' +
        '<td class="text-end nowrap">' + TC.fmt.price(b.gross) + '</td><td class="text-end nowrap">' + TC.fmt.price(b.commission) + '</td><td class="nowrap">' + A.badge(b.status) + '</td></tr>';
    }).join(''));
    $('#bkTable').closest('.table-responsive').prop('hidden', !rows.length);
    $('#bkEmpty').prop('hidden', !!rows.length);
    $('#csvBtn').prop('disabled', !rows.length);
    $('#bkCount').text('Showing ' + rows.length + ' of ' + BOOKINGS.length + ' bookings');
  }
  var t = null;
  $('#bkSearch').on('input', function () { clearTimeout(t); t = setTimeout(renderTable, 150); });
  $('#bkStatus').on('change', renderTable);
  $('#bkReset').on('click', function () { $('#bkSearch').val(''); $('#bkStatus').val(''); renderTable(); $('#bkSearch').trigger('focus'); });

  /* CSV export of the visible rows (cells guarded against spreadsheet formula injection) */
  function csvCell(v) {
    v = String(v == null ? '' : v);
    if (/^[=+\-@\t\r]/.test(v)) v = "'" + v;
    return '"' + v.replace(/"/g, '""') + '"';
  }
  $('#csvBtn').on('click', function () {
    var rows = visibleRows();
    var lines = [['Booking ID', 'Client', 'Cruise', 'Sailing date', 'Cabin', 'Pax', 'Gross (INR)', 'Commission (INR)', 'Status', 'Booked on']];
    rows.forEach(function (b) { lines.push([b.id, b.client, b.cruise.title, b.sailing, b.cabin.name, b.pax, b.gross, b.commission, b.status, b.booked]); });
    var csv = '﻿' + lines.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'client-bookings-' + iso(new Date()) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    TC.toast('Exported ' + rows.length + ' bookings to CSV.', 'success');
  });

  /* ========== Commission ========== */
  function renderCommission() {
    var tot = { n: 0, fare: 0, earned: 0, paid: 0, pending: 0 };
    var rows = D.cruiseLines.map(function (l) {
      var bs = BOOKINGS.filter(function (b) { return b.cruise.lineId === l.id && b.status !== 'Cancelled'; });
      var r = { l: l, rate: COMMISSION[l.id] || 8, n: bs.length, fare: 0, earned: 0, paid: 0 };
      bs.forEach(function (b) { r.fare += b.fare; r.earned += b.commission; if (b.status === 'Completed') r.paid += b.commission; });
      r.pending = r.earned - r.paid;
      ['n', 'fare', 'earned', 'paid', 'pending'].forEach(function (k) { tot[k] += r[k]; });
      return r;
    });
    $('#commTable tbody').html(rows.map(function (r) {
      return '<tr><th scope="row" class="nowrap">' + TC.esc(r.l.name) + '</th><td class="text-end">' + r.rate + '%</td><td class="text-end">' + r.n + '</td><td class="text-end nowrap">' + TC.fmt.price(r.fare) + '</td><td class="text-end nowrap">' + TC.fmt.price(r.earned) + '</td><td class="text-end nowrap">' + TC.fmt.price(r.paid) + '</td><td class="text-end nowrap">' + TC.fmt.price(r.pending) + '</td></tr>';
    }).join(''));
    $('#commTable tfoot').html('<tr><th scope="row">Total</th><td></td><td class="text-end">' + tot.n + '</td><td class="text-end nowrap">' + TC.fmt.price(tot.fare) + '</td><td class="text-end nowrap">' + TC.fmt.price(tot.earned) + '</td><td class="text-end nowrap">' + TC.fmt.price(tot.paid) + '</td><td class="text-end nowrap">' + TC.fmt.price(tot.pending) + '</td></tr>');
    var tile = function (label, v, sub) { return '<div class="stat_tile"><span class="s_label">' + label + '</span><span class="s_value">' + TC.fmt.price(v) + '</span><span class="s_sub">' + sub + '</span></div>'; };
    $('#commTiles').html(tile('Earned', tot.earned, tot.n + ' active bookings') + tile('Paid', tot.paid, 'Completed sailings') + tile('Pending', tot.pending, 'Next payout cycle'));
  }

  /* ========== Markup ========== */
  function getMarkup() { try { return JSON.parse(localStorage.getItem(MARKUP_KEY)) || {}; } catch (e) { return {}; } }
  function minFare(lineId) {
    var f = Infinity;
    D.cruises.forEach(function (c) { if (c.lineId === lineId) f = Math.min(f, c.priceFrom); });
    return isFinite(f) ? f : 0;
  }
  function flatMax(lineId) { return Math.floor(minFare(lineId) * 0.25 / 100) * 100; }
  /** Markup amount for a line on a given cruise fare and guest count. */
  function markupFor(lineId, fare, pax, settings) {
    var s = (settings || getMarkup())[lineId];
    if (!s || !(+s.value > 0)) return 0;
    return s.type === 'flat' ? Math.round(+s.value * pax) : Math.round(fare * +s.value / 100);
  }
  function initMarkup() {
    var saved = getMarkup();
    $('#markupRows').html('<div class="mk_head" aria-hidden="true"><span>Cruise line</span><span>Type</span><span>Value</span></div>' + D.cruiseLines.map(function (l) {
      var s = saved[l.id] || { type: 'percent', value: 0 };
      return '<div class="mk_row" role="group" aria-labelledby="mkLbl-' + l.id + '" data-line="' + l.id + '"><div class="mk_line"><span id="mkLbl-' + l.id + '">' + TC.esc(l.name) + '</span><span class="small text_muted d-block">Commission ' + (COMMISSION[l.id] || 8) + '%</span></div>' +
        '<div><label class="visually-hidden" for="mkType-' + l.id + '">Markup type for ' + TC.esc(l.name) + '</label><select class="form-select mk_type" id="mkType-' + l.id + '">' +
        '<option value="percent"' + (s.type !== 'flat' ? ' selected' : '') + '>% of fare</option><option value="flat"' + (s.type === 'flat' ? ' selected' : '') + '>₹ per guest</option></select></div>' +
        '<div><label class="visually-hidden" for="mkVal-' + l.id + '">Markup value for ' + TC.esc(l.name) + '</label><input class="form-control mk_val" type="number" inputmode="decimal" min="0" step="0.5" id="mkVal-' + l.id + '" value="' + (+s.value || 0) + '">' +
        '<div class="error_msg" id="mkVal-' + l.id + '-error"></div></div></div>';
    }).join(''));
    $('#markupRows .mk_val').each(function () {
      var $row = $(this).closest('.mk_row'), line = $row.data('line');
      $(this).data('validator', function (v) {
        var n = Number(v), flat = $row.find('.mk_type').val() === 'flat';
        if (!/^\d+(\.\d{1,2})?$/.test(v) || isNaN(n) || n < 0) return 'Enter a number of 0 or more.';
        if (!flat && n > 25) return 'Percentage markup must be between 0 and 25%.';
        if (flat && n > flatMax(line)) return 'Flat markup can be up to ' + TC.fmt.price(flatMax(line)) + ' per guest (25% of the lowest fare).';
        return '';
      });
    });
    $('#mkPreviewCruise').html(D.cruises.map(function (c) { return '<option value="' + c.id + '">' + TC.esc(c.title) + ' – ' + TC.esc(D.byId.lines[c.lineId].short) + '</option>'; }).join(''));
    $('#markupRows').on('input change', '.mk_val, .mk_type', function () {
      var $v = $(this).closest('.mk_row').find('.mk_val');
      TC.validateField($v[0]);
      updatePreview();
    });
    $('#mkPreviewCruise').on('change', updatePreview);
    updatePreview();
  }
  function formMarkup() {
    var s = {};
    $('#markupRows .mk_row').each(function () {
      var v = Number($(this).find('.mk_val').val());
      s[$(this).data('line')] = { type: $(this).find('.mk_type').val(), value: isNaN(v) || v < 0 ? 0 : v };
    });
    return s;
  }
  function updatePreview() {
    var c = D.byId.cruises[$('#mkPreviewCruise').val()]; if (!c) return;
    var $v = $('#mkVal-' + c.lineId), ok = !$v.hasClass('is-invalid');
    var net = c.priceFrom, mk = ok ? markupFor(c.lineId, net, 1, formMarkup()) : 0;
    $('#mkPreviewOut').html(
      '<div class="summary_row"><span>Net fare per guest (' + TC.esc(c.cabins[0].name) + ')</span><span>' + TC.fmt.price(net) + '</span></div>' +
      '<div class="summary_row"><span>Your markup' + (ok ? '' : ' (fix value)') + '</span><span>+ ' + TC.fmt.price(mk) + '</span></div>' +
      '<div class="summary_row total"><span>Customer price per guest</span><span>' + TC.fmt.price(net + mk) + '</span></div>');
  }
  $('#markupForm').on('submit', function (e) {
    e.preventDefault();
    var ok = true, first = null;
    $('#markupRows .mk_val').each(function () { if (!TC.validateField(this)) { ok = false; first = first || this; } });
    if (!ok) { first.focus(); return; }
    try { localStorage.setItem(MARKUP_KEY, JSON.stringify(formMarkup())); } catch (err) { /* storage blocked */ }
    TC.toast('Markup settings saved.', 'success');
    updateQuote();
  });
  $('#mkReset').on('click', function () {
    $('#markupRows .mk_val').val(0).each(function () { TC.validateField(this); });
    $('#markupRows .mk_type').val('percent');
    updatePreview();
  });

  /* ========== Quick quote ========== */
  var lastQuoteText = '';
  function initQuote() {
    $('#qCruise').html(D.cruises.map(function (c) { return '<option value="' + c.id + '">' + TC.esc(c.title) + '</option>'; }).join(''));
    $('#qCruise').on('change', fillCruise);
    $('#qDate, #qCabin, #qAdults, #qChildren').on('change', updateQuote);
    fillCruise();
  }
  function fillCruise() {
    var c = D.byId.cruises[$('#qCruise').val()];
    var today = TC.fmt.today();
    $('#qDate').html(c.departureDates.filter(function (x) { return x >= today; }).sort().map(function (x) { return '<option value="' + x + '">' + TC.fmt.date(x) + '</option>'; }).join(''));
    $('#qCabin').html(c.cabins.map(function (x) { return '<option value="' + x.type + '"' + (x.available < 1 ? ' disabled' : '') + '>' + TC.esc(x.name) + ' – ' + (x.available < 1 ? 'sold out' : TC.fmt.price(x.pricePerPerson) + ' pp · sleeps ' + x.maxOccupancy) + '</option>'; }).join(''));
    // never preselect a sold-out cabin
    var firstOpen = c.cabins.filter(function (x) { return x.available > 0; })[0];
    if (firstOpen) $('#qCabin').val(firstOpen.type);
    $('#quoteDetails').attr('href', TC.url('cruise-details', { id: c.id }));
    updateQuote();
  }
  function updateQuote() {
    var c = D.byId.cruises[$('#qCruise').val()]; if (!c) return;
    var a = +$('#qAdults').val(), ch = +$('#qChildren').val();
    var cab = c.cabins.filter(function (x) { return x.type === $('#qCabin').val(); })[0];
    var err = !cab || cab.available < 1 ? 'This cabin is sold out – choose another cabin.'
      : a + ch > cab.maxOccupancy ? cab.name + ' sleeps a maximum of ' + cab.maxOccupancy + ' guests.'
      : !$('#qDate').val() ? 'No upcoming sailings for this cruise.' : '';
    if (err) {
      $('#qError').text(err).addClass('show');
      $('#quoteOut').html('<p class="text_muted">Adjust guests to see the quote.</p>'); $('#copyQuote').prop('disabled', true); return;
    }
    $('#qError').removeClass('show').text('');
    var p = TC.pricing({ cruiseId: c.id, cabinType: $('#qCabin').val(), guests: { adults: a, children: ch } }, D);
    var mk = markupFor(c.lineId, p.cruiseFare, p.pax);
    var customer = p.total + mk, ship = D.byId.ships[c.shipId];
    $('#quoteOut').html(
      '<p class="small mb-2"><strong>' + TC.esc(c.title) + '</strong><br><span class="text_muted">' + TC.esc(ship.name) + ' · ' + TC.fmt.date($('#qDate').val()) + ' · ' + TC.esc(p.cabin.name) + ' · ' + p.pax + ' guest' + (p.pax > 1 ? 's' : '') + '</span></p>' +
      '<div class="summary_row"><span>Net fare incl. port charges &amp; GST</span><span>' + TC.fmt.price(p.total) + '</span></div>' +
      '<div class="summary_row"><span>Your markup</span><span>+ ' + TC.fmt.price(mk) + '</span></div>' +
      '<div class="summary_row total"><span>Customer price</span><span>' + TC.fmt.price(customer) + '</span></div>' +
      '<p class="form_hint">Plus commission of ' + (COMMISSION[c.lineId] || 8) + '% on cruise fare (' + TC.fmt.price(Math.round(p.cruiseFare * (COMMISSION[c.lineId] || 8) / 100)) + ') paid after sailing.</p>');
    $('#copyQuote').prop('disabled', false);
    var u = TC.user.get() || {};
    lastQuoteText = [
      'Cruise quote – ' + c.title,
      'Ship: ' + ship.name + ' (' + D.byId.lines[c.lineId].name + ')',
      'Sailing: ' + TC.fmt.date($('#qDate').val()) + ' · ' + TC.fmt.nights(c.nights),
      'Cabin: ' + p.cabin.name,
      'Guests: ' + a + ' adult' + (a > 1 ? 's' : '') + (ch ? ', ' + ch + ' child' + (ch > 1 ? 'ren' : '') : ''),
      'Total price: ' + TC.fmt.price(customer) + ' (incl. port charges & GST)',
      'Quote valid for 48 hours, subject to availability.',
      u.agency ? 'Prepared by ' + u.agency : ''
    ].filter(Boolean).join('\n');
  }
  $('#copyQuote').on('click', function () {
    var txt = lastQuoteText, done = function () { TC.toast('Quote copied to clipboard.', 'success'); };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(txt).then(done, fallback);
    } else fallback();
    function fallback() {
      var ta = $('<textarea class="visually-hidden" aria-hidden="true"></textarea>').val(txt).appendTo('body');
      ta[0].select();
      try { document.execCommand('copy'); done(); } catch (e) { TC.toast('Copy not supported – please select the text manually.', 'error'); }
      ta.remove();
    }
  });

  /* ========== Agency profile ========== */
  function initAgency(u) {
    var p = A.session.get(AGENCY_KEY, {});
    $('#agName').val(p.name || u.agency || '');
    $('#agContact').val(p.contact || ''); $('#agGst').val(p.gst || ''); $('#agIata').val(p.iata || '');
    $('#agAddr1').val(p.addr1 || ''); $('#agAddr2').val(p.addr2 || ''); $('#agCity').val(p.city || ''); $('#agState').val(p.state || ''); $('#agPin').val(p.pin || '');
  }
  $('#agGst').on('input', function () { this.value = this.value.toUpperCase().replace(/[^0-9A-Z]/g, ''); });
  $('#agPin').on('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, 6); });
  $('#agencyForm').on('submit', function (e) {
    e.preventDefault();
    if (!TC.validateForm(this)) return;
    var p = { name: $('#agName').val().trim(), contact: $('#agContact').val().trim(), gst: $('#agGst').val().trim(), iata: $('#agIata').val().trim(),
      addr1: $('#agAddr1').val().trim(), addr2: $('#agAddr2').val().trim(), city: $('#agCity').val().trim(), state: $('#agState').val(), pin: $('#agPin').val().trim() };
    A.session.set(AGENCY_KEY, p);
    var u = TC.user.get() || { role: 'b2b' };
    u.agency = p.name; TC.user.login(u); paintUser(u);
    TC.toast('Agency profile saved for this session.', 'success');
  });
});
