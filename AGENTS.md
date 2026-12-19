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

Posts live in `docs/posts/`. One markdown file per post:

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

- Checklist: `- [ ] Task` — rendered as clickable boxes saved in the browser.
  Ticks auto-reset based on the `##` heading above them: include `Daily`,
  `Weekly (Monday)`, `Weekly (Thursday)` or `Monthly` in the heading text.
- Callouts: `!!! tip "Title"` / `!!! warning` / `!!! note` (indent body 4 spaces).
- Tables, `???` collapsible blocks, `=== "Tab"` content tabs.

Keep it light: no custom HTML unless markdown can't do it.

## 3. Build & publish

- Preview: `pip install -r requirements.txt && mkdocs serve`
- Check: `mkdocs build --strict` must pass.
- Publish: push to `main`; `.github/workflows/deploy.yml` builds and deploys to
  GitHub Pages automatically.
