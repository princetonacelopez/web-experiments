# Page curtain

Open a place. The strips cover the change, and Back runs them the other way.

- One `navigate` listener handles links, Back, Forward and script. The links are ordinary, so without the Navigation API they simply load.
- Choosing another place early stops the first download through its abort signal.
- Back returns to where you had scrolled. With reduced motion the strips fade instead of moving.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Click a place |
| Touch | Tap a place, or swipe back |
| Keyboard | Tab and Enter, and the browser’s own Back and Forward keys |
| Screen reader | Focus moves to the new heading and the page name is announced |
