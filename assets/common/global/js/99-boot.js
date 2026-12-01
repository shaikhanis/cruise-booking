/* =====================================================================
   99 · BOOT – load data, render partials, first scan.
   Pages use:  TC.ready.then(function (d) { … });
   ===================================================================== */
(function (TC, window, document) {
  'use strict';
  TC.scan(document);
  /** @type {Promise<Object>} resolves with indexed data after header/footer render */
  TC.ready = TC.loadData().then(function (d) {
    TC.data = d;
    TC.renderHeader(d);
    TC.renderFooter(d);
    return d;
  });
  TC.ready.catch(function (err) {
    if (window.console) console.warn('[TC] ' + err.message);
    var ph = document.getElementById('site-header');
    if (ph) ph.outerHTML = '<header class="header"><nav class="container nav_bar" aria-label="Main"><a class="brand" href="' + TC.url('') + '"><img src="' + TC.img('common-img/logo.png') + '" alt="Thomas Cook" width="160" height="30"></a><a href="' + TC.url('sitemap') + '">Sitemap</a></nav></header>';
  });
})(window.TC, window, document);
