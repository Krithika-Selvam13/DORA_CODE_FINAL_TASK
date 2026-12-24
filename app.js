/*!
 * ChaosCanvas-2 — deterministic client-side UI/UX stress, polish & accessibility studio
 * Zero backend · zero API keys · all pixel analysis runs in the browser.
 *
 * Sections:
 *   colour math · demo screenshot · state · analysis · render · panels · tools & viewport
 *   canvas interaction · pins · code auditor · tokens & report · uploads · command palette
 *   Magic Rings / Metallic Paint ports · Split Text · landing scroll scenes · views (Overview / Studio, hash-routed) · boot
 */
{
/* Magic Rings — ported to vanilla JS from React Bits (github.com/DavidHDev/react-bits).
 * Copyright (c) 2026 David Haz. MIT + Commons Clause License Condition v1.0 — see THIRD_PARTY_NOTICES.md. */
const MagicRings = (() => {
const MAX_RINGS = 12;
const MAX_BURSTS = 3;
const SLOTS = MAX_RINGS + MAX_BURSTS;

const SEGMENTS = 128;

const FULLSCREEN = `
const vec2 corners[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() {
  gl_Position = vec4(corners[gl_VertexID], 0.0, 1.0);
}`;

const STRIP = `
layout(location = 0) in vec2 aSegment;
uniform mat3 uForward;
uniform vec2 uResolution;
uniform float uUnit;
uniform vec2 uCenter;
uniform vec4 uShape[SLOTS];
uniform vec4 uFrame[SLOTS];
uniform float uReach;
uniform float uSplit;
flat out int vSlot;
out vec2 vPlane;
void main() {
  vec4 shape = uShape[gl_InstanceID];
  vec2 origin = uCenter + uFrame[gl_InstanceID].xy;
  float angle = aSegment.x * 6.2831853;
  vec2 direction = vec2(cos(angle), sin(angle));
  vec3 inner = uForward * vec3(origin + direction * shape.x, 1.0);
  vec3 outer = uForward * vec3(origin + direction * (shape.x + 0.01), 1.0);
  float pixels = length(outer.xy / outer.z - inner.xy / inner.z) * 100.0 * uUnit;
  float band = uReach / max(pixels, 1e-3) + uSplit * shape.x;
  vec2 plane = origin + direction * max(shape.x + aSegment.y * band, 0.0);
  vec3 screen = uForward * vec3(plane, 1.0);
  gl_Position = vec4(screen.xy * (2.0 * uUnit / uResolution), 0.0, screen.z);
  vPlane = plane;
  vSlot = gl_InstanceID;
}`;

const COMMON = `
uniform vec2 uResolution;
uniform vec2 uScale;
uniform float uUnit;
uniform mat3 uInverse;
uniform vec2 uCenter;
uniform int uCount;
uniform vec4 uShape[SLOTS];
uniform vec4 uFrame[SLOTS];
uniform vec4 uTint[SLOTS];
uniform vec4 uHover;
uniform vec2 uBounds;
uniform float uSplit;
uniform float uOpacity;

out vec4 fragColor;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float angleOf(vec2 v) {
  vec2 a = abs(v);
  float t = min(a.x, a.y) / max(max(a.x, a.y), 1e-6);
  float r = t * (0.5 + 0.1738 * (1.0 - t));
  return a.y > a.x ? 1.0 - r : r;
}

float nearness(vec2 plane) {
  vec2 offset = plane - uHover.xy;
  return uHover.z * exp(-dot(offset, offset) * uHover.w);
}

vec3 prismOf(vec3 tint) {
  return mix(tint, vec3(dot(tint, vec3(0.3333))), 0.65) * 0.85;
}

vec4 toneMap(vec3 light) {
  float peak = max(max(light.r, light.g), light.b);
  if (peak <= 0.0) return vec4(0.0);
  float level = 1.0 - exp(-peak);
  vec3 color = mix(light * (level / peak), vec3(level), smoothstep(1.4, 3.6, peak) * 0.4);
  return vec4(color, level);
}
`;

const GLOW = `
uniform vec4 uHalo;
uniform vec3 uRange;

float haloOf(float d) {
  float fall = exp(-d * uHalo.y);
  float tight = fall * fall;
  tight *= tight;
  float window = clamp(1.0 - (d - uRange.x) * uRange.y, 0.0, 1.0);
  return (uHalo.z * tight + uHalo.w * fall) * window * window;
}

void main() {
  vec3 projected = uInverse * vec3((gl_FragCoord.xy * uScale - 0.5 * uResolution) / uUnit, 1.0);
  vec2 plane = projected.xy / projected.z;
  vec2 base = plane - uCenter;
  float reach = length(base);
  if (projected.z <= 0.0 || reach < uBounds.x || reach > uBounds.y) {
    fragColor = vec4(0.0);
    return;
  }
  float boost = 1.0 + 1.6 * nearness(plane);
  float limit = uRange.z + uSplit;
  vec3 light = vec3(0.0);
  float alpha = 0.0;

  for (int i = 0; i < SLOTS; i++) {
    if (i >= uCount) break;
    vec4 shape = uShape[i];
    vec4 frame = uFrame[i];
    vec2 w = base - frame.xy;
    float len = length(w);
    float d = abs(len - shape.x);
    if (d > limit) continue;
    float a = angleOf(vec2(dot(w, frame.zw), frame.z * w.y - frame.w * w.x));
    if (a > shape.w) continue;
    float energy = shape.y * max(exp(-shape.z * a * a * a) - 0.002, 0.0) * boost;
    vec3 tint = uTint[i].rgb;
#ifdef PRISM
    float offset = uSplit * shape.x;
    vec3 halo = vec3(haloOf(abs(len - shape.x - offset)), haloOf(d), haloOf(abs(len - shape.x + offset)));
#else
    vec3 halo = vec3(haloOf(d));
#endif
#ifdef LIGHT
    float layer = clamp(energy * dot(halo, vec3(0.3333)), 0.0, 1.0);
    light = tint * layer + light * (1.0 - layer);
    alpha = layer + alpha * (1.0 - layer);
#else
#ifdef PRISM
    tint = prismOf(tint);
#endif
    light += tint * energy * halo;
#endif
  }
#ifdef LIGHT
  fragColor = vec4(light, alpha);
#elif defined(PACKED)
  fragColor = vec4(1.0 - exp(-light), 1.0);
#else
  fragColor = vec4(light, 1.0);
#endif
}`;

const COMPOSE = `
uniform sampler2D uGlow;
uniform float uGrain;
uniform float uTime;

void main() {
  vec4 glow = texture(uGlow, gl_FragCoord.xy / uResolution);
  float grain = 1.0;
  if (uGrain > 0.0) grain += uGrain * (hash(gl_FragCoord.xy + fract(uTime * 7.31) * 413.0) - 0.5) * 1.8;
  float dither = (hash(gl_FragCoord.xy) - 0.5) / 255.0;
#ifdef LIGHT
  float alpha = clamp(glow.a * grain, 0.0, 1.0);
  if (alpha <= 0.0) {
    fragColor = vec4(0.0);
    return;
  }
  vec3 ink = glow.rgb * grain;
  alpha = clamp(alpha + dither, 0.0, 1.0);
  fragColor = vec4(min(ink, vec3(alpha)), alpha) * uOpacity;
#else
#ifdef PACKED
  vec3 light = -log(1.0 - min(glow.rgb, vec3(0.9995))) * grain;
#else
  vec3 light = glow.rgb * grain;
#endif
  vec4 color = toneMap(light);
  if (color.a <= 0.0) {
    fragColor = vec4(0.0);
    return;
  }
  float alpha = clamp(color.a + dither, 0.0, 1.0);
  fragColor = vec4(min(color.rgb, vec3(alpha)), alpha) * uOpacity;
#endif
}`;

const LINE = `
flat in int vSlot;
in vec2 vPlane;
uniform float uWidth;

float coverage(float pixels, float halfWidth) {
  return clamp(max(halfWidth, 0.5) - pixels + 0.5, 0.0, 1.0) * min(halfWidth * 2.0, 1.0);
}

void main() {
  vec4 shape = uShape[vSlot];
  vec4 frame = uFrame[vSlot];
  vec4 tint = uTint[vSlot];
  vec2 w = vPlane - uCenter - frame.xy;
  float len = length(w);
  float stretch = 1.0 / max(length(vec2(dFdx(len), dFdy(len))), 1e-6);
  float a = angleOf(vec2(dot(w, frame.zw), frame.z * w.y - frame.w * w.x));
  float near = nearness(vPlane);
  float energy = shape.y * max(exp(-shape.z * a * a * a) - 0.002, 0.0) * (1.0 + 1.6 * near) * step(a, shape.w);
  float halfWidth = uWidth * (1.0 + 0.45 * near) * max(1.0 - a, 0.5) * tint.w;
  float pixels = abs(len - shape.x) * stretch;
#ifdef PRISM
  float offset = uSplit * shape.x;
  vec3 core = vec3(
    coverage(abs(len - shape.x - offset) * stretch, halfWidth),
    coverage(pixels, halfWidth),
    coverage(abs(len - shape.x + offset) * stretch, halfWidth)
  );
#else
  vec3 core = vec3(coverage(pixels, halfWidth));
#endif
#ifdef LIGHT
  float hot = core.g * clamp(1.0 - pixels / max(halfWidth * 0.35, 0.3), 0.0, 1.0);
  float layer = energy * max(max(core.r, core.g), core.b);
  if (layer <= 0.0) discard;
#ifdef PRISM
  vec3 color = clamp(1.0 - (1.0 - tint.rgb) * core * 1.4, 0.0, 1.0);
#else
  vec3 color = tint.rgb;
#endif
  color = mix(color, vec3(1.0), hot * 0.7);
  fragColor = vec4(color * layer, layer) * uOpacity;
#else
#ifdef PRISM
  vec4 color = toneMap(prismOf(tint.rgb) * energy * core * 1.7);
#else
  vec4 color = toneMap(tint.rgb * energy * core * 1.7);
#endif
  if (color.a <= 0.0) discard;
  fragColor = color * uOpacity;
#endif
}`;

const shaderSource = (body, flags) =>
  [
    '#version 300 es',
    'precision highp float;',
    `#define SLOTS ${SLOTS}`,
    ...flags.map(flag => `#define ${flag}`),
    body
  ].join('\n');

const FRAGMENTS = { glow: GLOW, compose: COMPOSE, line: LINE };
const PASSES = ['glow', 'compose', 'line'];

const MOTIONS = ['pulse', 'ripple', 'breathe'];
const CYCLE = 3.45;
const STAGGER = 0.5;
const DEPTH = 2.6;
const BURST_LIFE = 1.1;
const BURST_SPEED = 0.9;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const smoothstep = (from, to, value) => {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};

const pulseLife = t => Math.min(smoothstep(0, 0.7, t), 1 - smoothstep(0.5, 3.25, t));

const toLinear = channel => (channel <= 0.04045 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4));

const parseColor = value => {
  const text = String(value || '').trim();
  const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text);
  if (hex) {
    const full = hex[1].length === 3 ? hex[1].replace(/./g, digit => digit + digit) : hex[1];
    return [0, 2, 4].map(index => parseInt(full.slice(index, index + 2), 16) / 255);
  }
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(text);
  if (rgb) return [rgb[1], rgb[2], rgb[3]].map(channel => clamp(parseFloat(channel) / 255, 0, 1));
  if (typeof document !== 'undefined') {
    const context = document.createElement('canvas').getContext('2d');
    if (context) {
      context.fillStyle = '#000000';
      context.fillStyle = text;
      const normal = String(context.fillStyle);
      if (normal !== '#000000' || /^(#0{3}|#0{6}|black)$/i.test(text)) return parseColor(normal);
    }
  }
  return [0.66, 0.33, 0.97];
};

const compile = (gl, type, source) => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
};

const link = (gl, vertexSource, fragmentSource) => {
  const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = vertex && fragment ? gl.createProgram() : null;
  if (!vertex || !fragment || !program) {
    if (vertex) gl.deleteShader(vertex);
    if (fragment) gl.deleteShader(fragment);
    return null;
  }
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  return { program, vertex, fragment };
};

const resolve = (gl, job) => {
  const { program, vertex, fragment } = job;
  const linked = gl.getProgramParameter(program, gl.LINK_STATUS);
  if (!linked && !gl.isContextLost()) {
    const broken = [vertex, fragment].filter(shader => !gl.getShaderParameter(shader, gl.COMPILE_STATUS));
    if (broken.length) broken.forEach(shader => console.error(gl.getShaderInfoLog(shader)));
    else console.error(gl.getProgramInfoLog(program));
  }
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!linked) {
    gl.deleteProgram(program);
    return null;
  }
  const uniforms = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let index = 0; index < count; index++) {
    const info = gl.getActiveUniform(program, index);
    if (info) uniforms[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(program, info.name);
  }
  return { program, uniforms };
};

const invert = m => {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h;
  const B = f * g - d * i;
  const C = d * h - e * g;
  const det = a * A + b * B + c * C;
  return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map(
    value => value / det
  );
};

const planeFor = (tiltX, tiltY) => {
  const ax = (tiltX * Math.PI) / 180;
  const ay = (tiltY * Math.PI) / 180;
  const cx = Math.cos(ax);
  const sx = Math.sin(ax);
  const cy = Math.cos(ay);
  const sy = Math.sin(ay);
  const forward = [cy, sy * sx, 0, 0, cx, 0, (sy * cx) / DEPTH, -sx / DEPTH, 1];
  return { forward, inverse: invert(forward) };
};

const project = (m, x, y) => {
  const w = m[6] * x + m[7] * y + m[8];
  return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w, w];
};

