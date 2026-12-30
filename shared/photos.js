const photo = (id, title, alt, width, height) => ({
  id, title, alt, width, height,
  src: new URL(`./photos/${id}.webp`, import.meta.url).href,
});
const moon = (id, title, alt) => ({
  id, title, alt, width: 900, height: 900,
  src: new URL(`../card-to-detail/images/${id}.webp`, import.meta.url).href,
});

/** NASA photos shared by several experiments. Credits are in photos/README.md. */
export const photos = [
  photo("aurora", "Southern lights", "Green ribbons of aurora over the edge of the Earth, seen from orbit.", 1200, 792),
  photo("etna", "Etna, Sicily", "A volcano on a coastline trailing a thin plume of smoke over blue sea.", 1200, 1200),
  photo("carina", "Carina Nebula", "Orange and blue clouds of gas with dark pillars and bright stars.", 1200, 814),
  moon("titan", "Titan", "Titan in false colour, green with dark dune fields."),
  photo("dunes", "Dunes on Mars", "Rust-red dunes with sharp crests between patches of grey rock.", 1200, 750),
  photo("bahamas", "Bahamas", "Bright turquoise shallows curving around deep blue ocean.", 1200, 1200),
  photo("lena-delta", "Lena Delta, Siberia", "River channels branching like veins through purple and green land.", 1000, 667),
  photo("crab", "Crab Nebula", "A glowing blue cloud wrapped in orange and green threads.", 1200, 1200),
  moon("io", "Io", "Io, bright yellow with dark volcanic spots."),
  photo("erg-chech", "Erg Chech, Algeria", "Orange and blue bands of dunes in the desert.", 1000, 666),
  photo("horsehead", "Horsehead Nebula", "A dark red cloud shaped like a horse’s head against pale light.", 852, 610),
  photo("andromeda", "Andromeda Galaxy", "A tilted blue spiral galaxy among scattered stars.", 1200, 1200),
  photo("corona", "The Sun’s corona", "The Sun in yellow inside a dark ring, with red rays streaming outwards.", 1200, 1096),
  moon("enceladus", "Enceladus", "Enceladus, white ice crossed by pale blue cracks."),
  photo("lop-nur", "Lop Nur, China", "A pale dry lake bed with curved shorelines and bright blue ponds.", 1000, 667),
  moon("ganymede", "Ganymede", "Ganymede, brown and grey with bright craters."),
];
