const $ = (id) => document.getElementById(id);
const canvas = $("canvas");
const brush = $("brush");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

/* How much red, green and blue each ink soaks up */
const INKS = {
  blue: [2.6, 1.15, 0.25],
  red: [0.25, 2.1, 2.2],
  green: [2.3, 0.55, 1.5],
  black: [2, 2, 1.9],
};
let ink = INKS.blue;

const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
const canFloat = gl?.getExtension("EXT_color_buffer_float") || gl?.getExtension("EXT_color_buffer_half_float");
if (gl && canFloat) start();
else {
  $("none").hidden = false;
  $("bar").hidden = true;
}

function start() {
  const VERTEX = `#version 300 es
  in vec2 p; out vec2 uv;
  void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;
  const HEAD = `#version 300 es
  precision highp float; in vec2 uv; out vec4 o; uniform vec2 px;`;
  const make = (body) => {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, HEAD + body]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, "p");
    gl.linkProgram(program);
    const at = {};
    return { program, at: (name) => (at[name] ??= gl.getUniformLocation(program, name)) };
  };

  // Stable fluids: move the water along itself, then remove what would squash it
  const advect = make(`uniform sampler2D what, flow; uniform float dt, fade;
    void main() { o = texture(what, uv - dt * texture(flow, uv).xy * px) / (1.0 + fade * dt); }`);
  const splat = make(`uniform sampler2D what; uniform vec2 at; uniform vec3 add; uniform float size, ratio;
    void main() { vec2 d = uv - at; d.x *= ratio; o = vec4(texture(what, uv).xyz + add * exp(-dot(d, d) / size), 1.0); }`);
  const curl = make(`uniform sampler2D flow;
    void main() { float l = texture(flow, uv - vec2(px.x, 0)).y, r = texture(flow, uv + vec2(px.x, 0)).y;
      float b = texture(flow, uv - vec2(0, px.y)).x, t = texture(flow, uv + vec2(0, px.y)).x;
      o = vec4(0.5 * (r - l - t + b), 0, 0, 1); }`);
  const swirl = make(`uniform sampler2D flow, spin; uniform float amount, dt;
    void main() { float l = texture(spin, uv - vec2(px.x, 0)).x, r = texture(spin, uv + vec2(px.x, 0)).x;
      float b = texture(spin, uv - vec2(0, px.y)).x, t = texture(spin, uv + vec2(0, px.y)).x, c = texture(spin, uv).x;
      vec2 f = 0.5 * vec2(abs(t) - abs(b), abs(r) - abs(l)); f = f / (length(f) + 0.0001) * amount * c * vec2(1, -1);
      o = vec4(clamp(texture(flow, uv).xy + f * dt, -900.0, 900.0), 0, 1); }`);
  const spread = make(`uniform sampler2D flow;
    void main() { vec2 c = texture(flow, uv).xy;
      float l = uv.x < px.x ? -c.x : texture(flow, uv - vec2(px.x, 0)).x, r = uv.x > 1.0 - px.x ? -c.x : texture(flow, uv + vec2(px.x, 0)).x;
      float b = uv.y < px.y ? -c.y : texture(flow, uv - vec2(0, px.y)).y, t = uv.y > 1.0 - px.y ? -c.y : texture(flow, uv + vec2(0, px.y)).y;
      o = vec4(0.5 * (r - l + t - b), 0, 0, 1); }`);
  const press = make(`uniform sampler2D pressure, gap;
    void main() { float l = texture(pressure, uv - vec2(px.x, 0)).x, r = texture(pressure, uv + vec2(px.x, 0)).x;
      float b = texture(pressure, uv - vec2(0, px.y)).x, t = texture(pressure, uv + vec2(0, px.y)).x;
      o = vec4((l + r + b + t - texture(gap, uv).x) * 0.25, 0, 0, 1); }`);
  const correct = make(`uniform sampler2D pressure, flow;
    void main() { float l = texture(pressure, uv - vec2(px.x, 0)).x, r = texture(pressure, uv + vec2(px.x, 0)).x;
      float b = texture(pressure, uv - vec2(0, px.y)).x, t = texture(pressure, uv + vec2(0, px.y)).x;
      o = vec4(texture(flow, uv).xy - 0.5 * vec2(r - l, t - b), 0, 1); }`);
  // Ink takes light away from the paper, the way real ink does
  const show = make(`uniform sampler2D what;
    void main() { vec3 c = max(texture(what, uv).xyz, 0.0); o = vec4(vec3(0.957, 0.945, 0.918) * exp(-c), 1); }`);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const target = (w, h) => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const [k, v] of [["MIN_FILTER", "LINEAR"], ["MAG_FILTER", "LINEAR"], ["WRAP_S", "CLAMP_TO_EDGE"], ["WRAP_T", "CLAMP_TO_EDGE"]]) {
      gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}`], gl[v]);
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { texture, frame, w, h };
  };
  const pair = (w, h) => ({ now: target(w, h), next: target(w, h) });
  let flow, dye, pressure, gap, spin, ratio;

  function run(pass, to, inputs) {
    gl.useProgram(pass.program);
    let unit = 0;
    for (const [name, value] of Object.entries(inputs)) {
      if (value.texture) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, value.texture);
        gl.uniform1i(pass.at(name), unit);
        unit += 1;
      } else if (Array.isArray(value)) gl[`uniform${value.length}fv`](pass.at(name), value);
      else gl.uniform1f(pass.at(name), value);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.frame ?? null);
    gl.viewport(0, 0, to?.w ?? canvas.width, to?.h ?? canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const step = (pass, both, inputs) => {
    run(pass, both.next, inputs);
    [both.now, both.next] = [both.next, both.now];
  };

  function setSize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    const dpr = Math.min(2, devicePixelRatio);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ratio = w / h;
    const sized = (short) => ratio > 1 ? [Math.round(short * ratio), short] : [short, Math.round(short / ratio)];
    flow = pair(...sized(144));
    pressure = pair(...sized(144));
    gap = target(...sized(144));
    spin = target(...sized(144));
    dye = pair(...sized(640));
    greet();
  }

  /** Put some ink in at (x, y), from 0 to 1, pushed by (vx, vy). */
  function pour(x, y, vx, vy, amount = 1, size = 0.0011) {
    if (!flow) return;
    const at = [x, 1 - y];
    step(splat, flow, { what: flow.now, at, add: [vx, -vy, 0], size: size * 1.6, ratio });
    step(splat, dye, { what: dye.now, at, add: ink.map((n) => n * 0.42 * amount), size, ratio });
    wake();
  }
  function greet() {
    const before = ink;
    [["blue", 0.3, 0.55, 520, -200], ["red", 0.7, 0.45, -520, 160], ["blue", 0.42, 0.7, 200, -420]].forEach(([name, x, y, vx, vy]) => {
      ink = INKS[name];
      pour(x, y, vx, vy, 4, 0.006);
    });
    ink = before;
  }

  let frame = 0;
  let last = 0;
  let quietAt = 0;
  // Keep going for a while after the last push, then rest and use no power
  function wake() {
    quietAt = performance.now() + (reduced.matches ? 900 : 14_000);
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function tick(now) {
    const dt = Math.min(1 / 30, Math.max(0.001, (now - last) / 1000));
    last = now;
    const px = [1 / flow.now.w, 1 / flow.now.h];
    run(curl, spin, { flow: flow.now, px });
    step(swirl, flow, { flow: flow.now, spin, px, amount: 14, dt });
    run(spread, gap, { flow: flow.now, px });
    for (let i = 0; i < 18; i += 1) step(press, pressure, { pressure: pressure.now, gap, px });
    step(correct, flow, { pressure: pressure.now, flow: flow.now, px });
    step(advect, flow, { what: flow.now, flow: flow.now, px, dt, fade: reduced.matches ? 4 : 0.35 });
    step(advect, dye, { what: dye.now, flow: flow.now, px, dt, fade: 0.03 });
    run(show, null, { what: dye.now });
    frame = now < quietAt ? requestAnimationFrame(tick) : 0;
  }

  /* Stir with a mouse just by moving, or with any number of fingers */
  const seen = new Map();
  canvas.addEventListener("pointermove", (event) => {
    const box = canvas.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    const was = seen.get(event.pointerId);
    seen.set(event.pointerId, { x, y });
    if (!was) return;
    const dx = (x - was.x) * box.width;
    const dy = (y - was.y) * box.height;
    if (!dx && !dy) return;
    // Fill the way between two events, so a quick stroke is not a row of dots
    const steps = Math.min(8, Math.ceil(Math.hypot(dx, dy) / 14));
    for (let i = 1; i <= steps; i += 1) {
      pour(was.x + (x - was.x) * i / steps, was.y + (y - was.y) * i / steps, dx * 9 / steps, dy * 9 / steps, (event.buttons ? 1.4 : 0.55) / Math.sqrt(steps));
    }
  });
  canvas.addEventListener("pointerdown", (event) => {
    const box = canvas.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    seen.set(event.pointerId, { x, y });
    canvas.setPointerCapture(event.pointerId);
    pour(x, y, 0, 0, 3, 0.002);
  });
  for (const type of ["pointerup", "pointercancel", "pointerleave"]) {
    canvas.addEventListener(type, (event) => seen.delete(event.pointerId));
  }

  /* From the keyboard, the arrow keys move a visible brush */
  const spot = { x: 0.5, y: 0.5 };
  const placeBrush = () => {
    brush.hidden = !canvas.matches(":focus-visible");
    brush.style.transform = `translate(${spot.x * canvas.clientWidth}px, ${spot.y * canvas.clientHeight}px)`;
  };
  canvas.addEventListener("focus", placeBrush);
  canvas.addEventListener("blur", () => (brush.hidden = true));
  canvas.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (by) {
      spot.x = Math.max(0.03, Math.min(0.97, spot.x + by[0] * 0.03));
      spot.y = Math.max(0.03, Math.min(0.97, spot.y + by[1] * 0.03 * ratio));
      pour(spot.x, spot.y, by[0] * 260, by[1] * 260, 1);
    } else if (event.key === " " || event.key === "Enter") pour(spot.x, spot.y, 0, 0, 4, 0.004);
    else return;
    event.preventDefault();
    placeBrush();
  });

  $("inks").addEventListener("change", (event) => (ink = INKS[event.target.value]));
  $("clear").addEventListener("click", () => {
    for (const both of [flow, dye, pressure]) {
      for (const { frame: buffer } of [both.now, both.next]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
    }
    wake();
  });
  let timer = 0;
  let width = 0;
  new ResizeObserver(() => {
    if (width && width === canvas.clientWidth) return;
    clearTimeout(timer);
    if (width) timer = setTimeout(setSize, 200);
    else setSize();
    width = canvas.clientWidth;
  }).observe(canvas);
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    $("none").hidden = false;
  });
}
