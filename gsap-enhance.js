/* WorldTime — "Midnight Departures Board" motion: split-flap flip.
   Rows and board sections flip down from their top edge (rotateX)
   in stagger, like mechanical departure-board flaps settling.
   Safe by design:
   - No GSAP (CDN fail / offline)  -> does nothing, site works as before.
   - prefers-reduced-motion        -> does nothing.
   - Never hides content via CSS; initial states are set by GSAP only,
     and a safety net force-clears anything left hidden.
   - Transform/opacity only. No scroll-jacking, no pinning, no blur.
   - City rows flip via the CSS flapIn animation (so rebuilt rows flip
     too); GSAP handles the board header, sections and meeting rows.
   - Idempotent: a second run is a no-op. */
(function () {
  "use strict";
  if (typeof window === "undefined") return;
  if (window.__gsapEnhanceDone) return;
  window.__gsapEnhanceDone = true;

  var gsap = window.gsap;
  if (!gsap) return; // CDN failed: leave the page exactly as it was.
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var hasST = typeof window.ScrollTrigger !== "undefined";
  if (hasST) gsap.registerPlugin(window.ScrollTrigger);

  function visible(el) {
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  /* One split-flap settle: flip down from the top edge, tiny overshoot. */
  var FLAP = {
    rotationX: -78,
    autoAlpha: 0,
    transformOrigin: "50% 0%",
    transformPerspective: 700,
    duration: 0.55,
    ease: "back.out(1.35)",
    clearProps: "transform,opacity,visibility"
  };

  function run() {
    /* ---------- 1. Board header flips in, top to bottom ---------- */
    var header = document.querySelector(".topbar");
    if (header && visible(header)) {
      gsap.from(header, Object.assign({}, FLAP, { rotationX: -90, duration: 0.5 }));
    }

    var heroBits = [];
    [".hero .kicker", ".hero h1", ".hero .lede", ".local-card"].forEach(function (sel) {
      var el = document.querySelector(sel);
      if (el && visible(el)) heroBits.push(el);
    });
    if (heroBits.length) {
      gsap.from(heroBits, Object.assign({}, FLAP, { stagger: 0.1, delay: 0.08 }));
    }

    /* Terminator strip draws across like the day/night line sweeping. */
    var term = document.querySelector(".terminator");
    if (term && visible(term)) {
      gsap.from(term, {
        scaleX: 0, transformOrigin: "0% 50%", duration: 0.8,
        ease: "power2.inOut", delay: 0.3, clearProps: "transform"
      });
    }

    /* Summary cells flip like four small flap tiles. */
    var stats = Array.prototype.filter.call(
      document.querySelectorAll(".stats .stat"), visible);
    if (stats.length) {
      gsap.from(stats, Object.assign({}, FLAP, { stagger: 0.09, delay: 0.45 }));
    }

    /* ---------- 2. Board sections + meeting rows flip on scroll ---------- */
    if (hasST) {
      var targets = Array.prototype.filter.call(
        document.querySelectorAll(".panel, .meet-list li, .foot"), visible);
      /* Meeting rows live inside a panel: keep rows, drop their panel
         from the batch only if the panel itself is also targeted and
         would double-flip them — panels flip whole, rows flip after. */
      if (targets.length) {
        gsap.set(targets, {
          rotationX: -64, autoAlpha: 0,
          transformOrigin: "50% 0%", transformPerspective: 800
        });
        window.ScrollTrigger.batch(targets, {
          start: "top 94%",
          once: true,
          onEnter: function (batch) {
            gsap.to(batch, {
              rotationX: 0, autoAlpha: 1, duration: 0.6, stagger: 0.08,
              ease: "back.out(1.25)", overwrite: true,
              clearProps: "transform,opacity,visibility"
            });
          }
        });
        /* Safety net: anything still hidden after 4s is force-shown.
           Content must never stay invisible. */
        setTimeout(function () {
          targets.forEach(function (el) {
            if (gsap.getProperty(el, "opacity") === 0) {
              gsap.set(el, { clearProps: "transform,opacity,visibility" });
            }
          });
        }, 4000);
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run);
  } else {
    run();
  }
})();
