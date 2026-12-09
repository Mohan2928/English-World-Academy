/*====================================================
    ANIMATED COUNTERS
    Counts numbers up from 0 to their target value when
    they scroll into view. Works on any element with:
      class="counter" data-target="500" data-suffix="+"
    Respects prefers-reduced-motion (jumps straight to
    the final number instead of animating).
====================================================*/

(function () {
    "use strict";

    var DURATION = 1600; // ms
    var prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    function easeOutQuad(t) {
        return t * (2 - t);
    }

    function animateCounter(el) {
        var target = parseFloat(el.getAttribute("data-target"), 10);
        var suffix = el.getAttribute("data-suffix") || "";

        if (isNaN(target)) {
            return;
        }

        if (prefersReducedMotion) {
            el.textContent = target + suffix;
            return;
        }

        var startTime = null;

        function step(timestamp) {
            if (startTime === null) {
                startTime = timestamp;
            }

            var elapsed = timestamp - startTime;
            var progress = Math.min(elapsed / DURATION, 1);
            var eased = easeOutQuad(progress);
            var current = Math.floor(eased * target);

            el.textContent = current + suffix;

            if (progress < 1) {
                window.requestAnimationFrame(step);
            } else {
                el.textContent = target + suffix;
            }
        }

        window.requestAnimationFrame(step);
    }

    function init() {
        var counters = document.querySelectorAll(".counter[data-target]");

        if (!counters.length) {
            return;
        }

        if (!("IntersectionObserver" in window)) {
            // Fallback for very old browsers: just animate immediately.
            counters.forEach(animateCounter);
            return;
        }

        var observer = new IntersectionObserver(
            function (entries) {
                entries.forEach(function (entry) {
                    if (entry.isIntersecting) {
                        animateCounter(entry.target);
                        observer.unobserve(entry.target);
                    }
                });
            },
            {
                threshold: 0.4,
            }
        );

        counters.forEach(function (counter) {
            observer.observe(counter);
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();