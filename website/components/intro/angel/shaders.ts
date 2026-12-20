/**
 * Custom GLSL shaders for The Fallens — Fallen Angel 3D Cinematic Intro.
 * Zero samurai, zero katana, zero static images — 100% real-time WebGL shaders.
 */

export const BLOOD_MOON_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPosition.xyz);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const BLOOD_MOON_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPulse;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = rot * p * 2.05;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;

    float z = sqrt(max(0.0, 1.0 - r * r));
    vec2 sphereUv = p / (0.65 + 0.35 * z);

    float craters = fbm(sphereUv * 3.6 + vec2(0.4, -0.2));
    float fine = fbm(sphereUv * 9.5 + vec2(-1.1, 0.7));
    float maria = smoothstep(0.32, 0.72, fbm(sphereUv * 1.9 + vec2(1.7, -0.9)));

    float cloudDrift = fbm(vec2(sphereUv.x * 1.7 + uTime * 0.032, sphereUv.y * 2.3 - uTime * 0.01));
    float cloudMask = smoothstep(0.44, 0.78, cloudDrift) * 0.52;

    float fresnel = pow(1.0 - max(0.0, z), 2.35);

    vec3 deepBlood = vec3(0.24, 0.015, 0.025);
    vec3 crimsonCore = vec3(0.76, 0.055, 0.09);
    vec3 moltenEdge = vec3(1.0, 0.24, 0.14);

    float surface = mix(craters, fine, 0.34);
    vec3 col = mix(deepBlood, crimsonCore, surface * (0.55 + 0.45 * (1.0 - maria)));
    col = mix(col, moltenEdge, fresnel * (0.85 + 0.45 * uPulse));
    col *= 1.0 - cloudMask * 0.72;

    float edgeAlpha = smoothstep(1.0, 0.96, r);
    gl_FragColor = vec4(col * (1.12 + uPulse * 0.42), edgeAlpha * uOpacity);
  }
`;

export const MOON_CORONA_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const MOON_CORONA_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPulse;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float d = length(p);
    float angle = atan(p.y, p.x);

    float wisps = noise(vec2(angle * 3.0 + uTime * 0.08, d * 4.5 - uTime * 0.14));
    float inner = exp(-max(0.0, d - 0.36) * 5.2);
    float outer = exp(-d * 2.3) * (0.55 + 0.45 * wisps);

    vec3 col = mix(vec3(0.45, 0.02, 0.05), vec3(1.0, 0.16, 0.12), inner);
    float alpha = clamp((inner * 0.85 + outer * 0.42) * smoothstep(1.0, 0.42, d), 0.0, 1.0);
    gl_FragColor = vec4(col * (1.0 + uPulse * 0.9), alpha * uOpacity);
  }
`;

export const SKY_STORM_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const SKY_STORM_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uFlash;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(41.1, 289.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.08 + vec2(1.7, -2.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 p = vUv;
    vec2 centered = p - vec2(0.5, 0.54);
    float distMoon = length(centered * vec2(1.5, 1.0));

    float c1 = fbm(vec2(p.x * 3.8 + uTime * 0.035, p.y * 2.2));
    float c2 = fbm(vec2(p.x * 7.1 - uTime * 0.022, p.y * 4.1 + 1.8));
    float cloud = smoothstep(0.28, 0.85, c1 * 0.65 + c2 * 0.35);

    vec3 abyss = vec3(0.012, 0.010, 0.016);
    vec3 bloodMist = vec3(0.42, 0.028, 0.055);
    vec3 lightningGlow = vec3(0.95, 0.14, 0.22);

    float horizon = pow(clamp(1.0 - p.y, 0.0, 1.0), 2.1);
    float moonScatter = exp(-distMoon * 2.4);

    vec3 col = abyss;
    col += bloodMist * cloud * (0.28 + 0.72 * moonScatter + horizon * 0.45);
    col += lightningGlow * uFlash * cloud * 0.75;
    col += vec3(0.18, 0.015, 0.03) * horizon * 0.8;

    gl_FragColor = vec4(col, uOpacity);
  }
`;

export const SHOCKWAVE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const SHOCKWAVE_FRAGMENT = /* glsl */ `
  uniform float uProgress;
  uniform float uIntensity;
  uniform float uTime;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float d = length(p);
    float ang = atan(p.y, p.x);

    float warp = (noise(vec2(ang * 5.0 + uTime * 2.0, uProgress * 6.0)) - 0.5) * 0.08;
    float radius = mix(0.04, 1.18, uProgress);
    float ringWidth = mix(0.14, 0.045, uProgress);
    float ring = exp(-pow((d + warp - radius) / ringWidth, 2.0));

    float fade = (1.0 - smoothstep(0.55, 1.0, uProgress)) * uIntensity;
    vec3 col = mix(vec3(0.85, 0.04, 0.12), vec3(1.0, 0.55, 0.35), ring * ring);

    gl_FragColor = vec4(col * 2.2, clamp(ring * fade, 0.0, 1.0));
  }
