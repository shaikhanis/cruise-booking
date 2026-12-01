/* =====================================================================
   Sitemap – fills the data-driven link lists (cruises, destinations,
   themes, cruise lines, ships, blog articles). Fixed pages are static HTML.
   ===================================================================== */
$(function () {
  'use strict';
  function fill(sel, items) {
    $(sel).attr('aria-busy', 'false').html(items.map(function (x) {
      return '<li><a href="' + x.href + '">' + TC.esc(x.label) + '</a>' + (x.meta ? ' <span class="sm_meta">' + TC.esc(x.meta) + '</span>' : '') + '</li>';
    }).join(''));
  }
  TC.ready.then(function (d) {
    fill('#smCruises', d.cruises.map(function (c) { return { href: TC.url('cruise-details', { id: c.id }), label: c.title, meta: c.id }; }));
    fill('#smDestinations', d.destinations.map(function (x) { return { href: TC.url('search-result', { destination: x.id }), label: x.name + ' cruises' }; }));
    fill('#smThemes', d.themes.map(function (t) { return { href: TC.url('search-result', { theme: t.id }), label: t.name }; }));
    fill('#smLines', d.cruiseLines.map(function (l) { return { href: TC.url('cruise-lines') + '#' + l.id, label: l.name }; }));
    fill('#smShips', d.ships.map(function (s) { return { href: TC.url('search-result', { ship: s.id }), label: s.name, meta: (d.byId.lines[s.lineId] || {}).short }; }));
    fill('#smBlogs', d.blogs.map(function (b) { return { href: TC.url('blog-detail', { id: b.id }), label: b.title }; }));
  }).catch(function () {
    $('.sm_sub[aria-busy="true"]').attr('aria-busy', 'false').html('<li class="text_muted small">List unavailable – please refresh.</li>');
  });
});
