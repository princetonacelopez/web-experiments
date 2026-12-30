# Step sequencer

Draw a drum pattern and play it. Every sound is made in the browser, with no audio files.

- Notes are scheduled about a tenth of a second ahead on the audio clock, so a busy page does not make the beat drift.
- The lights read the same clock, so they match what you hear.
- Drums are oscillators and filtered noise, shaped by gain envelopes. See `sounds.js`.
- The grid has one tab stop, and arrow keys move inside it.
- It folds to two rows of eight on narrow screens.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Click a step, or drag to paint several. Click a sound’s name to hear it. |
| Touch | Tap a step, or drag sideways to paint |
| Keyboard | Arrow keys move around the grid, Enter or Space switches a step. P plays and stops. |
| Screen reader | A grid. Each step reads its sound, number and whether it is on. |
