(() => {
  "use strict";

  const COUNTER = 114848582;
  const HOME = "https://yslkai.github.io/v-polyah/";
  const TAG = "https://mc.yandex.ru/metrika/tag.js?id=" + COUNTER;
  const DISABLED = "disableYaCounter" + COUNTER;
  const CHOICE = "v-polyah:metrika-consent:v1";
  const IDLE_MS = 60_000;
  const THRESHOLDS = [25, 50, 75, 100];

  function attribution(location, referrer) {
    const url = new URL(location.href);
    if (url.origin !== new URL(HOME).origin || url.username || url.password ||
        !["/v-polyah/", "/v-polyah/index.html"].includes(url.pathname) ||
        (url.hash && !/^#music-(return|chapter-[456])$/.test(url.hash))) return null;
    const allowed = {utm_source:"telegram", utm_medium:"social", _ym_debug:"1"};
    for (const [key, value] of url.searchParams) {
      if (!Object.prototype.hasOwnProperty.call(allowed,key) || allowed[key] !== value || url.searchParams.getAll(key).length !== 1) return null;
    }
    let referer = "";
    try {
      const source = new URL(referrer);
      if (["http:", "https:"].includes(source.protocol)) referer = source.origin + "/";
    } catch { /* Direct visit. */ }
    const telegram = url.searchParams.get("utm_source") === "telegram";
    return {url:telegram ? HOME + "?utm_source=telegram&utm_medium=social" : HOME, referer};
  }

  function createTracker({send, now, visible = true}) {
    let enabled = false, covered = false, chapter = null, previous = null, archive = null;
    function advance(time) {
      if (!chapter?.opened) return;
      if (visible && !covered) chapter.active += Math.max(0, Math.min(time, chapter.lastInput + IDLE_MS) - chapter.since);
      chapter.since = time;
    }
    function activate(time) {
      if (!chapter || chapter.opened || !visible || covered) return;
      chapter.opened = true;
      chapter.since = chapter.lastInput = time;
      send(`chapter_${chapter.number}_open`);
      if (previous !== null && previous !== chapter.number) {
        send("chapter_transition", {from:previous, to:chapter.number});
      }
      previous = chapter.number;
    }
    function leave() {
      advance(now());
      const seconds = Math.floor((chapter?.active || 0) / 1000);
      if (seconds > 0) send("chapter_active", {chapter:chapter.number, active_seconds:seconds});
      chapter = null;
    }
    function baseline(portion) {
      return Number.isFinite(portion) ? Math.min(1, Math.max(0,portion)) * 100 : 0;
    }
    return {
      enable(value) {
        if (enabled === value) return;
        enabled = value;
        chapter = previous = archive = null;
      },
      show(number, portion) {
        if (!enabled || !Number.isSafeInteger(number) || number < 1) return;
        if (chapter?.number !== number) {
          leave();
          chapter = {number, depth:baseline(portion), sent:new Set(), active:0, opened:false};
        }
        activate(now());
      },
      position(number, portion, moved) {
        if (!enabled || chapter?.number !== number) return;
        const depth = baseline(portion), before = chapter.depth;
        chapter.depth = depth;
        if (!moved || !visible || covered || !chapter.opened) return;
        for (const mark of THRESHOLDS) {
          if (before >= mark || depth < mark || chapter.sent.has(mark)) continue;
          chapter.sent.add(mark);
          send(`chapter_${number}_${mark}`);
        }
      },
      leave,
      visibility(value) {
        advance(now());
        visible = value;
        activate(now());
      },
      cover(value) {
        advance(now());
        covered = value;
        activate(now());
      },
      input() {
        if (!enabled || !visible || covered || !chapter?.opened) return;
        const time = now();
        advance(time);
        chapter.lastInput = time;
      },
      archive(number) {
        if (!enabled || !visible || archive === number) return;
        if (number === "general") send("living_archive_open");
        else if (Number.isSafeInteger(number) && number > 0) send(`chapter_${number}_archive`);
        else return;
        archive = number;
      },
      closeArchive() { archive = null; }
    };
  }

  function start(win, doc) {
    if (win.BookAnalytics || !doc.getElementById("analytics-settings")) return;
    const visit = attribution(win.location, doc.referrer);
    if (!visit) return;
    const trigger = doc.getElementById("analytics-settings");
    const panel = doc.getElementById("analytics-dialog");
    if (typeof panel?.showModal !== "function" || typeof panel.close !== "function") return;
    const status = doc.getElementById("analytics-status");
    let consent = false, loaded = false, loading = false, initialized = false, hitSent = false, pending = [];
    win[DISABLED] = true;
    const tracker = createTracker({
      now:() => win.performance.now(), visible:!doc.hidden,
      send(goal, params) {
        if (!consent) return;
        const args = params ? ["reachGoal", goal, params] : ["reachGoal", goal];
        if (initialized) call(...args);
        else if (loading && pending.length < 64) pending.push(args);
      }
    });
    win.BookAnalytics = tracker;

    function call(...args) {
      try {
        if (typeof win.ym !== "function") return false;
        win.ym(COUNTER, ...args);
        return true;
      } catch { return false; }
    }
    function initialize() {
      if (!consent || !loaded || initialized) return;
      initialized = call("init", {defer:true, ssr:true, webvisor:false, clickmap:false, trackLinks:false,
        ecommerce:false, trackHash:false, sendTitle:false, disableYtm:true, accurateTrackBounce:true,
        url:visit.url, referrer:visit.referer});
      if (!initialized) { pending = []; return; }
      if (!hitSent) hitSent = call("hit", visit.url, {title:"В ПОЛЯХ", referer:visit.referer});
      for (const args of pending) call(...args);
      pending = [];
    }
    function load() {
      if (loaded) { initialize(); return; }
      if (loading) return;
      const script = doc.createElement("script");
      script.async = true;
      script.referrerPolicy = "no-referrer";
      script.src = TAG;
      if (typeof win.ym !== "function") {
        const ym = (...args) => { (ym.a ||= []).push(args); };
        ym.l = Date.now();
        win.ym = ym;
      }
      loading = true;
      script.addEventListener("load", () => { loading = false; loaded = true; initialize(); }, {once:true});
      script.addEventListener("error", () => { loading = false; pending = []; script.remove(); }, {once:true});
      doc.head.append(script);
    }
    function setConsent(value, save = true) {
      const wasAllowed = consent;
      consent = value === "allow";
      tracker.enable(consent);
      if (save) try { win.localStorage.setItem(CHOICE,value); } catch { /* Choice for this tab. */ }
      status.textContent = consent ? "Аналитика разрешена." : "Аналитика выключена.";
      if (consent) {
        win[DISABLED] = false;
        load();
        if (!wasAllowed) doc.dispatchEvent(new win.Event("book-analytics-allowed"));
      } else {
        pending = [];
        if (initialized) call("destruct");
        initialized = false;
        win[DISABLED] = true;
      }
    }

    trigger.hidden = false;
    trigger.addEventListener("click", () => { if (!panel.open) panel.showModal(); });
    doc.getElementById("analytics-dismiss").addEventListener("click", () => panel.close());
    for (const [id, decision] of [["analytics-allow","allow"],["analytics-decline","decline"]]) {
      doc.getElementById(id).addEventListener("click", () => { setConsent(decision); panel.close(); });
    }
    win.addEventListener("storage", event => {
      if (event.key === CHOICE || event.key === null) setConsent(event.newValue, false);
    });
    doc.addEventListener("visibilitychange", () => tracker.visibility(!doc.hidden));
    win.addEventListener("pagehide", event => {
      tracker.visibility(false);
      if (!event.persisted) tracker.leave();
    });
    win.addEventListener("pageshow", () => tracker.visibility(!doc.hidden));
    for (const name of ["pointerdown", "touchstart", "wheel", "keydown"]) {
      doc.addEventListener(name, event => { if (event.isTrusted) tracker.input(); }, {passive:true, capture:true});
    }
    try { setConsent(win.localStorage.getItem(CHOICE), false); }
    catch { setConsent(null, false); }
  }

  if (typeof module !== "undefined" && module.exports) module.exports = {attribution, createTracker, start};
  else start(window, document);
})();
