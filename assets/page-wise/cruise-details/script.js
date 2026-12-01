/* ========== Cruise Details page ========== */
$(function () {
  'use strict';

  var SECTIONS = [
    ['overview', 'Overview'], ['itinerary', 'Itinerary'], ['route-map', 'Map'], ['ship', 'Ship'], ['cabins', 'Cabins'],
    ['deck-plan', 'Deck plan'], ['dining', 'Dining & entertainment'], ['inclusions', 'Inclusions'], ['policies', 'Policies'], ['reviews', 'Reviews']
  ];
  var ONBOARD = [
    ['dining', 'Main dining room', 'Multi-course dinners with vegetarian, Jain and Indian menus on request.'],
    ['theatre', 'Theatre & shows', 'Broadway-style productions, live music and comedy every evening.'],
    ['pool', 'Pool deck', 'Pools, hot tubs and sun loungers with poolside bar service.'],
    ['spa', 'Spa & wellness', 'Massages, thermal suite and a fully equipped fitness centre.'],
    ['deck', 'Open-air promenade', 'Wraparound deck for sunrise walks and sail-away views.'],
    ['kids-club', 'Kids club', 'Supervised clubs for ages 3–17 with games and activities.']
  ];
  var DECK_LEGENDS = {
    'deck-05': [['Inside cabin', '#7FB3D5'], ['Ocean view cabin', '#5DADE2'], ['Crew & service areas', '#D5DBDB'], ['Lifts & stairs', '#AEB6BF']],
    'deck-08': [['Balcony cabin', '#76D7C4'], ['Ocean view cabin', '#5DADE2'], ['Crew & service areas', '#D5DBDB'], ['Lifts & stairs', '#AEB6BF']],
    'deck-10': [['Suite', '#E8C97A'], ['Balcony cabin', '#76D7C4'], ['Crew & service areas', '#D5DBDB'], ['Lifts & stairs', '#AEB6BF']],
    'deck-12': [['Pool', '#2EC4D6'], ['Spa', '#F5B7B1'], ['Buffet restaurant', '#E8C97A'], ['Open deck', '#F8FAFC']]
  };
  var TYPE_LABEL = { embark: 'Embarkation', disembark: 'Disembarkation', port: 'Port of call', sea: 'Day at sea', scenic: 'Scenic cruising' };
  var TODAY = TC.fmt.today(); // local date – toISOString() is UTC and lags IST by 5:30h
  /* UTC-safe date maths (global TC.fmt.addDays shifts a day back in timezones east of UTC) */
  function addDays(iso, n) { var p = iso.split('-'); var t = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n)); return t.toISOString().slice(0, 10); }

  var $root = $('#cdRoot');
  var pageLoader = document.getElementById('pdpLoading');
  var pageLoadStarted = Date.now();
  function hidePageLoader() {
    if (!pageLoader) return;
    window.setTimeout(function () {
      pageLoader.classList.add('is_done');
      window.setTimeout(function () { pageLoader.hidden = true; }, 280);
    }, Math.max(0, 320 - (Date.now() - pageLoadStarted)));
  }

  TC.ready.then(function (d) {
    var c = d.byId.cruises[(TC.qs('id') || '').toUpperCase()];
    if (!c) { renderNotFound(); return; }

    var ship = d.byId.ships[c.shipId], line = d.byId.lines[c.lineId], dest = d.byId.destinations[c.destinationId];
    var depPort = d.byId.ports[c.departurePortId];
    var dates = c.departureDates.filter(function (x) { return x >= TODAY; }).sort();
    if (!dates.length) { renderNotFound(); return; } // every sailing has departed – never offer a past date

    /* ---------- Booking state (URL → session store → defaults) ---------- */
    var stored = TC.booking.get();
    var same = stored && stored.cruiseId === c.id;
    var cheapest = c.cabins.filter(function (x) { return x.available > 0; }).sort(function (a, b) { return a.pricePerPerson - b.pricePerPerson; })[0];
    var bk = {
      date: TC.qs('date') || (same && stored.sailingDate) || dates[0],
      cabin: TC.qs('cabin') || (same && stored.cabinType) || (cheapest ? cheapest.type : ''),
      adults: parseInt(TC.qs('adults') || (same && stored.guests && stored.guests.adults) || 2, 10),
      children: parseInt(TC.qs('children') || (same && stored.guests && stored.guests.children) || 0, 10)
    };
    if (dates.indexOf(bk.date) < 0) bk.date = dates[0];
    var cabinBy = function (t) { return c.cabins.filter(function (x) { return x.type === t; })[0]; };
    if (!cabinBy(bk.cabin) || cabinBy(bk.cabin).available < 1) bk.cabin = cheapest ? cheapest.type : '';
    bk.adults = Math.min(4, Math.max(1, bk.adults || 2));
    bk.children = Math.min(3, Math.max(0, bk.children || 0));

    /* ---------- Meta ---------- */
    document.title = c.title + ' – ' + ship.name + ' | Thomas Cook Cruises';
    var desc = c.nights + '-night ' + dest.name + ' cruise on ' + ship.name + ' from ' + depPort.name + ', visiting ' + c.portsOfCall.slice(0, 4).join(', ') + '. Fares from ' + TC.fmt.price(c.priceFrom) + ' per person. Book with Thomas Cook.';
    $('meta[name="description"]').attr('content', desc);
    $('meta[property="og:title"]').attr('content', c.title + ' | Thomas Cook Cruises');
    $('meta[property="og:description"]').attr('content', desc);

    /* ---------- Helpers ---------- */
    function caption(path) {
      var p = path.split('/'), folder = p[0], name = (p[1] || '').replace('.svg', '');
      if (folder === 'ships') return ship.name + ' at sea';
      if (folder === 'destinations') return dest.name + ' – ' + dest.tagline;
      if (folder === 'cabins') { var cb = cabinBy(name); return (cb ? cb.name : 'Cabin') + ' interior'; }
      var ob = ONBOARD.filter(function (o) { return o[0] === name; })[0];
      return ob ? ob[1] + ' on board ' + ship.name : ship.name;
    }
    function sec(id, title, eyebrow, body, extraHead) {
      return '<section class="cd_sec" id="' + id + '" aria-labelledby="' + id + '-title">' +
        '<div class="cd_sec_head"><div>' + (eyebrow ? '<span class="eyebrow">' + eyebrow + '</span>' : '') + '<h2 id="' + id + '-title">' + title + '</h2></div>' + (extraHead || '') + '</div>' + body + '</section>';
    }
    function badges() {
      var b = '';
      if (c.discountPercent >= 5) b += '<span class="badge_tag deal">' + c.discountPercent + '% OFF</span>';
      if (c.tags.indexOf('bestseller') > -1) b += '<span class="badge_tag bestseller">Bestseller</span>';
      if (c.tags.indexOf('new') > -1) b += '<span class="badge_tag new">New</span>';
      c.themes.slice(0, 2).forEach(function (t) { if (d.byId.themes[t]) b += '<span class="badge_tag soft">' + TC.esc(d.byId.themes[t].name) + '</span>'; });
      return b;
    }

    /* ========== Head + gallery ========== */
    var imgs = c.images;
    var wished = TC.wishlist.has(c.id);
    var head = '<section class="cd_head" aria-labelledby="cdTitle"><div class="container">' +
      '<nav class="breadcrumb_nav dark" aria-label="Breadcrumb"><ol>' +
      '<li><a href="' + TC.url('') + '">Home</a></li>' +
      '<li><a href="' + TC.url('search-result') + '">Find a Cruise</a></li>' +
      '<li><a href="' + TC.url('search-result', { destination: dest.id }) + '">' + TC.esc(dest.name) + '</a></li>' +
      '<li aria-current="page">' + TC.esc(c.title) + '</li></ol></nav>' +
      '<div class="cd_title_row"><div class="cd_title_main">' +
      '<div class="cd_badges">' + badges() + '</div>' +
      '<h1 id="cdTitle">' + TC.esc(c.title) + '</h1>' +
      '<ul class="cd_meta">' +
      '<li><img class="cd_line_logo" src="' + TC.img(line.logo) + '" alt="" width="80" height="30">' + TC.esc(ship.name) + ' <span class="text_muted">by ' + TC.esc(line.name) + '</span></li>' +
      '<li>' + TC.icon('moon-primary') + TC.fmt.nights(c.nights) + '</li>' +
      '<li>' + TC.icon('anchor-primary') + 'Departs ' + TC.esc(depPort.name + ', ' + depPort.country) + '</li>' +
      '<li><a href="#reviews" class="cd_rating_link">' + TC.stars(c.rating, c.reviewsCount) + '</a></li>' +
      '</ul></div>' +
      '<div class="cd_actions">' +
      '<button type="button" class="icon_btn" id="shareBtn" aria-label="Share this cruise">' + TC.icon('share') + '</button>' +
      '<button type="button" class="icon_btn" data-wish="' + c.id + '" aria-pressed="' + wished + '" aria-label="' + (wished ? 'Remove from' : 'Add to') + ' wishlist: ' + TC.esc(c.title) + '"><img class="ic" src="' + TC.iconSrc(wished ? 'heart-fill' : 'heart') + '" alt="" aria-hidden="true" width="20" height="20"></button>' +
      '</div></div>' +
      '<div class="cd_gallery">' + imgs.slice(0, 5).map(function (src, i) {
        var more = (i === 4 && imgs.length > 5) ? '<span class="g_more" aria-hidden="true">+' + (imgs.length - 5) + ' photos</span>' : '';
        return '<button type="button" class="g_tile' + (i === 0 ? ' g_main' : '') + '" data-photo="' + i + '" aria-label="Open photo ' + (i + 1) + ' of ' + imgs.length + ': ' + TC.esc(caption(src)) + '">' +
          '<img src="' + TC.img(src) + '" alt="" width="800" height="500"' + (i ? ' loading="lazy"' : ' fetchpriority="high"') + '>' + more + '</button>';
      }).join('') +
      '<button type="button" class="btn btn_light btn_sm g_all" data-photo="0">' + TC.icon('grid', 'ic_sm') + 'View all ' + imgs.length + ' photos</button>' +
      '</div></div></section>';

    /* ========== Section nav ========== */
    var nav = '<nav class="cd_secnav" aria-label="Cruise sections"><div class="container"><ul class="scroll_x" id="secNavList">' +
      SECTIONS.map(function (s, i) { return '<li><a href="#' + s[0] + '"' + (i === 0 ? ' class="active" aria-current="location"' : '') + '>' + s[1] + '</a></li>'; }).join('') +
      '</ul></div></nav>';

    /* ========== Overview ========== */
    var quick = [
      ['calendar', 'Duration', TC.fmt.nights(c.nights) + ' / ' + (c.nights + 1) + ' days'],
      ['anchor', 'Departs from', depPort.name],
      ['map-pin', 'Ports of call', c.portsOfCall.length + ' ports'],
      ['ship', 'Ship', ship.name]
    ];
    var overview = sec('overview', 'Cruise overview', 'About this sailing',
      '<dl class="quick_facts">' + quick.map(function (q) { return '<div><dt>' + TC.icon(q[0] + '-primary') + q[1] + '</dt><dd>' + TC.esc(q[2]) + '</dd></div>'; }).join('') + '</dl>' +
      '<p class="cd_lead">' + TC.esc(c.overview) + '</p>' +
      '<h3 class="cd_h3">Highlights</h3><ul class="highlight_list">' + c.highlights.map(function (h) { return '<li>' + TC.icon('check-circle-primary') + '<span>' + TC.esc(h) + '</span></li>'; }).join('') + '</ul>' +
      '<p class="cd_route_line">' + TC.icon('map-pin-primary', 'ic_sm') + '<span><strong>Route:</strong> ' + TC.esc([depPort.name].concat(c.portsOfCall).join(' → ')) + '</span></p>');

    /* ========== Itinerary ========== */
    var itinerary = sec('itinerary', 'Day-wise itinerary', 'Your voyage',
      '<p class="text_muted small mb-3" id="itinDates"></p>' +
      '<ol class="itin_list">' + c.itinerary.map(function (it, i) {
        var times = [];
        if (it.arrive) times.push('Arrive ' + it.arrive);
        if (it.depart) times.push('Depart ' + it.depart);
        var place = it.port + (it.country ? ', ' + it.country : '');
        return '<li class="itin_day type_' + it.type + '">' +
          '<div class="it_marker" aria-hidden="true"><span>Day</span><strong>' + it.day + '</strong></div>' +
          '<div class="it_card"><h3 class="it_head"><button type="button" class="it_toggle" aria-expanded="true" aria-controls="it-' + i + '">' +
          '<span class="it_title"><span class="visually-hidden">Day ' + it.day + ': </span>' + TC.esc(place) + '</span>' +
          '<span class="it_sub"><span class="it_date" data-day="' + (it.day - 1) + '"></span>' + (times.length ? '<span>' + TC.esc(times.join(' · ')) + '</span>' : '') + '</span>' +
          '<img class="chev" src="' + TC.iconSrc('chevron-down') + '" alt="" aria-hidden="true" width="16" height="16"></button></h3>' +
          '<div class="it_body" id="it-' + i + '"><span class="badge_tag ' + (it.type === 'sea' ? 'soft' : it.type === 'scenic' ? 'gold' : it.type === 'port' ? 'success' : 'warning') + '">' + TYPE_LABEL[it.type] + '</span><p>' + TC.esc(it.description) + '</p></div></div></li>';
      }).join('') + '</ol>',
      '<button type="button" class="btn_link it_all" id="itinAll" aria-expanded="true">Collapse all days</button>');

    /* ========== Route map ========== */
    var stops = c.itinerary.filter(function (it) { return it.portId && d.byId.ports[it.portId]; });
    var uniq = [];
    stops.forEach(function (it) { if (!uniq.some(function (u) { return u.id === it.portId; })) uniq.push($.extend({ days: [] }, d.byId.ports[it.portId])); });
    stops.forEach(function (it) { uniq.filter(function (u) { return u.id === it.portId; })[0].days.push(it.day); });
    var pts = stops.map(function (it) { var p = d.byId.ports[it.portId]; return p.x + ',' + p.y; }).join(' ');
    var svg = '<svg class="route_svg" viewBox="0 0 800 500" role="img" aria-labelledby="mapSvgTitle" focusable="false"><title id="mapSvgTitle">Route: ' + TC.esc(uniq.map(function (u) { return u.name; }).join(', ')) + '</title>' +
      '<polyline class="route_line_bg" points="' + pts + '"/><polyline class="route_line" points="' + pts + '"/>' +
      uniq.map(function (u, i) {
        var right = u.x > 620, anchor = right ? 'end' : 'start', tx = right ? u.x - 22 : u.x + 22;
        return '<g class="route_stop' + (i === 0 ? ' is_start' : '') + '"><circle cx="' + u.x + '" cy="' + u.y + '" r="15"/><text class="num" x="' + u.x + '" y="' + u.y + '" text-anchor="middle" dominant-baseline="central">' + (i + 1) + '</text>' +
          '<text class="lbl" x="' + tx + '" y="' + (u.y + 6) + '" text-anchor="' + anchor + '">' + TC.esc(u.name) + '</text></g>';
      }).join('') + '</svg>';
    var map = sec('route-map', 'Route map', 'Ports of call',
      '<div class="map_wrap"><figure class="route_map"><img src="' + TC.img(dest.map) + '" alt="" width="800" height="500" loading="lazy">' + svg +
      '<figcaption class="visually-hidden">Map of the ' + TC.esc(dest.name) + ' region showing the cruise route. The ports are listed below.</figcaption></figure>' +
      '<ol class="port_list">' + uniq.map(function (u, i) {
        return '<li><span class="pl_num" aria-hidden="true">' + (i + 1) + '</span><span><strong>' + TC.esc(u.name) + '</strong><span class="d-block small text_muted">' + TC.esc(u.country) + ' · Day ' + u.days.join(' & ') + '</span></span></li>';
      }).join('') + '</ol></div>');

    /* ========== Ship ========== */
    var stats = [['Year built', ship.year], ['Gross tonnage', ship.tonnage.toLocaleString('en-IN') + ' GT'], ['Guests', ship.guests.toLocaleString('en-IN')], ['Crew', ship.crew.toLocaleString('en-IN')], ['Decks', ship.decks], ['Length', ship.lengthM + ' m']];
    var shipSec = sec('ship', TC.esc(ship.name), 'The ship',
      '<div class="ship_grid"><figure class="ship_img"><img src="' + TC.img(ship.image) + '" alt="' + TC.esc(ship.name) + ' cruise ship" width="800" height="500" loading="lazy"><figcaption>' + TC.esc(line.name) + ' · ' + TC.esc(line.tier) + ' fleet</figcaption></figure>' +
      '<dl class="ship_stats">' + stats.map(function (s) { return '<div><dt>' + s[0] + '</dt><dd>' + TC.esc(s[1]) + '</dd></div>'; }).join('') + '</dl></div>' +
      '<h3 class="cd_h3">Onboard amenities</h3><ul class="amenity_list">' + c.amenities.map(function (a) {
        var am = d.byId.amenities[a]; if (!am) return '';
        return '<li><span class="am_icon">' + TC.icon(am.icon + '-primary') + '</span>' + TC.esc(am.name) + '</li>';
      }).join('') + '</ul>' +
      '<a class="btn btn_outline btn_sm mt-3" href="' + TC.url('cruise-lines') + '#' + line.id + '">More about ' + TC.esc(line.name) + TC.icon('arrow-right-primary', 'ic_sm') + '</a>');

    /* ========== Cabins ========== */
    function avail(cb) {
      if (cb.available < 1) return '<span class="badge_tag danger">Sold out</span>';
      if (cb.available <= 5) return '<span class="badge_tag warning">Only ' + cb.available + ' left</span>';
      return '<span class="badge_tag success">Available</span>';
    }
    function selBtn(cb) {
      return cb.available < 1
        ? '<button type="button" class="btn btn_sm btn_light" disabled>Sold out</button>'
        : '<button type="button" class="btn btn_sm btn_outline cabin_sel" data-cabin="' + cb.type + '" aria-pressed="false" aria-label="Select ' + TC.esc(cb.name) + '">Select</button>';
    }
    var cabins = sec('cabins', 'Cabin types & fares', 'Choose your stateroom',
      '<div class="table-responsive d-none d-md-block"><table class="cabin_table"><caption class="visually-hidden">Cabin categories, size, occupancy, availability and fare per person</caption>' +
      '<thead><tr><th scope="col">Cabin</th><th scope="col">Size</th><th scope="col">Max guests</th><th scope="col">Availability</th><th scope="col">Fare per person</th><th scope="col"><span class="visually-hidden">Action</span></th></tr></thead><tbody>' +
      c.cabins.map(function (cb) {
        return '<tr class="' + (cb.available < 1 ? 'is_soldout' : '') + '" data-row="' + cb.type + '"><th scope="row"><div class="ct_cabin"><img src="' + TC.img(cb.image) + '" alt="" width="96" height="64" loading="lazy"><div><strong>' + TC.esc(cb.name) + '</strong><span>' + TC.esc(cb.description) + '</span></div></div></th>' +
          '<td>' + cb.sizeSqm + ' m²</td><td>' + cb.maxOccupancy + '</td><td>' + avail(cb) + '</td><td class="ct_price">' + TC.fmt.price(cb.pricePerPerson) + '</td><td>' + selBtn(cb) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<ul class="cabin_cards d-md-none">' + c.cabins.map(function (cb) {
        return '<li class="cabin_card' + (cb.available < 1 ? ' is_soldout' : '') + '" data-row="' + cb.type + '"><img src="' + TC.img(cb.image) + '" alt="" width="800" height="500" loading="lazy">' +
          '<div class="cc_body"><div class="d-flex justify-content-between align-items-start gap-2"><h3>' + TC.esc(cb.name) + '</h3>' + avail(cb) + '</div><p>' + TC.esc(cb.description) + '</p>' +
          '<ul class="cc_facts"><li>' + TC.icon('map', 'ic_sm') + cb.sizeSqm + ' m²</li><li>' + TC.icon('users', 'ic_sm') + 'Up to ' + cb.maxOccupancy + ' guests</li></ul>' +
          '<div class="cc_foot"><div class="price_block"><span class="from">Per person</span><span class="price">' + TC.fmt.price(cb.pricePerPerson) + '</span></div>' + selBtn(cb) + '</div></div></li>';
      }).join('') + '</ul>' +
      '<p class="form_hint mt-2">Fares are per person on twin sharing. Children (2–11 years) pay 50% of the adult fare. Port charges and GST are added at checkout.</p>');

    /* ========== Deck plans ========== */
    var decks = (ship.deckPlans || []);
    var deckSec = sec('deck-plan', 'Deck plans', 'Find your way around',
      '<div class="tc_tabs" role="tablist" aria-label="Decks">' + decks.map(function (p, i) {
        var key = p.split('/').pop().replace('.svg', ''), num = +key.replace('deck-', '');
        return '<button type="button" role="tab" id="dtab-' + i + '" aria-controls="dpanel-' + i + '" aria-selected="' + (i === 0) + '" tabindex="' + (i === 0 ? 0 : -1) + '">Deck ' + num + '</button>';
      }).join('') + '</div>' +
      decks.map(function (p, i) {
        var key = p.split('/').pop().replace('.svg', ''), num = +key.replace('deck-', '');
        return '<div class="deck_panel" role="tabpanel" id="dpanel-' + i + '" aria-labelledby="dtab-' + i + '" tabindex="0"' + (i ? ' hidden' : '') + '>' +
          '<div class="deck_img scroll_x"><img src="' + TC.img(p) + '" alt="Deck ' + num + ' plan of ' + TC.esc(ship.name) + '" width="1000" height="300" loading="lazy"></div>' +
          '<ul class="deck_legend" aria-label="Legend">' + (DECK_LEGENDS[key] || []).map(function (l) { return '<li><span class="sw" style="background:' + l[1] + '" aria-hidden="true"></span>' + l[0] + '</li>'; }).join('') + '</ul></div>';
      }).join('') + '<p class="form_hint mb-0">Deck plans are indicative. Exact cabin numbers are assigned by the cruise line at confirmation. Bow (forward) is on the right.</p>');

    /* ========== Dining & entertainment ========== */
    var dining = sec('dining', 'Dining & entertainment', 'Life on board',
      '<ul class="onboard_grid">' + ONBOARD.map(function (o) {
        return '<li><figure><img src="' + TC.img('onboard/' + o[0] + '.svg') + '" alt="" width="800" height="560" loading="lazy"><figcaption><strong>' + o[1] + '</strong><span>' + o[2] + '</span></figcaption></figure></li>';
      }).join('') + '</ul>');

    /* ========== Inclusions ========== */
    var inc = sec('inclusions', 'What\'s included', 'Fare details',
      '<div class="inc_grid"><div class="inc_col"><h3 class="cd_h3">' + TC.icon('check-circle-primary') + 'Included</h3><ul class="inc_list yes">' +
      d.common.inclusions.map(function (x) { return '<li>' + TC.icon('check', 'ic_sm', 'Included:') + '<span>' + TC.esc(x) + '</span></li>'; }).join('') + '</ul></div>' +
      '<div class="inc_col"><h3 class="cd_h3">' + TC.icon('info-primary') + 'Not included</h3><ul class="inc_list no">' +
      d.common.exclusions.map(function (x) { return '<li>' + TC.icon('x', 'ic_sm', 'Not included:') + '<span>' + TC.esc(x) + '</span></li>'; }).join('') + '</ul></div></div>');

    /* ========== Policies ========== */
    var pol = d.common.policies;
    var polItems = [['cancellation', 'Cancellation policy', pol.cancellation], ['payment', 'Payment terms', pol.payment], ['documents', 'Travel documents', pol.documents]];
    var policies = sec('policies', 'Policies', 'Good to know',
      '<div class="accordion faq_section" id="policyAcc">' + polItems.map(function (p, i) {
        return '<div class="accordion-item"><h3 class="accordion-header" id="ph-' + p[0] + '"><button class="accordion-button' + (i ? ' collapsed' : '') + '" type="button" data-bs-toggle="collapse" data-bs-target="#pc-' + p[0] + '" aria-expanded="' + (i === 0) + '" aria-controls="pc-' + p[0] + '">' + p[1] + '</button></h3>' +
          '<div id="pc-' + p[0] + '" class="accordion-collapse collapse' + (i ? '' : ' show') + '" aria-labelledby="ph-' + p[0] + '" data-bs-parent="#policyAcc"><div class="accordion-body"><ul class="mb-0">' + p[2].map(function (x) { return '<li>' + TC.esc(x) + '</li>'; }).join('') + '</ul></div></div></div>';
      }).join('') + '</div>');

    /* ========== Reviews ========== */
    var w = [1, 2, 3, 4, 5].map(function (k) { return Math.exp(-Math.pow(k - c.rating, 2) / 0.8); });
    var sum = w.reduce(function (a, b) { return a + b; }, 0);
    var pct = w.map(function (x) { return Math.round(x / sum * 100); });
    var reviews = sec('reviews', 'Guest reviews', 'Verified travellers',
      '<div class="rev_grid"><div class="rev_summary"><div class="rev_score"><strong>' + c.rating.toFixed(1) + '</strong><span>out of 5</span></div>' + TC.stars(c.rating) +
      '<p class="small text_muted mb-3">Based on ' + c.reviewsCount.toLocaleString('en-IN') + ' reviews</p>' +
      '<ul class="rev_bars">' + [5, 4, 3, 2, 1].map(function (k) {
        return '<li><span class="rb_lbl">' + k + ' star</span><span class="rb_bar" aria-hidden="true"><span style="width:' + pct[k - 1] + '%"></span></span><span class="rb_pct">' + pct[k - 1] + '%</span></li>';
      }).join('') + '</ul>' +
      '<button type="button" class="btn btn_outline btn_block mt-3" data-bs-toggle="modal" data-bs-target="#reviewModal">' + TC.icon('edit-primary', 'ic_sm') + 'Write a review</button></div>' +
      '<ul class="rev_list">' + d.reviews.map(function (r) {
        return '<li class="review_card"><div class="rc_head"><span class="avatar_chip" aria-hidden="true">' + TC.esc(r.name.charAt(0)) + '</span><div><strong>' + TC.esc(r.name) + '</strong><span>' + TC.esc(r.city) + ' · ' + TC.fmt.date(r.date) + '</span></div>' + TC.stars(r.rating) + '</div>' +
          '<h3>' + TC.esc(r.title) + '</h3><p>' + TC.esc(r.text) + '</p></li>';
      }).join('') + '</ul></div>');

    /* ========== Booking card ========== */
    var booking = '<div class="booking_wrap"><aside class="booking_card" id="bookingCard" aria-labelledby="bkTitle" tabindex="-1">' +
      '<div class="bk_head"><h2 id="bkTitle">Book this cruise</h2>' +
      '<div class="price_block"><span class="from">Starting from</span><span class="price" id="bkFrom">' + TC.fmt.price(c.priceFrom) + (c.originalPrice ? '<span class="strike">' + TC.fmt.price(c.originalPrice) + '</span>' : '') + '</span><span class="pp d-block">per person, twin sharing</span></div></div>' +
      '<form id="bookingForm" novalidate>' +
      '<div class="bk_calendar_backdrop" id="bkCalendarBackdrop" hidden></div>' +
      '<div class="form_group"><div class="float_field bk_date_field">' +
      '<input class="form-control" id="bkDate" type="text" readonly autocomplete="off" placeholder=" " aria-haspopup="dialog" aria-controls="bkCalendar" aria-expanded="false" required data-msg-required="Please choose a sailing date.">' +
      '<label class="form_label" for="bkDate">Sailing date</label>' +
      '<button class="bk_date_open" type="button" aria-label="Open sailing date calendar" aria-haspopup="dialog" aria-expanded="false" aria-controls="bkCalendar">' + TC.icon('calendar') + '</button>' +
      '<div class="bk_calendar" id="bkCalendar" role="dialog" aria-labelledby="bkCalendarTitle" hidden>' +
      '<div class="bk_calendar_head"><button class="icon_btn" id="bkCalendarPrev" type="button" aria-label="Previous month">' + TC.icon('chevron-left') + '</button>' +
      '<h3 id="bkCalendarTitle" aria-live="polite"></h3><button class="icon_btn" id="bkCalendarNext" type="button" aria-label="Next month">' + TC.icon('chevron-right') + '</button></div>' +
      '<div class="bk_calendar_week" role="row">' + ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(function (x) { return '<span role="columnheader">' + x + '</span>'; }).join('') + '</div>' +
      '<div class="bk_calendar_days" id="bkCalendarDays" role="grid" aria-labelledby="bkCalendarTitle"></div>' +
      '<p class="bk_calendar_note">Only available sailing dates can be selected.</p></div></div>' +
      '<div class="error_msg" id="bkDate-error" role="alert"></div></div>' +
      '<div class="form_group"><div class="float_field">' +
      '<select class="form-select" id="bkCabin" required data-msg-required="Please choose a cabin type.">' +
      '<option value="">Select a cabin</option>' + c.cabins.map(function (cb) {
        return '<option value="' + cb.type + '"' + (cb.available < 1 ? ' disabled' : '') + '>' + TC.esc(cb.name) + ' – ' + (cb.available < 1 ? 'Sold out' : TC.fmt.price(cb.pricePerPerson)) + '</option>';
      }).join('') + '</select><label class="form_label" for="bkCabin">Cabin type</label></div></div>' +
      '<fieldset class="bk_guests" aria-describedby="bkGuestHint"><legend class="form_label">Guests</legend>' +
      '<div class="counter_row"><div class="lbl"><strong id="lblAdults">Adults</strong><span>12 years +</span></div><div class="counter" data-key="adults" data-min="1" data-max="4"><button type="button" aria-label="Decrease adults">' + TC.icon('minus') + '</button><output aria-live="polite" aria-labelledby="lblAdults"></output><button type="button" aria-label="Increase adults">' + TC.icon('plus') + '</button></div></div>' +
      '<div class="counter_row"><div class="lbl"><strong id="lblChildren">Children</strong><span>2–11 years</span></div><div class="counter" data-key="children" data-min="0" data-max="3"><button type="button" aria-label="Decrease children">' + TC.icon('minus') + '</button><output aria-live="polite" aria-labelledby="lblChildren"></output><button type="button" aria-label="Increase children">' + TC.icon('plus') + '</button></div></div>' +
      '<p class="form_hint mb-0" id="bkGuestHint"></p><div class="error_msg" id="bkGuests-error" role="alert"></div></fieldset>' +
      '<div class="bk_total"><div class="summary_row total"><span>Estimated total<small class="d-block text_muted fw-normal" id="bkTotalNote"></small></span><span id="bkTotal"></span></div>' +
      '<button type="button" class="btn_link bk_break_btn" data-bs-toggle="collapse" data-bs-target="#bkBreakup" aria-expanded="false" aria-controls="bkBreakup">View fare breakup</button>' +
      '<div class="collapse" id="bkBreakup"><div class="bk_break" id="bkBreakRows"></div></div></div>' +
      '<button type="submit" class="btn btn_accent btn_lg btn_block">Book Now ' + TC.icon('arrow-right') + '</button>' +
      '<a class="btn btn_link btn_block" href="' + TC.url('contact-us', { subject: 'callback', cruise: c.id }) + '">' + TC.icon('phone-primary', 'ic_sm') + 'Request a call back</a>' +
      '</form>' +
      '<ul class="bk_trust"><li>' + TC.icon('lock-primary', 'ic_sm') + 'Cabin held free for ' + TC.config.holdMinutes + ' minutes</li><li>' + TC.icon('shield-primary', 'ic_sm') + 'Secure payments · 25% deposit</li><li>' + TC.icon('headset-primary', 'ic_sm') + '24x7 cruise experts: <a href="' + TC.config.phoneHref + '">' + TC.config.phone + '</a></li></ul>' +
      '</aside></div>';

    /* ========== Similar cruises ========== */
    var similar = d.cruises.filter(function (x) {
      return x.id !== c.id && (x.destinationId === c.destinationId || x.themes.some(function (t) { return c.themes.indexOf(t) > -1; }));
    }).sort(function (a, b) {
      return ((b.destinationId === c.destinationId) - (a.destinationId === c.destinationId)) || (b.rating - a.rating);
    }).slice(0, 8);
    var simSec = similar.length ? '<section class="section_gap bg_soft cd_similar" aria-labelledby="simTitle"><div class="container">' +
      '<div class="main_heading"><div><span class="eyebrow">You may also like</span><h2 id="simTitle">Similar cruises</h2></div>' +
      '<a class="btn btn_outline" href="' + TC.url('search-result', { destination: dest.id }) + '">All ' + TC.esc(dest.name) + ' cruises ' + TC.icon('arrow-right-primary') + '</a></div>' +
      '<div id="similarSlider">' + similar.map(function (x) { return '<div>' + TC.cruiseCard(x, d) + '</div>'; }).join('') + '</div></div></section>' : '';

    $root.attr('aria-busy', 'false').html(head + nav +
      '<div class="container cd_layout">' + overview + booking + itinerary + map + shipSec + cabins + deckSec + dining + inc + policies + reviews + '</div>' + simSec);

    /* ========== Behaviour ========== */
    // Similar carousel
    var similarSlider = document.getElementById('similarSlider');
    if (similarSlider) {
      TC.whenVisible(similarSlider, function () {
        TC.carousel(similarSlider, { dots: true, responsive: { 0: { items: 1.08 }, 576: { items: 2 }, 992: { items: 3 }, 1400: { items: 4 } } });
      });
    }

    // Gallery lightbox
    var lb = { i: 0 };
    var modalEl = document.getElementById('galleryModal');
    var modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    $('#lbThumbs').html(imgs.map(function (src, i) {
      return '<li><button type="button" data-lb="' + i + '" aria-label="Show photo ' + (i + 1) + ': ' + TC.esc(caption(src)) + '"><img src="' + TC.img(src) + '" alt="" width="120" height="75" loading="lazy"></button></li>';
    }).join(''));
    function showPhoto(i) {
      lb.i = (i + imgs.length) % imgs.length;
      var cap = caption(imgs[lb.i]);
      $('#lbImg').attr({ src: TC.img(imgs[lb.i]), alt: cap });
      $('#lbCaption').text(cap);
      $('#lbCounter').text((lb.i + 1) + ' / ' + imgs.length);
      $('#lbThumbs button').removeClass('active').removeAttr('aria-current').eq(lb.i).addClass('active').attr('aria-current', 'true');
    }
    $root.on('click', '[data-photo]', function () { showPhoto(+$(this).data('photo')); modal.show(); });
    $('#lbPrev').on('click', function () { showPhoto(lb.i - 1); });
    $('#lbNext').on('click', function () { showPhoto(lb.i + 1); });
    $('#lbThumbs').on('click', '[data-lb]', function () { showPhoto(+$(this).data('lb')); });
    $(modalEl).on('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); showPhoto(lb.i - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); showPhoto(lb.i + 1); }
    });

    // Share
    $('#shareBtn').on('click', function () {
      var data = { title: c.title, text: c.title + ' – ' + TC.fmt.price(c.priceFrom) + ' per person', url: window.location.href };
      if (navigator.share) { navigator.share(data).catch(function () { /* cancelled */ }); return; }
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(window.location.href).then(function () { TC.toast('Link copied to clipboard', 'success'); }, function () { TC.toast('Copy this page\'s address to share it.'); });
      } else TC.toast('Copy this page\'s address from the browser bar to share it.');
    });

    // Section nav scroll-spy
    var $links = $('#secNavList a');
    function spy() {
      var offset = ($('.header').outerHeight() || 64) + ($('.cd_secnav').outerHeight() || 56) + 24, cur = SECTIONS[0][0];
      SECTIONS.forEach(function (s) { var el = document.getElementById(s[0]); if (el && el.getBoundingClientRect().top <= offset) cur = s[0]; });
      var $a = $links.filter('[href="#' + cur + '"]');
      if ($a.hasClass('active')) return;
      $links.removeClass('active').removeAttr('aria-current');
      $a.addClass('active').attr('aria-current', 'location');
      var ul = document.getElementById('secNavList'), li = $a[0];
      if (ul && li) ul.scrollTo({ left: li.offsetLeft - 16, behavior: 'smooth' });
    }
    var ticking = false;
    $(window).on('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(function () { spy(); ticking = false; }); } });

    // Itinerary toggles (collapsed by default on small screens, except first two days)
    function setDay($btn, open) { $btn.attr('aria-expanded', String(open)); $('#' + $btn.attr('aria-controls')).prop('hidden', !open); }
    if (!window.matchMedia('(min-width: 768px)').matches) {
      $('.it_toggle').each(function (i) { setDay($(this), i < 2); });
      $('#itinAll').attr('aria-expanded', 'false').text('Expand all days');
    }
    $root.on('click', '.it_toggle', function () { setDay($(this), $(this).attr('aria-expanded') !== 'true'); });
    $('#itinAll').on('click', function () {
      var open = $(this).attr('aria-expanded') !== 'true';
      $('.it_toggle').each(function () { setDay($(this), open); });
      $(this).attr('aria-expanded', String(open)).text(open ? 'Collapse all days' : 'Expand all days');
    });

    // Deck plan tabs (roving tabindex + arrow keys)
    var $tabs = $('#deck-plan [role="tab"]');
    function selectTab($t, focus) {
      $tabs.attr({ 'aria-selected': 'false', tabindex: '-1' });
      $t.attr({ 'aria-selected': 'true', tabindex: '0' });
      $('#deck-plan [role="tabpanel"]').prop('hidden', true);
      $('#' + $t.attr('aria-controls')).prop('hidden', false);
      if (focus) $t.trigger('focus');
    }
    $tabs.on('click', function () { selectTab($(this)); });
    $tabs.on('keydown', function (e) {
      var i = $tabs.index(this), n = $tabs.length, map = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: n - 1 };
      if (!(e.key in map)) return;
      e.preventDefault();
      selectTab($tabs.eq((map[e.key] + n) % n), true);
    });

    /* ---------- Booking card logic ---------- */
    var $form = $('#bookingForm');
    var dateInput = document.getElementById('bkDate');
    var dateField = dateInput.closest('.float_field');
    var calendar = document.getElementById('bkCalendar');
    var calendarBackdrop = document.getElementById('bkCalendarBackdrop');
    $('#bkCabin').val(bk.cabin);
    function monthStart(iso) {
      var p = iso.split('-');
      return Date.UTC(+p[0], +p[1] - 1, 1);
    }
    var firstMonth = monthStart(dates[0]);
    var lastMonth = monthStart(dates[dates.length - 1]);
    var calendarMonth = monthStart(bk.date);
    function renderCalendar() {
      var month = new Date(calendarMonth), year = month.getUTCFullYear(), monthIndex = month.getUTCMonth();
      var monthName = TC.MONTHS_LONG[monthIndex] + ' ' + year;
      var firstDay = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
      var dayCount = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
      var cells = [];
      var day;
      for (day = 0; day < firstDay; day++) cells.push('<span role="gridcell" aria-hidden="true"></span>');
      for (day = 1; day <= dayCount; day++) {
        var iso = year + '-' + String(monthIndex + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
        var available = dates.indexOf(iso) > -1;
        var selected = iso === bk.date;
        cells.push('<button type="button" role="gridcell" class="bk_calendar_day' + (selected ? ' is_selected' : '') + '" data-calendar-date="' + iso + '"' +
          ' aria-label="' + TC.fmt.date(iso) + (available ? ', sailing available' : ', no sailing available') + '" aria-selected="' + selected + '"' +
          (available ? '' : ' disabled') + '>' + day + '</button>');
      }
      while (cells.length % 7) cells.push('<span role="gridcell" aria-hidden="true"></span>');
      var rows = [];
      for (var i = 0; i < cells.length; i += 7) rows.push('<div class="bk_calendar_row" role="row">' + cells.slice(i, i + 7).join('') + '</div>');
      document.getElementById('bkCalendarTitle').textContent = monthName;
      document.getElementById('bkCalendarDays').innerHTML = rows.join('');
      calendar.setAttribute('aria-label', 'Sailing dates for ' + monthName);
      document.getElementById('bkCalendarPrev').disabled = calendarMonth <= firstMonth;
      document.getElementById('bkCalendarNext').disabled = calendarMonth >= lastMonth;
    }
    var bookingCard = dateField.closest('.booking_card');
    function isSheet() { return window.matchMedia('(max-width: 575.98px)').matches; }
    // Focus trap while the calendar is a modal bottom sheet
    calendar.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab' || !isSheet()) return;
      var f = [].filter.call(calendar.querySelectorAll('button:not(:disabled)'), function (b) { return b.offsetParent !== null; });
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
    function closeCalendar(restoreFocus) {
      if (calendar.hidden) return;
      calendar.hidden = true;
      calendarBackdrop.hidden = true;
      dateField.classList.remove('is_open');
      if (bookingCard) bookingCard.classList.remove('is_cal_open');
      document.body.classList.remove('sheet-open');
      calendar.removeAttribute('aria-modal');
      dateInput.setAttribute('aria-expanded', 'false');
      dateField.querySelector('.bk_date_open').setAttribute('aria-expanded', 'false');
      if (restoreFocus) dateInput.focus();
    }
    function openCalendar() {
      if (!calendar.hidden) return;
      calendarMonth = monthStart(bk.date);
      renderCalendar();
      calendar.hidden = false;
      calendarBackdrop.hidden = false;
      dateField.classList.add('is_open');
      if (bookingCard) bookingCard.classList.add('is_cal_open'); // lets the popover escape the scrolling card on desktop
      if (isSheet()) { document.body.classList.add('sheet-open'); calendar.setAttribute('aria-modal', 'true'); }
      dateInput.setAttribute('aria-expanded', 'true');
      dateField.querySelector('.bk_date_open').setAttribute('aria-expanded', 'true');
      var selected = calendar.querySelector('[data-calendar-date][aria-selected="true"]:not(:disabled)');
      if (selected) selected.focus();
    }
    dateInput.value = TC.fmt.date(bk.date);
    dateField.classList.toggle('has_value', !!dateInput.value);
    $('#bkDate, .bk_date_open').on('click', openCalendar);
    $('#bkDate').on('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); openCalendar(); }
    });
    $('#bkCalendarPrev').on('click', function () {
      var current = new Date(calendarMonth);
      calendarMonth = Date.UTC(current.getUTCFullYear(), current.getUTCMonth() - 1, 1);
      renderCalendar();
      document.getElementById('bkCalendarPrev').focus();
    });
    $('#bkCalendarNext').on('click', function () {
      var current = new Date(calendarMonth);
      calendarMonth = Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + 1, 1);
      renderCalendar();
      document.getElementById('bkCalendarNext').focus();
    });
    $('#bkCalendarDays').on('click', '[data-calendar-date]:not(:disabled)', function () {
      bk.date = this.getAttribute('data-calendar-date');
      dateInput.value = TC.fmt.date(bk.date);
      dateField.classList.add('has_value');
      closeCalendar(true);
      paintBooking();
      TC.validateField(dateInput);
    });
    calendar.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); closeCalendar(true); return; }
      var dayButton = e.target.closest('[data-calendar-date]');
      if (!dayButton || !/^(ArrowLeft|ArrowRight)$/.test(e.key)) return;
      var index = dates.indexOf(dayButton.getAttribute('data-calendar-date'));
      var next = dates[index + (e.key === 'ArrowRight' ? 1 : -1)];
      if (!next) return;
      e.preventDefault();
      calendarMonth = monthStart(next);
      renderCalendar();
      calendar.querySelector('[data-calendar-date="' + next + '"]').focus();
    });
    calendarBackdrop.addEventListener('click', function () { closeCalendar(false); });
    document.addEventListener('click', function (e) {
      if (!calendar.hidden && !e.target.closest('.bk_date_field')) closeCalendar(false);
    });
    renderCalendar();
    $form.find('.float_field select').each(function () {
      $(this).closest('.float_field').toggleClass('has_value', !!this.value);
    });
    function guestsError() {
      var cb = cabinBy(bk.cabin);
      if (!cb) return '';
      if (bk.adults + bk.children > cb.maxOccupancy) return cb.name + ' sleeps up to ' + cb.maxOccupancy + ' guests. Reduce guests or choose a larger cabin.';
      return '';
    }
    function paintBooking() {
      var cb = cabinBy(bk.cabin), max = cb ? cb.maxOccupancy : 4, total = bk.adults + bk.children;
      $form.find('.counter').each(function () {
        var k = $(this).data('key');
        $(this).find('output').text(bk[k]);
        $(this).find('button').eq(0).prop('disabled', bk[k] <= +$(this).data('min'));
        $(this).find('button').eq(1).prop('disabled', bk[k] >= +$(this).data('max') || total >= max);
      });
      $('#bkGuestHint').text(cb ? cb.name + ': max ' + cb.maxOccupancy + ' guests per cabin' : 'Max 4 guests per cabin');
      var err = guestsError();
      $('#bkGuests-error').text(err).toggleClass('show', !!err);
      // Selected state on cabin buttons
      $('.cabin_sel').each(function () {
        var on = $(this).data('cabin') === bk.cabin;
        $(this).attr('aria-pressed', String(on)).toggleClass('btn_primary', on).toggleClass('btn_outline', !on)
          .html(on ? TC.icon('check-white', 'ic_sm') + 'Selected' : 'Select');
      });
      $('[data-row]').removeClass('is_selected').filter('[data-row="' + bk.cabin + '"]').addClass('is_selected');
      // Totals
      if (cb) {
        var p = TC.pricing({ cruiseId: c.id, cabinType: bk.cabin, guests: { adults: bk.adults, children: bk.children } }, d);
        $('#bkFrom').html(TC.fmt.price(cb.pricePerPerson) + (c.originalPrice && cb.pricePerPerson === c.priceFrom ? '<span class="strike">' + TC.fmt.price(c.originalPrice) + '</span>' : ''));
        $('#bkFrom').prev('.from').text(cb.name);
        $('#mbPrice').text(TC.fmt.price(cb.pricePerPerson));
        $('#bkTotal').text(TC.fmt.price(p.total));
        $('#bkTotalNote').text(p.pax + ' guest' + (p.pax > 1 ? 's' : '') + ' · incl. port charges & GST');
        $('#bkBreakRows').html(TC.fareRows(p));
      } else {
        $('#bkFrom').prev('.from').text('Starting from');
        $('#mbPrice').text(TC.fmt.price(c.priceFrom));
        $('#bkTotal').text('–'); $('#bkTotalNote').text('Select a cabin to see your total'); $('#bkBreakRows').empty();
      }
      // Itinerary dates follow the selected sailing
      $('.it_date').each(function () { $(this).text(TC.fmt.date(addDays(bk.date, +$(this).data('day')))); });
      $('#itinDates').text('Sailing ' + TC.fmt.date(bk.date) + ' – ' + TC.fmt.date(addDays(bk.date, c.nights)) + '. Times are local and may change at the captain\'s discretion.');
    }
    $form.on('click', '.counter button', function () {
      var k = $(this).closest('.counter').data('key');
      bk[k] += $(this).index() === 0 ? -1 : 1;
      paintBooking();
    });
    $('#bkCabin').on('change', function () {
      bk.cabin = this.value;
      $(this).closest('.float_field').toggleClass('has_value', !!this.value);
      paintBooking();
    });
    function focusBooking() {
      var top = $('#bookingCard').offset().top - ($('.header').outerHeight() || 64) - ($('.cd_secnav').outerHeight() || 0) - 16;
      $('html, body').stop().animate({ scrollTop: Math.max(0, top) }, 400, function () { $('#bkDate').trigger('focus'); });
    }
    $root.on('click', '.cabin_sel', function () {
      bk.cabin = $(this).data('cabin');
      $('#bkCabin').val(bk.cabin);
      TC.validateField(document.getElementById('bkCabin'));
      paintBooking();
      var cb = cabinBy(bk.cabin);
      TC.toast(cb.name + ' selected – ' + TC.fmt.price(cb.pricePerPerson) + ' per person', 'success');
      $('#bookingCard').addClass('flash');
      setTimeout(function () { $('#bookingCard').removeClass('flash'); }, 1200);
      if (!window.matchMedia('(min-width: 992px)').matches) focusBooking();
    });
    $form.on('submit', function (e) {
      e.preventDefault();
      var ok = TC.validateForm(this);
      var err = guestsError();
      if (err) { $('#bkGuests-error').text(err).addClass('show'); if (ok) $form.find('.counter button').last().trigger('focus'); ok = false; }
      if (!ok) return;
      var cb = cabinBy(bk.cabin);
      if (!cb || cb.available < 1) { TC.toast('This cabin is sold out. Please choose another.', 'error'); return; }
      TC.booking.set({ cruiseId: c.id, sailingDate: bk.date, cabinType: bk.cabin, guests: { adults: bk.adults, children: bk.children } });
      window.location.href = TC.url('cabin-passenger', { id: c.id, date: bk.date, cabin: bk.cabin, adults: bk.adults, children: bk.children });
    });
    paintBooking();

    // Mobile sticky bar
    $('#cdMobileBar').prop('hidden', false);
    $('body').addClass('has_sticky_bar');
    $('#mbBook').on('click', focusBooking);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        $('#cdMobileBar').toggleClass('is_away', entries[0].isIntersecting);
      }, { threshold: 0.15 }).observe(document.getElementById('bookingCard'));
    }

    // Review form
    $('#reviewFor').text('Reviewing: ' + c.title);
    $('#reviewForm').on('submit', function (e) {
      e.preventDefault();
      if (!TC.validateForm(this)) return;
      bootstrap.Modal.getOrCreateInstance(document.getElementById('reviewModal')).hide();
      this.reset();
      TC.toast('Thank you! Your review will appear after moderation.', 'success');
    });

    // Honour deep links to a section (e.g. #reviews) after render
    if (window.location.hash && document.getElementById(window.location.hash.slice(1))) {
      setTimeout(function () { document.getElementById(window.location.hash.slice(1)).scrollIntoView(); }, 50);
    }
    hidePageLoader();
  }).catch(function () {
    $root.attr('aria-busy', 'false').html('<div class="container section_gap"><div class="empty_state"><h1 class="h3">We could not load this cruise</h1><p>Please check your connection and try again.</p><button type="button" class="btn btn_primary" data-retry>Retry</button></div></div>');
    hidePageLoader();
  });

  function renderNotFound() {
    document.title = 'Cruise not found | Thomas Cook Cruises';
    $('meta[name="robots"]').attr('content', 'noindex, follow');
    $root.attr('aria-busy', 'false').html('<section class="section_gap"><div class="container"><nav class="breadcrumb_nav dark mb-4" aria-label="Breadcrumb"><ol><li><a href="' + TC.url('') + '">Home</a></li><li><a href="' + TC.url('search-result') + '">Find a Cruise</a></li><li aria-current="page">Cruise not found</li></ol></nav>' +
      '<div class="empty_state cd_notfound"><img src="' + TC.img('hero/404-ship.svg') + '" alt="" width="240" height="180"><h1>Sorry, we couldn\'t find that cruise</h1>' +
      '<p>The sailing may have been withdrawn or the link is incomplete. Browse our current cruises or speak to an expert.</p>' +
      '<div class="d-flex flex-wrap justify-content-center gap-2"><a class="btn btn_primary" href="' + TC.url('search-result') + '">' + TC.icon('search-white') + 'Search all cruises</a><a class="btn btn_outline" href="' + TC.url('contact-us') + '">Contact us</a></div></div></div></section>');
    hidePageLoader();
  }
});
