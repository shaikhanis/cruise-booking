/* =====================================================================
   Thomas Cook Cruise – common.js
   Loaded on every page (after jQuery, Bootstrap and – where a page has
   sliders – Owl Carousel). Page files (js/<page>.js) load after it.

   Contents
     1. Shared helpers (window.TC)  – toast, loader, form validation, focus trap
     2. Page start-up               – runs once on document ready:
          Header menus · Mobile menu · Agent login modal · Change Customer ID
          Newsletter · Floating buttons · Custom selects · Guest selector
          Search form · Owl Carousel sliders · Scroll reveal

   Everything on the page is static HTML. This file only reacts to clicks,
   typing and scrolling. It makes no network requests.
   ===================================================================== */

// ===============================
// 1. Shared helpers (used by page files as TC.*)
// ===============================

window.TC = (function ($) {

    var prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    // ----- Toast message -----
    // TC.showToast({ title: "Saved", message: "…", type: "success" | "info" | "error" })
    function showToast(options) {
        var $toast = $("#site-toast");

        if (!$toast.length || !window.bootstrap) {
            return;
        }

        var type = options.type || "info";

        $toast.removeClass("tc-toast--info tc-toast--success tc-toast--error").addClass("tc-toast--" + type);
        $toast.attr("role", type === "error" ? "alert" : "status");

        // Success shows a tick, info and error show the alert icon
        var $icon = $toast.find(".tc-toast__icon");
        $icon.attr("src", $icon.attr("src").replace(/(alert|check)-circle\.svg$/, type === "success" ? "check-circle.svg" : "alert-circle.svg"));
        $toast.find("[data-toast-title]").text(options.title || "").prop("hidden", !options.title);
        $toast.find("[data-toast-message]").text(options.message || "");

        window.bootstrap.Toast.getOrCreateInstance($toast[0], { delay: 4500 }).show();
    }

    // ----- Page loader -----
    // Shown only while a booking step is being submitted; never on page load.
    function showLoader(text) {
        var $loader = $("#page-loader");

        if (text) {
            $loader.find(".page-loader__text").text(text);
        }
        $loader.prop("hidden", false);
    }

    function hideLoader() {
        $("#page-loader").prop("hidden", true);
    }

    // ----- Focus trap (mobile menu and drawers) -----
    // Keeps Tab inside $container; Escape calls onEscape. Returns a release function.
    function trapFocus($container, onEscape) {
        var focusable = "a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";

        // Elements the user can actually reach (not display:none or visibility:hidden)
        function reachableItems() {
            return $container.find(focusable).filter(function () {
                return $(this).is(":visible") && $(this).css("visibility") !== "hidden";
            });
        }

        function handleKeydown(event) {
            if (event.key === "Escape" && onEscape) {
                onEscape();
                return;
            }
            if (event.key !== "Tab") {
                return;
            }

            var $items = reachableItems();
            var first = $items.get(0);
            var last = $items.get($items.length - 1);

            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }

        $(document).on("keydown", handleKeydown);

        reachableItems().first().trigger("focus");

        return function releaseFocus() {
            $(document).off("keydown", handleKeydown);
        };
    }

    // ----- Form validation -----
    // Rules are written in the HTML, so a developer can see them next to the field:
    //   required                  value needed (radio/checkbox: one must be ticked)
    //   type="email"              valid email address
    //   data-pattern="regex"      value must match
    //   min / max                 date range (date picker values, YYYY-MM-DD)
    //   data-match="#otherId"     same value as another field
    //   data-error="message"      message shown when a rule fails
    var EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    function errorElementFor($control) {
        var describedBy = ($control.attr("aria-describedby") || "").split(" ");
        var errorId = describedBy.filter(function (id) {
            return /-error$/.test(id);
        })[0];

        if (errorId) {
            return $("#" + errorId);
        }
        return $control.closest(".form-field, .input_inr").find(".form-error").first();
    }

    function fieldError($control) {
        var value = $.trim($control.val() || "");
        var type = $control.attr("type");
        var customMessage = $control.attr("data-error");

        if (type === "radio" || type === "checkbox") {
            var name = $control.attr("name");
            var $group = type === "radio" && name ? $control.closest("form").find("[name='" + name + "']") : $control;

            // A radio group is required when any of its radios has "required"
            if ($group.filter("[required]").length && !$group.is(":checked")) {
                return customMessage || "Please choose an option.";
            }
            return "";
        }

        if (!value) {
            return $control.prop("required") ? (customMessage || "This field is required.") : "";
        }
        if (type === "email" && !EMAIL_PATTERN.test(value)) {
            return customMessage || "Enter a valid email address.";
        }
        if ($control.attr("data-pattern") && !new RegExp($control.attr("data-pattern")).test(value)) {
            return customMessage || "Please check this value.";
        }
        // Dates (YYYY-MM-DD from the date picker) must sit inside min/max
        if (/^\d{4}-\d{2}-\d{2}$/.test(value) && (($control.attr("min") && value < $control.attr("min")) || ($control.attr("max") && value > $control.attr("max")))) {
            return customMessage || "Choose a date in the allowed range.";
        }
        if ($control.attr("data-match") && value !== $.trim($($control.attr("data-match")).val())) {
            return customMessage || "The values do not match.";
        }
        return "";
    }

    // The element that shows the error state and takes focus (a dropdown's trigger button)
    function visibleControl($control) {
        if ($control.is("[type=hidden]")) {
            return $control.closest("[data-select], [data-datepicker]").find(".tc-select__trigger, .tc-datepicker__trigger").first();
        }
        return $control;
    }

    function validateField($control) {
        var message = fieldError($control);
        var isCheckable = $control.is(":radio, :checkbox");
        var $styled = isCheckable ? $control.closest(".form-field, .form-check, .choice-group") : visibleControl($control);

        errorElementFor($control).text(message);
        $control.attr("aria-invalid", message ? "true" : "false");
        visibleControl($control).attr("aria-invalid", message ? "true" : "false");
        $styled.toggleClass("is-invalid", Boolean(message));
        $styled.toggleClass("is-valid", !message && !isCheckable && Boolean($.trim($control.val() || "")));

        return !message;
    }

    // Validates every field in the form; focuses the first invalid one.
    function validateForm($form) {
        var $firstInvalid = $();

        var checkedGroups = {};

        $form.find("input, textarea").not(":disabled, [data-novalidate]").filter(function () {
            // A hidden input is checked only when it holds a dropdown's or date picker's value
            return this.type !== "hidden" || $(this).closest("[data-select], [data-datepicker]").length > 0;
        }).each(function () {
            var $control = $(this);

            // Check each radio group once (on its first radio)
            if ($control.is(":radio")) {
                if (checkedGroups[$control.attr("name")]) {
                    return;
                }
                checkedGroups[$control.attr("name")] = true;
            }

            if (!$control.closest("[hidden]").length && !validateField($control) && !$firstInvalid.length) {
                $firstInvalid = $control;
            }
        });

        if ($firstInvalid.length) {
            visibleControl($firstInvalid).trigger("focus");
            return false;
        }
        return true;
    }

    // Re-check a field when the user leaves it, and live once it has an error
    $(document).on("blur change", "form[novalidate] input, form[novalidate] textarea", function () {
        var $control = $(this);
        var isDropdownValue = $control.is("[type=hidden]") && $control.closest("[data-select], [data-datepicker]").length > 0;

        if ($control.is("[data-novalidate]") || ($control.is("[type=hidden]") && !isDropdownValue)) {
            return;
        }
        if (!$.trim($control.val() || "") && !$control.is(":radio, :checkbox") && $control.attr("aria-invalid") !== "true") {
            return;
        }
        validateField($control);
    });

    $(document).on("input", "form[novalidate] [aria-invalid='true']", function () {
        validateField($(this));
    });

    // ----- Custom dropdowns ([data-select]) -----
    // Every dropdown on the site is .tc-select[data-select]: a hidden input that holds
    // the value (and its name, required and data-error), a trigger button and a list.
    // TC.setSelectValue("#sort-select", "price-low") sets the value and the visible text.
    function setSelectValue(input, value, silent) {
        var $input = $(input);
        var $select = $input.closest("[data-select]");
        var $option = $select.find("li[role=option]").filter(function () {
            return $(this).attr("data-value") === String(value);
        }).first();

        if (!$option.length) {
            return false;
        }

        $select.find("li[role=option]").attr("aria-selected", "false");
        $option.attr("aria-selected", "true");
        $input.val($option.attr("data-value"));
        $select.find(".tc-select__value").text($option.text());
        $select.find(".tc-select__trigger").toggleClass("is-placeholder", $option.attr("data-value") === "");

        if (!silent) {
            $input.trigger("change");
        }
        return true;
    }

    // Last 4 characters only, e.g. "••••4821" (customer IDs are never shown in full)
    function maskId(value) {
        return "••••" + String(value).slice(-4);
    }

    return {
        prefersReducedMotion: prefersReducedMotion,
        showToast: showToast,
        showLoader: showLoader,
        hideLoader: hideLoader,
        trapFocus: trapFocus,
        validateField: validateField,
        validateForm: validateForm,
        setSelectValue: setSelectValue,
        maskId: maskId
    };

})(jQuery);


