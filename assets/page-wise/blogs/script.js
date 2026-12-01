/* ========== Blog listing page ========== */
$(function () {
  $('#blogGrid').html(TC.skeletonCards(4, 'col-12 col-md-6'));

  TC.ready.then(function (d) {
    var posts = d.blogs.slice().sort(function (a, b) { return b.date < a.date ? -1 : (b.date > a.date ? 1 : 0); });
    var featured = posts[0];
    var state = { cat: 'All', q: '' };

    function meta(b) {
      return '<span>' + TC.icon('calendar-primary', 'ic_sm') + '<time datetime="' + TC.esc(b.date) + '">' + TC.fmt.date(b.date) + '</time></span>' +
        '<span>' + TC.icon('clock-primary', 'ic_sm') + b.readTime + ' min read</span>';
    }

    /* ========== Featured post ========== */
    if (featured) {
      $('#featuredPost').html('<article class="featured_post">' +
        '<div class="fp_media"><img src="' + TC.img(featured.image) + '" alt="" width="800" height="500"></div>' +
        '<div class="fp_body"><div class="fp_tags"><span class="badge_tag bestseller">Featured</span><span class="badge_tag soft">' + TC.esc(featured.category) + '</span></div>' +
        '<h3><a href="' + TC.url('blog-detail', { id: featured.id }) + '">' + TC.esc(featured.title) + '</a></h3>' +
        '<p>' + TC.esc(featured.excerpt) + '</p>' +
        '<div class="b_meta">' + meta(featured) + '<span>' + TC.icon('user-primary', 'ic_sm') + TC.esc(featured.author) + '</span></div>' +
        '<span class="btn btn_primary fp_btn" aria-hidden="true">Read article ' + TC.icon('arrow-right-white', 'ic_sm') + '</span>' +
        '</div></article>');
    }

    /* ========== Category filters ========== */
    var cats = ['All'].concat(posts.map(function (b) { return b.category; }).filter(function (v, i, a) { return a.indexOf(v) === i; }));
    $('#catFilters').html(cats.map(function (c) {
      return '<button type="button" class="filter_chip" data-cat="' + TC.esc(c) + '" aria-pressed="' + (c === 'All') + '">' + TC.esc(c === 'All' ? 'All topics' : c) + '</button>';
    }).join(''));

    /* ========== Grid ========== */
    function card(b) {
      return '<div class="col-12 col-md-6"><article class="blog_card">' +
        '<div class="b_media"><img src="' + TC.img(b.image) + '" alt="" loading="lazy" width="800" height="500"></div>' +
        '<div class="b_body"><span class="badge_tag soft align-self-start">' + TC.esc(b.category) + '</span>' +
        '<h3><a href="' + TC.url('blog-detail', { id: b.id }) + '">' + TC.esc(b.title) + '</a></h3>' +
        '<p>' + TC.esc(b.excerpt) + '</p>' +
        '<div class="b_meta mt-auto">' + meta(b) + '</div></div></article></div>';
    }
    function render() {
      var q = state.q.toLowerCase();
      var filtering = state.cat !== 'All' || q;
      var list = posts.filter(function (b) {
        if (!filtering && featured && b.id === featured.id) return false;
        if (state.cat !== 'All' && b.category !== state.cat) return false;
        return !q || (b.title + ' ' + b.excerpt + ' ' + b.category).toLowerCase().indexOf(q) > -1;
      });
      $('#blogGrid').attr('aria-busy', 'false').html(list.length ? list.map(card).join('') :
        '<div class="col-12"><div class="empty_state"><img src="' + TC.img('hero/404-ship.svg') + '" alt="" width="160" height="110" loading="lazy"><h3>No articles found</h3><p>We couldn\'t find articles matching ' + (q ? '“' + TC.esc(state.q) + '”' : 'this topic') + '. Try another keyword or topic.</p><button type="button" class="btn btn_outline" id="clearFilters">Clear filters</button></div></div>');
      var n = list.length;
      $('#blogCount').text(filtering
        ? n + ' article' + (n === 1 ? '' : 's') + ' found' + (state.cat !== 'All' ? ' in ' + state.cat : '') + (q ? ' for “' + state.q + '”' : '')
        : 'Showing ' + n + ' more article' + (n === 1 ? '' : 's'));
      $('#catFilters .filter_chip').each(function () { $(this).attr('aria-pressed', String($(this).data('cat') === state.cat)); });
    }
    $('#catFilters').on('click', '.filter_chip', function () { state.cat = String($(this).data('cat')); render(); });
    var t;
    $('#blogSearch').on('input', function () {
      var v = $.trim($(this).val()); clearTimeout(t);
      t = setTimeout(function () { state.q = v; render(); }, 200);
    });
    $('#blogSearchForm').on('submit', function (e) { e.preventDefault(); state.q = $.trim($('#blogSearch').val()); render(); });
    $('#blogGrid').on('click', '#clearFilters', function () {
      state = { cat: 'All', q: '' }; $('#blogSearch').val(''); render(); $('#blogSearch').trigger('focus');
    });
    render();

    /* ========== Popular posts (sidebar) ========== */
    var popular = posts.slice().sort(function (a, b) { return b.readTime - a.readTime; }).slice(0, 4);
    $('#popularPosts').html(popular.map(function (b) {
      return '<li><a href="' + TC.url('blog-detail', { id: b.id }) + '"><img src="' + TC.img(b.image) + '" alt="" loading="lazy" width="88" height="66">' +
        '<span><strong>' + TC.esc(b.title) + '</strong><small>' + TC.esc(b.category) + ' · ' + b.readTime + ' min read</small></span></a></li>';
    }).join(''));
  });
});