function MagicRings(container, {
  color = '#A855F7',
  colorTwo = '#6366F1',
  ringCount = 6,
  motion = 'pulse',
  speed = 1,
  lineThickness = 2,
  glow = 1,
  baseRadius = 0.35,
  radiusStep = 0.1,
  expansion = 0.1,
  taper = 1.5,
  rotation = 0,
  spin = 0,
  tilt = 0,
  dispersion = 0,
  grain = 0,
  opacity = 1,
  followMouse = false,
  mouseInfluence = 0.2,
  hoverScale = 1.2,
  hoverIntensity = 1,
  parallax = 0.05,
  clickBurst = true,
  intro = true,
  theme = 'dark',
  maxDevicePixelRatio = 2,
} = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'magic-rings__canvas';
  canvas.setAttribute('aria-hidden', 'true');
  container.classList.add('magic-rings');
  container.appendChild(canvas);
  const light = theme === 'light';
  const first = parseColor(color);
  const second = parseColor(colorTwo);
  const settings = {
    color: light ? first : first.map(toLinear),
    colorTwo: light ? second : second.map(toLinear),
    ringCount: clamp(Math.round(ringCount), 1, MAX_RINGS),
    motion: MOTIONS.includes(motion) ? motion : 'pulse',
    speed: Math.max(0, speed),
    lineThickness: Math.max(0.25, lineThickness),
    glow: clamp(glow, 0, 3),
    baseRadius: Math.max(0.01, baseRadius),
    radiusStep: Math.max(0, radiusStep),
    expansion,
    taper: Math.max(0.5, taper),
    rotation: (rotation * Math.PI) / 180,
    spin,
    tilt: clamp(tilt, -80, 80),
    dispersion: clamp(dispersion, 0, 1),
    grain: clamp(grain, 0, 1),
    opacity: clamp(opacity, 0, 1),
    followMouse,
    mouseInfluence,
    hoverScale: Math.max(0.5, hoverScale),
    hoverIntensity: Math.max(0, hoverIntensity),
    parallax,
    clickBurst,
    intro,
    light,
    maxRatio: clamp(maxDevicePixelRatio, 0.5, 3)
  };
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'default'
    });
    if (!gl) return null;
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    const variants = new Map();
    const linked = variant =>
      !parallel ||
      variant.jobs.every(job => !job || gl.getProgramParameter(job.program, parallel.COMPLETION_STATUS_KHR));
    const settle = variant => {
      variant.programs = variant.jobs.map(job => job && resolve(gl, job));
      variant.jobs = [];
      variant.pending = false;
    };
    const variantFor = flags => {
      const key = flags.join(',');
      let variant = variants.get(key);
      if (!variant) {
        const jobs = PASSES.map(name =>
          link(
            gl,
            shaderSource(name === 'line' ? STRIP : FULLSCREEN, flags),
            shaderSource(`${COMMON}${FRAGMENTS[name]}`, flags)
          )
        );
        variant = { jobs, programs: [], pending: true };
        variants.set(key, variant);
        if (!parallel) settle(variant);
      }
      return variant;
    };
    if (!parallel && variantFor([]).programs.includes(null)) return null;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const vao = gl.createVertexArray();
    const stripVao = gl.createVertexArray();
    const stripBuffer = gl.createBuffer();
    const strip = new Float32Array((SEGMENTS + 1) * 4);
    for (let index = 0; index <= SEGMENTS; index++) {
      strip.set([index / SEGMENTS, -1, index / SEGMENTS, 1], index * 4);
    }
    gl.bindVertexArray(stripVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, stripBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, strip, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    const glowTexture = gl.createTexture();
    const glowBuffer = gl.createFramebuffer();
    const glowSize = { width: 0, height: 0 };
    let floatGlow = Boolean(gl.getExtension('EXT_color_buffer_float'));
    const shape = new Float32Array(SLOTS * 4);
    const frameData = new Float32Array(SLOTS * 4);
    const tints = new Float32Array(SLOTS * 4);
    const size = { width: 1, height: 1, ratio: 1, unit: 1 };
    const pointer = { x: 0, y: 0, inside: false, touch: false };
    const spring = { x: 0, y: 0, vx: 0, vy: 0, hover: 0, hoverVelocity: 0 };
    const bursts = [];
    let introLive = settings.intro && settings.speed > 0 && !reduced && true;
    let time = introLive ? 0 : 1.6;
    let clock = 0;
    let raf = 0;
    let last = 0;
    let visible = true;
    let pageVisible = document.visibilityState !== 'hidden';
    let lost = false;
    let stage = null;
    let look = settings;

    const select = poll => {
      const s = settings;
      const flags = [];
      if (s.light) flags.push('LIGHT');
      if (s.dispersion > 0) flags.push('PRISM');
      if (!floatGlow) flags.push('PACKED');
      const next = variantFor(flags);
      if (poll && next.pending && linked(next)) settle(next);
      if (!next.pending) {
        stage = next;
        look = s;
      }
      return next.pending;
    };

    const resize = () => {
      const s = settings;
      const rect = container.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, s.maxRatio);
      const width = Math.max(1, Math.round(rect.width * ratio));
      const height = Math.max(1, Math.round(rect.height * ratio));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      Object.assign(size, { width, height, ratio, unit: Math.max(1, Math.min(width, height)) });
      const glowWidth = Math.max(1, Math.ceil(width / 2));
      const glowHeight = Math.max(1, Math.ceil(height / 2));
      if (glowSize.width === glowWidth && glowSize.height === glowHeight) return;
      Object.assign(glowSize, { width: glowWidth, height: glowHeight });
      const allocate = useFloat => {
        gl.bindTexture(gl.TEXTURE_2D, glowTexture);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          useFloat ? gl.RGBA16F : gl.RGBA8,
          glowWidth,
          glowHeight,
          0,
          gl.RGBA,
          useFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,
          null
        );
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.bindFramebuffer(gl.FRAMEBUFFER, glowBuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, glowTexture, 0);
        const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        return complete;
      };
      if (!allocate(floatGlow)) {
        floatGlow = false;
        allocate(false);
      }
    };

    const ringState = (s, index, count) => {
      const mix = count > 1 ? index / (count - 1) : 0;
      if (s.motion === 'ripple') {
        const span = count * s.radiusStep + s.expansion;
        const period = CYCLE * Math.max(1, count) * 0.32;
        const phase = time / period + index / count;
        const progress = phase - Math.floor(phase);
        const born = time - progress * period >= -1e-4 || !introLive;
        const life = born ? smoothstep(0, 0.12, progress) * (1 - smoothstep(0.62, 1, progress)) : 0;
        const position = progress * Math.max(1, count - 1);
        return { radius: s.baseRadius + progress * span, life, virtual: position, mix: progress, opening: 1 };
      }
      if (s.motion === 'breathe') {
        const wave = Math.sin((time / 4) * Math.PI * 2 - index * 0.55);
        const rise = introLive ? smoothstep(index * 0.12, index * 0.12 + 0.9, time) : 1;
        return {
          radius: s.baseRadius + index * s.radiusStep + s.expansion * 0.5 * (1 + wave),
          life: (0.78 + 0.22 * wave) * rise,
          virtual: index,
          mix,
          opening: 1
        };
      }
      const local = time - index * STAGGER;
      const t = ((local % CYCLE) + CYCLE) % CYCLE;
      const life = introLive && local < 0 ? 0 : pulseLife(t);
      return {
        radius: s.baseRadius + index * s.radiusStep + (1 - Math.pow(1 - t / CYCLE, 2)) * s.expansion,
        life,
        virtual: index,
        mix,
        opening: introLive && local < CYCLE ? smoothstep(0, 0.9, local) : 1
      };
    };

    const render = () => {
      if (!stage) return;
      const s = look;
      const count = s.ringCount;
      const hover = spring.hover;
      const still = reduced ? 0 : 1;
      const scale = 1 + (s.hoverScale - 1) * hover * still;
      const mouseX = spring.x * still;
      const mouseY = spring.y * still;
      const leanX = s.tilt - mouseY * s.parallax * 260;
      const leanY = mouseX * s.parallax * 260;
      const view = planeFor(leanX, leanY);
      const center = s.followMouse ? [mouseX * s.mouseInfluence, mouseY * s.mouseInfluence] : [0, 0];
      const spinBase = s.spin * time * 0.6;

      let slots = 0;
      let lowest = Infinity;
      let highest = 0;
      let shiftMax = 0;
      const place = (radius, life, cut, angle, shiftX, shiftY, mix, width) => {
        if (life <= 0.002) return;
        const gain = 10 * radius * cut * cut * cut;
        shape.set([radius, life, gain, gain > 6.2 ? Math.cbrt(6.2 / gain) : 2], slots * 4);
        frameData.set([shiftX, shiftY, Math.cos(angle), Math.sin(angle)], slots * 4);
        tints.set(
          [
            s.color[0] + (s.colorTwo[0] - s.color[0]) * mix,
            s.color[1] + (s.colorTwo[1] - s.color[1]) * mix,
            s.color[2] + (s.colorTwo[2] - s.color[2]) * mix,
            width
          ],
          slots * 4
        );
        lowest = Math.min(lowest, radius);
        highest = Math.max(highest, radius);
        shiftMax = Math.max(shiftMax, Math.hypot(shiftX, shiftY));
        slots++;
      };

      for (let index = 0; index < count; index++) {
        const state = ringState(s, index, count);
        let radius = state.radius * scale;
        let life = state.life;
        for (const burst of bursts) {
          const age = clock - burst.start;
          const wave = (burst.radius + age * BURST_SPEED) * scale;
          const fade = Math.pow(Math.max(0, 1 - age / BURST_LIFE), 1.5);
          const gap = (wave - radius) / 0.08;
          radius += 0.04 * Math.exp(-gap * gap) * fade;
          life = Math.min(1.6, life + 0.9 * Math.exp(-gap * gap * 1.6) * fade);
        }
        const cut = Math.pow(s.taper, state.virtual) / Math.max(0.08, state.opening);
        const angle = s.rotation + spinBase * (index % 2 ? -1 : 1) * (1 + index * 0.15);
        place(radius, life, cut, angle, index * s.parallax * mouseX, index * s.parallax * mouseY, state.mix, 1);
      }
      for (const burst of bursts) {
        const age = clock - burst.start;
        const fade = Math.pow(Math.max(0, 1 - age / BURST_LIFE), 1.5);
        const radius = (burst.radius + age * BURST_SPEED) * scale;
        place(radius, 1.5 * fade, 0.85, s.rotation, 0, 0, clamp(age / BURST_LIFE, 0, 1), 1.15);
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!slots) return;

      const [glowProgram, composeProgram, lineProgram] = stage.programs;
      if (!glowProgram || !composeProgram || !lineProgram) return;

      const glowScale = (s.light ? 0.3 : 1) * (1 - s.dispersion * 0.45);
      const outer = 0.012 + 0.033 * s.glow;
      const innerAmount = 0.5 * Math.min(1, s.glow) * glowScale;
      const outerAmount = 0.9 * s.glow * glowScale;
      const range = outer * 4.5 + 0.008;
      const split = s.dispersion * 0.03;
      const margin = range + split * highest + shiftMax + 0.01;
      const width = s.lineThickness * size.ratio;
      const reach = width * (1 + 0.45 * s.hoverIntensity) * 1.15 + 1.5;
      const cursor = project(view.inverse, pointer.x, pointer.y);

      const shared = program => {
        const u = program.uniforms;
        gl.useProgram(program.program);
        gl.uniform2f(u.uResolution, canvas.width, canvas.height);
        gl.uniform1f(u.uUnit, size.unit);
        gl.uniform2f(u.uCenter, center[0], center[1]);
        gl.uniform1i(u.uCount, slots);
        gl.uniform4fv(u.uShape, shape);
        gl.uniform4fv(u.uFrame, frameData);
        gl.uniform4fv(u.uTint, tints);
        gl.uniform4f(u.uHover, cursor[0] - center[0], cursor[1] - center[1], hover * s.hoverIntensity, 1 / 0.03);
        gl.uniform1f(u.uSplit, split);
        gl.uniform1f(u.uOpacity, s.opacity);
        return u;
      };

      gl.bindVertexArray(vao);
      gl.bindFramebuffer(gl.FRAMEBUFFER, glowBuffer);
      gl.viewport(0, 0, glowSize.width, glowSize.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const glowUniforms = shared(glowProgram);
      gl.uniform2f(glowUniforms.uScale, canvas.width / glowSize.width, canvas.height / glowSize.height);
      gl.uniformMatrix3fv(glowUniforms.uInverse, true, view.inverse);
      gl.uniform2f(glowUniforms.uBounds, Math.max(0, lowest - margin), highest + margin);
      gl.uniform4f(glowUniforms.uHalo, 0, 1 / outer, innerAmount, outerAmount);
      gl.uniform3f(glowUniforms.uRange, range * 0.45, 1 / (range * 0.55), range);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      const composeUniforms = shared(composeProgram);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, glowTexture);
      gl.uniform1i(composeUniforms.uGlow, 0);
      gl.uniform1f(composeUniforms.uGrain, s.grain);
      gl.uniform1f(composeUniforms.uTime, clock);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      const lineUniforms = shared(lineProgram);
      gl.uniformMatrix3fv(lineUniforms.uForward, true, view.forward);
      gl.uniform1f(lineUniforms.uReach, reach);
      gl.uniform1f(lineUniforms.uWidth, width);
      gl.enable(gl.BLEND);
      if (s.light) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      else gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(stripVao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEGMENTS + 1) * 2, slots);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
    };

    const frame = now => {
      raf = 0;
      if (lost) return;
      const waiting = select(true);
      if (!stage) {
        last = Math.max(last, now);
        if (visible && pageVisible) raf = requestAnimationFrame(frame);
        return;
      }
      const s = settings;
      const dt = clamp((now - last) / 1000 || 0, 0, 0.05);
      last = Math.max(last, now);
      clock += dt;
      if (!reduced) time += dt * s.speed;

      const targetX = pointer.inside ? pointer.x / Math.max(1e-6, size.width / size.unit) : 0;
      const targetY = pointer.inside ? pointer.y / Math.max(1e-6, size.height / size.unit) : 0;
      const stiffness = 70;
      const damping = 2 * Math.sqrt(stiffness) * 0.9;
      const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / steps;
      for (let step = 0; step < steps; step++) {
        spring.vx += (stiffness * (targetX - spring.x) - damping * spring.vx) * h;
        spring.vy += (stiffness * (targetY - spring.y) - damping * spring.vy) * h;
        spring.x += spring.vx * h;
        spring.y += spring.vy * h;
        const hoverTarget = pointer.inside ? 1 : 0;
        spring.hoverVelocity += (40 * (hoverTarget - spring.hover) - 2 * Math.sqrt(40) * spring.hoverVelocity) * h;
        spring.hover += spring.hoverVelocity * h;
      }

      for (let index = bursts.length - 1; index >= 0; index--) {
        if (clock - bursts[index].start > BURST_LIFE) bursts.splice(index, 1);
      }
      if (introLive && time > (s.ringCount + 2) * STAGGER + CYCLE) introLive = false;

      render();

      const settling =
        Math.abs(spring.vx) + Math.abs(spring.vy) + Math.abs(spring.hoverVelocity) > 1e-4 ||
        Math.abs((pointer.inside ? 1 : 0) - spring.hover) > 1e-3;
      const busy = (s.speed > 0 && !reduced) || settling || bursts.length > 0 || introLive || waiting;
      if (busy && visible && pageVisible) raf = requestAnimationFrame(frame);
    };

    const wake = () => {
      if (raf || lost || !visible || !pageVisible) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const refresh = () => {
      resize();
      select(false);
      render();
      wake();
    };

    const locate = event => {
      const rect = container.getBoundingClientRect();
      const inside =
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom;
      const unit = Math.max(1, Math.min(rect.width, rect.height));
      return {
        x: (event.clientX - rect.left - rect.width / 2) / unit,
        y: (rect.top + rect.height / 2 - event.clientY) / unit,
        inside
      };
    };

    const onPointerMove = event => {
      if (event.pointerType === 'touch' && !pointer.touch) return;
      const spot = locate(event);
      pointer.x = spot.x;
      pointer.y = spot.y;
      pointer.inside = spot.inside;
      wake();
    };

    const onPointerDown = event => {
      const spot = locate(event);
      if (!spot.inside) return;
      pointer.x = spot.x;
      pointer.y = spot.y;
      pointer.inside = true;
      pointer.touch = event.pointerType === 'touch';
      const s = settings;
      if (s.clickBurst && !reduced) {
        bursts.push({ start: clock, radius: Math.max(0.04, s.baseRadius * 0.45) });
        if (bursts.length > MAX_BURSTS) bursts.shift();
      }
      wake();
    };

    const onPointerUp = event => {
      if (event.pointerType !== 'touch') return;
      pointer.touch = false;
      pointer.inside = false;
      wake();
    };

    const onLeave = () => {
      pointer.inside = false;
      wake();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);

    const onLost = event => {
      event.preventDefault();
      lost = true;
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const onRestored = () => {};
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);

    const resizeObserver = new ResizeObserver(refresh);
    resizeObserver.observe(container);

    const intersection = new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      wake();
    });
    intersection.observe(container);

    const onVisibility = () => {
      pageVisible = document.visibilityState !== 'hidden';
      wake();
    };
    document.addEventListener('visibilitychange', onVisibility);

    resize();
    select(false);
    wake();

  return { refresh };
}
return MagicRings;
})();

/* Metallic Paint — ported to vanilla JS from React Bits (github.com/DavidHDev/react-bits), adapted from Paper's Liquid Metal shader.
 * Copyright (c) 2026 David Haz. MIT + Commons Clause License Condition v1.0 — see THIRD_PARTY_NOTICES.md.
 * Change: the small-canvas blur threshold is lowered so a nav-sized logo stays crisp. */
