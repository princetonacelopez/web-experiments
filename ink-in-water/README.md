# Ink in water

Stir a tank of water and ink follows your hand. The swirls are worked out live, not filmed.

- Each frame moves the water along its own flow, then corrects it so that no water appears or disappears. This is Jos Stam’s “stable fluids” method, in WebGL 2.
- Ink takes light away from the paper colour, so mixing darkens instead of glowing.
- The simulation stops when the water has been still for a while. With reduced motion it settles within a second.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Move to stir. Hold the button for more ink. |
| Touch | Stir with one or more fingers |
| Keyboard | Tab to the tank. Arrow keys move the brush, Space drops ink. |
| Screen reader | The ink colours and Clean are ordinary controls |
