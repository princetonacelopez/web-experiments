# Smooth accordion

House rules for a cabin. Each answer opens to its own height, with no script measuring it.

- Native `details` elements. Sharing a `name` means only one is open at a time.
- `interpolate-size` lets CSS animate to `height: auto`, and `::details-content` is the part that grows.
- Find in page can open a closed answer.
- Other browsers, and people who prefer reduced motion, see it open at once.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Click a question |
| Touch | Tap a question |
| Keyboard | Tab to a question, then Enter or Space |
| Screen reader | Native disclosure widgets |