const MetallicPaint = (() => {
const WORKING_SIZE = 512;
const MAX_SIDE = 2048;
const MAX_PIXELS = 2560 * 1600 * 2;
const STRIP_PIXELS = 1 << 18;
const RELAX_BUDGET = 1 << 21;

const VERTEX = `#version 300 es
layout(location = 0) in vec2 a_position;
uniform vec2 u_resolution;
uniform float u_imageAspect;
uniform float u_scale;
uniform float u_rotation;
out vec2 v_imageUV;

void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
  vec2 uv = a_position * 0.5;
  float r = u_rotation * 3.14159265358979323846 / 180.0;
  mat2 turn = mat2(cos(r), sin(r), -sin(r), cos(r));
  vec2 imageBox;
  imageBox.x = min(u_resolution.x / u_imageAspect, u_resolution.y) * u_imageAspect;
  imageBox.y = imageBox.x / u_imageAspect;
  v_imageUV = uv * (u_resolution / imageBox) / u_scale;
  v_imageUV.x *= u_imageAspect;
  v_imageUV = turn * v_imageUV;
  v_imageUV.x /= u_imageAspect;
  v_imageUV += 0.5;
  v_imageUV.y = 1.0 - v_imageUV.y;
}`;

const FRAGMENT = `#version 300 es
precision highp float;

uniform sampler2D u_image;
uniform vec2 u_resolution;
uniform float u_time;
uniform vec4 u_colorBack;
uniform vec4 u_colorTint;
uniform float u_softness;
uniform float u_repetition;
uniform float u_shiftRed;
uniform float u_shiftBlue;
uniform float u_distortion;
uniform float u_contour;
uniform float u_angle;
uniform vec2 u_tilt;
uniform float u_reveal;
uniform float u_light;

in vec2 v_imageUV;

out vec4 fragColor;

#define PI 3.14159265358979323846

vec2 rotate(vec2 uv, float th) {
  return mat2(cos(th), sin(th), -sin(th), cos(th)) * uv;
}

vec3 permute(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }

float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

float getColorChanges(float c1, float c2, float stripe, vec3 w, float blur, float bump, float tint) {
  float ch = mix(c2, c1, smoothstep(0.0, 2.0 * blur, stripe));
  float border = w[0];
  ch = mix(ch, c2, smoothstep(border, border + 2.0 * blur, stripe));
  bump = smoothstep(0.2, 0.8, bump);
  border = w[0] + 0.4 * (1.0 - bump) * w[1];
  ch = mix(ch, c1, smoothstep(border, border + 2.0 * blur, stripe));
  border = w[0] + 0.5 * (1.0 - bump) * w[1];
  ch = mix(ch, c2, smoothstep(border, border + 2.0 * blur, stripe));
  border = w[0] + w[1];
  ch = mix(ch, c1, smoothstep(border, border + 2.0 * blur, stripe));
  float gradientT = (stripe - w[0] - w[1]) / w[2];
  float gradient = mix(c1, c2, smoothstep(0.0, 1.0, gradientT));
  ch = mix(ch, gradient, smoothstep(border, border + 0.5 * blur, stripe));
  ch = mix(ch, 1.0 - min(1.0, (1.0 - ch) / max(tint, 0.0001)), u_colorTint.a);
  return ch;
}

float getImgFrame(vec2 uv, float th) {
  float frame = 1.0;
  frame *= smoothstep(0.0, th, uv.y);
  frame *= 1.0 - smoothstep(1.0 - th, 1.0, uv.y);
  frame *= smoothstep(0.0, th, uv.x);
  frame *= 1.0 - smoothstep(1.0 - th, 1.0, uv.x);
  return frame;
}

float blurEdge3x3(sampler2D tex, vec2 uv, vec2 dudx, vec2 dudy, float radius, float centerSample) {
  vec2 texel = 1.0 / vec2(textureSize(tex, 0));
  vec2 r = radius * texel;
  float sum = 4.0 * centerSample;
  sum += 2.0 * textureGrad(tex, uv + vec2(0.0, -r.y), dudx, dudy).r;
  sum += 2.0 * textureGrad(tex, uv + vec2(0.0, r.y), dudx, dudy).r;
  sum += 2.0 * textureGrad(tex, uv + vec2(-r.x, 0.0), dudx, dudy).r;
  sum += 2.0 * textureGrad(tex, uv + vec2(r.x, 0.0), dudx, dudy).r;
  sum += textureGrad(tex, uv + vec2(-r.x, -r.y), dudx, dudy).r;
  sum += textureGrad(tex, uv + vec2(r.x, -r.y), dudx, dudy).r;
  sum += textureGrad(tex, uv + vec2(-r.x, r.y), dudx, dudy).r;
  sum += textureGrad(tex, uv + vec2(r.x, r.y), dudx, dudy).r;
  return sum / 16.0;
}

void main() {
  const float firstFrameOffset = 2.8;
  float t = 0.3 * (u_time + firstFrameOffset);

  vec2 uv = v_imageUV;
  vec2 dudx = dFdx(v_imageUV);
  vec2 dudy = dFdy(v_imageUV);
  vec4 img = textureGrad(u_image, uv, dudx, dudy);

  float cycleWidth = u_repetition;

  vec2 rotatedUV = uv - vec2(0.5);
  float angle = (-u_angle + 70.0) * PI / 180.0;
  float cosA = cos(angle);
  float sinA = sin(angle);
  rotatedUV = vec2(rotatedUV.x * cosA - rotatedUV.y * sinA, rotatedUV.x * sinA + rotatedUV.y * cosA) + vec2(0.5);

  float edge = blurEdge3x3(u_image, uv, dudx, dudy, 6.0, img.r);
  edge = pow(edge, 1.6);
  edge *= smoothstep(0.0, 0.4, u_contour);

  float opacity = img.g * getImgFrame(v_imageUV, 0.0);
  float depth = img.r;

  float diagBLtoTR = rotatedUV.x - rotatedUV.y;
  float diagTLtoBR = rotatedUV.x + rotatedUV.y;

  vec3 color1 = mix(vec3(0.98, 0.98, 1.0), vec3(0.9, 0.9, 0.93), u_light);
  vec3 color2 = vec3(0.1, 0.1, 0.1 + 0.1 * smoothstep(0.7, 1.3, diagTLtoBR));

  vec2 gradUV = uv - 0.5 - u_tilt * vec2(0.18, -0.12);
  float dist = length(gradUV + vec2(0.0, 0.2 * diagBLtoTR));
  gradUV = rotate(gradUV, (0.25 - 0.2 * diagBLtoTR) * PI);
  float direction = gradUV.x;

  float bump = pow(1.8 * dist, 1.2);
  bump = 1.0 - bump;
  bump *= pow(uv.y, 0.3);

  float thinStrip1 = 0.12 / cycleWidth * (1.0 - 0.4 * bump);
  float thinStrip2 = 0.07 / cycleWidth * (1.0 + 0.4 * bump);
  float wideStrip = 1.0 - thinStrip1 - thinStrip2;

  float noise = snoise(uv - t);
  edge += (1.0 - edge) * u_distortion * noise;

  direction += diagBLtoTR;
  direction -= 2.0 * noise * diagBLtoTR * (smoothstep(0.0, 1.0, edge) * (1.0 - smoothstep(0.0, 1.0, edge)));
  direction *= mix(1.0, 1.0 - edge, smoothstep(0.5, 1.0, u_contour));
  direction -= 1.7 * edge * smoothstep(0.5, 1.0, u_contour);
  direction += 0.2 * pow(u_contour, 4.0) * (1.0 - smoothstep(0.0, 1.0, edge));

  bump *= clamp(pow(uv.y, 0.1), 0.3, 1.0);
  direction *= 0.1 + (1.1 - edge) * bump;
  direction *= 0.4 + 0.6 * (1.0 - smoothstep(0.5, 1.0, edge));
  direction += 0.18 * (smoothstep(0.1, 0.2, uv.y) * (1.0 - smoothstep(0.2, 0.4, uv.y)));
  direction += 0.03 * (smoothstep(0.1, 0.2, 1.0 - uv.y) * (1.0 - smoothstep(0.2, 0.4, 1.0 - uv.y)));
  direction *= 0.5 + 0.5 * pow(uv.y, 2.0);
  direction *= cycleWidth;
  direction -= t + dot(u_tilt, vec2(0.35, 0.2));

  float colorDispersion = clamp(1.0 - bump, 0.0, 1.0);
  float dispersionRed = colorDispersion;
  dispersionRed += 0.03 * bump * noise;
  dispersionRed += 5.0 * (smoothstep(-0.1, 0.2, uv.y) * (1.0 - smoothstep(0.1, 0.5, uv.y))) * (smoothstep(0.4, 0.6, bump) * (1.0 - smoothstep(0.4, 1.0, bump)));
  dispersionRed -= diagBLtoTR;

  float dispersionBlue = colorDispersion * 1.3;
  dispersionBlue += (smoothstep(0.0, 0.4, uv.y) * (1.0 - smoothstep(0.1, 0.8, uv.y))) * (smoothstep(0.4, 0.6, bump) * (1.0 - smoothstep(0.4, 0.8, bump)));
  dispersionBlue -= 0.2 * edge;

  dispersionRed *= u_shiftRed / 20.0;
  dispersionBlue *= u_shiftBlue / 20.0;

  float softness = 0.05 * u_softness;
  float blur = softness + 0.5 * smoothstep(1.0, 10.0, u_repetition) * smoothstep(0.0, 1.0, edge);
  float smallCanvas = 1.0 - smoothstep(20.0, 80.0, min(u_resolution.x, u_resolution.y));
  blur += smallCanvas * smoothstep(0.0, 1.0, edge);
  float rExtraBlur = softness * (0.05 + 0.1 * (u_shiftRed / 20.0) * bump);
  float gExtraBlur = softness * 0.05 / max(0.001, abs(1.0 - diagBLtoTR));

  vec3 w = vec3(thinStrip1 * cycleWidth, thinStrip2 * cycleWidth, wideStrip);
  w[1] -= 0.02 * smoothstep(0.0, 1.0, edge + bump);
  float stripeR = fract(direction + dispersionRed);
  float r = getColorChanges(color1.r, color2.r, stripeR, w, blur + fwidth(stripeR) + rExtraBlur, bump, u_colorTint.r);
  float stripeG = fract(direction);
  float g = getColorChanges(color1.g, color2.g, stripeG, w, blur + fwidth(stripeG) + gExtraBlur, bump, u_colorTint.g);
  float stripeB = fract(direction - dispersionBlue);
  float b = getColorChanges(color1.b, color2.b, stripeB, w, blur + fwidth(stripeB), bump, u_colorTint.b);

  vec3 sheen = mix(vec3(1.0), u_colorTint.rgb, 0.45 * u_colorTint.a);
  r *= sheen.r;
  g *= sheen.g;
  b *= sheen.b;

  float rim = smoothstep(0.78, 1.0, depth) * u_light;
  r *= 1.0 - rim * 0.62;
  g *= 1.0 - rim * 0.62;
  b *= 1.0 - rim * 0.58;

  float pour = u_reveal * 1.25 - 0.1;
  opacity *= smoothstep(1.0 - pour, 1.15 - pour, depth) * smoothstep(0.0, 0.25, u_reveal);

  vec3 color = vec3(r, g, b) * opacity;
  vec3 back = u_colorBack.rgb * u_colorBack.a;
  color += back * (1.0 - opacity);
  opacity += u_colorBack.a * (1.0 - opacity);
  color += 1.0 / 256.0 * (fract(sin(dot(0.014 * gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453123) - 0.5);
  fragColor = vec4(color, opacity);
}`;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const parseColor = (() => {
  let context = null;
  return (value, fallback) => {
    if (typeof document === 'undefined') return fallback;
    context ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    if (!context) return fallback;
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = 'rgba(0, 0, 0, 0)';
    context.fillStyle = String(value);
    context.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
    return [r / 255, g / 255, b / 255, a / 255];
  };
})();

const loadImage = src =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('MetallicPaint: failed to load the image'));
    image.src = src;
  });

const isVector = async src => {
  if (/\.svg($|[?#])/i.test(src) || src.startsWith('data:image/svg+xml')) return true;
  if (!src.startsWith('blob:')) return false;
  try {
    const blob = await (await fetch(src)).blob();
    return blob.type === 'image/svg+xml';
  } catch {
    return false;
  }
};

const drawImageSource = async src => {
  const [image, vector] = await Promise.all([loadImage(src), isVector(src)]);
  let width = image.naturalWidth || image.width || MAX_SIDE;
  let height = image.naturalHeight || image.height || MAX_SIDE;
  const longest = Math.max(width, height);
  const fit = vector ? MAX_SIDE / longest : clamp(1024 / longest, 1, MAX_SIDE / longest);
  width = Math.max(1, Math.round(width * fit));
  height = Math.max(1, Math.round(height * fit));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, width, height);
  const data = ctx.getImageData(0, 0, width, height);
  let opaque = true;
  for (let i = 3; i < data.data.length; i += 4) {
    if (data.data[i] < 250) {
      opaque = false;
      break;
    }
  }
  if (opaque) {
    for (let i = 0; i < data.data.length; i += 4) {
      const light = Math.min(data.data[i], data.data[i + 1], data.data[i + 2]);
      data.data[i + 3] = Math.round(clamp((250 - light) / 30, 0, 1) * 255);
    }
    ctx.putImageData(data, 0, 0);
  }
  return canvas;
};

const drawTextSource = async (text, fontFamily, fontWeight) => {
  const size = 320;
  const font = `${fontWeight} ${size}px ${fontFamily}`;
  try {
    await document.fonts?.load(font, text);
  } catch {
    return null;
  }
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = font;
  const metrics = probe.measureText(text);
  const ascent = metrics.actualBoundingBoxAscent || size * 0.8;
  const descent = metrics.actualBoundingBoxDescent || size * 0.2;
  const left = metrics.actualBoundingBoxLeft || 0;
  const right = metrics.actualBoundingBoxRight || metrics.width;
  const pad = size * 0.12;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(left + right + pad * 2);
  canvas.height = Math.ceil(ascent + descent + pad * 2);
  const ctx = canvas.getContext('2d');
  ctx.font = font;
  ctx.fillStyle = '#000';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, pad + left, pad + ascent);
  return canvas;
};

const nextTask = () =>
  new Promise(resolve => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close();
      resolve();
    };
    channel.port2.postMessage(0);
  });

const preparePoisson = (mask, width, height) => {
  const interior = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (!mask[i]) continue;
      const boundary =
        x === 0 ||
        y === 0 ||
        x === width - 1 ||
        y === height - 1 ||
        !mask[i - 1] ||
        !mask[i + 1] ||
        !mask[i - width] ||
        !mask[i + width] ||
        !mask[i - width - 1] ||
        !mask[i - width + 1] ||
        !mask[i + width - 1] ||
        !mask[i + width + 1];
      if (!boundary) interior.push(i);
    }
  }
  const field = new Float32Array(width * height);
  const red = [];
  const black = [];
  interior.forEach(i => (((i % width) + Math.floor(i / width)) % 2 === 0 ? red.push(i) : black.push(i)));
  const relax = list => {
    for (let k = 0; k < list.length; k++) {
      const i = list[k];
      const sum = field[i + 1] + field[i - 1] + field[i - width] + field[i + width];
      field[i] = 1.9 * ((0.01 + sum) / 4) - 0.9 * field[i];
    }
  };
  const peak = () => {
    let top = 0;
    interior.forEach(i => {
      if (field[i] > top) top = field[i];
    });
    return top || 1;
  };
  return { field, red, black, relax, peak };
};

const solvePoisson = async (mask, width, height, live) => {
  const { field, red, black, relax, peak } = preparePoisson(mask, width, height);
  await nextTask();
  if (!live()) return null;
  const batch = clamp(Math.floor(RELAX_BUDGET / Math.max(1, red.length + black.length)), 1, 8);
  for (let iteration = 0; iteration < 40; iteration++) {
    relax(red);
    relax(black);
    if (iteration % batch === batch - 1 && iteration < 39) {
      await nextTask();
      if (!live()) return null;
    }
  }
  return { field, peak: peak() };
};

const readMask = (source, workW, workH) => {
  const small = document.createElement('canvas');
  small.width = workW;
  small.height = workH;
  const smallCtx = small.getContext('2d', { willReadFrequently: true });
  smallCtx.drawImage(source, 0, 0, workW, workH);
  const smallData = smallCtx.getImageData(0, 0, workW, workH).data;
  const mask = new Uint8Array(workW * workH);
  for (let i = 0; i < mask.length; i++) mask[i] = smallData[i * 4 + 3] > 0 ? 1 : 0;
  return { small, smallCtx, mask };
};

const drawDepth = async ({ small, smallCtx, mask }, { field, peak }, workW, workH, width, height, live) => {
  const gradient = smallCtx.createImageData(workW, workH);
  for (let i = 0; i < mask.length; i++) {
    const p = i * 4;
    const value = mask[i] ? 255 * (1 - field[i] / peak) : 255;
    gradient.data[p] = value;
    gradient.data[p + 1] = value;
    gradient.data[p + 2] = value;
    gradient.data[p + 3] = mask[i] ? 255 : 0;
  }
  smallCtx.putImageData(gradient, 0, 0);

  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const outCtx = out.getContext('2d', { willReadFrequently: true });
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';
  if (width <= workW || height <= workH) {
    outCtx.drawImage(small, 0, 0, workW, workH, 0, 0, width, height);
    return outCtx.getImageData(0, 0, width, height);
  }
  const image = outCtx.createImageData(width, height);
  const rows = Math.max(1, Math.floor(STRIP_PIXELS / width));
  for (let y = 0; y < height; y += rows) {
    const strip = Math.min(rows, height - y);
    outCtx.save();
    outCtx.beginPath();
    outCtx.rect(0, y, width, strip);
    outCtx.clip();
    outCtx.drawImage(small, 0, 0, workW, workH, 0, 0, width, height);
    outCtx.restore();
    image.data.set(outCtx.getImageData(0, y, width, strip).data, y * width * 4);
    if (y + strip < height) {
      await nextTask();
      if (!live()) return null;
    }
  }
  return image;
};

