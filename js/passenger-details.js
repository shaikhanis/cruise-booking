/* =====================================================================
   Thomas Cook Cruise – passenger-details.js  (pages/passenger-details.html)

   The traveller form is static HTML. Each field carries its own rules
   (required, data-pattern, min/max, data-error) and js/common.js
   (TC.validateForm / TC.validateField) checks them. This file adds:
     - digits-only phone inputs and the phone rule per country code
     - "emergency phone must differ from the lead guest's mobile"
     - the error summary at the top of the form
     - Continue → payment.html
   Nothing is stored: the static demo does not carry the entered names to
   the next page (API: post the travellers here, then go to payment).
   ===================================================================== */

$(document).ready(function () {

    var $form = $("#traveller-form");
    var $errorSummary = $("#form-error-summary");
    var INDIA_MOBILE = "^[6-9][0-9]{9}$";
    var INTERNATIONAL_PHONE = "^[0-9]{6,14}$";


    // ===============================
    // Phone numbers
    // ===============================

    // Digits only while typing
    $("#contact-mobile, #emergency-phone").on("input", function () {
        $(this).val($(this).val().replace(/[^0-9]/g, ""));
    });

    // India: 10-digit mobile starting 6–9; other countries: 6–14 digits
    $("[data-phone-code]").on("change", function () {
        var $phone = $($(this).attr("data-phone-code"));
        var isIndia = $(this).val() === "+91";

        $phone.attr("data-pattern", isIndia ? INDIA_MOBILE : INTERNATIONAL_PHONE);
        $phone.attr("data-error", isIndia ? "Enter a valid 10-digit mobile number." : "Enter a valid phone number (6–14 digits).");
        if ($phone.val()) {
            TC.validateField($phone);
        }
    });

    function setFieldError($field, message) {
        $("#" + $field.attr("id") + "-error").text(message);
        $field.attr("aria-invalid", "true").addClass("is-invalid").removeClass("is-valid");
    }

    // Runs after common.js has checked the field's own rules
    function checkEmergencyPhone() {
        var $emergency = $("#emergency-phone");
        var leadNumber = $("#contact-country-code").val() + $("#contact-mobile").val();
        var emergencyNumber = $("#emergency-country-code").val() + $emergency.val();

        if ($emergency.val() && emergencyNumber === leadNumber) {
            setFieldError($emergency, "Use a different number from the lead guest's mobile.");
            return false;
        }
        return $emergency.attr("aria-invalid") !== "true";
    }

    $(document).on("blur", "#emergency-phone", checkEmergencyPhone);


    // ===============================
    // Error summary
    // ===============================

    // One link per invalid field: "Guest 2: Enter the first name…"
    function showErrorSummary() {
        var $list = $("#form-error-list").empty();
        var seenGroups = {};

        // Fields only (a dropdown's trigger button repeats its hidden input's state)
        $form.find("[aria-invalid='true']").not(".tc-select__trigger, .tc-datepicker__trigger").each(function () {
            var $field = $(this);
            var name = $field.attr("name");
            // A dropdown is focused through its trigger button
            var targetId = $field.is("[type=hidden]") ? $field.attr("id") + "-trigger" : $field.attr("id");

            // Radio groups: one entry per group
            if ($field.is(":radio")) {
                if (seenGroups[name]) {
                    return;
                }
                seenGroups[name] = true;
            }

            var section = $field.closest("[data-error-label]").attr("data-error-label");
            var message = $("#" + ($field.attr("aria-describedby") || "").split(" ").pop()).text();
            var $link = $("<a></a>").attr("href", "#" + targetId).text((section ? section + ": " : "") + message);

            $list.append($("<li></li>").append($link));
        });

        $errorSummary.prop("hidden", $list.children().length === 0);
    }

    // Clicking a summary link focuses the field
    $errorSummary.on("click", "a", function (event) {
        event.preventDefault();
        $($(this).attr("href")).trigger("focus");
    });


    // ===============================
    // Continue to payment
    // ===============================

    $form.on("submit", function (event) {
        event.preventDefault();

        var isValid = TC.validateForm($form);

        isValid = checkEmergencyPhone() && isValid;
        showErrorSummary();

        if (!isValid) {
            $errorSummary.trigger("focus");
            return;
        }

        TC.showLoader("Saving traveller details…");
        window.location.href = $form.attr("action");
    });

});
