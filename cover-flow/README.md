# Cover flow

Scroll the row, select a sleeve, or use the left and right arrow keys.

- Each slot has a `view-timeline`, and its sleeve turns along it. No script runs while you scroll, except to update the title.
- The slot is measured and the sleeve moves, so turning a sleeve never changes the position being measured.
- Browsers without scroll-driven animations run the same keyframes through the Web Animations API.
- With reduced motion, the sleeves sit flat, side by side.

The records are fictional. The covers are SVG, in `sleeves.js`.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Click a sleeve to bring it to the middle |
| Wheel | Moves one sleeve at a time. A trackpad scrolls freely. |
| Touch | Swipe, or tap a sleeve |
| Keyboard | Left and Right move between sleeves, Home and End jump |
| Screen reader | A list of buttons named by title and artist |
