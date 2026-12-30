# Command palette

Press Ctrl K (⌘K on a Mac) and type a few letters of an action. "sth" finds "Switch theme".

- `dialog` with `showModal()` handles focus, Escape and the inert page behind it.
- `closedby="any"` closes it on an outside click. Safari gets a small script instead.
- `fuzzy.js` matches letters in order. Letters that sit together or start a word score higher.
- Focus stays in the text field. `aria-activedescendant` tells screen readers which result is selected.
- Backspace in an empty field goes back from a second list, such as "Move to folder".

## Input

| Input | What it does |
| --- | --- |
| Mouse | Point at a result to select it, click to run it. Click outside to close. |
| Wheel | Scrolls the results |
| Touch | Tap a result. Tap outside or Close to leave. |
| Keyboard | Ctrl K or ⌘K opens it. Up and Down move, Enter runs, Backspace goes back, Escape closes. |
| Screen reader | A combobox with a list of results |
