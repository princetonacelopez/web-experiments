# Nested menu

Move diagonally into a submenu without losing it. The shaded area shows where the pointer is safe.

- The safe area is a triangle from the pointer to the near side of the submenu. Items inside it wait 280 ms before they take over.
- Each menu is a popover, so nothing can clip it. CSS anchor positioning places it and flips it near an edge.
- Focus follows the pointer, so mouse and keyboard can be mixed.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Click Actions, then point at an item. Click to choose. |
| Touch | Tap an item with an arrow to open it, and again to close it |
| Keyboard | Up and Down move, Right opens, Left closes, Enter chooses, Escape goes back. Letters jump. |
| Screen reader | A menu button with nested menus |
