/* =====================================================================
   Thomas Cook Cruise – booking-failed.js  (pages/booking-failed.html)

   DEMO failure page. All three failure messages are in the HTML; this file
   shows the one named in the URL (?reason=declined | insufficient-funds |
   timeout) and the payment method used (?method=…). The booking is never
   shown as confirmed here.
   ===================================================================== */

$(document).ready(function () {

    var urlParams = new URLSearchParams(window.location.search);


    // ===============================
    // Failure reason and payment method
    // ===============================

    // Show only the elements whose attribute matches the value (if that value exists on the page)
    function showMatching(attribute, value) {
        var $items = $("[" + attribute + "]");

        if (!value || !$items.filter("[" + attribute + "='" + value + "']").length) {
            return false;
        }
        $items.each(function () {
            $(this).prop("hidden", $(this).attr(attribute) !== value);
        });
        return true;
    }

    var reason = urlParams.get("reason");

    if (showMatching("data-reason", reason)) {
        // "Retry payment" tells the payment page why the last attempt failed
        $("#retry-payment").attr("href", "payment.html?retry=" + reason);
    }

    showMatching("data-method", urlParams.get("method"));

});
