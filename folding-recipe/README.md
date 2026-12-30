# Folding recipe

A recipe that rearranges itself when a folding phone is half shut.

- The `device-posture` media query and `navigator.devicePosture` say when a real device is half folded.
- Viewport segments give the exact place of the fold, so nothing sits across it.
- On ordinary screens a slider folds a drawing that follows the same rules.
- A real folding phone hasn't been tried with it yet.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Drag the slider to fold the phone |
| Touch | The same, or fold a real one |
| Keyboard | Arrow keys on the slider |
| Screen reader | The layout and the step are announced |
