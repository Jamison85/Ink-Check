const vertexSource = `
attribute vec2 position;
varying vec2 uv;

void main() {
  uv = vec2(position.x * 0.5 + 0.5, 0.5 - position.y * 0.5);
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const fragmentSource = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D master;
uniform sampler2D atmosphere;
uniform float time;
uniform vec4 artworkBox;
varying vec2 uv;
const float TAU = 6.2831853;
const vec3 backdrop = vec3(0.02745, 0.02353, 0.03529);

float oval(vec2 point, vec2 center, vec2 radius) {
  return 1.0 - smoothstep(0.63, 1.0, length((point - center) / radius));
}

float band(float value, float low, float high, float feather) {
  return smoothstep(low - feather, low, value) * (1.0 - smoothstep(high, high + feather, value));
}

float freePigment(vec2 p) {
  // Sample only outside the fixed lettering bands and the engraved footer.
  if (p.y < 0.372 || p.y > 1.0) return 1.0;
  float name = band(p.x, 0.030, 0.972, 0.018) * band(p.y, 0.389, 0.602, 0.017);
  float byline = band(p.x, 0.252, 0.746, 0.020) * band(p.y, 0.548, 0.642, 0.017);
  float motto = band(p.x, 0.113, 0.895, 0.018) * band(p.y, 0.815, 0.907, 0.013);
  float footer = max(
    band(p.x, 0.218, 0.784, 0.012) * band(p.y, 0.900, 0.949, 0.008),
    oval(p, vec2(0.500, 0.939), vec2(0.062, 0.066))
  );
  return 1.0 - max(max(name, byline), max(motto, footer));
}

vec3 inkRegions(vec2 p) {
  // These regions follow the actual ink around the machine, wordmarks and rose.
  float upper = 1.0 - smoothstep(0.365, 0.430, p.y);
  float lower = smoothstep(0.600, 0.715, p.y);
  float footer = smoothstep(0.905, 0.955, p.y);
  float left = 1.0 - smoothstep(0.265, 0.352, p.x);
  float right = smoothstep(0.706, 0.808, p.x);
  float teal = upper * left + lower * (1.0 - smoothstep(0.185, 0.274, p.x));
  float violet = (upper + lower) * max(left, right) + footer * 0.92;
  float emberRim = smoothstep(0.765, 0.857, p.x) * upper
    + smoothstep(0.793, 0.960, p.x) * lower;
  float ember = emberRim + oval(p, vec2(0.675, 1.0), vec2(0.294, 0.091));
  return clamp(vec3(teal, violet, ember), 0.0, 1.0);
}

vec3 pigment(vec3 c) {
  float teal = smoothstep(0.038, 0.24, max(c.g, c.b) - c.r)
    * smoothstep(0.03, 0.17, c.b - c.r);
  float violet = smoothstep(0.038, 0.23, min(c.r, c.b) - c.g)
    * smoothstep(-0.09, 0.14, c.b - c.r * 0.63);
  float ember = smoothstep(0.06, 0.31, c.r - max(c.g, c.b))
    * smoothstep(-0.095, 0.085, c.g - c.b * 0.71);
  return vec3(teal, violet, ember);
}

vec3 artwork(vec2 p) {
  vec2 edge = min(p, 1.0 - p);
  return texture2D(master, clamp(p, 0.0, 1.0)).rgb * smoothstep(-0.002, 0.004, min(edge.x, edge.y));
}

vec2 eddy(vec2 p, vec2 center, float clock, float size) {
  vec2 offset = p - center;
  float radius = length(offset);
  vec2 tangent = vec2(-offset.y, offset.x);
  float falloff = exp(-radius * 5.9);
  return tangent * falloff * (sin(radius * 17.5 - clock) + 0.55 * cos(radius * 33.0 + clock * 0.74)) * size;
}

vec2 drift(vec2 p, vec2 center, vec2 outward, float clock, float strength) {
  // A travelling warp folds smaller eddies into the large curl as the plume expands.
  vec2 fine = vec2(
    sin(p.y * 39.0 - p.x * 13.0 + clock * 1.13),
    cos(p.x * 37.0 + p.y * 18.0 - clock * 0.86)
  ) * 0.010;
  vec2 broad = vec2(
    sin(p.y * 15.7 + clock + fine.y * 55.0),
    cos(p.x * 16.3 - clock * 0.79 + fine.x * 60.0)
  ) * 0.031;
  vec2 curling = eddy(p + broad, center, clock, 0.84);
  float surge = 0.56 + 0.44 * sin(clock + p.y * 5.5 - p.x * 3.0);
  return p + (fine + broad + curling - outward * surge) * strength;
}

float beat(float t, float center, float width) {
  float offset = (t - center) / width;
  return exp(-offset * offset);
}

vec3 projectedInk(vec2 p, vec2 origin, vec2 center, vec2 radius, vec3 channels, float phase) {
  // Magnify a colored part of the master for a slower, more distant layer.
  float falloff = oval(p, origin, radius);
  if (falloff <= 0.0) return vec3(0.0);
  vec2 local = p - origin;
  vec2 q = center + mat2(0.37, -0.15, 0.19, 0.34) * local;
  q += 0.029 * vec2(sin(phase + local.y * 9.0), cos(phase * 0.7 + local.x * 10.0));
  q += eddy(q, center, phase, 0.46);
  vec3 ink = artwork(q);
  vec3 regions = inkRegions(q);
  // Keep the distant layer confined to pigment beyond the engraved rim.
  regions.b *= smoothstep(0.811, 0.886, q.x);
  float amount = dot(pigment(ink) * regions, channels) * freePigment(q);
  return ink * amount * falloff;
}

vec3 surround(vec2 p, float t, float pressure, float signature) {
  vec3 distant = vec3(0.0);
  if (p.x < 0.98 && p.y < 0.61) {
    vec2 origin = vec2(0.07 - 0.14 * pressure, -0.22 - 0.12 * pressure);
    distant += projectedInk(p, origin, vec2(0.139, 0.164), vec2(0.90, 0.82),
      vec3(0.93, 0.34, 0.0), 0.72 + t * 2.01);
  }
  if (p.x > 0.08 && p.y < 0.97) {
    vec2 origin = vec2(0.96 + 0.09 * pressure, 0.13 - 0.15 * pressure);
    distant += projectedInk(p, origin, vec2(0.902, 0.267), vec2(0.87, 0.83),
      vec3(0.0, 0.60, 0.96), 2.8 - t * 1.81);
  }
  if (p.y > 0.40) {
    vec2 origin = vec2(0.81 + 0.12 * pressure, 1.09 + 0.09 * pressure);
    distant += projectedInk(p, origin, vec2(0.827, 0.779), vec2(0.88, 0.69),
      vec3(0.18, 1.0, 0.0), 4.35 + t * 1.57);
  }
  float depth = 1.0 - 0.75 * oval(p, vec2(0.50, 0.50), vec2(0.61, 0.61));
  return distant * depth * (0.47 + pressure * 0.48) * mix(1.0, 0.28, signature);
}

float inkPressure(float t) {
  return beat(t, 0.93, 0.84) * 0.74 + beat(t, 2.24, 0.60) * 0.92;
}

#ifdef ATMOSPHERE_PASS
void main() {
  vec2 scene = (uv - artworkBox.xy) / artworkBox.zw;
  gl_FragColor = vec4(surround(scene, time, inkPressure(time), smoothstep(5.27, 5.81, time)), 1.0);
}
#else
float gold(vec3 c) {
  float warm = smoothstep(0.06, 0.28, c.r - c.b);
  float whiteHot = smoothstep(0.68, 0.92, min(c.r, c.g));
  return max(warm, whiteHot) * smoothstep(0.20, 0.66, c.g)
    * smoothstep(-0.025, 0.12, c.g - c.b);
}

float ringWave(vec2 p, vec2 center, float radius, float progress) {
  vec2 d = p - center;
  float guide = 1.0 - smoothstep(0.012, 0.050, abs(length(d) - radius));
  if (guide <= 0.0) return 0.0;
  float cycle = fract(atan(d.y, d.x) / TAU - progress);
  float trail = smoothstep(0.72, 0.994, cycle);
  float leadingEdge = 1.0 - smoothstep(0.004, 0.023, min(cycle, 1.0 - cycle));
  return guide * (trail * 0.65 + leadingEdge * 0.36);
}

float geometryLight(vec2 p, float t, float intersections) {
  // The paths guide the travelling light. Gold from the master supplies the linework.
  float rim = ringWave(p, vec2(0.500, 0.346), 0.334, t * 0.26 + 0.13);
  float left = ringWave(p, vec2(0.397, 0.272), 0.119, -t * 0.27 - 0.15);
  float high = ringWave(p, vec2(0.500, 0.230), 0.117, t * 0.30 + 0.52);
  float right = ringWave(p, vec2(0.603, 0.274), 0.124, t * 0.31 + 0.30);
  float bottom = ringWave(p, vec2(0.500, 0.942), 0.045, -t * 0.38 + 0.10);
  float wave = 0.5 + 0.5 * sin(t * 3.9 - length((p - vec2(0.50, 0.113)) * vec2(1.1, 1.0)) * 22.0);
  float crossing = intersections * wave * wave;
  return 0.18 + 0.22 * wave + 0.64 * crossing + 0.67 * max(rim, max(left, max(high, max(right, bottom))));
}

vec3 illuminate(vec3 color, vec3 light, float strength) {
  return color + (1.0 - color) * light * clamp(strength, 0.0, 0.87);
}

float reflection(vec2 p, vec2 center) {
  vec2 d = (p - center) * vec2(0.87, 1.11);
  float r = dot(d, d);
  if (r > 0.029) return 0.0;
  return 0.42 * exp(-r * 260.0) + 0.58 * exp(-r * 1900.0);
}

float ignition(vec2 p, float t) {
  // Reflection centers coincide with points already lit on the gold engraving.
  float moon = reflection(p, vec2(0.498, 0.108)) * (0.28 * beat(t, 0.18, 0.27) + beat(t, 1.79, 0.23));
  float rim = reflection(p, vec2(0.224, 0.161)) * beat(t, 0.63, 0.35)
    + reflection(p, vec2(0.775, 0.162)) * beat(t, 1.17, 0.35);
  float petals = reflection(p, vec2(0.405, 0.174)) * beat(t, 1.98, 0.24)
    + reflection(p, vec2(0.657, 0.179)) * beat(t, 2.10, 0.26)
    + reflection(p, vec2(0.356, 0.339)) * beat(t, 2.24, 0.30)
    + reflection(p, vec2(0.715, 0.411)) * beat(t, 2.41, 0.31);
  float footer = reflection(p, vec2(0.50, 0.978)) * beat(t, 5.36, 0.42);
  return moon * 0.58 + rim * 0.58 + petals * 0.57 + footer * 0.49;
}

void main() {
  float t = time;
  vec2 scene = (uv - artworkBox.xy) / artworkBox.zw;
  float pullback = smoothstep(0.48, 3.14, t);
  float signature = smoothstep(5.27, 5.81, t);
  float pressure = inkPressure(t);
  float magnification = mix(1.31, 1.0, pullback);
  vec2 aim = mix(vec2(0.51, 0.364), vec2(0.50), pullback);
  vec2 p = (scene - 0.5) / magnification + aim;
  vec3 surroundings = texture2D(atmosphere, vec2(uv.x, 1.0 - uv.y)).rgb;
  if (max(abs(p.x - 0.5), abs(p.y - 0.5)) > 0.68) {
    gl_FragColor = vec4(max(surroundings, backdrop), 1.0);
    return;
  }
  vec3 source = artwork(p);
  float force = mix(1.13 + 0.58 * pressure, 0.27, signature);
  float changing = mix(0.90, 0.38, signature);

  vec3 region = inkRegions(p) * freePigment(p);
  vec3 moved = vec3(0.0);
  if (region.r > 0.001) {
    vec2 center = vec2(0.16, mix(0.17, 0.785, step(0.58, p.y)));
    vec2 sampleAt = drift(p, center, vec2(-0.053, -0.037), t * 3.45 + 0.80, force);
    vec3 ink = artwork(sampleAt);
    moved = max(moved, ink * pigment(ink).r * region.r * freePigment(sampleAt));
  }
  if (region.g > 0.001) {
    vec2 center = vec2(mix(0.156, 0.83, step(0.50, p.x)), mix(0.254, 0.843, step(0.60, p.y)));
    vec2 sampleAt = drift(p, center, vec2(0.035, -0.044), -t * 2.61 + 1.88, force * 1.21);
    vec3 ink = artwork(sampleAt);
    moved = max(moved, ink * pigment(ink).g * region.g * freePigment(sampleAt));
  }
  if (region.b > 0.001) {
    vec2 center = vec2(0.88, mix(0.286, 0.893, step(0.59, p.y)));
    vec2 sampleAt = drift(p, center, vec2(0.061, -0.025), t * 4.05 + 1.26, force * 1.12);
    vec3 ink = artwork(sampleAt);
    moved = max(moved, ink * pigment(ink).b * region.b * freePigment(sampleAt));
  }

  vec3 originalInk = pigment(source) * region;
  float pigmentWeight = max(originalInk.r, max(originalInk.g, originalInk.b));
  float moon = max(
    oval(p, vec2(0.500, 0.063), vec2(0.064, 0.057)),
    max(max(
      oval(p, vec2(0.385, 0.087), vec2(0.051, 0.050)),
      oval(p, vec2(0.613, 0.087), vec2(0.051, 0.050))
    ), max(
      oval(p, vec2(0.326, 0.123), vec2(0.050, 0.054)),
      oval(p, vec2(0.674, 0.123), vec2(0.050, 0.054))
    ))
  );
  float machine = max(
    oval(p, vec2(0.535, 0.272), vec2(0.151, 0.181)),
    oval(p, vec2(0.499, 0.421), vec2(0.047, 0.138))
  );
  float sacred = max(
    band(p.x, 0.167, 0.833, 0.022) * (1.0 - smoothstep(0.404, 0.438, p.y))
      * (1.0 - max(machine, moon)) * (1.0 - pigmentWeight),
    oval(p, vec2(0.500, 0.942), vec2(0.069, 0.059))
  );
  float lettering = max(
    band(p.y, 0.412, 0.628, 0.050) * band(p.x, 0.045, 0.954, 0.060),
    band(p.y, 0.831, 0.899, 0.025) * band(p.x, 0.132, 0.868, 0.050)
  ) * (1.0 - sacred);

  float revealAt = 0.30 * p.x + 0.24 * p.y;
  float revealed = smoothstep(1.63 + revealAt, 2.89 + revealAt, t);
  float lightIn = mix(0.21 + pressure * 0.09, 1.0, revealed);
  lightIn = max(lightIn, moon * mix(0.83, 1.0, revealed));
  lightIn = max(lightIn, sacred * mix(0.76, 1.0, revealed));
  lightIn = max(lightIn, machine * mix(0.68, 1.0, revealed));
  vec3 color = source * max(lightIn, pigmentWeight * 0.72);
  color *= 1.0 - pigmentWeight * changing * 0.97;
  color = max(color, moved * mix(1.09 + pressure * 0.23, 0.60, signature));

  if (p.y < 0.445 || p.y > 0.882) {
    float goldLine = gold(source) * sacred;
    if (goldLine > 0.01) {
      float intersections = smoothstep(0.64, 0.94, source.g);
      float energy = geometryLight(p, t, intersections) * mix(1.16 + pressure * 0.36, 0.65, signature);
      color = illuminate(color, vec3(1.00, 0.68, 0.30), energy * goldLine);
    }
  }

  float moonWave = 0.42 + 0.28 * cos(t * 2.44 - p.x * 21.0);
  color = illuminate(color, vec3(1.0, 0.82, 0.44), moon * gold(source) * moonWave * 0.64);

  float position = p.x * 0.93 + p.y * 0.34;
  float sweep = 1.0 - smoothstep(0.013, 0.145, abs(position - (t - 1.77) * 0.88 + 0.01));
  float glint = 1.0 - smoothstep(0.008, 0.091, abs(position - (t - 5.73) * 0.71 + 0.04));
  float metal = max(lettering, machine * 0.92) * gold(source);
  color = illuminate(color, vec3(1.0, 0.79, 0.42), metal * (sweep + glint * 0.34));
  if (p.y < 0.54 || p.y > 0.86) {
    color = illuminate(color, vec3(1.0, 0.58, 0.22), ignition(p, t));
  }

  gl_FragColor = vec4(max(max(color, surroundings), backdrop), 1.0);
}
#endif
`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(message);
  }
  return shader;
}

