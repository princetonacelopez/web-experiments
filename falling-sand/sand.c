// Falling sand. Built without any library:
// clang --target=wasm32 -O3 -nostdlib -Wl,--no-entry -Wl,--strip-all -o sand.wasm sand.c
#define EXPORT(name) __attribute__((export_name(#name)))
#define MOST (400 * 400)

enum { AIR, SAND, WATER, STONE, WOOD, FIRE, SEED, PLANT, SMOKE, KINDS };

static unsigned char kind[MOST], life[MOST], moved[MOST], shade[MOST];
static unsigned int pixels[MOST];
static int width, height, turn;
static unsigned int seed = 2463534242u;

static unsigned int chance(void) {
  seed ^= seed << 13;
  seed ^= seed >> 17;
  seed ^= seed << 5;
  return seed;
}

EXPORT(picture) unsigned int *picture(void) { return pixels; }
EXPORT(cells) unsigned char *cells(void) { return kind; }

EXPORT(start) void start(int w, int h) {
  width = w;
  height = h;
  for (int i = 0; i < w * h; i++) {
    kind[i] = AIR;
    life[i] = moved[i] = 0;
    shade[i] = chance() & 31;
  }
}

static void put(int i, int what) {
  kind[i] = what;
  life[i] = what == FIRE ? 40 + chance() % 50 : what == SMOKE ? 50 + chance() % 60 : what == SEED ? 30 + chance() % 50 : 0;
  shade[i] = chance() & 31;
  moved[i] = turn;
}

EXPORT(place) void place(int x, int y, int what) { put(y * width + x, what); }

EXPORT(pour) void pour(int x, int y, int radius, int what) {
  for (int dy = -radius; dy <= radius; dy++) {
    for (int dx = -radius; dx <= radius; dx++) {
      int px = x + dx, py = y + dy;
      if (dx * dx + dy * dy > radius * radius || px < 0 || py < 0 || px >= width || py >= height) continue;
      int i = py * width + px;
      // Loose things are sprinkled into empty space. Solid ones, and the eraser, cover whatever is there.
      if (what == AIR || what == STONE || what == WOOD) put(i, what);
      else if (kind[i] == AIR && chance() % (what == SEED ? 60 : 4) == 0) put(i, what);
      else if (what == FIRE && (kind[i] == WOOD || kind[i] == PLANT)) put(i, FIRE);
    }
  }
}

static void swap(int a, int b) {
  unsigned char k = kind[a], l = life[a], s = shade[a];
  kind[a] = kind[b]; life[a] = life[b]; shade[a] = shade[b];
  kind[b] = k; life[b] = l; shade[b] = s;
  moved[a] = moved[b] = turn;
}

static int at(int x, int y) { return x < 0 || y < 0 || x >= width || y >= height ? -1 : y * width + x; }

// Can the grain at i push into the cell at j? Sand sinks through water.
static int gives(int i, int j) {
  if (j < 0) return 0;
  int there = kind[j];
  if (there == AIR || there == SMOKE) return 1;
  return there == WATER && (kind[i] == SAND || kind[i] == SEED) && chance() % 3 == 0;
}

static void fall(int x, int y, int i) {
  int side = chance() & 1 ? 1 : -1, down = at(x, y + 1);
  if (gives(i, down)) { swap(i, down); return; }
  for (int k = 0; k < 2; k++, side = -side) {
    int next = at(x + side, y), under = at(x + side, y + 1);
    if (gives(i, under) && next >= 0 && kind[next] != STONE && kind[next] != WOOD) { swap(i, under); return; }
  }
  if (kind[i] != WATER) return;
  // Water runs sideways until it finds a way down
  int far = i;
  for (int step = 1; step < 6; step++) {
    int next = at(x + side * step, y);
    if (next < 0 || (kind[next] != AIR && kind[next] != SMOKE)) break;
    far = next;
    if (gives(i, at(x + side * step, y + 1))) break;
  }
  if (far != i) swap(i, far);
}

