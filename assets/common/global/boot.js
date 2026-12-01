/* Boot (render-path, < 1 KB): runs right after the async stylesheet links in <head>.
   1. marks <html class="js"> so scroll-reveal hidden states apply only when JS is running
   2. switches media="print" async stylesheets to "all" once loaded (critical CSS is inlined) */
(function (d) {
  'use strict';
  d.documentElement.classList.add('js');
  var links = d.querySelectorAll('link[data-async-css]');
  function on(l) { l.media = 'all'; }
  for (var i = 0; i < links.length; i++) {
    var l = links[i];
    if (l.sheet) on(l);
    else l.addEventListener('load', on.bind(null, l));
  }
  // safety net for browsers that never fire load on print stylesheets
  setTimeout(function () { for (var k = 0; k < links.length; k++) on(links[k]); }, 3000);
})(document);
