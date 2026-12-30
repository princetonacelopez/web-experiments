# Resizable bento

Pull a tile’s corner to make it larger. The others move out of the way, and each tile adapts to its new shape.

- CSS grid with dense packing fills the gaps. Sizes snap to whole cells.
- Tiles slide and grow from where they were. Their real width changes, so nothing inside is stretched.
- Inside each tile, container query units scale the content.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Drag the corner of a tile |
| Touch | The same, with a finger |
| Keyboard | Tab to a corner, then the arrow keys |
| Screen reader | Each corner is a button that says the size. Changes are announced. |
