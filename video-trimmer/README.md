# Video trimmer

Cut a clip out of a video and save it as a new file, without uploading anything.

- Every frame of the chosen part is drawn, then compressed again with WebCodecs.
- `webm.js` puts the frames in a WebM file. It is about 100 lines, with no library.
- Saved clips have 30 frames a second and no sound.
- The sample is made from the photos credited in [shared/photos](../shared/photos).

## Input

| Input | What it does |
| --- | --- |
| Mouse | Drag either end, or the part in the middle |
| Touch | The same, with a finger |
| Keyboard | Tab to an end, then the arrow keys. Shift moves a whole second. |
| Screen reader | Both ends are sliders that say the time |
