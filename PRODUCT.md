# Sesli Küp
<!-- impeccable:product-schema 1 -->

## Platform
web

## Users
Repository evidence: primarily blind and low-vision people aged six and above; also beginners and sighted companions.

## Product Purpose
Scan a real 3×3 cube and follow Turkish spoken instructions to solve it, or learn the layer-by-layer method in eight lessons. The application must remain usable without looking at the screen.

## Capabilities and Constraints
Existing Vite / TypeScript PWA. Camera solve, learning, camera-free demo, synthetic input and camera laboratory already exist. Learning progress is stored locally. Standard and textured cube profiles are supported. The default screen is a hands-free Turkish voice assistant with name-only local accounts, surface calibration and a learning-analytics page at /analiz (requested 2026-12-24). Accounts and measurements stay in the browser; there is no server.

## Brand Commitments
Sesli Küp; Turkish interface. User approved extending the dark interface and cube colors with an explicit main menu, guide and settings on 2026-11-15. User explicitly requests SF Pro as the preferred font. Use the system-installed face; keep the existing bundled Inter fallback on other systems.

## Product Principles
Preserve the existing working solver and learning flows. Name every mode explicitly. Keep large gesture targets and keyboard access. Do not request camera access on the menu (`?menu`); the voice home asks after the first touch. Demo analytics are always labelled and never mixed with real records.

## Evidence on Hand
Existing implementation and docs/superpowers/specs/2026-11-12-sesli-rubik-kup-design.md. No fabricated usage statistics or testimonials.
