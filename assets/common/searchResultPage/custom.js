// ===============================
// Mobile Menu Toggle
// ===============================
$(document).ready(function () {
    $('.menu_btn').click(function () {
        $('.mobile_menu').addClass('open');
        $('body').addClass('menu-open');

        if ($('.custom-backdrop[data-backdrop-for="menu"]').length === 0) {
            const $backdrop = $('<div class="custom-backdrop fade" data-backdrop-for="menu"></div>');
            $('body').append($backdrop);

            // Delay adding 'show' to trigger fade-in transition
            setTimeout(() => {
                $backdrop.addClass('show');
            }, 10); // 10ms delay is enough to trigger transition
        }
    });

    function closeMenu() {
        $('.mobile_menu').removeClass('open');
        $('body').removeClass('menu-open');

        const $backdrop = $('.custom-backdrop[data-backdrop-for="menu"]');
        $backdrop.removeClass('show');

        // Remove from DOM after fade-out completes (150ms = CSS duration)
        setTimeout(() => {
            $backdrop.remove();
        }, 150);
    }

    $(document).on('click', '.custom-backdrop[data-backdrop-for="menu"], .btn_close', closeMenu);
});

// ===============================
// Chat Widget Toggle
// ===============================
$(document).ready(function () {
    let isVisible = false;

    $(window).on("scroll", function () {
        // 1. Fixed button show/hide on scroll
        if ($(this).scrollTop() > 100) {
            if (!isVisible) {
                $(".fixed_btn").css("display", "flex").hide().slideDown(300);
                isVisible = true;
            }
        } else {
            if (isVisible) {
                $(".fixed_btn").slideUp(300, function () {
                    $(this).css("display", "none");
                });
                isVisible = false;
            }
        }

        // 2. Close chat widget on scroll if open
        if ($(".toggle-btn").hasClass("active") && $(".chat-widget").hasClass("open")) {
            $(".toggle-btn").removeClass("active");
            $(".chat-widget").removeClass("open");
        }
    });

    // Toggle chat widget manually
    $(".toggle-btn").on("click", function () {
        $(this).toggleClass("active");
        $(".chat-widget").toggleClass("open");
    });
});

