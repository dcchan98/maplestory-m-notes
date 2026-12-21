# AGENTS.md — instructions for AI agents working in this repo

This repo is a markdown blog about **MapleStory M (Global)**, built with
MkDocs Material and published to GitHub Pages.
Live site: https://dcchan98.github.io/maplestory-m-notes/

## 1. Right game, right sources (most important)

The game is **MapleStory M** — Nexon's mobile/Steam MMORPG, **Global** version.

It is **NOT**:

- MapleStory (PC) — `maplestory.nexon.net`, `maplestorywiki.net`, Grandis/Reboot, Maple Planner, etc.
- MapleStory 2, MapleStory Idle RPG, MapleStory Worlds, MapleStory: The Legends of Maple (China), MapleStory N
- MapleStory M Korea/Taiwan servers (content and dates differ from Global)

Bosses and dungeons share names across games (Lucid, Will, Black Mage, Zakum…)
but have **different entry limits, resets and rewards** in MapleStory M.
Never copy facts from PC sources.

### Official sources (use these, in this order)

| Source | URL |
|---|---|
| Official site | https://maplem.nexon.com/ |
| Official forum (MapleStory M Global) | https://forum.nexon.com/MapleStoryMGlobal |
| Game Guide (by GM) | https://forum.nexon.com/MapleStoryMGlobal/board_list?board=2681 |
| ↳ 6. Content (dungeons) | https://forum.nexon.com/MapleStoryMGlobal/board_list?board=2699 |
| ↳ 7. Guild Content | https://forum.nexon.com/MapleStoryMGlobal/board_list?board=2700 |
| ↳ 8. Boss Content | https://forum.nexon.com/MapleStoryMGlobal/board_list?board=2701 |
| Patch Notes | https://forum.nexon.com/MapleStoryMGlobal/board_list?board=2690 |
| Announcements | https://forum.nexon.com/MapleStoryMGlobal/board_list?board=2691 |
| Events | https://forum.nexon.com/MapleStoryMGlobal/board_list?board=2692 |
| FAQ | https://forum.nexon.com/MapleStoryMGlobal/board_list?board=2682 |
| Coupon redeem | https://mcoupon.nexon.com/maplestorym_global |
| YouTube | https://www.youtube.com/@MapleStoryMGlobal |

Notes:

- `maplestorym.nexon.com` redirects to `maplem.nexon.com` (official).
- The forum is client-rendered: plain HTTP fetch returns almost nothing. Use a
  real browser tool to read it.
- Old GM guide posts (2023) may be outdated — cross-check against recent
  **Patch Notes** before stating limits, levels or resets.

### Rules

1. Every factual claim (entry counts, reset day/time, level requirements,
   rewards) must come from an official source above. Link it in the post's
   `Sources` section.
2. Fan sources (Reddit, Discord, fan wikis, YouTube creators) are allowed only
   for opinions/strategy, and must be labelled "community tip".
3. If you can't verify something officially, say so in the post (`!!! note
   "Unverified"`) rather than guessing.
4. Write a `Verified against official sources on YYYY-MM-DD` line in each post.

## 2. How to write a post

Posts live in `docs/posts/`. Account-wide items (not tied to one character)
go in the checklist post inside `<div class="msm-account-only" markdown>`
(character items are inside `<div class="msm-char-only" markdown>`). They
show when the fixed **★ Account** entry in the character bar is selected
(it can't be removed); ticks are saved under the `_account` id. Account dailies
count towards the timer like a character's. One markdown file per post:

```markdown
---
date: 2026-12-19
categories:
  - Checklists
slug: my-post-slug
---

# Post title

Short intro shown on the homepage.

<!-- more -->

