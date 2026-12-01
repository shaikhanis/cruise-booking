/* =====================================================================
   FAQ page – category tabs, live search with highlighting.
   Deep link to a category with ?cat=<id> or #<id> (booking, payments,
   documents, onboard, cancellations, agents).
   ===================================================================== */
$(function () {
  'use strict';
  var $tabs = $('#faqTabs [role="tab"]'), $panels = $('.faq_panel'), $items = $('.faq_panel .accordion-item');

  /* ========== Tabs ========== */
  function selectTab($t, focus) {
    $tabs.attr({ 'aria-selected': 'false', tabindex: '-1' });
    $t.attr({ 'aria-selected': 'true', tabindex: '0' });
    $panels.attr('hidden', true);
    $('#' + $t.attr('aria-controls')).removeAttr('hidden');
    if (focus) $t.trigger('focus');
    var tl = $('#faqTabs')[0], el = $t[0];
    if (tl && el) tl.scrollLeft = Math.max(0, el.offsetLeft - 16);
  }
  $tabs.on('click', function () {
    selectTab($(this));
    if (history.replaceState) history.replaceState(null, '', '#' + $(this).data('cat'));
  });
  $tabs.on('keydown', function (e) {
    var i = $tabs.index(this), n = $tabs.length, j = null;
    if (e.key === 'ArrowRight') j = (i + 1) % n; else if (e.key === 'ArrowLeft') j = (i - 1 + n) % n;
    else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = n - 1;
    if (j !== null) { e.preventDefault(); selectTab($tabs.eq(j), true); }
  });
  var initial = String(TC.qs('cat') || location.hash.slice(1) || '').toLowerCase();
  var $init = $tabs.filter(function () { return $(this).data('cat') === initial; });
  if ($init.length) selectTab($init);

  /* ========== Search ========== */
  $items.each(function () {
    var $q = $(this).find('.accordion-button'), $a = $(this).find('.accordion-body p');
    $(this).data({ q: $q.text(), a: $a.text() });
  });
  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function highlight(text, re) {
    if (!re) return TC.esc(text);
    return text.split(re).map(function (part, i) { return i % 2 ? '<mark>' + TC.esc(part) + '</mark>' : TC.esc(part); }).join('');
  }
  var lastQ = null;
  function runSearch() {
    var q = $.trim($('#faqQuery').val()).slice(0, 60);
    if (q === lastQ) return; lastQ = q;
    $('#faqClear').prop('hidden', !q);
    var terms = q.toLowerCase().split(/\s+/).filter(function (t) { return t.length > 1; });
    var re = terms.length ? new RegExp('(' + terms.map(escRe).join('|') + ')', 'gi') : null;
    var searching = terms.length > 0, count = 0;
    $('.faq_layout').toggleClass('is_searching', searching);
    $('#faqTabs').prop('hidden', searching);
    $items.each(function () {
      var d = $(this).data(), hay = (d.q + ' ' + d.a).toLowerCase();
      var match = !searching || terms.every(function (t) { return hay.indexOf(t) > -1; });
      $(this).prop('hidden', !match);
      $(this).find('.accordion-button').html('<span>' + highlight(d.q, searching ? re : null) + '</span>');
      $(this).find('.accordion-body p').html(highlight(d.a, searching ? re : null));
      if (match && searching) count++;
    });
    if (searching) {
      $panels.each(function () { $(this).prop('hidden', !$(this).find('.accordion-item:not([hidden])').length); });
      $('#faqCount').text(count ? count + ' question' + (count === 1 ? '' : 's') + ' match “' + q + '”' : 'No questions match “' + q + '”');
      $('#faqEmptyTerm').text(q);
      $('#faqEmpty').prop('hidden', count > 0);
      // Expand answers automatically when the result set is small
      $items.filter(':not([hidden])').each(function () {
        var c = $(this).find('.accordion-collapse')[0];
        if (count <= 3) window.bootstrap.Collapse.getOrCreateInstance(c, { toggle: false }).show();
      });
    } else {
      $('#faqCount').text('');
      $('#faqEmpty').prop('hidden', true);
      selectTab($tabs.filter('[aria-selected="true"]'));
    }
  }
  var timer = null;
  $('#faqQuery').on('input', function () { clearTimeout(timer); timer = setTimeout(runSearch, 180); });
  $('.faq_search').on('submit', function (e) { e.preventDefault(); runSearch(); });
  function clearSearch() { $('#faqQuery').val(''); runSearch(); $('#faqQuery').trigger('focus'); }
  $('#faqClear, #faqEmptyClear').on('click', clearSearch);
  $('#faqQuery').on('keydown', function (e) { if (e.key === 'Escape' && this.value) { e.preventDefault(); clearSearch(); } });
  if (TC.qs('q')) { $('#faqQuery').val(String(TC.qs('q')).slice(0, 60)); runSearch(); }

  /* ========== Contact details from config ========== */
  TC.ready.then(function () {
    $('.tc_phone').attr('href', TC.config.phoneHref).find('span').text('Call ' + TC.config.phone);
    $('.tc_hours').text(TC.config.hours);
  });
});
