/* =====================================================================
   20 · VALIDATION – rules, card helpers, inline errors, shake, aria-live
   Markup contract: every field has an id; forms use `novalidate`.
   Attributes: required, type="email", data-rule="<rule>", data-minlen, data-match="#id",
   data-msg / data-msg-required, data-country="#selectId" (phone), data-card="#cardInputId" (cvv),
   data-label="Readable name" (used in announcements; falls back to <label>).
   Custom fields (.tc_field) validate their hidden input; errors render on the wrapper.
   ===================================================================== */
(function (TC, window, document) {
  'use strict';

  /* ---------- Payment card helpers ---------- */
  var BRANDS = [
    { id: 'amex', label: 'American Express', re: /^3[47]/, lengths: [15], cvv: 4, groups: [4, 6, 5] },
    { id: 'diners', label: 'Diners Club', re: /^3(0[0-5]|[68])/, lengths: [14, 16], cvv: 3, groups: [4, 6, 4] },
    { id: 'visa', label: 'Visa', re: /^4/, lengths: [13, 16, 19], cvv: 3, groups: [4, 4, 4, 4, 3] },
    { id: 'mastercard', label: 'Mastercard', re: /^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/, lengths: [16], cvv: 3, groups: [4, 4, 4, 4] },
    { id: 'rupay', label: 'RuPay', re: /^(60|65|81|82|508)/, lengths: [16], cvv: 3, groups: [4, 4, 4, 4] }
  ];
  TC.card = {
    brands: BRANDS,
    /** @param {string} num @returns {Object|null} brand descriptor */
    detect: function (num) { num = String(num || '').replace(/\D/g, ''); for (var i = 0; i < BRANDS.length; i++) if (BRANDS[i].re.test(num)) return BRANDS[i]; return null; },
    /** Luhn checksum. @param {string} num @returns {boolean} */
    luhn: function (num) {
      num = String(num || '').replace(/\D/g, '');
      if (num.length < 12) return false;
      var sum = 0, alt = false;
      for (var i = num.length - 1; i >= 0; i--) { var d = +num.charAt(i); if (alt) { d *= 2; if (d > 9) d -= 9; } sum += d; alt = !alt; }
      return sum % 10 === 0;
    },
    /** Format digits into brand-specific groups. @param {string} num @returns {string} */
    format: function (num) {
      var digits = String(num || '').replace(/\D/g, '').slice(0, 19), b = TC.card.detect(digits), groups = b ? b.groups : [4, 4, 4, 4, 3], out = [], i = 0;
      groups.forEach(function (g) { if (i < digits.length) { out.push(digits.slice(i, i + g)); i += g; } });
      return out.join(' ');
    },
    /** @param {string} mmYY "MM/YY" @returns {string} error message or '' */
    expiryError: function (mmYY) {
      var m = /^(0[1-9]|1[0-2])\s?\/\s?(\d{2})$/.exec(String(mmYY || '').trim());
      if (!m) return 'Enter expiry as MM/YY.';
      var now = new Date(), y = 2000 + +m[2], mo = +m[1];
      if (y < now.getFullYear() || (y === now.getFullYear() && mo < now.getMonth() + 1)) return 'This card has expired.';
      if (y > now.getFullYear() + 15) return 'Enter a valid expiry year.';
      return '';
    }
  };

  /* ---------- Rules: [regex | function(value, el) → bool, message] ---------- */
  var RULES = TC.rules = {
    email: [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Enter a valid email address.'],
    phone: [/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number.'],
    phone_intl: [/^[1-9]\d{6,14}$/, 'Enter a valid phone number (7–15 digits, no spaces).'],
    name: [/^[A-Za-z][A-Za-z .'-]{1,49}$/, 'Use letters only (2–50 characters).'],
    pincode: [/^[1-9]\d{5}$/, 'Enter a valid 6-digit PIN code.'],
    passport: [/^[A-Z][0-9]{7}$|^[A-Z0-9]{6,9}$/i, 'Enter a valid passport number (e.g. A1234567).'],
    pan: [/^[A-Z]{5}[0-9]{4}[A-Z]$/i, 'Enter a valid PAN (e.g. ABCDE1234F).'],
    upi: [/^[\w.-]{2,256}@[a-zA-Z]{2,64}$/, 'Enter a valid UPI ID (e.g. name@bank).'],
    otp: [/^\d{6}$/, 'Enter the 6-digit OTP.'],
    gst: [/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, 'Enter a valid 15-character GSTIN.'],
    bookingid: [/^TCB\d{6,14}$/i, 'Booking IDs look like TCB27011012345.'],
    card: [function (v) { var d = v.replace(/\D/g, ''), b = TC.card.detect(d); return !!b && b.lengths.indexOf(d.length) > -1 && TC.card.luhn(d); }, 'Enter a valid card number.'],
    expiry: [function (v) { return !TC.card.expiryError(v); }, ''],
    cvv: [function (v, el) {
      var ref = el.getAttribute('data-card') && document.querySelector(el.getAttribute('data-card'));
      var b = ref ? TC.card.detect(ref.value) : null, len = b ? b.cvv : 3;
      return new RegExp('^\\d{' + len + '}$').test(v);
    }, 'Enter the 3-digit CVV (4 digits for Amex).']
  };

  function test(rule, v, el) { var r = RULES[rule]; if (!r) return true; return typeof r[0] === 'function' ? r[0](v, el) : r[0].test(v); }
  function labelOf(el) {
    if (el.getAttribute('data-label')) return el.getAttribute('data-label');
    var lb = el.id && document.querySelector('label[for="' + el.id + '"]');
    if (lb) return lb.textContent.replace(/\*/g, '').trim();
    var f = el.closest('.tc_field');
    if (f && f.querySelector('.tc_field_label')) return f.querySelector('.tc_field_label').textContent.trim();
    return el.getAttribute('aria-label') || el.name || 'Field';
  }
  /** Element that receives focus / aria-invalid (trigger button for custom fields). */
  function focusTarget(el) { var f = el.closest('.tc_field'); return f ? f.querySelector('.tc_field_btn') : el; }
  function customValidator(el) {
    if (typeof el.tcValidator === 'function') return el.tcValidator;
    if (window.jQuery) { var v = window.jQuery(el).data('validator'); if (typeof v === 'function') return v; }
    return null;
  }

  /**
   * Compute the error message for a field ('' when valid).
   * @param {HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement} el @returns {string}
   */
  TC.fieldError = function (el) {
    var v = (el.value || '').trim(), rule = el.getAttribute('data-rule'), msg = '';
    if (el.type === 'checkbox' || el.type === 'radio') {
      if (el.required) {
        var group = el.type === 'radio' && el.name ? el.form.querySelectorAll('input[name="' + el.name + '"]') : [el];
        if (![].some.call(group, function (x) { return x.checked; })) msg = el.getAttribute('data-msg') || el.getAttribute('data-msg-required') || 'This field is required.';
      }
      return msg;
    }
    if (el.required && !v) return el.getAttribute('data-msg-required') || (el.closest('.tc_field') ? 'Please select ' + labelOf(el).toLowerCase() + '.' : 'This field is required.');
    if (!v) return '';
    if (rule === 'phone') {
      var cc = el.getAttribute('data-country') && document.querySelector(el.getAttribute('data-country'));
      var digits = v.replace(/[\s-]/g, '');
      if (cc && cc.value && cc.value !== '+91') return test('phone_intl', digits, el) ? '' : RULES.phone_intl[1];
      return test('phone', digits, el) ? '' : (el.getAttribute('data-msg') || RULES.phone[1]);
    }
    if (el.type === 'email' && !test('email', v, el)) return RULES.email[1];
    if (rule === 'expiry') return TC.card.expiryError(v);
    if (rule && RULES[rule] && !test(rule, v, el)) return el.getAttribute('data-msg') || RULES[rule][1];
    if (el.getAttribute('data-minlen') && v.length < +el.getAttribute('data-minlen')) return 'Enter at least ' + el.getAttribute('data-minlen') + ' characters.';
    if (el.getAttribute('data-match')) { var o = document.querySelector(el.getAttribute('data-match')); if (o && v !== o.value) return el.getAttribute('data-msg') || 'Values do not match.'; }
    if (el.type === 'date') { var min = el.getAttribute('min'), max = el.getAttribute('max'); if ((min && v < min) || (max && v > max)) return el.getAttribute('data-msg') || 'Please choose a valid date.'; }
    var cv = customValidator(el);
    if (cv) msg = cv(v, el) || '';
    return msg;
  };

  function errorEl(el) {
    var id = (el.id || (el.id = TC.util.uid('f'))) + '-error', err = document.getElementById(id);
    if (!err) {
      err = document.createElement('div');
      err.className = 'error_msg';
      err.id = id;
      var host = el.closest('.tc_field') || el.closest('.phone_group, .input_icon, .form-check') || el;
      if (host.classList.contains('tc_field')) host.appendChild(err); else host.insertAdjacentElement('afterend', err);
    }
    return err;
  }
  function shake(node) {
    if (!node || TC.util.reducedMotion()) return;
    node.classList.remove('shake'); void node.offsetWidth; node.classList.add('shake');
    node.addEventListener('animationend', function () { node.classList.remove('shake'); }, { once: true });
  }

  /**
   * Validate one field and render/clear its inline error.
   * @param {Element|jQuery} el @param {{announce?:boolean}} [opts] @returns {boolean} valid
   */
  TC.validateField = function (el, opts) {
    el = el && el.jquery ? el[0] : el;
    if (!el) return true;
    var msg = TC.fieldError(el), err = errorEl(el), target = focusTarget(el), wrap = el.closest('.tc_field');
    var invalid = !!msg;
    (wrap || el).classList.toggle('is-invalid', invalid);
    if (wrap) el.classList.toggle('is-invalid', invalid);
    target.setAttribute('aria-invalid', invalid ? 'true' : 'false');
    var ids = (target.getAttribute('aria-describedby') || '').split(' ').filter(function (x) { return x && x !== err.id; });
    if (invalid) ids.push(err.id);
    if (ids.length) target.setAttribute('aria-describedby', ids.join(' ')); else target.removeAttribute('aria-describedby');
    err.innerHTML = invalid ? TC.icon('alert') + '<span>' + TC.esc(msg) + '</span>' : '';
    err.classList.toggle('show', invalid);
    if (invalid && opts && opts.announce) TC.announce(labelOf(el) + ': ' + msg);
    return !invalid;
  };

  function validatable(el) {
    if (el.disabled || el.type === 'submit' || el.type === 'button') return false;
    if (el.type === 'hidden' && !el.closest('.tc_field') && !el.hasAttribute('data-validate-hidden')) return false;
    if (el.type !== 'hidden' && !el.closest('.tc_field') && !el.offsetParent && !el.hasAttribute('data-validate-hidden') && el.type !== 'checkbox' && el.type !== 'radio') return false;
    return el.required || el.hasAttribute('data-rule') || el.type === 'email' || el.hasAttribute('data-match') || el.hasAttribute('data-minlen') || el.type === 'date' || !!customValidator(el);
  }

  /**
   * Validate all fields in a form/container. Shakes and focuses the first invalid field,
   * and announces a summary to screen readers.
   * @param {Element|jQuery} form @returns {boolean} valid
   */
  TC.validateForm = function (form) {
    form = form && form.jquery ? form[0] : form;
    var bad = [];
    form.querySelectorAll('input, select, textarea').forEach(function (el) {
      if (validatable(el) && !TC.validateField(el)) bad.push(el);
    });
    if (bad.length) {
      var first = bad[0], target = focusTarget(first);
      bad.forEach(function (el) { shake(el.closest('.tc_field') || el.closest('.phone_group') || el); });
      target.focus({ preventScroll: true });
      target.scrollIntoView({ behavior: TC.util.reducedMotion() ? 'auto' : 'smooth', block: 'center' });
      TC.announce(bad.length + (bad.length > 1 ? ' fields need' : ' field needs') + ' attention. ' + labelOf(first) + ': ' + TC.fieldError(first));
    }
    return !bad.length;
  };

  /* Live validation for every novalidate form: on blur, and re-check while fixing */
  document.addEventListener('focusout', function (e) {
    var el = e.target;
    if (!el.form || !el.form.hasAttribute('novalidate') || !/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) return;
    if (!validatable(el) || (!el.value && !el.classList.contains('is-invalid') && el.type !== 'checkbox')) return;
    TC.validateField(el, { announce: true });
  });
  ['input', 'change'].forEach(function (type) {
    document.addEventListener(type, function (e) {
      var el = e.target;
      if (el.classList && el.classList.contains('is-invalid') && el.form && el.form.hasAttribute('novalidate')) TC.validateField(el);
    });
  });
})(window.TC, window, document);
