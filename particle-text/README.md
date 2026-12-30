# Particle text

A word made of 100,000 particles. Brush through it, and every one finds its way back.

- WebGPU moves all particles at once in a compute shader, then draws them from the same memory. The main thread only sends the pointer’s place.
- Each particle is on a spring to its own spot in the word, and the springs differ a little.
- Without WebGPU the same rules run on the main processor with 30,000 particles.
- With reduced motion a new word appears at once instead of flying together.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Move through the word. Hold the button to push harder. |
| Touch | Drag a finger through the word |
| Keyboard | Tab to the word, then the arrow keys. Space pushes in place. |
| Any | Type another word below |
| Screen reader | The picture is named by its word |
