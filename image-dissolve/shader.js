const VERTEX = `
attribute vec2 position;
varying vec2 uv;
void main() {
  uv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}`;

const FRAGMENT = `
precision highp float;
varying vec2 uv;
uniform sampler2D from;
uniform sampler2D to;
uniform float progress;   // 0 shows "from", 1 shows "to"
uniform float direction;  // 1 travels right to left, -1 left to right

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x),
    f.y
  );
}

float layered(vec2 p) {
  float sum = 0.0;
  float amount = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += amount * noise(p);
    p = p * 2.03 + 17.7;
    amount *= 0.5;
  }
  return sum;
}

void main() {
  float grain = layered(uv * vec2(6.0, 4.0));
  float across = direction > 0.0 ? 1.0 - uv.x : uv.x;
  // Mostly noise, leaning towards the side the drag came from
  float order = grain * 0.62 + across * 0.38;
  float edge = 0.05;
  float line = mix(0.08 - edge, 0.92 + edge, progress);
  float shown = smoothstep(line + edge, line - edge, order);

  // Near the front, both pictures are pulled along the noise
  float front = 1.0 - smoothstep(0.0, 0.22, abs(order - line));
  front *= smoothstep(0.0, 0.05, progress) * smoothstep(1.0, 0.95, progress);
  vec2 pull = vec2(
    grain - 0.5,
    layered(uv * vec2(6.0, 4.0) + 40.0) - 0.5
  ) * front * 0.16;

  vec3 a = texture2D(from, uv + pull).rgb;
  vec3 b = texture2D(to, uv - pull * 0.6).rgb;
  gl_FragColor = vec4(mix(a, b, shown), 1.0);
}`;

/** Returns null when WebGL is unavailable, so the caller can crossfade. */
export function createDissolve(canvas, images) {
  const gl = canvas.getContext("webgl", {
    antialias: false,
    alpha: false,
    preserveDrawingBuffer: true,
  });
  if (!gl) return null;

  const program = gl.createProgram();
  for (
    const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ]
  ) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);

  // One triangle that covers the whole canvas
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  const position = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const textures = images.map((image) => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (
      const [name, value] of [
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      ]
    ) gl.texParameteri(gl.TEXTURE_2D, name, value);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    return texture;
  });

  const uniform = (name) => gl.getUniformLocation(program, name);
  const locations = {
    from: uniform("from"),
    to: uniform("to"),
    progress: uniform("progress"),
    direction: uniform("direction"),
  };
  gl.uniform1i(locations.from, 0);
  gl.uniform1i(locations.to, 1);

  return {
    draw(from, to, progress, direction) {
      const scale = Math.min(devicePixelRatio, 2);
      const width = Math.min(1600, Math.round(canvas.clientWidth * scale));
      const height = Math.round(width / 1.5);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, textures[from]);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, textures[to]);
      gl.uniform1f(locations.progress, progress);
      gl.uniform1f(locations.direction, direction);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
