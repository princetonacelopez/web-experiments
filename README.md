# Web experiments

Small interface experiments made with HTML, CSS, JavaScript and web APIs. No frameworks, no build step.

Live: https://princetonacelopez.github.io/web-experiments/

| Experiment | Built with |
| --- | --- |
| [Command palette](./command-palette) | `dialog`, fuzzy matching |
| [Cover flow](./cover-flow) | Scroll-driven animations |
| [Image dissolve](./image-dissolve) | WebGL |
| [Rich select](./rich-select) | Customizable `select` |
| [Stacked toasts](./stacked-toasts) | Popover, Pointer Events |
| [Card to detail](./card-to-detail) | View Transitions |
| [Spring editor](./spring-editor) | `linear()` easing, Web Animations |
| [Drag to reorder](./drag-to-reorder) | Pointer Events, `moveBefore()` |
| [Glass lens](./glass-lens) | SVG displacement filter |
| [Step sequencer](./step-sequencer) | Web Audio |
| [Focus timer](./focus-timer) | Document Picture-in-Picture |
| [Summariser](./summariser) | Summarizer API |

What comes next is in [BACKLOG.md](./BACKLOG.md).

## Run it

Any static file server works:

```sh
python3 -m http.server 8200
```

## Add an experiment

Each one is a folder with its own `index.html`, `style.css`, `script.js` and `README.md`. Colours, type and the page header come from `shared/`.

Every experiment has to work with whatever someone is using.

- **Mouse:** hovering may reveal or preview, but nothing depends on it.
- **Wheel and trackpad:** the page still scrolls. Take over the wheel only over the experiment itself, and let go at either end.
- **Touch:** everything works with one finger. Targets are at least 40 px where space allows, and scrolling is never blocked by accident.
- **Dragging:** always has another way, such as buttons or a slider.
- **Keyboard:** everything can be reached and used, focus is visible, and Escape gets out.
- **Screen reader:** native elements first, then ARIA. Changes are announced without moving focus.
- **Reduced motion:** no sliding, zooming or bouncing.
- **Older browsers:** newer features are checked first, with a working fallback.

List the inputs in the Controls panel in the page header and in the experiment's README, then try each one before publishing.