// ===============================
// Navigation Menu Image Switcher
// ===============================
$(document).ready(function () {
    function switchImage($img, from, to) {
        const src = $img.attr("src");
        if (src && src.includes(from)) {
            $img.attr("src", src.replace(from, to));
        }
    }

    const $navItems = $(".header .nav-item");
    const $firstNav = $navItems.first();

    // Set first nav active
    $navItems.removeClass("active");
    $firstNav.addClass("active");
    switchImage($firstNav.find("> a > span > img"), "-01.svg", "-02.svg");

    // Handle top-level nav item click
    $navItems.on("click", function (e) {
        e.stopPropagation();

        // Reset all navs
        $navItems.removeClass("active");
        $navItems.find("> a > span > img").each(function () {
            switchImage($(this), "-02.svg", "-01.svg");
        });

        // Set current active
        $(this).addClass("active");
        switchImage($(this).find("> a > span > img"), "-01.svg", "-02.svg");

        // Close all submenus
        $(".submenu-list .dropdown-item").removeClass("active");
        $(".submenu-list").removeClass("open");
        $(".submenu-list .dropdown-item img").each(function () {
            switchImage($(this), "-02.svg", "-01.svg");
        });
    });

    // Handle sub-menu and nested-dropdown item click
    $(".submenu-list .dropdown-item").on("click", function (e) {
        e.preventDefault();
        e.stopPropagation();

        const $clicked = $(this);
        const $submenu = $clicked.closest(".submenu-list");
        const $allDropdownItems = $submenu.find(".dropdown-item");
        const $clickedImg = $clicked.find("img").first();

        const isNested = $clicked.closest(".nested-dropdown").length > 0;
        const isActive = $clicked.hasClass("active");

        if (isNested) {
            const $nestedDropdown = $clicked.closest(".nested-dropdown");

            if (isActive) {
                // Toggle off
                $clicked.removeClass("active");
                $nestedDropdown.removeClass("open");
                switchImage($clickedImg, "-02.svg", "-01.svg");
            } else {
                // Remove all actives from this nested-dropdown only
                $nestedDropdown.find(".dropdown-item").removeClass("active").find("img").each(function () {
                    switchImage($(this), "-02.svg", "-01.svg");
                });

                // Add active and open
                $clicked.addClass("active");
                $nestedDropdown.addClass("open");
                $clicked.parents(".dropdown-item").addClass("active");
                switchImage($clickedImg, "-01.svg", "-02.svg");
            }

        } else {
            if (isActive) {
                // Toggle off
                $clicked.removeClass("active");
                $clicked.next(".nested-dropdown").removeClass("open");
                switchImage($clickedImg, "-02.svg", "-01.svg");
            } else {
                // Remove all others
                $allDropdownItems.not($clicked).removeClass("active").find("img").each(function () {
                    switchImage($(this), "-02.svg", "-01.svg");
                });

                // Add active
                $clicked.addClass("active");
                switchImage($clickedImg, "-01.svg", "-02.svg");

                // Open nested dropdown if exists
                const $childDropdown = $clicked.next(".nested-dropdown");
                if ($childDropdown.length) {
                    $childDropdown.addClass("open");
                }
            }
        }
    });



    // Hover effects
    $(".submenu-list .dropdown-item").hover(
        function () {
            const $img = $(this).find("img").first();
            if (!$(this).hasClass("active")) {
                switchImage($img, "-01.svg", "-02.svg");
            }
        },
        function () {
            const $img = $(this).find("img").first();
            if (!$(this).hasClass("active")) {
                switchImage($img, "-02.svg", "-01.svg");
            }
        }
    );

    $navItems.hover(
        function () {
            const $img = $(this).find("> a > span > img");
            if (!$(this).hasClass("active")) {
                switchImage($img, "-01.svg", "-02.svg");
            }
        },
        function () {
            const $img = $(this).find("> a > span > img");
            if (!$(this).hasClass("active")) {
                switchImage($img, "-02.svg", "-01.svg");
            }
        }
    );

    // Close on outside click
    $(document).on("click", function (e) {
        if (
            !$(e.target).closest(".header .nav-item").length &&
            !$(e.target).closest(".submenu-list").length
        ) {
            $navItems.removeClass("active");
            $navItems.find("> a > span > img").each(function () {
                switchImage($(this), "-02.svg", "-01.svg");
            });

            $(".submenu-list .dropdown-item").removeClass("active");
            $(".submenu-list").removeClass("open");
            $(".submenu-list .dropdown-item img").each(function () {
                switchImage($(this), "-02.svg", "-01.svg");
            });
        }
    });
});

// ===============================
// Filters Tab Slider: Slider Position and Width Update on Button Click
// ===============================
$(document).ready(function () {
    $(".filters_tab").each(function () {
        const $tab = $(this);
        const $slider = $tab.find(".slider");
        const $buttons = $tab.find(".btn");

        // Agar koi button pehle se active nahi hai toh pehla button active kar do by default
        if ($buttons.filter(".active").length === 0) {
            $buttons.first().addClass("active");
        }

        function updateSlider($btn) {
            if ($btn.length) {
                $slider.css({
                    left: $btn.position().left + "px",
                    width: $btn.outerWidth() + "px"
                });
            }
        }

        // Initialize slider position on the active button
        updateSlider($buttons.filter(".active"));

        // Button click event per slider update and active class set karo
        $buttons.on("click", function () {
            $buttons.removeClass("active");
            const $thisBtn = $(this);
            $thisBtn.addClass("active");
            updateSlider($thisBtn);
        });

        // Window resize par bhi slider update karna zaruri hota hai
        $(window).on('resize', function () {
            updateSlider($buttons.filter(".active"));
        });
    });
});

