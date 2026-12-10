/* Brace: scroll story, 3D plate, room ring and booking.
   Plain JavaScript, no libraries. Every scroll effect reads one number, the
   section's progress from 0 to 1, and sets CSS variables from it. */

(function () {
  "use strict";

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- small helpers ---------- */
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  // 0 before a, 1 after b, smooth in between
  function smooth(a, b, v) {
    var t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  // progress of a tall pinned section: 0 when its top reaches the top of the
  // screen, 1 when its bottom reaches the bottom
  function progress(section) {
    var r = section.getBoundingClientRect();
    var travel = r.height - window.innerHeight;
    return travel > 0 ? clamp(-r.top / travel, 0, 1) : 0;
  }
  // step through n items with a pause on each: returns { index, mix, s }
  function stepped(p, n) {
    var s = clamp(p * (n - 1 + 0.6) - 0.3, 0, n - 1);
    var i = Math.min(Math.floor(s), n - 2);
    var e = smooth(0.25, 0.75, s - i);
    return { index: i, mix: e, s: i + e };
  }

  /* ---------- scrubbed videos ----------
     A scrubbed clip is fetched whole into memory first, so jumping to any
     frame is instant and doesn't depend on the server. */
  function loadScrub(video) {
    var url = video.getAttribute("data-src");
    if (!url) return;
    fetch(url).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.blob();
    }).then(function (b) {
      video.src = URL.createObjectURL(b);
    }).catch(function () {
      video.src = url;
    });
    video.addEventListener("seeked", function () {
      if (video._want != null) seekTo(video, video._want);
    });
  }
  function seekTo(video, t) {
    if (!video.duration) { video._want = t; return; }
    t = clamp(t, 0, video.duration - 0.04);
    if (video.seeking) { video._want = t; return; }
    video._want = null;
    if (Math.abs(video.currentTime - t) > 0.015) video.currentTime = t;
  }

  /* ---------- 1. come in: the walk through the door ---------- */
  var enter = document.querySelector(".enter");
  var enterFilm = enter.querySelector(".enter-film");
  var enterStill = enter.querySelector(".enter-still");
  function updateEnter() {
    var p = progress(enter);
    enter.style.setProperty("--copy", (1 - smooth(0.01, 0.1, p)).toFixed(3));
    // the walk itself runs at an even pace with the scroll
    seekTo(enterFilm, clamp((p - 0.03) / 0.75, 0, 1) * (enterFilm.duration || 5));
    enterStill.style.opacity = smooth(0.78, 0.81, p);
    enter.style.setProperty("--end", (smooth(0.8, 0.86, p) * (1 - smooth(0.93, 0.97, p))).toFixed(3));
    enter.style.setProperty("--dark", smooth(0.9, 1, p).toFixed(3));
  }

  /* ---------- 2. the name burns, then opens onto the flames ---------- */
  var flame = document.querySelector(".flame");
  var flameFilm = flame.querySelector(".flame-film");
  function updateFlame() {
    var p = progress(flame);
    var g = smooth(0.1, 0.58, p);
    flame.style.setProperty("--grow", (1 + g * g * 7).toFixed(4));
    flame.style.setProperty("--mask", (1 - smooth(0.3, 0.56, p)).toFixed(3));
    flame.style.setProperty("--flame-copy", smooth(0.56, 0.7, p).toFixed(3));
    flame.style.setProperty("--dark", smooth(0.9, 1, p).toFixed(3));
  }

  /* ---------- 3. the plate comes apart ---------- */
  var hero = document.querySelector(".hero");
  var stage = hero.querySelector(".stage");
  var turn = hero.querySelector(".turn");
  var burst = hero.querySelector(".burst");
  var burstStill = hero.querySelector(".burst-still");
  var svg = hero.querySelector(".callout-lines");
  var callouts = Array.prototype.slice.call(hero.querySelectorAll(".callouts li"));
  var NS = "http://www.w3.org/2000/svg";

  function pair(str) {
    var a = str.split(",");
    return [parseFloat(a[0]), parseFloat(a[1])];
  }
  var lineEls = callouts.map(function (li) {
    var g = document.createElementNS(NS, "g");
    var line = document.createElementNS(NS, "line");
    var dot = document.createElementNS(NS, "circle");
    dot.setAttribute("r", "5");
    g.appendChild(line);
    g.appendChild(dot);
    if (li.getAttribute("data-align") === "middle") {
      line.classList.add("keep");
      dot.classList.add("keep");
    }
    svg.appendChild(g);
    return { g: g, line: line, dot: dot, at: pair(li.dataset.at), label: pair(li.dataset.label) };
  });

  // lines are drawn in the stage's own pixels so the dash animation measures
  // true lengths; the stage's scale transform applies on top
  function layoutCallouts() {
    var w = stage.offsetWidth, h = stage.offsetHeight;
    svg.setAttribute("viewBox", "0 0 " + w + " " + h);
    lineEls.forEach(function (o, i) {
      var li = callouts[i];
      var x1 = o.at[0] / 100 * w, y1 = o.at[1] / 100 * h;
      var x2 = o.label[0] / 100 * w, y2 = o.label[1] / 100 * h;
      // end the line just short of the label
      var dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
      var stop = Math.max(0, len - 10);
      var ex = x1 + dx / len * stop, ey = y1 + dy / len * stop;
      o.line.setAttribute("x1", x1); o.line.setAttribute("y1", y1);
      o.line.setAttribute("x2", ex); o.line.setAttribute("y2", ey);
      o.line.style.setProperty("--len", stop.toFixed(1));
      o.dot.setAttribute("cx", x1); o.dot.setAttribute("cy", y1);
      li.style.left = o.label[0] + "%";
      li.style.top = o.label[1] + "%";
    });
  }

  function updateHero() {
    var p = progress(hero);
    hero.style.setProperty("--copy", (1 - smooth(0.02, 0.1, p)).toFixed(3));
    stage.style.setProperty("--stage-scale", lerp(0.9, 1, smooth(0.04, 0.3, p)).toFixed(4));
    var toBurst = smooth(0.07, 0.14, p);
    burst.style.opacity = toBurst;
    turn.style.opacity = 1 - smooth(0.12, 0.16, p);
    if (toBurst > 0) {
      if (!turn.paused) turn.pause();
      seekTo(burst, smooth(0.12, 0.72, p) * (burst.duration || 5));
    } else if (turn.paused) {
      turn.play().catch(function () {});
    }
    burstStill.style.opacity = smooth(0.72, 0.76, p);
    callouts.forEach(function (li, i) {
      var c = smooth(0.74 + i * 0.03, 0.8 + i * 0.03, p).toFixed(3);
      li.style.setProperty("--c", c);
      lineEls[i].g.style.setProperty("--c", c);
    });
    hero.style.setProperty("--end", smooth(0.9, 0.97, p).toFixed(3));
  }

  /* ---------- 2. ingredient ring ---------- */
  var ring = document.querySelector(".ring");
  var disc = ring.querySelector(".ring-disc");
  var steps = Array.prototype.slice.call(ring.querySelectorAll(".ring-steps li"));
  var ringIndex = ring.querySelector("[data-ring-index]");
  // rotation (deg) that brings each ingredient to nine o'clock, measured on
  // the photo: tomatoes, garlic, basil, parmigiano, olive oil, flour and eggs
  var RING_ANGLES = [-38.2, -82.6, -132.7, -182.6, -215.9, -263.8];
  var ringOn = -1;

  function updateRing() {
    var p = progress(ring);
    var st = stepped(p, RING_ANGLES.length);
    var rot = lerp(RING_ANGLES[st.index], RING_ANGLES[st.index + 1], st.mix);
    rot += (1 - smooth(0, 0.06, p)) * 40;      // a little turn as you arrive
    disc.style.setProperty("--ring-rot", rot.toFixed(2) + "deg");
    var on = Math.round(st.s);
    if (on !== ringOn) {
      ringOn = on;
      steps.forEach(function (li, i) { li.classList.toggle("is-on", i === on); });
      ringIndex.textContent = String(on + 1);
    }
  }

  /* ---------- 3. hands: the picture opens ---------- */
  var hands = document.querySelector(".hands");
  var handsPic = hands.querySelector(".hands-pic");
  function updateHands() {
    var p = progress(hands);
    var open = smooth(0, 0.62, p);
    handsPic.style.setProperty("--inset-y", (22 * (1 - open)).toFixed(2) + "%");
    handsPic.style.setProperty("--inset-x", (30 * (1 - open)).toFixed(2) + "%");
    handsPic.style.setProperty("--round", (18 * (1 - open)).toFixed(1) + "px");
    handsPic.style.setProperty("--zoom", (1.15 - 0.15 * open).toFixed(4));
    handsPic.style.setProperty("--shade", smooth(0.4, 0.7, p).toFixed(3));
  }

  /* ---------- 6. rooms on a ring ---------- */
  var rooms = document.querySelector(".rooms");
  var roomRing = rooms.querySelector(".carousel-ring");
  var panels = Array.prototype.slice.call(rooms.querySelectorAll(".panel"));
  var roomItems = Array.prototype.slice.call(rooms.querySelectorAll(".room-list li"));
  panels.forEach(function (el, i) { el.style.setProperty("--i", i); });
  var roomOn = -1;

  function updateRooms() {
    var p = progress(rooms);
    var st = stepped(p, panels.length);
    var rot = -st.s * 60;
    roomRing.style.setProperty("--room-rot", rot.toFixed(2) + "deg");
    panels.forEach(function (el, i) {
      var a = ((i * 60 + rot) % 360 + 540) % 360 - 180;   // -180..180
      var c = Math.cos(a * Math.PI / 180);
      el.style.setProperty("--face", clamp(c * 1.4 - 0.1, 0, 1).toFixed(3));
      el.style.setProperty("--lit", (0.25 + 0.75 * Math.pow(Math.max(c, 0), 2)).toFixed(3));
    });
    var on = Math.round(st.s);
    if (on !== roomOn) {
      roomOn = on;
      roomItems.forEach(function (li, i) { li.classList.toggle("is-on", i === on); });
    }
  }
  // the buttons scroll the page to the neighbouring room
  Array.prototype.forEach.call(rooms.querySelectorAll("[data-room-step]"), function (btn) {
    btn.addEventListener("click", function () {
      var n = panels.length;
      var target = clamp(roomOn + Number(btn.getAttribute("data-room-step")), 0, n - 1);
      var p = (target + 0.3) / (n - 1 + 0.6);
      var top = rooms.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: top + p * (rooms.offsetHeight - window.innerHeight), behavior: reduced ? "auto" : "smooth" });
    });
  });

  /* ---------- 7. walk to the door ---------- */
  var visit = document.querySelector(".visit");
  var visitFilm = visit.querySelector(".visit-film");
  var visitStill = visit.querySelector(".visit-still");
  function updateVisit() {
    var p = progress(visit);
    seekTo(visitFilm, smooth(0, 0.78, p) * (visitFilm.duration || 5));
    visitStill.style.opacity = smooth(0.78, 0.84, p);
    visit.style.setProperty("--visit-copy", smooth(0.5, 0.72, p).toFixed(3));
  }

  /* ---------- the frame loop: runs only when something moved ---------- */
  var queued = false;
  function frame() {
    queued = false;
    updateEnter();
    updateFlame();
    updateHero();
    updateRing();
    updateHands();
    updateRooms();
    updateVisit();
  }
  function queue() {
    if (!queued) { queued = true; requestAnimationFrame(frame); }
  }

  /* ---------- smooth wheel scrolling ----------
     With a mouse or trackpad the wheel sets a target and the page eases
     toward it, so the scrubbed films glide instead of jumping a notch at a
     time. Keys, the scrollbar, touch and pinch zoom stay native. */
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  var target = 0, current = 0, gliding = false, lastT = 0, glideId = 0;
  function glide(t) {
    glideId = 0;
    if (!gliding) return;
    var dt = Math.min(64, t - lastT || 16);
    lastT = t;
    // ease toward the target; the same feel at any frame rate
    current += (target - current) * (1 - Math.exp(-dt / 115));
    if (Math.abs(target - current) < 0.4) { current = target; gliding = false; }
    window.scrollTo({ top: current, behavior: "instant" });
    frame();   // draw this step now, in the same frame
    if (gliding) glideId = requestAnimationFrame(glide);
  }
  function onWheel(e) {
    if (!finePointer.matches || e.ctrlKey) return;                        // pinch zoom stays native
    if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;    // so does sideways scrolling
    if (e.target.closest && e.target.closest("input, select, textarea")) return;
    e.preventDefault();
    var unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight : 1;
    if (!gliding) { target = current = window.scrollY; lastT = performance.now(); gliding = true; }
    var max = document.documentElement.scrollHeight - window.innerHeight;
    target = clamp(target + e.deltaY * unit, 0, max);
    if (!glideId) glideId = requestAnimationFrame(glide);
  }
  function onScroll() {
    if (gliding) {
      if (Math.abs(window.scrollY - current) < 2) return;   // our own step, already drawn
      gliding = false;                                      // a key or the scrollbar took over
    }
    queue();
  }

  if (!reduced) {
    loadScrub(enterFilm);
    loadScrub(burst);
    loadScrub(visitFilm);
    enterFilm.addEventListener("loadedmetadata", queue);
    burst.addEventListener("loadedmetadata", queue);
    visitFilm.addEventListener("loadedmetadata", queue);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("resize", function () { layoutCallouts(); queue(); });
    layoutCallouts();
    frame();
  } else {
    turn.removeAttribute("autoplay");
    turn.pause();
    layoutCallouts();
    callouts.forEach(function (li, i) {
      li.style.setProperty("--c", 1);
      lineEls[i].g.style.setProperty("--c", 1);
    });
  }

  /* ---------- page tone: ember for the fire, candle for the rooms ---------- */
  // a section sets the tone while it crosses the middle line of the screen
  var toneSections = document.querySelectorAll("[data-tone-section]");
  var crossing = new Set();
  var toneObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) crossing.add(e.target); else crossing.delete(e.target);
    });
    var tone = "carbon";
    crossing.forEach(function (el) { tone = el.getAttribute("data-tone-section"); });
    document.body.setAttribute("data-tone", tone);
  }, { rootMargin: "-50% 0px -50% 0px" });
  Array.prototype.forEach.call(toneSections, function (s) { toneObserver.observe(s); });

  /* ---------- the fire films play only while you can see them ---------- */
  var fireFilm = document.querySelector(".fire-film");
  if (!reduced) {
    var playWhenSeen = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) e.target.play().catch(function () {});
        else e.target.pause();
      });
    }, { threshold: 0.05 });
    playWhenSeen.observe(fireFilm);
    playWhenSeen.observe(flameFilm);
  }

  /* ---------- 5. the menu plate ---------- */
  var DISHES = {
    spaghetti: { src: "assets/dish-spaghetti.webp", name: "Spaghetti al pomodoro", line: "The plate this page took apart.", alt: "Spaghetti al pomodoro with basil and parmesan" },
    burrata: { src: "assets/dish-burrata.webp", name: "Burrata, wood-roasted tomatoes", line: "The tomatoes blister in the oven a minute before they reach you.", alt: "Burrata torn open with blistered cherry tomatoes and basil oil" },
    tagliatelle: { src: "assets/dish-tagliatelle.webp", name: "Tagliatelle, slow-cooked beef ragù", line: "The ragù goes on at ten in the morning and comes off at six.", alt: "Fresh tagliatelle with beef ragù and grated parmesan" },
    tiramisu: { src: "assets/dish-tiramisu.webp", name: "Tiramisu", line: "Made every afternoon and left to set until dinner.", alt: "A square of tiramisu dusted with cocoa" }
  };
  Object.keys(DISHES).forEach(function (k) { var i = new Image(); i.src = DISHES[k].src; });

  var plateStage = document.querySelector(".plate-stage");
  var tilt = plateStage.querySelector(".plate-tilt");
  var plateImg = plateStage.querySelector(".plate-img");
  var capName = plateStage.querySelector(".plate-caption b");
  var capLine = plateStage.querySelector(".plate-caption span");
  var dishButtons = Array.prototype.slice.call(document.querySelectorAll("button.dish"));
  var current = "spaghetti";

  function showDish(key) {
    if (key === current || !DISHES[key]) return;
    current = key;
    var d = DISHES[key];
    dishButtons.forEach(function (b) {
      var on = b.getAttribute("data-dish") === key;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    var swap = function () {
      plateImg.src = d.src;
      plateImg.alt = d.alt;
      capName.textContent = d.name;
      capLine.textContent = d.line;
    };
    if (reduced) { swap(); return; }
    tilt.classList.remove("is-flipping");
    void tilt.offsetWidth;                       // restart the animation
    tilt.classList.add("is-flipping");
    setTimeout(swap, 320);                       // swap while the plate is edge-on
  }
  tilt.addEventListener("animationend", function () { tilt.classList.remove("is-flipping"); });
  dishButtons.forEach(function (b) {
    b.addEventListener("click", function () { showDish(b.getAttribute("data-dish")); });
  });

  // turn the plate with the pointer (mouse, pen or a finger dragging sideways)
  var REST_X = 8, REST_Y = -6;
  if (!reduced) {
    plateStage.style.touchAction = "pan-y";
    plateStage.addEventListener("pointermove", function (e) {
      var r = plateStage.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5;
      var y = (e.clientY - r.top) / r.height - 0.5;
      tilt.style.setProperty("--rx", (REST_X - y * 26).toFixed(2) + "deg");
      tilt.style.setProperty("--ry", (x * 34).toFixed(2) + "deg");
    });
    plateStage.addEventListener("pointerleave", function () {
      tilt.style.setProperty("--rx", REST_X + "deg");
      tilt.style.setProperty("--ry", REST_Y + "deg");
    });
    if (window.matchMedia("(hover: none)").matches) {
      plateStage.querySelector(".plate-hint").textContent = "Drag across the plate to turn it.";
    }
  }

  /* ---------- 8. booking (demo: nothing is sent) ---------- */
  var form = document.querySelector(".book-form");
  var done = document.querySelector(".book-done");
  var daysEl = form.querySelector("[data-days]");
  var timesEl = form.querySelector("[data-times]");
  var guestsOut = form.querySelector("[data-guests-out]");
  var bigParty = form.querySelector("[data-big-party]");
  var booking = { day: null, time: null, guests: 2 };
  var WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  function chip(label, small, disabled) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.setAttribute("aria-pressed", "false");
    b.innerHTML = "<span>" + label + "</span>" + (small ? "<small>" + small + "</small>" : "");
    if (disabled) b.disabled = true;
    return b;
  }
  function pressOnly(container, btn) {
    Array.prototype.forEach.call(container.querySelectorAll(".chip"), function (c) {
      c.setAttribute("aria-pressed", c === btn ? "true" : "false");
    });
  }
  function twelve(h, m) {
    var suffix = h >= 12 ? "pm" : "am";
    var hh = h % 12 === 0 ? 12 : h % 12;
    return hh + ":" + (m < 10 ? "0" : "") + m + " " + suffix;
  }

  // the next fourteen days; Mondays are closed
  var today = new Date();
  for (var i = 1; i <= 14; i++) {
    var d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    var closed = d.getDay() === 1;
    var c = chip(WEEKDAY[d.getDay()].slice(0, 3) + " " + d.getDate(), closed ? "Closed" : MONTH[d.getMonth()].slice(0, 3), closed);
    c.dataset.date = d.toISOString();
    c.setAttribute("aria-label", WEEKDAY[d.getDay()] + " " + d.getDate() + " " + MONTH[d.getMonth()] + (closed ? ", closed" : ""));
    daysEl.appendChild(c);
  }
  daysEl.addEventListener("click", function (e) {
    var b = e.target.closest(".chip");
    if (!b || b.disabled) return;
    pressOnly(daysEl, b);
    booking.day = new Date(b.dataset.date);
    booking.time = null;
    form.querySelector('[data-err="day"]').hidden = true;
    renderTimes();
  });

  function renderTimes() {
    timesEl.innerHTML = "";
    var dow = booking.day.getDay();
    var slots = [];
    if (dow === 5 || dow === 6 || dow === 0) {
      [[12, 0], [12, 30], [13, 0], [13, 30], [14, 0], [14, 30]].forEach(function (s) { slots.push(s); });
    }
    [[18, 0], [18, 30], [19, 0], [19, 30], [20, 0], [20, 30], [21, 0], [21, 30]].forEach(function (s) { slots.push(s); });
    slots.forEach(function (s, k) {
      // a few slots show as full so the demo looks like a real evening
      var full = (booking.day.getDate() * 3 + k * 7) % 6 === 0;
      var label = s[0] + ":" + (s[1] ? "30" : "00");
      var b = chip(label, full ? "Full" : "", full);
      b.classList.add("time");
      b.dataset.h = s[0];
      b.dataset.m = s[1];
      b.setAttribute("aria-label", twelve(s[0], s[1]) + (full ? ", full" : ""));
      timesEl.appendChild(b);
    });
  }
  timesEl.addEventListener("click", function (e) {
    var b = e.target.closest(".chip");
    if (!b || b.disabled) return;
    pressOnly(timesEl, b);
    booking.time = [Number(b.dataset.h), Number(b.dataset.m)];
    form.querySelector('[data-err="time"]').hidden = true;
  });

  Array.prototype.forEach.call(form.querySelectorAll("[data-guests]"), function (b) {
    b.addEventListener("click", function () {
      var want = booking.guests + Number(b.getAttribute("data-guests"));
      bigParty.hidden = want <= 8;
      booking.guests = clamp(want, 1, 8);
      guestsOut.textContent = String(booking.guests);
    });
  });

  function setError(key, show, input) {
    form.querySelector('[data-err="' + key + '"]').hidden = !show;
    if (input) input.setAttribute("aria-invalid", show ? "true" : "false");
    return show;
  }

  // an error goes away as soon as you start fixing that field
  ["name", "phone"].forEach(function (key) {
    form.elements[key].addEventListener("input", function () { setError(key, false, form.elements[key]); });
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var name = form.elements.name, phone = form.elements.phone;
    var bad = [];
    if (setError("day", !booking.day)) bad.push(daysEl.querySelector(".chip:not(:disabled)"));
    if (setError("time", booking.day && !booking.time)) bad.push(timesEl.querySelector(".chip:not(:disabled)"));
    if (setError("name", !name.value.trim(), name)) bad.push(name);
    if (setError("phone", phone.value.replace(/\D/g, "").length < 7, phone)) bad.push(phone);
    if (!booking.day) setError("time", false);
    if (bad.length) { if (bad[0]) bad[0].focus(); return; }

    var d = booking.day;
    var who = booking.guests === 1 ? "one" : String(booking.guests);
    done.querySelector("[data-done-text]").textContent =
      "A table for " + who + " on " + WEEKDAY[d.getDay()] + " " + d.getDate() + " " + MONTH[d.getMonth()] +
      " at " + twelve(booking.time[0], booking.time[1]) + ", under the name " + name.value.trim() + ".";
    form.hidden = true;
    done.hidden = false;
    // the short confirmation replaces the long form, so the page gets shorter:
    // bring the card into view in the same moment, before the page can snap
    // down to the footer
    var card = done.parentNode.getBoundingClientRect();
    var bar = document.querySelector(".bar").offsetHeight;
    var y = window.scrollY + card.top - Math.max(bar + 16, (window.innerHeight - card.height) / 2);
    var root = document.documentElement, was = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, y);
    root.style.scrollBehavior = was;
    done.focus({ preventScroll: true });
  });
  done.querySelector("[data-book-again]").addEventListener("click", function () {
    done.hidden = true;
    form.hidden = false;
    form.querySelector(".chip[aria-pressed='true']") ? form.querySelector(".chip[aria-pressed='true']").focus() : daysEl.querySelector(".chip").focus();
  });
})();
