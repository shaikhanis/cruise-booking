/* ========== Home page ========== */
(function (TC, document) {
  'use strict';

  /** Hero carousel starts immediately (first image is above the fold). */
  var hero = document.querySelector('.home_hero');
  if (hero) new TC.HeroCarousel(hero, { interval: 6500 });

  /** @param {string} sel @param {string[]} items HTML of each slide @param {Object} opts carousel options */
  function mountCarousel(sel, items, opts) {
    var el = document.querySelector(sel);
    if (!el) return;
    el.innerHTML = items.join('');
    el.removeAttribute('aria-busy');
    TC.whenVisible(el, function () { TC.carousel(el, opts); });
  }

  TC.ready.then(function (d) {
    TC.searchWidget('#heroSearch', d);

    // Featured: bestsellers first, then highest rated
    var featured = d.cruises.slice().sort(function (a, b) {
      return ((b.tags.indexOf('bestseller') > -1) - (a.tags.indexOf('bestseller') > -1)) || (b.rating - a.rating);
    }).slice(0, 8);
    mountCarousel('#featuredCruises', featured.map(function (c) { return '<div>' + TC.cruiseCard(c, d) + '</div>'; }),
      { label: 'Featured cruises', autoplay: 6000 });

    mountCarousel('#destSlider', d.destinations.map(function (x) {
      return '<a class="dest_card lazy_wrap" href="' + TC.url('search-result', { destination: x.id }) + '">' +
        '<img data-src="' + TC.img(x.image) + '" alt="" width="800" height="560" loading="lazy">' +
        '<div class="dest_info"><h3>' + TC.esc(x.name) + '</h3><p>' + TC.esc(x.tagline) + '</p><span class="from">' + x.cruiseCount + ' cruises · from ' + TC.fmt.price(x.fromPrice) + '</span></div></a>';
    }), { label: 'Popular destinations', perView: [1, 2, 3, 4], autoplay: 7000 });

    document.getElementById('lineLogos').innerHTML = d.cruiseLines.map(function (l) {
      return '<li><a href="' + TC.url('cruise-lines') + '#' + l.id + '" aria-label="' + TC.esc(l.name) + '"><img src="' + TC.img(l.logo) + '" alt="' + TC.esc(l.name) + ' logo" loading="lazy" decoding="async" width="320" height="120"></a></li>';
    }).join('');

    mountCarousel('#offerSlider', d.offers.map(function (o) {
      return '<article class="offer_card lazy_wrap"><img data-src="' + TC.img(o.image) + '" alt="" width="800" height="450" loading="lazy">' +
        '<div class="o_body"><span class="badge_tag bestseller">Valid till ' + TC.fmt.date(o.validTill) + '</span><h3>' + TC.esc(o.title) + '</h3><p>' + TC.esc(o.description) + '</p>' +
        '<span class="coupon_code">' + TC.icon('tag', 'ic_sm') + '<span><span class="visually-hidden">Coupon code </span>' + o.code + '</span></span>' +
        '<a class="btn btn_accent btn_sm mt-2" href="' + TC.url('search-result') + (o.filter ? '?' + o.filter : '') + '">Explore cruises<span class="visually-hidden"> for ' + TC.esc(o.title) + '</span></a></div></article>';
    }), { label: 'Cruise offers', perView: [1, 2, 2, 3], autoplay: 6500 });

    document.getElementById('themeList').innerHTML = d.themes.map(function (t) {
      return '<li><a href="' + TC.url('search-result', { theme: t.id }) + '"><span class="t_icon">' + TC.icon(t.icon, 'ic_lg') + '</span><strong>' + TC.esc(t.name) + '</strong><span class="t_desc">' + TC.esc(t.description) + '</span></a></li>';
    }).join('');

    mountCarousel('#testimonialSlider', d.testimonials.map(function (t) {
      return '<figure class="testimonial_card">' + TC.stars(t.rating) +
        '<blockquote>“' + TC.esc(t.text) + '”</blockquote>' +
        '<figcaption class="t_person"><img src="' + TC.img(t.avatar) + '" alt="" loading="lazy" decoding="async" width="52" height="52"><div><strong>' + TC.esc(t.name) + '</strong><span>' + TC.esc(t.city) + ' · ' + TC.esc(t.cruise) + '</span></div></figcaption></figure>';
    }), { label: 'Guest testimonials', perView: [1, 2, 3, 3], autoplay: 7000 });
  });
})(window.TC, document);
