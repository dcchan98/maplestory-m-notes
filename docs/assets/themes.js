// Theme picker (same pattern as the dojo skill's dashboard).
// The theme list lives here; each theme's colours live in themes.css under
// [data-msm-theme="<name>"]. Keep the two in sync when adding a theme.
// The choice is saved per browser in localStorage["msm-theme"]; the head
// script in overrides/main.html applies it before the page paints.
window.MSM_THEMES = {
  default: "maple", // used when the reader hasn't picked one (also set in overrides/main.html)
  choices: [
    { name: "maple",   label: "Maple",   mood: "Autumn leaf, warm cream",     scheme: "light", paper: "#fbf6ee", accent: "#e0621a" },
    { name: "henesys", label: "Henesys", mood: "Meadow green, mushroom gold",  scheme: "light", paper: "#f5f9ef", accent: "#4f8f3a" },
    { name: "orbis",   label: "Orbis",   mood: "Sky blue, cloud white",        scheme: "light", paper: "#f2f6fc", accent: "#4f7fc9" },
    { name: "elnath",  label: "El Nath", mood: "Snowfield, cool slate",        scheme: "light", paper: "#f4f6f8", accent: "#5d7184" },
    { name: "ellinia", label: "Ellinia", mood: "Night forest, moss glow",      scheme: "dark",  paper: "#111a16", accent: "#8fd6a8" },
    { name: "kerning", label: "Kerning", mood: "City at night, neon gold",     scheme: "dark",  paper: "#131419", accent: "#f5c04a" },
    { name: "arcane",  label: "Arcane",  mood: "Arcane River, violet & cyan",  scheme: "dark",  paper: "#120f1f", accent: "#b79cff" },
  ],
};

(function () {
  const KEY = "msm-theme";
  const T = window.MSM_THEMES;
  const find = (name) => T.choices.find((c) => c.name === name);

  function current() {
    const picked = document.documentElement.getAttribute("data-msm-theme");
    return find(picked) ? picked : T.default;
  }
  function apply(name) {
    const theme = find(name);
    if (!theme) return;
    document.documentElement.setAttribute("data-msm-theme", name);
    document.documentElement.setAttribute("data-msm-scheme", theme.scheme);
    try { localStorage.setItem(KEY, name); } catch (e) {}
  }

  function svg() {
    return '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/></svg>';
  }

  function render() {
    const inner = document.querySelector(".md-header__inner");
    if (!inner || inner.querySelector(".msm-themes")) return;
    const switcher = document.createElement("details");
    switcher.className = "msm-themes";
    const toggle = document.createElement("summary");
    toggle.className = "md-header__button";
    toggle.title = "Change theme";
    toggle.setAttribute("aria-label", "Change theme");
    toggle.innerHTML = svg();
    const menu = document.createElement("div");
    menu.className = "msm-themes__menu";
    menu.setAttribute("role", "menu");
    const heading = document.createElement("div");
    heading.className = "msm-themes__title";
    heading.textContent = "Theme";
    menu.append(heading);

    const mark = () => {
      const active = current();
      menu.querySelectorAll(".msm-theme-choice").forEach((b) =>
        b.setAttribute("aria-checked", String(b.dataset.theme === active)));
    };
    for (const c of T.choices) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "msm-theme-choice";
      b.setAttribute("role", "menuitemradio");
      b.dataset.theme = c.name;
      b.style.setProperty("--swatch-paper", c.paper);
      b.style.setProperty("--swatch-accent", c.accent);
      b.innerHTML = `<span class="msm-swatch" aria-hidden="true"></span><span>${c.label}<span class="msm-mood">${c.mood}</span></span>`;
      b.addEventListener("click", () => { apply(c.name); mark(); switcher.open = false; });
      menu.append(b);
    }
    switcher.append(toggle, menu);
    document.addEventListener("click", (e) => { if (!switcher.contains(e.target)) switcher.open = false; });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") switcher.open = false; });
    switcher.addEventListener("toggle", mark);
    mark();
    const search = inner.querySelector(".md-search");
    inner.insertBefore(switcher, search || null);
  }

  window.addEventListener("storage", (e) => { if (e.key === KEY && e.newValue) apply(e.newValue); });
  if (window.document$) document$.subscribe(render);
  else document.addEventListener("DOMContentLoaded", render);
})();
