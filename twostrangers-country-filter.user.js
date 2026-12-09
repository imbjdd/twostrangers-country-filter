// ==UserScript==
// @name         TwoStrangers – Country Filter
// @namespace    twostrangers-country-filter
// @version      3.0.3
// @author       imbjdd
// @license      MIT
// @homepageURL  https://github.com/imbjdd/twostrangers-country-filter
// @supportURL   https://github.com/imbjdd/twostrangers-country-filter/issues
// @updateURL    https://github.com/imbjdd/twostrangers-country-filter/raw/main/twostrangers-country-filter.user.js
// @downloadURL  https://github.com/imbjdd/twostrangers-country-filter/raw/main/twostrangers-country-filter.user.js
// @description  Pick one or more countries: automatically skips strangers until one is from a selected country.
// @match        https://twostrangers.pages.dev/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  "use strict";

  var STORE = "tscf_settings";
  var UNKNOWN_SKIP_MS = 6000; // skip strangers whose country stays "Unknown"
  var DELAY_MS = 700;         // pause before skipping, to avoid hammering the server
  var settings = load();

  function load() {
    var d = { countries: [], active: false, min: false };
    try {
      var s = JSON.parse(localStorage.getItem(STORE) || "{}");
      if (Array.isArray(s.countries)) d.countries = s.countries;
      d.active = !!s.active;
      d.min = !!s.min;
    } catch (e) {}
    return d;
  }
  function save() {
    localStorage.setItem(STORE, JSON.stringify(settings));
  }

  // ---------- Countries ----------
  var names;
  try { names = new Intl.DisplayNames(["en"], { type: "region" }); } catch (e) { names = null; }
  function nameOf(code) {
    try { return (names && names.of(code)) || code; } catch (e) { return code; }
  }
  var EXCLUDE = { EU: 1, EZ: 1, UN: 1, UK: 1, FX: 1, QO: 1, XA: 1, XB: 1, ZZ: 1 };
  var ALL = [];
  for (var a = 65; a <= 90; a++) {
    for (var b = 65; b <= 90; b++) {
      var c = String.fromCharCode(a, b);
      if (EXCLUDE[c]) continue;
      var n = nameOf(c);
      if (n && n !== c) ALL.push({ code: c, name: n });
    }
  }
  ALL.sort(function (x, y) { return x.name.localeCompare(y.name, "en"); });

  // The site writes the peer's country as a flag; turn it back into an ISO code.
  function codeFromText(text) {
    var cps = Array.from(text).map(function (ch) { return ch.codePointAt(0); });
    for (var i = 0; i < cps.length - 1; i++) {
      var p = cps[i], q = cps[i + 1];
      if (p >= 0x1f1e6 && p <= 0x1f1ff && q >= 0x1f1e6 && q <= 0x1f1ff) {
        return String.fromCharCode(p - 0x1f1e6 + 65, q - 0x1f1e6 + 65);
      }
    }
    return null;
  }

  // ---------- Icons (24px grid, 1.75 stroke) ----------
  function icon(paths, size) {
    size = size || 16;
    return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" fill="none" stroke="currentColor" ' +
      'stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + "</svg>";
  }
  var I = {
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
    minus: '<path d="M5 12h14"/>',
    plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
    skip: '<path d="m5 4 10 8-10 8z"/><path d="M19 5v14"/>'
  };

  // ---------- Styles (Lime: warm, light, one glowing action) ----------
  var css = document.createElement("style");
  css.textContent = [
    "#tscf{--page:#fff;--surface:#f6f5f2;--surface-2:#efeeea;--surface-3:#e6e4df;--line:#ecebe6;",
    "--fg:#0f0f0d;--fg-2:#4a4943;--fg-3:#8a8880;--success:#1f9d55;",
    "position:fixed;top:16px;right:16px;z-index:2147483647;width:288px;",
    "font:14px/1.35 'Hanken Grotesk',ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;letter-spacing:-.01em;",
    "background:var(--page);color:var(--fg);border-radius:16px;",
    "box-shadow:0 24px 48px -12px rgba(15,15,13,.18),0 2px 6px rgba(15,15,13,.06),0 0 0 1px var(--line);",
    "-webkit-font-smoothing:antialiased}",
    "#tscf *{box-sizing:border-box;margin:0;font:inherit;color:inherit;letter-spacing:inherit}",
    "#tscf button{border:0;background:none;cursor:pointer;padding:0;display:inline-flex;align-items:center;justify-content:center}",
    "#tscf button:focus-visible,#tscf input:focus-visible{outline:2px solid var(--fg);outline-offset:2px}",
    "#tscf svg{flex:none;display:block}",

    "#tscf .hd{display:flex;align-items:center;gap:10px;padding:14px 14px 0;cursor:grab;user-select:none}",
    "#tscf.min .hd{padding-bottom:14px}",
    "#tscf .logo{width:32px;height:32px;border-radius:999px;background:var(--surface-2);display:flex;align-items:center;justify-content:center;color:var(--fg-2)}",
    "#tscf .ttl{flex:1;min-width:0}",
    "#tscf .ttl b{display:block;font-weight:600;font-size:14px;line-height:18px}",
    "#tscf .ttl span{display:block;font-size:12px;line-height:16px;color:var(--fg-3);font-variant-numeric:tabular-nums}",
    "#tscf .icn{width:32px;height:32px;border-radius:999px;color:var(--fg-2);transition:background .1s ease-out}",
    "#tscf .icn:hover{background:var(--surface-2)}",

    "#tscf .bd{padding:14px;display:flex;flex-direction:column;gap:12px}",
    "#tscf.min .bd{display:none}",

    "#tscf .fld{position:relative}",
    "#tscf .fld>svg{position:absolute;left:12px;top:12px;color:var(--fg-3);pointer-events:none}",
    "#tscf .fld input{width:100%;height:40px;border:0;border-radius:12px;background:var(--surface);padding:0 12px 0 36px;outline:none;",
    "box-shadow:inset 0 0 0 1px transparent;transition:box-shadow .1s ease-out}",
    "#tscf .fld input::placeholder{color:var(--fg-3)}",
    "#tscf .fld input:focus{box-shadow:inset 0 0 0 1px var(--surface-3);outline:none}",
    "#tscf .menu{position:absolute;left:0;right:0;top:46px;max-height:216px;overflow:auto;background:var(--page);border-radius:12px;padding:4px;",
    "box-shadow:0 8px 24px -6px rgba(15,15,13,.18),0 0 0 1px var(--line);display:none;z-index:2}",
    "#tscf .menu.open{display:block}",
    "#tscf .opt{display:flex;align-items:center;gap:10px;width:100%;height:36px;padding:0 8px;border-radius:8px;text-align:left}",
    "#tscf .opt.hi{background:var(--surface)}",
    "#tscf .opt .nm{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "#tscf .opt .ad{color:var(--fg-3)}",
    "#tscf .empty{padding:10px 8px;color:var(--fg-3);font-size:13px}",

    "#tscf .mono{width:22px;height:22px;border-radius:999px;background:var(--surface-3);color:var(--fg-2);",
    "font-size:9.5px;font-weight:600;letter-spacing:.02em;display:inline-flex;align-items:center;justify-content:center;flex:none}",

    "#tscf .chips{display:flex;flex-wrap:wrap;gap:6px}",
    "#tscf .chips:empty{display:none}",
    "#tscf .chip{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 4px 0 4px;border-radius:999px;background:var(--surface-2);font-size:13px}",
    "#tscf .chip .rm{width:22px;height:22px;border-radius:999px;color:var(--fg-3)}",
    "#tscf .chip .rm:hover{background:var(--surface-3);color:var(--fg)}",

    "#tscf .go{height:44px;width:100%;gap:8px;border-radius:999px;font-weight:500;color:#0f0f0d;",
    "background:#e4f222;",
    "background-image:linear-gradient(rgba(255,255,255,.3),rgba(255,255,255,0) 45%),radial-gradient(110% 90% at 22% 0%,rgba(255,255,255,.24),rgba(255,255,255,0) 60%);",
    "box-shadow:inset 0 1px 0 rgba(255,255,255,.75),inset 0 -1.5px 2px rgba(255,255,255,.7),inset 0 0 0 1px rgba(255,255,255,.2),",
    "inset 0 0 12px rgba(255,255,255,.28),0 0 0 1px rgba(112,120,20,.22),0 6px 18px -4px rgba(212,230,20,.65);",
    "transition:filter .1s ease-out,transform .1s ease-out}",
    "#tscf .go:hover{filter:brightness(1.03)}",
    "#tscf .go:active{transform:scale(.98)}",
    "#tscf .go.on{background:var(--surface-2);background-image:none;box-shadow:none;color:var(--fg)}",
    "#tscf .go.on:hover{background:var(--surface-3);filter:none}",

    "#tscf .st{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--fg-2);min-height:20px}",
    "#tscf .dot{width:8px;height:8px;border-radius:999px;background:var(--surface-3);flex:none}",
    "#tscf .st.run .dot{background:#cad649;box-shadow:0 0 0 0 rgba(202,214,73,.6);animation:tscf-pulse 1.4s ease-out infinite}",
    "#tscf .st.ok{color:var(--fg)}",
    "#tscf .st.ok .dot{background:var(--success);animation:none}",
    "@keyframes tscf-pulse{0%{box-shadow:0 0 0 0 rgba(202,214,73,.6)}100%{box-shadow:0 0 0 8px rgba(202,214,73,0)}}",
    "@media (prefers-reduced-motion:reduce){#tscf .st.run .dot{animation:none}}"
  ].join("");
  document.head.appendChild(css);

  // ---------- Markup ----------
  var box = document.createElement("div");
  box.id = "tscf";
  box.innerHTML =
    '<div class="hd">' +
    '  <div class="logo">' + icon(I.globe, 16) + "</div>" +
    '  <div class="ttl"><b>Country filter</b><span class="sub">0 skipped</span></div>' +
    '  <button class="icn mn" type="button" title="Minimize"></button>' +
    "</div>" +
    '<div class="bd">' +
    '  <div class="fld">' + icon(I.search, 16) +
    '    <input type="text" class="q" placeholder="Add a country" autocomplete="off" spellcheck="false">' +
    '    <div class="menu" role="listbox"></div>' +
    "  </div>" +
    '  <div class="chips"></div>' +
    '  <button class="go" type="button"></button>' +
    '  <div class="st"><span class="dot"></span><span class="tx"></span></div>' +
    "</div>";
  document.body.appendChild(box);

  var $ = function (s) { return box.querySelector(s); };
  var q = $(".q"), menu = $(".menu"), chips = $(".chips"), go = $(".go"),
      st = $(".st"), stx = $(".st .tx"), sub = $(".sub"), mn = $(".mn");

  function mono(code) { return '<span class="mono">' + code + "</span>"; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]; }); }

  // ---------- Country picker ----------
  var matches = [], hi = 0;

  function search(v) {
    v = v.trim().toLowerCase();
    var res = ALL.filter(function (c) { return settings.countries.indexOf(c.code) === -1; });
    if (!v) return res.slice(0, 50);
    var starts = [], contains = [];
    res.forEach(function (c) {
      var nm = c.name.toLowerCase();
      if (c.code.toLowerCase() === v || nm.indexOf(v) === 0) starts.push(c);
      else if (nm.indexOf(v) !== -1) contains.push(c);
    });
    return starts.concat(contains).slice(0, 50);
  }

  function openMenu() {
    matches = search(q.value);
    hi = 0;
    if (!matches.length) {
      menu.innerHTML = '<div class="empty">No country found</div>';
    } else {
      menu.innerHTML = matches.map(function (c, i) {
        return '<button type="button" class="opt' + (i === hi ? " hi" : "") + '" data-i="' + i + '">' +
          mono(c.code) + '<span class="nm">' + esc(c.name) + '</span><span class="ad">' + icon(I.plus, 14) + "</span></button>";
      }).join("");
    }
    menu.classList.add("open");
  }
  function closeMenu() { menu.classList.remove("open"); }
  function highlight(i) {
    var opts = menu.querySelectorAll(".opt");
    if (!opts.length) return;
    hi = (i + opts.length) % opts.length;
    opts.forEach(function (o, k) { o.classList.toggle("hi", k === hi); });
    opts[hi].scrollIntoView({ block: "nearest" });
  }
  function pick(c) {
    if (!c) return;
    if (settings.countries.indexOf(c.code) === -1) settings.countries.push(c.code);
    q.value = "";
    save();
    render();
    openMenu();
  }

  q.addEventListener("focus", openMenu);
  q.addEventListener("input", openMenu);
  q.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") { e.preventDefault(); highlight(hi + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); highlight(hi - 1); }
    else if (e.key === "Enter") { e.preventDefault(); pick(matches[hi]); }
    else if (e.key === "Escape") { e.stopPropagation(); closeMenu(); q.blur(); }
  });
  menu.addEventListener("mousedown", function (e) {
    var o = e.target.closest(".opt");
    if (!o) return;
    e.preventDefault(); // keep focus in the input
    pick(matches[+o.dataset.i]);
  });
  menu.addEventListener("mousemove", function (e) {
    var o = e.target.closest(".opt");
    if (o && +o.dataset.i !== hi) highlight(+o.dataset.i);
  });
  q.addEventListener("blur", function () { setTimeout(closeMenu, 100); });
  // Keep the site's Esc shortcut (Skip) from firing while typing in the panel.
  box.addEventListener("keydown", function (e) { e.stopPropagation(); });

  go.addEventListener("click", function () {
    if (!settings.active && !settings.countries.length) {
      setStatus("Add at least one country first.");
      q.focus();
      return;
    }
    settings.active = !settings.active;
    save();
    render();
    if (settings.active) { room = null; lastVisible = false; evaluate(); }
  });
  mn.addEventListener("click", function () {
    settings.min = !settings.min;
    save();
    render();
  });

  // Drag the panel by its header
  (function drag() {
    var h = $(".hd"), sx, sy, ox, oy, on = false;
    h.addEventListener("mousedown", function (e) {
      if (e.target.closest("button")) return;
      on = true; sx = e.clientX; sy = e.clientY;
      var r = box.getBoundingClientRect(); ox = r.left; oy = r.top;
      h.style.cursor = "grabbing";
      e.preventDefault();
    });
    document.addEventListener("mousemove", function (e) {
      if (!on) return;
      box.style.left = ox + e.clientX - sx + "px";
      box.style.top = oy + e.clientY - sy + "px";
      box.style.right = "auto";
    });
    document.addEventListener("mouseup", function () { on = false; $(".hd").style.cursor = ""; });
  })();

  function render() {
    box.classList.toggle("min", settings.min);
    mn.innerHTML = icon(settings.min ? I.plus : I.minus, 16);
    mn.title = settings.min ? "Expand" : "Minimize";

    chips.innerHTML = "";
    settings.countries.forEach(function (code) {
      var s = document.createElement("span");
      s.className = "chip";
      s.innerHTML = mono(code) + "<span>" + esc(nameOf(code)) + '</span><button type="button" class="rm" title="Remove">' + icon(I.x, 12) + "</button>";
      s.querySelector(".rm").addEventListener("click", function () {
        settings.countries = settings.countries.filter(function (x) { return x !== code; });
        if (!settings.countries.length) settings.active = false;
        save();
        render();
      });
      chips.appendChild(s);
    });

    go.innerHTML = settings.active ? icon(I.stop, 14) + "<span>Stop</span>" : icon(I.play, 14) + "<span>Start searching</span>";
    go.classList.toggle("on", settings.active);
    sub.textContent = skips + " skipped";
    if (!settings.active) setStatus(settings.countries.length ? "Ready" : "Pick the countries you want to meet.");
    else setStatus("Searching…", "run");
  }

  function setStatus(t, kind) {
    stx.textContent = t;
    st.classList.toggle("run", kind === "run");
    st.classList.toggle("ok", kind === "ok");
  }

  // ---------- Logic ----------
  // The site shows <div class="peer">Connected to a stranger in 🇫🇷 France! Say hi!</div>
  // during a match, and a .btn-next button ("Skip" → "Skip?" to confirm, or "Next").
  var skips = 0;
  var room = null; // { matched, start }
  var lastVisible = false;
  var acting = false;

  function peerEl() { return document.querySelector(".chat-page .peer"); }
  function btnEl() { return document.querySelector(".btn-next"); }
  function btnLabel(b) { var s = b && b.querySelector("span"); return s ? s.textContent.trim() : ""; }

  function pressNext(reason) {
    if (acting) return;
    acting = true;
    setTimeout(function () {
      var b = btnEl();
      if (!settings.active || !b || b.disabled) { acting = false; return; }
      skips++;
      sub.textContent = skips + " skipped";
      setStatus("Skipped " + reason, "run");
      b.click();
      // "Skip" asks for confirmation: click again once the button reads "Skip?"
      setTimeout(function () {
        var b2 = btnEl();
        if (b2 && !b2.disabled && btnLabel(b2) === "Skip?") b2.click();
        acting = false;
      }, 150);
    }, DELAY_MS);
  }

  function leaveNext() {
    if (acting) return;
    acting = true;
    setTimeout(function () {
      var b = btnEl();
      if (!settings.active || !b || b.disabled || btnLabel(b) !== "Next") { acting = false; return; }
      setStatus("Stranger left, searching again", "run");
      b.click();
      setTimeout(function () {
        var b2 = btnEl();
        if (settings.active && b2 && !b2.disabled && btnLabel(b2) === "Next") {
          var esc = { key: "Escape", code: "Escape", keyCode: 27, which: 27, bubbles: true, cancelable: true };
          window.dispatchEvent(new KeyboardEvent("keydown", esc));
          document.dispatchEvent(new KeyboardEvent("keydown", esc));
        }
        acting = false;
      }, 1200);
    }, DELAY_MS);
  }

  // The site is a single-page app: it goes from / to /chat without reloading,
  // so the script runs on every page and only shows the panel on /chat.
  function onChat() { return /^\/chat/.test(location.pathname); }

  function evaluate() {
    var chat = onChat();
    box.style.display = chat ? "" : "none";
    if (!chat) { lastVisible = false; return; }
    var p = peerEl();
    var visible = !!(p && !p.hidden);

    if (visible && !lastVisible) {
      room = { matched: false, start: Date.now() };
      if (settings.active) setStatus("Connected, checking country…", "run");
    }
    lastVisible = visible;

    if (!settings.active) return;

    if (visible && room) {
      if (room.matched) return;
      var code = codeFromText(p.textContent || "");
      if (code && settings.countries.indexOf(code) !== -1) {
        room.matched = true;
        setStatus("Found someone from " + nameOf(code), "ok");
        flashTitle();
      } else if (code) {
        pressNext(nameOf(code));
      } else if (Date.now() - room.start > UNKNOWN_SKIP_MS) {
        pressNext("unknown country");
      }
      return;
    }

    // No live match: if the stranger left (button reads "Next") before we found
    // the right country, keep searching.
    var b = btnEl();
    if (b && !b.disabled && btnLabel(b) === "Next" && !(room && room.matched)) {
      leaveNext();
    }
  }

  function flashTitle() {
    var t = document.title, n = 0;
    var iv = setInterval(function () {
      document.title = n % 2 ? t : "Found!";
      if (++n > 10 || (!document.hidden && n > 3)) { clearInterval(iv); document.title = t; }
    }, 700);
  }

  new MutationObserver(evaluate).observe(document.body, {
    subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["hidden", "disabled"]
  });
  setInterval(evaluate, 500); // drives the "unknown country" timeout

  render();
  evaluate();
})();
