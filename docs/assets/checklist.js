// Checklist behaviour for "- [ ]" task lists. Everything is saved per browser
// (localStorage); nothing is sent anywhere.
//
// Characters: a bar above the checklist lets you add/remove characters and
//   switch between them. Ticks and skips are kept per character.
// Groups: a task list inside a collapsible block (`???+ type "Title"`) gets a
//   done/total counter and an "all" button. Open/closed state is remembered.
//   Each "## " heading shows its section total.
// Skip: the ⊘ button on an item hides it and lists it in a collapsed
//   "Skipped" block at the bottom, where "undo" brings it back. Skipped items
//   don't count towards totals.
// Reset: clears the current character's ticks on this page.
// Finish: a banner at the top celebrates when a section (or everything) is done.
// Resets: a tick clears itself when its period rolls over. The period comes
//   from the item's text, then the group title, then the "## " heading:
//   "1/month"/"monthly" -> month, "thursday" -> week from Thu,
//   "daily" -> day, "monday"/"weekly" -> week from Mon. Device-local midnight.
(function () {
  // ---------- helpers ----------
  const pad = (n) => String(n).padStart(2, "0");
  const day = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const weekFrom = (startDow) => {
    const d = new Date();
    d.setDate(d.getDate() - ((d.getDay() - startDow + 7) % 7));
    return day(d);
  };
  function periodFor(texts) {
    const now = new Date();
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
  const activeChar = () => { const c = chars(); return c.list.find((x) => x.id === c.active) || c.list[0]; };

  // ---------- page ----------
  function init() {
    const page = location.pathname;
    const article = document.querySelector("article.md-content__inner") || document.querySelector(".md-typeset");
    const boxes = [...document.querySelectorAll(".md-typeset .task-list-control input[type=checkbox]")];
    if (!boxes.length || !article || article.querySelector(".msm-bar")) return;

    const stateKey = () => `msm:v2:${page}:${activeChar().id}`;
    const load = () => store.get(stateKey(), { ticks: {}, skip: [] });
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
      return { box, li, group, h2, label, id, period: periodFor([li.textContent, title, h2 ? h2.textContent : ""]) };
    });

    // Per-item skip button.
    items.forEach((it) => {
      const btn = h("button", { type: "button", class: "msm-skip", title: "Skip this (move to Skipped)", "aria-label": `Skip ${it.label}` }, "⊘");
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        const s = load();
        if (!s.skip.includes(it.id)) s.skip.push(it.id);
        save(s);
        refresh();
      });
      it.li.append(btn);
      it.box.addEventListener("change", () => {
        const s = load();
        s.ticks[it.id] = { p: it.period, v: it.box.checked };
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
        live.forEach((it) => { s.ticks[it.id] = { p: it.period, v: target }; });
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
      sections.push({ h2, mine, badge, name: h2.firstChild.textContent.trim() });
    });

    // Character bar + finish banner, above the first checklist section.
    const bar = h("div", { class: "msm-bar" });
    const banner = h("div", { class: "msm-banner", role: "status", "aria-live": "polite" });
    const firstH2 = sections.length ? sections[0].h2 : items[0].li.closest("ul");
    firstH2.parentNode.insertBefore(bar, firstH2);
    bar.after(banner);

    function renderBar() {
      const c = chars();
      const act = activeChar();
      bar.replaceChildren(
        h("span", { class: "msm-bar__label" }, "Character"),
        ...c.list.map((ch) =>
          h("span", { class: "msm-chip" + (ch.id === act.id ? " is-active" : "") },
            h("button", { type: "button", class: "msm-chip__name", title: `Switch to ${ch.name}`,
              on: { click: () => { const cc = chars(); cc.active = ch.id; saveChars(cc); refresh(); } } }, ch.name),
            c.list.length > 1
              ? h("button", { type: "button", class: "msm-chip__x", title: `Remove ${ch.name}`, "aria-label": `Remove ${ch.name}`,
                  on: { click: () => removeChar(ch) } }, "×")
              : null)),
        h("button", { type: "button", class: "msm-btn", on: { click: addChar } }, "+ Add"),
        h("span", { class: "msm-bar__spacer" }),
        h("button", { type: "button", class: "msm-btn msm-btn--quiet", title: `Untick everything for ${act.name} on this page`,
          on: { click: resetTicks } }, "↺ Reset"),
      );
    }
    function addChar() {
      const name = (prompt("Character name?") || "").trim().slice(0, 24);
      if (!name) return;
      const c = chars();
      let id = slug(name) || "char";
      while (c.list.some((x) => x.id === id)) id += "-2";
      c.list.push({ id, name });
      c.active = id;
      saveChars(c);
      refresh();
    }
    function removeChar(ch) {
      if (!confirm(`Remove ${ch.name}? Their ticks and skips are deleted.`)) return;
      const c = chars();
      c.list = c.list.filter((x) => x.id !== ch.id);
      if (c.active === ch.id) c.active = c.list[0].id;
      saveChars(c);
      try {
        Object.keys(localStorage).filter((k) => k.startsWith("msm:v2:") && k.endsWith(":" + ch.id)).forEach((k) => localStorage.removeItem(k));
      } catch (e) {}
      refresh();
    }
    function resetTicks() {
      if (!confirm(`Untick everything for ${activeChar().name}? Skipped items stay skipped.`)) return;
      const s = load();
      s.ticks = {};
      save(s);
      refresh();
    }

    // Skipped block at the bottom of the checklist.
    const skipped = h("details", { class: "msm-skipped" });
    const lastGroup = items[items.length - 1].group || items[items.length - 1].li.closest("ul");
    lastGroup.after(skipped);

    function renderSkipped(s) {
      const list = items.filter((it) => s.skip.includes(it.id));
      skipped.hidden = !list.length;
      skipped.replaceChildren(
        h("summary", {}, `Skipped (${list.length})`),
        h("ul", {}, ...list.map((it) =>
          h("li", {},
            h("span", {}, it.label),
            h("small", {}, it.h2 ? " · " + it.h2.firstChild.textContent.trim() : ""),
            h("button", { type: "button", class: "msm-btn msm-btn--quiet", on: { click: () => {
              const st = load(); st.skip = st.skip.filter((x) => x !== it.id); save(st); refresh();
            } } }, "undo"))))
      );
    }

    let lastDone = null;
    function renderBanner(liveBySection, justTicked) {
      const name = activeChar().name;
      const doneSections = liveBySection.filter((x) => x.live.length && x.done === x.live.length);
      const total = liveBySection.reduce((a, x) => a + x.live.length, 0);
      const done = liveBySection.reduce((a, x) => a + x.done, 0);
      const allDone = total > 0 && done === total;
      banner.className = "msm-banner";
      banner.replaceChildren();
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
      const s = load();
      items.forEach((it) => {
        const t = s.ticks[it.id];
        it.box.checked = !!(t && t.p === it.period && t.v);
        it.li.hidden = s.skip.includes(it.id);
      });
      const live = (list) => list.filter((it) => !s.skip.includes(it.id));
      groups.forEach(({ group, mine, count }) => {
        const l = live(mine);
        const done = l.filter((it) => it.box.checked).length;
        count.textContent = `${done}/${l.length}`;
        group.classList.toggle("msm-done", l.length > 0 && done === l.length);
        group.classList.toggle("msm-empty", l.length === 0);
      });
      const bySection = sections.map(({ mine, badge, name }) => {
        const l = live(mine);
        const done = l.filter((it) => it.box.checked).length;
        badge.textContent = `${done}/${l.length}`;
        badge.classList.toggle("msm-done", l.length > 0 && done === l.length);
        return { name, live: l, done };
      });
      renderBar();
      renderSkipped(s);
      renderBanner(bySection, justTicked);
    }

    window.addEventListener("storage", (e) => { if (e.key && e.key.startsWith("msm")) refresh(); });
    refresh();
  }

  if (window.document$) document$.subscribe(init);
  else document.addEventListener("DOMContentLoaded", init);
})();
