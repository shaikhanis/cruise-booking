/* =====================================================================
   40 · CAROUSELS – Owl Carousel and the Owl-powered hero
   ===================================================================== */
(function (TC, window, document) {
  'use strict';
  var U = TC.util;
  var $ = window.jQuery;
  var BREAKPOINTS = [0, 576, 992, 1400];
  var DEFAULT_PEEK = [24, 32, 40, 48];

  function slideOptions(value, peek) {
    var amount = Math.max(1, +value || 1);
    var items = Math.floor(amount);
    return {
      items: items,
      stagePadding: amount > items ? Math.max(peek, 28) : peek
    };
  }

  function peekAt(breakpoint) {
    var peek = DEFAULT_PEEK[0];
    BREAKPOINTS.forEach(function (width, index) { if (+breakpoint >= width) peek = DEFAULT_PEEK[index]; });
    return peek;
  }

  function responsiveOptions(options) {
    var result = {};
    if (options.responsive) {
      Object.keys(options.responsive).forEach(function (key) {
        var source = options.responsive[key] || {};
        var peek = source.stagePadding === undefined ? peekAt(key) : source.stagePadding;
        var mapped = typeof source.items === 'number' ? slideOptions(source.items, peek) : {};
        result[key] = U.extend({}, source, mapped);
        if (source.stagePadding !== undefined) result[key].stagePadding = source.stagePadding;
      });
      return result;
    }

    var perView = options.perView || [1, 2, 3, 4];
    var peek = options.peek || DEFAULT_PEEK;
    BREAKPOINTS.forEach(function (breakpoint, index) {
      result[breakpoint] = slideOptions(perView[Math.min(index, perView.length - 1)], peek[Math.min(index, peek.length - 1)]);
    });
    return result;
  }

  function labelSlides($root) {
    var slides = $root.find('.owl-item');
    var count = $root.find('.owl-item:not(.cloned)').length;
    slides.each(function (index) {
      var $slide = $(this);
      $slide.attr({ role: 'group', 'aria-roledescription': 'slide' });
      if (!$slide.hasClass('cloned')) $slide.attr('aria-label', (index + 1) + ' of ' + count);
    });
    $root.find('.owl-nav .owl-prev').attr({ type: 'button', role: 'button', 'aria-label': 'Previous slide' });
    $root.find('.owl-nav .owl-next').attr({ type: 'button', role: 'button', 'aria-label': 'Next slide' });
    $root.find('.owl-dot').each(function (index) {
      $(this).attr({ type: 'button', role: 'button', 'aria-label': 'Go to slide ' + (index + 1) });
    });
  }

  function loadVisibleSlides($root, event) {
    var slides = $root.find('.owl-item');
    if (!slides.length) return;
    var instance = event.relatedTarget;
    var start = event.item && event.item.index || 0;
    var visible = Math.ceil(event.page && event.page.size || instance.settings.items || 1) + 1;
    for (var i = 0; i < visible; i++) TC.loadImagesNow(slides.eq((start + i) % slides.length)[0]);
  }

  /**
   * Create an accessible, responsive Owl Carousel from a DOM node or jQuery object.
   * @param {Element|jQuery} el Carousel root
   * @param {Object} [opts] Owl options plus perView, peek, label, and autoplay interval aliases
   * @returns {Object|null} Owl Carousel instance
   */
  TC.carousel = function (el, opts) {
    el = el && el.jquery ? el[0] : el;
    if (!el) return null;
    if (!$ || !$.fn.owlCarousel) throw new Error('Owl Carousel is required before TC.carousel can initialize.');

    var $el = $(el);
    if ($el.hasClass('owl-loaded')) return $el.data('owl.carousel');
    opts = opts || {};
    var reduceMotion = U.reducedMotion();
    var autoplayInterval = typeof opts.autoplay === 'number' ? opts.autoplay : (opts.autoplayTimeout || 6000);
    var wantsAutoplay = opts.autoplay === true || typeof opts.autoplay === 'number' && opts.autoplay > 0;
    var label = opts.label || el.getAttribute('aria-label') || 'Carousel';
    var owlOptions = U.extend({
      items: 1,
      loop: false,
      margin: 16,
      stagePadding: 0,
      nav: true,
      dots: true,
      navElement: 'button',
      navText: [TC.icon('chevron-left'), TC.icon('chevron-right')],
      smartSpeed: reduceMotion ? 0 : 450,
      navSpeed: reduceMotion ? 0 : 450,
      dotsSpeed: reduceMotion ? 0 : 450,
      autoplay: false,
      autoplayTimeout: autoplayInterval,
      autoplayHoverPause: false,
      responsiveRefreshRate: 100,
      checkVisibility: true,
      responsive: responsiveOptions(opts)
    }, opts);
    delete owlOptions.perView;
    delete owlOptions.peek;
    delete owlOptions.label;
    delete owlOptions.arrows;
    owlOptions.responsive = responsiveOptions(opts);
    owlOptions.autoplay = false;
    owlOptions.loop = false;
    owlOptions.autoplayTimeout = autoplayInterval;
    if (opts.arrows !== undefined) owlOptions.nav = !!opts.arrows;

    if ($el.find('.cruise_card').length) $el.addClass('owl-nav-media-cruise');
    else if ($el.find('.dest_card').length) $el.addClass('owl-nav-media-destination');
    else if ($el.find('.offer_card').length) $el.addClass('owl-nav-media-offer');
    $el.addClass('owl-carousel');
    $el.attr({ role: 'region', 'aria-roledescription': 'carousel', 'aria-label': label, tabindex: '0' });
    $el.on('initialized.owl.carousel refreshed.owl.carousel translated.owl.carousel', function () {
      labelSlides($el);
    });
    $el.on('changed.owl.carousel translated.owl.carousel', function (event) {
      loadVisibleSlides($el, event);
    });
    $el.owlCarousel(owlOptions);
    TC.lazyImages(el);
    loadVisibleSlides($el, { relatedTarget: $el.data('owl.carousel'), item: { index: 0 }, page: { size: 1 } });

    var playing = false;
    var visible = !('IntersectionObserver' in window);
    var hovered = false;
    var focused = false;
    function syncAutoplay() {
      var instance = $el.data('owl.carousel');
      var atEnd = instance && !instance.settings.loop && instance.current() >= instance.maximum();
      var shouldPlay = wantsAutoplay && !atEnd && !reduceMotion && visible && !hovered && !focused && !document.hidden;
      if (shouldPlay && !playing) {
        $el.trigger('play.owl.autoplay', [autoplayInterval]);
        playing = true;
      } else if (!shouldPlay && playing) {
        $el.trigger('stop.owl.autoplay');
        playing = false;
      }
    }
    $el.on('changed.owl.carousel', syncAutoplay);
    if (wantsAutoplay) {
      el.addEventListener('pointerenter', function () { hovered = true; syncAutoplay(); });
      el.addEventListener('pointerleave', function () { hovered = false; syncAutoplay(); });
      el.addEventListener('focusin', function () { focused = true; syncAutoplay(); });
      el.addEventListener('focusout', function (event) {
        if (!el.contains(event.relatedTarget)) { focused = false; syncAutoplay(); }
      });
      document.addEventListener('visibilitychange', syncAutoplay);
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
          visible = entries[0].isIntersecting;
          syncAutoplay();
        }, { rootMargin: '100px 0px', threshold: 0.25 }).observe(el);
      }
      syncAutoplay();
    }

    el.addEventListener('keydown', function (event) {
      if (event.target !== el || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'ArrowRight') { event.preventDefault(); $el.trigger('next.owl.carousel'); }
      else if (event.key === 'ArrowLeft') { event.preventDefault(); $el.trigger('prev.owl.carousel'); }
      else if (event.key === 'Home') { event.preventDefault(); $el.trigger('to.owl.carousel', [0, reduceMotion ? 0 : 450]); }
      else if (event.key === 'End') {
        var count = $el.data('owl.carousel')._items.length;
        event.preventDefault();
        $el.trigger('to.owl.carousel', [Math.max(0, count - 1), reduceMotion ? 0 : 450]);
      }
    });
    return $el.data('owl.carousel');
  };

  TC.addScanner(function (root) {
    var scope = root || document;
    var elements = [];
    if (scope.matches && scope.matches('[data-carousel]')) elements.push(scope);
    Array.prototype.push.apply(elements, scope.querySelectorAll ? scope.querySelectorAll('[data-carousel]') : []);
    elements.forEach(function (el) {
      if (el.classList.contains('owl-loaded')) return;
      var options = { label: el.getAttribute('data-label') || 'Carousel' };
      if (el.getAttribute('data-per-view')) options.perView = el.getAttribute('data-per-view').split(',').map(Number);
      if (el.getAttribute('data-autoplay')) options.autoplay = +el.getAttribute('data-autoplay');
      if (el.getAttribute('data-loop') === 'false') options.loop = false;
      if (el.getAttribute('data-dots') === 'false') options.dots = false;
      if (el.getAttribute('data-nav') === 'false') options.nav = false;
      TC.carousel(el, options);
    });
  });

  /**
   * Owl-powered home carousel with cross-fade, autoplay, progress, and accessible controls.
   * @param {Element} root Home hero section
   * @param {{interval?:number}} [options]
   */
  function HeroCarousel(root, options) {
    if (!$ || !$.fn.owlCarousel) throw new Error('Owl Carousel is required before the hero can initialize.');
    this.root = root;
    this.carouselRoot = root.querySelector('.hero_carousel');
    if (!this.carouselRoot) throw new Error('The home hero is missing its Owl Carousel element.');
    this.$carousel = $(this.carouselRoot);
    this.slides = [].slice.call(this.carouselRoot.querySelectorAll('.hero_slide'));
    this.options = U.extend({ interval: 6500, speed: 500 }, options || {});
    this.index = 0;
    this.userPaused = U.reducedMotion();
    this.hover = false;
    this.focusWithin = false;
    this.inView = !('IntersectionObserver' in window);
    this.isPlaying = false;
    this.progressFrame = 0;
    this.progress = root.querySelector('.hero_progress span');
    this.caption = root.querySelector('.hero_caption');
    this.toggleButton = root.querySelector('[data-hero-toggle]');
    root.classList.add('hero_carousel_root');
    root.style.setProperty('--hero-interval', this.options.interval + 'ms');
    this.init();
  }
  HeroCarousel.prototype.init = function () {
    var self = this;
    this.$carousel.addClass('owl-carousel');
    this.$carousel.on('initialized.owl.carousel changed.owl.carousel translated.owl.carousel', function (event) {
      self.updateSlide(event);
    });
    this.$carousel.owlCarousel({
      items: 1,
      loop: false,
      margin: 0,
      nav: false,
      dots: true,
      dotsContainer: this.root.querySelector('.hero_dots'),
      autoplay: false,
      autoplayTimeout: this.options.interval,
      autoplayHoverPause: false,
      animateIn: U.reducedMotion() ? false : 'fadeIn',
      animateOut: U.reducedMotion() ? false : 'fadeOut',
      smartSpeed: U.reducedMotion() ? 0 : this.options.speed,
      touchDrag: true,
      mouseDrag: false
    });

    this.root.addEventListener('click', function (event) {
      var button = event.target.closest('[data-hero-toggle],[data-hero-prev],[data-hero-next]');
      if (!button || !self.root.contains(button)) return;
      if (button.hasAttribute('data-hero-toggle')) {
        if (self.index >= self.slides.length - 1) {
          self.userPaused = false;
          self.$carousel.trigger('to.owl.carousel', [0, self.options.speed]);
          self.restartProgress();
          return;
        }
        self.userPaused = !self.userPaused;
        if (!self.userPaused) { self.focusWithin = false; self.hover = false; }
        self.syncPause();
        self.restartProgress();
      } else {
        self.$carousel.trigger(button.hasAttribute('data-hero-next') ? 'next.owl.carousel' : 'prev.owl.carousel', [self.options.speed]);
      }
    });
    this.root.addEventListener('pointerenter', function (event) {
      if (event.pointerType === 'mouse') { self.hover = true; self.syncPause(); }
    });
    this.root.addEventListener('pointerleave', function () { self.hover = false; self.syncPause(); });
    this.root.addEventListener('focusin', function (event) {
      if (event.target.closest('.hero_controls')) { self.focusWithin = true; self.syncPause(); }
    });
    this.root.addEventListener('focusout', function (event) {
      if (event.target.closest('.hero_controls') && !event.target.closest('.hero_controls').contains(event.relatedTarget)) {
        self.focusWithin = false;
        self.syncPause();
      }
    });
    this.root.addEventListener('keydown', function (event) {
      // only slide when focus is on the carousel itself – never steal arrows from the search widget / pickers inside the hero
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.target.closest('input,textarea,select,[contenteditable="true"],.hero_search,.search_widget,.tc_field,.tc_popover,[role="listbox"],[role="grid"]')) return;
      if (event.key === 'ArrowRight') { event.preventDefault(); self.$carousel.trigger('next.owl.carousel', [self.options.speed]); }
      else if (event.key === 'ArrowLeft') { event.preventDefault(); self.$carousel.trigger('prev.owl.carousel', [self.options.speed]); }
    });
    document.addEventListener('visibilitychange', function () { self.syncPause(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        self.inView = entries[0].isIntersecting;
        self.syncPause();
      }, { threshold: 0.25 }).observe(this.root);
    }
    this.syncPause();
  };
  HeroCarousel.prototype.updateSlide = function (event) {
    var owl = event.relatedTarget || this.$carousel.data('owl.carousel');
    if (!owl || !this.slides.length) return;
    var position = event.item && event.item.index != null ? event.item.index : owl.current();
    var index = position == null ? 0 : owl.relative(position);
    this.index = Number.isFinite(index) && this.slides[index] ? index : 0;
    var current = this.slides[this.index];
    TC.loadImagesNow(current);
    TC.loadImagesNow(this.slides[(this.index + 1) % this.slides.length]);
    if (this.caption) {
      this.caption.innerHTML = TC.icon('map-pin', 'ic_gold') + '<span>' + TC.esc(current.getAttribute('data-caption') || '') + '</span>' +
        (current.getAttribute('data-href') ? ' <a class="link_slide" href="' + TC.esc(current.getAttribute('data-href')) + '">Explore' + TC.icon('arrow-right', 'ic_sm') + '</a>' : '');
      this.caption.setAttribute('aria-live', this.userPaused ? 'polite' : 'off');
    }
    var dots = this.root.querySelectorAll('.hero_dots .owl-dot');
    Array.prototype.forEach.call(dots, function (dot, index) {
      dot.setAttribute('aria-label', 'Show hero slide ' + (index + 1));
      if (index === this.index) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    }, this);
    this.restartProgress();
  };
  HeroCarousel.prototype.restartProgress = function () {
    var self = this;
    this.root.classList.remove('is_playing');
    if (this.progressFrame) window.cancelAnimationFrame(this.progressFrame);
    this.progressFrame = window.requestAnimationFrame(function () {
      self.progressFrame = 0;
      self.syncPause();
    });
  };
  HeroCarousel.prototype.syncPause = function () {
    var atEnd = this.index >= this.slides.length - 1;
    var shouldPlay = !this.userPaused && !atEnd && !this.hover && !this.focusWithin && this.inView && !document.hidden;
    this.root.classList.toggle('is_paused', !shouldPlay);
    if (this.toggleButton) {
      this.toggleButton.setAttribute('aria-label', atEnd ? 'Restart slideshow' : (this.userPaused ? 'Play slideshow' : 'Pause slideshow'));
      this.toggleButton.innerHTML = TC.icon(atEnd || this.userPaused ? 'play' : 'pause');
    }
    if (shouldPlay && !this.isPlaying) {
      this.$carousel.trigger('play.owl.autoplay', [this.options.interval]);
      this.isPlaying = true;
    } else if (!shouldPlay && this.isPlaying) {
      this.$carousel.trigger('stop.owl.autoplay');
      this.isPlaying = false;
    }
    if (shouldPlay) this.root.classList.add('is_playing');
    else this.root.classList.remove('is_playing');
  };
  TC.HeroCarousel = HeroCarousel;
})(window.TC, window, document);
