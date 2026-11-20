---
name: firebase-sync-rollout
description: "Kanji quiz app: Firebase sync (project kanji-quiz-6b8f4), 2026-10-28 restructure into public/ (schema-2 progress, SRS, decks); rollback copies in _backup/"
metadata:
  node_type: memory
  type: project
  originSessionId: efa13795-9ca2-4c2f-9340-1d65d438a046
  modified: 2026-10-28T07:26:14.875Z
---

Firebase project `kanji-quiz` (ID `kanji-quiz-6b8f4`, Spark plan, owner minhpro013@gmail.com), Google sign-in, Firestore asia-southeast1, doc `users/{uid}` field `data` (JSON string). Live: https://kanji-quiz-6b8f4.web.app

On 2026-10-28 (later the same day) the app was restructured: a single `public/index.html` plus modules in `public/js/` (lib/ pure modules have Node tests in `tests/`, run with `npm test`). There are 4 modes via `?mode=`: quiz, typing, reverse, listen. `typing.html` now just redirects. Decks are built from Vocab/ by `npm run decks` into `public/data/` (n3, n2n3, n2gt with 13 parts; the user chose these for the web). Progress uses schema 2 (`kanji_progress_v2`) with per-deck progress, SRS, daily stats and sessions; legacy v6 keys are migrated to deck `n3` and never deleted. Google Sheets sync was removed at the user's request. The project is now a git repo (Vocab/ is gitignored). firebase.json serves `public/` directly, so build-deploy.js and dist/ are gone. Deploy with `npm run deploy`; the auto-mode classifier blocks Claude from deploying, so the user runs `! npm run deploy` themselves (done 2026-10-28, live site verified). CHANGELOG.md records each version; PHIEN_GAN_NHAT.md is the latest-session handoff (read first, rewrite at session end); project skill `.claude/skills/kanji-quiz-dev` holds the workflow.

**Why:** the user asked for auto progress sync, then for items 1, 3 and 4 of the roadmap plus a folder cleanup.

**How to apply:**
- Never modify `_backup/v1-…` or `_backup/v2-truoc-tai-cau-truc-2026-10-28/`.
- User's rule: only edit files they approve, and describe suspected bugs before fixing.
- Vocab/ is private; only the decks listed in `scripts/build-decks.js` go public.
- Firebase CLI login must run in a separate visible PowerShell window.
- Headless Edge screenshots can freeze CSS animations, so verify with CDP state checks (see the e2e scripts pattern).
