# Interactive 3D virtual cube

User asks to make virtual practice a real 3D cube resembling the generated home artwork. Implementation decisions delegated to the builder; preserve the dark interface, SF Pro preference, existing real-camera and physical-demo flows.

## Approach
Use 27 CSS 3D cubies with 54 stickers and visible dark internal faces. Reuse STICKERS geometry and applyMove as cube truth. A raster cannot demonstrate turns; WebGL would add an unnecessary runtime dependency for this bounded geometric object. CSS 3D supplies perspective, actual layer turns, rounded plastic and sticker shading.

## Experience
New explicit `?sanal` route from the main menu. Show the cube prominently on a warm dark stage, drag to orbit, labeled view-reset and keyboard arrow controls, manual face turns with inverse direction, shuffle and reset, solver preparation, next step and play/pause. No real cube, camera or permission required. Keep the existing physical demo accessible separately.

## State and motion
One canonical facelet string. During a move animate exactly its nine cubies, then commit the same applyMove result and repaint fixed slots. Reject overlapping turns. A 500ms turn explains the state change; no idle animation. Respect OS and saved reduced motion by instantly rendering the final state. Orbit is independent of cube moves; labels refer to the original cube frame, with orientation reset clearly available.

Async solving captures a revision; reset/shuffle invalidates stale results. Validate solution against the submitted cube before enabling playback. Pause finishes the current move and stops before the next. Hide/tab blur pauses autoplay. Failures show recovery copy and preserve the actual cube. Lazily initialize the existing solver only when requested; no added dependencies. Voice preference applies; screen-reader status and labeled controls remain usable.

## Acceptance
All six faces and inverse/half-turns animate in the correct direction. Manual and solver moves agree on final state; solver reaches SOLVED. Fast repeated actions cannot corrupt state. Reset during solving cannot apply stale results. Desktop/mobile fit, keyboard navigation, touch orbit, reduced motion, loading/error/solved states work.
