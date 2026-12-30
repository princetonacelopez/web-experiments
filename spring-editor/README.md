# Spring editor

Shape a spring, feel it by throwing the puck, then copy it as a CSS easing.

- The curve is the exact solution for a damped spring, so there is no simulation loop.
- It is sampled, then points that sit on a straight line are dropped. What is left becomes `linear()` stops.
- The puck runs on the same `linear()` easing that you copy.
- With reduced motion, the puck moves at once and the graph still shows the spring.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Drag and let go of the puck, or click the track. Drag the sliders. |
| Touch | The same, with a finger |
| Keyboard | Enter or Space on the puck sends it across. Arrow keys adjust a slider. |
| Screen reader | Labelled sliders. Copying is announced. |