function link(gl, vertex, source) {
  const fragment = compile(gl, gl.FRAGMENT_SHADER, source);
  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.bindAttribLocation(program, 0, 'position');
  gl.linkProgram(program);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const message = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(message);
  }
  return {
    program,
    clock: gl.getUniformLocation(program, 'time'),
    artworkBox: gl.getUniformLocation(program, 'artworkBox'),
  };
}

function createTexture(gl, unit) {
  const texture = gl.createTexture();
  gl.activeTexture(unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
}

export function createIntroArt(canvas, image) {
  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
    powerPreference: 'low-power',
  });
  if (!gl) return null;

  const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
  const artwork = link(gl, vertex, fragmentSource);
  const distant = link(gl, vertex, '#define ATMOSPHERE_PASS\n' + fragmentSource);
  gl.deleteShader(vertex);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  createTexture(gl, gl.TEXTURE0);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  const sky = createTexture(gl, gl.TEXTURE1);
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sky, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.useProgram(artwork.program);
  gl.uniform1i(gl.getUniformLocation(artwork.program, 'atmosphere'), 1);

  let skyWidth = 0;
  let skyHeight = 0;

  return {
    resize(scale = 1) {
      const bounds = canvas.getBoundingClientRect();
      const art = image.getBoundingClientRect();
      const density = Math.min(
        devicePixelRatio || 1,
        1.25,
        Math.sqrt(425000 / Math.max(1, bounds.width * bounds.height)),
      );
      const width = Math.max(1, Math.round(bounds.width * density * scale));
      const height = Math.max(1, Math.round(bounds.height * density * scale));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      // Distant ink can render softer while the lettering uses the full drawing buffer.
      const nextSkyWidth = Math.max(1, Math.round(width * 0.49));
      const nextSkyHeight = Math.max(1, Math.round(height * 0.49));
      if (nextSkyWidth !== skyWidth || nextSkyHeight !== skyHeight) {
        skyWidth = nextSkyWidth;
        skyHeight = nextSkyHeight;
        gl.activeTexture(gl.TEXTURE1);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          skyWidth,
          skyHeight,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          null,
        );
      }
      for (const pass of [artwork, distant]) {
        gl.useProgram(pass.program);
        gl.uniform4f(
          pass.artworkBox,
          (art.left - bounds.left) / bounds.width,
          (art.top - bounds.top) / bounds.height,
          art.width / bounds.width,
          art.height / bounds.height,
        );
      }
    },
    draw(seconds) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.viewport(0, 0, skyWidth, skyHeight);
      gl.useProgram(distant.program);
      gl.uniform1f(distant.clock, seconds);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(artwork.program);
      gl.uniform1f(artwork.clock, seconds);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
