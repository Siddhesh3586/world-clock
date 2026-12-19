(function () {
  "use strict";

  var CATALOG = [
    { id: "mumbai",    name: "Mumbai",    country: "India",        tz: "Asia/Kolkata" },
    { id: "karachi",   name: "Karachi",   country: "Pakistan",     tz: "Asia/Karachi" },
    { id: "dhaka",     name: "Dhaka",     country: "Bangladesh",   tz: "Asia/Dhaka" },
    { id: "kathmandu", name: "Kathmandu", country: "Nepal",        tz: "Asia/Kathmandu" },
    { id: "dubai",     name: "Dubai",     country: "UAE",          tz: "Asia/Dubai" },
    { id: "riyadh",    name: "Riyadh",    country: "Saudi Arabia", tz: "Asia/Riyadh" },
    { id: "istanbul",  name: "Istanbul",  country: "Türkiye",      tz: "Europe/Istanbul" },
    { id: "moscow",    name: "Moscow",    country: "Russia",       tz: "Europe/Moscow" },
    { id: "london",    name: "London",    country: "UK",           tz: "Europe/London" },
    { id: "paris",     name: "Paris",     country: "France",       tz: "Europe/Paris" },
    { id: "capetown",  name: "Cape Town", country: "South Africa", tz: "Africa/Johannesburg" },
    { id: "bangkok",   name: "Bangkok",   country: "Thailand",     tz: "Asia/Bangkok" },
    { id: "jakarta",   name: "Jakarta",   country: "Indonesia",    tz: "Asia/Jakarta" },
    { id: "singapore", name: "Singapore", country: "Singapore",    tz: "Asia/Singapore" },
    { id: "hongkong",  name: "Hong Kong", country: "Hong Kong",    tz: "Asia/Hong_Kong" },
    { id: "seoul",     name: "Seoul",     country: "South Korea",  tz: "Asia/Seoul" },
    { id: "tokyo",     name: "Tokyo",     country: "Japan",        tz: "Asia/Tokyo" },
    { id: "sydney",    name: "Sydney",    country: "Australia",    tz: "Australia/Sydney" },
    { id: "auckland",  name: "Auckland",  country: "New Zealand",  tz: "Pacific/Auckland" },
    { id: "newyork",   name: "New York",  country: "USA",          tz: "America/New_York" },
    { id: "toronto",   name: "Toronto",   country: "Canada",       tz: "America/Toronto" },
    { id: "chicago",   name: "Chicago",   country: "USA",          tz: "America/Chicago" },
    { id: "denver",    name: "Denver",    country: "USA",          tz: "America/Denver" },
    { id: "losangeles",name: "Los Angeles",country: "USA",         tz: "America/Los_Angeles" },
    { id: "saopaulo",  name: "São Paulo", country: "Brazil",       tz: "America/Sao_Paulo" }
  ];
  var byId = {};
  CATALOG.forEach(function (c) { byId[c.id] = c; });

  var LOCAL_TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
  var KEY = "samaydost-v1";
  var state = { selected: ["mumbai", "dubai", "london", "newyork", "singapore", "tokyo"], pinned: [], format24: false, sort: "mine" };
  try {
    var saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (saved && Array.isArray(saved.selected)) {
      state.selected = saved.selected.filter(function (id) { return byId[id]; });
      state.pinned = (saved.pinned || []).filter(function (id) { return byId[id]; });
      state.format24 = !!saved.format24;
      if (["mine", "time", "name"].indexOf(saved.sort) > -1) state.sort = saved.sort;
    }
  } catch (e) { /* fresh start */ }

  var previewDate = null; // null = live
  var cardRefs = {};
  var countedUp = false;

  function $(id) { return document.getElementById(id); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function now() { return previewDate || new Date(); }

  /* ---------- timezone helpers (real IANA data via Intl) ---------- */
  var fmtCache = {};
  function partsIn(date, tz) {
    if (!fmtCache[tz]) {
      fmtCache[tz] = new Intl.DateTimeFormat("en-GB", {
        timeZone: tz, hourCycle: "h23", weekday: "short",
        day: "numeric", month: "short", year: "numeric",
        hour: "2-digit", minute: "2-digit", second: "2-digit"
      });
    }
    var out = {};
    fmtCache[tz].formatToParts(date).forEach(function (p) { out[p.type] = p.value; });
    out.hour = parseInt(out.hour, 10) % 24;
    out.minute = parseInt(out.minute, 10);
    out.second = parseInt(out.second, 10);
    out.dayNum = parseInt(out.day, 10);
    return out;
  }
  function offsetMinutes(date, tz) {
    var p = partsIn(date, tz);
    var months = { Jan:0,Feb:1,Mar:2,Apr:3,May:4,Jun:5,Jul:6,Aug:7,Sep:8,Oct:9,Nov:10,Dec:11 };
    var asUTC = Date.UTC(parseInt(p.year, 10), months[p.month], p.dayNum, p.hour, p.minute, p.second);
    return Math.round((asUTC - Math.floor(date.getTime() / 1000) * 1000) / 60000);
  }
  function utcLabel(off) {
    var sign = off < 0 ? "−" : "+";
    var a = Math.abs(off), h = Math.floor(a / 60), m = a % 60;
    return "UTC" + sign + h + (m ? ":" + (m < 10 ? "0" : "") + m : "");
  }
  function fmtTime(p, withSec) {
    var h = p.hour, suffix = "";
    if (!state.format24) { suffix = h >= 12 ? " PM" : " AM"; h = h % 12 || 12; }
    var s = (state.format24 && h < 10 ? "0" : "") + h + ":" + (p.minute < 10 ? "0" : "") + p.minute;
    if (withSec) s += ":" + (p.second < 10 ? "0" : "") + p.second;
    return s + suffix;
  }
  function fmtDate(p) { return p.weekday + ", " + p.day + " " + p.month + " " + p.year; }
  function phaseOf(h) {
    if (h >= 5 && h < 11) return { label: "Subah", icon: "🌅" };
    if (h >= 11 && h < 16) return { label: "Dopahar", icon: "☀️" };
    if (h >= 16 && h < 20) return { label: "Shaam", icon: "🌇" };
    if (h >= 20 && h < 24) return { label: "Raat", icon: "🌙" };
    return { label: "Aadhi raat", icon: "🌌" };
  }
  function workOf(h) {
    if (h >= 9 && h < 18) return { cls: "good", label: "🟢 Kaam ka time" };
    if ((h >= 7 && h < 9) || (h >= 18 && h < 21)) return { cls: "ok", label: "🟡 Chalega" };
    return { cls: "bad", label: "🔴 Mushkil time" };
  }
  function diffLabel(cityOff, localOff) {
    var d = cityOff - localOff;
    if (d === 0) return "Tumhare saath same time";
    var a = Math.abs(d), h = Math.floor(a / 60), m = a % 60;
    var txt = (h ? h + " ghante" : "") + (h && m ? " " : "") + (m ? m + " min" : "");
    return "Tumse " + txt + (d > 0 ? " aage" : " peeche");
  }

  /* ---------- toast ---------- */
  var toastTimer = null;
  function toast(msg) {
    var t = $("toast");
    t.textContent = msg; t.hidden = false;
    requestAnimationFrame(function () { t.classList.add("show"); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      t.classList.remove("show");
      setTimeout(function () { t.hidden = true; }, 450);
    }, 2600);
  }

  /* ---------- city cards ---------- */
  function analogSVG() {
    var ticks = "";
    for (var i = 0; i < 12; i++) {
      var a = i * 30 * Math.PI / 180;
      var r1 = i % 3 === 0 ? 34 : 38, r2 = 43;
      ticks += '<line class="tick" x1="' + (50 + r1 * Math.sin(a)).toFixed(1) + '" y1="' + (50 - r1 * Math.cos(a)).toFixed(1) +
               '" x2="' + (50 + r2 * Math.sin(a)).toFixed(1) + '" y2="' + (50 - r2 * Math.cos(a)).toFixed(1) + '"/>';
    }
    return '<svg class="analog" viewBox="0 0 100 100" aria-hidden="true">' +
      '<circle class="face" cx="50" cy="50" r="47"/>' + ticks +
      '<line class="hand-h" x1="50" y1="50" x2="50" y2="30"/>' +
      '<line class="hand-m" x1="50" y1="50" x2="50" y2="20"/>' +
      '<line class="hand-s" x1="50" y1="56" x2="50" y2="16"/>' +
      '<circle class="pin" cx="50" cy="50" r="3.6"/></svg>';
  }

  function orderedCities(date) {
    var list = state.selected.map(function (id) { return byId[id]; });
    if (state.sort === "name") list.sort(function (a, b) { return a.name.localeCompare(b.name); });
    else if (state.sort === "time") list.sort(function (a, b) { return offsetMinutes(date, a.tz) - offsetMinutes(date, b.tz); });
    else list.sort(function (a, b) {
      var pa = state.pinned.indexOf(a.id) > -1 ? 0 : 1;
      var pb = state.pinned.indexOf(b.id) > -1 ? 0 : 1;
      return pa - pb;
    });
    return list;
  }

  function buildCards() {
    var grid = $("cityGrid");
    grid.innerHTML = "";
    cardRefs = {};
    var cities = orderedCities(now());
    $("emptyState").hidden = cities.length > 0;
    cities.forEach(function (city, idx) {
      var card = document.createElement("article");
      card.className = "city-card";
      card.style.animationDelay = Math.min(idx, 8) * 70 + "ms";
      var pinned = state.pinned.indexOf(city.id) > -1;
      card.innerHTML =
        '<div class="city-top"><div><h3 class="city-name"></h3><p class="city-sub"></p></div>' +
        '<div class="card-btns">' +
        '<button type="button" class="icon-btn pin-btn' + (pinned ? " pinned" : "") + '" aria-label="' + city.name + ' ko pin karo" aria-pressed="' + pinned + '">★</button>' +
        '<button type="button" class="icon-btn remove-btn" aria-label="' + city.name + ' hatao">×</button>' +
        "</div></div>" +
        '<div class="clock-row">' + analogSVG() +
        '<div><p class="digital">--:--</p><p class="city-date">—</p><p class="city-diff">—</p></div></div>' +
        '<div><span class="phase">—</span><span class="work-badge">—</span></div>';
      card.querySelector(".city-name").textContent = city.name;
      card.querySelector(".city-sub").textContent = city.country + " · " + city.tz.replace(/_/g, " ");
      card.querySelector(".pin-btn").addEventListener("click", function () {
        var i = state.pinned.indexOf(city.id);
        if (i > -1) { state.pinned.splice(i, 1); toast(city.name + " unpin ho gaya"); }
        else { state.pinned.push(city.id); toast("★ " + city.name + " upar pin ho gaya"); }
        save(); buildCards(); tick();
      });
      card.querySelector(".remove-btn").addEventListener("click", function () {
        state.selected = state.selected.filter(function (id) { return id !== city.id; });
        state.pinned = state.pinned.filter(function (id) { return id !== city.id; });
        save(); buildCards(); buildMeetZones(); renderMeeting(); tick();
        toast(city.name + " hata diya");
      });
      grid.appendChild(card);
      cardRefs[city.id] = {
        card: card,
        digital: card.querySelector(".digital"),
        date: card.querySelector(".city-date"),
        diff: card.querySelector(".city-diff"),
        phase: card.querySelector(".phase"),
        work: card.querySelector(".work-badge"),
        handH: card.querySelector(".hand-h"),
        handM: card.querySelector(".hand-m"),
        handS: card.querySelector(".hand-s")
      };
    });
  }

  /* ---------- tick ---------- */
  function countUp(el, target) {
    var start = null;
    function step(ts) {
      if (!start) start = ts;
      var k = Math.min(1, (ts - start) / 800);
      el.textContent = Math.round(target * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function tick() {
    var date = now();
    var lp = partsIn(date, LOCAL_TZ);
    var localOff = offsetMinutes(date, LOCAL_TZ);
    $("localTime").textContent = fmtTime(lp, true);
    $("localDate").textContent = fmtDate(lp);
    $("localZone").textContent = LOCAL_TZ.replace(/_/g, " ");
    $("localOffset").textContent = utcLabel(localOff);
    $("modeLabel").textContent = previewDate ? "Preview mode · tumhara time" : "Tumhara time · live";
    $("liveDot").className = "live-dot" + (previewDate ? " preview" : "");
    $("liveBtn").hidden = !previewDate;
    if (!previewDate && document.activeElement !== $("scrubber")) {
      $("scrubber").value = lp.hour * 60 + lp.minute;
    }

    var dayCount = 0, nightCount = 0, aheadCity = null, aheadOff = -Infinity;
    state.selected.forEach(function (id) {
      var city = byId[id], ref = cardRefs[id];
      var p = partsIn(date, city.tz);
      var off = offsetMinutes(date, city.tz);
      var isDay = p.hour >= 6 && p.hour < 19;
      if (isDay) dayCount++; else nightCount++;
      if (off > aheadOff) { aheadOff = off; aheadCity = city; }
      if (!ref) return;
      ref.card.classList.toggle("night", !isDay);
      ref.digital.textContent = fmtTime(p, false);
      ref.date.textContent = fmtDate(p);
      ref.diff.textContent = diffLabel(off, localOff) + " · " + utcLabel(off);
      var ph = phaseOf(p.hour), wk = workOf(p.hour);
      ref.phase.textContent = ph.icon + " " + ph.label;
      ref.work.textContent = wk.label;
      ref.work.className = "work-badge " + wk.cls;
      var sec = previewDate ? 0 : p.second;
      ref.handH.setAttribute("transform", "rotate(" + ((p.hour % 12) * 30 + p.minute * 0.5) + " 50 50)");
      ref.handM.setAttribute("transform", "rotate(" + (p.minute * 6 + sec * 0.1) + " 50 50)");
      ref.handS.setAttribute("transform", "rotate(" + (sec * 6) + " 50 50)");
    });

    var stats = { statCities: state.selected.length, statDay: dayCount, statNight: nightCount };
    Object.keys(stats).forEach(function (id) {
      if (!countedUp) countUp($(id), stats[id]);
      else $(id).textContent = stats[id];
    });
    countedUp = true;
    $("statAhead").textContent = aheadCity ? aheadCity.name : "—";
  }

  /* ---------- scrubber ---------- */
  function setPreview(minutes) {
    var base = new Date();
    base.setHours(0, 0, 0, 0);
    previewDate = new Date(base.getTime() + minutes * 60000);
    var p = partsIn(previewDate, LOCAL_TZ);
    $("scrubReadout").textContent = "Preview: tumhare yahan " + fmtTime(p, false) + " hoga to baaki shehron mein ye time hoga 👇";
    tick();
  }
  $("scrubber").addEventListener("input", function () { setPreview(parseInt(this.value, 10)); });
  document.querySelectorAll(".quick").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var m = parseInt(btn.getAttribute("data-min"), 10);
      $("scrubber").value = m;
      setPreview(m);
    });
  });
  $("liveBtn").addEventListener("click", function () {
    previewDate = null;
    $("scrubReadout").textContent = "Wapas live! Saari ghadiyaan abhi ke time pe chal rahi hain.";
    tick();
    toast("● Live mode on");
  });

  /* ---------- add city ---------- */
  var dl = $("cityList");
  CATALOG.forEach(function (c) {
    var o = document.createElement("option");
    o.value = c.name; o.label = c.country;
    dl.appendChild(o);
  });
  $("addForm").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var q = $("cityInput").value.trim().toLowerCase();
    if (!q) { toast("Pehle sheher ka naam likho"); return; }
    var match = CATALOG.filter(function (c) { return c.name.toLowerCase() === q; })[0] ||
                CATALOG.filter(function (c) { return c.name.toLowerCase().indexOf(q) === 0; })[0] ||
                CATALOG.filter(function (c) { return c.name.toLowerCase().indexOf(q) > -1; })[0];
    if (!match) { toast("“" + $("cityInput").value.trim() + "” list mein nahi mila — suggestions se chuno"); return; }
    if (state.selected.indexOf(match.id) > -1) { toast(match.name + " pehle se hai tumhari list mein"); return; }
    state.selected.push(match.id);
    $("cityInput").value = "";
    save(); buildCards(); buildMeetZones(); renderMeeting(); tick();
    toast("🕰️ " + match.name + " jud gaya — ab " + state.selected.length + " sheher");
  });

  /* ---------- sort + format ---------- */
  $("sortSel").value = state.sort;
  $("sortSel").addEventListener("change", function () {
    state.sort = this.value; save(); buildCards(); tick();
  });
  function paintFormatBtn() {
    $("formatBtn").textContent = state.format24 ? "12-hour" : "24-hour";
    $("formatBtn").setAttribute("aria-pressed", state.format24 ? "true" : "false");
  }
  $("formatBtn").addEventListener("click", function () {
    state.format24 = !state.format24;
    save(); paintFormatBtn(); tick(); renderMeeting();
    toast(state.format24 ? "24-hour format on" : "12-hour format on");
  });

  /* ---------- meeting planner ---------- */
  function buildMeetZones() {
    var sel = $("meetZone"), prev = sel.value;
    sel.innerHTML = "";
    var local = document.createElement("option");
    local.value = "__local";
    local.textContent = "Mera local time (" + LOCAL_TZ.replace(/_/g, " ") + ")";
    sel.appendChild(local);
    state.selected.forEach(function (id) {
      var o = document.createElement("option");
      o.value = id; o.textContent = byId[id].name + " ka time";
      sel.appendChild(o);
    });
    if (prev && sel.querySelector('option[value="' + prev + '"]')) sel.value = prev;
  }
  function meetingInstant() {
    var v = $("meetInput").value;
    if (!v) return null;
    var m = v.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (!m) return null;
    var tz = $("meetZone").value === "__local" ? LOCAL_TZ : byId[$("meetZone").value].tz;
    var guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    var off = offsetMinutes(new Date(guess), tz);
    var instant = guess - off * 60000;
    off = offsetMinutes(new Date(instant), tz); // refine across DST edges
    return new Date(guess - off * 60000);
  }
  function renderMeeting() {
    var list = $("meetList");
    list.innerHTML = "";
    var instant = meetingInstant();
    if (!instant) return;
    if (!state.selected.length) {
      list.innerHTML = "<li>Pehle upar ek sheher jodo, phir meeting plan banege.</li>";
      return;
    }
    state.selected.forEach(function (id) {
      var city = byId[id];
      var p = partsIn(instant, city.tz);
      var wk = workOf(p.hour);
      var li = document.createElement("li");
      li.innerHTML = '<span class="meet-dot ' + wk.cls + '"></span><b></b>' +
        '<span class="meet-time"></span>';
      li.querySelector("b").textContent = city.name;
      var mt = li.querySelector(".meet-time");
      mt.textContent = fmtTime(p, false);
      var small = document.createElement("small");
      small.textContent = fmtDate(p) + " · " + wk.label.replace(/^[🟢🟡🔴]\s*/, "");
      mt.appendChild(small);
      list.appendChild(li);
    });
  }
  (function initMeeting() {
    var d = new Date();
    d.setHours(18, 0, 0, 0);
    if (d < new Date()) d.setDate(d.getDate() + 1);
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    $("meetInput").value = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) +
      "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
  })();
  $("meetInput").addEventListener("change", renderMeeting);
  $("meetZone").addEventListener("change", renderMeeting);

  $("bestBtn").addEventListener("click", function () {
    if (!state.selected.length) { toast("Pehle ek sheher jodo"); return; }
    var start = new Date();
    start.setMinutes(0, 0, 0);
    start = new Date(start.getTime() + 3600000);
    var slots = [];
    for (var i = 0; i < 24; i++) {
      var t = new Date(start.getTime() + i * 3600000);
      var score = 0;
      state.selected.forEach(function (id) {
        var h = partsIn(t, byId[id].tz).hour;
        score += (h >= 9 && h < 18) ? 2 : ((h >= 7 && h < 9) || (h >= 18 && h < 21)) ? 1 : 0;
      });
      slots.push({ t: t, score: score });
    }
    slots.sort(function (a, b) { return b.score - a.score || a.t - b.t; });
    var max = state.selected.length * 2;
    var box = $("bestResults");
    box.hidden = false;
    var html = "<h3>✨ Agle 24 ghante ke best slots (tumhare time mein)</h3><ol>";
    slots.slice(0, 3).forEach(function (s) {
      var lp = partsIn(s.t, LOCAL_TZ);
      var per = state.selected.map(function (id) {
        return byId[id].name + " " + fmtTime(partsIn(s.t, byId[id].tz), false);
      }).join(" · ");
      html += "<li><b>" + fmtDate(lp) + ", " + fmtTime(lp, false) + "</b> — score <span class=\"score\">" +
        s.score + "/" + max + "</span><br><small>" + per + "</small></li>";
    });
    html += "</ol>";
    box.innerHTML = html;
    toast("✨ Best slots mil gaye");
  });

  /* ---------- copy summary ---------- */
  $("copyBtn").addEventListener("click", function () {
    var date = now();
    var lines = ["🌍 SamayDost — duniya ka time" + (previewDate ? " (preview)" : "")];
    state.selected.forEach(function (id) {
      var city = byId[id], p = partsIn(date, city.tz);
      lines.push("• " + city.name + ": " + fmtTime(p, false) + " (" + fmtDate(p) + ", " + phaseOf(p.hour).label + ")");
    });
    var text = lines.join("\n");
    function done() { toast("📋 Summary copy ho gayi — kahin bhi paste karo"); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(); });
    } else fallback();
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); done(); }
      catch (e) { toast("Copy nahi hua — browser ne roka"); }
      document.body.removeChild(ta);
    }
  });

  /* ---------- reveal + boot ---------- */
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var items = document.querySelectorAll(".reveal");
  if (reduced || !("IntersectionObserver" in window)) {
    items.forEach(function (el) { el.classList.add("in"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var siblings = Array.prototype.filter.call(entry.target.parentElement.children, function (c) {
          return c.classList && c.classList.contains("reveal");
        });
        entry.target.style.transitionDelay = Math.min(Math.max(0, siblings.indexOf(entry.target)), 6) * 90 + "ms";
        entry.target.classList.add("in");
        io.unobserve(entry.target);
      });
    }, { threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  }

  paintFormatBtn();
  buildCards();
  buildMeetZones();
  renderMeeting();
  tick();
  setInterval(tick, 1000);
})();
