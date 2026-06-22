/*
 * script.js
 * Speaker portfolio interactions: reveal on scroll, stat counters,
 * theme toggle, nav scroll state, scrollspy, smooth scroll, event modal.
 * Vanilla ES6+, no libraries, no build step.
 */
(function () {
  "use strict";

  // Run after DOM is ready. The script tag is at the end of body, but guard anyway.
  function ready(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn, { once: true });
    } else {
      fn();
    }
  }

  // Single source of truth for the reduced-motion preference.
  var prefersReducedMotion =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  ready(function () {
    initReveal();
    initCounters();
    initThemeToggle();
    initNavScrollState();
    initScrollSpy();
    initSmoothScroll();
    initEventModal();
    initImageProtect();
  });

  /* =========================================================
   * 0) IMAGE PROTECTION (casual-download deterrent only)
   * Disables right-click context menu and dragging on event/
   * profile photos. NOTE: this cannot truly prevent download;
   * it only stops casual right-click-save and drag-save.
   * ========================================================= */
  function initImageProtect() {
    var imgs = document.querySelectorAll(".event__photo img, .hero__photo img, .about__media img");
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i];
      img.setAttribute("draggable", "false");
      img.addEventListener("contextmenu", function (e) {
        e.preventDefault();
      });
      img.addEventListener("dragstart", function (e) {
        e.preventDefault();
      });
    }
  }



  /* =========================================================
   * 1) REVEAL ON SCROLL
   * Add "is-revealed" once when an element enters the viewport.
   * CSS handles the transition and stagger via data-reveal-delay.
   * ========================================================= */
  function initReveal() {
    var els = document.querySelectorAll("[data-reveal]");
    if (!els.length) return;

    function revealAll() {
      for (var i = 0; i < els.length; i++) {
        els[i].classList.add("is-revealed");
      }
    }

    // Reveal everything immediately when motion is reduced or IO is unsupported.
    if (prefersReducedMotion || !("IntersectionObserver" in window)) {
      revealAll();
      return;
    }

    var observer = new IntersectionObserver(
      function (entries, obs) {
        for (var i = 0; i < entries.length; i++) {
          var entry = entries[i];
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            obs.unobserve(entry.target); // fire once only
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -10% 0px" }
    );

    for (var i = 0; i < els.length; i++) {
      observer.observe(els[i]);
    }
  }

  /* =========================================================
   * 2) STAT COUNTERS
   * Animate from 0 to data-counter target over ~1200ms with ease-out.
   * Append data-counter-suffix. Fire once when in view.
   * ========================================================= */
  function initCounters() {
    var counters = document.querySelectorAll("[data-counter]");
    if (!counters.length) return;

    function finalText(el) {
      var target = parseFloat(el.getAttribute("data-counter")) || 0;
      var suffix = el.getAttribute("data-counter-suffix") || "";
      return String(Math.round(target)) + suffix;
    }

    function animate(el) {
      var target = parseFloat(el.getAttribute("data-counter")) || 0;
      var suffix = el.getAttribute("data-counter-suffix") || "";
      var duration = 1200;
      var start = null;

      function step(timestamp) {
        if (start === null) start = timestamp;
        var elapsed = timestamp - start;
        var progress = Math.min(elapsed / duration, 1);
        // Ease-out cubic.
        var eased = 1 - Math.pow(1 - progress, 3);
        var value = Math.round(eased * target);
        el.textContent = String(value) + suffix;
        if (progress < 1) {
          requestAnimationFrame(step);
        } else {
          el.textContent = String(Math.round(target)) + suffix;
        }
      }

      requestAnimationFrame(step);
    }

    // No animation when motion is reduced or IO unsupported: set final value now.
    if (prefersReducedMotion || !("IntersectionObserver" in window)) {
      for (var i = 0; i < counters.length; i++) {
        counters[i].textContent = finalText(counters[i]);
      }
      return;
    }

    var observer = new IntersectionObserver(
      function (entries, obs) {
        for (var i = 0; i < entries.length; i++) {
          var entry = entries[i];
          if (entry.isIntersecting) {
            animate(entry.target);
            obs.unobserve(entry.target); // fire once only
          }
        }
      },
      { threshold: 0.4 }
    );

    for (var j = 0; j < counters.length; j++) {
      observer.observe(counters[j]);
    }
  }

  /* =========================================================
   * 3) THEME TOGGLE
   * Flip data-theme on <html> between "dark" and "light".
   * Persist in localStorage under "theme". CSS swaps the icons.
   * ========================================================= */
  function initThemeToggle() {
    var root = document.documentElement;
    var toggle = document.querySelector("[data-theme-toggle]");
    var storageKey = "theme";

    // Read stored preference, else fall back to prefers-color-scheme, else dark.
    var stored = null;
    try {
      stored = localStorage.getItem(storageKey);
    } catch (e) {
      stored = null;
    }

    if (stored === "dark" || stored === "light") {
      root.setAttribute("data-theme", stored);
    } else if (
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: light)").matches
    ) {
      root.setAttribute("data-theme", "light");
    } else if (!root.getAttribute("data-theme")) {
      root.setAttribute("data-theme", "dark");
    }

    if (!toggle) return;

    function syncAria() {
      var current = root.getAttribute("data-theme") || "dark";
      toggle.setAttribute("aria-pressed", current === "light" ? "true" : "false");
    }
    syncAria();

    toggle.addEventListener("click", function () {
      var current = root.getAttribute("data-theme") === "light" ? "light" : "dark";
      var next = current === "light" ? "dark" : "light";
      root.setAttribute("data-theme", next);
      try {
        localStorage.setItem(storageKey, next);
      } catch (e) {
        // Ignore storage failures (private mode, etc.).
      }
      syncAria();
    });
  }

  /* =========================================================
   * 4) NAV SCROLL STATE
   * Add "is-scrolled" to [data-nav] when scrollY > 50.
   * Throttle with requestAnimationFrame, passive scroll listener.
   * ========================================================= */
  function initNavScrollState() {
    var nav = document.querySelector("[data-nav]");
    if (!nav) return;

    var ticking = false;

    function update() {
      if (window.scrollY > 50) {
        nav.classList.add("is-scrolled");
      } else {
        nav.classList.remove("is-scrolled");
      }
      ticking = false;
    }

    function onScroll() {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }

    update(); // set initial state
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* =========================================================
   * 5) SCROLLSPY
   * Mark the matching .nav__link "is-active" for the section in view.
   * Only one active at a time.
   * ========================================================= */
  function initScrollSpy() {
    var links = document.querySelectorAll("[data-navlink]");
    if (!links.length || !("IntersectionObserver" in window)) return;

    // Map section id -> nav link element.
    var linkById = {};
    var sections = [];
    for (var i = 0; i < links.length; i++) {
      var key = links[i].getAttribute("data-navlink");
      var section = document.getElementById(key);
      if (section) {
        linkById[key] = links[i];
        sections.push(section);
      }
    }
    if (!sections.length) return;

    function setActive(id) {
      for (var key in linkById) {
        if (Object.prototype.hasOwnProperty.call(linkById, key)) {
          linkById[key].classList.toggle("is-active", key === id);
        }
      }
    }

    // Track visibility ratios so we can pick the most-visible section.
    var ratios = {};

    var observer = new IntersectionObserver(
      function (entries) {
        for (var i = 0; i < entries.length; i++) {
          ratios[entries[i].target.id] = entries[i].isIntersecting
            ? entries[i].intersectionRatio
            : 0;
        }

        var bestId = null;
        var bestRatio = 0;
        for (var id in ratios) {
          if (Object.prototype.hasOwnProperty.call(ratios, id)) {
            if (ratios[id] > bestRatio) {
              bestRatio = ratios[id];
              bestId = id;
            }
          }
        }
        if (bestId && bestRatio > 0) {
          setActive(bestId);
        }
      },
      { threshold: [0.15, 0.35, 0.6], rootMargin: "-30% 0px -40% 0px" }
    );

    for (var s = 0; s < sections.length; s++) {
      observer.observe(sections[s]);
    }
  }

  /* =========================================================
   * 6) SMOOTH SCROLL
   * For [data-scrollto] anchor links. Respect reduced motion.
   * ========================================================= */
  function initSmoothScroll() {
    var links = document.querySelectorAll("[data-scrollto]");
    if (!links.length) return;

    var behavior = prefersReducedMotion ? "auto" : "smooth";

    function onClick(e) {
      var href = this.getAttribute("href") || "";
      if (href.charAt(0) !== "#" || href.length < 2) return;

      var target = document.getElementById(href.slice(1));
      if (!target) return;

      e.preventDefault();
      target.scrollIntoView({ behavior: behavior, block: "start" });

      // Update the hash without an extra jump.
      if (history.replaceState) {
        history.replaceState(null, "", href);
      }
    }

    for (var i = 0; i < links.length; i++) {
      links[i].addEventListener("click", onClick);
    }
  }

  /* =========================================================
   * 7) EVENT MODAL (native <dialog>)
   * Open from [data-modal="<id>"], populate fields, close on
   * button / backdrop. Falls back to an [open] attribute when
   * <dialog>.showModal is unavailable.
   * ========================================================= */
  function initEventModal() {
    var dialog = document.querySelector("[data-modal-dialog]");
    if (!dialog) return;

    var dateEl = dialog.querySelector("[data-modal-date]");
    var nameEl = dialog.querySelector("[data-modal-name]");
    var typeEl = dialog.querySelector("[data-modal-type]");
    var storyEl = dialog.querySelector("[data-modal-story]");
    var closeBtn = dialog.querySelector("[data-modal-close]");

    var eventData = {
      reinvent2025: {
        date: "DEC 2025",
        name: "AWS re:Invent 2025",
        type: '<i class="fas fa-chalkboard-teacher"></i> Tech Session',
        story:
          "Tech session on multi-agentic AI deployments, and how orchestrated agents move enterprise workflows from prototype to production."
      },
      confluent2024: {
        date: "SEP 2024",
        name: "Confluent Data in Motion 2024",
        type: '<i class="fas fa-microphone-alt"></i> Featured Speaker',
        story:
          "Featured talk on Kafka on AWS and GenAI. The theme: real-time intelligence is a choice you can make now, not a roadmap item for later."
      },
      confluent2025: {
        date: "JAN 2025",
        name: "Confluent Data Streaming 2025",
        type: '<i class="fas fa-microphone-alt"></i> Speaker',
        story:
          "Advanced streaming analytics and AI integration. Less about what is possible, more about how to actually ship it."
      },
      reinvent2021: {
        date: "DEC 2021",
        name: "AWS re:Invent 2021",
        type: '<i class="fas fa-chalkboard-teacher"></i> Workshop · 135+ Participants',
        story:
          "135+ engineers in one room, building real-time AI pipelines from scratch. Strong turnout and even stronger feedback."
      },
      atlanta: {
        date: "MAY 2022",
        name: "AWS Summit Atlanta 2022",
        type: '<i class="fas fa-microphone-alt"></i> Technical Session',
        story:
          "Spoke to government tech leaders in Atlanta about embedded analytics for legacy systems. It led to real procurement conversations."
      },
      newyork: {
        date: "JUL 2023",
        name: "AWS Summit New York 2023",
        type: '<i class="fas fa-microphone-alt"></i> Technical Session',
        story:
          "New York crowd, high stakes. A session on AI-powered BI and how analytics is shifting from dashboards to decisions."
      },
      databricks: {
        date: "JUN 2023",
        name: "Databricks Summit 2023",
        type: '<i class="fas fa-desktop"></i> Booth Demo',
        story:
          "Live demo at the Databricks booth: a real-time GenAI and Lakehouse architecture people could interact with directly."
      },
      innovate2022: {
        date: "2022",
        name: "AWS Innovate 2022",
        type: '<i class="fas fa-globe"></i> Virtual Summit',
        story:
          "Virtual summit on embedded analytics, covering how to build intelligence directly into applications."
      },
      innovate2025: {
        date: "2025",
        name: "AWS Innovate 2025",
        type: '<i class="fas fa-globe"></i> Virtual Summit',
        story:
          "Virtual summit on GenAI adoption. Back at AWS Innovate three years on, covering how much the space has moved and how to keep pace."
      }
    };

    var canShowModal = typeof dialog.showModal === "function";

    function openModal(id) {
      var data = eventData[id];
      if (!data) return;

      if (dateEl) dateEl.textContent = data.date;
      if (nameEl) nameEl.textContent = data.name;
      if (typeEl) typeEl.innerHTML = data.type; // contains an icon
      if (storyEl) storyEl.textContent = data.story;

      if (canShowModal) {
        dialog.showModal();
      } else {
        // Fallback for browsers without native modal support.
        dialog.setAttribute("open", "");
        dialog.classList.add("is-open");
      }
    }

    function closeModal() {
      if (canShowModal) {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
        dialog.classList.remove("is-open");
      }
    }

    // Wire up every opener button.
    var openers = document.querySelectorAll("[data-modal]");
    for (var i = 0; i < openers.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          openModal(btn.getAttribute("data-modal"));
        });
      })(openers[i]);
    }

    if (closeBtn) {
      closeBtn.addEventListener("click", closeModal);
    }

    // Close on backdrop click: clicks on the dialog itself, outside .modal__card.
    dialog.addEventListener("click", function (e) {
      if (e.target === dialog) {
        closeModal();
      }
    });

    // Native <dialog> already closes on Escape; keep a fallback for the
    // non-native path so Escape still works.
    if (!canShowModal) {
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && dialog.hasAttribute("open")) {
          closeModal();
        }
      });
    }
  }
})();
