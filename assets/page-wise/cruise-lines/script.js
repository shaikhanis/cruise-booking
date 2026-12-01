/* ========== Cruise Lines & Ships page ========== */
$(function () {
  /* Editorial copy per line (highlights + who it suits best) */
  var EXTRA = {
    'azure-horizon': { best: 'Couples & multi-generation families', highlights: ['Balcony cabins on most decks', 'Award-winning main dining and speciality restaurants', 'Port-intensive itineraries with longer stays ashore'] },
    'grand-meridian': { best: 'Luxury seekers & honeymooners', highlights: ['All-suite ships with butler service', 'Fine dining included on every sailing', 'Smaller ports that big ships cannot reach'] },
    'lumina-seaways': { best: 'First-time cruisers & friends groups', highlights: ['Broadway-style shows and live music every night', 'Water parks, rock-climbing and sports courts', 'Great-value fares for every budget'] },
    'nordic-star': { best: 'Nature lovers & adventurers', highlights: ['Naturalist guides and onboard lectures', 'Zodiac landings in remote bays', 'Polar-class comfort for under 300 guests'] },
    'coral-crown': { best: 'Families with children', highlights: ['Kids clubs by age group and splash zones', 'Indian-friendly vegetarian and Jain menus', 'Connecting and family cabins for up to 4'] },
    'pearl-orient': { best: 'Short getaways from India & Singapore', highlights: ['Warm, Asian-style hospitality', 'Pan-Asian and Indian cuisine on board', '3–5 night sailings ideal for long weekends'] }
  };
  var fmtNum = new Intl.NumberFormat('en-IN');

  TC.ready.then(function (d) {
    /* ========== Jump nav ========== */
    $('#lineJump').html(d.cruiseLines.map(function (l) {
      return '<li><a href="#' + l.id + '">' + TC.esc(l.short) + '</a></li>';
    }).join('') + '<li><a href="#compare">Compare</a></li>');

    /* ========== Ship card ========== */
    function shipCard(s) {
      var amen = (s.amenities || []).map(function (a) { return d.byId.amenities[a]; }).filter(Boolean);
      var sailings = d.cruises.filter(function (c) { return c.shipId === s.id; }).length;
      return '<div class="col-12 col-md-6"><article class="ship_card" aria-labelledby="s-' + s.id + '">' +
        '<div class="sc_media"><img src="' + TC.img(s.image) + '" alt="' + TC.esc(s.name) + ' at sea" loading="lazy" width="800" height="500">' +
        '<span class="badge_tag gold sc_year">Launched ' + s.year + '</span></div>' +
        '<div class="sc_body"><h4 id="s-' + s.id + '">' + TC.esc(s.name) + '</h4>' +
        '<dl class="ship_specs">' +
        '<div><dt>Tonnage</dt><dd>' + fmtNum.format(s.tonnage) + ' GT</dd></div>' +
        '<div><dt>Guests</dt><dd>' + fmtNum.format(s.guests) + '</dd></div>' +
        '<div><dt>Crew</dt><dd>' + fmtNum.format(s.crew) + '</dd></div>' +
        '<div><dt>Decks</dt><dd>' + s.decks + '</dd></div>' +
        '<div><dt>Length</dt><dd>' + s.lengthM + ' m</dd></div>' +
        '<div><dt>Sailings</dt><dd>' + sailings + '</dd></div>' +
        '</dl>' +
        '<ul class="amen_list" aria-label="Onboard amenities">' + amen.map(function (a) {
          return '<li>' + TC.icon(a.icon + '-primary', 'ic_sm') + TC.esc(a.name) + '</li>';
        }).join('') + '</ul>' +
        '<a class="btn btn_outline btn_sm mt-auto align-self-start" href="' + TC.url('search-result', { ship: s.id }) + '">View sailings<span class="visually-hidden"> on ' + TC.esc(s.name) + '</span>' + TC.icon('arrow-right-primary', 'ic_sm') + '</a>' +
        '</div></article></div>';
    }

    /* ========== Line sections ========== */
    var html = d.cruiseLines.map(function (l, i) {
      var ex = EXTRA[l.id] || { best: 'All travellers', highlights: [] };
      var ships = l.ships.map(function (id) { return d.byId.ships[id]; }).filter(Boolean);
      var cruises = d.cruises.filter(function (c) { return c.lineId === l.id; });
      var from = cruises.length ? Math.min.apply(null, cruises.map(function (c) { return c.priceFrom; })) : 0;
      return '<section class="line_section ' + (i % 2 ? 'bg_soft' : '') + '" id="' + l.id + '" aria-labelledby="h-' + l.id + '" style="--line-color:' + TC.esc(l.color) + '">' +
        '<div class="container"><div class="row g-4 g-xl-5">' +
        '<div class="col-12 col-lg-5"><div class="line_intro">' +
        '<img class="line_logo_lg" src="' + TC.img(l.logo) + '" alt="' + TC.esc(l.name) + ' logo" loading="lazy" width="320" height="120">' +
        '<div class="line_tags"><span class="badge_tag soft">' + TC.icon('award-primary', 'ic_sm') + TC.esc(l.tier) + '</span><span class="badge_tag gold">Since ' + l.founded + '</span></div>' +
        '<h2 id="h-' + l.id + '">' + TC.esc(l.name) + '</h2>' +
        '<div class="line_rating">' + TC.stars(l.rating) + '<span class="text_muted">guest rating</span></div>' +
        '<p>' + TC.esc(l.description) + '</p>' +
        '<ul class="line_highlights">' + ex.highlights.map(function (h) { return '<li>' + TC.icon('check-circle-primary', 'ic_sm') + TC.esc(h) + '</li>'; }).join('') + '</ul>' +
        '<dl class="line_facts"><div><dt>Ships</dt><dd>' + ships.length + '</dd></div><div><dt>Cruises</dt><dd>' + cruises.length + '</dd></div><div><dt>From</dt><dd>' + (from ? TC.fmt.price(from) : '–') + '</dd></div></dl>' +
        '<p class="best_for">' + TC.icon('users-primary', 'ic_sm') + '<span><strong>Best for:</strong> ' + TC.esc(ex.best) + '</span></p>' +
        '<a class="btn btn_primary" href="' + TC.url('search-result', { line: l.id }) + '">View cruises<span class="visually-hidden"> by ' + TC.esc(l.name) + '</span>' + TC.icon('arrow-right-white', 'ic_sm') + '</a>' +
        '</div></div>' +
        '<div class="col-12 col-lg-7"><h3 class="ships_title">' + TC.icon('ship-primary') + 'The fleet <span class="text_muted">(' + ships.length + ' ship' + (ships.length === 1 ? '' : 's') + ')</span></h3>' +
        '<div class="row g-3 g-xl-4">' + ships.map(shipCard).join('') + '</div></div>' +
        '</div></div></section>';
    }).join('');
    $('#lineSections').attr('aria-busy', 'false').html(html);

    /* ========== Comparison table ========== */
    $('#compareBody').html(d.cruiseLines.map(function (l) {
      var ex = EXTRA[l.id] || { best: 'All travellers' };
      return '<tr><th scope="row"><a href="#' + l.id + '" class="cmp_line"><img src="' + TC.img(l.logo) + '" alt="" width="80" height="30" loading="lazy">' + TC.esc(l.name) + '</a></th>' +
        '<td><span class="badge_tag soft">' + TC.esc(l.tier) + '</span></td><td>' + l.founded + '</td><td>' + l.ships.length + '</td>' +
        '<td>' + TC.stars(l.rating) + '</td><td>' + TC.esc(ex.best) + '</td>' +
        '<td><a class="btn btn_outline btn_sm" href="' + TC.url('search-result', { line: l.id }) + '">Cruises<span class="visually-hidden"> by ' + TC.esc(l.name) + '</span></a></td></tr>';
    }).join(''));

    /* ========== Active state for jump nav ========== */
    var $links = $('#lineJump a');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          $links.removeAttr('aria-current').removeClass('active');
          var $a = $links.filter('[href="#' + en.target.id + '"]').addClass('active').attr('aria-current', 'true');
          var list = document.getElementById('lineJump');
          if ($a[0] && list.scrollWidth > list.clientWidth) list.scrollTo({ left: $a[0].offsetLeft - 16, behavior: 'smooth' });
        });
      }, { rootMargin: '-45% 0px -50% 0px' });
      $('.line_section, #compare').each(function () { io.observe(this); });
    }

    // Header links use #lineId – scroll once sections exist
    if (window.location.hash) {
      var el = document.getElementById(window.location.hash.slice(1));
      if (el) setTimeout(function () { el.scrollIntoView(); }, 50);
    }
  });
});
