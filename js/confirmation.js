/* =====================================================================
   Thomas Cook Cruise – confirmation.js  (pages/confirmation.html)

   DEMO confirmation – the booking shown is static sample content.
     - shows the payment method passed in the URL (?method=upi)
     - Copy booking reference, Print, Download itinerary (.txt built from
       the itinerary table already on the page)
   ===================================================================== */

$(document).ready(function () {

    var urlParams = new URLSearchParams(window.location.search);


    // ===============================
    // Payment method used (from payment.html)
    // ===============================

    function showPaymentMethod(method) {
        var $methods = $("[data-method]");

        if (!$methods.filter("[data-method='" + method + "']").length) {
            return;
        }
        $methods.each(function () {
            $(this).prop("hidden", $(this).attr("data-method") !== method);
        });
    }

    showPaymentMethod(urlParams.get("method"));


    // ===============================
    // Copy booking reference
    // ===============================

    $("#copy-reference").on("click", function () {
        var reference = $.trim($("#booking-reference").text());

        if (!navigator.clipboard) {
            TC.showToast({ message: "Your booking reference is " + reference + "." });
            return;
        }

        navigator.clipboard.writeText(reference).then(function () {
            TC.showToast({ type: "success", message: "Booking reference copied." });
        }, function () {
            TC.showToast({ message: "Your booking reference is " + reference + "." });
        });
    });


    // ===============================
    // Print booking
    // ===============================

    $("#print-booking").on("click", function () {
        window.print();
    });


    // ===============================
    // Download itinerary (plain-text file from the table on this page)
    // ===============================

    function padText(text, width) {
        text = String(text);
        while (text.length < width) {
            text += " ";
        }
        return text;
    }

    function itineraryText() {
        var reference = $.trim($("#booking-reference").text());
        var lines = [
            "THOMAS COOK CRUISES – DEMO ITINERARY",
            "Booking reference: " + reference + " (demo)",
            "",
            $.trim($("#cruise-name").text()),
            $.trim($("#cruise-line").text()) + " · " + $.trim($("#cruise-ship").text()),
            "Cabin: " + $.trim($("#cabin-name").text()),
            "",
            padText("DAY", 5) + padText("DATE", 18) + padText("PORT", 32) + padText("ARRIVE", 8) + "DEPART"
        ];

        $("#itinerary-table tbody tr").each(function () {
            var cells = $(this).children().map(function () {
                return $.trim($(this).text());
            }).get();

            lines.push(padText(cells[0], 5) + padText(cells[1], 18) + padText(cells[2], 32) + padText(cells[3], 8) + cells[4]);
        });

        lines.push("", "Total paid: " + $.trim($("#amount-paid").text()), "Times are local and subject to change.");
        return lines.join("\r\n");
    }

    $("#download-itinerary").on("click", function () {
        var reference = $.trim($("#booking-reference").text());
        var file = new Blob([itineraryText()], { type: "text/plain;charset=utf-8" });
        var link = document.createElement("a");

        link.href = URL.createObjectURL(file);
        link.download = "itinerary-" + reference + ".txt";
        document.body.appendChild(link);
        link.click();
        link.remove();

        // Release the file once the browser has started the download
        window.setTimeout(function () {
            URL.revokeObjectURL(link.href);
        }, 1000);
    });

});
