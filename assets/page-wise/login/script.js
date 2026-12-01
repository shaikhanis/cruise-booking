/* =====================================================================
   Login / Register page (mock authentication)
   - Never stores passwords: only {name, role, agency?} goes to TC.user.
   - ?redirect=<slug> is honoured only for whitelisted page slugs (prevents open redirect).
   - ?tab=register opens the Register tab, ?type=b2b preselects Travel Agent.
   ===================================================================== */
$(function () {
  'use strict';

  /* ========== Safe redirect ========== */
  var SAFE_PAGES = ['', 'search-result', 'cruise-details', 'cabin-passenger', 'payment', 'booking-confirmation',
    'my-account-b2c', 'my-account-b2b', 'offers', 'destinations', 'cruise-lines', 'about-us', 'contact-us',
    'blogs', 'blog-detail', 'faq', 'sitemap', 'privacy-policy', 'terms-of-use', 'cookie-policy', 'disclaimer'];
  var SAFE_HASH = /^[a-z][a-z0-9-]{0,30}$/;
  function safeRedirect(role) {
    var raw = String(TC.qs('redirect') || '').trim().toLowerCase();
    var parts = raw.split('#'), slug = parts[0], hash = parts[1] || '';
    if (raw && /^[a-z0-9-]*$/.test(slug) && SAFE_PAGES.indexOf(slug) > -1 && slug !== 'login') {
      return TC.url(slug) + (hash && SAFE_HASH.test(hash) ? '#' + hash : '');
    }
    return TC.url(role === 'b2b' ? 'my-account-b2b' : 'my-account-b2c');
  }

  function role() { return $('input[name="acctType"]:checked').val() === 'b2b' ? 'b2b' : 'b2c'; }
  function titleCase(s) { s = String(s || '').replace(/[^A-Za-z]/g, ''); return s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : ''; }

  function finishLogin(user) {
    TC.user.login(user); // {name, role, agency?} only – no passwords or contact data
    TC.toast('Welcome, ' + user.name + '! You are signed in.', 'success');
    $('#authForms').find('button, input').prop('disabled', true);
    setTimeout(function () { window.location.href = safeRedirect(user.role); }, 900);
  }

  /* ========== Tabs (Login | Register) ========== */
  var $tabs = $('.auth_tabs [role="tab"]');
  function selectTab($t, focus) {
    $tabs.attr({ 'aria-selected': 'false', tabindex: '-1' });
    $t.attr({ 'aria-selected': 'true', tabindex: '0' });
    $('[role="tabpanel"]', '#authForms').attr('hidden', true);
    $('#' + $t.attr('aria-controls')).removeAttr('hidden');
    if (focus) $t.trigger('focus');
  }
  $tabs.on('click', function () { selectTab($(this)); });
  $tabs.on('keydown', function (e) {
    var i = $tabs.index(this), n = $tabs.length, j = null;
    if (e.key === 'ArrowRight') j = (i + 1) % n; else if (e.key === 'ArrowLeft') j = (i - 1 + n) % n;
    else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = n - 1;
    if (j !== null) { e.preventDefault(); selectTab($tabs.eq(j), true); }
  });

  /* ========== Account type & login method ========== */
  function syncType() {
    var b2b = role() === 'b2b';
    $('#b2bFields').prop('hidden', !b2b);
    $('#b2bFields input').prop('disabled', !b2b);
    $('#authTitle').text(b2b ? 'Travel agent portal' : 'Welcome aboard');
    $('.auth_intro').text(b2b ? 'Sign in to quote, book and track commission for your clients.' : 'Sign in or create an account to manage your cruise holidays.');
  }
  $('input[name="acctType"]').on('change', syncType);
  $('input[name="loginMethod"]').on('change', function () {
    var otp = this.value === 'otp';
    $('#loginEmailForm').prop('hidden', otp);
    $('#loginOtpForm').prop('hidden', !otp);
  });

  /* ========== Password show/hide + caps lock ========== */
  $(document).on('click', '.pw_toggle', function () {
    var $in = $('#' + $(this).attr('aria-controls')), show = $in.attr('type') === 'password';
    $in.attr('type', show ? 'text' : 'password');
    $(this).attr({ 'aria-pressed': String(show), 'aria-label': show ? 'Hide password' : 'Show password' });
  });
  $('input[type="password"]').on('keydown keyup', function (e) {
    if (!e.originalEvent || typeof e.originalEvent.getModifierState !== 'function') return;
    $('#' + this.id + 'Caps').prop('hidden', !e.originalEvent.getModifierState('CapsLock'));
  }).on('blur', function () { $('#' + this.id + 'Caps').prop('hidden', true); });

  /* ========== Password strength ========== */
  var PW_RULES = { len: /.{8,}/, upper: /[A-Z]/, lower: /[a-z]/, num: /\d/, sym: /[^A-Za-z0-9]/ };
  var LEVELS = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'];
  function pwCheck(v) { var r = {}, n = 0; $.each(PW_RULES, function (k, re) { r[k] = re.test(v); if (r[k]) n++; }); return { rules: r, score: n }; }
  $('#regPassword').data('validator', function (v) {
    return pwCheck(v).score === 5 ? '' : 'Password must meet all the rules listed below.';
  }).on('input', function () {
    var v = this.value, c = pwCheck(v), lvl = v ? Math.max(0, c.score - 1) : 0;
    $('#regPwRules li').each(function () { $(this).toggleClass('ok', c.rules[$(this).data('rule')]); });
    var $m = $('.pw_meter[data-for="regPassword"]').attr('data-level', lvl);
    $m.find('.meter_bar span').css('width', (v ? c.score * 20 : 0) + '%');
    $m.find('.meter_label strong').text(v ? LEVELS[lvl] : '—');
    if ($('#regConfirm').val()) TC.validateField($('#regConfirm')[0]);
  });
  $('#regGst').on('input', function () { this.value = this.value.toUpperCase(); });
  $('#otpPhone, #regPhone').on('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, 10); });

  /* ========== Email + password login ========== */
  $('#loginEmailForm').on('submit', function (e) {
    e.preventDefault();
    if (!TC.validateForm(this)) return;
    var local = $('#loginEmail').val().split('@')[0].split(/[._\-+0-9]/)[0];
    var r = role();
    var user = { name: titleCase(local) || (r === 'b2b' ? 'Agent' : 'Traveller'), role: r };
    if (r === 'b2b') user.agency = 'Demo Travels';
    $('#loginPassword').val('');
    finishLogin(user);
  });

  /* ========== Mobile + OTP ========== */
  var $otpWrap = $('#otpInputs'), timer = null;
  for (var i = 0; i < 6; i++) {
    $otpWrap.append('<input class="form-control otp_digit" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="1" id="otpD' + i + '" aria-label="Digit ' + (i + 1) + ' of 6"' + (i === 0 ? ' autocomplete="one-time-code"' : ' autocomplete="off"') + '>');
  }
  var $digits = $otpWrap.find('input');
  function otpValue() { return $digits.map(function () { return this.value; }).get().join(''); }
  function startTimer() {
    var left = 30;
    clearInterval(timer);
    $('#resendOtpBtn').prop('disabled', true);
    $('#otpTimer').text('Resend available in 30s');
    timer = setInterval(function () {
      left--;
      if (left <= 0) { clearInterval(timer); $('#otpTimer').text('Didn\'t receive it?'); $('#resendOtpBtn').prop('disabled', false); return; }
      if (left % 5 === 0 || left < 6) $('#otpTimer').text('Resend available in ' + left + 's');
    }, 1000);
  }
  function sendOtp() {
    var ph = $('#otpPhone')[0];
    if (!TC.validateField(ph)) { ph.focus(); return; }
    $('#otpTarget').text($('#otpCc').val() + ' ••••••' + ph.value.slice(-4));
    $('#otpBlock').prop('hidden', false);
    $('#sendOtpBtn').text('Change number / send again');
    $digits.val('').removeClass('is-invalid');
    $('#otpError').removeClass('show').text('');
    $digits.eq(0).trigger('focus');
    startTimer();
    TC.toast('OTP sent (demo – enter any 6 digits).');
  }
  $('#sendOtpBtn').on('click', sendOtp);
  $('#resendOtpBtn').on('click', sendOtp);

  $digits.on('input', function () {
    var v = this.value.replace(/\D/g, '');
    if (v.length > 1) { fillFrom($digits.index(this), v); return; }
    this.value = v;
    if (v) $digits.eq($digits.index(this) + 1).trigger('focus');
  }).on('keydown', function (e) {
    var i = $digits.index(this);
    if (e.key === 'Backspace' && !this.value && i > 0) { e.preventDefault(); $digits.eq(i - 1).val('').trigger('focus'); }
    else if (e.key === 'ArrowLeft' && i > 0) { e.preventDefault(); $digits.eq(i - 1).trigger('focus'); }
    else if (e.key === 'ArrowRight' && i < 5) { e.preventDefault(); $digits.eq(i + 1).trigger('focus'); }
  }).on('paste', function (e) {
    var t = ((e.originalEvent.clipboardData || window.clipboardData).getData('text') || '').replace(/\D/g, '');
    if (!t) return;
    e.preventDefault();
    fillFrom($digits.index(this), t);
  }).on('focus', function () { this.select(); });
  function fillFrom(start, str) {
    for (var k = 0; k < str.length && start + k < 6; k++) $digits.eq(start + k).val(str.charAt(k));
    $digits.eq(Math.min(5, start + str.length)).trigger('focus');
  }

  $('#loginOtpForm').on('submit', function (e) {
    e.preventDefault();
    if ($('#otpBlock').prop('hidden')) { sendOtp(); return; }
    if (!TC.rules.otp[0].test(otpValue())) {
      $digits.addClass('is-invalid').attr('aria-describedby', 'otpError');
      $('#otpError').text('Enter all 6 digits of the OTP.').addClass('show');
      $digits.filter(function () { return !this.value; }).first().trigger('focus');
      return;
    }
    clearInterval(timer);
    var r = role();
    var user = { name: r === 'b2b' ? 'Agent' : 'Traveller', role: r };
    if (r === 'b2b') user.agency = 'Demo Travels';
    finishLogin(user);
  });

  /* ========== Forgot password ========== */
  function toggleForgot(open) {
    $('#loginArea').prop('hidden', open);
    $('#forgotPanel').prop('hidden', !open);
    $('#forgotOpen').attr('aria-expanded', String(open));
    if (open) {
      $('#forgotForm').prop('hidden', false)[0].reset();
      $('#forgotDone').prop('hidden', true);
      var em = $('#loginEmail').val(); if (em) $('#forgotEmail').val(em);
      $('#forgotEmail').trigger('focus');
    } else { $('#forgotOpen').trigger('focus'); }
  }
  $('#forgotOpen').on('click', function () { toggleForgot(true); });
  $('#forgotBack').on('click', function () { toggleForgot(false); });
  $('#forgotForm').on('submit', function (e) {
    e.preventDefault();
    if (!TC.validateForm(this)) return;
    var em = $('#forgotEmail').val().trim(), at = em.indexOf('@');
    var masked = em.charAt(0) + '•••' + em.slice(at);
    $(this).prop('hidden', true);
    $('#forgotDone').html(TC.icon('check-circle') + '<span>If an account exists for <strong>' + TC.esc(masked) + '</strong>, a password reset link has been sent. It is valid for 30 minutes.</span>').prop('hidden', false);
  });

  /* ========== Register ========== */
  $('#registerForm').on('submit', function (e) {
    e.preventDefault();
    if (!TC.validateForm(this)) return;
    var r = role();
    var user = { name: titleCase($('#regFirst').val().trim().split(' ')[0]) || 'Traveller', role: r };
    if (r === 'b2b') user.agency = $('#regAgency').val().trim().slice(0, 60);
    $('#regPassword, #regConfirm').val('');
    finishLogin(user);
  });

  /* ========== Init ========== */
  if (TC.qs('type') === 'b2b') $('#acctB2b').prop('checked', true);
  syncType();
  if (TC.qs('tab') === 'register') selectTab($('#tabRegister'));

  TC.ready.then(function () {
    var u = TC.user.get();
    if (!u) return;
    var acct = u.role === 'b2b' ? 'my-account-b2b' : 'my-account-b2c';
    $('#authForms').prop('hidden', true);
    $('.auth_intro').text('You are already signed in on this device.');
    $('#signedInBox').html(
      '<div class="si_head"><span class="avatar_chip" aria-hidden="true">' + TC.esc((u.name || 'G').charAt(0).toUpperCase()) + '</span>' +
      '<div><h2 class="mb-0">You\'re signed in as ' + TC.esc(u.name) + '</h2><span class="text_muted small">' + (u.role === 'b2b' ? 'Travel agent' + (u.agency ? ' · ' + TC.esc(u.agency) : '') : 'Customer account') + '</span></div></div>' +
      '<div class="si_actions"><a class="btn btn_primary" href="' + TC.url(acct) + '">' + (u.role === 'b2b' ? 'Agent dashboard' : 'My account') + '</a>' +
      '<a class="btn btn_light" href="' + TC.url('search-result') + '">Find a cruise</a>' +
      '<button type="button" class="btn btn_outline" id="logoutHere">' + TC.icon('logout-primary') + 'Log out</button>' +
      '<a class="btn btn_light" href="' + safeRedirect(u.role) + '">Continue</a></div>'
    ).prop('hidden', false);
    $('#logoutHere').on('click', function () {
      TC.user.logout();
      TC.toast('You have been logged out.');
      setTimeout(function () { window.location.reload(); }, 600);
    });
  });
});