Rest of the post…
```

Useful syntax (MkDocs Material):

- Checklist: `- [ ] Task` — rendered as clickable boxes saved in the browser
  (logic in `docs/assets/checklist.js`).
- Checklist groups: put the list inside a collapsible block, indented 4 spaces:

    ```markdown
    ## Daily

    ???+ success "Quick tasks"

        - [ ] **Sweep Daily Dungeon**: 3 free tickets
    ```

  `???+` = open by default, `???` = closed. Each group gets a done/total
  counter and an **all** button; `##` headings show the section total.
  The type (`success`, `info`, `danger`, `abstract`…) only sets the colour.
- Resets: a tick clears when its period rolls over. The period is read from
  the item text, then the group title, then the `##` heading — first match of
  `1/month`/`monthly`, `thursday`, `daily`, `monday`/`weekly`. So name groups
  like `Bosses · Thursday reset` when they differ from their section.
- Any page with a checklist automatically gets: a character bar (ticks and
  skips are kept per character), a ⊘ skip button on each item that greys it
  out in place (↺ brings it back), a ⚙ settings button in the header that opens a modal (mode, reset time, Reset),
  and a finish banner. Items are
  identified by their **bold** name, so renaming an item's bold text resets
  its saved tick/skip state.
- Timer: a count-up Dailies stopwatch shared by ★ Account and all characters,
  under the character bar (sticky, follows scrolling). ▶ Start / ■ Finish,
  ❚❚ Pause / ▶ Resume, × cancels. Finish stays locked until ★ Account and every character have
  every non-skipped Daily item ticked. The row shows a chip for each (✓ when
  done, otherwise how many are left; tap to switch) plus their **lap**: the
  time from the previous one finishing (or the start) to their last Daily tick.
  Only the previous run is kept (**Last time**); a finish compares against it
  and replaces it. ⚙ Settings › Clear last time forgets it. Saved in
  `localStorage["msm-timer:<page>"]`.
- Mode: a **Mode** setting (⚙ in the header) switches between *Tick when done*
  (start unticked) and *Assume done* (start ticked, untick what you missed).
  Saved in `localStorage["msm-mode"]`; each mode keeps its own state.
- Reset timing: a **Resets at** setting (⚙ in the header) picks the hour (device
  time) when days and weeks roll over. Saved in
  `localStorage["msm-reset-hour"]`. Unset (null) on a first visit: resets use
  device midnight and a notice above the bar asks the reader to confirm
  (OK or × saves 00:00).
- Notes: put `<div class="msm-notes"></div>` (blank lines around it) where a
  per-character to-do box should go (★ Account has its own notes too). Every
  checklist page has one under a `## Notes` heading. Notes never reset and don't count
  in totals or the timer. A page with notes but no checklist still gets the
  character bar. Saved in `localStorage["msm-notes:<page>:<char>"]`.
- All state is in the reader's `localStorage` (keys starting `msm`). No server.
- Callouts: `!!! tip "Title"` / `!!! warning` / `!!! note` (indent body 4 spaces).
- Tables, `???` collapsible blocks, `=== "Tab"` content tabs.

Keep it light: no custom HTML unless markdown can't do it. Don't add level
requirements to checklist items.

Layout: keep pages clean. Add `hide: [toc]` to a post's front matter (no
table of contents). The post metadata sidebar is hidden in `extra.css`, and
there's no GitHub link or edit button in the header (no `repo_url`). The top tabs
row is sticky (`navigation.tabs.sticky`), so it stays visible while scrolling.

### Themes

Readers pick a theme from the header (saved per browser, `localStorage["msm-theme"]`).
Same pattern as the dojo skill's themes. To add one, update all three:

1. `docs/assets/themes.css` — a `[data-msm-theme="name"] { --t-*: … }` block.
2. `docs/assets/themes.js` — an entry in `MSM_THEMES.choices` (label, mood, scheme, swatch colours).
3. `overrides/main.html` — add the name to the `dark` list if it's a dark theme.

## 3. Build & publish

- Preview: `pip install -r requirements.txt && mkdocs serve`
- Check: `mkdocs build --strict` must pass.
- Publish: push to `main`; `.github/workflows/deploy.yml` builds and deploys to
  GitHub Pages automatically.
