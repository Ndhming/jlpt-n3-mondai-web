---
name: firebase-n3-mondai
description: "JLPT N3 Mondai web — Firebase project jlpt-n3-mondai, live URL, and that auto mode blocks Claude from creating cloud resources/deploying"
metadata:
  node_type: memory
  type: project
  originSessionId: 3b03b5e7-bfa2-4e57-ac34-fd93bfaa0c95
  modified: 2026-11-20T08:44:20.260Z
---

Web live at https://jlpt-n3-mondai.web.app (v1.0, 2026-11-20). Firebase project `jlpt-n3-mondai` (Spark), web app id `1:652244583299:web:be55c200502beacec9acb6`, Firestore `users/{uid}` field `data` = JSON progress bundle (schema 1). User chose a new project separate from the old kanji-quiz-6b8f4.

**Why:** the auto-mode classifier denied `firebase projects:create` from Claude; the user ran CLI commands themselves with `!`. `firestore:databases:create` failed 403 (API not enabled), so Firestore was created in the Console.

**How to apply:** for any Firebase resource creation or deploy, give the user exact `! …` commands instead of running them; after deploy, verify with curl and `npm run e2e` against the live URL. Related: [[n3-mondai-workflow]]
