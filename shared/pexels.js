const still = (id, title, alt, width, height) => ({
  id, title, alt, width, height,
  src: new URL(`./pexels/${id}.webp`, import.meta.url).href,
});
const clip = (id) => new URL(`./pexels/${id}.webm`, import.meta.url).href;

/** Stills and short clips from Pexels. Credits are in pexels/README.md. */
export const stills = [
  still("el-nido", "El Nido", "Limestone cliffs over dark blue water, seen from a boat.", 900, 1600),
  still("reef", "Coral lagoon", "A ring of pale green coral around deep blue water, from above.", 900, 1600),
  still("surf", "Open sea", "White surf breaking on deep green water, from above.", 1600, 900),
  still("sunset", "Palawan, evening", "A violet and orange sunset over a beach with hills behind it.", 900, 1600),
  still("palms", "Palms", "Tall coconut palms bending in the wind against a blue sky.", 900, 1600),
  still("jeepney", "Jeepney", "A silver jeepney passing under a concrete bridge.", 900, 1600),
  still("orchid", "Orchids", "A stem of pale lilac orchids against black.", 1600, 900),
  still("taal", "Taal", "A volcano island in a hazy blue lake, seen through leaves.", 900, 1600),
  still("rocks", "Rocky shore", "White foam washing over dark rocks, from above.", 1600, 900),
  still("market", "Tagaytay market", "A covered market street with a porter carrying a sack.", 900, 1600),
  still("dandelion", "Dandelion", "A round white dandelion head against black.", 1600, 900),
  still("daffodil", "Daffodil", "One open yellow daffodil against black.", 1600, 900),
];
export const pick = (...ids) => ids.map((id) => stills.find((item) => item.id === id));
export const clips = Object.fromEntries(["el-nido", "reef", "sunset", "palms", "jeepney", "taal"].map((id) => [id, clip(id)]));
