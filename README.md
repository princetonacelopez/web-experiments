# Web experiments

Small interface experiments made with HTML, CSS, JavaScript and web APIs. No frameworks, no build step.

Live: https://princetonacelopez.github.io/web-experiments/

| Experiment | Built with |
| --- | --- |
| [Command palette](./command-palette) | `dialog`, fuzzy matching |
| [Cover flow](./cover-flow) | Scroll-driven animations |
| [Image dissolve](./image-dissolve) | WebGL |

What comes next is in [BACKLOG.md](./BACKLOG.md).

## Run it

Any static file server works:

```sh
python3 -m http.server 8200
```

## Add an experiment

Each one is a folder with its own `index.html`, `style.css`, `script.js` and `README.md`. Colours, type and the page header come from `shared/`.
