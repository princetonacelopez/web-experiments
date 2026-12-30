# Shared whiteboard

Open this page in two windows and draw in both. Lines and pointers cross over at once, with no server.

- `BroadcastChannel` sends messages between tabs and windows of the same site in the same browser.
- A new window asks who is there, and the others send it the drawing so far.
- Points are stored as fractions, so windows of different sizes show the same picture.
- Undo only removes your own lines.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Drag to draw |
| Touch | Draw with one or more fingers |
| Pen | Draw. Every point the pen reports is used. |
| Keyboard | Tab to the board. Arrow keys move the pen, Space puts it down or lifts it. Ctrl or Command and Z undoes. |
| Screen reader | Says who else is here and whether the pen is down. The drawing is only visual. |
