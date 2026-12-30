# Foil card

A trading card with a foil front. Tilt it and the colours slide across the surface.

- The foil is two layers of CSS: bands of colour that move with the tilt, and a fine pattern that breaks them up. `mix-blend-mode` lets the picture decide how bright they get.
- Springs move the card, so it lags a little and settles.
- The picture shifts slightly against the frame, which gives depth.
- With reduced motion the card takes its new position at once.

The moons are credited in [Card to detail](../card-to-detail).

## Input

| Input | What it does |
| --- | --- |
| Mouse | Move over the card to tilt it, click to turn it over |
| Touch | Drag to tilt, tap to turn over. Or let it follow the phone. |
| Keyboard | Tab to the card. Arrow keys tilt, Enter turns it over, Escape levels it. |
| Screen reader | The side that shows is read, and turning it over is announced |
