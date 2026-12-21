// Checklist behaviour for "- [ ]" task lists. Everything is saved per browser
// (localStorage); nothing is sent anywhere.
//
// Characters: a bar above the checklist lets you add/remove characters and
//   switch between them. Ticks and skips are kept per character.
// Groups: a task list inside a collapsible block (`???+ type "Title"`) gets a
//   done/total counter and an "all" button. Open/closed state is remembered.
//   Each "## " heading shows its section total.
// Skip: the ⊘ button on an item greys it out in place and disables its box;
//   the ↺ button on a skipped item brings it back. Skipped items don't count
//   towards totals.
// Mode: a setting in the ⚙ modal (header button) picks how boxes work, saved in
//   localStorage["msm-mode"]. "Tick when done" starts everything unticked.
//   "Assume done" starts everything ticked; untick what you didn't do
//   (stored separately as misses, so each mode keeps its own state).
// Reset: clears the current character's ticks (or misses) on this page.
// Timer: a count-up Dailies stopwatch under the bar (Start / Finish), shared
//   by ★ Account and all characters. Finish is locked until each of them has
//   every non-skipped Daily item ticked. Laps: each one's time is noted when
//   their last Daily box is ticked and shown on their chip. Only the previous
//   run is kept ("Last time"); a finish compares against it, then replaces it.
//   Settings can clear it. ❚❚ Pause freezes the clock until ▶ Resume.
//   A running (or paused) timer survives reloads. Runs under 5 s
//   aren't recorded. Saved in localStorage["msm-timer:<page>"].
// Account: a fixed "★ Account" entry in the character bar (can't be removed).
//   Selecting it shows <div class="msm-account-only"> content instead of
//   <div class="msm-char-only"> content; its ticks are saved under "_account".
// Finish: a banner at the top celebrates when a section (or everything) is done.
// Resets: a tick clears itself when its period rolls over. The period comes
//   from the item's text, then the group title, then the "## " heading:
//   "1/month"/"monthly" -> month, "thursday" -> week from Thu,
//   "daily" -> day, "monday"/"weekly" -> week from Mon.
// Reset time: a setting in the ⚙ modal picks the hour (device time) when days
//   and weeks roll over. Saved in localStorage["msm-reset-hour"]. Until it is
//   set (null), resets use device midnight and a notice above the bar says so;
//   "OK" or × on the notice saves 00:00.
(function () {
  // ---------- reset time ----------
  // The reader picks the hour (device time) when the checklist rolls over.
  const RESET_KEY = "msm-reset-hour";
  // null = never set (first-time reader): resets use device midnight and a notice asks them to confirm.
  const savedResetHour = () => { try { const v = parseInt(localStorage.getItem(RESET_KEY), 10); return v >= 0 && v < 24 ? v : null; } catch (e) { return null; } };
  const resetHour = () => savedResetHour() ?? 0;
  const setResetHour = (hr) => { try { localStorage.setItem(RESET_KEY, String(hr)); } catch (e) {} };
  // "Now", shifted back by the reset hour, so a new day starts at that hour.
  const nowShifted = () => new Date(Date.now() - resetHour() * 3600000);

  // ---------- checklist mode ----------
  const MODE_KEY = "msm-mode";
  const assumeDone = () => { try { return localStorage.getItem(MODE_KEY) === "assume"; } catch (e) { return false; } };

  // ---------- helpers ----------
  const pad = (n) => String(n).padStart(2, "0");
  const day = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const weekFrom = (startDow) => {
    const d = nowShifted();
    d.setDate(d.getDate() - ((d.getDay() - startDow + 7) % 7));
    return day(d);
  };
  function periodFor(texts) {
    const now = nowShifted();
    for (const raw of texts) {
      const t = (raw || "").toLowerCase();
      if (t.includes("1/month") || t.includes("monthly")) return "m" + now.getFullYear() + pad(now.getMonth() + 1);
      if (t.includes("thursday")) return "t" + weekFrom(4);
      if (t.includes("daily")) return "d" + day(now);
      if (t.includes("monday") || t.includes("weekly")) return "w" + weekFrom(1);
    }
    return "forever";
  }
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  function sectionHeading(el) {
    let n = el;
    while (n && n.tagName !== "ARTICLE") {
      for (let p = n.previousElementSibling; p; p = p.previousElementSibling) if (p.tagName === "H2") return p;
      n = n.parentElement;
    }
    return null;
  }
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };
  const h = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "on") for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn);
      else if (k === "class") e.className = v;
      else e.setAttribute(k, v);
    }
    e.append(...kids.filter((x) => x != null));
    return e;
  };

  // ---------- characters (shared across pages) ----------
  const CHARS_KEY = "msm-chars";
  function chars() {
    const c = store.get(CHARS_KEY, null);
    if (c && c.list && c.list.length) return c;
    return { list: [{ id: "main", name: "Main" }], active: "main" };
  }
  const saveChars = (c) => store.set(CHARS_KEY, c);
  // "Account" is a fixed, undeletable entry in the bar for things not tied to one character.
  // It isn't in chars().list, so the timer and its chips only cover real characters.
  const ACCOUNT = { id: "_account", name: "Account" };
  const isAccount = () => chars().active === ACCOUNT.id;
  const activeChar = () => { const c = chars(); return c.active === ACCOUNT.id ? ACCOUNT : c.list.find((x) => x.id === c.active) || c.list[0]; };

  // ---------- character bar (shared by every page that uses characters) ----------
  function renderBar(bar, onChange) {
    const c = chars();
    const act = activeChar();
    bar.replaceChildren(
      h("span", { class: "msm-bar__label" }, "Character"),
      h("span", { class: "msm-chip msm-chip--account" + (act.id === ACCOUNT.id ? " is-active" : "") },
        h("button", { type: "button", class: "msm-chip__name", title: "Account-wide dailies and weeklies (not tied to one character)",
          on: { click: () => { const cc = chars(); cc.active = ACCOUNT.id; saveChars(cc); onChange(); } } }, "★ Account")),
      ...c.list.map((ch) =>
        h("span", { class: "msm-chip" + (ch.id === act.id ? " is-active" : "") },
          h("button", { type: "button", class: "msm-chip__name", title: `Switch to ${ch.name}`,
            on: { click: () => { const cc = chars(); cc.active = ch.id; saveChars(cc); onChange(); } } }, ch.name),
          c.list.length > 1
            ? h("button", { type: "button", class: "msm-chip__x", title: `Remove ${ch.name}`, "aria-label": `Remove ${ch.name}`,
                on: { click: () => removeChar(ch, onChange) } }, "×")
            : null)),
      h("button", { type: "button", class: "msm-btn", on: { click: () => addChar(onChange) } }, "+ Add"),
    );
  }
  function addChar(onChange) {
    const name = (prompt("Character name?") || "").trim().slice(0, 24);
    if (!name) return;
    const c = chars();
    let id = slug(name) || "char";
    while (c.list.some((x) => x.id === id)) id += "-2";
    c.list.push({ id, name });
    c.active = id;
    saveChars(c);
    onChange();
  }
  function removeChar(ch, onChange) {
    if (!confirm(`Remove ${ch.name}? Their ticks, skips and notes are deleted.`)) return;
    const c = chars();
    c.list = c.list.filter((x) => x.id !== ch.id);
    if (c.active === ch.id) c.active = c.list[0].id;
    saveChars(c);
    try {
      Object.keys(localStorage).filter((k) => (k.startsWith("msm:v2:") || k.startsWith("msm-notes:")) && k.endsWith(":" + ch.id))
        .forEach((k) => localStorage.removeItem(k));
    } catch (e) {}
    onChange();
  }

  // ---------- notes: free-form to-dos per character, per page ----------
  // Placed where the page has <div class="msm-notes"></div>. Never reset, never
  // counted in totals or the timer. Saved in localStorage["msm-notes:<page>:<char>"].
  function notesWidget(el, page) {
    const key = () => `msm-notes:${page}:${activeChar().id}`;
    const load = () => store.get(key(), { items: [] });
    const save = (n) => store.set(key(), n);
    el.classList.add("msm-notes");
    function render() {
      const n = load();
      const input = h("input", { type: "text", class: "msm-notes__input", placeholder: "Add a to-do…", maxlength: "200",
        "aria-label": `New note for ${activeChar().name}` });
      const add = () => {
        const text = input.value.trim();
        if (!text) return;
        const nn = load();
        nn.items.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text, done: false });
        save(nn);
        render();
        el.querySelector(".msm-notes__input").focus();
      };
      input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); add(); } });
      const update = (fn) => { const nn = load(); fn(nn); save(nn); render(); };
      const doneCount = n.items.filter((x) => x.done).length;
      el.replaceChildren(
        h("div", { class: "msm-notes__head" },
          h("strong", {}, "📝 Notes"), h("span", { class: "msm-notes__who" }, activeChar().name),
          h("span", { class: "msm-notes__spacer" }),
          doneCount ? h("button", { type: "button", class: "msm-notes__clear",
            on: { click: () => update((nn) => { nn.items = nn.items.filter((x) => !x.done); }) } }, `Clear done (${doneCount})`) : null),
        n.items.length
          ? h("ul", { class: "msm-notes__list" }, ...n.items.map((it) => {
              const box = h("input", { type: "checkbox", "aria-label": `Done: ${it.text}`,
                on: { change: () => update((nn) => { const x = nn.items.find((y) => y.id === it.id); if (x) x.done = !x.done; }) } });
              box.checked = !!it.done;
              return h("li", { class: it.done ? "is-done" : "" },
                h("label", {}, box, h("span", {}, it.text)),
                h("button", { type: "button", class: "msm-notes__x", title: "Delete", "aria-label": `Delete ${it.text}`,
                  on: { click: () => update((nn) => { nn.items = nn.items.filter((y) => y.id !== it.id); }) } }, "×"));
            }))
          : h("p", { class: "msm-notes__empty" }, `Nothing yet. Jot down anything ${activeChar().name} still needs to do.`),
        h("div", { class: "msm-notes__add" }, input,
          h("button", { type: "button", class: "msm-btn", on: { click: add } }, "Add")),
      );
    }
    return { render };
  }

  // A page with notes but no checklist (e.g. Account Checklist): just the character bar + notes.
  function initNotesOnly(page, marker) {
    const bar = h("div", { class: "msm-bar" });
    marker.before(bar);
    const notes = notesWidget(marker, page);
    const refresh = () => { renderBar(bar, refresh); notes.render(); };
    window.addEventListener("storage", (e) => { if (e.key && e.key.startsWith("msm")) refresh(); });
    refresh();
  }

  // ---------- page ----------
  function init() {
    const page = location.pathname;
    const article = document.querySelector("article.md-content__inner") || document.querySelector(".md-typeset");
    const boxes = [...document.querySelectorAll(".md-typeset .task-list-control input[type=checkbox]")];
    if (!article || article.querySelector(".msm-bar")) return;
    const marker = document.querySelector(".md-typeset .msm-notes");
    if (!boxes.length) { if (marker) initNotesOnly(page, marker); return; }
    const notes = marker ? notesWidget(marker, page) : null;

    // Items inside <div class="msm-account-only"> belong to the Account entry; the rest to characters.
    const scope = () => (isAccount() ? "account" : "char");
    const stateKey = () => `msm:v2:${page}:${activeChar().id}`;
    const who = () => activeChar().name;
    const load = () => { const s = store.get(stateKey(), {}); s.ticks = s.ticks || {}; s.miss = s.miss || {}; s.skip = s.skip || []; return s; };
    // Record whether an item is done, in whichever mode is active.
    const setDone = (s, it, done) => {
      if (assumeDone()) s.miss[it.id] = { p: it.period, v: !done };
      else s.ticks[it.id] = { p: it.period, v: done };
    };
    const save = (s) => store.set(stateKey(), s);

    // Build an item model for every checkbox.
    const seen = {};
    const items = boxes.map((box) => {
      const li = box.closest("li");
      const group = box.closest("details");
      const title = group ? group.querySelector("summary").textContent : "";
      const h2 = sectionHeading(group || li);
      const label = (li.querySelector("strong") || li).textContent.trim();
      let id = slug(label) || "item";
      seen[id] = (seen[id] || 0) + 1;
      if (seen[id] > 1) id += "-" + seen[id];
      box.disabled = false;
      const texts = [li.textContent, title, h2 ? h2.textContent : ""];
      return { box, li, group, h2, label, id, texts, period: periodFor(texts), scope: li.closest(".msm-account-only") ? "account" : "char" };
    });

    // Per-item skip / unskip toggle.
    items.forEach((it) => {
      const btn = h("button", { type: "button", class: "msm-skip" }, "⊘");
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        const s = load();
        if (s.skip.includes(it.id)) s.skip = s.skip.filter((x) => x !== it.id);
        else s.skip.push(it.id);
        save(s);
        refresh();
      });
      it.li.append(btn);
      it.skipBtn = btn;
      it.box.addEventListener("change", () => {
        const s = load();
        setDone(s, it, it.box.checked);
        save(s);
        refresh(true);
      });
    });

    // Groups: counter + "all" button, remembered open state.
    const groups = [];
    document.querySelectorAll(".md-typeset details").forEach((group) => {
      const summary = group.querySelector("summary");
      const openKey = `msm-open:${page}:${summary.textContent.trim()}`;
      const savedOpen = store.get(openKey, null);
      if (savedOpen !== null) group.open = savedOpen;
      group.addEventListener("toggle", () => store.set(openKey, group.open));
      const mine = items.filter((it) => it.group === group);
      if (!mine.length) return;
      const count = h("span", { class: "msm-count" });
      const all = h("button", { type: "button", class: "msm-all", title: "Tick or clear the whole group" }, "all");
      all.addEventListener("click", (e) => {
        e.preventDefault(); e.stopPropagation();
        const s = load();
        const live = mine.filter((it) => !s.skip.includes(it.id));
        const target = !live.every((it) => it.box.checked);
        live.forEach((it) => setDone(s, it, target));
        save(s);
        refresh(true);
      });
      summary.append(h("span", { class: "msm-group-tools" }, count, all));
      groups.push({ group, mine, count });
    });

    // Section totals on "## " headings.
    const sections = [];
    document.querySelectorAll(".md-typeset h2").forEach((h2) => {
      const mine = items.filter((it) => it.h2 === h2);
      if (!mine.length) return;
      const badge = h("span", { class: "msm-section-count" });
      h2.insertBefore(badge, h2.querySelector(".headerlink"));
      sections.push({ h2, mine, badge, name: h2.firstChild.textContent.trim(), scope: mine[0].scope });
    });

    // Character bar + finish banner, above the first checklist section.
    const bar = h("div", { class: "msm-bar" });
    const banner = h("div", { class: "msm-banner", role: "status", "aria-live": "polite" });
    let firstH2 = sections.length ? sections[0].h2 : items[0].li.closest("ul");
    firstH2 = firstH2.closest(".msm-char-only, .msm-account-only") || firstH2; // keep the bar outside the swappable blocks
    firstH2.parentNode.insertBefore(bar, firstH2);
    bar.after(banner);
    // ---------- run timer ----------
    const timerEl = h("div", { class: "msm-timer" });
    bar.after(timerEl);
    document.body.classList.add("msm-has-timer");
    // Sticky timer sits just under the header, whose height changes with the sticky tabs row.
    const header = document.querySelector(".md-header");
    if (header && window.ResizeObserver) new ResizeObserver(() =>
      document.body.style.setProperty("--msm-header-h", header.offsetHeight + "px")).observe(header);
    // Material positions "Back to top" with an inline style; push it below the sticky timer.
    if (window.ResizeObserver) new ResizeObserver(() =>
      document.body.style.setProperty("--msm-timer-h", timerEl.offsetHeight + "px")).observe(timerEl);
    // One shared run for all characters plus ★ Account. Only the previous run is kept
    // (its time, each lap and when it finished); a new finish replaces it.
    const timerKey = () => `msm-timer:${page}`;
    const dayOf = (at) => day(new Date(at - resetHour() * 3600000)); // game day, honours "Resets at"
    const loadTimer = () => {
      const t = store.get(timerKey(), {});
      if (!t.prev && t.last) t.prev = { ms: t.last, laps: t.lastLaps || {}, at: t.lastAt || 0 }; // older saves
      t.laps = t.laps || {};
      return t;
    };
    const saveTimer = (t) => store.set(timerKey(), { start: t.start, pausedAt: t.pausedAt || null, laps: t.laps, prev: t.prev || null });
    // Time on the clock: frozen at pausedAt while paused.
    const elapsed = (t) => (t.pausedAt || Date.now()) - t.start;
    const fmt = (ms) => {
      const sec = Math.max(0, Math.floor(ms / 1000));
      const hh = Math.floor(sec / 3600), mm = Math.floor((sec % 3600) / 60), ss = sec % 60;
      return (hh ? hh + ":" + pad(mm) : mm) + ":" + pad(ss);
    };
    let timerFlash = "";
    // The run only counts once ★ Account and every character have every (non-skipped) Daily box ticked.
    const dailyOf = (sc) => {
      const list = sections.filter((x) => x.scope === sc);
      const d = list.find((x) => /daily/i.test(x.name));
      return d ? d.mine : [];
    };
    const dailyByChar = () => {
      const assume = assumeDone();
      const accList = dailyOf("account"), charList = dailyOf("char");
      const who = (accList.length ? [{ ...ACCOUNT, list: accList }] : []).concat(chars().list.map((ch) => ({ ...ch, list: charList })));
      return who.map((ch) => {
        const list = ch.list;
        const s = store.get(`msm:v2:${page}:${ch.id}`, {});
        const ticks = s.ticks || {}, miss = s.miss || {}, skip = s.skip || [];
        const valid = (x, it) => !!(x && x.p === it.period && x.v);
        const left = list.filter((it) => !skip.includes(it.id) &&
          !(assume ? !valid(miss[it.id], it) : valid(ticks[it.id], it))).length;
        return { id: ch.id, name: ch.id === ACCOUNT.id ? "★ Account" : ch.name, left };
      });
    };
    const dailyLeftByChar = () => dailyByChar().filter((x) => x.left > 0);
    const dailyLeft = () => dailyLeftByChar().reduce((a, x) => a + x.left, 0);
    // Laps: while a run is going, note when each character's last Daily box gets ticked.
    // Unticking removes that character's lap until they're done again.
    function updateLaps(t) {
      if (typeof t.start !== "number") return;
      let changed = false;
      dailyByChar().forEach((c) => {
        if (!c.left && t.laps[c.id] == null) { t.laps[c.id] = elapsed(t); changed = true; }
        else if (c.left && t.laps[c.id] != null) { delete t.laps[c.id]; changed = true; }
      });
      if (changed) saveTimer(t);
    }
    // Each character's own time: their lap minus the lap of whoever finished just before them.
    function splits(laps) {
      const order = Object.entries(laps || {}).sort((a, b) => a[1] - b[1]);
      const out = {};
      order.forEach(([id, at], i) => { out[id] = { split: at - (i ? order[i - 1][1] : 0), at, place: i + 1 }; });
      return out;
    }
    function renderTimer() {
      const t = loadTimer();
      updateLaps(t);
      const running = typeof t.start === "number";
      const paused = running && !!t.pausedAt;
      const clock = h("span", { class: "msm-timer__clock" }, fmt(running ? elapsed(t) : 0));
      timerEl.classList.toggle("is-running", running && !paused);
      timerEl.classList.toggle("is-paused", paused);
      timerEl.replaceChildren(...[
        h("span", { class: "msm-timer__icon", "aria-hidden": "true" }, "⏱"),
        h("span", { class: "msm-timer__label", title: "Times the Daily section for ★ Account and every character" },
          "Dailies", h("small", {}, "all characters + account")),
        clock,
        running
          ? (() => {
              const by = dailyLeftByChar();
              const left = by.reduce((a, x) => a + x.left, 0);
              const b = h("button", { type: "button", class: "msm-timer__go is-stop", on: { click: finishTimer },
                title: left ? "Daily items left: " + by.map((x) => `${x.name} ${x.left}`).join(", ") : "Stop the clock" },
                left ? `■ ${left} left` : "■ Finish");
              b.disabled = left > 0;
              return b;
            })()
          : h("button", { type: "button", class: "msm-timer__go", on: { click: startTimer } }, "▶ Start"),
        running ? h("button", { type: "button", class: "msm-timer__pause" + (paused ? " is-resume" : ""),
          title: paused ? "Resume the clock" : "Pause the clock", on: { click: togglePause } }, paused ? "▶ Resume" : "❚❚ Pause") : null,
        running ? h("button", { type: "button", class: "msm-timer__x", title: "Cancel this run", "aria-label": "Cancel this run", on: { click: cancelTimer } }, "×") : null,
        charProgress(t, running),
        h("span", { class: "msm-timer__spacer" }),
        timerFlash ? h("span", { class: "msm-timer__flash" }, timerFlash) : null,
        h("span", { class: "msm-timer__best", title: t.prev && t.prev.at ? "Finished " + new Date(t.prev.at).toLocaleString() : "" },
          "Last time ", h("strong", {}, t.prev ? fmt(t.prev.ms) : "—")),
      ].filter((x) => x != null));
      timerEl._clock = running && !paused ? () => { clock.textContent = fmt(elapsed(t)); } : null;
    }
    // One chip per character: ✓ when their dailies are done, otherwise what's left; with
    // their lap time during a run (and after it, from the last run). Tap to switch.
    function charProgress(t, running) {
      const all = dailyByChar();
      if (all.length < 2) return null;
      const act = activeChar().id;
      const showPrev = !running && t.prev && t.prev.at && dayOf(t.prev.at) === dayOf(Date.now()); // last run's laps, that day only
      const sp = splits(running ? t.laps : showPrev ? t.prev.laps : {});
      return h("span", { class: "msm-timer__chars" }, ...all.map((c) => {
        const lap = sp[c.id];
        const done = running ? !c.left : !c.left || !!lap;
        const tip = lap ? `${c.name}: ${fmt(lap.split)} (finished #${lap.place} at ${fmt(lap.at)})`
          : c.left ? `${c.name}: ${c.left} Daily item${c.left > 1 ? "s" : ""} left` : `${c.name}: dailies done`;
        return h("button", { type: "button", class: "msm-pchip" + (done ? " is-done" : "") + (c.id === act ? " is-active" : ""),
          title: tip, on: { click: () => { const cc = chars(); cc.active = c.id; saveChars(cc); refresh(); } } },
          h("span", { class: "msm-pchip__n" }, done ? "✓" : String(c.left)),
          c.name,
          lap ? h("span", { class: "msm-pchip__lap" }, fmt(lap.split)) : null);
      }));
    }
    function startTimer() {
      const t = loadTimer();
      t.start = Date.now();
      t.pausedAt = null;
      t.laps = {};
      timerFlash = "";
      saveTimer(t);
      renderTimer();
    }
    function finishTimer() {
      const t = loadTimer();
      if (typeof t.start !== "number" || dailyLeft() > 0) return;
      const ms = elapsed(t);
      if (ms < 5000) { timerFlash = "Too quick to count"; return cancelTimer(true); } // e.g. Start then Finish by accident
      updateLaps(t);
      const before = t.prev ? t.prev.ms : null;
      t.prev = { ms, laps: t.laps, at: Date.now() };
      t.start = null;
      t.pausedAt = null;
      t.laps = {};
      saveTimer(t);
      const diff = before == null ? 0 : Math.floor(ms / 1000) - Math.floor(before / 1000);
      const faster = before != null && diff < 0;
      timerFlash = before == null ? `✓ ${fmt(ms)}` : diff === 0 ? "Same as last time" :
        faster ? `⚡ ${fmt(-diff * 1000)} faster than last` : `+${fmt(diff * 1000)} vs last`;
      renderTimer();
      if (faster) timerEl.classList.remove("pop"), void timerEl.offsetWidth, timerEl.classList.add("pop");
    }
    // Pause freezes the clock; resume shifts the start forward by the paused time,
    // so laps (stored as time on the clock) stay correct.
    function togglePause() {
      const t = loadTimer();
      if (typeof t.start !== "number") return;
      if (t.pausedAt) { t.start += Date.now() - t.pausedAt; t.pausedAt = null; }
      else t.pausedAt = Date.now();
      saveTimer(t);
      renderTimer();
    }
    function cancelTimer(keepFlash) {
      const t = loadTimer();
      t.start = null;
      t.pausedAt = null;
      t.laps = {};
      if (keepFlash !== true) timerFlash = "";
      saveTimer(t);
      renderTimer();
    }
    // Forget the last run (and any running one), e.g. after a bad run.
    function clearLast() {
      const t = loadTimer();
      if (!t.prev && typeof t.start !== "number") return alert("No last time to clear.");
      if (!confirm("Clear the last Dailies time?")) return;
      t.prev = null; t.start = null; t.pausedAt = null; t.laps = {};
      timerFlash = "";
      saveTimer(t);
      refresh();
    }
    clearInterval(window.__msmClock);
    window.__msmClock = setInterval(() => {
      if (!document.body.contains(timerEl)) return clearInterval(window.__msmClock);
      if (timerEl._clock) timerEl._clock();
    }, 1000);

    const notice = h("div", { class: "msm-notice", role: "note" });
    bar.before(notice);
    function renderNotice() {
      notice.hidden = savedResetHour() !== null;
      if (notice.hidden) return notice.replaceChildren();
      const accept = () => { setResetHour(0); refresh(); };
      notice.replaceChildren(
        h("span", { class: "msm-notice__icon", "aria-hidden": "true" }, "⚠"),
        h("span", { class: "msm-notice__text" },
          h("strong", {}, "Resets at midnight on your device."),
          " The checklist clears at 00:00 your time, which may not match your server. Change it in ",
          h("button", { type: "button", class: "msm-notice__link", on: { click: openSettings } }, "⚙ Settings"), "."),
        h("button", { type: "button", class: "msm-btn", on: { click: accept } }, "OK"),
        h("button", { type: "button", class: "msm-notice__x", title: "Dismiss (keep device midnight)", "aria-label": "Dismiss", on: { click: accept } }, "×"));
    }

    // Settings modal: mode, reset time and the reset button live here.
    const dialog = h("dialog", { class: "msm-dialog", "aria-label": "Checklist settings" });
    dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); }); // click backdrop to close
    document.body.append(dialog);
    function renderSettings() {
      const act = activeChar();
      const row = (title, hint, control) =>
        h("label", { class: "msm-set" },
          h("span", { class: "msm-set__text" }, h("strong", {}, title), h("small", {}, hint)),
          control);
      dialog.replaceChildren(...[
        h("div", { class: "msm-dialog__head" },
          h("strong", {}, "Settings"),
          h("button", { type: "button", class: "msm-dialog__x", "aria-label": "Close", on: { click: () => dialog.close() } }, "×")),
        row("Mode", "Tick things as you do them, or start with everything ticked and untick what you missed.", modeSelect()),
        row("Resets at", "When days and weeks roll over, in your device's time.", resetSelect()),
        h("div", { class: "msm-set" },
          h("span", { class: "msm-set__text" }, h("strong", {}, `Reset ${act.name}`),
            h("small", {}, assumeDone() ? "Mark everything done again on this page." : "Untick everything on this page.")),
          h("button", { type: "button", class: "msm-btn msm-btn--quiet", on: { click: resetTicks } }, "↺ Reset")),
        h("div", { class: "msm-set" },
          h("span", { class: "msm-set__text" }, h("strong", {}, "Clear last time"),
            h("small", {}, "Logged a bad run? Forget the last Dailies time and start again.")),
          h("button", { type: "button", class: "msm-btn msm-btn--quiet", on: { click: clearLast } }, "⌫ Clear")),
        h("p", { class: "msm-dialog__foot" }, "Saved in this browser only."),
      ].filter((x) => x != null));
    }
    // Settings button in the header's top bar, next to the theme picker.
    const headerInner = document.querySelector(".md-header__inner");
    if (headerInner && !headerInner.querySelector(".msm-header-settings")) {
      const btn = h("button", { type: "button", class: "md-header__button md-icon msm-header-settings",
        title: "Checklist settings", "aria-label": "Checklist settings", on: { click: openSettings } });
      btn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15.5A3.5 3.5 0 0 1 8.5 12 3.5 3.5 0 0 1 12 8.5a3.5 3.5 0 0 1 3.5 3.5 3.5 3.5 0 0 1-3.5 3.5m7.43-2.53c.04-.32.07-.64.07-.97s-.03-.66-.07-1l2.11-1.63c.19-.15.24-.42.12-.64l-2-3.46c-.12-.22-.39-.31-.61-.22l-2.49 1c-.52-.39-1.06-.73-1.69-.98l-.37-2.65A.506.506 0 0 0 14 2h-4c-.25 0-.46.18-.5.42l-.37 2.65c-.63.25-1.17.59-1.69.98l-2.49-1c-.22-.09-.49 0-.61.22l-2 3.46c-.13.22-.07.49.12.64L4.57 11c-.04.34-.07.67-.07 1s.03.65.07.97l-2.11 1.66c-.19.15-.25.42-.12.64l2 3.46c.12.22.39.3.61.22l2.49-1.01c.52.4 1.06.74 1.69.99l.37 2.65c.04.24.25.42.5.42h4c.25 0 .46-.18.5-.42l.37-2.65c.63-.26 1.17-.59 1.69-.99l2.49 1.01c.22.08.49 0 .61-.22l2-3.46c.12-.22.07-.49-.12-.64z"/></svg>';
      headerInner.insertBefore(btn, headerInner.querySelector(".msm-themes") || headerInner.querySelector(".md-search"));
    }
    function openSettings() {
      renderSettings();
      if (dialog.showModal) dialog.showModal(); else dialog.setAttribute("open", "");
    }
    function modeSelect() {
      const sel = h("select", { class: "msm-select", "aria-label": "Checklist mode",
        on: { change: () => { try { localStorage.setItem(MODE_KEY, sel.value); } catch (e) {} refresh(); } } },
        ...[["tick", "Tick when done"], ["assume", "Assume done"]].map(([v, label]) => {
          const o = h("option", { value: v }, label);
          if ((v === "assume") === assumeDone()) o.selected = true;
          return o;
        }));
      return sel;
    }
    function resetSelect() {
      const cur = savedResetHour();
      const sel = h("select", { class: "msm-select", "aria-label": "Daily reset time",
        on: { change: () => { if (sel.value !== "") setResetHour(sel.value); refresh(); } } },
        cur === null ? h("option", { value: "", selected: "" }, "Not set (00:00)") : null,
        ...Array.from({ length: 24 }, (_, hr) => {
          const o = h("option", { value: String(hr) }, pad(hr) + ":00");
          if (hr === cur) o.selected = true;
          return o;
        }));
      return sel;
    }
    function resetTicks() {
      const assume = assumeDone();
      if (!confirm(assume
        ? `Mark everything done again for ${who()}? Skipped items stay skipped.`
        : `Untick everything for ${who()}? Skipped items stay skipped.`)) return;
      const s = load();
      if (assume) s.miss = {}; else s.ticks = {};
      save(s);
      refresh();
    }

    let lastDone = null;
    function renderBanner(liveBySection, justTicked) {
      const name = who();
      const doneSections = liveBySection.filter((x) => x.live.length && x.done === x.live.length);
      const total = liveBySection.reduce((a, x) => a + x.live.length, 0);
      const done = liveBySection.reduce((a, x) => a + x.done, 0);
      const allDone = total > 0 && done === total;
      banner.className = "msm-banner";
      banner.replaceChildren();
      if (assumeDone()) {
        // Everything starts done here, so only flag what was unticked.
        lastDone = null;
        const missed = liveBySection.flatMap((x) => x.live.filter((it) => !it.box.checked));
        banner.hidden = !missed.length;
        if (missed.length) {
          banner.classList.add("is-missed");
          banner.append(h("strong", {}, `✗ ${missed.length} not done`),
            ` for ${name}: ${missed.map((it) => it.label).join(", ")}.`);
        }
        return;
      }
      if (allDone) {
        banner.classList.add("is-all");
        banner.append(h("strong", {}, `🍁 All done, ${name}!`), " Everything on the list is cleared. Go touch grass.");
      } else if (doneSections.length) {
        banner.classList.add("is-some");
        banner.append(h("strong", {}, `✓ ${doneSections.map((x) => x.name).join(" & ")} done`),
          ` for ${name}. ${total - done} left.`);
      } else {
        banner.hidden = true;
        lastDone = "";
        return;
      }
      banner.hidden = false;
      const key = doneSections.map((x) => x.name).join("|") + allDone;
      if (justTicked && key !== lastDone) celebrate(allDone);
      lastDone = key;
    }
    function celebrate(big) {
      banner.classList.remove("pop"); void banner.offsetWidth; banner.classList.add("pop");
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const n = big ? 18 : 8;
      for (let i = 0; i < n; i++) {
        const leaf = h("span", { class: "msm-leaf", "aria-hidden": "true" }, "🍁");
        leaf.style.left = Math.random() * 100 + "%";
        leaf.style.animationDelay = Math.random() * 0.6 + "s";
        leaf.style.fontSize = 0.8 + Math.random() * 0.9 + "rem";
        banner.append(leaf);
        setTimeout(() => leaf.remove(), 2600);
      }
    }

    function refresh(justTicked) {
      document.body.classList.toggle("msm-view-account", isAccount());
      items.forEach((it) => { it.period = periodFor(it.texts); });
      const s = load();
      const assume = assumeDone();
      items.forEach((it) => {
        const valid = (x) => !!(x && x.p === it.period && x.v);
        it.box.checked = assume ? !valid(s.miss[it.id]) : valid(s.ticks[it.id]);
        const sk = s.skip.includes(it.id);
        it.li.classList.toggle("msm-is-skipped", sk);
        it.li.classList.toggle("msm-missed", assume && !sk && !it.box.checked);
        it.box.disabled = sk;
        it.skipBtn.textContent = sk ? "↺" : "⊘";
        it.skipBtn.title = sk ? "Bring this back" : "Skip this (grey it out)";
        it.skipBtn.setAttribute("aria-label", (sk ? "Unskip " : "Skip ") + it.label);
      });
      const live = (list) => list.filter((it) => !s.skip.includes(it.id));
      groups.forEach(({ group, mine, count }) => {
        const l = live(mine);
        const done = l.filter((it) => it.box.checked).length;
        count.textContent = `${done}/${l.length}`;
        group.classList.toggle("msm-done", l.length > 0 && done === l.length);
        group.classList.toggle("msm-empty", l.length === 0);
      });
      const bySection = sections.filter((x) => x.scope === scope()).map(({ mine, badge, name }) => {
        const l = live(mine);
        const done = l.filter((it) => it.box.checked).length;
        badge.textContent = `${done}/${l.length}`;
        badge.classList.toggle("msm-done", l.length > 0 && done === l.length);
        return { name, live: l, done };
      });
      renderBar(bar, refresh);
      if (notes) notes.render();
      renderNotice();
      renderTimer();
      if (dialog.open) renderSettings();
      renderBanner(bySection, justTicked);
    }

    window.addEventListener("storage", (e) => { if (e.key && e.key.startsWith("msm")) refresh(); });
    refresh();

    // Roll over on its own when the reset time passes with the page open.
    let lastKey = items.map((it) => it.period).join();
    clearInterval(window.__msmTimer);
    window.__msmTimer = setInterval(() => {
      if (!document.body.contains(bar)) return clearInterval(window.__msmTimer);
      const key = items.map((it) => periodFor(it.texts)).join();
      if (key !== lastKey) { lastKey = key; refresh(); }
    }, 60000);
  }

  if (window.document$) document$.subscribe(init);
  else document.addEventListener("DOMContentLoaded", init);
})();
