/* =====================================================================
   Thomas Cook Cruise – faq.js  (pages/faq.html)

   Every question is already in the HTML, grouped in
   <section class="faq-group" data-faq-category="...">.
   This file only shows and hides those questions by topic and by search
   text. Opening/closing answers is handled by common.js (accordions).
   ===================================================================== */

$(document).ready(function () {

    var $search = $("#faq-search");
    var $groups = $("#faq-groups .faq-group");
    var $items = $groups.find(".accordion__item");
    var totalQuestions = $items.length;


    // ===============================
    // Helpers
    // ===============================

    function selectedCategory() {
        return $("input[name='faq-category']:checked").val() || "";
    }

    function setAnswerOpen($item, isOpen) {
        var $trigger = $item.find(".accordion__trigger");

        $trigger.attr("aria-expanded", String(isOpen));
        $("#" + $trigger.attr("aria-controls")).prop("hidden", !isOpen);
    }


    // ===============================
    // Filter questions by topic and search text
    // ===============================

    function filterQuestions() {
        var category = selectedCategory();
        var term = $.trim($search.val()).toLowerCase();
        var visibleCount = 0;

        $groups.each(function () {
            var $group = $(this);
            var inCategory = !category || $group.attr("data-faq-category") === category;
            var groupCount = 0;

            $group.find(".accordion__item").each(function () {
                var $item = $(this);
                var matchesText = !term || $item.text().toLowerCase().indexOf(term) > -1;
                var isVisible = inCategory && matchesText;

                $item.prop("hidden", !isVisible);

                // While searching, open the matching answers so the match can be read
                if (term) {
                    setAnswerOpen($item, isVisible);
                }
                groupCount += isVisible ? 1 : 0;
            });

            $group.prop("hidden", groupCount === 0);
            visibleCount += groupCount;
        });

        $("#faq-empty").prop("hidden", visibleCount > 0);
        $("#faq-count").text(visibleCount === totalQuestions ? totalQuestions + " questions" : visibleCount + " of " + totalQuestions + " questions");
    }

    $("input[name='faq-category']").on("change", filterQuestions);
    $search.on("input", filterQuestions);


    // ===============================
    // Empty state: show everything again
    // ===============================

    $("#faq-reset").on("click", function () {
        $search.val("");
        $("#faq-category-all").prop("checked", true);
        $items.each(function () {
            setAnswerOpen($(this), false);
        });
        filterQuestions();
        $search.trigger("focus");
    });

});
