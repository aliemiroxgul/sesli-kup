# Sesli Küp interface

Extension of the incumbent warm dark system, approved 2026-11-15. Primary use is operating an accessible cube guide; the main menu makes modes visible without replacing gesture-based sessions.

- Typeface: locally installed SF Pro Display / Text, Apple system font, then bundled Inter. Turkish glyphs use the existing latin-ext font. Do not bundle unlicensed SF Pro files.
- Ground #111110, surfaces #191918, text #f5f4f0, secondary #aaa9a3, rules #30302d. Blue #2473d7 is the primary action; green and amber distinguish learning and camera-free practice.
- Desktop: 226px navigation rail; a restrained top bar and split text / image home. Below 850px use horizontal navigation; below 600px stack the home content and practice entries.
- Authored stroke SVG icons, 12–14px surface corners, 44px+ primary interactive targets. Visible keyboard focus and a skip link that preserves the active route.
- Home artwork: built-in imagegen studio cube render in public/art/cube-hero.webp, 800px, approximately 45KB. The image is decorative; controls and text remain HTML.
- Sessions preserve the original gesture target and cube net, add labeled buttons and navigation. Muted sessions retain sequential instructions in a visible live transcript.
- Honor both system reduced-motion preference and the saved in-app override. Large-text mode increases instructional and settings text.

## Voice home and analytics

- `/`: one full-screen button on pure black, very large white type, #ffd60a as the only accent (listening, focus). The only other control is the "Eğitmen / Jüri Raporu" link. The camera view stays dimmed behind the text; it is for a companion.
- `/analiz/`: incumbent dark surfaces plus a light theme for print. Blue is the first series, orange the second; every chart has a table. Demo data carries a sticky banner.

## Virtual cube

`?sanal` extends the existing world with a real 27-cubie CSS 3D model. Ivory top, blue front and orange right match the home artwork. Rounded black plastic faces and inset sticker shading communicate the material without a new asset or rendering dependency. Perspective and orbit are independent of logical face turns. Animate one nine-cubie layer at a time; repaint from the shared facelet state afterward. No idle loops.

The stage owns shuffle, cube reset, view reset and, once a solution exists, inline step/play/pause controls. On small screens, starting playback brings the cube into view and keeps pause reachable beside it. Manual controls and solve preparation stay separate. Respect motion and speech preferences; narration has a ten-second deadline so audio failure never locks a visual move.

Validation: desktop and 390px mobile inspection, preference persistence, explicit demo controls, full test/build verification. Mechanical detector fell back to regex because optional parser modules were unavailable; visual/DOM checks supplement it.
