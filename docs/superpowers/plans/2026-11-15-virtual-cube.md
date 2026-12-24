# Virtual Cube Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans for the implementation and requesting-code-review for the final review.

**Goal:** A real interactive 3D cube in an explicit camera-free practice mode.
**Architecture:** Pure VirtualCubeSession owns facelet state and async solution/playback. CubeScene owns CSS 3D cubies, layer animation and orbit. runVirtual connects them to the existing shell, saved preferences, voice and lazily loaded solver worker.
**Tech Stack:** Existing TypeScript/Vite/Vitest, CSS 3D and Web Animations; no dependencies.
**Spec:** docs/superpowers/specs/2026-11-15-virtual-cube-design.md

## Global Constraints
Preserve existing dirty workspace, solver, real camera and physical demo. Reuse applyMove and STICKERS. Preserve SF Pro and current design. No camera or voice-model load on menu. Reduced motion is supported.

## Review Focus
Wrong rotation signs; stale solver results; concurrent turns; pause during animation; touch orbit triggering face moves.

### Task 1: Cube state and rendering geometry
- [x] Write tests for manual moves, verified solutions, invalid/stale responses, reset, rapid input, pause and geometry equivalence for all 18 face turns.
- [x] Run tests red, implement virtual-session.ts and cube-geometry.ts, run green.

### Task 2: 3D scene and integration
- [x] Implement cube-scene.ts / virtual.css with 27 cubies and actual layer turns, orbit and reduced motion.
- [x] Implement run-virtual.ts, add sanal routing and explicit home entry, preserve demo.
- [x] Typecheck/build and verify keyboard, touch, manual turns, full solution and desktop/mobile screenshots.

### Task 3: Completion
- [x] Run full test suite, mechanical detector and focused independent review.
- [x] Fix material findings, confirm in a bounded pass, update design notes and leave preview.
