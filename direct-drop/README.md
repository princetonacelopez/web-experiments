# Direct drop

Send a file straight from one browser to another, with no server between.

- Both boxes hold their own `RTCPeerConnection`, so files really travel over WebRTC.
- Large files are cut into pieces and wait when the channel is full.
- To link a second device, swap two codes. With no server to help, both must be on the same network.
- Linking two separate devices hasn't been tried yet, only two windows on one computer.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Drop a file on either box, or click Send a photo |
| Touch | Tap Send a photo, or Choose a file |
| Keyboard | Tab to each button |
| Screen reader | Each finished file is announced |
