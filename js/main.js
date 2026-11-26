/* ============================================================
   ROOT Club | Zewail City — main.js
   Preloader, hero terminal typing, particle grid canvas,
   scroll reveals, counters, mobile nav.
   Vanilla JS, no dependencies.
   ============================================================ */

(function () {
  "use strict";

  /* ---------- preloader ---------- */
  var preloader = document.getElementById("preloader");
  function hidePreloader() {
    if (preloader) preloader.classList.add("done");
  }
  window.addEventListener("load", function () {
    setTimeout(hidePreloader, 1150);
  });
  // safety: never trap the user behind the loader
  setTimeout(hidePreloader, 4000);

  /* ---------- footer year ---------- */
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- nav: scrolled state + mobile burger ---------- */
  var nav = document.getElementById("nav");
  var burger = document.getElementById("nav-burger");
  var navLinks = document.getElementById("nav-links");

  window.addEventListener("scroll", function () {
    nav.classList.toggle("scrolled", window.scrollY > 24);
  }, { passive: true });

  if (burger && navLinks) {
    burger.addEventListener("click", function () {
      var open = navLinks.classList.toggle("open");
      burger.classList.toggle("open", open);
    });
    navLinks.addEventListener("click", function (e) {
      if (e.target.closest("a")) {
        navLinks.classList.remove("open");
        burger.classList.remove("open");
      }
    });
  }

  /* ---------- hero terminal typing ---------- */
  var termBody = document.getElementById("terminal-body");
  var TERM_LINES = [
    { text: "$ whoami", cls: "cmd" },
    { text: "root_club @ zewail_city", cls: "out" },
    { text: "$ cat about.txt", cls: "cmd" },
    { text: "Cybersecurity club. We learn, we build,", cls: "out" },
    { text: "we break (ethically), we defend.", cls: "out" },
    { text: "$ ./join.sh --open", cls: "cmd" },
    { text: "[OK] recruitment: OPEN — all levels welcome", cls: "ok" }
  ];

  function typeTerminal() {
    if (!termBody) return;
    var lineIdx = 0, charIdx = 0;
    var current = null;

    function nextLine() {
      if (lineIdx >= TERM_LINES.length) {
        var c = document.createElement("p");
        c.innerHTML = '<span style="color:#E10600">$</span> <span class="cursor">█</span>';
        termBody.appendChild(c);
        return;
      }
      current = document.createElement("p");
      var line = TERM_LINES[lineIdx];
      if (line.cls === "out") current.style.color = "#9a9aa3";
      if (line.cls === "ok") current.style.color = "#E10600";
      termBody.appendChild(current);
      charIdx = 0;
      typeChar();
    }

    function typeChar() {
      var line = TERM_LINES[lineIdx];
      if (!line) return;
      if (line.cls === "cmd") {
        // color the leading $ in red, type the rest char by char
        var t = line.text.slice(0, charIdx + 1);
        if (t.charAt(0) === "$") {
          current.innerHTML = '<span style="color:#E10600">$</span>' + escapeHtml(t.slice(1));
        } else {
          current.textContent = t;
        }
      } else {
        current.textContent = line.text.slice(0, charIdx + 1);
      }
      charIdx++;
      if (charIdx < line.text.length) {
        setTimeout(typeChar, line.cls === "cmd" ? 55 : 14);
      } else {
        lineIdx++;
        setTimeout(nextLine, line.cls === "cmd" ? 260 : 120);
      }
    }

    function escapeHtml(s) {
      return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }

    nextLine();
  }

  // start typing after the preloader finishes
  setTimeout(typeTerminal, 1400);

  /* ---------- particle grid canvas ---------- */
  var canvas = document.getElementById("grid-canvas");
  if (canvas) {
    var ctx = canvas.getContext("2d");
    var particles = [];
    var mouse = { x: -9999, y: -9999 };
    var W, H, DPR;
    var COUNT = window.innerWidth < 700 ? 38 : 78;
    var LINK_DIST = 130;

    function resize() {
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = W * DPR;
      canvas.height = H * DPR;
      canvas.style.width = W + "px";
      canvas.style.height = H + "px";
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }

    function makeParticles() {
      particles = [];
      for (var i = 0; i < COUNT; i++) {
        particles.push({
          x: Math.random() * W,
          y: Math.random() * H,
          vx: (Math.random() - 0.5) * 0.35,
          vy: (Math.random() - 0.5) * 0.35,
          r: Math.random() * 1.6 + 0.6
        });
      }
    }

    function tick() {
      ctx.clearRect(0, 0, W, H);

      // links
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        p.x += p.vx; p.y += p.vy;
        if (p.x < -20) p.x = W + 20; if (p.x > W + 20) p.x = -20;
        if (p.y < -20) p.y = H + 20; if (p.y > H + 20) p.y = -20;

        for (var j = i + 1; j < particles.length; j++) {
          var q = particles[j];
          var dx = p.x - q.x, dy = p.y - q.y;
          var d = Math.sqrt(dx * dx + dy * dy);
          if (d < LINK_DIST) {
            var a = (1 - d / LINK_DIST) * 0.16;
            ctx.strokeStyle = "rgba(225, 6, 0, " + a + ")";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.stroke();
          }
        }

        // mouse attraction link
        var mdx = p.x - mouse.x, mdy = p.y - mouse.y;
        var md = Math.sqrt(mdx * mdx + mdy * mdy);
        if (md < 170) {
          ctx.strokeStyle = "rgba(242, 242, 242, " + ((1 - md / 170) * 0.22) + ")";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.stroke();
        }

        ctx.fillStyle = "rgba(225, 6, 0, 0.7)";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      requestAnimationFrame(tick);
    }

    window.addEventListener("resize", function () {
      resize();
      makeParticles();
    });
    window.addEventListener("mousemove", function (e) {
      mouse.x = e.clientX; mouse.y = e.clientY;
    }, { passive: true });
    window.addEventListener("mouseout", function () {
      mouse.x = -9999; mouse.y = -9999;
    });

    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    resize();
    makeParticles();
    if (!reduced) tick();
  }

  /* ---------- scroll reveal + counters ---------- */
  var revealEls = document.querySelectorAll(".reveal");
  var counters = document.querySelectorAll("[data-count]");

  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    revealEls.forEach(function (el) { io.observe(el); });

    var co = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          animateCount(entry.target);
          co.unobserve(entry.target);
        }
      });
    }, { threshold: 0.5 });
    counters.forEach(function (el) { co.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("visible"); });
    counters.forEach(function (el) { el.textContent = el.getAttribute("data-count"); });
  }

  function animateCount(el) {
    var target = parseInt(el.getAttribute("data-count"), 10) || 0;
    var start = null;
    var DURATION = 1400;
    function step(ts) {
      if (!start) start = ts;
      var t = Math.min((ts - start) / DURATION, 1);
      var eased = 1 - Math.pow(1 - t, 3);
      el.textContent = Math.round(target * eased);
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  /* ---------- placeholder links: stop dead # jumps ---------- */
  document.querySelectorAll('a[href="#"]').forEach(function (a) {
    a.addEventListener("click", function (e) {
      if (a.getAttribute("href") === "#") e.preventDefault();
    });
  });
})();
