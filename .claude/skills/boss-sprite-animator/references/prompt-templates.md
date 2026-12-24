# Bộ Công Thức Viết Prompt Img2Img (High-Detail Chiikawa × One Piece)

> **Gemini Shared Style mặc định:** `https://gemini.google.com/shared-style/11274715-9a9c-4f29-b0d4-a7ce40ce6799.j--bEDfSsRHTs_d8PUNOtw`
> Luôn bật hoặc tuân theo chất liệu/ánh sáng của style này khi gen ảnh để toàn bộ 159 frame của dự án đồng nhất 100%.

## 1. Khối Art-Style & Khóa Đồng nhất Đôi mắt (dán trong mọi prompt)
```text
EYE & PERSONALITY CONSISTENCY LOCK: Preserve 100% IDENTICAL eye design from the reference image across every frame (exact eye shape, pupil size, iris color, glossy catchlight placement, brow/lash style — or signature pink sunglasses for Doflamingo / hollow dark bone eye sockets for Brook). Only vary eyelid openness, brow angle, and facial intensity to convey the emotion while staying 100% true to the character's core One Piece personality (never break character tone; only use swirling spiral eyes on K.O. or canonical gag faces like Enel Face).
```
```text
Refined dark-brown hand-drawn ink outlines, warm pastel watercolor blended with soft volumetric cel-shading, warm sunlit rim highlights, tactile material textures (woven cloth, metal glint, fur/straw detail), authentic adorable Chiikawa (1.5-head round plush creature) meets One Piece anime-movie aesthetic, isolated on a completely transparent background (true PNG alpha transparency, zero background fill, no white backdrop, no fake checkerboard pattern, no floor shadow, and no text).
```

## 2. Công thức Frame 0 (`Idle` — Master Reference, tỉ lệ `1:1`)
- **Hero (Facing RIGHT):**
```text
Generate a standalone 2D game sprite (Idle Stance) of an adorable high-detail Chiikawa-style tiny round plush creature cosplaying as [CHARACTER_NAME & STAGE], FACING RIGHT.
Design details: [OUTFIT, HAT/HAIR, WEAPON/PROP, SIGNATURE MARKS — keep lore-accurate].
Pose & Expression (FACING RIGHT): Standing in an energetic ready battle stance facing right, knees slightly springy, [SIGNATURE READY POSE]. SUPER EXPRESSIVE [PERSONALITY] Chiikawa face: [EYES, EYEBROWS, MOUTH, PEACH CHEEKS WITH DIAGONAL BLUSH LINES]. Centered full-body 1:1 composition. [ART_STYLE_BLOCK]
```

- **Boss (Facing LEFT):**
```text
Generate a standalone 2D game sprite (Idle Stance) of an adorable high-detail Chiikawa-style tiny round plush creature cosplaying as [BOSS_NAME], FACING LEFT.
Design details: [OUTFIT, HAT/CAPE, SIGNATURE WEAPON/DEVIL FRUIT DETAIL].
Pose & Expression (FACING LEFT): Standing proudly in a theatrical [PERSONALITY] battle stance facing left, [SIGNATURE TAUNT POSE]. SUPER EXPRESSIVE [PERSONALITY] Chiikawa face: [EYES, EYEBROWS, SMIRK/GRIN, BLUSH LINES]. Centered full-body 1:1 composition. [ART_STYLE_BLOCK]
```

## 3. Công thức Chuỗi Tấn Công 3 Frame (`16:9` ngang rộng, đính kèm ảnh `Idle`)
Thay `[DIR]` = `RIGHT` (Hero) hoặc `LEFT` (Boss); `[OPP]` = hướng ngược lại.

### `Atk 1` — Lấy đà (Wind-up · `140ms` · `16:9`)
```text
Based strictly on the attached reference image, generate a 2D game animation frame (Attack Wind-up) of this EXACT character facing [DIR] on a wide 16:9 horizontal canvas. Keep 100% identical character design, outfit, and proportions.
Pose: Position body slightly toward [OPP]-of-center so the wind-up charge extends dramatically toward [OPP]: knees deeply bent in a powerful low stance, [COIL/PULL-BACK ACTION & WEAPON/POWER CHARGE WITH HAND-DRAWN TENSION SPARKS], clothes/cape whipping backward.
SUPER EXPRESSIVE [PERSONALITY] face: [FIERCE DETERMINATION / GRITTED TEETH / FURROWED BROWS / SWEAT DROP]. [ART_STYLE_BLOCK]
```

