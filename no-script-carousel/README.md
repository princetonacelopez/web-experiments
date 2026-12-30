# No-script carousel

A photo carousel with thumbnails and scroll effects, and not one line of JavaScript.

- Thumbnails are ordinary links to each photo’s `id`. The browser scrolls to them.
- `scroll-target-group` and `:target-current` mark the thumbnail of the photo in view.
- Scroll snap centres a photo, and a `view()` timeline shrinks the ones at the sides.
- Browsers without these still get a carousel that scrolls, snaps and has working links.

The page header uses a script for its theme button. The carousel does not.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Click a thumbnail |
| Wheel | Shift and the wheel, or sideways on a trackpad |
| Touch | Swipe, or tap a thumbnail |
| Keyboard | Tab to the photos, then Left and Right. Thumbnails are links. |
| Screen reader | A list of photos, and links to each one |
