/* =====================================================================
   Payment page – MOCK ONLY. No payment gateway, no network calls.
   - Requires a booking with passengers in TC.booking (set by cabin-passenger).
     Without one an empty state links back (keeping ?id=&date=&cabin=&adults=&children=).
   - QA demo mode: ?demo=1 seeds TCC1004 / first date / balcony / 2 adults with
     clearly fictitious guest names, so the page can be tested standalone.
   - PCI-DSS: card number / CVV fields have no name attribute, are never stored,
     and are cleared after payment. Only brand + last 4 digits are kept.
   - Card number ending in "0002" simulates a declined payment.
   ===================================================================== */
$(function () {
  'use strict';


  var BANKS = ['State Bank', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Bank', 'Yes Bank'];
  var WALLETS = ['Paytm Wallet', 'PhonePe Wallet', 'Amazon Pay', 'MobiKwik'];
  var BRANDS = {
    amex: { name: 'American Express', img: 'amex', len: [15], cvv: 4, groups: [4, 6, 5] },
    diners: { name: 'Diners Club', img: 'diners', len: [14], cvv: 3, groups: [4, 6, 4] },
    visa: { name: 'Visa', img: 'visa', len: [13, 16], cvv: 3, groups: [4, 4, 4, 4] },
    mastercard: { name: 'Mastercard', img: 'mastercard', len: [16], cvv: 3, groups: [4, 4, 4, 4] },
    rupay: { name: 'RuPay', img: 'rupay', len: [16], cvv: 3, groups: [4, 4, 4, 4] }
  };

  /* ========== Card helpers ========== */
  function detectBrand(n) {
    if (/^3[47]/.test(n)) return 'amex';
    if (/^3(0[0-5]|[68])/.test(n)) return 'diners';
    if (/^4/.test(n)) return 'visa';
    if (/^(5[1-5]|2(2[2-9]|[3-6]|7[01]|720))/.test(n)) return 'mastercard';
    if (/^(60|65|81|82|508)/.test(n)) return 'rupay';
    return '';
  }
  function luhn(n) {
    var sum = 0, dbl = false;
    for (var i = n.length - 1; i >= 0; i--) {
      var x = +n.charAt(i);
      if (dbl) { x *= 2; if (x > 9) x -= 9; }
      sum += x; dbl = !dbl;
    }
    return n.length > 0 && sum % 10 === 0;
  }
  function formatCard(digits, brand) {
    var groups = (BRANDS[brand] || BRANDS.visa).groups, out = [], i = 0;
    groups.forEach(function (g) { if (i < digits.length) { out.push(digits.substr(i, g)); i += g; } });
    return out.join(' ');
  }
  function maxLen(brand) { var l = (BRANDS[brand] || { len: [16] }).len; return l[l.length - 1]; }

  function randomDigits(n) {
    var s = '';
    try {
      var a = new Uint32Array(n); window.crypto.getRandomValues(a);
      for (var i = 0; i < n; i++) s += a[i] % 10;
    } catch (e) { for (var j = 0; j < n; j++) s += Math.floor(Math.random() * 10); }
    return s;
  }
  function newBookingId() {
    var t = new Date();
    return 'TCB' + String(t.getFullYear()).slice(2) + String(t.getMonth() + 1).padStart(2, '0') + String(t.getDate()).padStart(2, '0') + randomDigits(5);
  }
  function todayIso() {
    var t = new Date();
    return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
  }

  /* QA demo booking – fictitious names, example.com email, no real identifiers. */
  function demoBooking(d) {
    return {
      cruiseId: 'TCC1004', sailingDate: d.byId.cruises.TCC1004.departureDates[0], cabinType: 'balcony',
      guests: { adults: 2, children: 0 },
      passengers: [
        { type: 'adult', title: 'Mr', firstName: 'Demo', lastName: 'Guest', dob: '1988-05-14', gender: 'Male', nationality: 'Indian', passportMasked: '••••4567', meal: 'Veg' },
        { type: 'adult', title: 'Ms', firstName: 'Sample', lastName: 'Guest', dob: '1990-09-02', gender: 'Female', nationality: 'Indian', passportMasked: '••••8910', meal: 'Jain' }
      ],
      contact: { name: 'Demo Guest', email: 'demo.guest@example.com', phone: '9000000000', countryCode: '+91' },
      addons: [{ id: 'wifi' }], specialRequests: '',
      holdExpires: Date.now() + TC.config.holdMinutes * 60000
    };
  }

  TC.ready.then(function (d) {
    var b = TC.booking.get() || {};
    var valid = b.cruiseId && d.byId.cruises[b.cruiseId] && b.passengers && b.passengers.length && !b.bookingId;
    if (!valid && TC.qs('demo') === '1') { b = TC.booking.set(demoBooking(d)); valid = true; }
    $('#payLoading').remove();

    if (!valid) {
      var id = b.cruiseId || TC.qs('id');
      if (id && d.byId.cruises[id]) {
        var params = { id: id };
        ['date', 'cabin', 'adults', 'children'].forEach(function (k) { if (TC.qs(k)) params[k] = TC.qs(k); });
        if (b.cruiseId) $.extend(params, { date: b.sailingDate, cabin: b.cabinType, adults: (b.guests || {}).adults, children: (b.guests || {}).children });
        $('#emptyTitle').text('Guest details needed first');
        $('#emptyText').text('Please add guest and contact details for this cruise before paying.');
        $('#emptyPrimary').text('Add guest details').attr('href', TC.url('cabin-passenger', params));
      }
      $('#payEmpty').prop('hidden', false);
      return;
    }

    var c = d.byId.cruises[b.cruiseId];
    var ship = d.byId.ships[c.shipId], line = d.byId.lines[c.lineId];
    var detailsHref = TC.url('cruise-details', { id: c.id });
    $('#stepCruiseLink, #holdBack').attr('href', detailsHref);
    $('#stepGuestLink').attr('href', TC.url('cabin-passenger'));
    $('#payWrap, #payMobileBar, #holdBox').prop('hidden', false);
    $('body').addClass('has_sticky_bar');

    var busy = false, expired = false;
    var pricing = null;

    function save() { TC.booking.set(b); }

    /* ========== Summary ========== */
    function renderSummary() {
      pricing = TC.pricing(b, d);
      var p = pricing;
      var adults = b.passengers.filter(function (x) { return x.type === 'adult'; }).length;
      var kids = b.passengers.length - adults;
      var names = b.passengers.map(function (x) { return TC.esc(x.firstName); }).join(', ');
      $('#bookingRecap').html(
        '<div class="br_top"><img src="' + TC.img(c.images[0]) + '" alt="" width="96" height="64">' +
        '<div><p class="br_line mb-0">' + TC.esc(line.name) + '</p><h3 class="br_title">' + TC.esc(c.title) + '</h3></div></div>' +
        '<dl class="br_list">' +
        '<div><dt>Ship</dt><dd>' + TC.esc(ship.name) + '</dd></div>' +
        '<div><dt>Sailing</dt><dd>' + TC.fmt.date(b.sailingDate) + ' – ' + TC.fmt.date(TC.fmt.addDays(b.sailingDate, c.nights)) + '</dd></div>' +
        '<div><dt>Cabin</dt><dd>' + TC.esc(p.cabin.name) + '</dd></div>' +
        '<div><dt>Guests</dt><dd>' + adults + ' Adult' + (adults > 1 ? 's' : '') + (kids ? ', ' + kids + ' Child' + (kids > 1 ? 'ren' : '') : '') + '<span class="d-block text_muted">' + names + '</span></dd></div>' +
        '</dl><a class="btn_link edit_link" href="' + TC.url('cabin-passenger') + '">' + TC.icon('edit-primary', 'ic_sm') + 'Edit guests or add-ons</a>'
      );
      $('#fareRows').html(TC.fareRows(p));
      var amt = TC.fmt.price(p.total);
      $('#sumToggleTotal, #mbTotal').text(amt);
      $('#payBtn').text('Pay ' + amt);
      $('#payBtnMobile').text('Pay ' + amt);
    }

    // Mobile collapsible summary
    $('.sum_toggle').on('click', function () {
      var open = $(this).attr('aria-expanded') !== 'true';
      $(this).attr('aria-expanded', String(open));
      $('.pay_summary').toggleClass('open', open);
    });

    /* ========== Hold timer ========== */
    var $timer = $('#holdTimer'), timerId = null, announced = {};
    var holdModal = new bootstrap.Modal(document.getElementById('holdModal'));
    function tick() {
      var left = Math.max(0, Math.round((b.holdExpires - Date.now()) / 1000));
      var m = Math.floor(left / 60), s = left % 60;
      $timer.text(String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'));
      $('#holdBox').toggleClass('warn', left <= 300).toggleClass('danger', left <= 60);
      if (left <= 300 && left > 60 && !announced[5]) { announced[5] = true; $('#timerAnnounce').text('5 minutes left to complete your payment.'); }
      if (left <= 60 && left > 0 && !announced[1]) { announced[1] = true; $('#timerAnnounce').text('1 minute left to complete your payment.'); }
      if (left <= 0) {
        clearInterval(timerId); timerId = null; expired = true;
        if (!busy) holdModal.show();
      }
    }
    function startTimer() {
      if (timerId) clearInterval(timerId);
      announced = {};
      // pre-mark thresholds already passed so we don't announce stale warnings on load
      var left = (b.holdExpires - Date.now()) / 1000;
      if (left <= 300) announced[5] = true;
      if (left <= 60) announced[1] = true;
      expired = false;
      tick();
      if (!expired) timerId = setInterval(tick, 1000);
    }
    $('#holdRestart').on('click', function () {
      b.holdExpires = Date.now() + TC.config.holdMinutes * 60000;
      save();
      holdModal.hide();
      startTimer();
      $('#timerAnnounce').text('Your cabin is held again for ' + TC.config.holdMinutes + ' minutes.');
      TC.toast('Cabin hold restarted – availability re-confirmed.', 'success');
    });
    if (!b.holdExpires) { b.holdExpires = Date.now() + TC.config.holdMinutes * 60000; save(); }

    /* ========== Tabs ========== */
    var $tabs = $('.pay_tabs [role=tab]');
    function selectTab($t, focus) {
      $tabs.attr({ 'aria-selected': 'false', tabindex: '-1' });
      $t.attr({ 'aria-selected': 'true', tabindex: '0' });
      $('.pay_panel').prop('hidden', true);
      $('#' + $t.attr('aria-controls')).prop('hidden', false);
      if (focus) $t.trigger('focus');
      $('#payAlert').prop('hidden', true);
    }
    $tabs.on('click', function () { selectTab($(this)); });
    $tabs.on('keydown', function (e) {
      var i = $tabs.index(this), n = $tabs.length, j = null;
      if (e.key === 'ArrowRight') j = (i + 1) % n;
      else if (e.key === 'ArrowLeft') j = (i - 1 + n) % n;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = n - 1;
      if (j === null) return;
      e.preventDefault();
      selectTab($tabs.eq(j), true);
    });
    function activeMethod() { return $('.pay_panel:not([hidden])').data('method'); }

    /* ========== Card fields ========== */
    var $num = $('#cardNumber'), $exp = $('#cardExp'), $cvv = $('#cardCvv'), $name = $('#cardName');
    var brand = '';
    $num.on('input', function () {
      var el = this, pos = el.selectionStart || 0;
      var digitsBefore = el.value.slice(0, pos).replace(/\D/g, '').length;
      var digits = el.value.replace(/\D/g, '');
      brand = detectBrand(digits);
      digits = digits.slice(0, maxLen(brand) || 16);
      var formatted = formatCard(digits, brand);
      el.value = formatted;
      // restore caret after the same number of digits
      var p = 0, seen = 0;
      while (p < formatted.length && seen < digitsBefore) { if (/\d/.test(formatted.charAt(p))) seen++; p++; }
      try { el.setSelectionRange(p, p); } catch (e) { /* ignore */ }
      el.setAttribute('maxlength', brand === 'amex' ? 17 : brand === 'diners' ? 16 : 19);
      var info = BRANDS[brand];
      $('#cardBrandImg').prop('hidden', !info).attr({ src: TC.img('payments/' + (info ? info.img : 'visa') + '.svg'), alt: info ? info.name : '' });
      $('#cardBrandText').text(info ? info.name + ' card detected.' : 'Visa, Mastercard, American Express, RuPay and Diners accepted.');
      $cvv.attr({ maxlength: info ? info.cvv : 3, placeholder: info && info.cvv === 4 ? '••••' : '•••' });
      if ($cvv.val().length > (info ? info.cvv : 3)) $cvv.val($cvv.val().slice(0, info ? info.cvv : 3));
    });
    $num.data('validator', function (v) {
      var digits = v.replace(/\D/g, '');
      if (/[^\d ]/.test(v)) return 'Card number can contain digits only.';
      var br = detectBrand(digits);
      if (!br) return 'We accept Visa, Mastercard, American Express, RuPay and Diners cards.';
      if (BRANDS[br].len.indexOf(digits.length) < 0) return 'Enter the full ' + BRANDS[br].name + ' card number.';
      if (!luhn(digits)) return 'This card number looks incorrect. Please check and try again.';
      return '';
    });

    $exp.on('input', function (e) {
      var digits = this.value.replace(/\D/g, '');
      if (digits.length === 1 && +digits > 1) digits = '0' + digits;
      digits = digits.slice(0, 4);
      var deleting = e.originalEvent && /^delete/.test(e.originalEvent.inputType || '');
      this.value = digits.length >= 3 ? digits.slice(0, 2) + '/' + digits.slice(2) : (digits.length === 2 && !deleting ? digits + '/' : digits);
    });
    $exp.data('validator', function (v) {
      var m = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(v);
      if (!m) return 'Enter expiry as MM/YY.';
      var now = new Date(), month = +m[1], year = 2000 + +m[2];
      var cur = now.getFullYear() * 12 + now.getMonth() + 1, val = year * 12 + month;
      if (val < cur) return 'This card has expired.';
      if (year > now.getFullYear() + 15) return 'Please check the expiry year.';
      return '';
    });

    $cvv.on('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, (BRANDS[brand] || { cvv: 3 }).cvv); });
    $cvv.data('validator', function (v) {
      var need = (BRANDS[brand] || { cvv: 3 }).cvv;
      return new RegExp('^\\d{' + need + '}$').test(v) ? '' : 'Enter the ' + need + '-digit CVV.';
    });
    function clearCardFields() {
      $num.val(''); $cvv.val(''); $exp.val(''); $name.val('');
      brand = '';
      $('#cardBrandImg').prop('hidden', true);
    }

    /* ========== UPI ========== */
    var $upi = $('#upiId'), upiVerified = '';
    function maskName(n) { return n.split(' ').map(function (w) { return w.charAt(0) + '•••'; }).join(' '); }
    $upi.on('input', function () { upiVerified = ''; $('#upiStatus').text('').removeClass('ok'); });
    $('#upiVerify').on('click', function () {
      if (!TC.validateField($upi[0])) { $upi.trigger('focus'); return; }
      var $btn = $(this).prop('disabled', true).text('Verifying…');
      $('#upiStatus').text('Verifying UPI ID…').removeClass('ok');
      setTimeout(function () {
        var lead = b.passengers[0];
        upiVerified = $upi.val();
        $('#upiStatus').addClass('ok').html(TC.icon('check-circle-primary', 'ic_sm') + 'Verified: ' + TC.esc(maskName(lead.firstName + ' ' + lead.lastName)));
        $btn.prop('disabled', false).text('Verify');
      }, 800);
    });
    $('#upiAppBtn').on('click', function () { process('upi-app'); });

    /* ========== Net banking & wallet tiles ========== */
    function tiles(list, name, icon) {
      return list.map(function (x, i) {
        var id = name + '-' + i;
        return '<div class="pay_tile"><input type="radio" name="' + name + '" id="' + id + '" value="' + TC.esc(x) + '">' +
          '<label for="' + id + '">' + TC.icon(icon) + '<span>' + TC.esc(x) + '</span></label></div>';
      }).join('');
    }
    $('#bankTiles').html(tiles(BANKS, 'nbBank', 'bank-primary'));
    $('#walletTiles').html(tiles(WALLETS, 'wallet', 'wallet-primary'));
    var $nbOther = $('#nbOther');
    $('#bankTiles').on('change', 'input', function () {
      $nbOther.val('').prop('required', false);
      if ($nbOther.hasClass('is-invalid')) TC.validateField($nbOther[0]);
    });
    $nbOther.on('change', function () { if (this.value) $('#bankTiles input').prop('checked', false); });
    $('#walletTiles').on('change', 'input', function () { $('#walletErr').text('').removeClass('show'); });

    /* ========== Coupon ========== */
    function offerEligible(o) {
      if (o.validTill && o.validTill < todayIso()) return false;
      if (!o.filter) return true;
      var kv = o.filter.split('='), k = kv[0], v = kv[1];
      if (k === 'destination') return c.destinationId === v;
      if (k === 'theme') return c.themes.indexOf(v) > -1;
      if (k === 'line') return c.lineId === v;
      if (k === 'deal') return c.discountPercent >= 10;
      return true;
    }
    var eligible = d.offers.filter(offerEligible);
    // Re-validate a coupon carried over from an earlier visit (guests or add-ons may have changed since)
    if (b.coupon && b.coupon.code) {
      var carried = b.coupon.code, carriedOffer = d.offers.filter(function (o) { return o.code === carried; })[0];
      var chk = TC.applyCoupon(carried, TC.pricing($.extend({}, b, { coupon: null }), d).cruiseFare, d);
      if (chk.ok && (!carriedOffer || offerEligible(carriedOffer))) b.coupon = { code: chk.code, discount: chk.discount };
      else { delete b.coupon; window.setTimeout(function () { TC.toast(carried + ' no longer applies to this booking and was removed.'); }, 400); }
      save();
    }
    function renderCoupon() {
      var has = b.coupon && b.coupon.code;
      $('#couponEntry').prop('hidden', !!has);
      $('#couponApplied').prop('hidden', !has).html(has
        ? TC.icon('check-circle-primary') + '<div class="ca_text"><strong>' + TC.esc(b.coupon.code) + '</strong> applied<span class="d-block">You save ' + TC.fmt.price(b.coupon.discount) + '</span></div><button type="button" class="btn btn_link" id="couponRemove">Remove<span class="visually-hidden"> coupon ' + TC.esc(b.coupon.code) + '</span></button>'
        : '');
      $('#offerChips').html(has || !eligible.length ? '' : '<p class="form_hint mb-1 w-100">Available for this cruise:</p>' + eligible.map(function (o) {
        return '<button type="button" class="chip offer_chip" data-code="' + TC.esc(o.code) + '" aria-label="Apply code ' + TC.esc(o.code) + ': ' + TC.esc(o.title) + '">' + TC.icon('tag-primary', 'ic_sm') + '<strong>' + TC.esc(o.code) + '</strong><span class="oc_title">' + TC.esc(o.title) + '</span></button>';
      }).join(''));
    }
    function applyCode(code) {
      code = String(code || '').trim().toUpperCase();
      var offer = d.offers.filter(function (o) { return o.code === code; })[0];
      var res = TC.applyCoupon(code, pricing.cruiseFare, d);
      if (res.ok && offer && !offerEligible(offer)) res = { ok: false, msg: code + ' is not valid for this cruise or has expired.' };
      var $msg = $('#couponMsg').removeClass('ok err');
      if (!res.ok) {
        $msg.addClass('err').text(res.msg);
        $('#couponCode').addClass('is-invalid').attr('aria-invalid', 'true');
        return;
      }
      $('#couponCode').removeClass('is-invalid').attr('aria-invalid', 'false').val('');
      b.coupon = { code: res.code, discount: res.discount };
      save();
      $msg.addClass('ok').text(res.msg);
      renderCoupon(); renderSummary();
    }
    $('#couponApply').on('click', function () { applyCode($('#couponCode').val()); });
    $('#couponCode').on('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); applyCode(this.value); } })
      .on('input', function () { $(this).removeClass('is-invalid'); $('#couponMsg').text('').removeClass('err ok'); });
    $('#offerChips').on('click', '.offer_chip', function () { applyCode($(this).data('code')); });
    $('#couponApplied').on('click', '#couponRemove', function () {
      var code = b.coupon.code;
      delete b.coupon; save();
      renderCoupon(); renderSummary();
      $('#couponMsg').removeClass('ok err').text(code + ' removed.');
      $('#couponCode').trigger('focus');
    });

    /* ========== Validation per active method ========== */
    function validateActive() {
      var m = activeMethod(), $panel = $('.pay_panel:not([hidden])'), ok = true;
      if (m === 'netbanking') $nbOther.prop('required', !$('#bankTiles input:checked').length);
      if (m === 'wallet') {
        var w = $('#walletTiles input:checked').length;
        $('#walletErr').text(w ? '' : 'Please choose a wallet.').toggleClass('show', !w);
        if (!w) ok = false;
      }
      ok = TC.validateForm($panel) && ok;
      var termsOk = TC.validateField(document.getElementById('payTerms'));
      var $first = $('#payForm .is-invalid:visible').first();
      if (m === 'wallet' && $('#walletErr').hasClass('show') && !$panel.find('.is-invalid').length) $first = $('#walletTiles input').first();
      if (!ok || !termsOk) {
        if (!$first.length) $first = $('#payTerms');
        $first[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
        $first.trigger('focus');
        return false;
      }
      return true;
    }

    /* ========== Process (mock) ========== */
    function setBusy(on) {
      busy = on;
      $('.pay_btn, #upiAppBtn').prop('disabled', on).attr('aria-busy', on ? 'true' : null);
      $('#payLoader').prop('hidden', !on);
      if (on) $('#payLoader').attr('tabindex', '-1').trigger('focus');
    }
    function process(mode) {
      if (busy) return;
      if (expired) { holdModal.show(); return; }
      $('#payAlert').prop('hidden', true);
      var m = activeMethod();
      if (mode === 'upi-app') {
        if (!TC.validateField(document.getElementById('payTerms'))) { $('#payTerms').trigger('focus'); return; }
      } else if (!validateActive()) {
        TC.toast('Please check the highlighted details.', 'error');
        return;
      }
      // Capture only what we may keep (brand + last 4), never the full number / CVV.
      var payment;
      var digits = $num.val().replace(/\D/g, '');
      if (m === 'card') payment = { method: 'Card', brand: (BRANDS[detectBrand(digits)] || {}).name || 'Card', last4: digits.slice(-4) };
      else if (m === 'upi') payment = { method: 'UPI', brand: mode === 'upi-app' ? 'UPI app' : 'UPI ID' };
      else if (m === 'netbanking') payment = { method: 'Net Banking', brand: $('#bankTiles input:checked').val() || $nbOther.val() };
      else payment = { method: 'Wallet', brand: $('#walletTiles input:checked').val() };
      var decline = m === 'card' && /0002$/.test(digits);
      digits = '';
      $cvv.val('');

      setBusy(true);
      setTimeout(function () {
        if (decline) {
          setBusy(false);
          $('#payAlert').prop('hidden', false).html(TC.icon('alert') + '<div><strong>Payment declined.</strong> Your bank did not approve this transaction and no money was deducted. Please re-enter your CVV, try another card, or choose a different payment method.</div>');
          $('#payAlert')[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
          $('#payAlert').trigger('focus');
          return;
        }
        finalise(payment);
      }, 2200);
    }

    function finalise(payment) {
      var p = TC.pricing(b, d);
      var lead = b.passengers[0];
      var full = $.extend({}, b, {
        bookingId: newBookingId(),
        payment: payment,
        paidAt: new Date().toISOString(),
        status: 'Confirmed',
        total: p.total
      });
      // DPDPA data minimisation: the confirmation page only needs masked contact details and no dates of birth
      // or raw ID numbers, so nothing more than that is written to browser storage.
      full.passengers = (full.passengers || []).map(function (x) {
        return { type: x.type, title: x.title, firstName: x.firstName, lastName: x.lastName, meal: x.meal, nationality: x.nationality, passportMasked: x.passportMasked || '' };
      });
      if (full.contact) full.contact = { name: full.contact.name, email: TC.maskEmail(full.contact.email), phone: TC.maskPhone(full.contact.phone), countryCode: full.contact.countryCode };
      TC.lastBooking.set(full);
      TC.myBookings.add({
        bookingId: full.bookingId, cruiseId: full.cruiseId, sailingDate: full.sailingDate, cabinType: full.cabinType,
        pax: p.pax, guests: { adults: +(b.guests && b.guests.adults) || p.pax, children: +(b.guests && b.guests.children) || 0 },
        total: p.total, status: 'Confirmed', bookedOn: todayIso(),
        leadName: (lead.firstName ? lead.firstName.charAt(0) + '. ' : '') + (lead.lastName || '') // initial + surname only (persists in localStorage)
      });
      TC.booking.clear();
      clearCardFields();
      clearInterval(timerId);
      window.location.replace(TC.url('booking-confirmation'));
    }

    $('#payForm').on('submit', function (e) { e.preventDefault(); process('form'); });

    renderSummary();
    renderCoupon();
    startTimer();
  }).catch(function () {
    $('#payLoading').remove();
    $('#payEmpty').prop('hidden', false);
    $('#emptyTitle').text('We could not load your booking');
  });
});
