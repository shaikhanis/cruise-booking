/* ========== Destinations & Themes page ========== */
$(function () {
  $('#destGrid').html(TC.skeletonCards(4, 'col-12 col-sm-6 col-xl-3'));

  /* Seasonality per destination: b = peak months, g = shoulder months (1–12) */
  var SEASONS = {
    'caribbean': { b: [12, 1, 2, 3, 4], g: [11, 5], text: 'December to April, for dry, sunny days away from the hurricane season.' },
    'mediterranean': { b: [5, 6, 9], g: [4, 7, 8, 10], text: 'May, June and September – warm seas with fewer crowds than mid-summer.' },
    'alaska': { b: [6, 7, 8], g: [5, 9], text: 'June to August, for long daylight hours, active glaciers and whale sightings.' },
    'norwegian-fjords': { b: [6, 7, 8], g: [5, 9], text: 'June to August, when waterfalls are in full flow under the midnight sun.' },
    'southeast-asia': { b: [12, 1, 2, 3, 4], g: [5, 6, 7, 8, 11], text: 'December to April for calm seas; short Singapore sailings run all year.' },
    'arabian-gulf': { b: [11, 12, 1, 2, 3], g: [10, 4], text: 'November to March – pleasant winter sunshine, perfect for Diwali and New Year breaks.' },
    'australia-new-zealand': { b: [12, 1, 2], g: [11, 3], text: 'December to February, in the southern summer, with mild autumn sailings in March.' },
    'indian-coast': { b: [11, 12, 1, 2], g: [10, 3], text: 'November to February, after the monsoon, when the coast is green and breezy.' }
  };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  TC.ready.then(function (d) {
    /* ========== Stats per destination (computed from cruises) ========== */
    var stats = {};
    d.destinations.forEach(function (x) {
      var list = d.cruises.filter(function (c) { return c.destinationId === x.id; });
      stats[x.id] = {
        count: list.length,
        from: list.length ? Math.min.apply(null, list.map(function (c) { return c.priceFrom; })) : x.fromPrice,
        lines: list.map(function (c) { return c.lineId; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).length
      };
    });

    /* ========== Region tabs ========== */
    var order = ['All', 'Europe', 'Americas', 'Asia', 'Middle East', 'Oceania', 'India'];
    var present = d.destinations.map(function (x) { return x.region; });
    var regions = order.filter(function (r) { return r === 'All' || present.indexOf(r) > -1; });
    $('#regionTabs').html(regions.map(function (r, i) {
      return '<button type="button" role="tab" id="tab-' + i + '" aria-controls="regionPanel" aria-selected="' + (i === 0) + '" tabindex="' + (i === 0 ? 0 : -1) + '" data-region="' + TC.esc(r) + '">' + TC.esc(r === 'All' ? 'All regions' : r) + '</button>';
    }).join(''));

    function destCard(x) {
      var s = stats[x.id], season = SEASONS[x.id] || { text: 'Sailings are available through the year.' };
      return '<div class="col-12 col-sm-6 col-xl-3 dest_col" data-region="' + TC.esc(x.region) + '">' +
        '<article class="dest_tile" aria-labelledby="d-' + x.id + '">' +
        '<div class="dt_media"><img src="' + TC.img(x.image) + '" alt="" loading="lazy" width="800" height="560">' +
        '<span class="badge_tag soft dt_region">' + TC.icon('globe-primary', 'ic_sm') + TC.esc(x.region) + '</span>' +
        '<div class="dt_title"><h3 id="d-' + x.id + '">' + TC.esc(x.name) + '</h3><p>' + TC.esc(x.tagline) + '</p></div></div>' +
        '<div class="dt_body">' +
        '<dl class="dt_stats"><div><dt>Cruises</dt><dd>' + s.count + '</dd></div><div><dt>Cruise lines</dt><dd>' + s.lines + '</dd></div><div><dt>From</dt><dd>' + TC.fmt.price(s.from) + '</dd></div></dl>' +
        '<p class="dt_season">' + TC.icon('sun-primary', 'ic_sm') + '<span><strong>Best time:</strong> ' + TC.esc(season.text) + '</span></p>' +
        '<a class="btn btn_primary btn_block mt-auto" href="' + TC.url('search-result', { destination: x.id }) + '">Explore cruises<span class="visually-hidden"> in ' + TC.esc(x.name) + '</span>' + TC.icon('arrow-right-white', 'ic_sm') + '</a>' +
        '</div></article></div>';
    }
    $('#destGrid').attr('aria-busy', 'false').html(d.destinations.map(destCard).join(''));

    function selectRegion($tab, focus) {
      var r = $tab.data('region');
      $('#regionTabs [role=tab]').attr({ 'aria-selected': 'false', tabindex: -1 });
      $tab.attr({ 'aria-selected': 'true', tabindex: 0 });
      if (focus) $tab.trigger('focus');
      $('#regionPanel').attr('aria-labelledby', $tab.attr('id'));
      var n = 0;
      $('#destGrid .dest_col').each(function () { var show = r === 'All' || $(this).data('region') === r; $(this).prop('hidden', !show); if (show) n++; });
      $('#destCount').text(n + ' destination' + (n === 1 ? '' : 's') + (r === 'All' ? '' : ' in ' + r));
    }
    var $tabs = $('#regionTabs [role=tab]');
    $tabs.on('click', function () { selectRegion($(this)); });
    $('#regionTabs').on('keydown', '[role=tab]', function (e) {
      var i = $tabs.index(this), n = $tabs.length, j = null;
      if (e.key === 'ArrowRight') j = (i + 1) % n;
      else if (e.key === 'ArrowLeft') j = (i - 1 + n) % n;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = n - 1;
      if (j === null) return;
      e.preventDefault(); selectRegion($tabs.eq(j), true);
    });
    selectRegion($tabs.eq(0));

    /* ========== Themes ========== */
    $('#themeGrid').attr('aria-busy', 'false').html(d.themes.map(function (t) {
      var n = d.cruises.filter(function (c) { return c.themes.indexOf(t.id) > -1; }).length;
      return '<li><a class="theme_tile" href="' + TC.url('search-result', { theme: t.id }) + '">' +
        '<span class="t_icon">' + TC.icon(t.icon + '-gold', 'ic_lg') + '</span>' +
        '<span class="t_text"><strong>' + TC.esc(t.name) + '</strong><span class="d">' + TC.esc(t.description) + '</span>' +
        '<span class="t_count">' + n + ' cruise' + (n === 1 ? '' : 's') + ' ' + TC.icon('arrow-right-primary', 'ic_sm') + '</span></span></a></li>';
    }).join(''));

    /* ========== Season table ========== */
    $('#seasonHead').html('<tr><th scope="col" class="dest_th">Destination</th>' + MONTHS.map(function (m, i) {
      return '<th scope="col"><abbr title="' + MONTHS_FULL[i] + '">' + m + '</abbr></th>';
    }).join('') + '</tr>');
    $('#seasonBody').html(d.destinations.map(function (x) {
      var s = SEASONS[x.id] || { b: [], g: [] };
      return '<tr><th scope="row" class="dest_th"><a href="' + TC.url('search-result', { destination: x.id }) + '">' + TC.esc(x.name) + '</a></th>' +
        MONTHS.map(function (m, i) {
          var k = s.b.indexOf(i + 1) > -1 ? 'best' : (s.g.indexOf(i + 1) > -1 ? 'good' : 'off');
          var label = k === 'best' ? 'Peak season' : (k === 'good' ? 'Shoulder season' : 'Few sailings');
          return '<td class="s_' + k + '"><span class="cell" aria-hidden="true"></span><span class="visually-hidden">' + label + '</span></td>';
        }).join('') + '</tr>';
    }).join(''));

    // Deep-link to #themes / #bestTime after content renders
    if (window.location.hash) {
      var el = document.getElementById(window.location.hash.slice(1));
      if (el) setTimeout(function () { el.scrollIntoView(); }, 50);
    }
  });
});