// ===============================
// 2. Page start-up
// ===============================

$(document).ready(function () {

    // ===============================
    // Page loader
    // ===============================

    // Coming back with the browser Back button can restore a page that still
    // shows the loader (bfcache) – always hide it when a page is shown.
    $(window).on("pageshow", function () {
        TC.hideLoader();
    });

    // A modal and the loader are never visible together
    $(document).on("show.bs.modal", function () {
        TC.hideLoader();
    });


    // ===============================
    // Header menus (Holidays mega menu, More, language, agent profile)
    // ===============================

    var hoverQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
    var $header = $(".header");

    // Product icons switch to their "-02" (highlighted) version on hover
    function setNavIcon($item, isHighlighted) {
        var $image = $item.find("> a > span:first-child > img");
        var src = $image.attr("src");

        if (!src || $item.hasClass("is-current")) {
            return;
        }
        $image.attr("src", isHighlighted ? src.replace("-01.svg", "-02.svg") : src.replace("-02.svg", "-01.svg"));
    }

    function closeHeaderMenus($except) {
        $header.find(".nav-item.has-dropdown").not($except || []).each(function () {
            var $item = $(this);

            $item.removeClass("active").find("> a").attr("aria-expanded", "false");
            $item.find("> .holiday_megaMenu").removeClass("open");
            setNavIcon($item, false);
        });

        $header.find("[data-nested-toggle]").removeClass("active").attr("aria-expanded", "false");
        $header.find(".nested-dropdown").removeClass("open");
        $(".language_dropdown, .profile_dropdown").removeClass("open");
        $(".language_toggle, .user_btn").removeClass("active").attr("aria-expanded", "false");
    }

    $header.find(".nav-item").on("mouseenter", function () {
        setNavIcon($(this), true);
    }).on("mouseleave", function () {
        if (!$(this).hasClass("active")) {
            setNavIcon($(this), false);
        }
    });

    // Dropdown items open on click (and Enter/Space); desktop hover is handled in CSS
    $header.find(".nav-item.has-dropdown > a").on("click", function (event) {
        var $item = $(this).parent();

        // On desktop the current product link (Cruise) still navigates; its menu opens on hover
        if (hoverQuery.matches && $item.hasClass("is-current")) {
            return;
        }

        event.preventDefault();

        var willOpen = !$item.hasClass("active");

        closeHeaderMenus($item);
        $item.toggleClass("active", willOpen);
        $item.find("> .holiday_megaMenu").toggleClass("open", willOpen);
        $(this).attr("aria-expanded", String(willOpen));
        setNavIcon($item, willOpen);
    });

    // Nested lists inside a dropdown open on click on touch screens
    $header.find("[data-nested-toggle]").on("click", function (event) {
        if (hoverQuery.matches) {
            return;
        }
        event.preventDefault();

        var willOpen = !$(this).hasClass("active");

        $(this).toggleClass("active", willOpen).attr("aria-expanded", String(willOpen));
        $(this).next(".nested-dropdown").toggleClass("open", willOpen);
    });

    // Language and agent profile menus
    $(".language_toggle, .user_btn").on("click", function (event) {
        event.preventDefault();
        event.stopPropagation();

        var $menu = $("#" + $(this).attr("aria-controls"));
        var willOpen = !$menu.hasClass("open");

        closeHeaderMenus();
        $menu.toggleClass("open", willOpen);
        $(this).toggleClass("active", willOpen).attr("aria-expanded", String(willOpen));
    });

    $header.find("[data-close-megamenu]").on("click", function () {
        closeHeaderMenus();
    });

    $(".language_dropdown .is-disabled").on("click", function () {
        TC.showToast({ message: "Hindi is coming soon. The cruise site is available in English." });
    });

    // Close menus on an outside click, on Escape, and when a menu link opens a modal
    $(document).on("click", function (event) {
        if (!$(event.target).closest(".header .nav-item, .language_switcher, .profile_dropdown").length) {
            closeHeaderMenus();
        }
    });

    $(document).on("keydown", function (event) {
        if (event.key === "Escape") {
            closeHeaderMenus();
        }
    });

    $(".profile_dropdown [data-bs-toggle='modal']").on("click", function () {
        closeHeaderMenus();
    });


    // ===============================
    // Mobile menu
    // ===============================

    var $mobileMenu = $("#mobile-menu");
    var $menuBackdrop = $("#menu-backdrop");
    var $menuButtons = $(".menu_btn[aria-controls='mobile-menu']");
    var $menuOpenedBy = $menuButtons.first();
    var releaseMenuFocus = null;

    function openMobileMenu(event) {
        $menuOpenedBy = $(event.currentTarget);
        $mobileMenu.addClass("open");
        $("body").addClass("menu-open");
        $menuOpenedBy.attr("aria-expanded", "true");
        $menuBackdrop.prop("hidden", false);

        // Next frame, so the fade-in transition runs
        window.requestAnimationFrame(function () {
            $menuBackdrop.addClass("show");
        });
        releaseMenuFocus = TC.trapFocus($mobileMenu, closeMobileMenu);
    }

    function closeMobileMenu() {
        if (!$mobileMenu.hasClass("open")) {
            return;
        }
        $mobileMenu.removeClass("open");
        $("body").removeClass("menu-open");
        $menuButtons.attr("aria-expanded", "false");
        $menuBackdrop.removeClass("show").prop("hidden", true);
        $menuOpenedBy.trigger("focus");

        if (releaseMenuFocus) {
            releaseMenuFocus();
            releaseMenuFocus = null;
        }
    }

    $menuButtons.on("click", openMobileMenu);
    $mobileMenu.find(".btn_close").on("click", closeMobileMenu);
    $menuBackdrop.on("click", closeMobileMenu);
    $mobileMenu.find("[data-bs-toggle='modal']").on("click", closeMobileMenu);


    // ===============================
    // Agent login modal (static demo – no sign-in is performed)
    // ===============================

    var $loginModal = $("#loginModal");
    var $loginIdentity = $("#login-identity");
    var $otpInputs = $loginModal.find(".otp_fill input");

    function showLoginStep(stepName) {
        $loginModal.find("[data-login-step]").each(function () {
            $(this).prop("hidden", $(this).attr("data-login-step") !== stepName);
        });
    }

    // Email address or 10-digit Indian mobile number
    function loginIdentityError(value) {
        if (!value) {
            return "Enter your email or mobile number.";
        }
        if (/^\d+$/.test(value)) {
            return /^[6-9]\d{9}$/.test(value) ? "" : "Enter a valid 10-digit mobile number.";
        }
        return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value) ? "" : "Enter a valid email address.";
    }

    function otpValue() {
        return $otpInputs.map(function () {
            return $(this).val();
        }).get().join("");
    }

    $loginIdentity.on("input", function () {
        $loginModal.find("[data-login-step='identify'] button[type=submit]").prop("disabled", !$.trim($(this).val()));
        $("#login-identity-error").text("");
    });

    $loginModal.find("[data-login-step='identify']").on("submit", function (event) {
        event.preventDefault();

        var value = $.trim($loginIdentity.val());
        var error = loginIdentityError(value);

        $("#login-identity-error").text(error);
        $loginIdentity.attr("aria-invalid", error ? "true" : "false");

        if (error) {
            $loginIdentity.trigger("focus");
            return;
        }

        // Show where the OTP "went" without printing the full email/number
        $loginModal.find("[data-otp-target]").text(/^\d+$/.test(value) ? "+91 " + TC.maskId(value) : value.replace(/^(.).*(@.*)$/, "$1•••$2"));
        showLoginStep("otp");
        $otpInputs.first().trigger("focus");
    });

    // OTP boxes: one digit each, auto-advance, Backspace goes back, paste fills all
    $otpInputs.on("input", function () {
        var $input = $(this);

        $input.val($input.val().replace(/\D/g, "").slice(0, 1));
        if ($input.val()) {
            $otpInputs.eq($otpInputs.index(this) + 1).trigger("focus");
        }
        $loginModal.find("[data-login-step='otp'] button[type=submit]").prop("disabled", otpValue().length !== 6);
    }).on("keydown", function (event) {
        if (event.key === "Backspace" && !$(this).val()) {
            $otpInputs.eq(Math.max(0, $otpInputs.index(this) - 1)).trigger("focus");
        }
    }).on("paste", function (event) {
        var digits = (event.originalEvent.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, 6);

        event.preventDefault();
        $otpInputs.each(function (index) {
            $(this).val(digits.charAt(index));
        });
        $loginModal.find("[data-login-step='otp'] button[type=submit]").prop("disabled", digits.length !== 6);
    });

    $loginModal.find("[data-login-back]").on("click", function (event) {
        event.preventDefault();
        showLoginStep("identify");
        $loginIdentity.trigger("focus");
    });

    $loginModal.find("[data-login-step='otp']").on("submit", function (event) {
        event.preventDefault();
        if (otpValue().length === 6) {
            showLoginStep("success");
        }
    });

    // Opening the modal always starts again at the first step
    $loginModal.on("hidden.bs.modal", function () {
        $loginIdentity.val("").removeAttr("aria-invalid");
        $otpInputs.val("");
        $("#login-identity-error").text("");
        $loginModal.find("button[type=submit]").prop("disabled", true);
        showLoginStep("identify");
    }).on("shown.bs.modal", function () {
        $loginIdentity.trigger("focus");
    });


    // ===============================
    // Change Customer ID (agent books on behalf of a customer)
    // ===============================

    var $customerIdModal = $("#customerIdModal");
    var $customerIdForm = $("#customer-id-form");

    $customerIdForm.on("submit", function (event) {
        event.preventDefault();

        if (!TC.validateForm($customerIdForm)) {
            return;
        }

        var $input = $("#customer-id-input");

        // Only the masked value is shown; the full ID is cleared from the form at once
        $("[data-customer-id]").text(TC.maskId($.trim($input.val())));
        $input.val("").removeClass("is-valid");
        window.bootstrap.Modal.getOrCreateInstance($customerIdModal[0]).hide();
        TC.showToast({ type: "success", title: "Customer ID updated", message: "New bookings are made for this customer." });
    });

    $customerIdModal.on("hidden.bs.modal", function () {
        $customerIdForm.find(".form-control").val("").removeClass("is-invalid is-valid").removeAttr("aria-invalid");
        $customerIdForm.find(".form-error").text("");
    }).on("shown.bs.modal", function () {
        $("#customer-id-input").trigger("focus");
    });


    // ===============================
    // Newsletter (footer band)
    // ===============================

    $("#newsletter-form").on("submit", function (event) {
        event.preventDefault();

        var $email = $("#newsletter-email");

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test($.trim($email.val()))) {
            TC.showToast({ type: "error", message: "Enter a valid email address to subscribe." });
            $email.trigger("focus");
            return;
        }

        $email.val("");
        TC.showToast({ type: "success", title: "Subscribed (demo)", message: "On the live site you would now receive cruise offers. Nothing was sent." });
    });


    // ===============================
    // Floating buttons (contact options + back to top)
    // ===============================

    var $fixedButtons = $(".fixed_btn");
    var $chatWidget = $(".chat-widget");
    var $chatToggle = $chatWidget.find(".toggle-btn");

    function closeChatOptions() {
        $chatWidget.removeClass("open");
        $chatToggle.removeClass("active").attr("aria-expanded", "false");
    }

    $(window).on("scroll", function () {
        var shouldShow = window.scrollY > 100;

        $fixedButtons.prop("hidden", !shouldShow).toggleClass("is-visible", shouldShow);
        if ($chatWidget.hasClass("open")) {
            closeChatOptions();
        }
    });

    $chatToggle.on("click", function () {
        var willOpen = !$chatWidget.hasClass("open");

        $chatWidget.toggleClass("open", willOpen);
        $chatToggle.toggleClass("active", willOpen).attr("aria-expanded", String(willOpen));
    });

    $(".back_toTop").on("click", function () {
        window.scrollTo({ top: 0, behavior: TC.prefersReducedMotion.matches ? "auto" : "smooth" });
    });


    // ===============================
    // Custom dropdowns (every select on the site – no native <select>, no plugin)
    // Markup: .tc-select[data-select] > input[type=hidden] + button.tc-select__trigger
    //         + div.tc-select__panel > ul[role=listbox] > li[role=option][data-value]
    // ===============================

    var PANEL_SPACE = 300; // room a dropdown needs below its trigger before it opens upwards

    function selectTrigger($select) {
        return $select.find(".tc-select__trigger");
    }

    function closeSelect($select, returnFocus) {
        $select.removeClass("is-open tc-select--up");
        $select.find(".tc-select__panel").prop("hidden", true);
        selectTrigger($select).attr("aria-expanded", "false");
        if (returnFocus) {
            selectTrigger($select).trigger("focus");
        }
    }

    function closeAllSelects($except) {
        $("[data-select].is-open").not($except || []).each(function () {
            closeSelect($(this), false);
        });
    }

    function openSelect($select) {
        var $search = $select.find(".tc-select__search");
        var box = $select[0].getBoundingClientRect();
        var spaceBelow = window.innerHeight - box.bottom;

        closeAllSelects($select);
        // Open upwards when there is not enough room below the trigger
        $select.toggleClass("tc-select--up", spaceBelow < PANEL_SPACE && box.top > spaceBelow);
        $select.addClass("is-open");
        $select.find(".tc-select__panel").prop("hidden", false);
        selectTrigger($select).attr("aria-expanded", "true");

        if ($search.length) {
            $search.val("").trigger("input").trigger("focus");
        } else {
            $select.find("li[aria-selected='true']").trigger("focus");
        }
    }

    function chooseOption($select, $option) {
        TC.setSelectValue($select.find("input[type=hidden]"), $option.attr("data-value"));
        closeSelect($select, true);
    }

    // Visible options, for arrow-key movement
    function visibleOptions($select) {
        return $select.find("li[role=option]").not("[hidden]");
    }

    $("[data-select]").each(function () {
        var $select = $(this);
        var $input = $select.find("input[type=hidden]");

        // Remember the starting value for a form reset
        $input.data("defaultValue", $input.val());
        $select.find("li[role=option]").attr("tabindex", "-1");

        selectTrigger($select).on("click", function () {
            if ($select.hasClass("is-open")) {
                closeSelect($select, false);
            } else {
                openSelect($select);
            }
        }).on("keydown", function (event) {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                openSelect($select);
            }
        });

        $select.on("click", "li[role=option]", function () {
            chooseOption($select, $(this));
        });

        // Type-to-search: hide options that do not match
        $select.find(".tc-select__search").on("input", function () {
            var term = $.trim($(this).val()).toLowerCase();
            var matches = 0;

            $select.find("li[role=option]").each(function () {
                var isMatch = !term || $(this).text().toLowerCase().indexOf(term) > -1;

                $(this).prop("hidden", !isMatch);
                matches += isMatch ? 1 : 0;
            });
            $select.find(".tc-select__empty").prop("hidden", matches > 0);
        });

        // Keyboard: arrows move, Home/End jump, Enter chooses, Escape closes
        $select.find(".tc-select__panel").on("keydown", function (event) {
            var $options = visibleOptions($select);
            var index = $options.index(document.activeElement);

            if (event.key === "ArrowDown") {
                event.preventDefault();
                $options.eq(Math.min(index + 1, $options.length - 1)).trigger("focus");
            } else if (event.key === "ArrowUp") {
                event.preventDefault();
                if (index <= 0 && $select.find(".tc-select__search").length) {
                    $select.find(".tc-select__search").trigger("focus");
                } else {
                    $options.eq(Math.max(index - 1, 0)).trigger("focus");
                }
            } else if (event.key === "Home" || event.key === "End") {
                event.preventDefault();
                $options.eq(event.key === "Home" ? 0 : $options.length - 1).trigger("focus");
            } else if (event.key === "Enter" && $(document.activeElement).is("li[role=option]")) {
                event.preventDefault();
                chooseOption($select, $(document.activeElement));
            } else if (event.key === "Enter") {
                event.preventDefault();
                if ($options.length) {
                    chooseOption($select, $options.first());
                }
            } else if (event.key === "Escape") {
                event.stopPropagation();
                closeSelect($select, true);
            } else if (event.key === "Tab") {
                closeSelect($select, false);
            }
        });
    });

    $(document).on("click", function (event) {
        if (!$(event.target).closest("[data-select]").length) {
            closeAllSelects();
        }
    });

    // A form reset also resets its dropdowns (the browser does not reset hidden inputs)
    $(document).on("reset", "form", function () {
        var $form = $(this);

        window.setTimeout(function () {
            $form.find("[data-select] input[type=hidden]").each(function () {
                TC.setSelectValue(this, $(this).data("defaultValue"), true);
                $(this).removeAttr("aria-invalid");
                selectTrigger($(this).closest("[data-select]")).removeClass("is-invalid is-valid").removeAttr("aria-invalid");
            });
        }, 0);
    });

    // Pre-select the values already in the URL (search results page: "Modify search")
    var urlParams = new URLSearchParams(window.location.search);

    $(".cruise-search [data-select] input[type=hidden]").each(function () {
        var value = urlParams.get($(this).attr("name"));

        if (value) {
            TC.setSelectValue(this, value.split(",")[0], true);
        }
    });


    // ===============================
    // Date picker (custom calendar – no native date input)
    // Markup: .tc-datepicker[data-datepicker] > input[type=hidden][min][max] (the value, YYYY-MM-DD)
    //         + button.tc-datepicker__trigger + div.tc-calendar
    // The calendar's header (month and year dropdowns, arrows) and footer are in the HTML;
    // only the day buttons of the month on screen are created here.
    // ===============================

    var MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

    function pad2(number) {
        return (number < 10 ? "0" : "") + number;
    }

    function toIsoDate(date) {
        return date.getFullYear() + "-" + pad2(date.getMonth() + 1) + "-" + pad2(date.getDate());
    }

    function fromIsoDate(iso) {
        var parts = iso.split("-");
        return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    }

    // "1985-06-12" → "12 Jun 1985"
    function displayDate(iso) {
        var date = fromIsoDate(iso);
        return date.getDate() + " " + MONTH_NAMES[date.getMonth()].slice(0, 3) + " " + date.getFullYear();
    }

    function closeAllDatepickers($except) {
        $("[data-datepicker].is-open").not($except || []).each(function () {
            $(this).data("closeCalendar")(false);
        });
    }

    $("[data-datepicker]").each(function () {
        var $picker = $(this);
        var $input = $picker.children("input[type=hidden]");
        var $trigger = $picker.find(".tc-datepicker__trigger");
        var $calendar = $picker.find(".tc-calendar");
        var $days = $calendar.find("[data-calendar-days]");
        var $monthInput = $calendar.find(".tc-calendar__select").eq(0).find("input[type=hidden]");
        var $yearInput = $calendar.find(".tc-calendar__select").eq(1).find("input[type=hidden]");
        var minIso = $input.attr("min");
        var maxIso = $input.attr("max");
        var placeholder = $trigger.find(".tc-datepicker__value").text();
        var view = { year: Number($yearInput.val()), month: Number($monthInput.val()) };

        // Keep the month on screen inside the allowed range
        function clampView() {
            var first = minIso.slice(0, 7);
            var last = maxIso.slice(0, 7);
            var current = view.year + "-" + pad2(view.month + 1);

            if (current < first) {
                view.year = Number(first.slice(0, 4));
                view.month = Number(first.slice(5, 7)) - 1;
            } else if (current > last) {
                view.year = Number(last.slice(0, 4));
                view.month = Number(last.slice(5, 7)) - 1;
            }
        }

        // One button per day of the month on screen (weeks start on Monday)
        function renderDays(focusIso) {
            clampView();

            var firstDay = new Date(view.year, view.month, 1);
            var leadingBlanks = (firstDay.getDay() + 6) % 7;
            var daysInMonth = new Date(view.year, view.month + 1, 0).getDate();
            var todayIso = toIsoDate(new Date());
            var selectedIso = $input.val();
            var $row = $("<tr></tr>");
            var $rows = [];

            for (var blank = 0; blank < leadingBlanks; blank += 1) {
                $row.append("<td></td>");
            }

            for (var day = 1; day <= daysInMonth; day += 1) {
                var iso = toIsoDate(new Date(view.year, view.month, day));
                var isOutside = iso < minIso || iso > maxIso;
                var $button = $("<button type='button' class='tc-calendar__day'></button>")
                    .text(day)
                    .attr({
                        "data-date": iso,
                        "aria-label": day + " " + MONTH_NAMES[view.month] + " " + view.year,
                        "aria-pressed": String(iso === selectedIso),
                        tabindex: "-1"
                    })
                    .prop("disabled", isOutside)
                    .toggleClass("is-today", iso === todayIso)
                    .toggleClass("is-selected", iso === selectedIso);

                $row.append($("<td></td>").append($button));

                if ($row.children().length === 7) {
                    $rows.push($row);
                    $row = $("<tr></tr>");
                }
            }
            if ($row.children().length) {
                $rows.push($row);
            }
            $days.empty().append($rows);

            // Header: dropdowns show the month on screen, arrows stop at the range limits
            TC.setSelectValue($monthInput, view.month, true);
            TC.setSelectValue($yearInput, view.year, true);
            $calendar.find("[data-calendar-prev]").prop("disabled", view.year + "-" + pad2(view.month + 1) <= minIso.slice(0, 7));
            $calendar.find("[data-calendar-next]").prop("disabled", view.year + "-" + pad2(view.month + 1) >= maxIso.slice(0, 7));

            // One day is reachable with Tab (roving focus); arrows move between days
            var $target = $days.find("[data-date='" + focusIso + "']:not(:disabled)");

            if (!$target.length) {
                $target = $days.find(".is-selected:not(:disabled)");
            }
            if (!$target.length) {
                $target = $days.find(".tc-calendar__day:not(:disabled)").last();
            }
            $target.attr("tabindex", "0");
            return $target;
        }

        function showMonth(year, month, focusIso) {
            view.year = year;
            view.month = month;
            return renderDays(focusIso);
        }

        function openCalendar() {
            var box = $picker[0].getBoundingClientRect();
            var spaceBelow = window.innerHeight - box.bottom;

            closeAllDatepickers($picker);
            if ($input.val()) {
                var selected = fromIsoDate($input.val());
                view.year = selected.getFullYear();
                view.month = selected.getMonth();
            }
            $picker.toggleClass("tc-datepicker--up", spaceBelow < 420 && box.top > spaceBelow);
            $picker.addClass("is-open");
            $calendar.prop("hidden", false);
            $trigger.attr("aria-expanded", "true");
            renderDays($input.val()).trigger("focus");
        }

        function closeCalendar(returnFocus) {
            $picker.removeClass("is-open tc-datepicker--up");
            $calendar.prop("hidden", true);
            $trigger.attr("aria-expanded", "false");
            $calendar.find("[data-select].is-open .tc-select__trigger").attr("aria-expanded", "false");
            if (returnFocus) {
                $trigger.trigger("focus");
            }
        }

        function chooseDate(iso) {
            $input.val(iso);
            $trigger.removeClass("is-placeholder").find(".tc-datepicker__value").text(displayDate(iso));
            $input.trigger("change");
            closeCalendar(true);
        }

        $picker.data("closeCalendar", closeCalendar);

        $trigger.on("click", function () {
            if ($picker.hasClass("is-open")) {
                closeCalendar(false);
            } else {
                openCalendar();
            }
        });

        $days.on("click", ".tc-calendar__day", function () {
            chooseDate($(this).attr("data-date"));
        });

        $calendar.find("[data-calendar-prev]").on("click", function () {
            showMonth(view.month === 0 ? view.year - 1 : view.year, (view.month + 11) % 12);
        });

        $calendar.find("[data-calendar-next]").on("click", function () {
            showMonth(view.month === 11 ? view.year + 1 : view.year, (view.month + 1) % 12);
        });

        // Month and year dropdowns jump straight to another month
        $monthInput.on("change", function () {
            showMonth(view.year, Number($monthInput.val()));
        });

        $yearInput.on("change", function () {
            showMonth(Number($yearInput.val()), view.month);
        });

        $calendar.find("[data-calendar-clear]").on("click", function () {
            $input.val("").trigger("change");
            $trigger.addClass("is-placeholder").find(".tc-datepicker__value").text(placeholder);
            closeCalendar(true);
        });

        // Keyboard on the days: arrows = day / week, Page Up/Down = month, Home/End = week start/end
        $days.on("keydown", ".tc-calendar__day", function (event) {
            var date = fromIsoDate($(this).attr("data-date"));
            var moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

            if (moves[event.key] !== undefined) {
                date.setDate(date.getDate() + moves[event.key]);
            } else if (event.key === "PageUp" || event.key === "PageDown") {
                date.setMonth(date.getMonth() + (event.key === "PageUp" ? -1 : 1));
            } else if (event.key === "Home" || event.key === "End") {
                var weekday = (date.getDay() + 6) % 7;
                date.setDate(date.getDate() + (event.key === "Home" ? -weekday : 6 - weekday));
            } else {
                return;
            }

            event.preventDefault();
            var iso = toIsoDate(date);

            if (iso < minIso || iso > maxIso) {
                return;
            }
            showMonth(date.getFullYear(), date.getMonth(), iso).trigger("focus");
        });

        $calendar.on("keydown", function (event) {
            if (event.key === "Escape" && !$calendar.find("[data-select].is-open").length) {
                event.stopPropagation();
                closeCalendar(true);
            }
        });

        // A form reset clears the date as well
        $input.closest("form").on("reset", function () {
            $input.removeAttr("aria-invalid");
            $trigger.addClass("is-placeholder").removeClass("is-invalid is-valid").removeAttr("aria-invalid").find(".tc-datepicker__value").text(placeholder);
        });
    });

    $(document).on("click", function (event) {
        if (!$(event.target).closest("[data-datepicker]").length) {
            closeAllDatepickers();
        }
    });


    // ===============================
    // Guest selector (adults, children and child ages)
    // ===============================

    var MAX_GUESTS = 4;

    $("[data-guests]").each(function () {
        var $guests = $(this);
        var $trigger = $guests.find(".tc-guests__trigger");
        var $panel = $guests.find(".tc-guests__panel");
        var counts = {
            adults: Number(urlParams.get("adults")) || 2,
            children: Number(urlParams.get("children")) || 0
        };

        counts.adults = Math.min(Math.max(counts.adults, 1), MAX_GUESTS);
        counts.children = Math.min(Math.max(counts.children, 0), MAX_GUESTS - counts.adults);

        function guestSummary() {
            var text = counts.adults + (counts.adults === 1 ? " Adult" : " Adults");

            if (counts.children) {
                text += ", " + counts.children + (counts.children === 1 ? " Child" : " Children");
            }
            return text;
        }

        function updateGuests() {
            var total = counts.adults + counts.children;

            $guests.find("[data-guest-count='adults']").text(counts.adults);
            $guests.find("[data-guest-count='children']").text(counts.children);
            $guests.find("[data-guest-summary]").text(guestSummary());
            $guests.find("input[name=adults]").val(counts.adults);
            $guests.find("input[name=children]").val(counts.children);

            $guests.find("[data-guest-step='adults'][data-change='-1']").prop("disabled", counts.adults <= 1);
            $guests.find("[data-guest-step='children'][data-change='-1']").prop("disabled", counts.children <= 0);
            $guests.find("[data-guest-step][data-change='1']").prop("disabled", total >= MAX_GUESTS);

            // One age select per child; hidden ones are disabled so they are not submitted
            $guests.find("[data-child-age]").each(function () {
                var isShown = Number($(this).attr("data-child-age")) <= counts.children;

                $(this).prop("hidden", !isShown).find("input[type=hidden]").prop("disabled", !isShown);
            });
            $guests.find("[data-child-ages]").prop("hidden", counts.children === 0);
            $guests.find("[data-guest-error]").text("");
        }

        function closeGuests(returnFocus) {
            $panel.prop("hidden", true);
            $trigger.attr("aria-expanded", "false");
            if (returnFocus) {
                $trigger.trigger("focus");
            }
        }

        $trigger.on("click", function () {
            var willOpen = $panel.prop("hidden");

            closeAllSelects();
            $panel.prop("hidden", !willOpen);
            $trigger.attr("aria-expanded", String(willOpen));
        });

        $guests.find("[data-guest-step]").on("click", function () {
            var type = $(this).attr("data-guest-step");

            counts[type] += Number($(this).attr("data-change"));
            updateGuests();
        });

        // "Done" checks that every child has an age
        $guests.find("[data-guest-done]").on("click", function () {
            var $missingAge = $guests.find("[data-child-age]:not([hidden]) input[type=hidden]").filter(function () {
                return !$(this).val();
            });

            if ($missingAge.length) {
                $guests.find("[data-guest-error]").text("Please choose an age for each child.");
                $missingAge.first().closest("[data-select]").find(".tc-select__trigger").trigger("focus");
                return;
            }
            closeGuests(true);
        });

        $panel.on("keydown", function (event) {
            if (event.key === "Escape") {
                event.stopPropagation();
                closeGuests(true);
            }
        });

        $(document).on("click", function (event) {
            if (!$(event.target).closest($guests).length) {
                closeGuests(false);
            }
        });

        updateGuests();
    });


    // ===============================
    // Cruise search form
    // The form submits to search-results.html with GET; only filled fields are sent.
    // ===============================

    $(".cruise-search").on("submit", function () {
        $(this).find("input[type=hidden]").each(function () {
            if (!$(this).val()) {
                $(this).prop("disabled", true);
            }
        });
        TC.showLoader("Finding cruises…");
    });


    // ===============================
    // Owl Carousel sliders
    // Every slider is a <div data-carousel="preset"> in the HTML.
    // ===============================

    var CAROUSEL_PRESETS = {
        cards: { margin: 20, responsive: { 0: { items: 1, stagePadding: 24 }, 576: { items: 2 }, 992: { items: 3 }, 1400: { items: 4 } } },
        tiles: { margin: 16, responsive: { 0: { items: 1, stagePadding: 48 }, 576: { items: 2 }, 992: { items: 3 }, 1200: { items: 4 } } },
        logos: { margin: 16, responsive: { 0: { items: 2 }, 768: { items: 3 }, 1200: { items: 6 } } },
        banners: { margin: 20, responsive: { 0: { items: 1, stagePadding: 24 }, 768: { items: 2 }, 1200: { items: 3 } } },
        // "Why Customers Love Thomas Cook": centred and looping, as in the holiday reference
        reviews: {
            arrowVariant: "-s",
            center: true,
            loop: true,
            smartSpeed: 800,
            responsive: { 0: { items: 1, stagePadding: 14, margin: 28 }, 1024: { items: 2, margin: 24 }, 1200: { items: 3.2, margin: 16 }, 1440: { items: 3.5, margin: 24 } }
        }
    };

    // Arrow images sit next to this file's other assets: <root>/assets/images/common-img/
    var imageRoot = $("link[rel=icon]").attr("href").replace("favicon.png", "");

    function carouselArrow(direction, variant) {
        return "<img src='" + imageRoot + "chevron-" + direction + (variant || "") + ".svg' alt=''>";
    }

    function labelCarouselControls($carousel, label) {
        $carousel.find(".owl-prev").attr({ "aria-label": "Previous " + label, title: "Previous" });
        $carousel.find(".owl-next").attr({ "aria-label": "Next " + label, title: "Next" });
        $carousel.find(".owl-prev, .owl-next").each(function () {
            $(this).attr("aria-disabled", String($(this).hasClass("disabled")));
        });
    }

    function initializeCarousel($carousel) {
        // Never initialise twice, and skip empty sliders
        if ($carousel.hasClass("owl-loaded") || !$carousel.children().length) {
            return;
        }

        var preset = CAROUSEL_PRESETS[$carousel.attr("data-carousel")] || CAROUSEL_PRESETS.cards;
        var label = $carousel.attr("data-carousel-label") || "items";

        $carousel.addClass("owl-carousel owl-theme tc-carousel").attr({
            role: "region",
            "aria-roledescription": "carousel",
            "aria-label": $carousel.attr("aria-label") || label
        });

        $carousel.on("initialized.owl.carousel refreshed.owl.carousel translated.owl.carousel", function () {
            labelCarouselControls($carousel, label);
        });

        $carousel.owlCarousel($.extend({
            nav: true,
            dots: false,
            loop: false,
            rewind: false,
            autoplay: false,
            smartSpeed: 450,
            navText: [carouselArrow("left", preset.arrowVariant), carouselArrow("right", preset.arrowVariant)],
            // Real buttons, so screen readers announce the arrows
            navElement: "button type='button'"
        }, preset));

        labelCarouselControls($carousel, label);
    }

    if ($.fn.owlCarousel) {
        $("[data-carousel]").each(function () {
            initializeCarousel($(this));
        });
    }


    // ===============================
    // Accordions (FAQs, itinerary days)
    // Markup: button.accordion__trigger[aria-controls] → div.accordion__panel[hidden]
    // A button with data-accordion-all="open|close" and data-target="#list" opens/closes a whole list.
    // ===============================

    function setAccordionItem($trigger, isExpanded) {
        $trigger.attr("aria-expanded", String(isExpanded));
        $("#" + $trigger.attr("aria-controls")).prop("hidden", !isExpanded);
    }

    $(document).on("click", ".accordion__trigger", function () {
        setAccordionItem($(this), $(this).attr("aria-expanded") !== "true");
    });

    $(document).on("click", "[data-accordion-all]", function () {
        var isExpanded = $(this).attr("data-accordion-all") === "open";

        $($(this).attr("data-target")).find(".accordion__trigger").each(function () {
            setAccordionItem($(this), isExpanded);
        });
    });


    // ===============================
    // Scroll reveal (sections fade in once as they enter the screen)
    // ===============================

    var $revealSections = $("[data-reveal]");

    if (TC.prefersReducedMotion.matches || !("IntersectionObserver" in window)) {
        $revealSections.addClass("is-revealed");
    } else {
        var revealObserver = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.classList.add("is-revealed");
                    revealObserver.unobserve(entry.target);
                }
            });
        }, { rootMargin: "0px 0px -10% 0px" });

        $revealSections.addClass("is-reveal-ready").each(function () {
            revealObserver.observe(this);
        });
    }

});
