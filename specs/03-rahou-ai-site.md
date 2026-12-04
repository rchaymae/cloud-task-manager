# Spec — rahou-ai-site

**Repo:** rchaymae/rahou-ai-site · **Local path:** /home/user/rahou-ai-site

## Purpose
One-page bilingual (FR default / EN) marketing website for **Rahou AI** (AI integration for enterprise systems), hosted on GitHub Pages at rahou-ai.com (CNAME). Plain HTML/CSS/JS, no build step.

## Requirements
1. `index.html` holds French content; `script.js` holds English strings keyed by `data-*` keys (e.g. `hero.title`) and toggles FR/EN.
2. Every translatable element in index.html has a matching EN key in script.js and vice-versa (no missing/orphan keys).
3. All asset references (logo, icons, favicons, apple-touch-icon, photo) resolve to existing files.
4. Internal anchor links (#sections) point to existing ids; nav works; mobile layout responsive (styles.css).
5. Contact email links (mailto) are valid.
6. No JS console errors; language choice persists if the code intends it (localStorage) and `<html lang>` updates.
7. Basic SEO/meta: title, description, favicon, og tags if present must be consistent.

## How to run
`python3 -m http.server 8108` in the repo, then check with Playwright (pre-installed: `require('playwright')`, `chromium.launch()`), desktop and mobile viewport, FR and EN.

## Acceptance criteria
- Page loads with 0 console errors and 0 failed requests (404s).
- Toggling to EN replaces all FR text; toggling back restores FR.
- All anchors/assets resolve. Fix any broken key/link/asset reference found. Do NOT change the CNAME, branding, or copy beyond fixing defects.
