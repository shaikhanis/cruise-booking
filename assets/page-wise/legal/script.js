/* =====================================================================
   Legal pages (shared) – builds the table of contents from section
   headings, scroll-spy highlighting, mobile TOC toggle, contact details
   from TC.config, print button.
   ===================================================================== */
$(function () {
  'use strict';
  var $sections = $('.legal_content > section[id]');
  var $list = $('.toc_list');

  /* ========== TOC ========== */
  $list.html($sections.map(function () {
    return '<li><a href="#' + this.id + '">' + TC.esc($(this).children('h2').text()) + '</a></li>';
  }).get().join(''));
  var $links = $list.find('a');

  function isDesktop() { return window.matchMedia('(min-width: 992px)').matches; }
  $('.toc_toggle').on('click', function () {
    var open = $(this).attr('aria-expanded') !== 'true';
    $(this).attr('aria-expanded', String(open));
    $('#tocNav').toggleClass('open', open);
  });
  $links.on('click', function () {
    var id = $(this).attr('href').slice(1);
    if (!isDesktop()) { $('.toc_toggle').attr('aria-expanded', 'false'); $('#tocNav').removeClass('open'); }
    setActive(id);
    // Move focus to the target heading for keyboard and screen-reader users
    setTimeout(function () { $('#' + id + '-h').attr('tabindex', '-1').trigger('focus'); }, 350);
  });

  /* ========== Scroll-spy ========== */
  function setActive(id) {
    $links.removeClass('active').removeAttr('aria-current');
    $links.filter('[href="#' + id + '"]').addClass('active').attr('aria-current', 'true');
  }
  if ('IntersectionObserver' in window && $sections.length) {
    var visible = {};
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { visible[e.target.id] = e.isIntersecting; });
      var first = $sections.filter(function () { return visible[this.id]; }).first();
      if (first.length) setActive(first.attr('id'));
    }, { rootMargin: '-120px 0px -55% 0px', threshold: 0 });
    $sections.each(function () { io.observe(this); });
  }
  setActive((location.hash || '').slice(1) || ($sections.first().attr('id') || ''));

  /* ========== Contact details & print ========== */
  TC.ready.then(function () {
    $('[data-tc="email"]').attr('href', 'mailto:' + TC.config.email).text(TC.config.email);
    $('[data-tc="phone"]').attr('href', TC.config.phoneHref).text(TC.config.phone);
  });
  $('[data-print]').on('click', function () { window.print(); });
});