const packChannels = async (result, source, width, height, live) => {
  const original = source.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, width, height).data;
  const bounds = [width, height, -1, -1];
  const rows = Math.max(1, Math.floor(STRIP_PIXELS / width));
  for (let y = 0, i = 0; y < height; y++) {
    if (y && y % rows === 0) {
      await nextTask();
      if (!live()) return null;
    }
    for (let x = 0; x < width; x++, i += 4) {
      const alpha = original[i + 3];
      if (alpha === 0) {
        result.data[i] = 255;
        result.data[i + 1] = 0;
      } else {
        result.data[i] = result.data[i + 3] === 0 ? 0 : result.data[i];
        result.data[i + 1] = alpha;
        if (x < bounds[0]) bounds[0] = x;
        if (x > bounds[2]) bounds[2] = x;
        if (y < bounds[1]) bounds[1] = y;
        bounds[3] = y;
      }
      result.data[i + 2] = 255;
      result.data[i + 3] = 255;
    }
  }
  return bounds;
};

const processShape = async (source, live) => {
  await nextTask();
  if (!live()) return null;
  const width = source.width;
  const height = source.height;
  const fit = WORKING_SIZE / Math.min(width, height);
  const workW = Math.max(2, Math.round(width * fit));
  const workH = Math.max(2, Math.round(height * fit));
  const work = readMask(source, workW, workH);
  await nextTask();
  if (!live()) return null;
  const solved = await solvePoisson(work.mask, workW, workH, live);
  if (!solved) return null;
  await nextTask();
  if (!live()) return null;
  const image = await drawDepth(work, solved, workW, workH, width, height, live);
  if (!image) return null;
  await nextTask();
  if (!live()) return null;
  const bounds = await packChannels(image, source, width, height, live);
  if (!bounds) return null;
  return { image, bounds };
};

const compile = (gl, type, source) => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
};

function MetallicPaint(container, source, {
  imageSrc,
  text,
  fontFamily = 'system-ui, sans-serif',
  fontWeight = 800,
  color = '#ffffff',
  backgroundColor = 'transparent',
  density = 2,
  softness = 0.1,
  dispersion = 0.3,
  distortion = 0.07,
  edgeBend = 0.6,
  angle = 70,
  speed = 1,
  scale = 0.6,
  rotation = 0,
  mouseTilt = 0.5,
  lightMode = false,
  intro = true,
  paused = false,
  dpr,
} = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'metallic-paint-canvas';
  container.classList.add('metallic-paint');
  container.appendChild(canvas);
  let engineRef = null;
  const settings = {
    tint: parseColor(color, [1, 1, 1, 1]),
    back: parseColor(backgroundColor, [0, 0, 0, 0]),
    density: clamp(density, 0.5, 12),
    softness: clamp(softness, 0, 1),
    dispersion: clamp(dispersion, -1, 1),
    distortion: clamp(distortion, 0, 1),
    edgeBend: clamp(edgeBend, 0, 1),
    angle,
    speed,
    scale: Math.max(0.05, scale),
    rotation,
    mouseTilt: clamp(mouseTilt, 0, 1.5),
    lightMode,
    intro,
    paused,
    dpr
  };
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return null;
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    const program = gl.createProgram();
    if (!vertex || !fragment || !program) {
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      gl.deleteProgram(program);
      return null;
    }
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);

    const uniforms = {};
    const link = () => {
      const linked = gl.getProgramParameter(program, gl.LINK_STATUS);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      if (!linked) return false;
      gl.useProgram(program);
      const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < count; i++) {
        const info = gl.getActiveUniform(program, i);
        if (info) uniforms[info.name] = gl.getUniformLocation(program, info.name);
      }
      gl.uniform1i(uniforms.u_image, 0);
      return true;
    };
    if (!parallel && !link()) {
      gl.deleteProgram(program);
      return null;
    }

    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 0, 255, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const state = {
      raf: 0,
      last: 0,
      time: 0,
      visible: true,
      ready: !parallel,
      queued: undefined,
      pending: false,
      hasImage: false,
      imageAspect: 1,
      imageWidth: 1,
      imageHeight: 1,
      bounds: null,
      width: 0,
      height: 0,
      revealStart: -1,
      reveal: settings.intro && !reduce ? 0 : 1,
      tiltX: 0,
      tiltY: 0,
      velocityX: 0,
      velocityY: 0,
      targetX: 0,
      targetY: 0,
      alive: true
    };

    const resize = () => {
      const s = settings;
      const rect = container.getBoundingClientRect();
      const base = s.dpr ?? Math.min(window.devicePixelRatio || 1, 2);
      let ratio = Math.max(base, 2);
      const pixels = rect.width * rect.height * ratio * ratio;
      if (pixels > MAX_PIXELS) ratio *= Math.sqrt(MAX_PIXELS / pixels);
      const width = Math.max(1, Math.round(rect.width * ratio));
      const height = Math.max(1, Math.round(rect.height * ratio));
      if (width === state.width && height === state.height) return;
      state.width = width;
      state.height = height;
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    };

    const markBox = s => {
      const bounds = state.bounds;
      if (!bounds || bounds[2] < bounds[0]) return null;
      const aspect = state.imageAspect;
      const boxHeight = Math.min(state.width / aspect, state.height) * s.scale;
      const turn = (s.rotation * Math.PI) / 180;
      const cos = Math.cos(turn);
      const sin = Math.sin(turn);
      let left = Infinity;
      let right = -Infinity;
      let bottom = Infinity;
      let top = -Infinity;
      for (let corner = 0; corner < 4; corner++) {
        const u = (corner & 1 ? bounds[2] + 1 : bounds[0]) / state.imageWidth;
        const v = (corner & 2 ? bounds[3] + 1 : bounds[1]) / state.imageHeight;
        const x = (u - 0.5) * aspect;
        const y = 0.5 - v;
        const px = (cos * x + sin * y) * boxHeight + state.width / 2;
        const py = (cos * y - sin * x) * boxHeight + state.height / 2;
        left = Math.min(left, px);
        right = Math.max(right, px);
        bottom = Math.min(bottom, py);
        top = Math.max(top, py);
      }
      const margin = 8 + (2 * boxHeight) / state.imageHeight;
      const x0 = Math.max(0, Math.floor((left - margin) / 2) * 2);
      const y0 = Math.max(0, Math.floor((bottom - margin) / 2) * 2);
      const x1 = Math.min(state.width, Math.ceil((right + margin) / 2) * 2);
      const y1 = Math.min(state.height, Math.ceil((top + margin) / 2) * 2);
      return [x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0)];
    };

    const draw = () => {
      const s = settings;
      if (!state.ready || state.pending || !state.hasImage) {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        return;
      }
      gl.useProgram(program);
      gl.uniform2f(uniforms.u_resolution, state.width, state.height);
      gl.uniform1f(uniforms.u_time, state.time);
      gl.uniform1f(uniforms.u_imageAspect, state.imageAspect);
      gl.uniform1f(uniforms.u_scale, s.scale);
      gl.uniform1f(uniforms.u_rotation, s.rotation);
      gl.uniform4f(uniforms.u_colorBack, s.back[0], s.back[1], s.back[2], s.back[3]);
      gl.uniform4f(uniforms.u_colorTint, s.tint[0], s.tint[1], s.tint[2], s.tint[3]);
      gl.uniform1f(uniforms.u_softness, s.softness);
      gl.uniform1f(uniforms.u_repetition, s.density);
      gl.uniform1f(uniforms.u_shiftRed, s.dispersion);
      gl.uniform1f(uniforms.u_shiftBlue, s.dispersion);
      gl.uniform1f(uniforms.u_distortion, s.distortion);
      gl.uniform1f(uniforms.u_contour, s.edgeBend);
      gl.uniform1f(uniforms.u_angle, s.angle);
      gl.uniform2f(uniforms.u_tilt, state.tiltX, state.tiltY);
      gl.uniform1f(uniforms.u_reveal, state.reveal);
      gl.uniform1f(uniforms.u_light, s.lightMode ? 1 : 0);
      const solid = s.back[3] === 1;
      const box = solid || s.back[3] === 0 ? markBox(s) : null;
      if (box && solid) gl.clearColor(s.back[0], s.back[1], s.back[2], 1);
      else gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (box && (box[2] === 0 || box[3] === 0)) return;
      gl.bindVertexArray(vao);
      if (box) {
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(box[0], box[1], box[2], box[3]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.disable(gl.SCISSOR_TEST);
      } else {
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    };

    const frame = now => {
      state.raf = 0;
      if (!state.alive) return;
      const s = settings;
      const dt = state.last ? Math.min(0.05, (now - state.last) / 1000) : 1 / 60;
      state.last = now;
      const moving = !s.paused && !reduce && s.speed !== 0;
      if (moving) state.time += dt * s.speed;

      let busy = moving;
      if (state.reveal < 1 && !state.pending) {
        if (state.revealStart < 0) state.revealStart = now;
        const progress = clamp((now - state.revealStart) / 1600, 0, 1);
        state.reveal = 1 - (1 - progress) ** 3;
        if (moving) state.time += dt * 2.4 * (1 - progress) ** 2;
        busy = true;
      }

      const stiffness = 60;
      const damping = 14;
      const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        state.velocityX += (stiffness * (state.targetX * s.mouseTilt - state.tiltX) - damping * state.velocityX) * h;
        state.velocityY += (stiffness * (state.targetY * s.mouseTilt - state.tiltY) - damping * state.velocityY) * h;
        state.tiltX += state.velocityX * h;
        state.tiltY += state.velocityY * h;
      }
      if (
        Math.abs(state.targetX * s.mouseTilt - state.tiltX) > 0.0005 ||
        Math.abs(state.targetY * s.mouseTilt - state.tiltY) > 0.0005 ||
        Math.abs(state.velocityX) + Math.abs(state.velocityY) > 0.0005
      ) {
        busy = true;
      }

      draw();
      if (busy && state.visible) state.raf = requestAnimationFrame(frame);
      else state.last = 0;
    };

    const wake = () => {
      if (!state.raf && state.alive && state.visible) state.raf = requestAnimationFrame(frame);
    };

    const dispose = () => {
      state.alive = false;
      cancelAnimationFrame(state.raf);
      resizeObserver.disconnect();
      visibility.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      container.removeEventListener('pointermove', onMove);
      container.removeEventListener('pointerleave', onLeave);
      if (engineRef === engine) engineRef = null;
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
    };

    const poll = now => {
      state.raf = 0;
      if (!state.alive) return;
      if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
        state.raf = requestAnimationFrame(poll);
        return;
      }
      if (!link()) {
        dispose();
        return;
      }
      state.ready = true;
      if (state.queued !== undefined) {
        upload(state.queued);
        state.queued = undefined;
      }
      frame(now);
    };

    const onMove = event => {
      const rect = container.getBoundingClientRect();
      state.targetX = clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1.2, 1.2);
      state.targetY = clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1.2, 1.2);
      wake();
    };

    const onLeave = () => {
      state.targetX = 0;
      state.targetY = 0;
      wake();
    };

    const resizeObserver = new ResizeObserver(() => {
      resize();
      draw();
    });
    resizeObserver.observe(container);

    const visibility = new IntersectionObserver(entries => {
      state.visible = entries.some(entry => entry.isIntersecting);
      if (state.visible) wake();
    });
    visibility.observe(container);

    const onLost = event => {
      event.preventDefault();
      state.alive = false;
      cancelAnimationFrame(state.raf);
    };

    canvas.addEventListener('webglcontextlost', onLost);
    container.addEventListener('pointermove', onMove);
    container.addEventListener('pointerleave', onLeave);

    const upload = shape => {
      state.pending = false;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      if (shape) {
        const data = shape.image;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        state.imageAspect = data.width / data.height;
        state.imageWidth = data.width;
        state.imageHeight = data.height;
        state.bounds = shape.bounds;
        state.hasImage = true;
      } else {
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          1,
          1,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          new Uint8Array([255, 0, 255, 255])
        );
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        state.imageAspect = 1;
        state.bounds = null;
        state.hasImage = false;
      }
    };

    const engine = {
      setPending: value => {
        state.pending = value;
        if (value) state.queued = undefined;
        draw();
      },
      setImage: shape => {
        if (!state.ready) {
          state.queued = shape;
          return;
        }
        upload(shape);
        draw();
        wake();
      },
      wake,
      redraw: () => {
        resize();
        draw();
        wake();
      }
    };
    engineRef = engine;

    resize();
    draw();
    if (state.ready) wake();
    else state.raf = requestAnimationFrame(poll);

  let active = true;
  engine.setPending(true);
  Promise.resolve(source)
    .then(src => (active && src ? processShape(src, () => active) : null))
    .then(shape => { if (active && shape) { engine.setImage(shape); container.classList.add('ready'); container.dispatchEvent(new Event('metalready')); } })
    .catch(() => engine.setImage(null));
  return { dispose: () => { active = false; dispose(); } };
}
return MetallicPaint;
})();

const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('on'),1800)};
const copy=async(txt,msg)=>{try{await navigator.clipboard.writeText(txt);toast(msg||'Copied')}catch{toast('Copy blocked — select the text manually')}};

/* ---------- colour math ---------- */
const lin=c=>{c/=255;return c<=.03928?c/12.92:((c+.055)/1.055)**2.4};
const lum=c=>.2126*lin(c[0])+.7152*lin(c[1])+.0722*lin(c[2]);
const ratio=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const hex=c=>'#'+c.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('').toUpperCase();
const unhex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
function nearestPass(fg,bg,target){
  if(ratio(fg,bg)>=target)return null;let best=null;
  for(const end of[[0,0,0],[255,255,255]])for(let t=0;t<=1.0001;t+=.01){const c=mix(fg,end,t).map(Math.round);if(ratio(c,bg)>=target){if(!best||t<best.t)best={t,c};break}}
  return best&&best.c;
}
const sat=c=>{const mx=Math.max(...c),mn=Math.min(...c);return mx?(mx-mn)/mx:0};

