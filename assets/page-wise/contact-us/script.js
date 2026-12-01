/* ========== Contact Us page ==========
   Forms are mock-submitted: nothing is sent or stored (data minimisation).
   Details echoed back on success are masked. */
$(function () {
  /* ========== Contact details from TC.config ========== */
  var cfg = TC.config;
  $('[data-config-link="phone"]').attr('href', cfg.phoneHref).text(cfg.phone);
  $('[data-config-link="email"]').attr('href', 'mailto:' + cfg.email).text(cfg.email);
  $('[data-config="hours"]').text(cfg.hours);

  /* ========== Helpers ========== */
  function maskEmail(e) {
    var p = String(e).split('@');
    return p.length === 2 ? p[0].charAt(0) + '•••@' + p[1] : '•••';
  }
  function maskPhone(p) { p = String(p); return '••••••' + p.slice(-4); }
  function makeRef(prefix) {
    var n = new Date(), pad = function (x) { return String(x).padStart(2, '0'); };
    return prefix + String(n.getFullYear()).slice(2) + pad(n.getMonth() + 1) + pad(n.getDate()) + Math.floor(1000 + Math.random() * 9000);
  }
  function busy($btn, on) {
    $btn.prop('disabled', on).toggleClass('is_busy', on).attr('aria-busy', on ? 'true' : null);
  }

  /* ========== Custom rules ========== */
  TC.rules.bookingid = [/^TCB\d{6,14}$/i, 'Booking IDs start with TCB followed by numbers (e.g. TCB26120112345).'];
  $('#cPhone').data('validator', function (v) {
    var code = $('#cCode').val();
    if (code === '+91') return /^[6-9]\d{9}$/.test(v) ? '' : 'Enter a valid 10-digit Indian mobile number.';
    return /^\d{6,14}$/.test(v) ? '' : 'Enter a valid phone number (6–14 digits).';
  });
  $('#cPhone, #cbPhone').on('input', function () { this.value = this.value.replace(/\D/g, ''); });
  $('#cCode').on('change', function () { if ($('#cPhone').val()) TC.validateField(document.getElementById('cPhone')); });
  $('#cBooking').on('input', function () { this.value = this.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });

  // Booking ID becomes required for existing-booking enquiries
  $('#cType').on('change', function () {
    var need = this.value === 'existing';
    $('#cBooking').prop('required', need);
    $('#bookingReq').prop('hidden', !need); $('#bookingOpt').prop('hidden', need);
    if (!need && !$('#cBooking').val()) TC.validateField(document.getElementById('cBooking'));
  });

  /* ========== Character counter ========== */
  var $msg = $('#cMsg'), $count = $('#cMsgCount');
  function updateCount() {
    var n = $msg.val().length;
    $count.text(n + ' / 1000 characters' + (n < 20 ? ' (minimum 20)' : '')).toggleClass('warn', n > 900);
  }
  $msg.on('input', updateCount); updateCount();

  /* ========== Enquiry form ========== */
  $('#enquiryForm').on('submit', function (e) {
    e.preventDefault();
    var form = this, $btn = $(form).find('.btn_submit');
    if ($btn.prop('disabled')) return;
    if (!TC.validateForm(form)) { TC.toast('Please correct the highlighted fields.', 'error'); return; }
    var name = $.trim($('#cName').val()).split(' ')[0], email = $.trim($('#cEmail').val());
    var typeLabel = $('#cType option:selected').text();
    busy($btn, true); $btn.find('.lbl').text('Sending…');
    setTimeout(function () {
      var ref = makeRef('ENQ');
      $('#enquirySuccess').html(
        '<img src="' + TC.iconSrc('check-circle-white') + '" alt="" width="28" height="28" class="sp_icon">' +
        '<div><h3>Thank you, ' + TC.esc(name) + '! Your enquiry has been sent.</h3>' +
        '<p>Reference number: <strong class="ref_no">' + ref + '</strong></p>' +
        '<p class="mb-0">Our team will reply about your ' + TC.esc(typeLabel.toLowerCase()) + ' enquiry at ' + TC.esc(maskEmail(email)) + ' within 24 hours. For urgent help call <a href="' + cfg.phoneHref + '">' + TC.esc(cfg.phone) + '</a>.</p></div>'
      ).prop('hidden', false).trigger('focus');
      form.reset();
      $(form).find('.is-invalid').removeClass('is-invalid');
      $(form).find('.error_msg').removeClass('show').text('');
      $('#cType').trigger('change'); updateCount();
      busy($btn, false); $btn.find('.lbl').text('Send enquiry');
    }, 1000);
  });

  /* ========== Call back form ========== */
  $('#callbackForm').on('submit', function (e) {
    e.preventDefault();
    var form = this, $btn = $(form).find('.btn_submit');
    if ($btn.prop('disabled')) return;
    $('#cbStatus').text('').removeClass('ok');
    if (!TC.validateForm(form)) return;
    var phone = $('#cbPhone').val(), slot = $('#cbSlot option:selected').text().toLowerCase();
    busy($btn, true); $btn.find('.lbl').text('Requesting…');
    setTimeout(function () {
      $('#cbStatus').addClass('ok').text('Done! We\'ll call you on ' + maskPhone(phone) + ' – ' + slot + '. Ref: ' + makeRef('CB'));
      form.reset();
      busy($btn, false); $btn.find('.lbl').text('Call me back');
    }, 1000);
  });
});
