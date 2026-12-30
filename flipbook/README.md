# Flipbook

Draw, add a page, draw again, then press Play.

- Each page is a PNG in the origin private file system. Only this site can open that folder, and there is no permission to ask for.
- A page is swapped in only once it is fully written, so closing the tab can’t leave half a drawing.
- Browsers that write only from a worker get one.
- The page before shows through faintly, as on thin paper.
- “Empty the book” can be taken back until you draw again.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Draw with the button held, click a page to open it |
| Touch | Draw with one finger, or a pen that feels how hard you press |
| Keyboard | Arrow keys move the pen, Space puts it down, Ctrl+Z undoes |
| Screen reader | Pages are numbered, and the pen says when it is up or down |
