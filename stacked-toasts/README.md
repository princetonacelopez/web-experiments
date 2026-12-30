# Stacked toasts

Finish a few errands and the messages stack. Point at the stack to spread it out, or swipe a message away.

- One `popover="manual"` holds the stack in the top layer. It never takes focus.
- Messages leave after 6 seconds. The clock stops while the stack is spread, focused or in a hidden tab.
- Undo is a shortcut only. "Put back" in the Done list does the same thing and does not expire.
- Messages are announced with `ariaNotify()`, or a live region where that is missing.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Point at the stack to spread it. Drag a message sideways to dismiss it. |
| Touch | Tap the stack to spread it. Swipe a message to dismiss it. |
| Keyboard | F8 jumps to the messages, Delete dismisses one, Escape returns. Ctrl Z or ⌘Z undoes the last errand. |
| Screen reader | Each message is announced without moving focus |