// ===============================
// FAQ Accordion: Toggle active class based on clicked accordion button
// ===============================
$(document).ready(function () {
    jQuery('.faq_section .accordion-button').on('click', function () {
        jQuery('.faq_section .accordion-item').removeClass('active');
        let parentItem = jQuery(this).closest('.accordion-item');
        if (!jQuery(this).hasClass('collapsed')) {
            parentItem.addClass('active');
        }
    });
});

// ===============================
// Back to Top Button Smooth Scroll
// ===============================
$(document).ready(function () {
    $('.back_toTop').click(function () {
        $("html, body").animate({ scrollTop: "0" }, 500);
    });
});

// ---------------------------
// App Strip Close Button
// ---------------------------
$(document).ready(function () {
    $("#closeBtn").on("click", function () {
        $(".app_strip").animate({ top: "-100px", opacity: 0 }, 300, function () {
            $(this).hide();
        });
    });
});

// --------------------------------
// Login Popup - Step Switcher, OTP Input, Button Enable
// --------------------------------
$(document).ready(function () {
    const $popup = $('.login_popup');
    let closeTimer = null;

    // ---------- Update Login UI Based on Local Storage ----------
    function updateLoginUI() {
        if (localStorage.getItem('isLoggedIn') === 'true') {
            $('.header .before_login').hide();
            $('.header .after_login').show();
        } else {
            $('.header .before_login').show();
            $('.header .after_login').hide();
        }
    }
    updateLoginUI();

    // ---------- Step Switcher Logic ----------
    let currentStep = 0;
    const $steps = $popup.find('.login_cntr');
    $steps.hide().css('opacity', 1);
    $steps.eq(0).css('display', 'flex').show();

    $popup.find('.btn_primary').click(function () {
        if (currentStep < $steps.length - 1) {
            $steps.eq(currentStep).fadeOut(300, function () {
                currentStep++;
                $steps.eq(currentStep).css('display', 'flex').fadeIn(300);

                // Auto close modal if success block shown
                if ($steps.eq(currentStep).hasClass('submit_successfully')) {
                    closeTimer = setTimeout(() => {
                        $('#loginModal').modal('hide');
                    }, 2000);
                }
            });
        }
    });

    // ---------- On Modal Hide ----------
    $('#loginModal').on('hidden.bs.modal', function () {
        if ($steps.eq(currentStep).hasClass('submit_successfully')) {
            localStorage.setItem('isLoggedIn', 'true');
            updateLoginUI();
        }
        if (closeTimer) {
            clearTimeout(closeTimer);
            closeTimer = null;
        }
    });

    // ---------- Log Out Click ----------
    $('.header .btn_logout').on('click', function (e) {
        e.preventDefault();
        localStorage.removeItem('isLoggedIn');
        updateLoginUI();
        location.reload();
    });

    // ---------- Phone/Email Input Validation and intlTelInput Init ----------
    $('.phoneEmail_field').each(function () {
        const $field = $(this);
        const $input = $field.find('input.form-control');
        const $stepBlock = $field.closest('.login_cntr');
        const $btn = $stepBlock.find('.btn_primary');

        // Remove previous intlTelInput if any
        $input.removeClass('phone_number').removeAttr('style').unwrap('.iti');
        let itiInitialized = false;

        function validateEmail(v) {
            return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
        }
        function validatePhone(v) {
            return /^\d{10}$/.test(v.trim());
        }
        function checkValid() {
            const val = $input.val().trim();
            const valid = $input.hasClass('phone_number') ? validatePhone(val) : validateEmail(val);
            $btn.prop('disabled', !valid);
        }

        $input.on('input', function () {
            let val = $input.val();
            const cursor = $input[0].selectionStart;

            if (val.length === 1) {
                if (/^\d$/.test(val)) {
                    $input.addClass('phone_number');
                    if (!itiInitialized) {
                        $input.intlTelInput({ initialCountry: "in", separateDialCode: true });
                        itiInitialized = true;
                        $input.focus()[0].setSelectionRange(cursor, cursor);
                    }
                } else {
                    $input.removeClass('phone_number');
                    if (itiInitialized) {
                        $input.intlTelInput("destroy");
                        itiInitialized = false;
                    }
                    $input.removeAttr("style");
                    if ($input.parent().hasClass('iti')) $input.unwrap();
                    $input.focus()[0].setSelectionRange(cursor, cursor);
                }
            }

            if ($input.hasClass('phone_number')) {
                val = val.replace(/\D/g, '').slice(0, 10);
                $input.val(val);
            }

            checkValid();
        });

        checkValid();
    });

    // ---------- OTP Autofocus & Validation ----------
    $popup.find('.otp_fill').each(function () {
        const $otpContainer = $(this);
        const $inputs = $otpContainer.find('input');
        const $stepBlock = $otpContainer.closest('.login_cntr');
        const $btn = $stepBlock.find('.btn_primary');

        function checkOTPComplete() {
            let allFilled = true;
            $inputs.each(function () {
                const val = $(this).val().trim();
                if (val.length !== 1 || !/^\d$/.test(val)) {
                    allFilled = false;
                    return false; // break
                }
            });
            $btn.prop('disabled', !allFilled);
        }

        $inputs.on('input', function () {
            this.value = this.value.replace(/[^0-9]/g, '').slice(0, 1);
            if (this.value.length === 1) {
                $(this).next('input').focus();
            }
            checkOTPComplete();
        });

        $inputs.on('paste', function (e) {
            e.preventDefault();
            const paste = (e.originalEvent.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '');
            $inputs.each(function (i) {
                $(this).val(paste[i] || '');
            });
            checkOTPComplete();
        });

        checkOTPComplete();
    });
});