static void burn(int x, int y, int i) {
  for (int k = 0; k < 4; k++) {
    int j = at(x + (k == 0) - (k == 1), y + (k == 2) - (k == 3));
    if (j < 0) continue;
    if (kind[j] == WATER) { put(i, SMOKE); put(j, SMOKE); return; }
    if ((kind[j] == WOOD && chance() % 26 == 0) || (kind[j] == PLANT && chance() % 7 == 0) || (kind[j] == SEED && chance() % 7 == 0)) put(j, FIRE);
  }
  if (!--life[i]) { put(i, chance() % 3 ? AIR : SMOKE); return; }
  int up = at(x + (int)(chance() % 3) - 1, y - 1);
  if (up >= 0 && (kind[up] == AIR || kind[up] == SMOKE) && chance() % 3 == 0) swap(i, up);
}

// A seed that rests on sand and touches water climbs, leaving a stem behind it
static void grow(int x, int y, int i) {
  int below = at(x, y + 1);
  if (below >= 0 && (kind[below] == AIR || kind[below] == WATER || kind[below] == SMOKE)) { fall(x, y, i); return; }
  if (below < 0 || (kind[below] != SAND && kind[below] != PLANT)) return;
  if (kind[below] == SAND) {
    int wet = 0;
    for (int dy = -2; dy <= 5 && !wet; dy++) for (int dx = -6; dx <= 6; dx++) {
      int j = at(x + dx, y + dy);
      if (j >= 0 && kind[j] == WATER) { wet = 1; break; }
    }
    if (!wet) return;
  }
  if (chance() % 4) return;
  int lean = chance() % 5 == 0 ? (chance() & 1 ? 1 : -1) : 0, beside = at(x + lean, y);
  if (lean && (beside < 0 || kind[beside] != AIR)) lean = 0;
  int up = at(x + lean, y - 1);
  if (up < 0 || (kind[up] != AIR && kind[up] != WATER)) return;
  int left = life[i] - 1;
  put(i, PLANT);
  if (lean) put(beside, PLANT); // or the tip would have nothing under it, and fall
  if (left > 0) { put(up, SEED); life[up] = left; }
  else for (int dy = -3; dy <= 3; dy++) for (int dx = -3; dx <= 3; dx++) {
    // A flower where the stem ends
    int j = at(x + dx, y - 2 + dy);
    if (j >= 0 && dx * dx + dy * dy < 11 && kind[j] == AIR) { put(j, PLANT); life[j] = 1; }
  }
}

EXPORT(step) int step(void) {
  int busy = 0;
  turn = turn % 250 + 1;
  // Bottom to top, and from a different side each time so nothing drifts one way
  for (int y = height - 1; y >= 0; y--) {
    for (int n = 0; n < width; n++) {
      int x = turn & 1 ? n : width - 1 - n, i = y * width + x;
      if (moved[i] == turn) continue;
      switch (kind[i]) {
        case SAND: case WATER: fall(x, y, i); break;
        case FIRE: burn(x, y, i); break;
        case SEED: grow(x, y, i); break;
        case SMOKE: {
          if (!--life[i]) { put(i, AIR); break; }
          int up = at(x + (int)(chance() % 3) - 1, y - 1);
          if (up >= 0 && kind[up] == AIR) swap(i, up);
          break;
        }
        default: continue;
      }
      busy += moved[i] == turn || kind[i] == FIRE;
    }
  }
  return busy;
}

static unsigned int mix(int r, int g, int b, int lift) {
  r += lift; g += lift; b += lift;
  return 0xff000000u | (b < 0 ? 0 : b > 255 ? 255 : b) << 16 | (g < 0 ? 0 : g > 255 ? 255 : g) << 8 | (r < 0 ? 0 : r > 255 ? 255 : r);
}

EXPORT(paint) void paint(void) {
  for (int i = 0; i < width * height; i++) {
    int s = shade[i] - 16, l = life[i];
    unsigned int c;
    switch (kind[i]) {
      case SAND: c = mix(226, 178, 104, s); break;
      case WATER: c = mix(46, 126, 206, s / 3); break;
      case STONE: c = mix(112, 112, 122, s / 2); break;
      case WOOD: c = mix(124, 78, 48, s / 2); break;
      case FIRE: c = mix(255, 70 + l * 2, 20 + l / 2, s / 2); break;
      case SEED: c = mix(190, 220, 110, s / 2); break;
      case PLANT: c = l ? mix(240, 104, 140, s) : mix(70, 158, 78, s); break;
      case SMOKE: c = mix(24 + l / 2, 24 + l / 2, 34 + l / 2, s / 4); break;
      default: c = 0xff1a1413u;
    }
    pixels[i] = c;
  }
}
