/* =====================================================================
   Thomas Cook Cruise – contact-us.js  (pages/contact-us.html)

   Enquiry form. The validation rules are written on each field in the
   HTML (required, data-pattern, data-error) and checked by
   TC.validateForm in common.js.

   Static demo: nothing is sent. A future API call would replace the
   "Show the success message" step below.
   ===================================================================== */

$(document).ready(function () {

    var $form = $("#contact-form");
    var $success = $("#contact-success");
    var $mobile = $("#contact-mobile");


    // ===============================
    // Mobile number: digits only, rule depends on the country code
    // ===============================

    var MOBILE_RULES = {
        "+91": { pattern: "^[6-9][0-9]{9}$", error: "Enter a valid 10-digit mobile number." },
        other: { pattern: "^[0-9]{6,14}$", error: "Enter a valid mobile number (6–14 digits)." }
    };

    function updateMobileRule() {
        var rule = MOBILE_RULES[$("#contact-country-code").val()] || MOBILE_RULES.other;

        $mobile.attr({ "data-pattern": rule.pattern, "data-error": rule.error });
        if ($mobile.val()) {
            TC.validateField($mobile);
        }
    }

    $mobile.on("input", function () {
        $mobile.val($mobile.val().replace(/[^0-9]/g, ""));
    });

    $("#contact-country-code").on("change", updateMobileRule);


    // ===============================
    // Submit: validate, then show the success message
    // ===============================

    function resetForm() {
        $form[0].reset();
        $form.find(".is-valid, .is-invalid").removeClass("is-valid is-invalid");
        $form.find("[aria-invalid]").removeAttr("aria-invalid");
        $form.find(".form-error").text("");
        updateMobileRule();
    }

    $form.on("submit", function (event) {
        event.preventDefault();

        if (!TC.validateForm($form)) {
            return;
        }

        // Clear what was typed straight away – nothing is stored or sent
        resetForm();
        $form.prop("hidden", true);
        $success.prop("hidden", false).trigger("focus");
    });

    $("#contact-reset").on("click", function () {
        $success.prop("hidden", true);
        $form.prop("hidden", false);
        $("#contact-name").trigger("focus");
    });

});
