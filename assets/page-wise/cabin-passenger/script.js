/* =====================================================================
   Cabin & Passenger details page
   Reads the booking store (TC.booking). If it is empty, falls back to URL
   params (?id=&date=&cabin=&adults=&children=). If those are missing too an
   empty state is shown – a booking is never invented silently.
   QA demo mode: ?demo=1 seeds TCC1004, its first sailing date, a balcony
   cabin and 2 adults (no personal data) so the page can be tested standalone.
   Privacy: raw passport numbers are never stored – only TC.mask() output.
   ===================================================================== */
$(function () {
  'use strict';


  var MEALS = ['Veg', 'Non-veg', 'Jain', 'Vegan'];
  var TITLES = { adult: ['Mr', 'Mrs', 'Ms', 'Dr'], child: ['Master', 'Miss'] };
  var GENDERS = ['Female', 'Male', 'Other'];
  var NATIONALITIES = ['Indian', 'Emirati', 'Singaporean', 'American', 'British', 'Australian', 'Canadian', 'Other'];
  var MAX_PAX = 4;

  /* ========== Date helpers ========== */
  function shiftYears(iso, y) {
    var p = iso.split('-');
    return new Date(Date.UTC(+p[0] + y, +p[1] - 1, +p[2])).toISOString().slice(0, 10);
  }
  function shiftDays(iso, n) {
    var p = iso.split('-');
    return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n)).toISOString().slice(0, 10);
  }
  function ageOn(dob, on) {
    var a = dob.split('-').map(Number), b = on.split('-').map(Number);
    var age = b[0] - a[0];
    if (b[1] < a[1] || (b[1] === a[1] && b[2] < a[2])) age--;
    return age;
  }
  function todayIso() {
    var t = new Date();
    return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
  }

  /* ========== Resolve booking: store → URL params → demo → null ========== */
  function resolveBooking(d) {
    var stored = TC.booking.get() || {};
    var qid = TC.qs('id');
    var b = null;
    if (stored.cruiseId && d.byId.cruises[stored.cruiseId] && !stored.bookingId && (!qid || qid === stored.cruiseId)) {
      b = $.extend(true, {}, stored);
    } else if (qid && d.byId.cruises[qid]) {
      b = { cruiseId: qid, sailingDate: TC.qs('date'), cabinType: TC.qs('cabin'), guests: { adults: +TC.qs('adults') || 2, children: +TC.qs('children') || 0 } };
    } else if (TC.qs('demo') === '1') {
      // QA demo mode only – harmless sample selection without personal data.
      b = { cruiseId: 'TCC1004', sailingDate: d.byId.cruises.TCC1004.departureDates[0], cabinType: 'balcony', guests: { adults: 2, children: 0 } };
    }
    if (!b) return null;
    var c = d.byId.cruises[b.cruiseId];
    // only upcoming sailings are bookable (stale store, old ?date= links)
    var upcoming = c.departureDates.filter(function (x) { return x >= TC.fmt.today(); }).sort();
    if (!upcoming.length) return null;
    if (upcoming.indexOf(b.sailingDate) < 0) b.sailingDate = upcoming[0];
    var g = b.guests || {};
    var adults = Math.min(4, Math.max(1, parseInt(g.adults, 10) || 2));
    var children = Math.min(3, Math.max(0, parseInt(g.children, 10) || 0));
    if (adults + children > MAX_PAX) children = MAX_PAX - adults;
    b.guests = { adults: adults, children: children };
    var cab = c.cabins.filter(function (x) { return x.type === b.cabinType && x.available > 0; })[0];
    if (!cab) {
      cab = c.cabins.filter(function (x) { return x.available > 0 && x.maxOccupancy >= adults + children; })[0] || c.cabins[0];
      b.cabinType = cab.type;
    }
    return b;
  }

  TC.ready.then(function (d) {
    var b = resolveBooking(d);
    $('#cpLoading').remove();
    if (!b) { $('#cpEmpty').prop('hidden', false); return; }

    var c = d.byId.cruises[b.cruiseId];
    var ship = d.byId.ships[c.shipId], line = d.byId.lines[c.lineId], port = d.byId.ports[c.departurePortId];
    var domestic = c.destinationId === 'indian-coast';
    var detailsHref = TC.url('cruise-details', { id: c.id });
    var state = {
      cabinType: b.cabinType,
      adults: b.guests.adults,
      children: b.guests.children,
      addons: {}
    };
    (b.addons || []).forEach(function (a) { if (d.byId.addons[a.id]) state.addons[a.id] = true; });

    // Cache of guest form values keyed by "a0", "c1"… (seeded from stored passengers)
    var cache = {};
    var storedAdults = (b.passengers || []).filter(function (p) { return p.type === 'adult'; });
    var storedChildren = (b.passengers || []).filter(function (p) { return p.type === 'child'; });
    storedAdults.forEach(function (p, i) { cache['a' + i] = $.extend({}, p, { passport: '' }); });
    storedChildren.forEach(function (p, i) { cache['c' + i] = $.extend({}, p, { passport: '' }); });

    $('#cpForm').prop('hidden', false);
    $('#cpMobileBar').prop('hidden', false);
    $('body').addClass('has_sticky_bar');
    $('#stepCruiseLink, #backLink').attr('href', detailsHref);
    $('#holdMins').text(TC.config.holdMinutes);

    /* ========== Cruise recap ========== */
    var endDate = TC.fmt.addDays(b.sailingDate, c.nights);
    $('#recapStrip').html(
      '<img class="recap_img" src="' + TC.img(c.images[0]) + '" alt="' + TC.esc(ship.name) + '" width="160" height="100">' +
      '<div class="recap_info">' +
      '<p class="recap_line mb-1">' + TC.esc(line.name) + '</p>' +
      '<h2 class="recap_title">' + TC.esc(c.title) + '</h2>' +
      '<ul class="recap_meta">' +
      '<li>' + TC.icon('ship-primary', 'ic_sm') + TC.esc(ship.name) + '</li>' +
      '<li>' + TC.icon('calendar-primary', 'ic_sm') + '<span>' + TC.fmt.date(b.sailingDate) + ' – ' + TC.fmt.date(endDate) + ' · ' + TC.fmt.nights(c.nights) + '</span></li>' +
      '<li>' + TC.icon('anchor-primary', 'ic_sm') + 'From ' + TC.esc(port.name + ', ' + port.country) + '</li>' +
      '</ul></div>' +
      '<a class="btn btn_link recap_change" href="' + detailsHref + '">' + TC.icon('edit-primary', 'ic_sm') + 'Change<span class="visually-hidden"> cruise or date</span></a>'
    );

    /* ========== Cabin options ========== */
    function currentCabin() { return c.cabins.filter(function (x) { return x.type === state.cabinType; })[0]; }
    function pax() { return state.adults + state.children; }

    function renderCabins() {
      var p = pax();
      $('#cabinOptions').html(c.cabins.map(function (k) {
        var sold = k.available <= 0, small = k.maxOccupancy < p;
        var dis = sold || small;
        var avail = sold ? '<span class="badge_tag danger">Sold out</span>'
          : k.available <= 5 ? '<span class="badge_tag warning">Only ' + k.available + ' left</span>'
            : '<span class="badge_tag success">Available</span>';
        var id = 'cab-' + k.type;
        return '<div class="cabin_opt' + (dis ? ' is_disabled' : '') + '">' +
          '<input type="radio" name="cabinType" id="' + id + '" value="' + TC.esc(k.type) + '"' + (k.type === state.cabinType ? ' checked' : '') + (dis ? ' disabled' : '') + ' aria-describedby="' + id + '-meta">' +
          '<label for="' + id + '">' +
          '<img src="' + TC.img(k.image) + '" alt="" width="320" height="200" loading="lazy">' +
          '<span class="co_body">' +
          '<span class="co_name">' + TC.esc(k.name) + '</span>' +
          '<span class="co_meta" id="' + id + '-meta">' + k.sizeSqm + ' m² · Up to ' + k.maxOccupancy + ' guests' + (small && !sold ? ' · <span class="co_warn">Too small for ' + p + ' guests</span>' : '') + '</span>' +
          '<span class="co_foot"><span class="co_price">' + TC.fmt.price(k.pricePerPerson) + '<small> /person</small></span>' + avail + '</span>' +
          '</span><span class="co_tick" aria-hidden="true"></span></label></div>';
      }).join(''));
    }

    /* ========== Guest counters ========== */
    function paintCounters() {
      var cab = currentCabin(), p = pax();
      $('#adultsOut').text(state.adults);
      $('#childrenOut').text(state.children);
      $('.counter').each(function () {
        var k = $(this).data('key');
        $(this).find('.cnt_minus').prop('disabled', state[k] <= +$(this).data('min'));
        $(this).find('.cnt_plus').prop('disabled', state[k] >= +$(this).data('max') || p >= MAX_PAX)
          .attr('aria-describedby', p >= cab.maxOccupancy ? 'occupancyMsg' : null);
      });
    }
    function setOccupancyMsg(msg) { $('#occupancyMsg').text(msg || '').toggleClass('show', !!msg); }

    $('.counter').on('click', 'button', function () {
      var $c = $(this).closest('.counter'), k = $c.data('key');
      var inc = $(this).hasClass('cnt_plus');
      var cab = currentCabin();
      if (inc && pax() + 1 > cab.maxOccupancy) {
        setOccupancyMsg('The ' + cab.name + ' sleeps up to ' + cab.maxOccupancy + ' guests. Choose a larger cabin to add more guests, or book a second cabin with our team.');
        return;
      }
      cacheGuests();
      state[k] += inc ? 1 : -1;
      setOccupancyMsg(pax() >= MAX_PAX ? 'Maximum ' + MAX_PAX + ' guests per cabin.' : '');
      refreshAll();
    });

    $('#cabinOptions').on('change', 'input[name=cabinType]', function () {
      state.cabinType = this.value;
      setOccupancyMsg('');
      paintCounters();
      renderSummary();
    });

    /* ========== Guest panels ========== */
    function guestKeys() {
      var keys = [];
      for (var i = 0; i < state.adults; i++) keys.push({ key: 'a' + i, type: 'adult', n: i + 1 });
      for (var j = 0; j < state.children; j++) keys.push({ key: 'c' + j, type: 'child', n: j + 1 });
      return keys;
    }
    function readGuest(key) {
      var f = function (n) { return $.trim($('#g-' + key + '-' + n).val() || ''); };
      var dob = document.getElementById('g-' + key + '-dob');
      return { title: f('title'), firstName: f('first'), lastName: f('last'), dob: dob ? dob.getAttribute('data-date-iso') || '' : '', gender: f('gender'), nationality: f('nat'), passport: f('pass').toUpperCase(), meal: f('meal'), passportMasked: (cache[key] || {}).passportMasked || '' };
    }
    function cacheGuests() { $('.guest_panel').each(function () { var k = $(this).data('key'); cache[k] = readGuest(k); }); }

    function selectSlot(id) {
      return '<div class="cp_select_slot" id="' + id + '-slot"></div>';
    }
    function mountSelect(id, label, values, value, placeholder, required, searchable) {
      var options = values.map(function (item) {
        return typeof item === 'string' ? { value: item, label: item } : item;
      });
      var select = new TC.Select(document.getElementById(id + '-slot'), {
        name: id,
        label: label,
        icon: 'check',
        placeholder: placeholder,
        options: options,
        value: value || '',
        required: !!required,
        searchable: !!searchable,
        searchPlaceholder: 'Search ' + label.toLowerCase(),
        sheetTitle: 'Choose ' + label.toLowerCase()
      });
      select.root.classList.add('cp_guest_select');
      select.input.id = id;
      select.input.name = id;
      select.input.setAttribute('data-label', label);
      if (required) {
        select.input.setAttribute('data-validate-hidden', '');
        select.input.setAttribute('data-msg-required', 'Select ' + label.toLowerCase() + '.');
        var mark = document.createElement('span');
        mark.className = 'cp_select_required_mark';
        mark.setAttribute('aria-hidden', 'true');
        mark.textContent = '*';
        select.root.querySelector('.tc_field_label').appendChild(mark);
      }
      return select;
    }
    function field(id, label, control, col, hint, customSelect) {
      var content = customSelect
        ? control
        : '<div class="float_field">' + control + '<label class="form_label" for="' + id + '">' + label + '</label></div>';
      return '<div class="' + col + '"><div class="form_group mb-0">' + content + (hint ? '<p class="form_hint mb-0" id="' + id + '-hint">' + hint + '</p>' : '') + '</div></div>';
    }
    function syncFloatFields(root) {
      if (!root) return;
      Array.prototype.forEach.call(root.querySelectorAll('.float_field'), function (wrapper) {
        var control = wrapper.querySelector('input, select, textarea');
        wrapper.classList.toggle('has_value', !!(control && control.value));
      });
    }
    var REQ = ' <span class="req" aria-hidden="true">*</span>';

    function renderGuests() {
      var mobile = window.matchMedia('(max-width: 767.98px)').matches;
      var sail = b.sailingDate;
      $('#guestPanels').html(guestKeys().map(function (g, idx) {
        var v = cache[g.key] || {};
        var k = g.key, pre = 'g-' + k + '-';
        var isLead = k === 'a0';
        var label = (g.type === 'adult' ? 'Adult ' : 'Child ') + g.n;
        var open = !mobile || idx === 0;
        var dobMin = g.type === 'adult' ? shiftYears(sail, -100) : shiftDays(shiftYears(sail, -12), 1);
        var dobMax = g.type === 'adult' ? shiftYears(sail, -18) : shiftYears(sail, -2);
        dobMax = dobMax > todayIso() ? todayIso() : dobMax;
        var dobMsg = g.type === 'adult' ? 'Adults must be 18 or older on the sailing date.' : 'Children must be 2–11 years old on the sailing date.';
        var name = $.trim((v.firstName || '') + ' ' + (v.lastName || ''));
        var dv = ' data-validate-hidden';
        var html = '<div class="guest_panel' + (open ? ' open' : '') + '" data-key="' + k + '" data-type="' + g.type + '">' +
          '<h3 class="gp_head"><button type="button" class="gp_toggle" id="gp-' + k + '-btn" aria-expanded="' + open + '" aria-controls="gp-' + k + '-body">' +
          '<span class="gp_avatar" aria-hidden="true">' + TC.icon(g.type === 'adult' ? 'user-primary' : 'users-primary') + '</span>' +
          '<span class="gp_title"><span class="gp_lbl">' + label + (isLead ? ' <span class="badge_tag gold">Lead guest</span>' : '') + '</span>' +
          '<span class="gp_name">' + (name ? TC.esc(name) : (g.type === 'adult' ? '18+ years' : '2–11 years')) + '</span></span>' +
          '<span class="gp_err badge_tag danger" hidden>Check details</span>' +
          '<img class="ic gp_chev" src="' + TC.iconSrc('chevron-down') + '" alt="" aria-hidden="true" width="20" height="20"></button></h3>' +
          '<div class="gp_body" id="gp-' + k + '-body" role="region" aria-labelledby="gp-' + k + '-btn"><div class="row g-3">' +
          field(pre + 'title', 'Title', selectSlot(pre + 'title'), 'col-5 col-md-3 col-xl-2', '', true) +
          field(pre + 'first', 'First name' + REQ, '<input class="form-control" type="text" id="' + pre + 'first" required data-rule="name"' + dv + ' maxlength="50" autocomplete="' + (isLead ? 'given-name' : 'off') + '" value="' + TC.esc(v.firstName || '') + '">', 'col-7 col-md-4 col-xl-5') +
          field(pre + 'last', 'Last name' + REQ, '<input class="form-control" type="text" id="' + pre + 'last" required data-rule="name"' + dv + ' maxlength="50" autocomplete="' + (isLead ? 'family-name' : 'off') + '" value="' + TC.esc(v.lastName || '') + '">', 'col-12 col-md-5') +
          field(pre + 'dob', 'Date of birth' + REQ,
            '<div class="cp_dob_control">' +
            '<input class="form-control" type="text" id="' + pre + 'dob" data-dob readonly placeholder=" " autocomplete="off" aria-haspopup="dialog" aria-expanded="false" aria-controls="' + pre + 'dobCalendar" data-date-iso="' + TC.esc(v.dob || '') + '" value="' + TC.esc(v.dob ? TC.fmt.date(v.dob) : '') + '" required data-msg-required="Choose a date of birth."' + dv + ' min="' + dobMin + '" max="' + dobMax + '" data-msg="' + dobMsg + '" aria-describedby="' + pre + 'dob-hint">' +
            '<button class="cp_dob_open" type="button" data-dob-open aria-label="Choose date of birth" aria-haspopup="dialog" aria-expanded="false" aria-controls="' + pre + 'dobCalendar">' + TC.icon('calendar') + '</button>' +
            '<div class="cp_dob_backdrop" data-dob-backdrop hidden></div>' +
            '<div class="cp_dob_calendar" id="' + pre + 'dobCalendar" role="dialog" aria-modal="true" aria-labelledby="' + pre + 'dobCalendarTitle" hidden>' +
            '<div class="cp_dob_calendar_head">' +
            '<button class="icon_btn" type="button" data-dob-prev aria-label="Previous month">' + TC.icon('chevron-left') + '</button>' +
            '<h3 class="visually-hidden" id="' + pre + 'dobCalendarTitle" aria-live="polite"></h3>' +
            '<div class="cp_dob_jump">' +
            '<label class="visually-hidden" for="' + pre + 'dobMonthSel">Month</label><select class="form-select" id="' + pre + 'dobMonthSel" data-dob-month></select>' +
            '<label class="visually-hidden" for="' + pre + 'dobYearSel">Year</label><select class="form-select" id="' + pre + 'dobYearSel" data-dob-year></select>' +
            '</div>' +
            '<button class="icon_btn" type="button" data-dob-next aria-label="Next month">' + TC.icon('chevron-right') + '</button></div>' +
            '<div class="cp_dob_calendar_week" role="row">' + ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(function (x) { return '<span role="columnheader">' + x + '</span>'; }).join('') + '</div>' +
            '<div class="cp_dob_calendar_days" role="grid" aria-labelledby="' + pre + 'dobCalendarTitle"></div>' +
            '<p class="cp_dob_calendar_note">Choose the guest\'s date of birth.</p></div></div>',
            'col-12 col-sm-6 col-md-4', g.type === 'adult' ? '18+ on ' + TC.fmt.date(sail) : 'Age 2–11 on ' + TC.fmt.date(sail)) +
          field(pre + 'gender', 'Gender', selectSlot(pre + 'gender'), 'col-6 col-md-4', '', true) +
          field(pre + 'nat', 'Nationality', selectSlot(pre + 'nat'), 'col-6 col-md-4', '', true);
        if (!domestic) {
          html += field(pre + 'pass', 'Passport number' + REQ, '<input class="form-control text-uppercase" type="text" id="' + pre + 'pass" value="' + TC.esc(v.passport || '') + '" required data-rule="passport"' + dv + ' maxlength="9" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="' + pre + 'pass-hint">', 'col-12 col-md-6',
            v.passportMasked ? 'Previously entered ' + TC.esc(v.passportMasked) + ' – please re-enter for your security.' : 'Must be valid for 6 months after your return. Stored masked.');
        }
        html += field(pre + 'meal', 'Meal preference', selectSlot(pre + 'meal'), domestic ? 'col-12 col-md-6' : 'col-12 col-md-6', '', true) +
          '</div></div></div>';
        return html;
      }).join(''));

      guestKeys().forEach(function (g) {
        var pre = 'g-' + g.key + '-', value = cache[g.key] || {};
        mountSelect(pre + 'title', 'Title', TITLES[g.type], value.title, 'Select', true, false);
        mountSelect(pre + 'gender', 'Gender', GENDERS, value.gender, 'Select gender', true, false);
        mountSelect(pre + 'nat', 'Nationality', NATIONALITIES, value.nationality || 'Indian', 'Select nationality', true, true);
        mountSelect(pre + 'meal', 'Meal preference', MEALS, value.meal || 'Veg', 'Select meal preference', true, false);
      });

      // Custom DOB validators (age on sailing date)
      $('#guestPanels input[data-dob]').each(function () {
        var type = $(this).closest('.guest_panel').data('type');
        $(this).data('validator', function (val, el) {
          var dob = el.getAttribute('data-date-iso') || '';
          if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return 'Choose a valid date of birth.';
          if (dob > todayIso()) return 'Date of birth cannot be in the future.';
          var age = ageOn(dob, sail);
          if (type === 'adult' && age < 18) return 'Adults must be 18 or older on the sailing date.';
          if (type === 'child' && (age < 2 || age > 11)) return 'Children must be 2–11 years old on the sailing date.';
          return '';
        });
      });
      syncFloatFields($('#guestPanels')[0]);
    }

    /* ========== Custom date-of-birth calendar ========== */
    var activeDobInput = null;
    var activeDobCalendar = null;
    var dobMonth = null;
    function isoDate(date) {
      return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
    }
    function monthIndex(date) { return date.getFullYear() * 12 + date.getMonth(); }
    function shiftMonth(date, amount) { return new Date(date.getFullYear(), date.getMonth() + amount, 1); }
    function dobBounds(input) {
      var min = input.getAttribute('min').split('-').map(Number);
      var max = input.getAttribute('max').split('-').map(Number);
      return {
        min: new Date(min[0], min[1] - 1, min[2]),
        max: new Date(max[0], max[1] - 1, max[2])
      };
    }
    function drawDobCalendar() {
      if (!activeDobCalendar || !activeDobInput || !dobMonth) return;
      var bounds = dobBounds(activeDobInput);
      var minMonth = monthIndex(bounds.min), maxMonth = monthIndex(bounds.max);
      var currentMonth = monthIndex(dobMonth);
      var monthName = dobMonth.toLocaleString('en-IN', { month: 'long' });
      var title = activeDobCalendar.querySelector('.cp_dob_calendar_head h3');
      title.textContent = monthName + ' ' + dobMonth.getFullYear();
      activeDobCalendar.querySelector('[data-dob-prev]').disabled = currentMonth <= minMonth;
      activeDobCalendar.querySelector('[data-dob-next]').disabled = currentMonth >= maxMonth;
      // Month / year jump selects (native pickers on phones: reach any year in one gesture)
      var y = dobMonth.getFullYear(), yearOpts = '', monthOpts = '';
      for (var yy = bounds.max.getFullYear(); yy >= bounds.min.getFullYear(); yy--) yearOpts += '<option value="' + yy + '"' + (yy === y ? ' selected' : '') + '>' + yy + '</option>';
      for (var mm = 0; mm < 12; mm++) {
        var idx = y * 12 + mm;
        monthOpts += '<option value="' + mm + '"' + (mm === dobMonth.getMonth() ? ' selected' : '') + (idx < minMonth || idx > maxMonth ? ' disabled' : '') + '>' +
          new Date(2000, mm, 1).toLocaleString('en-IN', { month: 'short' }) + '</option>';
      }
      activeDobCalendar.querySelector('[data-dob-year]').innerHTML = yearOpts;
      activeDobCalendar.querySelector('[data-dob-month]').innerHTML = monthOpts;

      var days = activeDobCalendar.querySelector('.cp_dob_calendar_days');
      var firstDay = new Date(dobMonth.getFullYear(), dobMonth.getMonth(), 1).getDay();
      var count = new Date(dobMonth.getFullYear(), dobMonth.getMonth() + 1, 0).getDate();
      var selected = activeDobInput.getAttribute('data-date-iso') || '';
      var html = '';
      for (var blank = 0; blank < firstDay; blank++) html += '<span class="cp_dob_day_empty" role="presentation"></span>';
      for (var day = 1; day <= count; day++) {
        var date = new Date(dobMonth.getFullYear(), dobMonth.getMonth(), day);
        var iso = isoDate(date);
        var disabled = date < bounds.min || date > bounds.max;
        html += '<button type="button" class="cp_dob_day' + (iso === selected ? ' is_selected' : '') + '" role="gridcell" data-dob-select="' + iso + '"' +
          (disabled ? ' disabled' : '') + (iso === selected ? ' aria-pressed="true"' : ' aria-pressed="false"') +
          ' aria-label="' + day + ' ' + monthName + ' ' + dobMonth.getFullYear() + '">' + day + '</button>';
      }
      days.innerHTML = html;
    }
    function closeDobCalendar(restoreFocus) {
      if (!activeDobCalendar) return;
      var input = activeDobInput;
      var field = input.closest('.float_field');
      activeDobCalendar.hidden = true;
      document.body.classList.remove('sheet-open');
      field.querySelector('[data-dob-backdrop]').hidden = true;
      field.classList.remove('is_calendar_open');
      input.setAttribute('aria-expanded', 'false');
      field.querySelector('[data-dob-open]').setAttribute('aria-expanded', 'false');
      activeDobInput = null;
      activeDobCalendar = null;
      dobMonth = null;
      if (restoreFocus && input) input.focus();
    }
    function openDobCalendar(input) {
      if (activeDobInput === input) return;
      closeDobCalendar(false);
      var field = input.closest('.float_field');
      activeDobInput = input;
      activeDobCalendar = field.querySelector('.cp_dob_calendar');
      var initial = input.getAttribute('data-date-iso') || input.getAttribute('max');
      var parts = initial.split('-').map(Number);
      dobMonth = new Date(parts[0], parts[1] - 1, 1);
      var bounds = dobBounds(input);
      if (monthIndex(dobMonth) < monthIndex(bounds.min)) dobMonth = new Date(bounds.min.getFullYear(), bounds.min.getMonth(), 1);
      if (monthIndex(dobMonth) > monthIndex(bounds.max)) dobMonth = new Date(bounds.max.getFullYear(), bounds.max.getMonth(), 1);
      activeDobCalendar.hidden = false;
      document.body.classList.add('sheet-open'); // lock page scroll behind the modal calendar
      field.querySelector('[data-dob-backdrop]').hidden = false;
      field.classList.add('is_calendar_open');
      input.setAttribute('aria-expanded', 'true');
      field.querySelector('[data-dob-open]').setAttribute('aria-expanded', 'true');
      drawDobCalendar();
      var focusDate = input.getAttribute('data-date-iso');
      var target = focusDate && activeDobCalendar.querySelector('[data-dob-select="' + focusDate + '"]:not(:disabled)');
      if (!target) target = activeDobCalendar.querySelector('.cp_dob_day:not(:disabled)');
      if (target) target.focus();
    }
    $('#guestPanels').on('click', 'input[data-dob], [data-dob-open]', function (e) {
      e.preventDefault();
      var input = this.matches('input[data-dob]') ? this : this.closest('.float_field').querySelector('input[data-dob]');
      if (activeDobInput === input) closeDobCalendar(false);
      else openDobCalendar(input);
    });
    $('#guestPanels').on('keydown', 'input[data-dob]', function (e) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        openDobCalendar(this);
      }
    });
    $('#guestPanels').on('click', '[data-dob-backdrop]', function () { closeDobCalendar(false); });
    function clampDobMonth(next) {
      var bounds = dobBounds(activeDobInput);
      if (monthIndex(next) < monthIndex(bounds.min)) return new Date(bounds.min.getFullYear(), bounds.min.getMonth(), 1);
      if (monthIndex(next) > monthIndex(bounds.max)) return new Date(bounds.max.getFullYear(), bounds.max.getMonth(), 1);
      return next;
    }
    $('#guestPanels').on('click', '[data-dob-prev], [data-dob-next]', function () {
      if (!dobMonth) return;
      dobMonth = clampDobMonth(shiftMonth(dobMonth, this.hasAttribute('data-dob-prev') ? -1 : 1));
      drawDobCalendar();
      var first = activeDobCalendar.querySelector('.cp_dob_day:not(:disabled)');
      if (first) first.focus();
    });
    $('#guestPanels').on('change', '[data-dob-month], [data-dob-year]', function () {
      if (!dobMonth || !activeDobCalendar) return;
      var year = +activeDobCalendar.querySelector('[data-dob-year]').value;
      var month = +activeDobCalendar.querySelector('[data-dob-month]').value;
      dobMonth = clampDobMonth(new Date(year, month, 1));
      drawDobCalendar();
      this.focus(); // keep focus on the select that was changed (it was re-rendered in place)
    });
    $('#guestPanels').on('click', '[data-dob-select]', function () {
      if (this.disabled || !activeDobInput) return;
      var input = activeDobInput;
      var iso = this.getAttribute('data-dob-select');
      input.setAttribute('data-date-iso', iso);
      input.value = TC.fmt.date(iso);
      input.closest('.float_field').classList.add('has_value');
      $(input).trigger('change').trigger('blur');
      closeDobCalendar(true);
    });
    document.addEventListener('keydown', function (e) {
      if (!activeDobCalendar) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeDobCalendar(true);
        return;
      }
      var dayButton = e.target.closest && e.target.closest('[data-dob-select]');
      var dayStep = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (dayButton && dayStep) {
        e.preventDefault();
        var nextDate = shiftDays(dayButton.getAttribute('data-dob-select'), dayStep);
        var boundsForDay = dobBounds(activeDobInput);
        if (nextDate >= isoDate(boundsForDay.min) && nextDate <= isoDate(boundsForDay.max)) {
          var partsForDay = nextDate.split('-').map(Number);
          var nextMonth = new Date(partsForDay[0], partsForDay[1] - 1, 1);
          if (monthIndex(nextMonth) !== monthIndex(dobMonth)) {
            dobMonth = nextMonth;
            drawDobCalendar();
          }
          var nextButton = activeDobCalendar.querySelector('[data-dob-select="' + nextDate + '"]:not(:disabled)');
          if (nextButton) nextButton.focus();
        }
        return;
      }
      if (e.key === 'PageUp' || e.key === 'PageDown') {
        e.preventDefault();
        var move = e.key === 'PageUp' ? -1 : 1;
        if (e.shiftKey) move *= 12;
        var bounds = dobBounds(activeDobInput);
        var next = shiftMonth(dobMonth, move);
        if (monthIndex(next) < monthIndex(bounds.min)) next = new Date(bounds.min.getFullYear(), bounds.min.getMonth(), 1);
        if (monthIndex(next) > monthIndex(bounds.max)) next = new Date(bounds.max.getFullYear(), bounds.max.getMonth(), 1);
        dobMonth = next;
        drawDobCalendar();
        var focusable = activeDobCalendar.querySelector('.cp_dob_day:not(:disabled)');
        if (focusable) focusable.focus();
        return;
      }
      if (e.key === 'Tab') {
        var controls = Array.prototype.slice.call(activeDobCalendar.querySelectorAll('button:not(:disabled)'));
        if (!controls.length) return;
        var first = controls[0], last = controls[controls.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });

    // Accordion behaviour (single-open on mobile, independent on larger screens)
    $('#guestPanels').on('click', '.gp_toggle', function () {
      var $p = $(this).closest('.guest_panel'), open = !$p.hasClass('open');
      if (open && window.matchMedia('(max-width: 767.98px)').matches) {
        $p.siblings('.open').removeClass('open').find('.gp_toggle').attr('aria-expanded', 'false');
      }
      $p.toggleClass('open', open);
      $(this).attr('aria-expanded', String(open));
    });
    // Live name in panel header + uppercase passport
    $('#guestPanels').on('input', 'input[id$="-first"], input[id$="-last"]', function () {
      var $p = $(this).closest('.guest_panel'), k = $p.data('key');
      var n = $.trim(($('#g-' + k + '-first').val() || '') + ' ' + ($('#g-' + k + '-last').val() || ''));
      $p.find('.gp_name').text(n || ($p.data('type') === 'adult' ? '18+ years' : '2–11 years'));
    });
    $('#guestPanels').on('input', 'input[id$="-pass"]', function () {
      var s = this.selectionStart;
      this.value = this.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      try { this.setSelectionRange(s, s); } catch (e) { /* ignore */ }
    });

    function markPanelErrors() {
      $('.guest_panel').each(function () {
        $(this).find('.gp_err').prop('hidden', !$(this).find('.is-invalid').length);
      });
    }
    $('#guestPanels').on('input change blur', 'input, select', function () { setTimeout(markPanelErrors, 0); });
    $('#guestPanels').on('tc:change', '.cp_guest_select', function () { setTimeout(markPanelErrors, 0); });

    /* ========== Domestic ID note ========== */
    if (domestic) {
      $('#idNote').prop('hidden', false).html(TC.icon('info-primary') + '<p class="mb-0"><strong>No passport needed for Indian coastal sailings.</strong> Each guest must carry a valid government photo ID (Aadhaar, PAN card, voter ID, driving licence or passport) at check-in. Children may carry a school ID or birth certificate.</p>');
    }

    /* ========== Add-ons ========== */
    function addonPrice(a) {
      var qty = a.per === 'person-night' ? pax() * c.nights : pax();
      return { amount: a.price * qty, unit: TC.fmt.price(a.price) + (a.per === 'person-night' ? ' per guest / night' : ' per guest') };
    }
    function renderAddons() {
      $('#addonOptions').html(d.addons.map(function (a) {
        var pr = addonPrice(a), id = 'ad-' + a.id;
        return '<div class="addon_card">' +
          '<input type="checkbox" id="' + id + '" value="' + TC.esc(a.id) + '"' + (state.addons[a.id] ? ' checked' : '') + ' aria-describedby="' + id + '-desc">' +
          '<label for="' + id + '">' +
          '<span class="ad_icon" aria-hidden="true">' + TC.icon((a.icon || 'gift') + '-primary') + '</span>' +
          '<span class="ad_body"><span class="ad_name">' + TC.esc(a.name) + '</span>' +
          '<span class="ad_desc" id="' + id + '-desc">' + TC.esc(a.description) + ' · ' + pr.unit + '</span>' +
          '<span class="ad_price">' + TC.fmt.price(pr.amount) + ' <small>for your party</small></span></span>' +
          '<span class="ad_switch" aria-hidden="true"></span></label></div>';
      }).join(''));
    }
    $('#addonOptions').on('change', 'input[type=checkbox]', function () {
      if (this.checked) state.addons[this.value] = true; else delete state.addons[this.value];
      renderSummary();
    });

    /* ========== Price summary ========== */
    function draft() {
      return {
        cruiseId: c.id, sailingDate: b.sailingDate, cabinType: state.cabinType,
        guests: { adults: state.adults, children: state.children },
        addons: Object.keys(state.addons).map(function (id) { return { id: id }; })
      };
    }
    function renderSummary() {
      var p = TC.pricing(draft(), d);
      var guests = state.adults + ' Adult' + (state.adults > 1 ? 's' : '') + (state.children ? ', ' + state.children + ' Child' + (state.children > 1 ? 'ren' : '') : '');
      $('#sumCabin').html('<strong>' + TC.esc(p.cabin.name) + '</strong><span>' + guests + ' · ' + TC.fmt.nights(c.nights) + '</span><span>' + TC.fmt.date(b.sailingDate) + '</span>');
      $('#fareRows').html(TC.fareRows(p));
      $('#mbTotal').text(TC.fmt.price(p.total));
    }

    function refreshAll() {
      renderCabins();
      paintCounters();
      renderGuests();
      renderAddons();
      renderSummary();
    }

    /* ========== Contact ========== */
    var codeSelect = new TC.Select(document.getElementById('contactCode-slot'), {
      name: 'countryCode',
      label: 'Country code',
      icon: 'check',
      placeholder: 'Choose code',
      value: '+91',
      options: [
        { value: '+91', label: '+91 IN' },
        { value: '+971', label: '+971 AE' },
        { value: '+65', label: '+65 SG' },
        { value: '+1', label: '+1 US' },
        { value: '+44', label: '+44 UK' }
      ],
      sheetTitle: 'Choose country code'
    });
    codeSelect.root.classList.add('cp_phone_code_select');
    codeSelect.input.id = 'contactCode';
    codeSelect.input.name = 'countryCode';
    var $phone = $('#contactPhone'), $code = $(codeSelect.input);
    $('#cpForm').on('input change', '.float_field input, .float_field select, .float_field textarea', function () {
      var wrapper = this.closest('.float_field');
      if (wrapper) wrapper.classList.toggle('has_value', !!this.value);
    });
    function syncPhoneRule() {
      if ($code.val() === '+91') { $phone.attr({ 'data-rule': 'phone', placeholder: '10-digit mobile' }).data('rule', 'phone'); }
      else { $phone.removeAttr('data-rule').removeData('rule').attr('placeholder', 'Mobile number'); }
      if ($phone.hasClass('is-invalid')) TC.validateField($phone[0]);
    }
    $phone.data('validator', function (v) {
      if ($code.val() === '+91') return '';
      return /^\d{6,14}$/.test(v) ? '' : 'Enter a valid mobile number (6–14 digits).';
    });
    $phone.on('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, 14); });
    codeSelect.root.addEventListener('tc:change', syncPhoneRule);
    if (b.contact) {
      if (b.contact.countryCode && codeSelect.o.options.some(function (option) { return option.value === b.contact.countryCode; })) codeSelect.set(b.contact.countryCode, true);
      $('#contactEmail').val(b.contact.email || '');
      $phone.val(b.contact.phone || '');
    }
    syncPhoneRule();

    /* ========== Special requests counter ========== */
    var $req = $('#specialRequests');
    $req.val(b.specialRequests || '');
    function reqCount() { $('#reqCount').text($req.val().length + '/300'); }
    $req.on('input', reqCount);
    reqCount();

    refreshAll();
    syncFloatFields(document.getElementById('cpForm'));

    /* ========== Submit ========== */
    $('#cpForm').on('submit', function (e) {
      e.preventDefault();
      var cab = currentCabin();
      if (!cab || cab.available <= 0 || cab.maxOccupancy < pax()) {
        setOccupancyMsg('Please choose a cabin that is available and fits ' + pax() + ' guests.');
        $('#cabinOptions')[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
        $('#cabinOptions input:enabled').first().trigger('focus');
        return;
      }
      var ok = TC.validateForm(this);
      markPanelErrors();
      if (!ok) {
        var $f = $(this).find('.is-invalid').first();
        var $panel = $f.closest('.guest_panel');
        if ($panel.length && !$panel.hasClass('open')) $panel.find('.gp_toggle').trigger('click');
        setTimeout(function () {
          var focusTarget = $f[0].closest('.tc_field') && $f[0].closest('.tc_field').querySelector('.tc_field_btn') || $f[0];
          focusTarget.scrollIntoView({ behavior: 'smooth', block: 'center' });
          focusTarget.focus();
        }, 30);
        TC.toast('Please check the highlighted details.', 'error');
        return;
      }

      var passengers = guestKeys().map(function (g) {
        var v = readGuest(g.key);
        return {
          type: g.type, title: v.title, firstName: v.firstName, lastName: v.lastName, dob: v.dob,
          gender: v.gender, nationality: v.nationality, passportMasked: domestic ? '' : TC.mask(v.passport), meal: v.meal
        };
      });
      var lead = passengers[0];
      var booking = $.extend(draft(), {
        passengers: passengers,
        contact: { name: lead.firstName + ' ' + lead.lastName, email: $.trim($('#contactEmail').val()), phone: $.trim($phone.val()), countryCode: $code.val() },
        marketingConsent: $('#consentMarketing').prop('checked'),
        specialRequests: $.trim($req.val()).slice(0, 300),
        // keep a coupon applied earlier (payment re-validates it) and never silently extend a running hold
        coupon: b.coupon && b.coupon.code ? { code: b.coupon.code } : undefined,
        holdExpires: b.holdExpires && b.holdExpires > Date.now() ? b.holdExpires : Date.now() + TC.config.holdMinutes * 60000
      });
      if (!booking.coupon) delete booking.coupon;
      TC.booking.set(booking);
      // Clear raw passport values from the DOM before leaving.
      $('#guestPanels input[id$="-pass"]').val('');
      window.location.href = TC.url('payment');
    });
  }).catch(function () {
    $('#cpLoading').remove();
    $('#cpEmpty').prop('hidden', false).find('h2').text('We could not load cruise details');
  });
});
