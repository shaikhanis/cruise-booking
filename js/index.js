/* =====================================================================
   Thomas Cook Cruise – index.js  (home page)

   The search bar, sliders, FAQ accordion and scroll reveal are handled
   by common.js. This file only adds the hero scroll effect.
   ===================================================================== */

$(document).ready(function () {

    // ===============================
    // Hero Section Scroll Animation
    // While the first screen scrolls away, the hero photo is clipped in
    // slightly (clip-path in index.css reads --hero-progress, 0 → 1).
    // ===============================

    var $hero = $(".home-hero");
    var isTicking = false;

    function updateHeroProgress() {
        var heroHeight = $hero.outerHeight() || 1;
        var progress = Math.min(Math.max(window.scrollY / heroHeight, 0), 1);

        $hero[0].style.setProperty("--hero-progress", progress.toFixed(3));
        isTicking = false;
    }

    function requestHeroUpdate() {
        // At most one update per animation frame
        if (!isTicking) {
            isTicking = true;
            window.requestAnimationFrame(updateHeroProgress);
        }
    }

    if ($hero.length && !TC.prefersReducedMotion.matches) {
        $(window).on("scroll", requestHeroUpdate);
        updateHeroProgress();
    }

});
