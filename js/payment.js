/* =====================================================================
   Thomas Cook Cruise – payment.js  (pages/payment.html)

   DEMO payment page – no payment gateway is connected and no money moves.
     - payment method radios show their panel (card / UPI / net banking)
     - card number and expiry formatting, Luhn and expiry-date checks
     - demo promo codes recalculate the fare table
     - "Pay" validates the form, clears the card fields and opens the
       confirmation or failure page chosen in the demo outcome box
   Card details are never stored, logged or put in the URL (PCI DSS).
   ===================================================================== */

$(document).ready(function () {

    var $form = $("#payment-form");
    var $errorSummary = $("#form-error-summary");
    var urlParams = new URLSearchParams(window.location.search);

    // DEMO promo codes (API: validate codes on the server instead)
    var PROMO_CODES = {
        SAIL5: { type: "percent", value: 5, maxDiscount: 10000, description: "5% off the cruise fare, up to ₹10,000" },
        FIRSTCRUISE: { type: "flat", value: 2500, maxDiscount: 2500, description: "Flat ₹2,500 off for first-time cruisers" }
    };


    // ===============================
    // Helpers
    // ===============================

    function formatRupees(amount) {
        return "₹" + Number(amount).toLocaleString("en-IN");
    }

    function setFieldError($field, message) {
        $("#" + $field.attr("id") + "-error").text(message);
        $field.attr("aria-invalid", message ? "true" : "false").toggleClass("is-invalid", Boolean(message));
        if (message) {
            $field.removeClass("is-valid");
        }
    }

    function selectedMethod() {
        return $form.find("input[name=method]:checked").val();
    }


    // ===============================
    // Retry notice (coming back from booking-failed.html?retry=reason)
    // ===============================

    var retryReason = urlParams.get("retry");
    var $retryLabel = $("#scenario-" + retryReason).next("span");

    if (retryReason && retryReason !== "success" && $retryLabel.length) {
        $("#retry-reason").text($retryLabel.text().toLowerCase());
        $("#retry-notice").prop("hidden", false);
    }


    // ===============================
    // Payment method panels
    // ===============================

    // Only the chosen method's panel is shown; fields in hidden panels are
    // disabled, so they are neither validated nor submitted.
    function showMethodPanel() {
        var method = selectedMethod();

        $("[data-method-panel]").each(function () {
            var isActive = $(this).attr("data-method-panel").split(" ").indexOf(method) > -1;

            $(this).prop("hidden", !isActive);
            $(this).find("input, .tc-select__trigger").prop("disabled", !isActive);
        });
    }

    $form.find("input[name=method]").on("change", showMethodPanel);
    showMethodPanel();


    // ===============================
    // Card input formatting and checks
    // ===============================

    // Groups of 4 digits while typing: "12345678…" → "1234 5678 …"
    $("#card-number").on("input", function () {
        var digits = $(this).val().replace(/\D/g, "").slice(0, 19);

        $(this).val(digits.replace(/(.{4})/g, "$1 ").trim());
    });

    // "0829" → "08/29"
    $("#card-expiry").on("input", function () {
        var digits = $(this).val().replace(/\D/g, "").slice(0, 4);

        $(this).val(digits.length > 2 ? digits.slice(0, 2) + "/" + digits.slice(2) : digits);
    });

    $("#card-cvv, #billing-pincode").on("input", function () {
        $(this).val($(this).val().replace(/\D/g, ""));
    });

    // Standard card check digit
    function passesLuhn(digits) {
        var sum = 0;
        var shouldDouble = false;

        for (var index = digits.length - 1; index >= 0; index -= 1) {
            var digit = Number(digits.charAt(index));

            if (shouldDouble) {
                digit *= 2;
                if (digit > 9) {
                    digit -= 9;
                }
            }
            sum += digit;
            shouldDouble = !shouldDouble;
        }
        return sum % 10 === 0;
    }

    // Extra checks after the field's own rules (common.js) have passed
    function checkCardNumber() {
        var $card = $("#card-number");
        var digits = $card.val().replace(/\s/g, "");

        if ($card.prop("disabled") || !digits || $card.attr("aria-invalid") === "true") {
            return $card.prop("disabled") || $card.attr("aria-invalid") !== "true";
        }
        if (digits.length < 13 || !passesLuhn(digits)) {
            setFieldError($card, "Enter a valid card number.");
            return false;
        }
        return true;
    }

    function checkCardExpiry() {
        var $expiry = $("#card-expiry");
        var match = /^(0[1-9]|1[0-2])\/([0-9]{2})$/.exec($expiry.val());

        if ($expiry.prop("disabled") || !match) {
            return $expiry.prop("disabled") || $expiry.attr("aria-invalid") !== "true";
        }

        var today = new Date();
        var year = 2000 + Number(match[2]);
        var month = Number(match[1]);

        if (year < today.getFullYear() || (year === today.getFullYear() && month < today.getMonth() + 1)) {
            setFieldError($expiry, "This card has expired.");
            return false;
        }
        return true;
    }

    // Delegated, so they run after common.js's own blur check
    $(document).on("blur", "#card-number", checkCardNumber);
    $(document).on("blur", "#card-expiry", checkCardExpiry);

    function clearCardFields() {
        $("#card-name, #card-number, #card-expiry, #card-cvv").val("").removeClass("is-valid is-invalid");
    }


    // ===============================
    // Promo code (recalculates the fare table from its data attributes)
    // ===============================

    var $fareTable = $("#fare-table");
    var netFare = Number($fareTable.attr("data-net-fare"));
    var portCharges = Number($fareTable.attr("data-port-charges"));
    var gstRate = Number($fareTable.attr("data-gst-rate"));

    function promoDiscount(promo) {
        var raw = promo.type === "percent" ? netFare * promo.value / 100 : promo.value;

        // Rounded down to the nearest ₹100, never more than the cap
        return Math.floor(Math.min(raw, promo.maxDiscount) / 100) * 100;
    }

    function updateTotals(discount, code) {
        var fareAfterPromo = netFare - discount;
        var gst = Math.round(fareAfterPromo * gstRate);
        var total = fareAfterPromo + gst + portCharges;

        $("#promo-row").prop("hidden", discount === 0);
        $("#promo-row-label").text(code);
        $("#promo-row-amount").text("− " + formatRupees(discount));
        $("#fare-gst").text(formatRupees(gst));
        $("#fare-total").text(formatRupees(total));
        $("#pay-amount").text(formatRupees(total));
    }

    function applyPromo() {
        var code = $.trim($("#promo-code").val()).toUpperCase();
        var promo = PROMO_CODES[code];
        var $message = $("#promo-message");

        if (!code) {
            $message.text("").attr("class", "text-small");
            updateTotals(0, "");
        } else if (!promo) {
            $message.text("This promo code is not valid.").attr("class", "text-small form-error");
            updateTotals(0, "");
        } else {
            $message.text(code + " applied: " + promo.description + ".").attr("class", "text-small text-success");
            updateTotals(promoDiscount(promo), code);
        }
    }

    $("#promo-apply").on("click", applyPromo);

    $("#promo-code").on("keydown", function (event) {
        if (event.key === "Enter") {
            event.preventDefault();
            applyPromo();
        }
    });


    // ===============================
    // Error summary
    // ===============================

    function showErrorSummary() {
        var $list = $("#form-error-list").empty();

        // Fields only (a dropdown's trigger button repeats its hidden input's state)
        $form.find("[aria-invalid='true']").not(".tc-select__trigger, .tc-datepicker__trigger").each(function () {
            var $field = $(this);
            var section = $field.closest("[data-error-label]").attr("data-error-label");
            var message = $("#" + $field.attr("id") + "-error").text();
            // A dropdown is focused through its trigger button
            var targetId = $field.is("[type=hidden]") ? $field.attr("id") + "-trigger" : $field.attr("id");
            var $link = $("<a></a>").attr("href", "#" + targetId).text((section ? section + ": " : "") + message);

            $list.append($("<li></li>").append($link));
        });

        $errorSummary.prop("hidden", $list.children().length === 0);
    }

    $errorSummary.on("click", "a", function (event) {
        event.preventDefault();
        $($(this).attr("href")).trigger("focus");
    });


    // ===============================
    // Pay (demo) → confirmation or failure page
    // ===============================

    $form.on("submit", function (event) {
        event.preventDefault();

        var isValid = TC.validateForm($form);

        isValid = checkCardNumber() && isValid;
        isValid = checkCardExpiry() && isValid;
        showErrorSummary();

        if (!isValid) {
            $errorSummary.trigger("focus");
            return;
        }

        var method = selectedMethod();
        var outcome = $form.find("input[name=scenario]:checked").val();

        // Card data never leaves this page and is cleared before navigating
        clearCardFields();
        TC.showLoader("Processing demo payment…");

        if (outcome === "success") {
            window.location.href = "confirmation.html?method=" + method;
        } else {
            window.location.href = "booking-failed.html?reason=" + outcome + "&method=" + method;
        }
    });

});
