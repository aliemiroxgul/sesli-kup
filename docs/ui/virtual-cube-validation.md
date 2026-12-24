# Virtual cube validation — 2026-11-15

- Full suite: 36 files, 253 tests passed (448.43 seconds). The pre-existing randomized solver tests dominate duration.
- Additional narration deadline regression tests: 2 passed. Focused session, geometry and narration run: 12 passed.
- TypeScript and Vite production build passed. Virtual scene is a separate lazy chunk; no dependencies added.
- All 18 face turn variants independently checked against the existing facelet permutations.
- Browser: manual R then R inverse restores the initial cube; orbit changes view without changing facelets; drag and arrow keys work.
- Browser: randomized scramble solved by the existing worker; 25/25 moves played, with pause/resume, ending at the exact SOLVED facelet string.
- Browser: motion-reduction applies steps without creating an animation layer; voice-enabled move returns controls to ready.
- Mobile 390px: no horizontal overflow. Stage playback controls keep pause available alongside the cube.
- Focused independent review found a possible voice-worker hang. Fixed with a bounded narration wait and regression tests for never-resolving and rejected speech.
- Mechanical design detector: no findings. Existing shell design and SF Pro font priority preserved.
- Screenshots: virtual-cube-desktop.jpg, virtual-cube-mobile.jpg.

No publication, commits or changes to the solver were performed.
