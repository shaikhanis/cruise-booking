/* =====================================================================
   My Account – Customer (B2C)
   Data: TC.myBookings (localStorage summaries) + 3 generated "Sample" bookings,
   TC.wishlist, demo profile/travellers in sessionStorage only (never localStorage,
   except the first name kept in TC.user).
   Demo/QA flag: ?demo=1 signs in a demo guest and, if empty, seeds one booking
   summary and two wishlist items so every state can be previewed. Harmless – it
   only writes the same non-sensitive summary data a real checkout would.
   ===================================================================== */
$(function () {
  'use strict';
  var A = window.TCAcct;
  var PROFILE_KEY = 'tcc_profile_demo', TRAV_KEY = 'tcc_travellers_demo';
  var D = null, samples = [], filter = 'all', countdownTimer = null;

  TC.ready.then(function (d) {
    D = d;
    if (TC.qs('demo') === '1') seedDemo(d);
    $('#acctLoading').remove();
    var u = TC.user.get();
    if (!u) { $('#acctGate').prop('hidden', false); return; }
    initApp(u);
  }).catch(function () {
    $('#acctLoading').replaceWith('<div class="empty_state"><h2 class="h4">We could not load your account</h2><p>Please refresh the page or try again later.</p></div>');
  });

  $('#demoGuestBtn').on('click', function () {
    TC.user.login({ name: 'Guest', role: 'b2c' });
    TC.toast('Signed in as demo guest.', 'success');
    setTimeout(function () { window.location.reload(); }, 500);
  });

  function seedDemo(d) {
    if (!TC.user.get()) TC.user.login({ name: 'Guest', role: 'b2c' });
    if (!TC.myBookings.list().length) {
      var c = d.cruises[0];
      var p = TC.pricing({ cruiseId: c.id, cabinType: 'balcony', guests: { adults: 2, children: 0 } }, d);
      TC.myBookings.add({ bookingId: 'TCB261130' + '48217', cruiseId: c.id, sailingDate: c.departureDates[0], cabinType: 'balcony', pax: 2, total: p.total, status: 'Confirmed', bookedOn: '2026-11-30', leadName: 'Guest' });
    }
    if (!TC.wishlist.list().length) { TC.wishlist.toggle(d.cruises[4].id); TC.wishlist.toggle(d.cruises[11].id); }
  }

  /* ========== App ========== */
  function initApp(u) {
    $('#acctApp').prop('hidden', false);
    paintUser(u);
    samples = buildSamples(D);
    A.initTabs(function (hash) {
      if (hash === 'wishlist') renderWishlist();
      if (hash === 'dashboard') renderDashboard();
    });
    renderDashboard();
    renderBookings();
    renderProfile();
    renderWishlist();
    renderTravellers();
    A.bindStrength('#pwNew');
  }
  function paintUser(u) {
    var name = u.name || 'Guest';
    $('#sideName').text(name);
    $('#sideAvatar').text(name.charAt(0).toUpperCase());
    $('#acctGreeting').text('Hi ' + name + ', manage your cruise bookings, profile, travellers and wishlist in one place.');
    $('#dashWelcome').text('Welcome back, ' + name);
  }

  /* ========== Bookings data ========== */
  function buildSamples(d) {
    var picks = [
      { c: d.cruises[3], date: d.cruises[3].departureDates[0], cabin: 'balcony', g: { adults: 2, children: 0 }, status: 'Confirmed', bookedOn: '2026-10-12' },
      { c: d.cruises[9], date: '2026-03-14', cabin: 'oceanview', g: { adults: 2, children: 0 }, status: 'Completed', bookedOn: '2025-11-02' },
      { c: d.cruises[14], date: d.cruises[14].departureDates[1], cabin: 'inside', g: { adults: 2, children: 1 }, status: 'Cancelled', bookedOn: '2026-08-21' }
    ];
    return picks.map(function (s, i) {
      var p = TC.pricing({ cruiseId: s.c.id, cabinType: s.cabin, guests: s.g }, d);
      return { bookingId: 'SAMPLE-' + (i + 1), cruiseId: s.c.id, sailingDate: s.date, cabinType: s.cabin, pax: s.g.adults + s.g.children, guests: s.g, total: p.total, status: s.status, bookedOn: s.bookedOn, leadName: 'Guest', sample: true };
    });
  }
  function allBookings() {
    var real = TC.myBookings.list().filter(function (b) { return D.byId.cruises[b.cruiseId]; });
    return real.concat(samples);
  }
  function bucket(b) {
    if (b.status === 'Cancelled') return 'cancelled';
    if (b.status === 'Completed' || A.daysTo(b.sailingDate) < 0) return 'completed';
    return 'upcoming';
  }
  function displayStatus(b) { return bucket(b) === 'completed' && b.status !== 'Cancelled' ? 'Completed' : b.status; }
  function cabinName(c, type) { var cb = c.cabins.filter(function (x) { return x.type === type; })[0]; return cb ? cb.name : type; }
  function find(id) { return allBookings().filter(function (b) { return b.bookingId === id; })[0]; }
  function patch(id, obj) {
    var s = samples.filter(function (b) { return b.bookingId === id; })[0];
    if (s) $.extend(s, obj); else TC.myBookings.update(id, obj);
  }

  /* ========== Dashboard ========== */
  function renderDashboard() {
    var list = allBookings();
    var upcoming = list.filter(function (b) { return bucket(b) === 'upcoming'; }).sort(function (a, b) { return a.sailingDate < b.sailingDate ? -1 : 1; });
    var tile = function (icon, label, value, sub) {
      return '<div class="stat_tile"><span class="s_icon">' + TC.icon(icon + '-primary') + '</span><span class="s_label">' + label + '</span><span class="s_value">' + value + '</span>' + (sub ? '<span class="s_sub">' + sub + '</span>' : '') + '</div>';
    };
    $('#dashStats').html(
      tile('calendar', 'Upcoming trips', upcoming.length, 'Confirmed &amp; pending') +
      tile('ticket', 'Total bookings', list.length, 'Including samples') +
      tile('heart', 'Wishlist', TC.wishlist.list().length, '<a href="#wishlist">View saved cruises</a>'));
    clearInterval(countdownTimer);
    var nx = upcoming[0];
    if (!nx) {
      $('#nextCruise').html('<div class="empty_state mb-3"><h3>No upcoming cruises yet</h3><p>Your next adventure is waiting – browse sailings and lock in today\'s fares.</p><a class="btn btn_primary" href="' + TC.url('search-result') + '">Find a cruise</a></div>');
      return;
    }
    var c = D.byId.cruises[nx.cruiseId], ship = D.byId.ships[c.shipId];
    $('#nextCruise').html('<article class="next_cruise">' +
      '<img src="' + TC.img(c.images[0]) + '" alt="" width="800" height="500" loading="lazy">' +
      '<div class="nc_body"><span class="eyebrow">Your next cruise' + (nx.sample ? ' · Sample' : '') + '</span>' +
      '<h3>' + TC.esc(c.title) + '</h3>' +
      '<p class="nc_meta">' + TC.icon('ship-white', 'ic_sm') + TC.esc(ship.name) + ' <span aria-hidden="true">·</span> ' + TC.icon('calendar-white', 'ic_sm') + TC.fmt.date(nx.sailingDate) + '</p>' +
      '<div class="countdown" role="timer" aria-label="Time until departure" id="countdown"></div>' +
      '<a class="btn btn_accent btn_sm" href="#bookings">Manage booking</a></div></article>');
    var tick = function () {
      var ms = new Date(nx.sailingDate + 'T00:00:00') - new Date();
      if (ms < 0) ms = 0;
      var dd = Math.floor(ms / 86400000), hh = Math.floor(ms / 3600000) % 24, mm = Math.floor(ms / 60000) % 60;
      $('#countdown').html([[dd, 'Days'], [hh, 'Hours'], [mm, 'Minutes']].map(function (x) { return '<span><strong>' + x[0] + '</strong>' + x[1] + '</span>'; }).join(''));
    };
    tick(); countdownTimer = setInterval(tick, 60000);
  }

  /* ========== Bookings list ========== */
  $('#bookingFilters').on('click', 'button', function () {
    filter = $(this).data('filter');
    $('#bookingFilters button').attr('aria-pressed', 'false');
    $(this).attr('aria-pressed', 'true');
    renderBookings();
  });
  function renderBookings() {
    var list = allBookings(), counts = { all: list.length, upcoming: 0, completed: 0, cancelled: 0 };
    list.forEach(function (b) { counts[bucket(b)]++; });
    $('#bookingFilters button').each(function () {
      var f = $(this).data('filter'); var label = { all: 'All', upcoming: 'Upcoming', completed: 'Completed', cancelled: 'Cancelled' }[f];
      $(this).html(label + '<span class="cnt">(' + counts[f] + ')</span>');
    });
    var shown = list.filter(function (b) { return filter === 'all' || bucket(b) === filter; });
    $('#bookingCount').text(shown.length + ' booking' + (shown.length === 1 ? '' : 's') + ' shown');
    if (!shown.length) {
      $('#bookingList').html('<div class="empty_state"><h3>No ' + (filter === 'all' ? '' : filter + ' ') + 'bookings</h3><p>When you book a cruise it will appear here with your e-voucher.</p><a class="btn btn_primary" href="' + TC.url('search-result') + '">Explore cruises</a></div>');
      return;
    }
    var last = TC.lastBooking.get(), realList = TC.myBookings.list();
    var voucherId = last && realList[0] && realList[0].bookingId === last.bookingId ? last.bookingId : null;
    $('#bookingList').html(shown.map(function (b) {
      var c = D.byId.cruises[b.cruiseId], ship = D.byId.ships[c.shipId], bk = bucket(b), canChange = bk === 'upcoming';
      var voucher = b.bookingId === voucherId
        ? '<a class="btn btn_primary btn_sm" href="' + TC.url('booking-confirmation') + '">' + TC.icon('ticket-white', 'ic_sm') + 'View voucher</a>'
        : '<button type="button" class="btn btn_primary btn_sm" data-act="details" data-id="' + TC.esc(b.bookingId) + '">' + TC.icon('ticket-white', 'ic_sm') + (bk === 'cancelled' ? 'View details' : 'View voucher') + '</button>';
      return '<article class="booking_card" aria-labelledby="bk-' + TC.esc(b.bookingId) + '">' +
        '<div class="bk_media"><img src="' + TC.img(c.images[0]) + '" alt="" width="800" height="500" loading="lazy"></div>' +
        '<div class="bk_body">' +
        '<div class="bk_top"><div class="bk_badges">' + A.badge(displayStatus(b)) + (b.sample ? '<span class="badge_tag sample_tag">Sample</span>' : '') + '</div><span class="bk_id">' + (b.sample ? 'Demo booking' : 'Booking ID ' + TC.esc(b.bookingId)) + '</span></div>' +
        '<h3 id="bk-' + TC.esc(b.bookingId) + '"><a href="' + TC.url('cruise-details', { id: c.id }) + '">' + TC.esc(c.title) + '</a></h3>' +
        '<ul class="bk_meta">' +
        '<li>' + TC.icon('calendar', 'ic_sm') + TC.fmt.date(b.sailingDate) + ' · ' + TC.fmt.nights(c.nights) + '</li>' +
        '<li>' + TC.icon('ship', 'ic_sm') + TC.esc(ship.name) + '</li>' +
        '<li>' + TC.icon('bed', 'ic_sm') + TC.esc(cabinName(c, b.cabinType)) + '</li>' +
        '<li>' + TC.icon('users', 'ic_sm') + (+b.pax || 0) + ' guest' + (+b.pax > 1 ? 's' : '') + '</li></ul>' +
        '<div class="bk_foot"><div><span class="text_muted small d-block">Total paid</span><strong class="bk_total">' + TC.fmt.price(b.total) + '</strong></div>' +
        '<div class="bk_actions">' + voucher +
        (canChange ? '<button type="button" class="btn btn_light btn_sm" data-act="modify" data-id="' + TC.esc(b.bookingId) + '">' + TC.icon('edit', 'ic_sm') + 'Modify</button>' +
          '<button type="button" class="btn btn_light btn_sm bk_cancel" data-act="cancel" data-id="' + TC.esc(b.bookingId) + '">' + TC.icon('x', 'ic_sm') + 'Cancel</button>' : '') +
        '</div></div></div></article>';
    }).join(''));
  }

  $('#bookingList').on('click', '[data-act]', function () {
    var b = find(String($(this).data('id'))); if (!b) return;
    var act = $(this).data('act');
    if (act === 'details') showDetails(b);
    else if (act === 'modify') showModify(b);
    else if (act === 'cancel') showCancel(b);
  });

  function showDetails(b) {
    var c = D.byId.cruises[b.cruiseId], ship = D.byId.ships[c.shipId], port = D.byId.ports[c.departurePortId];
    var row = function (k, v) { return '<div class="summary_row"><span>' + k + '</span><span class="text-end">' + v + '</span></div>'; };
    A.modal(TC.esc(c.title),
      (b.sample ? '<p class="notice mb-3">' + TC.icon('info-primary', 'ic_sm') + 'This is a sample booking for demonstration.</p>' : '') +
      row('Booking ID', b.sample ? 'Sample' : TC.esc(b.bookingId)) +
      row('Status', A.badge(displayStatus(b))) +
      row('Ship', TC.esc(ship.name)) +
      row('Departs', TC.esc(port.name) + ', ' + TC.fmt.date(b.sailingDate)) +
      row('Returns', TC.fmt.date(TC.fmt.addDays(b.sailingDate, c.nights))) +
      row('Cabin', TC.esc(cabinName(c, b.cabinType))) +
      row('Guests', +b.pax || 0) +
      row('Booked on', b.bookedOn ? TC.fmt.date(b.bookedOn) : '—') +
      '<div class="summary_row total"><span>Total paid</span><span>' + TC.fmt.price(b.total) + '</span></div>',
      '<a class="btn btn_light" href="' + TC.url('cruise-details', { id: c.id }) + '">View cruise</a><button type="button" class="btn btn_primary" data-print>' + TC.icon('printer-white', 'ic_sm') + 'Print</button>');
  }

  function showModify(b) {
    var c = D.byId.cruises[b.cruiseId];
    var adults = (b.guests && b.guests.adults) || Math.min(4, b.pax || 2), children = (b.guests && b.guests.children) || 0;
    var dates = c.departureDates.filter(function (x) { return A.daysTo(x) > 0; });
    var opts = function (from, to, sel) { var h = ''; for (var i = from; i <= to; i++) h += '<option value="' + i + '"' + (i === sel ? ' selected' : '') + '>' + i + '</option>'; return h; };
    var m = A.modal('Modify booking',
      '<form id="modifyForm" novalidate><p class="small text_muted">' + TC.esc(c.title) + '</p>' +
      '<div class="form_group"><label class="form_label" for="mdDate">Sailing date</label><select class="form-select" id="mdDate">' +
      dates.map(function (x) { return '<option value="' + x + '"' + (x === b.sailingDate ? ' selected' : '') + '>' + TC.fmt.date(x) + (x === b.sailingDate ? ' (current)' : '') + '</option>'; }).join('') + '</select></div>' +
      '<div class="row g-3"><div class="col-6 form_group mb-0"><label class="form_label" for="mdAdults">Adults</label><select class="form-select" id="mdAdults">' + opts(1, 4, adults) + '</select></div>' +
      '<div class="col-6 form_group mb-0"><label class="form_label" for="mdChildren">Children</label><select class="form-select" id="mdChildren">' + opts(0, 3, children) + '</select></div></div>' +
      '<div class="error_msg" id="mdError" role="alert"></div>' +
      '<p class="form_hint mt-3">Changes are subject to availability and fare difference. Our team will confirm within 24 hours.</p></form>',
      '<button type="button" class="btn btn_light" data-bs-dismiss="modal">Close</button><button type="submit" form="modifyForm" class="btn btn_primary">Submit request</button>');
    m.$el.find('#modifyForm').on('submit', function (e) {
      e.preventDefault();
      var a = +$('#mdAdults').val(), ch = +$('#mdChildren').val(), dt = $('#mdDate').val();
      var cab = c.cabins.filter(function (x) { return x.type === b.cabinType; })[0], cap = cab ? cab.maxOccupancy : 4;
      if (a + ch > cap) { $('#mdError').text((cab ? cab.name : 'This cabin') + ' sleeps a maximum of ' + cap + ' guests.').addClass('show'); return; }
      if (dt === b.sailingDate && a === adults && ch === children) { $('#mdError').text('Please change the date or number of guests.').addClass('show'); return; }
      patch(b.bookingId, { status: 'Modification requested' });
      m.hide();
      TC.toast('Modification request submitted – we will confirm within 24 hours.', 'success');
      renderBookings(); renderDashboard();
    });
  }

  function cancellationTier(days) {
    var tiers = (D.common.policies.cancellation || []).map(function (t) { return { text: t, pct: +((t.match(/(\d+)%/) || [0, 100])[1]) }; });
    var idx = days > 90 ? 0 : days >= 60 ? 1 : days >= 30 ? 2 : 3;
    return { tier: tiers[Math.min(idx, tiers.length - 1)] || { text: 'Cancellation charges apply', pct: 100 }, tiers: tiers, idx: idx };
  }
  function showCancel(b) {
    var c = D.byId.cruises[b.cruiseId], days = A.daysTo(b.sailingDate), t = cancellationTier(days);
    var charge = Math.round(b.total * t.tier.pct / 100), refund = b.total - charge;
    var m = A.modal('Cancel booking?',
      '<p><strong>' + TC.esc(c.title) + '</strong><br><span class="small text_muted">Sailing ' + TC.fmt.date(b.sailingDate) + ' · ' + days + ' days to departure</span></p>' +
      '<ul class="tier_list">' + t.tiers.map(function (x, i) { return '<li' + (i === t.idx ? ' class="active" aria-current="true"' : '') + '>' + TC.esc(x.text) + '</li>'; }).join('') + '</ul>' +
      '<div class="summary_row"><span>Amount paid</span><span>' + TC.fmt.price(b.total) + '</span></div>' +
      '<div class="summary_row"><span>Cancellation charge (' + t.tier.pct + '%)</span><span>− ' + TC.fmt.price(charge) + '</span></div>' +
      '<div class="summary_row total"><span>Estimated refund</span><span>' + TC.fmt.price(refund) + '</span></div>' +
      '<p class="form_hint mt-2">Estimate only. Final refund follows the cruise line\'s terms and is processed to the original payment method within 7–14 working days.</p>',
      '<button type="button" class="btn btn_light" data-bs-dismiss="modal">Keep booking</button><button type="button" class="btn btn_primary bk_confirm_cancel" id="confirmCancel">Confirm cancellation</button>');
    m.$el.find('#confirmCancel').on('click', function () {
      patch(b.bookingId, { status: 'Cancelled' });
      m.hide();
      TC.toast('Booking cancelled. Estimated refund ' + TC.fmt.price(refund) + '.', 'success');
      renderBookings(); renderDashboard();
    });
  }

  /* ========== Profile (session only) ========== */
  function getProfile() {
    var u = TC.user.get() || {};
    return $.extend({ name: u.name || '', email: '', cc: '+91', phone: '', dob: '', city: '', nationality: '' }, A.session.get(PROFILE_KEY, {}));
  }
  function renderProfile() {
    var p = getProfile();
    var item = function (k, v) { return '<div><dt>' + k + '</dt><dd' + (v ? '' : ' class="empty"') + '>' + (v ? TC.esc(v) : 'Not added') + '</dd></div>'; };
    $('#profileList').html(
      item('Full name', p.name) +
      item('Email', A.maskEmail(p.email)) +
      item('Mobile', p.phone ? p.cc + ' ' + A.maskPhone(p.phone) : '') +
      item('Date of birth', p.dob ? '•• ••• ' + p.dob.slice(0, 4) : '') +
      item('City', p.city) +
      item('Nationality', p.nationality));
  }
  function toggleEdit(on) {
    $('#profileView').prop('hidden', on);
    $('#profileForm').prop('hidden', !on);
    $('#profileEditBtn').prop('hidden', on);
    if (on) {
      var p = getProfile();
      $('#pfName').val(p.name); $('#pfEmail').val(p.email); $('#pfCc').val(p.cc); $('#pfPhone').val(p.phone);
      $('#pfDob').val(p.dob); $('#pfCity').val(p.city); $('#pfNat').val(p.nationality);
      var t = TC.fmt.today().split('-'); // local date parts (UTC would be a day early before 05:30 IST)
      $('#pfDob').attr({ max: (+t[0] - 18) + '-' + t[1] + '-' + (t[1] === '02' && t[2] === '29' ? '28' : t[2]), min: '1920-01-01' });
      $('#pfName').trigger('focus');
    } else { $('#profileEditBtn').trigger('focus'); }
  }
  $('#profileEditBtn').on('click', function () { toggleEdit(true); });
  $('#profileCancel').on('click', function () { $('#profileForm .is-invalid').removeClass('is-invalid'); $('#profileForm .error_msg').removeClass('show'); toggleEdit(false); });
  $('#pfPhone').on('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, 10); });
  $('#profileForm').on('submit', function (e) {
    e.preventDefault();
    if (!TC.validateForm(this)) return;
    var p = { name: $('#pfName').val().trim(), email: $('#pfEmail').val().trim(), cc: $('#pfCc').val(), phone: $('#pfPhone').val().trim(), dob: $('#pfDob').val(), city: $('#pfCity').val().trim(), nationality: $('#pfNat').val() };
    A.session.set(PROFILE_KEY, p); // session only – cleared when the browser tab closes
    var u = TC.user.get() || { role: 'b2c' };
    u.name = p.name.split(' ')[0]; // only the first name is kept in localStorage
    TC.user.login(u);
    paintUser(u);
    renderProfile(); toggleEdit(false);
    TC.toast('Profile updated for this session.', 'success');
  });

  /* ========== Wishlist ========== */
  function renderWishlist() {
    var ids = TC.wishlist.list().filter(function (id) { return D.byId.cruises[id]; });
    if (!ids.length) {
      $('#wishGrid').html('<div class="col-12"><div class="empty_state"><h3>Your wishlist is empty</h3><p>Tap the heart on any cruise to save it here and compare later.</p><a class="btn btn_primary" href="' + TC.url('search-result') + '">Browse cruises</a></div></div>');
      return;
    }
    $('#wishGrid').html(ids.map(function (id) { return '<div class="col-12 col-md-6 col-xl-4">' + TC.cruiseCard(D.byId.cruises[id], D) + '</div>'; }).join(''));
  }
  // Runs after the global wishlist toggle handler (registered earlier on document)
  $(document).on('click', '#wishGrid [data-wish]', function () {
    setTimeout(function () {
      renderWishlist(); renderDashboard();
      var $f = $('#wishGrid .wishlist_btn').first(); ($f.length ? $f : $('#tab-wishlist')).trigger('focus');
    }, 0);
  });

  /* ========== Travellers (session only) ========== */
  function renderTravellers() {
    var l = A.session.get(TRAV_KEY, []);
    if (!l.length) { $('#travList').html('<li class="trav_empty text_muted">No saved travellers yet.</li>'); return; }
    $('#travList').html(l.map(function (t, i) {
      return '<li class="trav_item"><span class="avatar_chip" aria-hidden="true">' + TC.esc(t.first.charAt(0).toUpperCase()) + '</span><div><strong>' + TC.esc(t.first + ' ' + t.last) + '</strong><span>' + TC.esc(t.rel) + '</span></div>' +
        '<button type="button" class="icon_btn" data-remove="' + i + '" aria-label="Remove ' + TC.esc(t.first + ' ' + t.last) + '">' + TC.icon('trash') + '</button></li>';
    }).join(''));
  }
  $('#travForm').on('submit', function (e) {
    e.preventDefault();
    if (!TC.validateForm(this)) return;
    var l = A.session.get(TRAV_KEY, []);
    if (l.length >= 8) { TC.toast('You can save up to 8 travellers.', 'error'); return; }
    l.push({ first: $('#trFirst').val().trim(), last: $('#trLast').val().trim(), rel: $('#trRel').val() });
    A.session.set(TRAV_KEY, l);
    this.reset(); renderTravellers();
    TC.toast('Traveller added.', 'success');
    $('#trFirst').trigger('focus');
  });
  $('#travList').on('click', '[data-remove]', function () {
    var l = A.session.get(TRAV_KEY, []); l.splice(+$(this).data('remove'), 1);
    A.session.set(TRAV_KEY, l); renderTravellers();
    TC.toast('Traveller removed.');
    $('#trFirst').trigger('focus');
  });

  /* ========== Change password (mock – nothing stored) ========== */
  $('#pwForm').on('submit', function (e) {
    e.preventDefault();
    $('#pwDone').prop('hidden', true);
    if (!TC.validateForm(this)) return;
    if ($('#pwNew').val() === $('#pwCurrent').val()) {
      $('#pwNew').addClass('is-invalid').attr('aria-invalid', 'true');
      $('#pwNew-error').length ? $('#pwNew-error').text('New password must be different from the current one.').addClass('show') : TC.toast('New password must be different from the current one.', 'error');
      $('#pwNew').trigger('focus');
      return;
    }
    this.reset();
    $('#pwNew').trigger('input');
    $('#pwDone').html(TC.icon('check-circle') + '<span>Password updated (demo). You will be asked to sign in again on other devices.</span>').prop('hidden', false);
    TC.toast('Password updated.', 'success');
  });
});