### `Atk 2` — Tung chiêu chạm Target (Impact · `240ms` · `16:9`)
```text
Based strictly on the attached reference image, generate a 2D game animation frame (Maximum-Reach Attack Impact) of this EXACT character facing [DIR] on a wide 16:9 horizontal canvas. Keep 100% identical character design, outfit, and proportions.
Pose: Position character's body on the far [OPP]-THIRD (around 24% from edge) lunging forward intensely so the attack shoots ALL THE WAY horizontally across to almost touch the far [DIR] edge: [SIGNATURE ATTACK — e.g., stretched rubber punch / 3 emerald sword slashes / lightning strike / detached Bara-Bara hand] bursting through layered hand-drawn sonic wind rings and speed lines.
SUPER EXPRESSIVE [PERSONALITY] face: [ROARING BATTLE SHOUT / BLAZING EYES / MANIC LAUGH]. [ART_STYLE_BLOCK]
```

### `Atk 3` — Thu tay / Hồi thế (Follow-through · `150ms` · `16:9`)
```text
Based strictly on the attached reference image, generate a 2D game animation frame (Follow-through Recovery) of this EXACT character facing [DIR] on a wide 16:9 horizontal canvas. Keep 100% identical character design, outfit, and proportions.
Pose: Planting both feet firmly upright as the attack snaps back / settles: [ELASTIC SNAP-BACK / SHEATHING SWORD / ADJUSTING HAT WITH CURVED MOTION LINES].
SUPER EXPRESSIVE [PERSONALITY] face: [ECSTATIC "^ ^" SQUINTING SMILE / COOL CONFIDENT SMIRK / SMUG GRIN] with tiny golden sparkles. [ART_STYLE_BLOCK]
```

## 4. Công thức Chuỗi Ăn Đòn & K.O. (`1:1`, đính kèm ảnh `Idle`)

- **`Hurt 1` (Direct Hit Impact · `160ms`):** Blasted sharply backward toward `[OPP]` diagonally with feet lifting slightly off the ground, hat/accessories popping up, clothes whipping wildly, 3-4 pastel yellow impact stars near hit cheek. SUPER EXPRESSIVE shock face (wide bulging watery eyes / comical `><` / Enel face depending on personality).
- **`Hurt 2` (Staggered Recoil · `140ms`):** Skidding backward on heels trying to keep balance, clutching stomach or flailing hands, hat crooked askew, orbiting dizzy stars. SUPER EXPRESSIVE flustered/crying/pouting face matching personality.
- **`Recover` (Angry Regroup · `130ms`):** Planting feet firmly back down, angrily fixing crooked hat/glasses/weapon with one hand while shaking the other fist, 2 cute steam puffs & red comic anger vein at temple.
- **`Rage` (Boss HP ≤ 50% hoặc ăn CRIT · `170ms`):** Even more explosive fury than Recover — 4 big steam puffs shooting out, multiple red comic anger veins, gritted teeth roaring glare, veins popping on clenched fists.
- **`K.O.` (Boss HP = 0):** Knocked out flat on ground in a round squishy heap, hat/weapon fallen beside, swirling spiral dizzy eyes, wavy tongue-out mouth, giant cartoon bump on head with steam puff and orbiting stars.
- **`Win` (Hero Victory):** Hopping happily with victory prop (meat drumstick, berry bag, weapon salute), beaming open smile, starlit eyes and golden sparkles.

## 5. Công thức NPC Booster Cameo (`3 frame · 1:1`)
- **`Enter` (`200ms`):** Dynamic stylish dash-in landing pose facing RIGHT, coat/hair fluttering, hand on signature weapon/prop.
- **`Cast` (`550ms`):** Iconic support skill pose raising paw/weapon creating glowing Booster energy aura (e.g., cyan ROOM sphere, blazing flame fist, pearl bubble, pink Mero heart), soft colored light reflecting on face, super confident expression.
- **`Exit` (`200ms`):** Cool casual farewell salute/wave facing RIGHT with glowing dissipating teleport sparkles around.
