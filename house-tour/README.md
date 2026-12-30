# House tour

Walk from room to room. The trail below is your real browser history.

- One `navigate` listener handles links, the back button and the trail.
- `navigation.entries()` is the trail, and `traverseTo()` steps into it.
- Without the Navigation API each room is an ordinary page load.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Click a room, a door or a step in the trail |
| Touch | The same, with a finger |
| Keyboard | Tab to each link. Back and forward work as usual. |
| Screen reader | The new room is announced and takes focus |
