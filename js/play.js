/* The front page keeps score of a visit by the app's own rules (logic/Progression.kt and
   logic/Unlocks.kt in the app). The score lives in this page's memory and nowhere else:
   nothing is stored and nothing is sent, so it is gone when the page is closed. */
(function () {
  "use strict";

  if (!("IntersectionObserver" in window)) return;

  // XP, as the app gives it: the first three are the app's own numbers.
  var RULES = {
    launch: 10,
    newGame: 25,
    trophy: 50,
    stage: 25,
    trailer: 25,
    finish: 25,
  };
  // What unlocks each theme, as in the app's Locker: a level, or a trophy.
  var THEME_LEVEL = { ember: 3, toxic: 5, glacier: 10, royal: 20, phantom: 35, legend: 50 };
  var THEME_TROPHY = { midnight: "night-owl", sunrise: "early-bird" };
  var LEVEL_OPENS = { 2: "In the app, level 2 opens the Deep Space backdrop.", 3: "Ember theme unlocked." };

  var byId = function (id) { return document.getElementById(id); };
  var all = function (selector) { return Array.prototype.slice.call(document.querySelectorAll(selector)); };
  var hud = byId("hud");
  var toast = byId("toast");

  var xp = 0;
  var begun = false;
  var lines = [];      // what the visit earned, in order: { label, amount }
  var earned = {};     // trophies, by id
  var theme = "neon";
  var waiting = [];    // messages not yet shown
  var showing = false;

  /** XP needed to go from [level] to the next: 100, 150, 200, ... */
  function xpToAdvance(level) {
    return 100 + (level - 1) * 50;
  }

  function levelFor(total) {
    var level = 1;
    while (total >= xpToAdvance(level)) {
      total -= xpToAdvance(level);
      level++;
    }
    return { level: level, into: total, next: xpToAdvance(level) };
  }

  function unlocked(name) {
    if (name === "neon") return true;
    if (THEME_LEVEL[name]) return levelFor(xp).level >= THEME_LEVEL[name];
    return !!earned[THEME_TROPHY[name]];
  }

  function titleOf(name) {
    return document.querySelector('.swatch[data-theme="' + name + '"] h4').textContent;
  }

  function add(label, amount) {
    var before = levelFor(xp).level;
    xp += amount;
    var line = lines.filter(function (l) { return l.label === label; })[0];
    if (line) line.amount += amount;
    else lines.push({ label: label, amount: amount });
    for (var level = before + 1; level <= levelFor(xp).level; level++) {
      say("Level up! LV " + level, LEVEL_OPENS[level] || "", level === THEME_LEVEL.ember ? "ember" : null);
    }
    show();
  }

  function earn(id) {
    if (earned[id]) return;
    earned[id] = true;
    var opens = Object.keys(THEME_TROPHY).filter(function (name) { return THEME_TROPHY[name] === id; })[0];
    var title = document.querySelector('[data-trophy="' + id + '"] b').textContent;
    say("Trophy: " + title, "+" + RULES.trophy + " XP." + (opens ? " " + titleOf(opens) + " theme unlocked." : ""), opens);
    add("Trophy: " + title, RULES.trophy);
  }

  /** A visit begins when Press start is pressed, or when the first stage is reached without it. */
  function begin() {
    if (begun) return;
    begun = true;
    hud.hidden = false;
    all("[data-script]").forEach(function (el) { el.hidden = false; });
    add("Game launched", RULES.launch);
    add("New game discovered", RULES.newGame);
    earn("press-start");
    var hour = new Date().getHours();
    if (hour >= 0 && hour <= 3) earn("night-owl");
    if (hour >= 5 && hour <= 6) earn("early-bird");
  }

  function equip(name) {
    if (!unlocked(name)) return;
    theme = name;
    if (name === "neon") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", name);
    show();
  }

  function say(title, text, offer) {
    waiting.push({ title: title, text: text, offer: offer });
    next();
  }

  function next() {
    if (showing || !waiting.length) return;
    var message = waiting.shift();
    showing = true;
    toast.textContent = "";
    var strong = document.createElement("strong");
    strong.textContent = message.title;
    toast.appendChild(strong);
    if (message.text) {
      var span = document.createElement("span");
      span.textContent = message.text;
      toast.appendChild(span);
    }
    if (message.offer) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "button equip";
      button.textContent = "Equip " + titleOf(message.offer);
      button.addEventListener("click", function () {
        equip(message.offer);
        toast.hidden = true;
      });
      toast.appendChild(button);
    }
    toast.hidden = false;
    setTimeout(function () {
      toast.hidden = true;
      showing = false;
      next();
    }, message.offer ? 6000 : 3000);
  }

  /** Puts the score on the page: the bar at the top, the trophies, the Locker and the summary. */
  function show() {
    var now = levelFor(xp);
    byId("hud-level").textContent = now.level;
    byId("hud-xp").textContent = now.into + " / " + now.next + " XP";
    var bar = byId("hud-bar");
    bar.setAttribute("aria-valuenow", now.into);
    bar.setAttribute("aria-valuemax", now.next);
    bar.firstElementChild.style.width = (100 * now.into / now.next) + "%";

    all("[data-trophy]").forEach(function (item) {
      var has = !!earned[item.getAttribute("data-trophy")];
      if (has && !item.classList.contains("earned")) {
        var note = document.createElement("em");
        note.textContent = "Earned on this page";
        item.appendChild(note);
      }
      item.classList.toggle("earned", has);
    });

    all("[data-theme].swatch").forEach(function (item) {
      var name = item.getAttribute("data-theme");
      var open = unlocked(name);
      var button = item.querySelector("button");
      item.classList.toggle("locked", !open);
      item.querySelector(".need").hidden = open;
      button.hidden = !open;
      button.textContent = name === theme ? "Equipped" : "Equip";
      button.setAttribute("aria-pressed", name === theme ? "true" : "false");
    });

    var rows = byId("session-lines");
    rows.textContent = "";
    lines.forEach(function (line) {
      var row = rows.insertRow();
      var label = document.createElement("th");
      label.scope = "row";
      label.textContent = line.label;
      row.appendChild(label);
      row.insertCell().textContent = "+" + line.amount + " XP";
    });
    byId("session-total").textContent = "+" + xp + " XP";
    byId("session-level").textContent = now.level > 1 ? "Level up! LV 1 to LV " + now.level : "LV 1";
    byId("session").hidden = !begun;
  }

  /** Runs [then] once, when [el] crosses the middle of the window. */
  function onReach(el, then) {
    var watch = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      watch.disconnect();
      then();
    }, { rootMargin: "-45% 0px -45% 0px" });
    watch.observe(el);
  }

  document.querySelector(".press-start").addEventListener("click", begin);

  all(".stage").forEach(function (stage) {
    onReach(stage, function () {
      begin();
      stage.classList.add("cleared");
      add("Stages cleared", RULES.stage);
    });
  });

  onReach(byId("finish"), function () {
    begin();
    add("Read to the end", RULES.finish);
  });

  byId("promo").addEventListener("play", function () {
    begin();
    add("Trailer watched", RULES.trailer);
  }, { once: true });

  // The score steps aside while the title screen fills the window.
  new IntersectionObserver(function (entries) {
    hud.classList.toggle("away", entries[0].isIntersecting);
  }, { threshold: 0.4 }).observe(document.querySelector(".title-screen"));

  document.querySelector(".locker").addEventListener("click", function (event) {
    var button = event.target.closest("button");
    if (button) equip(button.closest("[data-theme]").getAttribute("data-theme"));
  });
})();
