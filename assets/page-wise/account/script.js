/* =====================================================================
   Shared account helpers – loaded by my-account-b2c and my-account-b2b
   before the page script. Exposes window.TCAcct.
   ===================================================================== */
(function ($, window) {
  'use strict';
  var A = window.TCAcct = {};

  /* ========== Masking helpers (privacy: show contact data masked) ========== */
  A.maskEmail = function (e) {
    e = String(e || ''); var at = e.indexOf('@');
    return at < 1 ? '' : e.charAt(0) + '•••' + e.slice(at);
  };
  A.maskPhone = function (p) { p = String(p || '').replace(/\D/g, ''); return p ? '••••••' + p.slice(-4) : ''; };

  /* ========== Dates ========== */
  A.today = function () { var t = new Date(); t.setHours(0, 0, 0, 0); return t; };
  A.daysTo = function (iso) { return Math.round((new Date(iso + 'T00:00:00') - A.today()) / 86400000); };

  /* ========== Session store for demo-only data ========== */
  A.session = {
    get: function (k, def) { try { var v = sessionStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } },
    set: function (k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } }
  };

  /* ========== Hash-driven ARIA tabs (sidebar) ==========
     Tabs: .acct_nav [role=tab][data-hash]; panels: #panel-<hash>. */
  A.initTabs = function (onChange) {
    var $tabs = $('.acct_nav [role="tab"]');
    var hashes = $tabs.map(function () { return $(this).data('hash'); }).get();
    function show(hash, focusTab, fromUser) {
      if (hashes.indexOf(hash) < 0) hash = hashes[0];
      var $t = $tabs.filter('[data-hash="' + hash + '"]');
      $tabs.attr({ 'aria-selected': 'false', tabindex: '-1' });
      $t.attr({ 'aria-selected': 'true', tabindex: '0' });
      $('.acct_panel').attr('hidden', true);
      var $p = $('#panel-' + hash).removeAttr('hidden');
      if (focusTab) $t.trigger('focus');
      if ($t[0] && $t[0].scrollIntoView && window.innerWidth < 992) {
        var nav = $t.closest('.acct_nav')[0];
        nav.scrollLeft = Math.max(0, $t[0].offsetLeft - 24);
      }
      if (fromUser) {
        if (window.history && history.replaceState) history.replaceState(null, '', '#' + hash);
        if (window.innerWidth < 992) {
          var top = $p.offset().top - ($('.header').outerHeight() || 64) - 120;
          if (window.pageYOffset > top) window.scrollTo(0, Math.max(0, top));
        }
      }
      if (typeof onChange === 'function') onChange(hash, $p);
    }
    $tabs.on('click', function () { show($(this).data('hash'), false, true); });
    $tabs.on('keydown', function (e) {
      var i = $tabs.index(this), n = $tabs.length, j = null;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') j = (i + 1) % n;
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') j = (i - 1 + n) % n;
      else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = n - 1;
      if (j !== null) { e.preventDefault(); show($tabs.eq(j).data('hash'), true, true); }
    });
    $(window).on('hashchange', function () { show(location.hash.slice(1)); });
    show((location.hash || '').slice(1));
    return { show: show };
  };

  /* ========== Password helpers ========== */
  var PW_RULES = { len: /.{8,}/, upper: /[A-Z]/, lower: /[a-z]/, num: /\d/, sym: /[^A-Za-z0-9]/ };
  var LEVELS = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'];
  A.pwCheck = function (v) { var r = {}, n = 0; $.each(PW_RULES, function (k, re) { r[k] = re.test(v); if (r[k]) n++; }); return { rules: r, score: n }; };
  /** Bind strength meter + rules list to a password input (meter: .pw_meter[data-for=id], rules: #<id>Rules). */
  A.bindStrength = function (sel) {
    var $in = $(sel);
    $in.data('validator', function (v) { return A.pwCheck(v).score === 5 ? '' : 'Password must meet all the rules listed below.'; });
    $in.on('input', function () {
      var v = this.value, c = A.pwCheck(v), lvl = v ? Math.max(0, c.score - 1) : 0;
      $('#' + this.id + 'Rules li').each(function () { $(this).toggleClass('ok', c.rules[$(this).data('rule')]); });
      var $m = $('.pw_meter[data-for="' + this.id + '"]').attr('data-level', lvl);
      $m.find('.meter_bar span').css('width', (v ? c.score * 20 : 0) + '%');
      $m.find('.meter_label strong').text(v ? LEVELS[lvl] : '—');
    });
  };
  $(document).on('click', '.pw_toggle', function () {
    var $in = $('#' + $(this).attr('aria-controls')), show = $in.attr('type') === 'password';
    $in.attr('type', show ? 'text' : 'password');
    $(this).attr({ 'aria-pressed': String(show), 'aria-label': show ? 'Hide password' : 'Show password' });
  });

  /* ========== Status badge ========== */
  A.badge = function (status) {
    var cls = { 'Confirmed': 'success', 'Completed': 'soft', 'Cancelled': 'danger', 'Modification requested': 'warning', 'Pending payment': 'warning', 'Cancellation requested': 'warning' }[status] || 'soft';
    return '<span class="badge_tag ' + cls + '">' + TC.esc(status) + '</span>';
  };

  /* ========== Generic modal (Bootstrap) ========== */
  A.modal = function (title, body, footer) {
    var $m = $('#acctModal');
    $m.find('.modal-title').html(title);
    $m.find('.modal-body').html(body);
    $m.find('.modal-footer').html(footer || '<button type="button" class="btn btn_light" data-bs-dismiss="modal">Close</button>');
    var inst = window.bootstrap.Modal.getOrCreateInstance($m[0]);
    inst.show();
    return { $el: $m, hide: function () { inst.hide(); } };
  };

  /* ========== Logout ========== */
  $(document).on('click', '.acct_logout', function () {
    TC.user.logout(); TC.toast('You have been logged out.');
    setTimeout(function () { window.location.href = TC.url(''); }, 600);
  });
})(jQuery, window);
