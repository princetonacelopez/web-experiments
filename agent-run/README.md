# Agent run

Follow an assistant as it plans a trip. It asks before it pays for anything.

- Steps are native `details`, so they open with the keyboard and with find in page.
- Refusing is a real path. The plan carries on without the booking.
- A step that fails says why and can be tried again.
- The run is a script. Nothing is booked and no model is connected.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Click a step to see what happened, then approve or refuse |
| Touch | The same, with a finger |
| Keyboard | Tab to each step, Enter opens it |
| Screen reader | Each step is announced as it finishes, and the request takes focus |
