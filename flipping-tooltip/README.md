# Flipping tooltip

Drag a pin around the island. Its label picks the side with room, and the arrow follows.

- CSS anchor positioning places the label and flips it. No script measures anything.
- Anchored container queries tell the arrow which side was used. Browsers without them show no arrow.
- Without anchor positioning, the label sits in a corner of the map.

The island is made up.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Point at a pin to read its label. Drag it anywhere. |
| Touch | Tap a pin, or drag it |
| Keyboard | Tab to a pin. Arrow keys move it, with Shift for bigger steps. Escape hides the label. |
| Screen reader | Each pin is a button with its label as the description |
