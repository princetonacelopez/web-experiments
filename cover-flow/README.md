# Cover flow

Scroll the row, select a sleeve, or use the left and right arrow keys.

- Each slot has a `view-timeline`, and its sleeve turns along it. No script runs while you scroll, except to update the title.
- The slot is measured and the sleeve moves, so turning a sleeve never changes the position being measured.
- Browsers without scroll-driven animations run the same keyframes through the Web Animations API.
- With reduced motion, the sleeves sit flat, side by side.

The records are fictional. The covers are SVG, in `sleeves.js`.
