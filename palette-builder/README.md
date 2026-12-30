# Palette builder

Eleven steps of one colour that look evenly spaced, with the contrast of each one.

- OKLCH describes colour the way eyes see it, so equal steps in lightness look equal for every hue.
- When a screen can’t show a colour that strong, only its strength is lowered. The lightness and hue stay.
- Each step is written in black or white, whichever is readable, with its WCAG contrast ratio.
- The CSS that gets copied uses `oklch()`.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Drag the sliders. Click a step to copy it. |
| Touch | The same, with a finger |
| Keyboard | Arrow keys move the sliders, Enter on a step copies it |
| Screen reader | Each step reads its code and contrast |
