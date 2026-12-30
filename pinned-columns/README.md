# Pinned columns

Pin any column of a wide table and it stays in view while the rest scrolls past.

- `position: sticky` does the pinning. The script only adds up how far from the edge each pinned column should stop.
- A column stays in its own place until it would scroll away, and only then does it stick.
- A column can’t be pinned if that would cover most of the table.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Click a column’s name to pin or unpin it |
| Wheel | Scrolls the rows. Shift and the wheel goes sideways. |
| Touch | Swipe the table, tap a column’s name |
| Keyboard | Tab to the table and use the arrow keys. Column names are buttons. |
| Screen reader | A real table with row and column headers |
