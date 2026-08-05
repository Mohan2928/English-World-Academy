document.addEventListener("DOMContentLoaded", () => {

    // Counter Animation
    const counters = document.querySelectorAll(".counter");

    const runCounter = (counter) => {
        const target = +counter.dataset.target;
        let count = 0;
        const speed = target / 100;

        const update = () => {
            if (count < target) {
                count += speed;
                counter.innerText = Math.ceil(count);
                requestAnimationFrame(update);
            } else {
                counter.innerText = target;
            }
        };

        update();
    };

    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                runCounter(entry.target);
                observer.unobserve(entry.target);
            }
        });
    });

    counters.forEach(counter => observer.observe(counter));

    // Scroll Reveal
    const revealItems = document.querySelectorAll(
        ".feature-card,.value-card,.purpose-card,.testimonial-card,.counter-card,.founder-stat,.timeline-item"
    );

    const revealObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = "1";
                entry.target.style.transform = "translateY(0)";
            }
        });
    }, {
        threshold: 0.2
    });

    revealItems.forEach(item => {
        item.style.opacity = "0";
        item.style.transform = "translateY(40px)";
        item.style.transition = "all .7s ease";
        revealObserver.observe(item);
    });

});