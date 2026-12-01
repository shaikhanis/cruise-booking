/* =====================================================================
   Booking confirmation / e-voucher page
   Reads TC.lastBooking (sessionStorage). Without one an empty state is shown.
   QA demo mode: ?demo=1 seeds a sample confirmed booking (fictitious names,
   example.com email, masked IDs) into TC.lastBooking only – it is NOT added
   to My Bookings, so it is harmless.
   Privacy: contact details and passport numbers are only ever shown masked;
   the email/share actions include the booking ID only – no personal data.
   ===================================================================== */
$(function () {
  'use strict';


  function maskEmail(e) {
    e = String(e || ''); var at = e.indexOf('@');
    if (at < 1) return e ? '•••' : '';
    return e.charAt(0) + '•••' + e.slice(at);
  }
  function maskPhone(p) {
    if (/•/.test(String(p || ''))) return String(p); // already masked at checkout
    p = String(p || '').replace(/\D/g, '');
    return p.length > 4 ? p.slice(0, -4).replace(/\d/g, '•') + p.slice(-4) : p;
  }
  function fmtDateTime(iso) {
    try {
      return new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch (e) { return TC.fmt.date(String(iso).slice(0, 10)); }
  }
  function demoBooking(d) {
    var t = new Date();
    var id = 'TCB' + String(t.getFullYear()).slice(2) + String(t.getMonth() + 1).padStart(2, '0') + String(t.getDate()).padStart(2, '0') + '00001';
    var b = {
      cruiseId: 'TCC1004', sailingDate: d.byId.cruises.TCC1004.departureDates[0], cabinType: 'balcony',
      guests: { adults: 2, children: 0 },
      passengers: [
        { type: 'adult', title: 'Mr', firstName: 'Demo', lastName: 'Guest', dob: '1988-05-14', gender: 'Male', nationality: 'Indian', passportMasked: '••••4567', meal: 'Veg' },
        { type: 'adult', title: 'Ms', firstName: 'Sample', lastName: 'Guest', dob: '1990-09-02', gender: 'Female', nationality: 'Indian', passportMasked: '••••8910', meal: 'Jain' }
      ],
      contact: { name: 'Demo Guest', email: 'demo.guest@example.com', phone: '9000000000', countryCode: '+91' },
      addons: [{ id: 'wifi' }, { id: 'insurance' }], specialRequests: 'Anniversary celebration',
      coupon: { code: 'EARLY15', discount: 25000 },
      bookingId: id, payment: { method: 'Card', brand: 'Visa', last4: '1111' },
      paidAt: t.toISOString(), status: 'Confirmed'
    };
    b.total = TC.pricing(b, d).total;
    return b;
  }

  TC.ready.then(function (d) {
    var b = TC.lastBooking.get();
    if ((!b || !b.bookingId) && TC.qs('demo') === '1') { b = demoBooking(d); TC.lastBooking.set(b); }
    $('#bcLoading').remove();
    if (!b || !b.bookingId || !d.byId.cruises[b.cruiseId]) { $('#bcEmpty').prop('hidden', false); return; }

    var c = d.byId.cruises[b.cruiseId];
    var ship = d.byId.ships[c.shipId], line = d.byId.lines[c.lineId];
    var p = TC.pricing(b, d);
    var paid = b.total != null ? b.total : p.total;
    var domestic = c.destinationId === 'indian-coast';
    var endDate = TC.fmt.addDays(b.sailingDate, c.nights);
    var itin = c.itinerary || [];
    var embark = itin.length ? itin[0].port : d.byId.ports[c.departurePortId].name;
    var disembark = itin.length ? itin[itin.length - 1].port : embark;
    var lead = (b.passengers || [])[0] || {};

    $('#bcWrap').prop('hidden', false);
    document.title = 'Booking ' + b.bookingId + ' confirmed | Thomas Cook Cruises';

    /* ========== Hero ========== */
    $('#successText').text('Thank you' + (lead.firstName ? ', ' + lead.firstName : '') + '. Your ' + c.title + ' is confirmed. We have sent the e-voucher to your registered email.');
    $('#bookingId').text(b.bookingId);
    var pay = b.payment || {};
    var payText = pay.method === 'Card' ? (pay.brand || 'Card') + ' •••• ' + (pay.last4 || '') : (pay.method || '') + (pay.brand && pay.method !== 'UPI' ? ' – ' + pay.brand : '');
    var statusCls = /confirm/i.test(b.status) ? 'success' : /cancel/i.test(b.status) ? 'danger' : 'warning';
    $('#bidMeta').html(
      '<div><dt>Status</dt><dd><span class="badge_tag ' + statusCls + '">' + TC.icon('check-circle-primary', 'ic_sm') + TC.esc(b.status || 'Confirmed') + '</span></dd></div>' +
      '<div><dt>Booked on</dt><dd>' + TC.esc(fmtDateTime(b.paidAt)) + '</dd></div>' +
      '<div><dt>Paid via</dt><dd>' + TC.esc(payText) + '</dd></div>' +
      '<div><dt>Amount paid</dt><dd><strong>' + TC.fmt.price(paid) + '</strong></dd></div>'
    );
    setTimeout(function () { $('#liveMsg').text('Booking confirmed. Your booking ID is ' + b.bookingId.split('').join(' ') + '.'); }, 400);

    /* ========== Cruise summary ========== */
    var adults = p.adults, kids = p.children;
    $('#cruiseSummary').html(
      '<div class="cs_top"><img src="' + TC.img(c.images[0]) + '" alt="' + TC.esc(ship.name) + '" width="200" height="130">' +
      '<div><p class="cs_line mb-1">' + TC.esc(line.name) + '</p><h3 class="cs_title">' + TC.esc(c.title) + '</h3>' +
      '<p class="mb-0 small text_muted">' + TC.esc(ship.name) + ' · ' + TC.fmt.nights(c.nights) + '</p></div></div>' +
      '<dl class="cs_grid">' +
      '<div><dt>' + TC.icon('calendar-primary', 'ic_sm') + 'Sailing dates</dt><dd>' + TC.fmt.date(b.sailingDate) + ' – ' + TC.fmt.date(endDate) + '</dd></div>' +
      '<div><dt>' + TC.icon('anchor-primary', 'ic_sm') + 'Embark</dt><dd>' + TC.esc(embark) + '</dd></div>' +
      '<div><dt>' + TC.icon('map-pin-primary', 'ic_sm') + 'Disembark</dt><dd>' + TC.esc(disembark) + '</dd></div>' +
      '<div><dt>' + TC.icon('bed-primary', 'ic_sm') + 'Cabin</dt><dd>' + TC.esc(p.cabin.name) + '</dd></div>' +
      '<div><dt>' + TC.icon('users-primary', 'ic_sm') + 'Guests</dt><dd>' + adults + ' Adult' + (adults > 1 ? 's' : '') + (kids ? ', ' + kids + ' Child' + (kids > 1 ? 'ren' : '') : '') + '</dd></div>' +
      '<div><dt>' + TC.icon('ship-primary', 'ic_sm') + 'Ship</dt><dd>' + TC.esc(ship.name) + '</dd></div>' +
      '</dl>' +
      (b.specialRequests ? '<p class="special_req mb-0"><strong>Special requests:</strong> ' + TC.esc(b.specialRequests) + '</p>' : '')
    );

    /* ========== Passengers ========== */
    var rows = (b.passengers || []).map(function (x, i) {
      var group = x.type === 'child' ? 'Child (2–11)' : 'Adult (18+)';
      var doc = x.passportMasked ? 'Passport ' + x.passportMasked : (domestic ? 'Govt. photo ID' : '—');
      return '<tr>' +
        '<td data-label="Guest"><strong>' + TC.esc([x.title, x.firstName, x.lastName].join(' ')) + '</strong>' + (i === 0 ? ' <span class="badge_tag gold">Lead</span>' : '') + '</td>' +
        '<td data-label="Type">' + (x.type === 'child' ? 'Child' : 'Adult') + '</td>' +
        '<td data-label="Age group">' + group + '</td>' +
        '<td data-label="Meal">' + TC.esc(x.meal || '—') + '</td>' +
        '<td data-label="ID">' + TC.esc(doc) + '</td></tr>';
    }).join('');
    $('#paxTable').html('<table class="pax_table"><caption class="visually-hidden">Guests on this booking</caption><thead><tr><th scope="col">Guest</th><th scope="col">Type</th><th scope="col">Age group</th><th scope="col">Meal</th><th scope="col">ID document</th></tr></thead><tbody>' + rows + '</tbody></table>');
    var ct = b.contact || {};
    $('#contactInfo').html('<h3 class="sub_title">Lead contact</h3><ul class="contact_list">' +
      (ct.email ? '<li>' + TC.icon('mail-primary', 'ic_sm') + '<span><span class="visually-hidden">Email: </span>' + TC.esc(maskEmail(ct.email)) + '</span></li>' : '') +
      (ct.phone ? '<li>' + TC.icon('phone-primary', 'ic_sm') + '<span><span class="visually-hidden">Mobile: </span>' + TC.esc((ct.countryCode || '') + ' ' + maskPhone(ct.phone)) + '</span></li>' : '') +
      '</ul><p class="form_hint mb-0">Contact details are masked for your privacy.</p>');

    /* ========== Itinerary ========== */
    $('#itinList').html(itin.map(function (s) {
      var times = s.type === 'sea' ? 'Cruising' : [s.arrive ? 'Arrive ' + s.arrive : '', s.depart ? 'Depart ' + s.depart : ''].filter(Boolean).join(' · ');
      return '<li class="it_' + TC.esc(s.type) + '"><span class="it_day">Day ' + s.day + '</span>' +
        '<span class="it_body"><strong>' + TC.esc(s.port) + (s.country ? ', ' + TC.esc(s.country) : '') + '</strong>' +
        '<span class="it_meta">' + TC.fmt.date(TC.fmt.addDays(b.sailingDate, s.day - 1)) + (times ? ' · ' + TC.esc(times) : '') + '</span></span></li>';
    }).join(''));

    /* ========== Fare ========== */
    $('#addonList').html(p.addonLines.length
      ? '<h3 class="sub_title">Add-ons</h3><ul class="addon_list">' + p.addonLines.map(function (a) { return '<li>' + TC.icon('check-primary', 'ic_sm') + TC.esc(a.name) + '</li>'; }).join('') + '</ul>'
      : '');
    $('#fareRows').html(TC.fareRows(p) +
      (b.coupon && b.coupon.code ? '<p class="form_hint mt-1 mb-0">Coupon ' + TC.esc(b.coupon.code) + ' applied.</p>' : '') +
      '<div class="summary_row paid_row"><span>' + TC.icon('check-circle-primary', 'ic_sm') + 'Amount paid</span><span>' + TC.fmt.price(paid) + '</span></div>');

    /* ========== What's next ========== */
    var checkin = TC.fmt.addDays(b.sailingDate, -30);
    var next = [
      ['ticket-primary', 'E-voucher sent', 'Keep your booking ID ' + TC.esc(b.bookingId) + ' handy – print this page or save it as PDF.'],
      ['shield-primary', 'Travel documents', domestic
        ? 'Carry a valid government photo ID for every guest (school ID or birth certificate for children).'
        : 'Passports must be valid for at least 6 months after your return date, with blank pages for stamps.'],
      ['calendar-primary', 'Online check-in opens ' + TC.fmt.date(checkin), 'Complete check-in 30 days before sailing to choose your boarding time and receive boarding passes.'],
      ['globe-primary', 'Visa assistance', domestic ? 'No visa needed for Indian coastal sailings.' : 'Our visa desk can help with the visas needed for the ports on your itinerary.'],
      ['plane-primary', 'Flights & transfers', 'Arrive at ' + TC.esc(embark) + ' a day early. Ask us to add flights, hotels and port transfers.']
    ];
    $('#nextList').html(next.map(function (n) {
      return '<li><span class="nx_icon" aria-hidden="true">' + TC.icon(n[0]) + '</span><div><strong>' + n[1] + '</strong><p class="mb-0">' + n[2] + '</p></div></li>';
    }).join(''));

    /* ========== Support ========== */
    $('#supportList').html(
      '<li><a href="' + TC.config.phoneHref + '">' + TC.icon('phone-primary') + TC.esc(TC.config.phone) + '</a></li>' +
      '<li><a href="mailto:' + TC.esc(TC.config.email) + '?subject=' + encodeURIComponent('Booking ' + b.bookingId) + '">' + TC.icon('mail-primary') + TC.esc(TC.config.email) + '</a></li>' +
      '<li><span>' + TC.icon('clock-primary') + TC.esc(TC.config.hours) + '</span></li>'
    );

    /* ========== Actions ========== */
    function copyText(text) {
      if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
      return new Promise(function (resolve, reject) {
        var ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy') ? resolve() : reject(); } catch (e) { reject(e); }
        document.body.removeChild(ta);
      });
    }
    $('#copyId').on('click', function () {
      copyText(b.bookingId).then(function () {
        $('#copyText').text('Copied'); $('#copyIcon').prop('hidden', false);
        $('#liveMsg').text('Booking ID copied to clipboard.');
        setTimeout(function () { $('#copyText').text('Copy'); $('#copyIcon').prop('hidden', true); }, 2500);
      }).catch(function () { TC.toast('Could not copy – please select the booking ID manually.', 'error'); });
    });
    $('#printBtn').on('click', function () { window.print(); });
    var subject = 'My Thomas Cook Cruises booking ' + b.bookingId;
    var body = 'Booking ID: ' + b.bookingId + '\nView or print the e-voucher from My Bookings on the Thomas Cook Cruises website.';
    $('#emailBtn').attr('href', 'mailto:?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body));
    $('#shareBtn').on('click', function () {
      var text = 'I just booked a cruise with Thomas Cook Cruises! Booking ID: ' + b.bookingId;
      if (navigator.share) {
        navigator.share({ title: 'Cruise booking ' + b.bookingId, text: text }).catch(function () { /* user cancelled */ });
      } else {
        copyText(text).then(function () { TC.toast('Share text copied to clipboard.', 'success'); })
          .catch(function () { TC.toast('Sharing is not available on this device.', 'error'); });
      }
    });
  }).catch(function () {
    $('#bcLoading').remove();
    $('#bcEmpty').prop('hidden', false);
  });
});
