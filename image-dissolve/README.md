# Image dissolve

Drag across the picture, or pick a place below it.

- The fragment shader compares layered noise with the drag position to decide which picture each pixel shows.
- Near the moving edge, both pictures are pulled along the same noise.
- Letting go past 40%, or with a flick, finishes the change. Otherwise it goes back.
- Without WebGL, the pictures crossfade. With reduced motion, picking a place changes it at once.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Drag across the picture, or click a place |
| Touch | Drag sideways. Up and down still scrolls the page. |
| Keyboard | Tab to the places, then Left and Right |
| Screen reader | The picture is described, and its name is announced when it changes |


## Pictures

From the NASA Image and Video Library, cropped. Credit: NASA Goddard Space Flight Center.

- [Lena Delta](https://images.nasa.gov/details/GSFC_20171208_Archive_e002160)
- [Desert Patterns](https://images.nasa.gov/details/GSFC_20171208_Archive_e001945) (Erg Chech)
- [Lop Nur](https://images.nasa.gov/details/GSFC_20171208_Archive_e001892)
