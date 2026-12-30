# Growing dialog

Press any button. The dialog grows out of it, and goes back when you close it.

- The dialog is moved onto the button and cut to its size with `clip-path`, then both are let go. Nothing is stretched, so text and corners stay sharp.
- `cancel` covers Escape and the back gesture on phones, so every way out gets the same animation.
- With reduced motion the dialogs open and close at once.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Click a button, click outside to close |
| Touch | Tap a button, tap outside or go back to close |
| Keyboard | Enter opens, Escape closes, and focus returns to the button |
| Screen reader | Ordinary modal dialogs with titles |
