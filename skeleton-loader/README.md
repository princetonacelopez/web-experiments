# Skeleton loader

Load the page both ways and compare how much it jumps.

- The cards are the same markup in both states. One attribute, `aria-busy`, turns them into placeholders.
- Text bars are cut from the real line height with `shape()`. Browsers without it show solid blocks of the same size.
- The score is the browser’s own, summed for this list. Where it isn’t available the line is hidden.
- The light band stops with reduced motion.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Choose a way to wait and press Load again |
| Touch | Tap the same controls |
| Keyboard | Tab and arrow keys |
| Screen reader | Loading is announced once, and the placeholders stay silent |