/* ---------- demo screenshot ---------- */
function rr(_,c,x,y,w,h,r){c.beginPath();c.roundRect?c.roundRect(x,y,w,h,r):c.rect(x,y,w,h)}
function drawDemo(fixed){
  const W=1280,H=820,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  const F=(s,w='400')=>`${w} ${s}px Inter, Arial, sans-serif`;
  g.fillStyle='#F4F5F7';g.fillRect(0,0,W,H);
  g.fillStyle='#FFFFFF';g.fillRect(0,0,W,68);g.fillStyle='#E6E8EC';g.fillRect(0,68,W,1);
  g.fillStyle='#1F2430';g.font=F(22,'700');g.fillText('Ledgerly',40,43);
  g.fillStyle='#E8743B';rr(0,g,18,24,14,14,4);g.fill();
  g.font=F(15,'500');['Dashboard','Invoices','Clients','Reports','Settings'].forEach((t,i)=>{g.fillStyle=i===0?'#1F2430':(fixed?'#5B6170':'#B9BEC7');g.fillText(t,200+i*118,42)});
  g.fillStyle='#D5D9E0';g.beginPath();g.arc(W-56,34,18,0,7);g.fill();
  if(!fixed){g.fillStyle='#C9CDD4';[0,1,2].forEach(i=>{rr(0,g,W-200+i*30,25,20,20,5);g.fill()})}
  else{g.fillStyle='#5B6170';[0,1].forEach(i=>{rr(0,g,W-170+i*52,16,40,40,8);g.fill()})}
  // hero card
  g.fillStyle='#FFFFFF';rr(0,g,40,100,560,300,16);g.fill();
  g.fillStyle='#1F2430';g.font=F(36,'700');g.fillText('Monthly overview',76,166);
  g.fillStyle=fixed?'#5B6170':'#A3A3A3';g.font=F(17);
  ['Track invoices, payments and overdue balances','across every client in one calm place.'].forEach((t,i)=>g.fillText(t,76,206+i*26));
  g.fillStyle=fixed?'#C2410C':'#F4A483';rr(0,g,76,286,190,52,10);g.fill();
  g.fillStyle='#FFFFFF';g.font=F(17,'600');g.fillText('Create invoice',104,318);
  g.fillStyle=fixed?'#1F2430':'#C0C4CB';g.font=F(16,'500');g.fillText('View reports →',286,318);
  // big figure
  g.fillStyle='#1F2430';g.font=F(32,'700');g.fillText('$48,210',436,318);g.fillStyle=fixed?'#5B6170':'#B9BEC7';g.font=F(13);g.fillText('collected this month',438,342);
  // table
  g.fillStyle='#FFFFFF';rr(0,g,630,100,610,300,16);g.fill();
  g.fillStyle='#1F2430';g.font=F(18,'700');g.fillText('Recent invoices',662,142);
  const rows=[['Northwind Co.','$2,400','Paid'],['Acme Studio','$860','Overdue'],['Bluebell Ltd','$5,120','Paid'],['Orbit Labs','$1,075','Overdue'],['Fernway','$3,300','Paid']];
  rows.forEach((r,i)=>{const y=182+i*42;g.fillStyle='#EEF0F3';g.fillRect(662,y+14,546,1);g.fillStyle='#2C3240';g.font=F(15,'500');g.fillText(r[0],662,y);g.fillText(r[1],930,y);
    const paid=r[2]==='Paid';
    if(!fixed){g.fillStyle=paid?'#7DBA6A':'#D9776A';rr(0,g,1080,y-18,96,26,13);g.fill();g.fillStyle='#FFFFFF';g.font=F(13,'600');g.fillText(r[2],1100,y)}
    else{g.fillStyle=paid?'#E3F1E6':'#FBE3DE';rr(0,g,1070,y-18,116,26,13);g.fill();g.fillStyle=paid?'#1E6B33':'#9E2A14';g.font=F(13,'700');g.fillText((paid?'✓ ':'! ')+r[2],1086,y)}});
  // stats strip
  const n=fixed?4:8,gap=fixed?20:6,sw=(1200-gap*(n-1))/n;
  for(let i=0;i<n;i++){const x=40+i*(sw+gap),y=424;g.fillStyle='#FFFFFF';rr(0,g,x,y,sw,fixed?120:96,fixed?14:6);g.fill();
    if(!fixed){g.strokeStyle='#D9DCE2';g.stroke();g.fillStyle='#B0B5BE';g.font=F(11);g.fillText(['MRR','ARR','Churn','LTV','CAC','NPS','DSO','AOV'][i],x+10,y+20);g.fillStyle='#2C3240';g.font=F(19,'700');g.fillText(['$12k','$144k','2.1%','$3.2k','$410','46','31d','$612'][i],x+10,y+48);
      for(let k=0;k<6;k++){g.fillStyle=['#E8743B','#5B8DEF','#7DBA6A','#D9776A','#B9BEC7','#F2C14E'][(i+k)%6];g.fillRect(x+10+k*20,y+62+((i*7+k*13)%22),12,28-((i*7+k*13)%22))}}
    else{g.fillStyle='#5B6170';g.font=F(14,'500');g.fillText(['Recurring revenue','Churn','Days to pay','Avg. order'][i],x+22,y+38);g.fillStyle='#1F2430';g.font=F(30,'700');g.fillText(['$12,040','2.1%','31','$612'][i],x+22,y+84)}}
  // chart card
  const cy=fixed?568:544;g.fillStyle='#FFFFFF';rr(0,g,40,cy,1200,H-cy-40,16);g.fill();
  g.fillStyle='#1F2430';g.font=F(18,'700');g.fillText('Cash flow',72,cy+40);
  const pts=[.3,.45,.38,.6,.52,.7,.66,.82,.74,.9,.86,.95];const cx0=72,cw=1136,ch=H-cy-130,by=cy+60+ch;
  g.beginPath();pts.forEach((p,i)=>{const x=cx0+i*(cw/11),y=by-p*ch;i?g.lineTo(x,y):g.moveTo(x,y)});
  g.strokeStyle='#E8743B';g.lineWidth=3;g.stroke();g.lineTo(cx0+cw,by);g.lineTo(cx0,by);g.closePath();g.fillStyle='rgba(232,116,59,.12)';g.fill();
  if(!fixed){g.beginPath();pts.forEach((p,i)=>{const x=cx0+i*(cw/11),y=by-(p*.8)*ch;i?g.lineTo(x,y):g.moveTo(x,y)});g.strokeStyle='#7DBA6A';g.lineWidth=3;g.stroke();
    g.fillStyle='#C9CDD4';g.font=F(11);['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].forEach((m,i)=>g.fillText(m,cx0+i*(cw/11)-8,by+20))}
  else{g.fillStyle='#5B6170';g.font=F(13);['Jan','Mar','May','Jul','Sep','Nov'].forEach((m,i)=>g.fillText(m,cx0+i*2*(cw/11)-10,by+22))}
  // floating help button
  g.fillStyle=fixed?'#C2410C':'#F4A483';g.beginPath();g.arc(W-44,H-34,fixed?26:15,0,7);g.fill();g.fillStyle='#fff';g.font=F(fixed?20:13,'700');g.fillText('?',W-44-(fixed?6:4),H-34+(fixed?7:5));
  return c;
}

/* ---------- state ---------- */
const S={w:0,h:0,px:null,tool:'pick',next:'fg',fg:[163,163,163],bg:[255,255,255],fgPos:null,bgPos:null,vision:'normal',squint:0,gray:false,grid:'none',thumb:false,thirds:false,gold:false,heat:false,hasB:false,diff:'off',split:.5,thr:32,vp:'desktop',flip:false,loupe:true,zoom:6,pal:[],bal:null,heatMap:null,checks:[],pins:store.get('cc2-pins',[]),issues:[],tk:'css',name:'demo'};
const cv=$('#cv'),ov=$('#ov'),cx=cv.getContext('2d'),ox=ov.getContext('2d');
const src=document.createElement('canvas'),sx=src.getContext('2d',{willReadFrequently:true});
const bsrc=document.createElement('canvas'),bx=bsrc.getContext('2d',{willReadFrequently:true});
const dcan=document.createElement('canvas'),dx=dcan.getContext('2d');

function setImage(img,name){
  const k=Math.min(1,1600/(img.width||img.naturalWidth));const w=Math.round((img.width||img.naturalWidth)*k),h=Math.round((img.height||img.naturalHeight)*k);
  S.w=src.width=cv.width=ov.width=w;S.h=src.height=cv.height=ov.height=h;
  sx.drawImage(img,0,0,w,h);S.px=sx.getImageData(0,0,w,h);S.name=name;S.heatMap=null;S.hasB=false;S.diff='off';S.fgPos=S.bgPos=null;
  analyse();if(S.heat)heatmap();setDiffUI();render();updContrast();
}
function setB(img){bsrc.width=dcan.width=S.w;bsrc.height=dcan.height=S.h;bx.drawImage(img,0,0,S.w,S.h);S.hasB=true;if(S.diff==='off')S.diff='split';computeDiff();setDiffUI();render()}
function computeDiff(){
  if(!S.hasB)return;const a=S.px.data,b=bx.getImageData(0,0,S.w,S.h).data,o=dx.createImageData(S.w,S.h),d=o.data;let n=0;
  for(let i=0;i<a.length;i+=4){const df=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
    if(df>S.thr){d[i]=255;d[i+1]=0;d[i+2]=255;n++}else{const y=(a[i]*.299+a[i+1]*.587+a[i+2]*.114)*.35+165;d[i]=d[i+1]=d[i+2]=y}d[i+3]=255}
  dx.putImageData(o,0,0);S.changed=n/(a.length/4);
  $('#diffN').textContent=`${(S.changed*100).toFixed(2)}% of pixels changed by more than ${S.thr}/255 in any channel.`;
}

/* ---------- analysis ---------- */
function analyse(){
  const d=S.px.data,n=d.length/4,step=Math.max(1,Math.floor(n/80000)),m=new Map();let tot=0;
  for(let i=0;i<n;i+=step){const o=i*4,k=(d[o]>>4)<<8|(d[o+1]>>4)<<4|d[o+2]>>4;let e=m.get(k);if(!e)m.set(k,e=[0,0,0,0]);e[0]+=d[o];e[1]+=d[o+1];e[2]+=d[o+2];e[3]++;tot++}
  const arr=[...m.values()].map(e=>({c:[e[0]/e[3],e[1]/e[3],e[2]/e[3]].map(Math.round),n:e[3]})).sort((a,b)=>b.n-a.n);
  const out=[];for(const e of arr){const near=out.find(o=>dist(o.c,e.c)<56);if(near)near.n+=e.n;else if(out.length<6)out.push({...e});}
  out.sort((a,b)=>b.n-a.n);S.pal=out.map(o=>({c:o.c,hex:hex(o.c),share:o.n/tot}));
  const t3=S.pal.slice(0,3),s=t3.reduce((a,b)=>a+b.share,0)||1,p=t3.map(x=>x.share/s*100);while(p.length<3)p.push(0);
  S.bal={p,score:Math.max(0,Math.round(100-(Math.abs(p[0]-60)+Math.abs(p[1]-30)+Math.abs(p[2]-10))/1.6))};
  renderPal();renderTokens();
}
function heatmap(){
  S.heatMap=sobel(S.px.data,S.w,S.h);const n=S.heatMap.norm,hot=n.filter(q=>q>.45).length;
  $('#heatN').textContent=`${hot} of ${n.length} blocks (${(hot/n.length*100).toFixed(1)}%) are dense enough to need breathing room.`;
}

/* ---------- render ---------- */
const VIS={normal:['Normal vision',''],prot:['Protanopia','url(#f-prot)'],deut:['Deuteranopia','url(#f-deut)'],trit:['Tritanopia','url(#f-trit)'],achr:['Achromatopsia','url(#f-achr)'],blur:['Low-vision blur','blur(2.5px)'],glare:['Sunlight glare','brightness(1.35) contrast(.55) saturate(.7)']};
const visDesc={normal:'',prot:'red-blind · ~1% of men',deut:'green-blind · ~1% of men',trit:'blue-blind · rare',achr:'no colour',blur:'uncorrected acuity',glare:'outdoor screen'};
function filt(){const f=[VIS[S.vision][1]];if(S.gray)f.push('grayscale(1)');if(S.squint)f.push(`blur(${S.squint}px) contrast(1.25)`);return f.filter(Boolean).join(' ')||'none'}
function render(){
  if(!S.w)return;cx.clearRect(0,0,S.w,S.h);
  if(S.hasB&&S.diff==='split'){cx.drawImage(src,0,0);const x0=S.split*S.w;cx.save();cx.beginPath();cx.rect(x0,0,S.w-x0,S.h);cx.clip();cx.drawImage(bsrc,0,0);cx.restore()}
  else if(S.hasB&&S.diff==='diff')cx.drawImage(dcan,0,0);else if(S.hasB&&S.diff==='after')cx.drawImage(bsrc,0,0);else cx.drawImage(src,0,0);
  cv.style.filter=filt();overlay();
}
function overlay(){
  const g=ox,{w,h}=S,u=w/(ov.clientWidth||w);g.clearRect(0,0,w,h);
  if(S.heat&&S.heatMap){const{bw,bh,B,norm}=S.heatMap;for(let j=0;j<bh;j++)for(let i=0;i<bw;i++){const q=norm[j*bw+i];if(q>.25){g.fillStyle=`rgba(${q>.6?'214,67,21':'255,150,40'},${Math.min(.62,(q-.2)*.9)})`;g.fillRect(i*B,j*B,B,B)}}}
  if(S.grid==='4'||S.grid==='8'){const st=+S.grid;g.strokeStyle='rgba(214,67,21,.28)';g.lineWidth=Math.max(.5,u*.6);g.beginPath();for(let x=0;x<=w;x+=st){g.moveTo(x,0);g.lineTo(x,h)}for(let y=0;y<=h;y+=st){g.moveTo(0,y);g.lineTo(w,y)}g.stroke();
    g.strokeStyle='rgba(214,67,21,.55)';g.lineWidth=u;g.beginPath();for(let x=0;x<=w;x+=st*8){g.moveTo(x,0);g.lineTo(x,h)}for(let y=0;y<=h;y+=st*8){g.moveTo(0,y);g.lineTo(w,y)}g.stroke()}
  if(S.grid==='12'){const m=w*.03,gt=w*.018,cw=(w-2*m-11*gt)/12;g.fillStyle='rgba(214,67,21,.1)';g.strokeStyle='rgba(214,67,21,.45)';g.lineWidth=u;for(let i=0;i<12;i++){const x=m+i*(cw+gt);g.fillRect(x,0,cw,h);g.strokeRect(x,0,cw,h)}}
  if(S.thirds){g.strokeStyle='rgba(30,30,34,.55)';g.lineWidth=1.5*u;g.setLineDash([8*u,6*u]);g.beginPath();[1,2].forEach(k=>{g.moveTo(w*k/3,0);g.lineTo(w*k/3,h);g.moveTo(0,h*k/3);g.lineTo(w,h*k/3)});g.stroke();g.setLineDash([]);
    g.fillStyle='#D64315';[1,2].forEach(a=>[1,2].forEach(b=>{g.beginPath();g.arc(w*a/3,h*b/3,5*u,0,7);g.fill()}))}
  if(S.gold){let x=0,y=0,W=w,H=h;const r=.618;g.strokeStyle='rgba(214,67,21,.9)';g.lineWidth=2*u;g.beginPath();
    for(let i=0;i<10;i++){const k=i%4;if(k===0){const a=W*r;g.rect(x,y,a,H);g.moveTo(x,y+H);g.ellipse(x+a,y+H,a,H,0,Math.PI,1.5*Math.PI);x+=a;W-=a}
      else if(k===1){const b=H*r;g.rect(x,y,W,b);g.moveTo(x,y);g.ellipse(x,y+b,W,b,0,1.5*Math.PI,2*Math.PI);y+=b;H-=b}
      else if(k===2){const a=W*r;g.rect(x+W-a,y,a,H);g.moveTo(x+W,y);g.ellipse(x+W-a,y,a,H,0,0,.5*Math.PI);W-=a}
      else{const b=H*r;g.rect(x,y+H-b,W,b);g.moveTo(x+W,y+H);g.ellipse(x+W,y+H-b,W,b,0,.5*Math.PI,Math.PI);H-=b}}g.stroke()}
  if(S.thumb){const t=document.createElement('canvas');t.width=w;t.height=h;const q=t.getContext('2d');const base=Math.min(w,h*.62),ox0=w*.78,oy0=h*1.02;
    q.fillStyle='#E5484D';q.fillRect(0,0,w,h);q.fillStyle='#F5B83D';q.beginPath();q.arc(ox0,oy0,base*1.05,0,7);q.fill();q.fillStyle='#30A46C';q.beginPath();q.arc(ox0,oy0,base*.64,0,7);q.fill();
    g.globalAlpha=.3;g.drawImage(t,0,0);g.globalAlpha=1;g.font=`600 ${14*u}px Inter`;g.fillStyle='#1E1E22';
    [['Easy',ox0-base*.3,oy0-base*.3],['Stretch',ox0-base*.75,oy0-base*.78],['Hard',w*.06,h*.08]].forEach(([s,a,b])=>{g.fillStyle='rgba(255,255,255,.9)';const tw=g.measureText(s).width;g.fillRect(a-6*u,b-17*u,tw+12*u,24*u);g.fillStyle='#1E1E22';g.fillText(s,a,b)})}
  if(S.vision==='glare'){const gr=g.createRadialGradient(w*.8,h*.1,0,w*.8,h*.1,w*.8);gr.addColorStop(0,'rgba(255,255,255,.7)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,w,h)}
  if(S.hasB&&S.diff==='split'){const x=S.split*w;g.fillStyle='#D64315';g.fillRect(x-1.5*u,0,3*u,h);g.beginPath();g.arc(x,h/2,18*u,0,7);g.fill();g.fillStyle='#fff';g.font=`700 ${14*u}px Inter`;g.textAlign='center';g.fillText('‹ ›',x,h/2+5*u);
    g.font=`600 ${13*u}px JetBrains Mono, monospace`;g.fillStyle='rgba(30,30,34,.85)';g.fillRect(12*u,h-36*u,70*u,24*u);g.fillRect(w-82*u,h-36*u,70*u,24*u);g.fillStyle='#fff';g.fillText('Before',47*u,h-19*u);g.fillText('After',w-47*u,h-19*u);g.textAlign='left'}
  [['fgPos','T'],['bgPos','B']].forEach(([k,l])=>{const p=S[k];if(!p)return;g.strokeStyle='#fff';g.lineWidth=4*u;g.beginPath();g.arc(p[0],p[1],9*u,0,7);g.stroke();g.strokeStyle='#D64315';g.lineWidth=2*u;g.stroke();
    g.fillStyle='#D64315';g.fillRect(p[0]+11*u,p[1]-22*u,18*u,18*u);g.fillStyle='#fff';g.font=`700 ${12*u}px Inter`;g.fillText(l,p[0]+15*u,p[1]-8*u)});
  S.pins.forEach((p,i)=>{const r=14*u;g.fillStyle=p.sev==='high'?'#B3261E':'#BF3A10';g.beginPath();g.arc(p.x,p.y,r,0,7);g.fill();g.strokeStyle='#fff';g.lineWidth=2.5*u;g.stroke();
    g.fillStyle='#fff';g.font=`700 ${13*u}px JetBrains Mono, monospace`;g.textAlign='center';g.fillText(i+1,p.x,p.y+4.5*u);g.textAlign='left'});
}

/* ---------- panels ---------- */
const TABS=[['inspect','Inspect'],['vision','Vision'],['layout','Layout'],['diff','Diff'],['pins','Pins'],['code','Code'],['export','Export']];
$('#tabs').innerHTML=TABS.map(([k,l])=>`<button role="tab" data-tab="${k}" aria-selected="false">${l}</button>`).join('');
function tab(k){$$('#tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===k));$$('.pn').forEach(p=>p.classList.toggle('on',p.dataset.p===k));if(k==='export')renderReport();store.set('cc2-tab',k)}
$('#tabs').addEventListener('click',e=>{const b=e.target.closest('button');if(b)tab(b.dataset.tab)});

function updContrast(){
  const {fg,bg}=S,r=ratio(fg,bg);$('#fgI').style.background=hex(fg);$('#bgI').style.background=hex(bg);$('#fgH').textContent=hex(fg);$('#bgH').textContent=hex(bg);
  $('#ratio').textContent=r.toFixed(2);$('#prev').style.cssText=`background:${hex(bg)};color:${hex(fg)}`;
  $('#badges').innerHTML=[['AA normal',4.5],['AA large',3],['AAA normal',7],['AAA large',4.5]].map(([l,t])=>`<div class="bd ${r>=t?'ok':'no'}"><span>${l}</span><b>${r>=t?'Pass':'Fail'}</b></div>`).join('');
  const f=nearestPass(fg,bg,4.5),f7=nearestPass(fg,bg,7);
  $('#fix').innerHTML=f?`Nearest AA text: <i style="background:${hex(f)}"></i><b class="mono">${hex(f)}</b> (${ratio(f,bg).toFixed(2)}:1) <button class="btn sm" id="applyFix">Apply</button>`:(f7?`Passes AA. Nearest AAA: <i style="background:${hex(f7)}"></i><b class="mono">${hex(f7)}</b>`:'Passes AAA — nothing to fix.');
  const a=$('#applyFix');if(a)a.onclick=()=>{S.fg=f;updContrast();toast('Text colour set to '+hex(f))};
  $('#pickNext').textContent='next: '+(S.next==='fg'?'text':'background');$('#swFg').setAttribute('aria-pressed',S.next==='fg');$('#swBg').setAttribute('aria-pressed',S.next==='bg');
}
function renderPal(){
  $('#pal').innerHTML=S.pal.map((p,i)=>`<button data-i="${i}" title="Use ${p.hex}"><i style="background:${p.hex}"></i><span>${p.hex}<br>${(p.share*100).toFixed(0)}%</span></button>`).join('');
  $('#mx').innerHTML='<tr><th></th>'+S.pal.map(p=>`<th><i style="background:${p.hex}"></i></th>`).join('')+'</tr>'+S.pal.map(a=>`<tr><th><i style="background:${a.hex}"></i></th>`+S.pal.map(b=>{if(a===b)return'<td class="f">—</td>';const r=ratio(a.c,b.c);return`<td class="${r>=4.5?'p':r>=3?'l':'f'}">${r.toFixed(1)}</td>`}).join('')+'</tr>').join('');
  const {p,score}=S.bal,t3=S.pal.slice(0,3);
  $('#bal').innerHTML=t3.map((x,i)=>`<div style="width:${p[i]}%;background:${x.hex};color:${lum(x.c)>.4?'#1E1E22':'#fff'}">${p[i]>=8?Math.round(p[i])+'%':''}</div>`).join('');
  $('#balS').textContent=score+'/100';
  $('#balN').textContent=`Top three colours split ${p.map(v=>Math.round(v)).join(' / ')}. Target 60 / 30 / 10 (bar below). `+(score>=80?'Well balanced.':p[0]>75?'The dominant colour swamps the layout — introduce a stronger secondary.':p[2]>18?'The accent is spread too thin across the page; reserve it for actions.':'Rebalance secondary and accent areas.');
}
$('#pal').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const c=S.pal[b.dataset.i].c;S[S.next]=c.slice();S.next=S.next==='fg'?'bg':'fg';updContrast()});
$('#swFg').onclick=()=>{S.next='fg';updContrast()};$('#swBg').onclick=()=>{S.next='bg';updContrast()};
$('#swapBtn').onclick=()=>{[S.fg,S.bg]=[S.bg,S.fg];[S.fgPos,S.bgPos]=[S.bgPos,S.fgPos];updContrast();overlay()};
$('#logBtn').onclick=()=>{const r=ratio(S.fg,S.bg);S.checks.push({fg:hex(S.fg),bg:hex(S.bg),r:+r.toFixed(2),fix:(nearestPass(S.fg,S.bg,4.5)&&hex(nearestPass(S.fg,S.bg,4.5)))||null});$('#logN').textContent=S.checks.length+' in report';toast('Check added')};
$('#loupeOn').onchange=e=>S.loupe=e.target.checked;
$('#zoom').oninput=e=>{S.zoom=+e.target.value;$('#zoomV').textContent=S.zoom+'×'};

function radios(el,name,items,cur,on){$(el).innerHTML=items.map(([v,l,s])=>`<label><input type="radio" name="${name}" id="${name}-${v}" value="${v}" ${v===cur?'checked':''}> ${l}${s?`<small>${s}</small>`:''}</label>`).join('');$(el).addEventListener('change',e=>on(e.target.value))}
const setVision=v=>{S.vision=v;const r=$('#vis-'+v);if(r)r.checked=true;render();};
radios('#visR','vis',Object.entries(VIS).map(([k,[l]])=>[k,l,visDesc[k]]),'normal',setVision);
const setGrid=v=>{S.grid=v;const r=$('#grid-'+v);if(r)r.checked=true;overlay()};
radios('#gridR','grid',[['none','None'],['4','4px baseline'],['8','8px grid'],['12','12-column']],'none',setGrid);
radios('#diffR','dmode',[['split','Wipe slider','drag on canvas'],['diff','Pixel-diff highlight','magenta'],['after','After only'],['off','Before only']],'off',v=>{S.diff=v;render()});
function setDiffUI(){const r=$('#dmode-'+S.diff);if(r)r.checked=true;if(!S.hasB)$('#diffN').textContent='No After image yet.'}
$('#squint').oninput=e=>{S.squint=+e.target.value;$('#sqV').textContent=S.squint?S.squint+'px':'off';render()};
const tog=(id,k,fn)=>$(id).addEventListener('change',e=>{S[k]=e.target.checked;fn&&fn();render()});
tog('#grayOn','gray');tog('#thumbOn','thumb');tog('#thirdsOn','thirds');tog('#goldOn','gold');tog('#heatOn','heat',()=>{if(S.heat&&!S.heatMap)heatmap()});
$('#thr').oninput=e=>{S.thr=+e.target.value;$('#thV').textContent=S.thr;computeDiff();render()};

/* tools & viewport */
$$('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
function setTool(t){S.tool=t;$$('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tool===t));$('#hint').textContent=t==='pin'?'Click to drop a persona pin':'Click text, then its background';if(t==='pin')tab('pins')}
const VP={desktop:[1440,900],tablet:[768,1024],mobile:[390,844]};
function setVp(v){S.vp=v;const fr=$('#frame');fr.className='frame '+v;let[a,b]=VP[v];if(S.flip)[a,b]=[b,a];fr.style.aspectRatio=a+'/'+b;$('#vpb').textContent=`${a} × ${b}`;$$('[data-vp]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.vp===v));requestAnimationFrame(overlay)}
$$('[data-vp]').forEach(b=>b.onclick=()=>setVp(b.dataset.vp));
$('#flipBtn').onclick=()=>{S.flip=!S.flip;setVp(S.vp)};

/* canvas interaction */
const pos=e=>{const r=ov.getBoundingClientRect();return[Math.max(0,Math.min(S.w-1,(e.clientX-r.left)/r.width*S.w)),Math.max(0,Math.min(S.h-1,(e.clientY-r.top)/r.height*S.h))]};
const pix=(x,y)=>{const o=((y|0)*S.w+(x|0))*4,d=S.px.data;return[d[o],d[o+1],d[o+2]]};
let dragging=false;
ov.addEventListener('pointerdown',e=>{if(!S.w)return;const[x,y]=pos(e);
  if(S.hasB&&S.diff==='split'&&Math.abs(x-S.split*S.w)<S.w*.04){dragging=true;ov.setPointerCapture(e.pointerId);return}
  if(S.tool==='pick'){const c=pix(x,y);S[S.next]=c;S[S.next+'Pos']=[x,y];S.next=S.next==='fg'?'bg':'fg';updContrast();overlay();if(!$('.pn[data-p=inspect]').classList.contains('on'))tab('inspect')}
  else{S.pins.push({x:Math.round(x),y:Math.round(y),persona:$('#persona').value,sev:$('#sev').value,note:$('#pnote').value.trim()||'Untitled issue'});$('#pnote').value='';savePins();overlay()}});
ov.addEventListener('pointermove',e=>{if(!S.w)return;const[x,y]=pos(e);if(dragging){S.split=x/S.w;render();return}loupe(e,x,y)});
ov.addEventListener('pointerup',()=>dragging=false);
ov.addEventListener('pointerleave',()=>{$('#loupe').style.display=$('#loupeHex').style.display='none'});
const lc=$('#loupe').getContext('2d');
function loupe(e,x,y){
  const L=$('#loupe'),H=$('#loupeHex');if(!S.loupe||S.tool!=='pick'||e.pointerType==='touch'){L.style.display=H.style.display='none';return}
  const sr=$('#stage').getBoundingClientRect(),z=S.zoom,s=150/z;lc.imageSmoothingEnabled=false;lc.fillStyle='#fff';lc.fillRect(0,0,150,150);
  lc.drawImage(S.hasB&&S.diff==='diff'?dcan:src,x-s/2,y-s/2,s,s,0,0,150,150);
  lc.strokeStyle='#D64315';lc.lineWidth=1.5;lc.strokeRect(75-z/2,75-z/2,z,z);lc.beginPath();lc.moveTo(75,0);lc.lineTo(75,75-z);lc.moveTo(75,75+z);lc.lineTo(75,150);lc.moveTo(0,75);lc.lineTo(75-z,75);lc.moveTo(75+z,75);lc.lineTo(150,75);lc.stroke();
  let lx=e.clientX-sr.left+24,ly=e.clientY-sr.top-170;if(lx+150>sr.width)lx-=198;if(ly<0)ly+=200;
  L.style.cssText+=`;display:block;left:${lx}px;top:${ly}px`;H.textContent=hex(pix(x,y))+`  ${x|0},${y|0}`;H.style.cssText+=`;display:block;left:${lx+12}px;top:${ly+158}px`;
}

/* pins */
function savePins(){store.set('cc2-pins',S.pins);renderPins()}
function renderPins(){$('#pinC').textContent=S.pins.length?S.pins.length+' total':'';
  $('#pinL').innerHTML=S.pins.length?S.pins.map((p,i)=>`<div class="li"><span class="n">${i+1}</span><div><span class="tag">${esc(p.persona)}</span><span class="tag ${p.sev==='high'?'sev-high':p.sev==='med'?'sev-med':''}">${esc(p.sev)}</span><div>${esc(p.note)}</div><small class="mono" style="color:var(--mute)">x ${p.x} · y ${p.y}</small></div><button class="x" data-del="${i}" aria-label="Delete pin ${i+1}">×</button></div>`).join(''):'<p class="empty">No pins yet. Choose Drop pin and click the screenshot.</p>'}
$('#pinL').addEventListener('click',e=>{const b=e.target.closest('[data-del]');if(b){S.pins.splice(+b.dataset.del,1);savePins();overlay()}});

/* code auditor */
const SAMPLE=`<!doctype html>
<html>
<head>
  <title>Checkout</title>
</head>
<body>
  <img src="logo.png">
  <button onclick="openMenu()"><svg class="icon"></svg></button>
  <form>
    <input type="email" placeholder="Email">
    <label for="card">Card number</label>
    <input id="card" type="text">
    <button>Pay now</button>
  </form>
  <div class="link" onclick="goBack()">Back</div>
  <a href="/help" tabindex="3"></a>
</body>
</html>`;
$('#code').value=store.get('cc2-code',SAMPLE);
function audit(){
  const raw=$('#code').value;store.set('cc2-code',raw);const doc=new DOMParser().parseFromString(raw,'text/html'),out=[];
  const cnt={};const line=tag=>{cnt[tag]=(cnt[tag]||0)+1;const re=new RegExp('<'+tag+'\\b','gi');let m,k=0;while((m=re.exec(raw))){if(++k===cnt[tag])return raw.slice(0,m.index).split('\n').length}return '?'};
  const add=(sev,msg,el,fix)=>out.push({sev,msg,ln:el?line(el.tagName.toLowerCase()):'—',fix});
  const named=el=>(el.textContent.trim()||el.getAttribute('aria-label')||el.getAttribute('aria-labelledby')||el.getAttribute('title')||el.querySelector('img[alt]:not([alt=""])'));
  const seen=new Set();const all=[...doc.querySelectorAll('*')];
  all.forEach(el=>{const t=el.tagName.toLowerCase();
    if(['img','button','a','input','select','textarea','div','span'].includes(t))seen.add(el);
  });
  // walk in document order per tag to keep line counters right
  const order=[...doc.querySelectorAll('img,button,a,input,select,textarea,div,span,[tabindex]')];const done=new Set();
  order.forEach(el=>{if(done.has(el))return;done.add(el);const t=el.tagName.toLowerCase();const ln=line(t);const push=(s,m,f)=>out.push({sev:s,msg:m,ln,fix:f});
    if(t==='img'&&!el.hasAttribute('alt'))push('error','<img> has no alt attribute','alt="" if decorative, else describe it');
    if(t==='button'&&!el.hasAttribute('type'))push('warn','<button> without type defaults to submit','type="button"');
    if((t==='button'||(t==='a'&&el.hasAttribute('href')))&&!named(el))push('error',`<${t}> has no accessible name`,'add visible text or aria-label');
    if(['input','select','textarea'].includes(t)&&!['hidden','submit','button'].includes(el.type)){const id=el.id,lab=id&&doc.querySelector(`label[for="${CSS.escape(id)}"]`);if(!lab&&!el.closest('label')&&!el.getAttribute('aria-label')&&!el.getAttribute('aria-labelledby'))push('error',`<${t}> has no label`+(el.placeholder?' (placeholder is not a label)':''),'<label for> or aria-label')}
    if(+el.getAttribute('tabindex')>0)push('warn',`Positive tabindex="${el.getAttribute('tabindex')}" breaks tab order`,'use 0 or -1');
    if((t==='div'||t==='span')&&el.hasAttribute('onclick')&&!el.getAttribute('role'))push('error',`Clickable <${t}> is not keyboard reachable`,'use <button type="button">');
  });
  if(!/<meta[^>]+name=["']?viewport/i.test(raw))out.push({sev:'warn',msg:'Missing viewport meta tag',ln:'—',fix:'<meta name="viewport" content="width=device-width, initial-scale=1">'});
  else if(/user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\.0)?\b/i.test(raw))out.push({sev:'error',msg:'Viewport blocks pinch-zoom',ln:'—',fix:'remove user-scalable=no / maximum-scale'});
  if(/<html\b/i.test(raw)&&!/<html[^>]*\blang=/i.test(raw))out.push({sev:'warn',msg:'<html> has no lang attribute',ln:1,fix:'lang="en"'});
  S.issues=out;const e=out.filter(o=>o.sev==='error').length;
  $('#codeS').textContent=out.length?`${e} errors · ${out.length-e} warnings`:'No issues found';
  $('#codeL').innerHTML=out.map(o=>`<div class="iss"><span class="tag ${o.sev==='error'?'sev-high':'sev-med'}">${o.sev}</span><span class="tag">line ${o.ln}</span><div><b>${esc(o.msg)}</b></div><div class="note" style="margin:2px 0 0">Fix: <code>${esc(o.fix)}</code></div></div>`).join('');
}
$('#runCode').onclick=audit;

/* tokens & report */
function tokens(){
  if(!S.pal.length)return'';const surf=S.pal.reduce((a,b)=>lum(b.c)>lum(a.c)?b:a),text=S.pal.reduce((a,b)=>lum(b.c)<lum(a.c)?b:a),acc=S.pal.reduce((a,b)=>sat(b.c)>sat(a.c)?b:a);
  const fixd=S.pal.map(p=>({p,f:nearestPass(p.c,surf.c,4.5)}));
  if(S.tk==='css')return`:root {\n  --cc-surface: ${surf.hex};\n  --cc-text: ${text.hex};\n  --cc-accent: ${acc.hex};\n`+S.pal.map((p,i)=>`  --cc-${i+1}: ${p.hex}; /* ${(p.share*100).toFixed(1)}% */`).join('\n')+'\n  /* WCAG AA text-safe shades on surface */\n'+fixd.map(({p,f},i)=>`  --cc-${i+1}-text: ${f?hex(f):p.hex};${f?' /* fixed */':''}`).join('\n')+'\n}';
  return`// tailwind.config.js\nmodule.exports = {\n  theme: {\n    extend: {\n      colors: {\n        surface: '${surf.hex}',\n        ink: '${text.hex}',\n        accent: '${acc.hex}',\n        cc: {\n`+S.pal.map((p,i)=>`          ${i+1}: '${p.hex}',\n          '${i+1}-text': '${fixd[i].f?hex(fixd[i].f):p.hex}',`).join('\n')+'\n        },\n      },\n    },\n  },\n};';
}
function renderTokens(){$('#tok').textContent=tokens()}
$$('[data-tk]').forEach(b=>b.onclick=()=>{S.tk=b.dataset.tk;$$('[data-tk]').forEach(x=>x.setAttribute('aria-pressed',x===b));renderTokens()});
function report(){
  const d=new Date(),ds=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;const r=ratio(S.fg,S.bg);
  const checks=S.checks.length?S.checks:[{fg:hex(S.fg),bg:hex(S.bg),r:+r.toFixed(2),fix:(nearestPass(S.fg,S.bg,4.5)&&hex(nearestPass(S.fg,S.bg,4.5)))||null}];
  let m=`# ChaosCanvas-2 audit — ${S.name}\n\n_${ds} · ${S.w}×${S.h}px · generated client-side_\n\n## Contrast checks (WCAG 2.1)\n\n| Text | Background | Ratio | AA | AAA | Suggested |\n|---|---|---|---|---|---|\n`;
  m+=checks.map(c=>`| \`${c.fg}\` | \`${c.bg}\` | ${c.r}:1 | ${c.r>=4.5?'✅':'❌'} | ${c.r>=7?'✅':'❌'} | ${c.fix?'`'+c.fix+'`':'—'} |`).join('\n');
  m+=`\n\n## Palette & balance\n\n`+S.pal.map(p=>`- \`${p.hex}\` — ${(p.share*100).toFixed(1)}%`).join('\n')+`\n\n60-30-10 score: **${S.bal.score}/100** (${S.bal.p.map(v=>Math.round(v)).join(' / ')})\n`;
  if(S.heatMap){const h=S.heatMap.norm.filter(q=>q>.45).length;m+=`\nClutter: ${h} dense 16px blocks of ${S.heatMap.norm.length}.\n`}
  if(S.hasB)m+=`\n## Regression diff\n\n${(S.changed*100).toFixed(2)}% of pixels changed (threshold ${S.thr}).\n`;
  m+=`\n## Persona pins (${S.pins.length})\n\n`+(S.pins.length?S.pins.map((p,i)=>`${i+1}. **[${p.persona} · ${p.sev}]** ${p.note} — at (${p.x}, ${p.y})`).join('\n'):'_None_')+'\n';
  m+=`\n## Code audit\n\n`+(S.issues.length?S.issues.map(o=>`- [${o.sev}] line ${o.ln}: ${o.msg} → \`${o.fix}\``).join('\n'):'_Not run_')+'\n';
  m+=`\n## View state\n\nVision: ${VIS[S.vision][0]}${S.gray?' · grayscale':''}${S.squint?` · squint ${S.squint}px`:''} · viewport ${S.vp}\n`;
  return m;
}
function renderReport(){$('#rep').textContent=report()}
$('#cpTok').onclick=()=>copy(tokens(),'Tokens copied');
$('#cpRep').onclick=()=>copy(report(),'Report copied');
$('#dlRep').onclick=()=>{try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([report()],{type:'text/markdown'}));a.download='chaoscanvas-audit.md';document.body.appendChild(a);a.click();a.remove();toast('Download started')}catch{toast('Download blocked here — use Copy')}};
$('#prRep').onclick=()=>{const pa=$('#printArea');pa.textContent=report();document.body.classList.add('printing');try{window.print()}catch{toast('Print blocked here')}setTimeout(()=>document.body.classList.remove('printing'),500)};
addEventListener('afterprint',()=>document.body.classList.remove('printing'));
$('#shareBtn').onclick=()=>{const st={p:S.pins,c:S.checks,v:S.vision,g:S.gray,q:S.squint,gr:S.grid,fg:S.fg,bg:S.bg};const b=btoa(unescape(encodeURIComponent(JSON.stringify(st)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  try{history.replaceState(null,'','#audit-'+b)}catch{}copy(location.href.split('#')[0]+'#audit-'+b,'Snapshot link copied')};
function loadHash(){const h=location.hash;if(!h.startsWith('#audit-'))return;try{let b=h.slice(7).replace(/-/g,'+').replace(/_/g,'/');while(b.length%4)b+='=';const st=JSON.parse(decodeURIComponent(escape(atob(b))));
  S.pins=st.p||[];S.checks=st.c||[];S.gray=!!st.g;S.squint=st.q|0;S.fg=st.fg||S.fg;S.bg=st.bg||S.bg;$('#grayOn').checked=S.gray;$('#squint').value=S.squint;setGrid(st.gr||'none');setVision(st.v||'normal');renderPins();updContrast();toast('Audit snapshot loaded')}catch{}}

/* uploads */
const loadFile=(f,cb)=>{if(!f||!f.type.startsWith('image/'))return toast('Choose an image file');const u=URL.createObjectURL(f),im=new Image();im.onload=()=>{cb(im,f.name);URL.revokeObjectURL(u)};im.src=u};
$('#fileA').onchange=e=>loadFile(e.target.files[0],(im,n)=>{setImage(im,n);toast('Loaded '+n)});
$('#fileB').onchange=e=>loadFile(e.target.files[0],im=>{setB(im);toast('After image loaded')});
const stg=$('#stage');['dragenter','dragover'].forEach(t=>stg.addEventListener(t,e=>{e.preventDefault();stg.classList.add('drag')}));
['dragleave','drop'].forEach(t=>stg.addEventListener(t,e=>{e.preventDefault();stg.classList.remove('drag')}));
stg.addEventListener('drop',e=>loadFile(e.dataTransfer.files[0],(im,n)=>setImage(im,n)));
addEventListener('paste',e=>{const it=[...(e.clipboardData?.items||[])].find(i=>i.type.startsWith('image/'));if(it)loadFile(it.getAsFile(),(im)=>{setImage(im,'pasted screenshot');toast('Pasted screenshot loaded')})});
const demo=()=>{setImage(drawDemo(false),'Ledgerly demo');S.fg=[163,163,163];S.bg=[255,255,255];S.fgPos=[90,201];S.bgPos=[470,240];S.next='fg';updContrast();overlay()};
$('#demoBtn').onclick=demo;$('#demoAfter').onclick=()=>{setB(drawDemo(true));toast('Demo fix loaded as After')};
$('#dockDemo').onclick=()=>{demo();setB(drawDemo(true));S.diff='split';setDiffUI();render();if(!S.pins.length){S.pins=[{x:170,y:312,persona:'Visual',sev:'high',note:'White CTA label on peach fails AA (2.0:1)'},{x:1128,y:224,persona:'Visual',sev:'med',note:'Paid / Overdue chips rely on red vs green only'},{x:1236,y:786,persona:'Motor',sev:'med',note:'Help button is 30px — below 44px touch target'}];savePins()}overlay();go('studio');toast('Demo audit ready')};

/* command palette */
const CMDS=[
 ['Go to Studio','View',()=>go('studio')],['Go to Overview','View',()=>go('home')],
 ['Load demo screenshot','Studio',demo],['Run full demo audit','Studio',()=>$('#dockDemo').click()],
 ['Tool: eyedropper','Tool',()=>setTool('pick')],['Tool: drop pin','Tool',()=>setTool('pin')],
 ['Toggle loupe magnifier','Inspect',()=>{S.loupe=!S.loupe;$('#loupeOn').checked=S.loupe}],['Swap text and background','Inspect',()=>$('#swapBtn').click()],
 ...Object.entries(VIS).map(([k,[l]])=>[l,'Vision',()=>{setVision(k);tab('vision')}]),
 ['Toggle grayscale value-check','Vision',()=>{$('#grayOn').click()}],['Squint test 8px','Vision',()=>{S.squint=S.squint?0:8;$('#squint').value=S.squint;$('#sqV').textContent=S.squint?'8px':'off';render()}],
 ['Grid: 8px','Layout',()=>setGrid('8')],['Grid: 4px baseline','Layout',()=>setGrid('4')],['Grid: 12-column','Layout',()=>setGrid('12')],['Grid: off','Layout',()=>setGrid('none')],
 ['Toggle thumb zone','Layout',()=>$('#thumbOn').click()],['Toggle rule of thirds','Layout',()=>$('#thirdsOn').click()],['Toggle golden ratio','Layout',()=>$('#goldOn').click()],['Toggle clutter heatmap','Layout',()=>$('#heatOn').click()],
 ['Viewport: desktop 1440','Viewport',()=>setVp('desktop')],['Viewport: tablet 768','Viewport',()=>setVp('tablet')],['Viewport: mobile 390','Viewport',()=>setVp('mobile')],['Flip orientation','Viewport',()=>$('#flipBtn').click()],
 ['Diff: wipe slider','Diff',()=>{if(S.hasB){S.diff='split';setDiffUI();render()}tab('diff')}],['Diff: pixel highlight','Diff',()=>{if(S.hasB){S.diff='diff';setDiffUI();render()}tab('diff')}],
 ['Audit HTML snippet','Code',()=>{tab('code');audit()}],['Copy Markdown report','Export',()=>copy(report(),'Report copied')],['Copy CSS tokens','Export',()=>copy(tokens(),'Tokens copied')],['Copy snapshot link','Export',()=>$('#shareBtn').click()],
 ['Clear all pins','Pins',()=>{S.pins=[];savePins();overlay()}]];
let sel=0,list=CMDS;
const fuzzy=(q,s)=>{q=q.toLowerCase();s=s.toLowerCase();let i=0;for(const ch of s)if(ch===q[i])i++;return i===q.length};
function drawCmds(){const q=$('#cq').value.trim();list=q?CMDS.filter(c=>fuzzy(q,c[0]+' '+c[1])):CMDS;sel=Math.min(sel,Math.max(0,list.length-1));
  $('#cl').innerHTML=list.map((c,i)=>`<div class="ci${i===sel?' sel':''}" role="option" aria-selected="${i===sel}" data-i="${i}"><span>${c[0]}</span><small>${c[1]}</small></div>`).join('')||'<div class="ci">No matching command</div>';
  $('#cl .sel')?.scrollIntoView({block:'nearest'})}
function openCmd(){$('#cmdk').classList.add('on');$('#cq').value='';sel=0;drawCmds();$('#cq').focus()}
function closeCmd(){$('#cmdk').classList.remove('on')}
function run(i){const c=list[i];if(!c)return;closeCmd();c[2]();toast(c[0])}
$('#menuBtn').onclick=openCmd;$('#cmdBtn').onclick=openCmd;
$('#cq').oninput=()=>{sel=0;drawCmds()};
$('#cl').addEventListener('click',e=>{const d=e.target.closest('[data-i]');if(d)run(+d.dataset.i)});
$('#cmdk').addEventListener('click',e=>{if(e.target.id==='cmdk')closeCmd()});
addEventListener('keydown',e=>{
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('#cmdk').classList.contains('on')?closeCmd():openCmd();return}
  if(!$('#cmdk').classList.contains('on'))return;
  if(e.key==='Escape')closeCmd();else if(e.key==='ArrowDown'){e.preventDefault();sel=(sel+1)%Math.max(1,list.length);drawCmds()}else if(e.key==='ArrowUp'){e.preventDefault();sel=(sel-1+list.length)%Math.max(1,list.length);drawCmds()}else if(e.key==='Enter'){e.preventDefault();run(sel)}});

/* ---------- landing: scroll-driven scenes ---------- */
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),lerp=(a,b,t)=>a+(b-a)*t,ez=t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2,K=(p,a,b)=>clamp((p-a)/(b-a));
const SVGNS='http://www.w3.org/2000/svg';
let DEMO,WIRE,HEAT,HM;
function sobel(d,w,h){
  const gy=new Float32Array(w*h);for(let i=0;i<w*h;i++)gy[i]=d[i*4]*.299+d[i*4+1]*.587+d[i*4+2]*.114;
  const B=16,bw=Math.ceil(w/B),bh=Math.ceil(h/B),acc=new Float32Array(bw*bh);
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;
    const gx=-gy[i-w-1]-2*gy[i-1]-gy[i+w-1]+gy[i-w+1]+2*gy[i+1]+gy[i+w+1],g2=-gy[i-w-1]-2*gy[i-w]-gy[i-w+1]+gy[i+w-1]+2*gy[i+w]+gy[i+w+1];
    acc[((y/B)|0)*bw+((x/B)|0)]+=Math.abs(gx)+Math.abs(g2)}
  let mx=0;for(const v of acc)mx=Math.max(mx,v);return{bw,bh,B,norm:acc.map(v=>mx?v/mx:0)};
}
function heatCanvas(m){
  const c=document.createElement('canvas');c.width=m.bw;c.height=m.bh;const g=c.getContext('2d'),im=g.createImageData(m.bw,m.bh);
  const st=[[.42,[255,214,150,0]],[.6,[255,160,60,.7]],[.8,[222,74,20,.88]],[1,[40,12,6,.92]]];
  m.norm.forEach((q0,i)=>{const q=Math.min(1,Math.sqrt(q0)*1.15);let c0=st[0][1];
    for(let k=1;k<st.length;k++)if(q<=st[k][0]){const t=(q-st[k-1][0])/(st[k][0]-st[k-1][0]);c0=st[k-1][1].map((v,j)=>v+(st[k][1][j]-v)*clamp(t));break}else c0=st[k][1];
    if(q<st[0][0])c0=[0,0,0,0];im.data.set([c0[0],c0[1],c0[2],c0[3]*255],i*4)});
  g.putImageData(im,0,0);return c;
}
function recolor(src,fn){const c=document.createElement('canvas');c.width=src.width;c.height=src.height;const g=c.getContext('2d');g.drawImage(src,0,0);const im=g.getImageData(0,0,c.width,c.height),d=im.data;for(let i=0;i<d.length;i+=4)fn(d,i);g.putImageData(im,0,0);return c}
function lensArt(c,heat){
  const g=c.getContext('2d'),n=c.width,sx=70,sy=250,sw=460;g.clearRect(0,0,n,n);g.save();g.beginPath();g.arc(n/2,n/2,n/2,0,7);g.clip();
  g.drawImage(heat?DEMO:WIRE,sx,sy,sw,sw,0,0,n,n);
  if(heat){g.imageSmoothingEnabled=true;g.filter='blur('+(n/110)+'px)';g.drawImage(HEAT,sx/16,sy/16,sw/16,sw/16,0,0,n,n);g.filter='none'}
  const rg=g.createRadialGradient(n/2,n/2,n*.36,n/2,n/2,n/2);rg.addColorStop(0,'rgba(217,98,43,0)');rg.addColorStop(.7,'rgba(70,22,6,.4)');rg.addColorStop(1,'rgba(12,5,3,.97)');g.fillStyle=rg;g.fillRect(0,0,n,n);g.restore();
}
function buildChart(){
  const {bh,bw,norm}=HM,N=8,v=[];for(let k=0;k<N;k++){let s=0,c=0;for(let r=Math.floor(k*bh/N);r<Math.floor((k+1)*bh/N);r++)for(let i=0;i<bw;i++){s+=norm[r*bw+i];c++}v.push(c?s/c:0)}
  const mx=Math.max(...v),val=v.map(x=>x/mx*100),X=i=>14+i*(156/(N-1)),Y=x=>150-x*1.25;
  const pts=val.map((x,i)=>[X(i),Y(x)]),line=pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' '),top=val.indexOf(100);
  $('#chartSvg').innerHTML=`<defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D9622B" stop-opacity=".4"/><stop offset="1" stop-color="#D9622B" stop-opacity="0"/></linearGradient></defs>`+
    [100,75,50,25].map(t=>`<line x1="8" x2="172" y1="${Y(t)}" y2="${Y(t)}" stroke="#2b201c"/><text x="190" y="${Y(t)+2.5}" font-size="7" fill="#aaa" text-anchor="middle">${t}</text>`).join('')+
    `<path d="${line} L${X(N-1)} 150 L${X(0)} 150Z" fill="url(#cg)"/><path d="${line}" fill="none" stroke="#E0743E" stroke-width="1.6"/>`+
    pts.map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="2.3" fill="#140E0C" stroke="#E0743E" stroke-width="1.2"/>`).join('')+
    `<g transform="translate(${Math.min(140,pts[top][0]-2)} ${pts[top][1]-17})"><rect width="30" height="12" rx="3" fill="#F3ECE6"/><text x="15" y="8.6" font-size="7.5" fill="#0B0807" text-anchor="middle" font-family="Inter">${(v[top]*100).toFixed(1)}</text></g>`+
    ['Top','Middle','Bottom'].map((t,i)=>`<text x="${14+i*78}" y="164" font-size="7" fill="#aaa" text-anchor="middle">${t}</text>`).join('');
}
const hp=$('#heroPin'),phw=$('#phw'),big=$('#big'),plens=$('.plens'),c1=$('#c1'),c2=$('#c2'),bowl=$('#bowl'),scrn=$('.scrn');
const split=(el,t)=>{el.innerHTML=[...t].map(c=>`<span aria-hidden="true"><span class="wc">${c}</span></span>`).join('');return[...el.children]};
const WL=split($('#word'),'CHAOSCANVAS'),OL=split($('#oword'),'CHAOSCANVAS');
const typ=(el,v)=>{const f=el.dataset.text,n=Math.round(f.length*clamp(v));if(el._n!==n){el._n=n;el.textContent=f.slice(0,n)}};
let s0=400;
function fit(el,frac){el.style.fontSize='100px';const c=el.children,w=(c[c.length-1].getBoundingClientRect().right-c[0].getBoundingClientRect().left)||1;el.style.fontSize=(100*innerWidth*frac/w)+'px'}
function setup(){
  const W=hp.clientWidth,H=hp.clientHeight;
  fit($('#word'),.985);fit($('#oword'),.975);
  s0=Math.min(H*.6,W*.72);big.style.width=big.style.height=s0+'px';
  const hr=$('#heroRings');hr.setAttribute('viewBox',`0 0 ${W} ${H}`);const c=$('#hrc');c.setAttribute('cx',W/2);c.setAttribute('cy',H*.46);c.setAttribute('r',H*.47);
  $('#hrg').innerHTML=[[W*.07,H*.4,H*.2],[W*.07,H*.4,H*.12],[W*.95,H*.47,H*.2],[W*.95,H*.47,H*.12],[W/2,H*.46,H*.3]].map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');
  const er=$('#engRings');er.setAttribute('viewBox',`0 0 ${W} ${H}`);const ex=W/2,ey=H*.48;
  $('#erc').innerHTML=[H*.55,H*.82].map(r=>`<circle cx="${ex}" cy="${ey}" r="${r}"/>`).join('');
  $('#erl').innerHTML=[0,62].map(a=>`<line x1="${ex-2*W}" y1="${ey}" x2="${ex+2*W}" y2="${ey}" transform="rotate(${a} ${ex} ${ey})" opacity=".85"/>`).join('');
  const op=$('#outPin'),oc=$('#obc'),OW=op.clientWidth,OH=op.clientHeight,R=Math.max(OW*.47,OH*.6);
  op.querySelector('svg').setAttribute('viewBox',`0 0 ${OW} ${OH}`);oc.setAttribute('cx',OW/2);oc.setAttribute('cy',OH*.66);oc.setAttribute('r',R);
  const len=2*Math.PI*R;oc.style.strokeDasharray=len;oc._len=len;
  frame();
}
function vis(el){const r=el.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight?r:null}
const prog=r=>clamp(-r.top/(r.height-innerHeight));
function heroF(p){
  const W=hp.clientWidth,H=hp.clientHeight;
  const rise=ez(K(p,.04,.3)),st=ez(K(p,.32,.44));
  const ty=lerp(H*1.05,H*.05,rise)+lerp(0,-H*.03,st),sc=lerp(1,.72,st);
  phw.style.transform=`translate(-50%,-50%) translate3d(0,${ty}px,0) scale(${sc})`;
  const pr=hp.getBoundingClientRect(),lr=plens.getBoundingClientRect(),tx=lr.left-pr.left+lr.width/2,tyy=lr.top-pr.top+lr.height/2;
  const t=rise,size=lerp(s0,lr.width,t),cx=lerp(W/2,tx,t),cy=lerp(H*.41,tyy,t);
  big.style.transform=`translate3d(${cx-size/2}px,${cy-size/2}px,0) scale(${size/s0})`;
  const done=t>.995;big.style.visibility=done?'hidden':'visible';plens.style.visibility=done?'visible':'hidden';
  const N=WL.length;WL.forEach((s,j)=>{const r=N-1-j,f=K(p,.1+r*.017,.15+r*.017);s.style.opacity=(1-f).toFixed(3);s.style.transform=`translateY(${(f*.12).toFixed(3)}em)`});
  c1.classList.toggle('on',p<.6);typ(c1.querySelector('.xt'),K(p,.45,.56)-K(p,.6,.64));
  c2.classList.toggle('on',p>=.6);typ(c2.querySelector('.xt'),K(p,.66,.76));c2.classList.toggle('done',p>=.76);
  scrn.classList.toggle('s2',p>=.6);
  const b=ez(K(p,.8,.985)),fo=1-K(p,.86,.95);
  bowl.style.transform=`translate(${tx}px,${tyy}px) translate(-50%,-50%) scale(${b})`;
  [phw,c1,c2].forEach(e=>e.style.opacity=fo);
  document.body.classList.toggle('ondark',p>.93);
}
const sph=$('#sph'),ecs=$$('.ec'),sis=[$('#si0'),$('#si1'),$('#si2')],bis=[$('#bi0'),$('#bi1'),$('#bi2')];
function engF(p,r){
  const z=ez(K(p,0,.15));sph.style.transform=`translate(-50%,-50%) scale(${lerp(1.5,1,z)})`;sph.style.opacity=K(p,0,.07);
  const idx=p<.17?-1:p<.42?0:p<.68?1:2;
  ecs.forEach((e,i)=>e.classList.toggle('on',i===idx));sis.forEach((e,i)=>e.style.opacity=(i===Math.max(0,idx))?1:0);bis.forEach((e,i)=>e.style.opacity=(i===Math.max(0,idx))?1:0);
  $('.eh').style.opacity=1-K(p,.12,.18);
  const W=innerWidth,H=r.height?innerHeight:0;$('#erl').setAttribute('transform',`rotate(${(-25+p*80).toFixed(2)} ${W/2} ${innerHeight*.48})`);
  if(r.top<=30&&r.bottom>=30)document.body.classList.add('ondark');
}
const pps=$$('.pp');
function pplF(r){const q=clamp((innerHeight-r.top)/(innerHeight*1.15));pps.forEach((e,j)=>e.style.transform=`translateY(${((1-q)*(70+60*j)).toFixed(1)}px)`)}
function outF(p){
  OL.forEach((s,j)=>{const a=.03+j*.04;s.style.opacity=K(p,a,a+.015);s.classList.toggle('g',p<a+.05)});
  $('.otx').style.opacity=K(p,.3,.42);
  const W=innerWidth,R=$('.olens').offsetWidth/2,d=ez(K(p,.3,.55)),half=W/2;
  const L=$('#lnL'),Rr=$('#lnR');L.style.left=(W*.02)+'px';L.style.width=(half-R-W*.02)+'px';L.style.transformOrigin='100% 50%';L.style.transform=`scaleX(${d})`;
  Rr.style.left=(half+R)+'px';Rr.style.width=(half-R-W*.02)+'px';Rr.style.transformOrigin='0 50%';Rr.style.transform=`scaleX(${d})`;
  const tl=$('#tL'),tr=$('#tR');tl.style.left=(half-R-62)+'px';tr.style.left=(half+R+40)+'px';tl.style.opacity=tr.style.opacity=K(p,.5,.56);
  const oc=$('#obc');oc.style.strokeDashoffset=oc._len*(1-ez(K(p,.12,.6)));
  $('#oH').style.opacity=K(p,.58,.76);
  const ct=$('#octa');ct.style.opacity=K(p,.8,.9);ct.style.pointerEvents=p>.8?'auto':'none';
}
function frame(){
  document.body.classList.remove('ondark');
  if(VIEW==='studio'){$('#dock').classList.add('hide');return}
  let r;
  if((r=vis($('#top'))))heroF(prog(r));
  if((r=vis($('#engine'))))engF(prog(r),r);
  if((r=vis($('#who'))))pplF(r);
  if((r=vis($('#outro'))))outF(prog(r));
  $('#dock').classList.toggle('hide',VIEW==='studio');
}
let tick=false;addEventListener('scroll',()=>{if(!tick){tick=true;requestAnimationFrame(()=>{tick=false;frame()})}},{passive:true});
addEventListener('resize',()=>{clearTimeout(setup.t);setup.t=setTimeout(setup,120)});
$('#octaDemo').onclick=e=>{e.preventDefault();$('#dockDemo').click()};
/* ---------- React Bits effects: Split Text, Magic Rings, Metallic Paint ---------- */
/* Split Text — vanilla port of React Bits' SplitText "rise" effect (github.com/DavidHDev/react-bits,
 * Copyright (c) 2026 David Haz, MIT + Commons Clause — see THIRD_PARTY_NOTICES.md).
 * Same defaults: chars, 50 ms stagger, 1.25 s, from {opacity:0, y:40px}, power3.out, plays once when 10% is in view
 * (root margin -100px). Uses the Web Animations API instead of GSAP. */
const SPLIT_RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
function splitText(el,{targets=null,delay=50,duration=1250,y='40px',trigger='view',threshold=.1,rootMargin='-100px'}={}){
  if(!el)return{play(){}};
  let chars=targets;
  if(!chars){
    chars=[];const walk=n=>{[...n.childNodes].forEach(c=>{
      if(c.nodeType===3){const f=document.createDocumentFragment();
        c.textContent.split(/(\s+)/).forEach(w=>{if(!w)return;if(/^\s+$/.test(w)){f.append(w);return}
          const ws=document.createElement('span');ws.className='split-word';
          [...w].forEach(ch=>{const s=document.createElement('span');s.className='split-char';s.textContent=ch;ws.append(s);chars.push(s)});f.append(ws)});
        c.replaceWith(f)}else if(c.nodeType===1)walk(c)})};
    el.setAttribute('aria-label',el.textContent.trim());walk(el);
    el.querySelectorAll('.split-word').forEach(w=>w.setAttribute('aria-hidden','true'));
  }
  let done=false;
  const play=()=>{if(done)return;done=true;if(SPLIT_RM||!chars[0]?.animate){chars.forEach(c=>c.style.opacity='');return}
    chars.forEach((c,i)=>{c.style.opacity='';c.animate([{opacity:0,transform:`translateY(${y})`},{opacity:1,transform:'none'}],{duration,delay:i*delay,easing:'cubic-bezier(.215,.61,.355,1)',fill:'backwards'})})};
  if(!SPLIT_RM)chars.forEach(c=>c.style.opacity='0');
  if(trigger==='view'){const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){io.disconnect();play()}},{threshold,rootMargin:`${rootMargin} 0px`});io.observe(el)}
  return{play};
}
/* logo artwork for Metallic Paint: the ChaosCanvas mark + wordmark, black on transparent */
function logoSource(){
  const fs=160,font=`600 ${fs}px "Inter Tight", Arial, sans-serif`,g0=document.createElement('canvas').getContext('2d');g0.font=font;g0.letterSpacing='-6px';
  const m=g0.measureText('ChaosCanvas'),tw=m.width,mh=fs*.62,mw=mh*22/14,gap=fs*.22,pad=fs*.16,asc=m.actualBoundingBoxAscent||fs*.72,des=m.actualBoundingBoxDescent||fs*.02;
  const c=document.createElement('canvas');c.width=Math.ceil(pad*2+mw+gap+tw);c.height=Math.ceil(pad*2+Math.max(asc+des,mh));
  const g=c.getContext('2d'),k=mh/14,base=pad+asc,top=base-mh;g.fillStyle='#000';
  g.fillRect(pad,top,5*k,14*k);g.fillRect(pad+7*k,top+4*k,5*k,10*k);g.beginPath();g.arc(pad+18*k,top+10*k,4*k,0,7);g.fill();
  g.font=font;g.letterSpacing='-6px';g.textBaseline='alphabetic';g.fillText('ChaosCanvas',pad+mw+gap,base);
  return c;
}
const heroSplit=splitText($('#word'),{targets:WL.map(s=>s.firstChild),trigger:'load',y:'.35em',delay:60});
['.eh','.ppl h2','.sthead h2'].forEach(q=>splitText($(q)));
function initFx(){
  heroSplit.play();
  if(!window.WebGL2RenderingContext)return;
  try{
    if(MagicRings($('#heroMR'),{color:'#E39A5A',colorTwo:'#C98A5C',ringCount:7,baseRadius:.26,radiusStep:.075,expansion:.1,glow:.75,lineThickness:1.8,hoverScale:1.12,parallax:.04,opacity:.6}))document.body.classList.add('mr-on');
    MagicRings($('#outMR'),{color:'#E39A5A',colorTwo:'#C98A5C',motion:'ripple',ringCount:6,baseRadius:.12,radiusStep:.07,glow:.7,lineThickness:1.6,opacity:.55});
  }catch(e){console.warn('Magic Rings unavailable',e)}
  try{
    const src=logoSource(),lm=$('#logoMetal');lm.style.width=(26*src.width/src.height)+'px';
    lm.addEventListener('metalready',()=>lm.closest('.logo').classList.add('metal'),{once:true});
    MetallicPaint(lm,src,{color:'#E8C9B4',scale:.97,dpr:4,density:2,mouseTilt:.6,dispersion:.3});
  }catch(e){console.warn('Metallic Paint unavailable',e)}
}

/* ---------- views: Overview / Studio ---------- */
let VIEW='home';try{history.scrollRestoration='manual'}catch{}
function route(){
  const h=location.hash,v=(h==='#studio'||h.startsWith('#audit-'))?'studio':'home';
  const changed=v!==VIEW;VIEW=v;
  $('#vHome').hidden=v!=='home';$('#vStudio').hidden=v!=='studio';
  $$('.vtab').forEach(a=>a.dataset.view===v?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  document.title=v==='studio'?'Studio · ChaosCanvas-2':'ChaosCanvas-2';
  if(changed){window.scrollTo(0,0);requestAnimationFrame(()=>window.scrollTo(0,0));setTimeout(()=>window.scrollTo(0,0),80)}
  if(v==='studio'){document.body.classList.remove('ondark');$('#dock').classList.add('hide');requestAnimationFrame(()=>{setVp(S.vp);render()})}
  else requestAnimationFrame(setup);
}
function go(v){if(location.hash!=='#'+v)location.hash=v;else route()}
addEventListener('hashchange',route);
function buildLanding(){
  DEMO=drawDemo(false);const ctx=DEMO.getContext('2d',{willReadFrequently:true}),dd=ctx.getImageData(0,0,DEMO.width,DEMO.height).data;
  HM=sobel(dd,DEMO.width,DEMO.height);HEAT=heatCanvas(HM);
  WIRE=recolor(DEMO,(d,i)=>{const y=d[i]*.299+d[i+1]*.587+d[i+2]*.114,v=255-(255-y)*.5;d[i]=d[i+1]=d[i+2]=v});
  lensArt($('#bigC'),true);lensArt($('#phC'),true);lensArt($('#oW'),false);lensArt($('#oH'),true);
  $('#si0').src=DEMO.toDataURL('image/jpeg',.85);
  $('#si1').src=recolor(DEMO,(d,i)=>{const r=d[i],g=d[i+1],b=d[i+2];d[i]=.567*r+.433*g;d[i+1]=.558*r+.442*g;d[i+2]=.242*g+.758*b}).toDataURL('image/jpeg',.85);
  const after=drawDemo(true).getContext('2d').getImageData(0,0,DEMO.width,DEMO.height).data;
  $('#si2').src=recolor(DEMO,(d,i)=>{const df=Math.max(Math.abs(d[i]-after[i]),Math.abs(d[i+1]-after[i+1]),Math.abs(d[i+2]-after[i+2]));if(df>32){d[i]=255;d[i+1]=0;d[i+2]=255}else{const y=(d[i]*.299+d[i+1]*.587+d[i+2]*.114)*.35+120;d[i]=d[i+1]=d[i+2]=y}}).toDataURL('image/jpeg',.85);
  buildChart();setup();
}

/* boot */
new ResizeObserver(()=>overlay()).observe(ov);
function boot(){
  buildLanding();initFx();demo();renderPins();setVp('desktop');tab(store.get('cc2-tab','inspect'));audit();loadHash();route();
}
(document.fonts?document.fonts.ready:Promise.resolve()).then(boot,boot);
}