// ---------------------------
// Custom Select Dropdown
// ---------------------------
$(document).ready(function () {
    $('.select_dropdown').each(function () {
        var $this = $(this);
        var $wrapper = $this.closest('.select_wrapper');
        var $options = $this.find('option');

        $this.addClass('hide-select');

        // ✅ Conditionally add readonly
        var isStateSelect = $this.hasClass('select_state');
        var readonlyAttr = isStateSelect ? '' : 'readonly';
        $this.after(`<input type="text" class="custom_select" autocomplete="off" ${readonlyAttr}>`);

        var $customSelect = $this.next('.custom_select');
        var $optionList = $('<ul class="select_options" />').insertAfter($customSelect);

        $options.each(function () {
            var $opt = $(this);
            if (!$opt.prop('hidden')) {
                var listItem = $('<li />', {
                    'data-val': $opt.val(),
                    class: $opt.prop('disabled') ? 'disabled' : ''
                });

                var optionHTML = $opt.html();
                listItem.html(optionHTML);
                $optionList.append(listItem);
            }
        });

        var $optionItems = $optionList.find('li');

        // ✅ Toggle dropdown on wrapper click
        $wrapper.on('click', function (e) {
            e.stopPropagation();

            var isActive = $customSelect.hasClass('active');

            // Close all others
            $('.custom_select').removeClass('active')
                .next('.select_options').slideUp();
            $('.select_wrapper').removeClass('active');

            if (!isActive) {
                // Open this one
                $customSelect.addClass('active').next('.select_options').slideDown();
                $wrapper.addClass('active');
                $customSelect.trigger('focus');
            }
        });

        // ✅ Search only for select_state
        if (isStateSelect) {
            $customSelect.on('keyup', function () {
                var searchTerm = $(this).val().toLowerCase();
                $optionItems.each(function () {
                    $(this).toggle($(this).text().toLowerCase().includes(searchTerm));
                });
            });
        }

        $optionItems.on('click', function (e) {
            e.stopPropagation();
            if ($(this).hasClass('disabled')) return;

            var value = $(this).data('val');
            var labelText = $(this).clone().children().remove().end().text().replace(/\s+/g, ' ').trim();

            $customSelect.val(labelText);
            $this.val(value).trigger('change');
            $optionList.slideUp();

            $wrapper.addClass('filled').removeClass('active');
            $customSelect.removeClass('active');
        });

        // ✅ Close dropdown if clicking outside
        $(document).on('mousedown', function (e) {
            if (!$(e.target).closest('.select_wrapper').length || ($(e.target).is('input, select') && !$(e.target).hasClass('custom_select'))) {
                $('.custom_select').removeClass('active');
                $('.select_options').slideUp();
                $('.select_wrapper').removeClass('active');
            }
        });

        // ✅ Set value if already selected on load
        if ($this.val()) {
            $wrapper.addClass('filled');
            var selectedOption = $this.find('option:selected');
            var selectedText = selectedOption.clone().children().remove().end().text().replace(/\s+/g, ' ').trim();
            $customSelect.val(selectedText);
        }
    });
});

