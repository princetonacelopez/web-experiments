# Bottom sheet

A walk on a map, with the route in a sheet that rests at three heights. The browser’s own scrolling does the work.

- The sheet is content inside a scroller with three snap points, so momentum and rubber-banding come from the browser.
- The scroller ignores the pointer outside the sheet, so the map stays usable.
- Only mouse dragging needs script, because browsers don't scroll that way.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Drag the top of the sheet, or click it to make it larger |
| Wheel | Over the sheet, moves it up and down |
| Touch | Swipe the sheet |
| Keyboard | On the top of the sheet, Up and Down change its height. Escape makes it small. |
| Screen reader | The top of the sheet is a slider with three sizes |
