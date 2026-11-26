/* ============================================================
   ROOT Club | Zewail City — backend.js
   Wires the static site to /api/events, /api/join and /api/config.
   Vanilla JS. On any API failure the placeholder content stays.
   ============================================================ */

(function () {
  "use strict";

  /* ---------- helpers ---------- */
  function safeFetchJson(url, options) {
    return fetch(url, options)
      .then(function (response) {
        if (!response.ok) return null;
        return response.json().catch(function () { return null; });
      })
      .catch(function () { return null; });
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function isHttpUrl(value) {
    return typeof value === "string" && /^https?:\/\//i.test(value);
  }

  function isEmail(value) {
    return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  /* ---------- events ---------- */
  var MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

  function dateParts(value) {
    var parts = String(value || "").split("-");
    var day = parts[2] || "";
    var month = MONTHS[Number(parts[1]) - 1] || "";
    return {
      day: day ? (day.length === 1 ? "0" + day : day) : "DD",
      month: month || "MMM"
    };
  }

  function isValidEvent(event) {
    return event && typeof event === "object" &&
      typeof event.title === "string" && typeof event.description === "string" &&
      typeof event.event_date === "string" && typeof event.type === "string";
  }

  function eventCard(event) {
    var date = dateParts(event.event_date);
    var card = el("article", "event reveal visible");

    var dateBox = el("div", "event-date mono");
    dateBox.appendChild(el("span", "event-day", date.day));
    dateBox.appendChild(el("span", "event-month", date.month));
    card.appendChild(dateBox);

    var info = el("div", "event-info");
    info.appendChild(el("h3", "event-title", event.title));
    info.appendChild(el("p", "event-desc", event.description));

    var meta = el("p", "mono event-meta");
    meta.appendChild(el("span", "accent", "location:"));
    meta.appendChild(document.createTextNode(" " + (event.location || "TBA")));
    meta.appendChild(document.createTextNode(" · "));
    meta.appendChild(el("span", "accent", "time:"));
    meta.appendChild(document.createTextNode(" " + (event.event_time || "TBA")));
    info.appendChild(meta);
    card.appendChild(info);

    card.appendChild(el("span", "event-badge mono", event.type));
    return card;
  }

  function loadEvents() {
    var list = document.querySelector("#events .events");
    if (!list) return;

    safeFetchJson("/api/events").then(function (events) {
      if (!Array.isArray(events)) return;

      var cards = events.filter(isValidEvent).map(eventCard);
      if (cards.length === 0 && events.length > 0) return;

      var empty = el("article", "event reveal visible");
      empty.appendChild(el("h3", "event-title", "No upcoming events — check back soon."));
      var content = cards.length ? cards : [empty];

      list.textContent = "";
      content.forEach(function (card) { list.appendChild(card); });
    });
  }

  /* ---------- join ---------- */
  function fieldValue(form, name) {
    var field = form.elements.namedItem(name);
    return field ? String(field.value || "").trim() : "";
  }

  function setupJoin() {
    var form = document.getElementById("join-form");
    var status = document.getElementById("join-status");
    if (!form || !status) return;

    var button = form.querySelector('button[type="submit"]');
    function say(kind, message) {
      status.className = "join-status mono" + (kind ? " " + kind : "");
      status.textContent = message;
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (button) button.disabled = true;
      say("", "");

      fetch("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: fieldValue(form, "name"),
          email: fieldValue(form, "email"),
          discord: fieldValue(form, "discord")
        })
      })
        .then(function (response) {
          return response.json().catch(function () { return null; }).then(function (data) {
            return { ok: response.ok, data: data };
          });
        })
        .then(function (result) {
          if (button) button.disabled = false;
          if (result.ok && result.data && result.data.ok) {
            say("ok", "[OK] request received — check your email");
            form.reset();
            return;
          }
          var error = result.data && result.data.error ? result.data.error : "request failed";
          say("err", "[ERR] " + error);
        })
        .catch(function () {
          if (button) button.disabled = false;
          say("err", "[ERR] unable to reach the server — try again");
        });
    });
  }

  /* ---------- public config ---------- */
  function loadConfig() {
    safeFetchJson("/api/config").then(function (config) {
      if (!config || typeof config !== "object") return;

      if (isHttpUrl(config.discordInviteUrl)) {
        document.querySelectorAll('[data-placeholder="discord-invite"]').forEach(function (link) {
          link.setAttribute("href", config.discordInviteUrl);
        });
      }

      if (isEmail(config.contactEmail)) {
        document.querySelectorAll('[data-placeholder="contact-email"]').forEach(function (node) {
          node.textContent = config.contactEmail;
          if (node.tagName === "A") node.setAttribute("href", "mailto:" + config.contactEmail);
        });
      }
    });
  }

  /* ---------- boot ---------- */
  loadEvents();
  setupJoin();
  loadConfig();
})();