// ---------------------------
// Country Code Selection Plugin (intlTelInput)
// ---------------------------
$(document).ready(function () {
    $(".phone_number").intlTelInput({
        initialCountry: "in",
        separateDialCode: true,
    });
});

// ---------------------------
// Language Switcher Dropdown
// ---------------------------
$(document).ready(function () {
    // Language toggle
    $('.language_toggle').click(function (e) {
        e.preventDefault();
        e.stopPropagation();
        $('.language_dropdown').toggleClass('open');
        $(this).toggleClass('active');
    });

    // Login toggle
    $('.btn_login').click(function (e) {
        e.preventDefault();
        e.stopPropagation();
        $('.profile_dropdown').toggleClass('open');
    });

    // Click outside closes both dropdowns
    $(document).click(function () {
        $('.language_dropdown, .profile_dropdown').removeClass('open');
        $('.language_toggle').removeClass('active');
    });

    // Click inside doesn't close
    $('.language_dropdown, .profile_dropdown').click(function (e) {
        e.stopPropagation();
    });
});

// ---------------------------
// Faq Load More
// ---------------------------
$(document).ready(function () {
    var itemsToShow = 5;

    $(".faq_section").each(function () {
        var $section = $(this);
        var $items = $section.find(".accordion-item");
        var $btn = $section.find(".btn_loadFaq");

        // Initial setup
        $items.hide().slice(0, itemsToShow).show();
        $btn.text("Load More");

        $btn.on("click", function () {
            if ($btn.text() === "Load More") {
                $items.show();
                $btn.text("Load Less");
            } else {
                $items.hide().slice(0, itemsToShow).show();
                $btn.text("Load More");
            }
        });
    });
});

// ---------------------------
// Tooltip Js
// ---------------------------
$(document).ready(function () {
    const tooltipTriggerList = document.querySelectorAll('[data-bs-toggle="tooltip"]');
    const tooltipList = [...tooltipTriggerList].map(tooltipTriggerEl => new bootstrap.Tooltip(tooltipTriggerEl));
});

// ===============================
// Footer : Tabs to Accordion
// ===============================
jQuery(document).ready(function () {
    jQuery('.footer').each(function () {
        const $footer = jQuery(this);
        const $tabs = $footer.find('.nav-tabs');
        const $tabContent = $footer.find('.tab-content');
        const $accordionWrapper = $footer.find('.footer_accordian .accordion');

        const $tabButtons = $tabs.find('.nav-link');

        $tabButtons.each(function (index) {
            const $btn = jQuery(this);
            const targetId = $btn.attr('data-bs-target')?.replace('#', '');
            const title = $btn.text().trim();
            const $content = $tabContent.find('#' + targetId);

            if ($content.length) {
                const accordionItem = `
                <div class="accordion-item">
                    <h2 class="accordion-header" id="headingFooter${index}">
                        <button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#collapseFooter${index}" aria-expanded="false" aria-controls="collapseFooter${index}">
                            ${title}
                        </button>
                    </h2>
                    <div id="collapseFooter${index}" class="accordion-collapse collapse" aria-labelledby="headingFooter${index}" data-bs-parent="#accordionFooter">
                        <div class="accordion-body">
                            ${$content.html()}
                        </div>
                    </div>
                </div>`;
                $accordionWrapper.append(accordionItem);
            }
        });
    });
});