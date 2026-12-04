/* =====================================================================
   Thomas Cook Cruise – search-results.js  (pages/search-results.html)

   All 24 cruise cards are already in the HTML. Each card's <li> carries
   its facts as data attributes (data-destination, data-price, …), and this
   file only shows, hides and re-orders those cards.

   Two pieces of layout state are kept on <section id="srp"> and are
   completely independent of each other:
     data-view-mode     "grid" | "list"     – changed ONLY by the view buttons
     data-filter-panel  "open" | "closed"   – changed ONLY by the Filter button
   CSS picks the number of columns from both (grid: 3 closed / 2 open,
   list: always 1). Filtering, sorting and Load More never touch them.

   The current filters, sort and view are mirrored in the URL so a
   refreshed or shared link shows the same results.
   ===================================================================== */

$(document).ready(function () {

    var PAGE_SIZE = 9;
    // Filter groups that can hold several values → the card data attribute they test
    var LIST_FILTERS = {
        destination: "destination",
        port: "port",
        line: "line",
        ship: "ship",
        month: "months",
        duration: "duration",
        cabin: "cabins"
    };

    var $srp = $("#srp");
    var $list = $("#results-list");
    var $cards = $list.children(".cruise-list-item");
    var $filtersForm = $("#filters-form");
    var $filterToggle = $("#filters-toggle");
    var $priceInput = $("#filter-max-price");
    var $sortSelect = $("#sort-select");
    var desktopQuery = window.matchMedia("(min-width: 992px)");
    var urlParams = new URLSearchParams(window.location.search);

    var visibleCount = PAGE_SIZE;
    var activeCategory = "";
    var $matchingCards = $cards;


    // ===============================
    // Helpers
    // ===============================

    function formatRupees(amount) {
        return "₹" + Number(amount).toLocaleString("en-IN");
    }

    function plural(count, word) {
        return count + " " + word + (count === 1 ? "" : "s");
    }

    function cardValues($card, attribute) {
        return ($card.attr("data-" + attribute) || "").split(" ");
    }

    // Read every filter from the form: { destination: [...], ..., maxPrice, rating, category }
    function readFilters() {
        var filters = {};

        $.each(LIST_FILTERS, function (key) {
            filters[key] = $filtersForm.find("input[name='" + key + "']:checked").map(function () {
                return this.value;
            }).get();
        });

        filters.maxPrice = Number($priceInput.val()) < Number($priceInput.attr("max")) ? Number($priceInput.val()) : 0;
        filters.rating = Number($filtersForm.find("input[name=rating]:checked").val()) || 0;
        filters.category = activeCategory;
        return filters;
    }

    // Does one card pass every filter? skipKey ignores one group (used for counts).
    function cardMatches($card, filters, skipKey) {
        var passesLists = Object.keys(LIST_FILTERS).every(function (key) {
            var wanted = filters[key];

            if (key === skipKey || !wanted.length) {
                return true;
            }
            return cardValues($card, LIST_FILTERS[key]).some(function (value) {
                return wanted.indexOf(value) > -1;
            });
        });

        if (!passesLists) {
            return false;
        }
        if (skipKey !== "category" && filters.category && cardValues($card, "category").indexOf(filters.category) === -1) {
            return false;
        }
        if (filters.maxPrice && Number($card.attr("data-price")) > filters.maxPrice) {
            return false;
        }
        if (filters.rating && Number($card.attr("data-rating")) < filters.rating) {
            return false;
        }
        return true;
    }


    // ===============================
    // Sorting (re-orders the existing cards)
    // ===============================

    function numberData($card, name) {
        return Number($card.attr("data-" + name));
    }

    function byPrice(a, b) {
        return numberData(a, "price") - numberData(b, "price") || numberData(a, "order") - numberData(b, "order");
    }

    var SORTERS = {
        recommended: function (a, b) { return numberData(a, "order") - numberData(b, "order"); },
        "price-low": byPrice,
        "price-high": function (a, b) { return byPrice(b, a); },
        "duration-short": function (a, b) { return numberData(a, "nights") - numberData(b, "nights") || byPrice(a, b); },
        "duration-long": function (a, b) { return numberData(b, "nights") - numberData(a, "nights") || byPrice(a, b); },
        departure: function (a, b) { return a.attr("data-sailing").localeCompare(b.attr("data-sailing")) || byPrice(a, b); },
        rating: function (a, b) { return numberData(b, "rating") - numberData(a, "rating") || numberData(b, "reviews") - numberData(a, "reviews") || byPrice(a, b); }
    };

    function sortCards() {
        var sorter = SORTERS[$sortSelect.val()] || SORTERS.recommended;
        var sorted = $cards.get().map(function (card) {
            return $(card);
        }).sort(sorter);

        sorted.forEach(function ($card) {
            $list.append($card);
        });
    }


    // ===============================
    // Show results (filter + Load More)
    // ===============================

    function showResults() {
        var filters = readFilters();

        $matchingCards = $list.children(".cruise-list-item").filter(function () {
            return cardMatches($(this), filters, null);
        });

        // Hide everything, then show the first visibleCount matches (in current sort order)
        $cards.prop("hidden", true);
        $matchingCards.slice(0, visibleCount).prop("hidden", false);

        updateCount();
        updateLoadMore();
        updateChips(filters);
        updateCategoryTabs(filters);
        updateFilterCounts(filters);
        updateUrl(filters);
        $("#results-empty").prop("hidden", $matchingCards.length > 0);
    }

    // A new filter or sort starts again at the first 9 results
    function refreshResults() {
        visibleCount = PAGE_SIZE;
        showResults();
    }

    function updateCount() {
        var total = $matchingCards.length;
        var reviews = 0;
        var weightedRating = 0;

        $matchingCards.each(function () {
            reviews += numberData($(this), "reviews");
            weightedRating += numberData($(this), "rating") * numberData($(this), "reviews");
        });

        $("#results-count").text(total ? plural(total, "cruise") + " found" : "No cruises found");
        $("#filters-apply").text("Show " + plural(total, "cruise"));

        // Average rating weighted by number of reviews
        var $rating = $("#results-rating").prop("hidden", total === 0);

        if (total) {
            var average = (weightedRating / reviews).toFixed(1);

            $rating.find("strong").text(average);
            $rating.find("span").last().text(reviews.toLocaleString("en-IN") + " reviews");
            $rating.attr("aria-label", "Average guest rating " + average + " out of 5 from " + reviews.toLocaleString("en-IN") + " reviews");
        }
    }

    function updateLoadMore() {
        var total = $matchingCards.length;
        var shown = Math.min(visibleCount, total);
        var remaining = total - shown;

        $("#results-more").prop("hidden", total === 0);
        $("#load-more").prop("hidden", remaining === 0);
        $("#load-more-text").text("Load " + plural(Math.min(PAGE_SIZE, remaining), "more cruise"));
        $("#results-progress").text(remaining > 0 ? "Showing " + shown + " of " + plural(total, "cruise") : "You have seen all " + plural(total, "cruise"));
        $("#results-progress-fill").css("transform", "scaleX(" + (total ? shown / total : 0) + ")");
    }

    $("#load-more").on("click", function () {
        var $firstNew = $matchingCards.eq(visibleCount);

        visibleCount += PAGE_SIZE;
        showResults();

        // Move keyboard focus to the first newly shown cruise
        $firstNew.find(".cruise-card__title a").trigger("focus");
    });


    // ===============================
    // Applied filter chips
    // ===============================

    // key/value are written on the chip so it is clear which filter it removes
    function addChip(label, key, value, onRemove) {
        var $chip = $($("#chip-template").html());

        $chip.find(".filter-chip__text").text(label);
        $chip.find("button").attr({ "data-chip-key": key, "data-chip-value": value });
        $chip.find("button").attr("aria-label", "Remove filter: " + label).on("click", function () {
            onRemove();
            refreshResults();
            $("#results-count").trigger("focus");
        });
        // Chips go before the static "Clear all" item
        $chip.attr("data-chip", "").insertBefore("#chips-clear-all");
    }

    function updateChips(filters) {
        var chipCount = 0;

        $("#active-filters [data-chip]").remove();

        if (filters.category) {
            chipCount += 1;
            addChip(categoryLabel(filters.category), "category", filters.category, function () {
                activeCategory = "";
            });
        }

        $filtersForm.find("input[type=checkbox]:checked").each(function () {
            var $input = $(this);

            chipCount += 1;
            addChip($input.siblings(".filter-option__label").text(), $input.attr("name"), $input.val(), function () {
                $input.prop("checked", false);
            });
        });

        if (filters.maxPrice) {
            chipCount += 1;
            addChip("Up to " + formatRupees(filters.maxPrice), "maxPrice", filters.maxPrice, function () {
                $priceInput.val($priceInput.attr("max")).trigger("input");
            });
        }

        if (filters.rating) {
            chipCount += 1;
            addChip("Rating " + filters.rating + "+", "rating", filters.rating, function () {
                $("#filter-rating-any").prop("checked", true);
            });
        }

        $("#active-filters").prop("hidden", chipCount === 0);
        $("#chips-clear-all").prop("hidden", chipCount < 2);
        $("#filters-count").text(chipCount ? chipCount : "");
    }


    // ===============================
    // Category tabs (All / Bestsellers / Offers / New / Round trips)
    // ===============================

    var $categoryTabs = $("#category-tabs .srp-tab");

    // Remember each tab's name without its "(count)"
    $categoryTabs.each(function () {
        $(this).attr("data-label", $.trim($(this).text().replace(/\(\d+\)/, "")));
    });

    function categoryLabel(categoryId) {
        return $categoryTabs.filter("[data-category='" + categoryId + "']").attr("data-label");
    }

    function updateCategoryTabs(filters) {
        $categoryTabs.each(function () {
            var $tab = $(this);
            var category = $tab.attr("data-category");
            var count = $cards.filter(function () {
                return cardMatches($(this), filters, "category") && (!category || cardValues($(this), "category").indexOf(category) > -1);
            }).length;
            var isActive = category === activeCategory;

            $tab.text($tab.attr("data-label") + " (" + count + ")");
            $tab.attr("aria-pressed", String(isActive)).prop("disabled", !isActive && count === 0);
        });
    }

    $categoryTabs.on("click", function () {
        activeCategory = $(this).attr("data-category");
        refreshResults();
    });


    // ===============================
    // Filter panel: counts, group toggles, search inside a group
    // ===============================

    // The number next to each option = results you would get by ticking it
    function updateFilterCounts(filters) {
        $filtersForm.find(".filter-group").each(function () {
            var key = $(this).attr("data-filter-group");
            var attribute = LIST_FILTERS[key];
            var selected = $(this).find("input:checked").filter(function () {
                return this.value;
            }).length;

            $(this).find("[data-selected-count]").text(selected ? selected + " selected" : "");

            if (!attribute) {
                return;
            }

            $(this).find("input[type=checkbox]").each(function () {
                var value = this.value;
                var count = $cards.filter(function () {
                    return cardMatches($(this), filters, key) && cardValues($(this), attribute).indexOf(value) > -1;
                }).length;

                // An option that would give no results cannot be ticked
                $("[data-count-for='" + this.id + "']").text(count);
                $(this).prop("disabled", count === 0 && !this.checked);
                $(this).closest(".filter-option").toggleClass("is-disabled", count === 0 && !this.checked);
            });
        });
    }

    $filtersForm.on("change", "input[type=checkbox], input[type=radio]", refreshResults);

    $priceInput.on("input", function () {
        $("#price-value").text("Up to " + formatRupees($(this).val()));
    }).on("change", refreshResults);

    // Open/close one filter group (height animates in CSS)
    $filtersForm.find(".filter-group__toggle").on("click", function () {
        var $group = $(this).closest(".filter-group");
        var willOpen = !$group.hasClass("is-open");

        $group.toggleClass("is-open", willOpen);
        $(this).attr("aria-expanded", String(willOpen));
    });

    // "Search destination" etc. – hide options that do not match
    $filtersForm.find("[data-filter-search]").on("input", function () {
        var term = $.trim($(this).val()).toLowerCase();

        $(this).closest("fieldset").find(".filter-option").each(function () {
            $(this).prop("hidden", term !== "" && $(this).attr("data-option-label").indexOf(term) === -1);
        });
    });

    function clearAllFilters() {
        $filtersForm.find("input[type=checkbox]").prop("checked", false);
        $("#filter-rating-any").prop("checked", true);
        $priceInput.val($priceInput.attr("max")).trigger("input");
        $filtersForm.find("[data-filter-search]").val("").trigger("input");
        activeCategory = "";
        refreshResults();
    }

    $(document).on("click", "[data-clear-filters]", clearAllFilters);


    // ===============================
    // Filter panel open / closed   (never changes the view mode)
    // ===============================

    var releasePanelFocus = null;

    function setFilterPanelOpen(isOpen) {
        if (isOpen === ($srp.attr("data-filter-panel") === "open")) {
            return;
        }

        $srp.attr("data-filter-panel", isOpen ? "open" : "closed");
        $("#filters").toggleClass("is-open", isOpen);
        $filterToggle.attr("aria-expanded", String(isOpen));

        // Desktop: the panel sits beside the results
        if (desktopQuery.matches) {
            playLayoutTransition();
            return;
        }

        // Mobile/tablet: the panel is a drawer over the page
        $("body").toggleClass("is-scroll-locked", isOpen);

        if (isOpen) {
            releasePanelFocus = TC.trapFocus($("#filters .filters__panel"), function () {
                setFilterPanelOpen(false);
            });
        } else {
            if (releasePanelFocus) {
                releasePanelFocus();
                releasePanelFocus = null;
            }
            $filterToggle.trigger("focus");
        }
    }

    $filterToggle.on("click", function () {
        setFilterPanelOpen($srp.attr("data-filter-panel") !== "open");
    });

    $("[data-filters-close]").on("click", function () {
        setFilterPanelOpen(false);
    });

    // Escape closes the desktop panel too
    $("#filters").on("keydown", function (event) {
        if (event.key === "Escape" && desktopQuery.matches) {
            setFilterPanelOpen(false);
            $filterToggle.trigger("focus");
        }
    });

    // Leaving the mobile layout with the drawer open: unlock the page
    $(desktopQuery).on("change", function () {
        $("body").removeClass("is-scroll-locked");
        if (releasePanelFocus) {
            releasePanelFocus();
            releasePanelFocus = null;
        }
    });


    // ===============================
    // Grid / list view   (never changes the filter panel)
    // ===============================

    function setViewMode(mode) {
        if (mode !== "grid" && mode !== "list") {
            return;
        }
        if ($srp.attr("data-view-mode") !== mode) {
            playLayoutTransition();
        }
        $srp.attr("data-view-mode", mode);
        $(".view-toggle__button").each(function () {
            $(this).attr("aria-pressed", String($(this).attr("data-view") === mode));
        });
    }

    $(".view-toggle__button").on("click", function () {
        setViewMode($(this).attr("data-view"));
        updateUrl(readFilters());
    });

    // Short fade when the columns change (skipped for reduced motion)
    function playLayoutTransition() {
        if (TC.prefersReducedMotion.matches || !$list[0].animate) {
            return;
        }
        $list[0].animate([
            { opacity: 0.35, transform: "translateY(8px)" },
            { opacity: 1, transform: "none" }
        ], { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
    }


    // ===============================
    // Sort
    // ===============================

    $sortSelect.on("change", function () {
        sortCards();
        refreshResults();
    });


    // ===============================
    // Sticky toolbar shadow (desktop)
    // ===============================

    if ("IntersectionObserver" in window) {
        new IntersectionObserver(function (entries) {
            var entry = entries[0];

            $("#srp-toolbar").toggleClass("is-stuck", !entry.isIntersecting && entry.boundingClientRect.top < 0);
        }).observe($("#srp-toolbar-sentinel")[0]);
    }


    // ===============================
    // Modify search panel + "Your search" summary
    // ===============================

    $("#modify-search-toggle").on("click", function () {
        var willOpen = $("#modify-search-panel").prop("hidden");

        $("#modify-search-panel").prop("hidden", !willOpen);
        $(this).attr("aria-expanded", String(willOpen));
    });

    // Fill the summary from the search the user came with (labels come from the search form options)
    function searchFormLabel(name, value) {
        return $.trim($(".cruise-search input[name='" + name + "']").closest("[data-select]").find("li[data-value='" + value + "']").text());
    }

    ["destination", "port", "month", "duration"].forEach(function (name) {
        var value = (urlParams.get(name) || "").split(",")[0];

        if (value && searchFormLabel(name, value)) {
            $("[data-criteria='" + name + "']").text(searchFormLabel(name, value));
        }
    });
    $("[data-criteria='guests']").text($("[data-guest-summary]").first().text());


    // ===============================
    // URL (filters, sort and view survive refresh and sharing)
    // ===============================

    function updateUrl(filters) {
        var params = new URLSearchParams();

        $.each(LIST_FILTERS, function (key) {
            if (filters[key].length) {
                params.set(key, filters[key].join(","));
            }
        });
        if (filters.category) {
            params.set("category", filters.category);
        }
        if (filters.maxPrice) {
            params.set("maxPrice", filters.maxPrice);
        }
        if (filters.rating) {
            params.set("rating", filters.rating);
        }
        if ($sortSelect.val() !== "recommended") {
            params.set("sort", $sortSelect.val());
        }
        if ($srp.attr("data-view-mode") === "list") {
            params.set("view", "list");
        }
        // Keep the guest party from the search form
        ["adults", "children", "childAge1", "childAge2", "childAge3"].forEach(function (name) {
            if (urlParams.get(name)) {
                params.set(name, urlParams.get(name));
            }
        });

        var query = params.toString();

        window.history.replaceState(null, "", window.location.pathname + (query ? "?" + query : ""));
    }

    // Apply the filters from the URL (links from the home page, footer, search form…)
    function readUrl() {
        $.each(LIST_FILTERS, function (key) {
            (urlParams.get(key) || "").split(",").forEach(function (value) {
                $filtersForm.find("input[name='" + key + "'][value='" + value + "']").prop("checked", true);
            });
        });

        if ($categoryTabs.filter("[data-category='" + urlParams.get("category") + "']").length) {
            activeCategory = urlParams.get("category");
        }
        if (Number(urlParams.get("maxPrice"))) {
            $priceInput.val(urlParams.get("maxPrice")).trigger("input");
        }
        if (urlParams.get("rating")) {
            $filtersForm.find("input[name=rating][value='" + urlParams.get("rating") + "']").prop("checked", true);
        }
        if (urlParams.get("sort") && TC.setSelectValue($sortSelect, urlParams.get("sort"), true)) {
            sortCards();
        }
        setViewMode(urlParams.get("view") === "list" ? "list" : "grid");
    }


    // ===============================
    // Compare (up to 3 cruises, desktop)
    // ===============================

    var MAX_COMPARE = 3;
    var $compareToggle = $("#compare-toggle");
    var $compareTray = $("#compare-tray");

    function selectedCompareCards() {
        return $cards.filter(function () {
            return $(this).find("[data-compare-id]").prop("checked");
        });
    }

    function updateCompareTray() {
        var $selected = selectedCompareCards();
        var count = $selected.length;

        $("#compare-list").empty();
        $selected.each(function () {
            var $card = $(this);
            var title = $.trim($card.find(".cruise-card__title").text());
            var $item = $($("#compare-item-template").html());

            $item.find(".filter-chip__text").text(title);
            $item.find("button").attr("aria-label", "Remove from comparison: " + title).on("click", function () {
                $card.find("[data-compare-id]").prop("checked", false);
                updateCompareTray();
            });
            $("#compare-list").append($item);
        });

        $("#compare-count").text(count + " of " + MAX_COMPARE + " selected");
        $("#compare-open").prop("disabled", count < 2).text(count < 2 ? "Select one more" : "Compare " + count + " cruises");
        $compareTray.prop("hidden", count === 0 || $srp.attr("data-compare") !== "on");
        $("body").toggleClass("has-compare-tray", !$compareTray.prop("hidden"));
    }

    $compareToggle.on("change", function () {
        $srp.attr("data-compare", this.checked ? "on" : "off");
        if (!this.checked) {
            $cards.find("[data-compare-id]").prop("checked", false);
        }
        updateCompareTray();
    });

    $list.on("change", "[data-compare-id]", function () {
        if (this.checked && selectedCompareCards().length > MAX_COMPARE) {
            this.checked = false;
            TC.showToast({ message: "You can compare up to " + MAX_COMPARE + " cruises. Remove one to add another." });
        }
        updateCompareTray();
    });

    $("#compare-clear").on("click", function () {
        $cards.find("[data-compare-id]").prop("checked", false);
        updateCompareTray();
    });

    // Text for each table row, read from the card that is already on the page
    function compareCellValues($card) {
        var $meta = $card.find(".meta-list li");
        var portCharges = $card.find(".cruise-card__breakdown dt").filter(function () {
            return $(this).text().indexOf("Port charges") > -1;
        }).next("dd").text();

        return {
            price: formatRupees($card.attr("data-price")),
            portCharges: portCharges ? $.trim(portCharges) + " per guest" : "–",
            ship: $.trim($card.find(".cruise-card__line").text()),
            destination: $.trim($meta.eq(3).text()),
            nights: $.trim($meta.eq(0).text()),
            port: $.trim($meta.eq(1).text()).replace(/^From\s*/, ""),
            sailing: $.trim($meta.eq(2).text()).replace(/^Next:\s*/, ""),
            route: $card.find(".cruise-card__itinerary li").map(function () {
                return $.trim($(this).text());
            }).get().join(" → "),
            rating: $.trim($card.find(".rating").text()).replace(/\s+/g, " ")
        };
    }

    $("#compare-open").on("click", function () {
        var $table = $("#compare-table");
        var $selected = selectedCompareCards();
        var lowestPrice = Math.min.apply(null, $selected.map(function () {
            return numberData($(this), "price");
        }).get());

        // Remove the columns from the last comparison, keep the row headings
        $table.find("td, thead th:not(:first-child)").remove();

        $selected.each(function () {
            var $card = $(this);
            var values = compareCellValues($card);
            var $link = $card.find(".cruise-card__title a");
            var $heading = $("<th scope='col'></th>");

            $heading.append($card.find(".cruise-card__image").clone().removeAttr("fetchpriority").attr("loading", "lazy"));
            $heading.append(document.createTextNode($.trim($link.text())));
            $table.find("[data-compare-row='title']").append($heading);

            $table.find("tbody tr").each(function () {
                var row = $(this).attr("data-compare-row");
                var $cell = $("<td></td>");

                if (row === "link") {
                    $cell.append($("<a class='btn btn_primary btn_sm'>View details</a>").attr("href", $link.attr("href")));
                } else {
                    $cell.text(values[row]);
                }
                if (row === "price" && numberData($card, "price") === lowestPrice) {
                    $cell.append(" <span class='compare-table__best'>Lowest</span>");
                }
                $(this).append($cell);
            });
        });

        window.bootstrap.Modal.getOrCreateInstance($("#compareModal")[0]).show();
    });


    // ===============================
    // Start
    // ===============================

    readUrl();
    showResults();

});
