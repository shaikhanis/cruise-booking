/* ========== Blog detail page ========== */
$(function () {
  /* Editorial extras per article: quick tips + how to pick related cruises */
  var EXTRA = {
    'first-cruise-guide': { tips: ['Book 4–6 months ahead for the best cabin choice.', 'Pick a 3–5 night sailing to try cruising before a longer voyage.', 'Arrive at the port city a day early to avoid missed sailings.', 'Check what is included in the fare before budgeting extras.'], match: { sort: 'rating' } },
    'cruise-packing-list': { tips: ['Pack one smart outfit per formal night.', 'Carry a day bag for shore excursions and sea days.', 'Keep passports, tickets and medicines in your hand luggage.', 'Bring a reusable bottle and reef-safe sunscreen.'], match: { theme: 'short-getaway' } },
    'norwegian-fjords-guide': { tips: ['June to August brings the longest days and full waterfalls.', 'Layers and a waterproof jacket are essential, even in summer.', 'Book a fjord-side cabin early – starboard and port views differ by route.', 'Reserve popular rail and hiking excursions in advance.'], match: { destination: 'norwegian-fjords' } },
    'family-cruise-tips': { tips: ['Choose connecting or family cabins for more space.', 'Register kids for the kids club on embarkation day.', 'School holidays sell out fast – book early for May and Diwali.', 'Pack swimwear in hand luggage for an early pool visit.'], match: { theme: 'family' } },
    'food-at-sea': { tips: ['Add your meal preference (veg, Jain) on the passenger details page.', 'Remind the maître d\' on day one so the galley can plan ahead.', 'Ask about Indian dishes at the buffet – many ships offer them daily.', 'Carry small dry snacks for long shore days.'], match: { line: 'pearl-orient' } },
    'southeast-asia-cruises': { tips: ['Combine 2 nights in Singapore with a 3–4 night cruise.', 'December to April has the calmest seas.', 'Check visa rules for each port of call before you book.', 'Light cotton clothing and an umbrella work all year.'], match: { destination: 'southeast-asia' } }
  };
  var DEFAULT_TIPS = ['Compare cabin categories before booking.', 'Check passport validity and visa needs early.', 'Talk to our cruise experts for personalised advice.'];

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
  function setMeta(title, desc) {
    document.title = title;
    $('meta[name="description"]').attr('content', desc);
    $('meta[property="og:title"]').attr('content', title);
    $('meta[property="og:description"]').attr('content', desc);
  }

  TC.ready.then(function (d) {
    var posts = d.blogs.slice().sort(function (a, b) { return b.date < a.date ? -1 : (b.date > a.date ? 1 : 0); });
    var id = TC.qs('id');
    var idx = -1;
    posts.forEach(function (b, i) { if (b.id === id) idx = i; });
    var $post = $('#post').attr('aria-busy', 'false');

    /* ========== Not found ========== */
    if (idx === -1) {
      setMeta('Article not found | Thomas Cook Cruises Blog', 'The article you are looking for is not available. Browse more cruise tips and guides on our blog.');
      $('#postTitle').text('Article not found');
      $('#postCategory').text('Cruise Blog');
      $('#crumbCurrent').text('Not found');
      $('#postMeta').remove();
      $('#postBody').html('<div class="section_gap"><div class="empty_state"><img src="' + TC.img('hero/404-ship.svg') + '" alt="" width="160" height="110"><h2 class="h3">We couldn\'t find that article</h2><p>The link may be incorrect or the article may have moved. Explore our latest cruise tips and guides instead.</p><a class="btn btn_primary" href="' + TC.url('blogs') + '">Browse all articles</a></div></div>');
      return;
    }

    var b = posts[idx];
    var extra = EXTRA[b.id] || { tips: DEFAULT_TIPS, match: { sort: 'rating' } };
    setMeta(b.title + ' | Thomas Cook Cruises Blog', b.excerpt);

    /* ========== Header ========== */
    $('#crumbCurrent').text(b.title);
    $('#postCategory').text(b.category);
    $('#postTitle').text(b.title);
    $('#postMeta').html(
      '<li>' + TC.icon('user-gold', 'ic_sm') + '<span>By ' + TC.esc(b.author) + '</span></li>' +
      '<li>' + TC.icon('calendar-gold', 'ic_sm') + '<time datetime="' + TC.esc(b.date) + '">' + TC.fmt.date(b.date) + '</time></li>' +
      '<li>' + TC.icon('clock-gold', 'ic_sm') + '<span>' + b.readTime + ' min read</span></li>');

    /* ========== Body ========== */
    var paras = (b.content || []).map(function (p, i) { return '<p' + (i === 0 ? ' class="lead_para"' : '') + '>' + TC.esc(p) + '</p>'; });
    var tipsBox = '<aside class="quick_tips" aria-labelledby="tipsTitle"><h2 id="tipsTitle">' + TC.icon('info-primary') + 'Quick tips</h2><ul>' +
      extra.tips.map(function (t) { return '<li>' + TC.icon('check-circle-primary', 'ic_sm') + '<span>' + TC.esc(t) + '</span></li>'; }).join('') + '</ul></aside>';
    if (paras.length > 2) paras.splice(2, 0, tipsBox); else paras.push(tipsBox);

    var older = posts[idx + 1], newer = posts[idx - 1];
    var pager = '<nav class="post_pager" aria-label="More articles">' +
      (older ? '<a class="pg_prev" href="' + TC.url('blog-detail', { id: older.id }) + '" rel="prev"><span class="pg_lbl">' + TC.icon('chevron-left-primary', 'ic_sm') + 'Previous post</span><strong>' + TC.esc(older.title) + '</strong></a>' : '<span></span>') +
      (newer ? '<a class="pg_next" href="' + TC.url('blog-detail', { id: newer.id }) + '" rel="next"><span class="pg_lbl">Next post' + TC.icon('chevron-right-primary', 'ic_sm') + '</span><strong>' + TC.esc(newer.title) + '</strong></a>' : '<span></span>') +
      '</nav>';

    var canShare = typeof navigator.share === 'function';
    var mail = 'mailto:?subject=' + encodeURIComponent(b.title) + '&body=' + encodeURIComponent(b.excerpt + '\n\n' + window.location.href);
    var share = '<section class="share_box" aria-labelledby="shareTitle"><h2 id="shareTitle" class="side_title">Share this article</h2><div class="share_btns">' +
      '<button type="button" class="btn btn_light btn_sm" id="copyLink">' + TC.icon('share-primary', 'ic_sm') + 'Copy link</button>' +
      (canShare ? '<button type="button" class="btn btn_light btn_sm" id="nativeShare">' + TC.icon('share-primary', 'ic_sm') + 'Share…</button>' : '') +
      '<a class="btn btn_light btn_sm" href="' + TC.esc(mail) + '">' + TC.icon('mail-primary', 'ic_sm') + 'Email</a>' +
      '</div></section>';

    $('#postBody').html('<div class="post_layout">' +
      '<div class="post_main">' +
      '<figure class="post_hero"><img src="' + TC.img(b.image) + '" alt="' + TC.esc('Illustration for ' + b.title) + '" width="800" height="500"></figure>' +
      '<div class="post_content">' + paras.join('') + '</div>' +
      '<div class="post_end"><span class="badge_tag soft">' + TC.esc(b.category) + '</span><span class="text_muted small">Last updated <time datetime="' + TC.esc(b.date) + '">' + TC.fmt.date(b.date) + '</time></span></div>' +
      pager +
      '</div>' +
      '<aside class="post_aside" aria-label="Article tools">' +
      '<div class="author_box"><span class="avatar_chip au_chip" aria-hidden="true">' + TC.esc(b.author.charAt(0)) + '</span><div><strong>' + TC.esc(b.author) + '</strong><span>Thomas Cook cruise experts share first-hand advice to help you plan with confidence.</span></div></div>' +
      share +
      '<div class="side_cta"><h2>Plan your cruise</h2><p>Talk to a cruise expert on <a href="' + TC.config.phoneHref + '">' + TC.esc(TC.config.phone) + '</a> or search sailings online.</p><a class="btn btn_accent btn_block" href="' + TC.url('search-result') + '">Search cruises</a></div>' +
      '</aside></div>');

    $('#copyLink').on('click', function () {
      copyText(window.location.href).then(function (ok) { TC.toast(ok ? 'Link copied to clipboard.' : 'Could not copy the link. Please copy it from the address bar.', ok ? 'success' : 'error'); });
    });
    $('#nativeShare').on('click', function () {
      navigator.share({ title: b.title, text: b.excerpt, url: window.location.href }).catch(function () { /* user cancelled */ });
    });

    /* ========== Related cruises ========== */
    var m = extra.match, picks = d.cruises.filter(function (c) {
      if (m.destination) return c.destinationId === m.destination;
      if (m.theme) return c.themes.indexOf(m.theme) > -1;
      if (m.line) return c.lineId === m.line;
      return true;
    }).sort(function (a, c) { return c.rating - a.rating; });
    if (picks.length < 3) picks = picks.concat(d.cruises.filter(function (c) { return picks.indexOf(c) === -1; }).sort(function (a, c) { return c.rating - a.rating; }));
    picks = picks.slice(0, 3);
    $('#relCruises').html(picks.map(function (c) { return '<div class="col-12 col-md-6 col-lg-4">' + TC.cruiseCard(c, d) + '</div>'; }).join(''));
    $('#relCruiseSection').prop('hidden', false);

    /* ========== Related posts ========== */
    var rel = posts.filter(function (x) { return x.id !== b.id && x.category === b.category; })
      .concat(posts.filter(function (x) { return x.id !== b.id && x.category !== b.category; })).slice(0, 3);
    $('#relPosts').html(rel.map(function (x) {
      return '<div class="col-12 col-md-6 col-lg-4"><article class="blog_card"><div class="b_media"><img src="' + TC.img(x.image) + '" alt="" loading="lazy" width="800" height="500"></div>' +
        '<div class="b_body"><span class="badge_tag soft align-self-start">' + TC.esc(x.category) + '</span><h3><a href="' + TC.url('blog-detail', { id: x.id }) + '">' + TC.esc(x.title) + '</a></h3><p>' + TC.esc(x.excerpt) + '</p>' +
        '<div class="b_meta mt-auto"><time datetime="' + TC.esc(x.date) + '">' + TC.fmt.date(x.date) + '</time><span>' + x.readTime + ' min read</span></div></div></article></div>';
    }).join(''));
    $('#relPostSection').prop('hidden', !rel.length);
  });
});
