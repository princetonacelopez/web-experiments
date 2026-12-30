# Drag to reorder

Put the songs in order for a gig. Start times update as they move.

- Pointer Events drive the drag, so mouse, touch and pen share one path.
- Neighbours step aside to show where the song will land. Only their `translate` changes until you let go.
- The real element moves in the page with `moveBefore()`, so reading order always matches what you see.
- Songs slide from their old place to the new one, unless reduced motion is on.

The songs are fictional.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Drag a song by its handle, or use the arrow buttons |
| Wheel | Scrolls the page, also while dragging |
| Touch | Drag the handle, or tap the arrow buttons. The rest of the row scrolls. |
| Keyboard | Tab to a handle, then Up and Down. Home and End jump. Escape cancels a drag. |
| Screen reader | Labelled move buttons. The new place is announced. |
