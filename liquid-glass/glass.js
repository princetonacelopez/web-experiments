const SVG = "http://www.w3.org/2000/svg";

/**
 * Draws how a rounded piece of glass with a curved edge bends light.
 * Red holds the sideways shift and green the up and down shift, with 128 as none.
 */
function drawMap(width, height, radius, edge) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const px = x + 0.5 - width / 2;
      const py = y + 0.5 - height / 2;
      const qx = Math.abs(px) - (width / 2 - radius);
      const qy = Math.abs(py) - (height / 2 - radius);
      const ox = Math.max(qx, 0);
      const oy = Math.max(qy, 0);
      const corner = Math.hypot(ox, oy);
      const inside = radius - corner - Math.min(Math.max(qx, qy), 0);
      // Which way the nearest edge lies
      let nx = 0;
      let ny = 0;
      if (corner > 0) [nx, ny] = [(ox / corner) * Math.sign(px), (oy / corner) * Math.sign(py)];
      else if (qx > qy) nx = Math.sign(px);
      else ny = Math.sign(py);
      // The rim is a quarter circle. The steeper it is, the more it bends.
      const t = Math.min(1, Math.max(0, inside / edge));
      const bend = 1 - Math.sqrt(1 - (1 - t) ** 2);
      const at = (y * width + x) * 4;
      image.data[at] = 128 - nx * bend * 127;
      image.data[at + 1] = 128 - ny * bend * 127;
      image.data[at + 2] = 128;
      image.data[at + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

const make = (name, attributes) => {
  const el = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
  return el;
};
let shelf = null;

/** Adds an SVG filter to the page and returns a function that sets how far it bends. */
export function addGlass(id, { width, height, radius, edge }) {
  if (!shelf) {
    shelf = make("svg", { width: 0, height: 0, "aria-hidden": "true", style: "position:absolute" });
    document.body.append(shelf);
  }
  const box = { x: 0, y: 0, width, height };
  const filter = make("filter", { id, ...box, filterUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" });
  const bend = make("feDisplacementMap", { in: "SourceGraphic", in2: "map", xChannelSelector: "R", yChannelSelector: "G" });
  filter.append(make("feImage", { href: drawMap(width, height, radius, edge), ...box, result: "map", preserveAspectRatio: "none" }), bend);
  shelf.append(filter);
  return (pixels) => bend.setAttribute("scale", pixels * 2);
}
