# Push message

Write a notification, then send it from here or from a terminal.

- Permission is asked for when you press Send, never on arrival.
- There is no server. The page makes its own sending key and encrypts the message, then hands you a `curl` command that delivers it.
- The key is stored so that it can’t be read out, and removing the address makes old commands useless.
- Treat the command like a password until then. Anyone who has it can deliver that one message for 12 hours.
- Pressing a notification brings the page back and tells it which button was used.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Fill in the form and press Send |
| Touch | The same, and on iPhone only from the Home Screen |
| Keyboard | Tab through the form, Enter sends |
| Screen reader | Results are announced, and the preview is labelled as one |
