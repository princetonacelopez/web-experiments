const SHAPES = {
  carton: `<path fill="COLOUR" d="M22 34h96v142H22z"/><path fill="COLOUR" d="M22 34l18-24h60l18 24z"/><path fill="#0002" d="M22 34l18-24h60l18 24z"/>`,
  can: `<path fill="COLOUR" d="M18 48h104v124c0 6-104 6-104 0z"/><path fill="#c9ccd1" d="M18 48c0-14 104-14 104 0v6H18z"/><path fill="#9da2aa" d="M26 46c0-8 88-8 88 0s-88 8-88 0z"/>`,
  bag: `<path fill="COLOUR" d="M20 14h100l-4 10c6 50 6 96 2 152H22c-4-56-4-102 2-152z"/><path fill="#0002" d="M20 14h100l-4 12H24z"/>`,
  bottle: `<path fill="COLOUR" d="M56 8h28v30c0 10 34 14 34 40v92c0 6-96 6-96 0V78c0-26 34-30 34-40z"/><path fill="INK" d="M54 4h32v16H54z"/>`,
};

/** A plain drawing of a pack with its name and its barcode. */
export function drawPack({ name, shape, colour, ink }, bars) {
  const [first, second] = name.split(" "), strips = [...bars].map((bar, i) => bar === "1" ? `M${i} 0h1v30h-1z` : "").join("");
  const top = shape === "bottle" ? 92 : 74;
  return `<svg viewBox="0 0 140 184" aria-hidden="true">${SHAPES[shape].replaceAll("COLOUR", colour).replaceAll("INK", ink)}
    <g fill="${ink}" font-family="var(--font-sans)" font-weight="700" text-anchor="middle"><text x="70" y="${top}" font-size="${Math.min(20, 132 / Math.max(first.length, second?.length ?? 0))}">${first}<tspan x="70" dy="1.05em">${second ?? ""}</tspan></text></g>
    <g class="label"><path fill="#fff" d="M29 124h82v40H29z"/><path fill="#16120f" transform="translate(35 129) scale(0.737 1)" d="${strips}"/></g></svg>`;
}
