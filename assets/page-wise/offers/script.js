/* ========== Offers page ========== */
$(function () {
  $('#offerGrid').html(TC.skeletonCards(3, 'col-12 col-md-6 col-xl-4'));
  $('#dealGrid').html(TC.skeletonCards(3));

  /* ========== Clipboard helper (with execCommand fallback) ========== */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  TC.ready.then(function (d) {
    /* ========== Offer cards ========== */
    function offerKind(o) {
      if (/^theme=/.test(o.filter || '')) return 'theme';
      return o.type === 'percent' ? 'percent' : 'flat';
    }
    function offerCard(o) {
      var headline = o.type === 'percent' ? o.value + '% OFF' : TC.fmt.price(o.value) + ' OFF';
      var href = TC.url('search-result') + (o.filter ? '?' + o.filter : '');
      var theme = /^theme=/.test(o.filter || '') ? d.byId.themes[o.filter.split('=')[1]] : null;
      return '<div class="col-12 col-md-6 col-xl-4 offer_col" data-type="' + o.type + '" data-theme="' + (theme ? 1 : 0) + '">' +
        '<article class="offer_tile" aria-labelledby="of-' + TC.esc(o.id) + '">' +
        '<div class="ot_media"><img src="' + TC.img(o.image) + '" alt="" loading="lazy" width="800" height="450">' +
        '<span class="ot_value">' + TC.esc(headline) + '</span>' +
        (theme ? '<span class="badge_tag soft ot_theme">' + TC.icon(theme.icon + '-primary', 'ic_sm') + TC.esc(theme.name) + '</span>' : '') +
        '</div>' +
        '<div class="ot_body">' +
        '<h3 id="of-' + TC.esc(o.id) + '">' + TC.esc(o.title) + '</h3>' +
        '<p>' + TC.esc(o.description) + '</p>' +
        '<dl class="ot_meta">' +
        '<div><dt>' + TC.icon('calendar-primary', 'ic_sm') + 'Valid till</dt><dd>' + TC.fmt.date(o.validTill) + '</dd></div>' +
        '<div><dt>' + TC.icon('rupee-primary', 'ic_sm') + 'Min. fare</dt><dd>' + TC.fmt.price(o.minFare) + '</dd></div>' +
        (o.type === 'percent' ? '<div><dt>' + TC.icon('tag-primary', 'ic_sm') + 'Max. saving</dt><dd>' + TC.fmt.price(o.maxDiscount) + '</dd></div>' : '') +
        '</dl>' +
        '<div class="ot_code"><span class="coupon_code"><span class="visually-hidden">Coupon code </span>' + TC.esc(o.code) + '</span>' +
        '<button type="button" class="btn btn_light btn_sm btn_copy" data-code="' + TC.esc(o.code) + '">' + TC.icon('check-primary', 'ic_sm d-none ic_done') + TC.icon('ticket-primary', 'ic_sm ic_copy') + '<span class="lbl">Copy code</span><span class="visually-hidden"> ' + TC.esc(o.code) + '</span></button></div>' +
        '<a class="btn btn_primary btn_block mt-auto" href="' + href + '">View eligible cruises<span class="visually-hidden"> for ' + TC.esc(o.title) + '</span>' + TC.icon('arrow-right-white', 'ic_sm') + '</a>' +
        '</div></article></div>';
    }
    $('#offerGrid').attr('aria-busy', 'false').html(d.offers.map(offerCard).join('') +
      '<div class="col-12 offer_empty" hidden><div class="empty_state"><h3>No offers in this category</h3><p>Try another filter to see more savings.</p><button type="button" class="btn btn_outline" data-reset>Show all offers</button></div></div>');

    function applyFilter(f) {
      var n = 0;
      $('#offerGrid .offer_col').each(function () {
        var $c = $(this), show = f === 'all' || (f === 'theme' ? $c.data('theme') === 1 : $c.data('type') === f);
        $c.prop('hidden', !show); if (show) n++;
      });
      $('#offerGrid .offer_empty').prop('hidden', n > 0);
      $('#offerCount').text('Showing ' + n + ' of ' + d.offers.length + ' offers');
      $('.filter_chip').each(function () { $(this).attr('aria-pressed', String($(this).data('filter') === f)); });
    }
    $('.filter_chip').on('click', function () { applyFilter($(this).data('filter')); });
    $('#offerGrid').on('click', '[data-reset]', function () { applyFilter('all'); $('.filter_chip').first().trigger('focus'); });
    applyFilter('all');

    /* ========== Copy coupon ========== */
    $('#offerGrid').on('click', '.btn_copy', function () {
      var $b = $(this), code = String($b.data('code'));
      copyText(code).then(function (ok) {
        if (ok) {
          TC.toast('Coupon ' + code + ' copied – apply it at checkout.', 'success');
          $b.addClass('copied').find('.lbl').text('Copied');
          $b.find('.ic_done').removeClass('d-none'); $b.find('.ic_copy').addClass('d-none');
          setTimeout(function () {
            $b.removeClass('copied').find('.lbl').text('Copy code');
            $b.find('.ic_done').addClass('d-none'); $b.find('.ic_copy').removeClass('d-none');
          }, 2500);
        } else {
          TC.toast('Could not copy automatically. Your code is ' + code + '.', 'error');
        }
      });
    });

    /* ========== Deals of the week ========== */
    var deals = d.cruises.filter(function (c) { return c.discountPercent >= 10; })
      .sort(function (a, b) { return (b.discountPercent - a.discountPercent) || (b.rating - a.rating); }).slice(0, 6);
    $('#dealGrid').attr('aria-busy', 'false').html(deals.length ? deals.map(function (c) {
      return '<div class="col-12 col-sm-6 col-lg-4">' + TC.cruiseCard(c, d) + '</div>';
    }).join('') : '<div class="col-12"><div class="empty_state"><h3>New deals are on the way</h3><p>Check back soon or browse all cruises.</p><a class="btn btn_primary" href="' + TC.url('search-result') + '">Browse cruises</a></div></div>');
  });
});
