/* ========== About Us page ========== */
$(function () {
  $('#partnerLogos').html(new Array(7).join('<li><span class="skeleton d-block" style="height:72px"></span></li>'));

  TC.ready.then(function (d) {
    // Stats from live data
    $('#statLines').text(d.cruiseLines.length);
    $('#statDest').text(d.destinations.length);

    // Partner cruise line logos
    $('#partnerLogos').html(d.cruiseLines.map(function (l) {
      return '<li><a href="' + TC.url('cruise-lines') + '#' + l.id + '"><img src="' + TC.img(l.logo) + '" alt="' + TC.esc(l.name) + '" loading="lazy" width="320" height="120"><span class="visually-hidden"> – view ships</span></a></li>';
    }).join(''));
  });
});