`;

export const WING_SLASH_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const WING_SLASH_FRAGMENT = /* glsl */ `
  uniform float uProgress;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float arc1 = abs(p.y - (p.x * 0.32 - 0.12 * sin(p.x * 3.1415)));
    float arc2 = abs(p.y + (p.x * 0.32 + 0.12 * sin(p.x * 3.1415)));

    float sweepMask = smoothstep(-1.0, 0.0, -abs(p.x) + uProgress * 1.45);
    float beam1 = exp(-arc1 * mix(22.0, 8.0, uProgress));
    float beam2 = exp(-arc2 * mix(22.0, 8.0, uProgress));
    float combined = max(beam1, beam2) * sweepMask;

    vec3 core = vec3(1.0, 0.85, 0.82);
    vec3 crimson = vec3(0.95, 0.05, 0.14);
    vec3 col = mix(crimson, core, smoothstep(0.5, 0.95, combined));

    gl_FragColor = vec4(col * 2.4, clamp(combined * uOpacity, 0.0, 1.0));
  }
`;

export const ROBE_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uWind;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float droop = smoothstep(0.0, 1.0, 1.0 - uv.y);
    float ripple =
      sin(pos.x * 2.4 + uTime * 3.2) * 0.12 +
      cos(pos.y * 3.1 - uTime * 4.4) * 0.09 +
      sin((pos.x + pos.y) * 5.0 + uTime * 6.0) * 0.035;
    pos.z -= ripple * droop * (0.65 + uWind * 1.45);
    pos.x += sin(uTime * 1.8 + pos.y * 1.5) * 0.08 * droop * uWind;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

export const ROBE_FRAGMENT = /* glsl */ `
  uniform float uRimPower;
  uniform float uFlash;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  void main() {
    float shred = hash(vec2(floor(vUv.x * 26.0), 1.0)) * 0.24 +
                  sin(vUv.x * 38.0) * 0.05;
    if (vUv.y < shred) discard;

    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewPos);
    float fresnel = pow(1.0 - abs(dot(N, V)), 2.2);

    vec3 obsidian = vec3(0.025, 0.022, 0.032);
    vec3 crimsonRim = vec3(0.86, 0.06, 0.14) * (uRimPower + uFlash * 1.8);
    vec3 col = obsidian + crimsonRim * fresnel;

    gl_FragColor = vec4(col, 1.0);
  }
`;

export const POST_FX_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const POST_FX_FRAGMENT = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform float uChromatic;
  uniform float uRedFlash;
  uniform float uDistortion;
  uniform float uVignette;
  uniform float uTime;
  varying vec2 vUv;

  float rand(vec2 co) {
    return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
  }

  void main() {
    vec2 center = vUv - 0.5;
    float dist = length(center);

    vec2 uv = vUv + normalize(center + 0.0001) * sin(dist * 18.0 - uTime * 14.0) * uDistortion * exp(-dist * 2.2);

    vec2 ca = center * uChromatic;
    float r = texture2D(tDiffuse, uv + ca).r;
    float g = texture2D(tDiffuse, uv).g;
    float b = texture2D(tDiffuse, uv - ca).b;
    vec3 col = vec3(r, g, b);

    col = mix(col, vec3(0.95, 0.08, 0.15), uRedFlash);
    float grain = (rand(uv * 520.0 + uTime * 17.0) - 0.5) * 0.032;
    col += grain;

    float vig = 1.0 - smoothstep(0.32, 0.92, dist) * uVignette;
    col *= vig;

    gl_FragColor = vec4(max(col, 0.0), 1.0);
  }
`;
