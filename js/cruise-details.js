/* =====================================================================
   Thomas Cook Cruise – cruise-details.js  (pages/cruise-details.html)

   The whole sample cruise (7-Night Western Mediterranean Highlights) is
   static HTML. This file only handles what the user does on the page:
     Photo gallery · Section tabs · Deck tabs · Sailing / cabin / guests
     choice · Fare breakdown · Cabin details modal · Continue to booking

   Prices come from data attributes already in the HTML:
     #pricing         data-offer-percent, data-port-charges, data-gst-rate,
                      data-child-ratio, data-nights
     .cabin-card      data-cabin, data-price (brochure fare per person)
     sailing radios   data-price-factor (season surcharge, 1 = none)
   When the booking API is connected, the server must calculate the real
   fare – these numbers are demo values only.
   ===================================================================== */

$(document).ready(function () {

    var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    var MAX_GUESTS = 4;

    var $pricing = $("#pricing");
    var fareRules = {
        offerPercent: Number($pricing.attr("data-offer-percent")),
        portCharges: Number($pricing.attr("data-port-charges")),
        gstRate: Number($pricing.attr("data-gst-rate")),
        childRatio: Number($pricing.attr("data-child-ratio")),
        nights: Number($pricing.attr("data-nights"))
    };

    var guests = { adults: 2, children: 0 };


    // ===============================
    // Helpers
    // ===============================

    function formatRupees(amount) {
        return "₹" + Math.round(amount).toLocaleString("en-IN");
    }

    function roundToHundred(amount) {
        return Math.round(amount / 100) * 100;
    }

    function plural(count, word, pluralWord) {
        return count + " " + (count === 1 ? word : (pluralWord || word + "s"));
    }

    // "2027-04-17" + 3 days → "20 Apr 2027" (or "Tue, 20 Apr 2027" with the weekday)
    function formatDate(isoDate, addDays, withWeekday) {
        var parts = isoDate.split("-");
        var date = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]) + (addDays || 0)));
        var text = date.getUTCDate() + " " + MONTHS[date.getUTCMonth()] + " " + date.getUTCFullYear();

        return withWeekday ? WEEKDAYS[date.getUTCDay()] + ", " + text : text;
    }

    function guestSummary() {
        var text = plural(guests.adults, "Adult");

        if (guests.children) {
            text += ", " + plural(guests.children, "Child", "Children");
        }
        return text;
    }


    // ===============================
    // Photo gallery (lightbox modal written in the HTML)
    // ===============================

    var $galleryModal = $("#galleryModal");
    var $slides = $galleryModal.find(".lightbox__slide");
    var currentSlide = 0;

    function showSlide(index) {
        currentSlide = (index + $slides.length) % $slides.length;

        $slides.prop("hidden", true).eq(currentSlide).prop("hidden", false);
        $galleryModal.find(".lightbox__strip-item").removeClass("is-active").removeAttr("aria-current")
            .eq(currentSlide).addClass("is-active").attr("aria-current", "true");
    }

    $("#pdp-gallery [data-gallery-index]").on("click", function () {
        showSlide(Number($(this).attr("data-gallery-index")));
        window.bootstrap.Modal.getOrCreateInstance($galleryModal[0]).show();
    });

    $galleryModal.find("[data-lightbox-step]").on("click", function () {
        showSlide(currentSlide + Number($(this).attr("data-lightbox-step")));
    });

    $galleryModal.find("[data-lightbox-index]").on("click", function () {
        showSlide(Number($(this).attr("data-lightbox-index")));
    });

    $galleryModal.on("keydown", function (event) {
        if (event.key === "ArrowRight") {
            showSlide(currentSlide + 1);
        } else if (event.key === "ArrowLeft") {
            showSlide(currentSlide - 1);
        }
    });


    // ===============================
    // Section tabs (highlight the section in view)
    // ===============================

    var $sectionLinks = $(".section-tabs__link");

    if ("IntersectionObserver" in window) {
        var sectionObserver = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) {
                    return;
                }
                $sectionLinks.removeClass("is-active").removeAttr("aria-current");
                $sectionLinks.filter("[href='#" + entry.target.id + "']").addClass("is-active").attr("aria-current", "location");
            });
        }, { rootMargin: "-140px 0px -60% 0px" });

        $sectionLinks.each(function () {
            var section = document.getElementById($(this).attr("href").slice(1));

            if (section) {
                sectionObserver.observe(section);
            }
        });
    }


    // ===============================
    // Deck tabs (arrow keys move between tabs)
    // ===============================

    var $deckTabs = $(".deck-tabs__tab");

    function selectDeckTab($tab) {
        $deckTabs.attr({ "aria-selected": "false", tabindex: "-1" });
        $(".deck-tabs__panel").prop("hidden", true);
        $tab.attr({ "aria-selected": "true", tabindex: "0" });
        $("#" + $tab.attr("aria-controls")).prop("hidden", false);
    }

    $deckTabs.on("click", function () {
        selectDeckTab($(this));
    }).on("keydown", function (event) {
        var index = $deckTabs.index(this);
        var nextIndex = null;

        if (event.key === "ArrowRight") {
            nextIndex = (index + 1) % $deckTabs.length;
        } else if (event.key === "ArrowLeft") {
            nextIndex = (index - 1 + $deckTabs.length) % $deckTabs.length;
        } else if (event.key === "Home") {
            nextIndex = 0;
        } else if (event.key === "End") {
            nextIndex = $deckTabs.length - 1;
        }

        if (nextIndex !== null) {
            event.preventDefault();
            selectDeckTab($deckTabs.eq(nextIndex));
            $deckTabs.eq(nextIndex).trigger("focus");
        }
    });


    // ===============================
    // Selection: sailing, cabin and prices
    // ===============================

    function selectedSailing() {
        return $("input[name=sailing]:checked");
    }

    function selectedCabin() {
        return $(".cabin-card").has("input[name=cabin]:checked");
    }

    // Brochure and offer price per person for one cabin on the selected sailing
    function cabinFare($cabinCard) {
        var brochure = roundToHundred(Number($cabinCard.attr("data-price")) * Number(selectedSailing().attr("data-price-factor")));

        return {
            brochure: brochure,
            offer: roundToHundred(brochure * (1 - fareRules.offerPercent / 100))
        };
    }

    // Cabin prices, the "From" price in the header and the mobile bar
    function updateCabinPrices() {
        $(".cabin-card").each(function () {
            var fare = cabinFare($(this));

            $(this).find("[data-price-was]").text(formatRupees(fare.brochure));
            $(this).find("[data-price-now]").text(formatRupees(fare.offer));
        });

        // The cheapest cabin is the first card
        var cheapest = cabinFare($(".cabin-card").first());

        $("#pdp-price-from [data-price-was]").text(formatRupees(cheapest.brochure));
        $("#pdp-price-from [data-price-now]").text(formatRupees(cheapest.offer));
        return cheapest.offer;
    }

    // Itinerary dates follow the chosen sailing date
    function updateItineraryDates() {
        var sailingDate = selectedSailing().val();

        $("[data-day-offset]").each(function () {
            $(this).text(formatDate(sailingDate, Number($(this).attr("data-day-offset")), true));
        });
    }

    function updateCabinCards() {
        $(".cabin-card").each(function () {
            var isSelected = $(this).find("input[name=cabin]").prop("checked");

            $(this).toggleClass("is-selected", isSelected);
            $(this).find(".cabin-card__select span").text(isSelected ? "Selected" : "Select cabin");
        });
    }

    // Same calculation as the old booking service (demo only – the API will provide the real quote)
    function calculateQuote($cabinCard) {
        var adultFare = cabinFare($cabinCard).brochure;
        var childFare = roundToHundred(adultFare * fareRules.childRatio);
        var cruiseFare = adultFare * guests.adults + childFare * guests.children;
        var offerDiscount = roundToHundred(cruiseFare * fareRules.offerPercent / 100);
        var netFare = cruiseFare - offerDiscount;
        var gst = Math.round(netFare * fareRules.gstRate);
        var guestCount = guests.adults + guests.children;
        var portCharges = fareRules.portCharges * guestCount;

        return {
            adultFare: adultFare,
            childFare: childFare,
            offerDiscount: offerDiscount,
            gst: gst,
            guestCount: guestCount,
            portCharges: portCharges,
            total: netFare + gst + portCharges
        };
    }

    function updateFareAndSummary(priceFrom) {
        var $cabinCard = selectedCabin();
        var sailingDate = selectedSailing().val();

        $("#summary-sailing").text(formatDate(sailingDate) + " – " + formatDate(sailingDate, fareRules.nights));
        $("#summary-cabin").text($cabinCard.length ? $.trim($cabinCard.find(".cabin-card__title").text()) : "Not selected yet");
        $("#summary-guests").text(guestSummary());
        $("#pdp-summary-error").prop("hidden", true);

        if (!$cabinCard.length) {
            $("#fare-empty").prop("hidden", false);
            $("#fare-table").prop("hidden", true);
            $("#pdp-summary-total").text("Select a cabin");
            $("#pdp-mobile-label").text("From, per person");
            $("#pdp-mobile-price").text(formatRupees(priceFrom));
            return;
        }

        var quote = calculateQuote($cabinCard);

        $("#fare-adult-detail").text(guests.adults + " × " + formatRupees(quote.adultFare));
        $("#fare-adult-total").text(formatRupees(quote.adultFare * guests.adults));
        $("#fare-child-row").prop("hidden", guests.children === 0);
        $("#fare-child-detail").text(guests.children + " × " + formatRupees(quote.childFare));
        $("#fare-child-total").text(formatRupees(quote.childFare * guests.children));
        $("#fare-offer").text("− " + formatRupees(quote.offerDiscount));
        $("#fare-gst").text(formatRupees(quote.gst));
        $("#fare-port-detail").text(quote.guestCount + " × " + formatRupees(fareRules.portCharges));
        $("#fare-port-total").text(formatRupees(quote.portCharges));
        $("#fare-guests").text(plural(quote.guestCount, "guest"));
        $("#fare-total").text(formatRupees(quote.total));

        $("#fare-empty").prop("hidden", true);
        $("#fare-table").prop("hidden", false);
        $("#pdp-summary-total").text(formatRupees(quote.total));
        $("#pdp-mobile-label").text("Total for " + plural(quote.guestCount, "guest"));
        $("#pdp-mobile-price").text(formatRupees(quote.total));
    }

    function updateSelection() {
        var priceFrom = updateCabinPrices();

        updateItineraryDates();
        updateCabinCards();
        updateFareAndSummary(priceFrom);
    }

    $("input[name=sailing]").on("change", updateSelection);
    $("input[name=cabin]").on("change", updateSelection);


    // ===============================
    // Guests in the cabin (adults, children and child ages)
    // ===============================

    var $guestBox = $("[data-pdp-guests]");

    function updateGuestControls() {
        var total = guests.adults + guests.children;

        $guestBox.find("[data-guest-count='adults']").text(guests.adults);
        $guestBox.find("[data-guest-count='children']").text(guests.children);
        $guestBox.find("[data-guest-step='adults'][data-change='-1']").prop("disabled", guests.adults <= 1);
        $guestBox.find("[data-guest-step='children'][data-change='-1']").prop("disabled", guests.children <= 0);
        $guestBox.find("[data-guest-step][data-change='1']").prop("disabled", total >= MAX_GUESTS);

        // One age dropdown per child; hidden ones are disabled so they are not checked
        $guestBox.find("[data-child-age]").each(function () {
            var isShown = Number($(this).attr("data-child-age")) <= guests.children;

            $(this).prop("hidden", !isShown).find("input[type=hidden]").prop("disabled", !isShown);
        });
        $guestBox.find("[data-child-ages]").prop("hidden", guests.children === 0);
        $guestBox.find("[data-guest-error]").text("");
    }

    $guestBox.find("[data-guest-step]").on("click", function () {
        guests[$(this).attr("data-guest-step")] += Number($(this).attr("data-change"));
        updateGuestControls();
        updateSelection();
    });

    // The trigger of the first child-age dropdown that has no age yet
    function missingChildAge() {
        return $guestBox.find("[data-child-age]:not([hidden]) input[type=hidden]").filter(function () {
            return !$(this).val();
        }).first().closest("[data-select]").find(".tc-select__trigger");
    }


    // ===============================
    // Cabin details modal (filled from the cabin card already on the page)
    // ===============================

    var $cabinModal = $("#cabinInfoModal");
    var cabinInModal = "";

    $(".cabin-card [data-cabin-info]").on("click", function () {
        var $card = $(this).closest(".cabin-card");

        cabinInModal = $card.attr("data-cabin");
        $("#cabin-info-title").text($.trim($card.find(".cabin-card__title").text()));
        $("#cabin-info-image").attr({ src: $card.find(".cabin-card__image").attr("src"), alt: $card.find(".cabin-card__image").attr("alt") });
        $("#cabin-info-description").text($.trim($card.find(".cabin-card__meta").next("p").text()));
        $("#cabin-info-meta").text($.trim($card.find(".cabin-card__meta").text()));
        $("#cabin-info-price").text($.trim($card.find("[data-price-now]").text()));
        $("#cabin-info-amenities").empty().append($card.find(".cabin-card__amenities li").clone());

        window.bootstrap.Modal.getOrCreateInstance($cabinModal[0]).show();
    });

    $("#cabin-info-select").on("click", function () {
        $("#cabin-" + cabinInModal).prop("checked", true).trigger("change");
        window.bootstrap.Modal.getOrCreateInstance($cabinModal[0]).hide();
        TC.showToast({ type: "success", message: "Cabin selected. Review the fare and continue when ready." });
    });


    // ===============================
    // Continue to booking (passenger details page with static demo values)
    // ===============================

    function showSummaryError(message, $scrollTo, $focus) {
        $("#pdp-summary-error").text(message).prop("hidden", false);
        $scrollTo[0].scrollIntoView({ behavior: TC.prefersReducedMotion.matches ? "auto" : "smooth" });
        if ($focus && $focus.length) {
            $focus[0].focus({ preventScroll: true });
        }
    }

    $("[data-continue-booking]").on("click", function () {
        var $missingAge = missingChildAge();

        if ($missingAge.length) {
            $guestBox.find("[data-guest-error]").text("Please choose an age for each child.");
            showSummaryError("Please select the age of each child travelling.", $pricing, $missingAge);
            return;
        }
        if (!selectedCabin().length) {
            showSummaryError("Please choose a cabin to continue.", $("#cabins"), $("input[name=cabin]").first());
            return;
        }

        TC.showLoader("Preparing your booking…");
        window.location.href = "passenger-details.html";
    });


    // ===============================
    // Start
    // ===============================

    updateGuestControls();
    updateSelection();

});
