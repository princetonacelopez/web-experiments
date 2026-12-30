# Quality compare

See what lower quality really does to a photo, and what it saves.

- The line is an ordinary range input stretched over the photo, so dragging, arrow keys and screen readers all work without extra code.
- Every change saves the photo again with `canvas.toBlob`. Slow results that arrive out of order are dropped.
- Some browsers can’t write WebP and return PNG without saying so. The page checks and tells you.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Drag anywhere on the photo, move the pointer to choose what is magnified |
| Touch | Drag across the photo |
| Keyboard | Arrow keys move the line, Tab reaches every setting |
| Screen reader | The line is a slider, and the size saved is announced |
