/* =====================================================================
   70 · PARTIALS – header (mega menu, profile, mobile drawer) and footer
   Rendered into #site-header / #site-footer placeholders. Vanilla JS + delegation.
   ===================================================================== */
(function (TC, window, document) {
  'use strict';
  var U = TC.util, PAGE = TC.page;

  function navLink(page, label) {
    var on = PAGE === page;
    return '<li class="' + (on ? 'active' : '') + '"><a href="' + TC.url(page) + '"' + (on ? ' aria-current="page"' : '') + '>' + label + '</a></li>';
  }
  function dropdown(id, label, items, allHref, allLabel, active, cols) {
    return '<li class="has_dd' + (active ? ' active' : '') + '"><button type="button" aria-expanded="false" aria-controls="dd-' + id + '">' + label + TC.icon('chevron-down', 'chev') + '</button>' +
      '<ul class="mega_menu' + (cols ? ' cols_2' : '') + '" id="dd-' + id + '">' + items + (allHref ? '<li class="all_link"><a class="all_link" href="' + allHref + '">' + allLabel + ' ' + TC.icon('arrow-right-primary', 'ic_sm') + '</a></li>' : '') + '</ul></li>';
  }

  /** Render header + mobile drawer. @param {Object} d data */
  TC.renderHeader = function (d) {
    var ph = document.getElementById('site-header');
    if (!ph) return;
    var destItems = d.destinations.map(function (x) {
      return '<li><a href="' + TC.url('search-result', { destination: x.id }) + '"><img src="' + TC.img(x.image) + '" alt="" loading="lazy" decoding="async" width="40" height="28">' + TC.esc(x.name) + '</a></li>';
    }).join('');
    var lineItems = d.cruiseLines.map(function (l) { return '<li><a href="' + TC.url('cruise-lines') + '#' + l.id + '">' + TC.esc(l.name) + '</a></li>'; }).join('');
    var help = '<li><a href="' + TC.url('faq') + '">FAQs</a></li><li><a href="' + TC.url('contact-us') + '">Contact Us</a></li><li><a href="' + TC.url('about-us') + '">About Us</a></li><li><a href="' + TC.url('blogs') + '">Cruise Blog</a></li>';
    var html = '<header class="header" id="top">' +
      '<div class="header_strip"><div class="container strip_wrapper">' +
      '<span class="promo">' + TC.icon('tag', 'ic_sm ic_gold') + '<span>Year-end sale: <strong>up to 25% off</strong> selected sailings</span></span>' +
      '<div class="right_block">' +
      '<a href="' + TC.config.phoneHref + '">' + TC.icon('phone', 'ic_sm') + TC.config.phone + '</a><span class="brdr" aria-hidden="true"></span>' +
      '<a href="' + TC.url('my-account-b2b') + '">' + TC.icon('briefcase', 'ic_sm') + 'Travel Agent Login</a><span class="brdr" aria-hidden="true"></span>' +
      '<a href="' + TC.url('sitemap') + '">Sitemap</a></div></div></div>' +
      '<nav class="container nav_bar" aria-label="Main">' +
      '<button type="button" class="icon_btn menu_btn" aria-label="Open menu" aria-controls="mobileMenu" aria-expanded="false">' + TC.icon('menu') + '</button>' +
      '<a class="brand" href="' + TC.url('') + '" aria-label="Thomas Cook Cruises – home"><img src="' + TC.img('common-img/logo.png') + '" alt="Thomas Cook" width="202" height="38"><span class="brand_tag">Cruises</span></a>' +
      '<ul class="main_nav">' + navLink('', 'Home') +
      dropdown('dest', 'Destinations', destItems, TC.url('destinations'), 'All destinations &amp; themes', PAGE === 'destinations', true) +
      dropdown('lines', 'Cruise Lines', lineItems, TC.url('cruise-lines'), 'All cruise lines &amp; ships', PAGE === 'cruise-lines', true) +
      navLink('search-result', 'Find a Cruise') + navLink('offers', 'Offers') +
      dropdown('help', 'Help', help, '', '', ['faq', 'contact-us', 'about-us', 'blogs'].indexOf(PAGE) > -1, false) +
      '</ul><div class="nav_actions">' +
      '<a class="icon_btn" href="' + TC.url('my-account-b2c') + '#wishlist" aria-label="Wishlist">' + TC.icon('heart') + '<span class="wish_count" hidden>0</span></a>' +
      '<div class="profile_menu" id="profileMenu"></div></div></nav></header>';
    var sub = function (id, label, items) {
      return '<li><button type="button" class="mm_toggle" aria-expanded="false" aria-controls="' + id + '">' + label + TC.icon('chevron-down') + '</button><ul class="mm_sub" id="' + id + '">' + items + '</ul></li>';
    };
    var mobile = '<div class="mobile_menu" id="mobileMenu" role="dialog" aria-modal="true" aria-label="Menu">' +
      '<div class="mm_head"><img src="' + TC.img('common-img/logo.png') + '" alt="Thomas Cook" width="120" height="23"><button type="button" class="icon_btn btn_close" aria-label="Close menu">' + TC.icon('x') + '</button></div>' +
      '<div class="mm_body"><ul>' +
      '<li><a class="mm_link" href="' + TC.url('') + '">Home</a></li>' +
      sub('mm-dest', 'Destinations', d.destinations.map(function (x) { return '<li><a href="' + TC.url('search-result', { destination: x.id }) + '">' + TC.esc(x.name) + '</a></li>'; }).join('') + '<li><a href="' + TC.url('destinations') + '"><strong>All destinations &amp; themes</strong></a></li>') +
      sub('mm-lines', 'Cruise Lines', d.cruiseLines.map(function (l) { return '<li><a href="' + TC.url('cruise-lines') + '#' + l.id + '">' + TC.esc(l.name) + '</a></li>'; }).join('') + '<li><a href="' + TC.url('cruise-lines') + '"><strong>All cruise lines</strong></a></li>') +
      '<li><a class="mm_link" href="' + TC.url('search-result') + '">Find a Cruise</a></li><li><a class="mm_link" href="' + TC.url('offers') + '">Offers</a></li>' +
      sub('mm-help', 'Help', help) +
      '<li><a class="mm_link" href="' + TC.url('my-account-b2c') + '">My Account</a></li><li><a class="mm_link" href="' + TC.url('my-account-b2b') + '">Travel Agent Dashboard</a></li><li><a class="mm_link" href="' + TC.url('sitemap') + '">Sitemap</a></li>' +
      '</ul></div><div class="mm_foot"><a class="btn btn_outline btn_block" href="' + TC.config.phoneHref + '">' + TC.icon('phone') + 'Call ' + TC.config.phone + '</a><span id="mmAuth"></span></div></div>';
    ph.insertAdjacentHTML('afterend', html + mobile);
    ph.remove();
    renderProfile();
    TC.updateWishCount();
    bindHeader();
    TC.onScroll();
  };

  function renderProfile() {
    var u = TC.user.get(), pm = document.getElementById('profileMenu'), mm = document.getElementById('mmAuth');
    if (!u) {
      pm.innerHTML = '<a class="btn btn_primary btn_sm btn_login_d" href="' + TC.url('login') + '">' + TC.icon('user', 'ic_sm') + 'Login / Register</a>' +
        '<a class="icon_btn d-lg-none" href="' + TC.url('login') + '" aria-label="Login or register">' + TC.icon('user') + '</a>';
      mm.innerHTML = '<a class="btn btn_primary btn_block" href="' + TC.url('login') + '">Login / Register</a>';
      return;
    }
    var initial = TC.esc((u.name || 'G').charAt(0).toUpperCase()), acct = u.role === 'b2b' ? 'my-account-b2b' : 'my-account-b2c';
    var item = function (href, icon, label) { return '<li><a href="' + href + '">' + TC.icon(icon, 'ic_sm') + label + '</a></li>'; };
    pm.innerHTML = '<button type="button" class="icon_btn btn_profile" aria-haspopup="true" aria-expanded="false" aria-controls="profileDd" aria-label="Account menu for ' + TC.esc(u.name) + '"><span class="avatar_chip" aria-hidden="true">' + initial + '</span></button>' +
      '<ul class="profile_dropdown" id="profileDd"><li class="px-3 py-2 small text_muted">Hi, ' + TC.esc(u.name) + '</li>' +
      (u.role === 'b2b'
        ? item(TC.url('my-account-b2b'), 'bar-chart', 'Agent dashboard') + item(TC.url('my-account-b2b') + '#bookings', 'ticket', 'Client bookings')
        : item(TC.url('my-account-b2c') + '#bookings', 'ticket', 'My bookings') + item(TC.url('my-account-b2c') + '#profile', 'user', 'My profile') + item(TC.url('my-account-b2c') + '#wishlist', 'heart', 'Wishlist')) +
      '<li><button type="button" class="btn_logout">' + TC.icon('logout', 'ic_sm') + 'Log out</button></li></ul>';
    mm.innerHTML = '<a class="btn btn_primary btn_block" href="' + TC.url(acct) + '">My Account</a>';
  }

  function closeDropdowns(except) {
    document.querySelectorAll('.main_nav .has_dd.open').forEach(function (li) {
      if (li === except) return;
      li.classList.remove('open'); li.querySelector('button').setAttribute('aria-expanded', 'false');
    });
  }
  function closeProfile() {
    var dd = document.getElementById('profileDd'), b = document.querySelector('.btn_profile');
    if (dd) dd.classList.remove('open');
    if (b) b.setAttribute('aria-expanded', 'false');
  }
  function openMenu() {
    var m = document.getElementById('mobileMenu'), btn = document.querySelector('.menu_btn');
    m.classList.add('open'); document.body.classList.add('menu-open'); btn.setAttribute('aria-expanded', 'true');
    // drop any backdrop still fading out from a previous close, then always start a fresh one
    [].forEach.call(document.querySelectorAll('.custom-backdrop[data-backdrop-for="menu"]'), function (x) { x.remove(); });
    var b = U.el('<div class="custom-backdrop" data-backdrop-for="menu" aria-hidden="true"></div>');
    document.body.appendChild(b);
    window.requestAnimationFrame(function () { window.requestAnimationFrame(function () { b.classList.add('show'); }); });
    window.setTimeout(function () { m.querySelector('.btn_close').focus(); }, 60);
  }
  function closeMenu() {
    var m = document.getElementById('mobileMenu');
    if (!m || !m.classList.contains('open')) return;
    m.classList.remove('open'); document.body.classList.remove('menu-open');
    var b = document.querySelector('.custom-backdrop[data-backdrop-for="menu"]');
    if (b) { b.classList.remove('show'); window.setTimeout(function () { b.remove(); }, 300); }
    var btn = document.querySelector('.menu_btn');
    btn.setAttribute('aria-expanded', 'false'); btn.focus();
  }
  function bindHeader() {
    document.addEventListener('click', function (e) {
      var t = e.target;
      var ddBtn = t.closest('.main_nav .has_dd > button');
      if (ddBtn) {
        var li = ddBtn.parentNode, open = !li.classList.contains('open');
        closeDropdowns(li); li.classList.toggle('open', open); ddBtn.setAttribute('aria-expanded', String(open));
        return;
      }
      if (!t.closest('.has_dd')) closeDropdowns();
      if (t.closest('.btn_profile')) {
        var dd = document.getElementById('profileDd'), o = !dd.classList.contains('open');
        dd.classList.toggle('open', o); t.closest('.btn_profile').setAttribute('aria-expanded', String(o));
        return;
      }
      if (!t.closest('.profile_menu')) closeProfile();
      if (t.closest('.btn_logout')) { TC.user.logout(); TC.toast('You have been logged out.'); window.setTimeout(function () { window.location.href = TC.url(''); }, 600); }
      if (t.closest('.menu_btn')) openMenu();
      if (t.closest('.custom-backdrop[data-backdrop-for="menu"], .mobile_menu .btn_close')) closeMenu();
      var tg = t.closest('.mm_toggle');
      if (tg) { var exp = tg.getAttribute('aria-expanded') === 'true'; tg.setAttribute('aria-expanded', String(!exp)); document.getElementById(tg.getAttribute('aria-controls')).classList.toggle('open', !exp); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        var open = document.querySelector('.main_nav .has_dd.open');
        if (open) { closeDropdowns(); open.querySelector('button').focus(); }
        // dismiss a hover-opened mega menu too (WCAG 1.4.13); re-armed when the pointer leaves
        var hovered = document.querySelector('.main_nav .has_dd:hover');
        if (hovered) hovered.classList.add('is_dismissed');
        closeMenu(); closeProfile();
      }
    });
    // Mega menus: close when keyboard focus leaves the item; re-arm hover after an Escape dismissal
    document.querySelectorAll('.main_nav .has_dd').forEach(function (li) {
      li.addEventListener('focusout', function (e) { if (li.classList.contains('open') && !li.contains(e.relatedTarget)) closeDropdowns(); });
      li.addEventListener('mouseleave', function () { li.classList.remove('is_dismissed'); });
    });
    // Focus trap inside the mobile drawer
    document.getElementById('mobileMenu').addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var f = [].filter.call(this.querySelectorAll('a, button'), function (x) { return x.offsetParent !== null; }), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }

  /** Render newsletter band + footer + back-to-top. Placeholder data attributes: data-newsletter="false", data-flush. */
  TC.renderFooter = function (d) {
    var ph = document.getElementById('site-footer');
    if (!ph) return;
    var li = function (href, t) { return '<li><a href="' + href + '">' + t + '</a></li>'; };
    var col = function (id, title, links) {
      return '<div class="col-12 col-md-6 col-lg-2"><h2><button type="button" class="f_col_toggle" aria-expanded="false" aria-controls="f-' + id + '">' + title + TC.icon('chevron-down', 'ic_sm') + '</button></h2><ul class="f_links" id="f-' + id + '">' + links + '</ul></div>';
    };
    var newsletter = ph.getAttribute('data-newsletter') === 'false' ? '' :
      '<section class="container newsletter_wrap" aria-labelledby="nlTitle" data-reveal="fade-up"><div class="newsletter_section">' +
      '<div><h2 id="nlTitle">Get exclusive cruise deals</h2><p>Early-bird fares, flash sales and new itineraries – straight to your inbox. No spam, unsubscribe anytime.</p></div>' +
      '<form class="newsletter_form" novalidate><div class="nl_field"><label class="visually-hidden" for="nlEmail">Email address</label><input class="form-control" id="nlEmail" type="email" required autocomplete="email" data-label="Email address" placeholder="Enter your email address"></div>' +
      '<button class="btn btn_accent" type="submit">Subscribe</button><p class="nl_success mb-0 w-100" role="status" aria-live="polite"></p></form></div></section>';
    var html = newsletter +
      '<footer class="footer' + (ph.hasAttribute('data-flush') ? ' flush' : '') + '"><div class="container"><div class="row g-4">' +
      '<div class="col-12 col-lg-4 f_brand"><img src="' + TC.img('common-img/logo.png') + '" alt="Thomas Cook" width="150" height="28" loading="lazy" decoding="async">' +
      '<p>India\'s trusted travel company for over 140 years worldwide. Book ocean and river cruises with expert advice, transparent pricing and 24x7 support.</p>' +
      '<div class="f_contact"><a href="' + TC.config.phoneHref + '">' + TC.icon('phone', 'ic_sm') + TC.config.phone + '</a><a href="mailto:' + TC.config.email + '">' + TC.icon('mail', 'ic_sm') + TC.config.email + '</a></div></div>' +
      col('dest', 'Destinations', d.destinations.slice(0, 6).map(function (x) { return li(TC.url('search-result', { destination: x.id }), TC.esc(x.name)); }).join('') + li(TC.url('destinations'), 'All destinations')) +
      col('lines', 'Cruise Lines', d.cruiseLines.map(function (l) { return li(TC.url('cruise-lines') + '#' + l.id, TC.esc(l.short)); }).join('')) +
      col('company', 'Company', li(TC.url('about-us'), 'About Us') + li(TC.url('contact-us'), 'Contact Us') + li(TC.url('blogs'), 'Cruise Blog') + li(TC.url('offers'), 'Offers') + li(TC.url('sitemap'), 'Sitemap')) +
      col('help', 'Help &amp; Account', li(TC.url('faq'), 'FAQs') + li(TC.url('my-account-b2c'), 'My Bookings') + li(TC.url('my-account-b2b'), 'Agent Dashboard') + li(TC.url('login'), 'Login / Register') + li(TC.url('booking-confirmation'), 'Print Voucher')) +
      '</div><div class="f_pay" role="list" aria-label="Accepted payment methods">' + [['visa', 'Visa'], ['mastercard', 'Mastercard'], ['amex', 'American Express'], ['rupay', 'RuPay'], ['upi', 'UPI'], ['netbanking', 'Net banking']].map(function (p) {
        return '<img role="listitem" src="' + TC.img('payments/' + p[0] + '.svg') + '" alt="' + p[1] + '" width="52" height="32" loading="lazy" decoding="async">';
      }).join('') + '</div>' +
      '<div class="f_bottom"><p class="mb-0">© ' + new Date().getFullYear() + ' Thomas Cook (India) Limited. All rights reserved.</p>' +
      '<ul>' + li(TC.url('privacy-policy'), 'Privacy Policy') + li(TC.url('terms-of-use'), 'Terms of Use') + li(TC.url('cookie-policy'), 'Cookie Policy') + li(TC.url('disclaimer'), 'Disclaimer') + '</ul></div>' +
      '</div></footer><button type="button" class="back_toTop" aria-label="Back to top">' + TC.icon('arrow-up') + '</button>';
    ph.insertAdjacentHTML('afterend', html);
    ph.remove();
    document.addEventListener('click', function (e) {
      var tg = e.target.closest('.f_col_toggle');
      if (tg) { var exp = tg.getAttribute('aria-expanded') === 'true'; tg.setAttribute('aria-expanded', String(!exp)); document.getElementById(tg.getAttribute('aria-controls')).classList.toggle('open', !exp); }
      if (e.target.closest('.back_toTop')) {
        window.scrollTo({ top: 0, behavior: U.reducedMotion() ? 'auto' : 'smooth' });
        var main = document.getElementById('main');
        if (main) { main.setAttribute('tabindex', '-1'); main.focus({ preventScroll: true }); }
      }
    });
    var nf = document.querySelector('.newsletter_form');
    if (nf) TC.guardSubmit(nf, function (form) {
      return new Promise(function (res) {
        window.setTimeout(function () {
          form.querySelector('.nl_success').textContent = 'Thank you! You are now subscribed to cruise deals.';
          form.reset(); res();
        }, 600);
      });
    });
    TC.onScroll();
  };
})(window.TC, window, document);
