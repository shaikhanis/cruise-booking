/* =====================================================================
   30 · BOOKING – pricing, fare breakup, coupons, cruise card, wishlist
   ===================================================================== */
(function (TC, window, document) {
  'use strict';

  /**
   * Price a booking.
   * Adults pay the cabin fare, children (2–11) 50 %, infants (<2) travel free (no fare / port charges).
   * @param {Object} b booking {cruiseId, cabinType, guests:{adults,children,infants}, addons:[{id}], coupon:{discount}}
   * @param {Object} d indexed data
   * @returns {Object|null}
   */
  TC.pricing = function (b, d) {
    var c = d.byId.cruises[b.cruiseId];
    if (!c) return null;
    var cabin = c.cabins.filter(function (x) { return x.type === b.cabinType; })[0] || c.cabins[0];
    var g = b.guests || {}, adults = g.adults || 2, children = g.children || 0, infants = g.infants || 0;
    var pax = adults + children;
    var fareAdults = cabin.pricePerPerson * adults;
    var fareChildren = Math.round(cabin.pricePerPerson * 0.5) * children;
    var cruiseFare = fareAdults + fareChildren;
    var addonsTotal = 0, addonLines = [];
    (b.addons || []).forEach(function (a) {
      var def = d.byId.addons[a.id]; if (!def) return;
      var perNight = def.per === 'person-night', qty = perNight ? pax * c.nights : pax, amt = def.price * qty;
      addonsTotal += amt;
      addonLines.push({ id: def.id, name: def.name, amount: amt, qtyLabel: perNight ? pax + ' guests × ' + c.nights + ' nights' : pax + ' guests' });
    });
    var portCharges = TC.config.portChargePerPaxNight * pax * c.nights;
    var discount = (b.coupon && b.coupon.discount) || 0;
    var taxable = Math.max(0, cruiseFare + addonsTotal - discount);
    var gst = Math.round(taxable * TC.config.gstRate);
    return {
      cruise: c, cabin: cabin, adults: adults, children: children, infants: infants, pax: pax,
      fareAdults: fareAdults, fareChildren: fareChildren, cruiseFare: cruiseFare,
      addonLines: addonLines, addonsTotal: addonsTotal, portCharges: portCharges,
      discount: discount, gst: gst, total: taxable + gst + portCharges
    };
  };

  /** Fare breakup rows. @param {Object} p result of TC.pricing @returns {string} */
  TC.fareRows = function (p) {
    var row = function (l, r, cls) { return '<div class="summary_row' + (cls ? ' ' + cls : '') + '"><span>' + l + '</span><span>' + r + '</span></div>'; };
    var h = row('Cruise fare – ' + p.adults + ' adult' + (p.adults > 1 ? 's' : ''), TC.fmt.price(p.fareAdults));
    if (p.children) h += row('Cruise fare – ' + p.children + ' child' + (p.children > 1 ? 'ren' : '') + ' (50%)', TC.fmt.price(p.fareChildren));
    if (p.infants) h += row(p.infants + ' infant' + (p.infants > 1 ? 's' : '') + ' (under 2)', 'Free');
    p.addonLines.forEach(function (a) { h += row(TC.esc(a.name) + ' <small class="text_muted d-block">' + a.qtyLabel + '</small>', TC.fmt.price(a.amount)); });
    h += row('Port charges &amp; fees', TC.fmt.price(p.portCharges));
    if (p.discount) h += row('Coupon discount', '− ' + TC.fmt.price(p.discount), 'discount');
    h += row('GST (' + Math.round(TC.config.gstRate * 100) + '%)', TC.fmt.price(p.gst));
    h += row('Total payable', TC.fmt.price(p.total), 'total');
    return h;
  };

  /**
   * Validate a coupon against offers data.
   * @param {string} code @param {number} fare cruise fare @param {Object} d
   * @returns {{ok:boolean,msg:string,code?:string,discount?:number}}
   */
  TC.applyCoupon = function (code, fare, d) {
    code = String(code || '').trim().toUpperCase();
    if (!code) return { ok: false, msg: 'Please enter a coupon code.' };
    if (!/^[A-Z0-9]{4,12}$/.test(code)) return { ok: false, msg: 'Coupon codes contain 4–12 letters or numbers.' };
    var o = d.offers.filter(function (x) { return x.code === code; })[0];
    if (!o) return { ok: false, msg: 'This coupon code is not valid.' };
    if (fare < o.minFare) return { ok: false, msg: 'Minimum cruise fare of ' + TC.fmt.price(o.minFare) + ' required for ' + code + '.' };
    var disc = o.type === 'percent' ? Math.min(Math.round(fare * o.value / 100), o.maxDiscount) : o.value;
    return { ok: true, code: code, discount: disc, msg: code + ' applied – you save ' + TC.fmt.price(disc) + '!' };
  };

  /**
   * Cruise card component (grid or horizontal list). Image is lazy-loaded with a shimmer placeholder.
   * @param {Object} c cruise @param {Object} d data @param {{variant?:'grid'|'list', headingTag?:string, imageIndex?:number, eager?:boolean}} [opts]
   * @returns {string}
   */
  TC.cruiseCard = function (c, d, opts) {
    opts = opts || {};
    var ship = d.byId.ships[c.shipId], line = d.byId.lines[c.lineId], port = d.byId.ports[c.departurePortId];
    var wished = TC.wishlist.has(c.id), href = TC.url('cruise-details', { id: c.id }), tag = opts.headingTag || 'h3';
    var badges = '';
    if (c.discountPercent >= 10) badges += '<span class="badge_tag deal">' + c.discountPercent + '% OFF</span>';
    if (c.tags.indexOf('bestseller') > -1) badges += '<span class="badge_tag bestseller">Bestseller</span>';
    if (c.tags.indexOf('new') > -1) badges += '<span class="badge_tag new">New</span>';
    var route = [port.name].concat(c.portsOfCall.slice(0, 4)).join(' → ');
    var src = TC.img(c.images[opts.imageIndex || 0]);
    var img = opts.eager
      ? '<img class="card_img" src="' + src + '" alt="' + TC.esc(ship.name + ' – ' + c.title) + '" width="800" height="500" decoding="async">'
      : '<img class="card_img" data-src="' + src + '" alt="' + TC.esc(ship.name + ' – ' + c.title) + '" width="800" height="500" loading="lazy" decoding="async">';
    var price = '<div class="price_block"><span class="from">Starting from</span><span class="price">' + TC.fmt.price(c.priceFrom) +
      (c.originalPrice ? '<span class="strike"><span class="visually-hidden">was </span>' + TC.fmt.price(c.originalPrice) + '</span>' : '') + '</span><span class="pp">per person, twin sharing</span></div>';
    var cta = '<a class="btn btn_primary btn_sm" href="' + href + '" tabindex="-1" aria-hidden="true">View Details</a>';
    return '<article class="cruise_card' + (opts.variant === 'list' ? ' list' : '') + '" data-id="' + c.id + '">' +
      '<div class="card_media lazy_wrap' + (opts.eager ? ' is_loaded' : '') + '">' + img +
      '<div class="card_badges">' + badges + '</div>' +
      '<button type="button" class="wishlist_btn" data-wish="' + c.id + '" aria-pressed="' + wished + '" aria-label="' + (wished ? 'Remove from' : 'Add to') + ' wishlist: ' + TC.esc(c.title) + '">' + TC.icon(wished ? 'heart-fill' : 'heart') + '</button>' +
      '<img class="line_logo" src="' + TC.img(line.logo) + '" alt="' + TC.esc(line.name) + '" width="80" height="30" loading="lazy" decoding="async">' +
      '</div>' +
      '<div class="card_body">' +
      '<div class="meta_row"><span>' + TC.icon('moon', 'ic_sm') + TC.fmt.nights(c.nights) + '</span><span>' + TC.icon('ship', 'ic_sm') + TC.esc(ship.name) + '</span></div>' +
      '<' + tag + '><a href="' + href + '">' + TC.esc(c.title) + '</a></' + tag + '>' +
      '<p class="route mb-0">' + TC.icon('map-pin', 'ic_sm') + ' ' + TC.esc(route) + '</p>' +
      '<div class="meta_row">' + TC.stars(c.rating, c.reviewsCount) + '<span>' + TC.icon('calendar', 'ic_sm') + 'Next: ' + TC.fmt.date(c.departureDates[0]) + '</span></div>' +
      '<div class="card_foot">' + price + cta + '</div>' +
      '</div>' +
      '<div class="card_aside">' + price + cta + '</div>' +
      '</article>';
  };

  /* ---------- Wishlist (delegated) ---------- */
  /** Update the header wishlist badge. */
  TC.updateWishCount = function () {
    var n = TC.wishlist.list().length;
    document.querySelectorAll('.wish_count').forEach(function (el) { el.textContent = n; el.hidden = n === 0; });
  };
  TC.util.on(document, 'click', '[data-wish]', function (e, btn) {
    e.preventDefault(); e.stopPropagation();
    var id = btn.getAttribute('data-wish'), added = TC.wishlist.toggle(id);
    document.querySelectorAll('[data-wish="' + id + '"]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(added));
      b.setAttribute('aria-label', b.getAttribute('aria-label').replace(added ? 'Add to' : 'Remove from', added ? 'Remove from' : 'Add to'));
      b.innerHTML = TC.icon(added ? 'heart-fill' : 'heart');
    });
    TC.toast(added ? 'Added to your wishlist' : 'Removed from your wishlist', added ? 'success' : '');
  });
})(window.TC, window, document);
