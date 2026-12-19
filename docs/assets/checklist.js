// Makes "- [ ]" task lists clickable and remembers ticks in this browser.
// Ticks auto-clear when the period of the section they sit under rolls over,
// judged from the nearest <h2> id above the list:
//   contains "daily"    -> new day        contains "monday"   -> week from Monday
//   contains "thursday" -> week from Thu  contains "monthly"  -> new month
// Uses your device's local midnight (may differ from server reset).
(function () {
  const pad = (n) => String(n).padStart(2, "0");
  const day = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const weekFrom = (startDow) => {
    const d = new Date();
    d.setDate(d.getDate() - ((d.getDay() - startDow + 7) % 7));
    return day(d);
  };
  function period(id) {
    const now = new Date();
    if (id.includes("daily")) return "d" + day(now);
    if (id.includes("thursday")) return "t" + weekFrom(4);
    if (id.includes("monday") || id.includes("weekly")) return "w" + weekFrom(1);
    if (id.includes("monthly")) return "m" + now.getFullYear() + pad(now.getMonth() + 1);
    return "forever";
  }
  function sectionId(el) {
    let n = el;
    while (n) {
      let p = n.previousElementSibling;
      while (p) {
        if (p.tagName === "H2") return p.id || "";
        p = p.previousElementSibling;
      }
      n = n.parentElement;
      if (n && n.tagName === "ARTICLE") break;
    }
    return "";
  }
  function init() {
    const boxes = document.querySelectorAll(".md-typeset .task-list-control input[type=checkbox]");
    boxes.forEach((box, i) => {
      const sid = sectionId(box.closest("li"));
      const key = `msm:${location.pathname}:${i}`;
      const stamp = period(sid);
      box.disabled = false;
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      box.checked = !!(saved && saved.p === stamp && saved.v);
      box.addEventListener("change", () =>
        localStorage.setItem(key, JSON.stringify({ p: stamp, v: box.checked }))
      );
    });
  }
  if (window.document$) document$.subscribe(init);
  else document.addEventListener("DOMContentLoaded", init);
})();
