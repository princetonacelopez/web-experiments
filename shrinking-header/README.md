# Shrinking header

A tall photo header that becomes a slim bar as you read, driven by scroll position in CSS.

- The header never changes height, which would make the text jump. It is sticky with a negative offset, so it slides away until 64 px are left.
- `scroll()` timelines shrink the title and fade the photo. A `view()` timeline draws how far you have read.
- Browsers without them switch between two sizes instead.
- With reduced motion the photo stays still.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Scroll. The Top link appears once the header is small. |
| Wheel | Scrolls the page |
| Touch | Scroll as usual |
| Keyboard | Scroll with the arrow keys or Space |
| Screen reader | An ordinary article with headings |
