/* =====================================================================
   404 page – renders the cruise search widget.
   ===================================================================== */
$(function () {
  'use strict';
  TC.ready.then(function (d) {
    TC.searchWidget('#nfSearch', d);
  }).catch(function () {
    $('#nfSearch').html('<a class="btn btn_accent btn_lg" href="' + TC.url('search-result') + '">Search cruises</a>');
  });
});
