/**
 * "Starfield Close": a dense volume of mint/jade stars streaming toward the camera, with twinkle, a slow
 * barrel roll, scroll-driven dive, and a cursor that pushes nearby stars aside. Ported from the supplied
 * single-file spec with every constant kept; the only adaptations are that it sizes itself to its host
 * element (not the window) and reads scroll progress from the app's scroll container.
 */
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { GammaCorrectionShader } from "three/examples/jsm/shaders/GammaCorrectionShader.js";
import { CopyShader } from "three/examples/jsm/shaders/CopyShader.js";

const LAYERS = { NONE: 0, TORUS_SCENE: 1, BLOOM_SCENE: 2, ENTIRE_SCENE: 3 } as const;

const CONFIG = {
  bgColor: "#0a0a24",
  flameColor: "#aee9ff",
  flameColor2: "#c79bff",
  flameAmt: 0.2,
  colorA: "#aef6cf",
  colorB: "#5fe6a0",
  colorC: "#eafff2",
  opacity: 2,
  pointSize: 50,
  brightness: 1.85,
  drift: 2.35,
  twinkle: 1,
  spin: 0.03,
  repelRadius: 5,
  repelStrength: 0.35,
  scrollPush: 8,
  scrollDrift: 6,
  scrollSpin: 0.1,
  parallax: 0.6,
};

const COUNT = 4200;
const DEPTH = 30;

const hexToVec3 = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const VERTEX = /* glsl */ `
uniform float uTime; uniform float uSize; uniform float uDrift; uniform float uDepth; uniform float uTwinkle;
uniform vec3 uCursor; uniform float uRepelRadius; uniform float uRepelStrength; uniform float uActivity;
uniform vec3 uColorA; uniform vec3 uColorB; uniform vec3 uColorC;
attribute float aScale; attribute float aPhase; attribute float aPalette; attribute float aBright;
varying vec3 vColor; varying float vTwinkle;
void main() {
  vec3 pos = position;
  // Endless drift toward +Z with mod-wrap.
  pos.z = mod(pos.z + uDrift + (uDepth * 0.5), uDepth) - (uDepth * 0.5);

  float tw = sin(uTime * 1.6 + aPhase * 6.2831);
  vTwinkle = (1.0 - uTwinkle) + uTwinkle * (0.55 + 0.45 * tw);

  vec4 modelPosition = modelMatrix * vec4(pos, 1.0);

  vec3 toParticle = modelPosition.xyz - uCursor;
  float dist = length(toParticle);
  float falloff = smoothstep(uRepelRadius, 0.0, dist);
  modelPosition.xyz += normalize(toParticle + vec3(0.0001)) * falloff * uRepelStrength * uActivity;

  vec4 viewPosition = viewMatrix * modelPosition;
  gl_Position = projectionMatrix * viewPosition;
  gl_PointSize = uSize * aScale;
  gl_PointSize *= (1.0 / -viewPosition.z);

  vec3 base = aPalette < 0.5 ? uColorA : (aPalette < 1.5 ? uColorB : uColorC);
  vColor = base * aBright;
}`;

const FRAGMENT = /* glsl */ `
uniform float uOpacity; uniform float uBrightness;
varying vec3 vColor; varying float vTwinkle;
void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5) discard;
  float strength = pow(1.0 - d * 2.0, 4.0);
  vec3 color = mix(vec3(0.0), vColor, strength);
  gl_FragColor = vec4(color * uBrightness, strength * uOpacity * vTwinkle);
}`;

const FINAL_VERTEX = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position, 1.0); }`;

const FINAL_FRAGMENT = /* glsl */ `
uniform float iTime; uniform sampler2D tDiffuse; uniform sampler2D bloomTexture; uniform sampler2D torusTexture; uniform sampler2D haloTexture;
uniform vec3 uBg; uniform vec3 uFlameA; uniform vec3 uFlameB; uniform float uFlameAmt;
varying vec2 vUv;
vec3 warp3d(vec3 pos, float t){ float curv=.8,a=1.9,b=0.7; pos*=2.;
  pos.x+=curv*sin(t+a*pos.y)+t*b; pos.y+=curv*cos(t+a*pos.x);
  pos.y+=curv*sin(t+a*pos.z)+t*b; pos.z+=curv*cos(t+a*pos.y);
  pos.z+=curv*sin(t+a*pos.x)+t*b; pos.x+=curv*cos(t+a*pos.z);
  return 0.5+0.5*cos(pos.xyz+vec3(1,2,4)); }
void main(){
  vec2 uv = 2.*vUv - 1.;
  vec3 w = pow(warp3d(vec3(uv.x, sin(uv.y), uv.y), iTime*1.5), vec3(1.5));
  vec3 flame = 1.5*uFlameA*w.x; flame*=w.y; flame += uFlameB*w.z;
  flame *= smoothstep(0.25, 1., abs(uv.y));
  float md = smoothstep(-0.7, 1., -uv.y*uv.x); flame *= md*md;
  vec3 bg = uBg * (1.0 - 0.4 * length(uv));
  vec3 halo = texture2D(haloTexture, vUv).xyz;
  gl_FragColor = vec4(bg + flame*uFlameAmt + texture2D(bloomTexture, vUv).xyz + texture2D(torusTexture, vUv).xyz + texture2D(tDiffuse, vUv).xyz + halo, 1.);
}`;

export type StarfieldOptions = {
  canvas: HTMLCanvasElement;
  host: HTMLElement;
  /** Element whose scroll position drives the camera dive. */
  scrollEl: HTMLElement | null;
  /** Render a single settled frame instead of animating (reduced motion / animations off). */
  still: boolean;
};

/** Mounts the scene and returns a function that tears everything down. */
export function createStarfield({ canvas, host, scrollEl, still }: StarfieldOptions): () => void {
  const size = () => ({ w: Math.max(1, host.clientWidth), h: Math.max(1, host.clientHeight) });
  const pixelRatio = () => Math.min(window.devicePixelRatio || 1, 2);
  let { w, h } = size();

  const renderer = new THREE.WebGL1Renderer({ canvas, antialias: true });
  renderer.setPixelRatio(pixelRatio());
  renderer.setSize(w, h, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.Fog(0x000000, 0, 15);

  const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 80);
  camera.position.set(0, 0, 5);
  camera.layers.enable(LAYERS.TORUS_SCENE);
  camera.layers.enable(LAYERS.BLOOM_SCENE);
  camera.layers.enable(LAYERS.ENTIRE_SCENE);
  scene.add(camera);

  // --- geometry ---
  const positions = new Float32Array(COUNT * 3);
  const palette = new Float32Array(COUNT);
  const bright = new Float32Array(COUNT);
  const scales = new Float32Array(COUNT);
  const phases = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    const i3 = i * 3;
    positions[i3] = (Math.random() - 0.5) * 24;
    positions[i3 + 1] = (Math.random() - 0.5) * 16;
    positions[i3 + 2] = (Math.random() - 0.5) * 30;
    palette[i] = Math.floor(Math.random() * 3);
    bright[i] = 0.7 + Math.random() * 0.6;
    scales[i] = 0.5 + Math.pow(Math.random(), 1.4) * 2.5;
    phases[i] = Math.random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("aScale", new THREE.Float32BufferAttribute(scales, 1));
  geometry.setAttribute("aPhase", new THREE.Float32BufferAttribute(phases, 1));
  geometry.setAttribute("aPalette", new THREE.Float32BufferAttribute(palette, 1));
  geometry.setAttribute("aBright", new THREE.Float32BufferAttribute(bright, 1));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uSize: { value: CONFIG.pointSize },
      uOpacity: { value: 0 },
      uDrift: { value: 0 },
      uDepth: { value: DEPTH },
      uTwinkle: { value: CONFIG.twinkle },
      uCursor: { value: new THREE.Vector3() },
      uRepelRadius: { value: CONFIG.repelRadius },
      uRepelStrength: { value: CONFIG.repelStrength },
      uActivity: { value: 0 },
      uColorA: { value: hexToVec3(CONFIG.colorA) },
      uColorB: { value: hexToVec3(CONFIG.colorB) },
      uColorC: { value: hexToVec3(CONFIG.colorC) },
      uBrightness: { value: CONFIG.brightness },
    },
  });
  const points = new THREE.Points(geometry, material);
  points.layers.enable(LAYERS.ENTIRE_SCENE);
  const group = new THREE.Group();
  group.add(points);
  scene.add(group);

  // --- postprocessing ---
  const renderScene = new RenderPass(scene, camera);
  const mkSize = () => new THREE.Vector2(w, h);

  const torusComposer = new EffectComposer(renderer);
  torusComposer.renderToScreen = false;
  torusComposer.addPass(renderScene);
  torusComposer.addPass(new ShaderPass(GammaCorrectionShader));
  torusComposer.addPass(new UnrealBloomPass(mkSize(), 0.22, 0.2, 0));
  torusComposer.addPass(new ShaderPass(CopyShader));

  const bloomComposer = new EffectComposer(renderer);
  bloomComposer.renderToScreen = false;
  bloomComposer.addPass(renderScene);
  bloomComposer.addPass(new UnrealBloomPass(mkSize(), 0.4, 0.55, 0));
  bloomComposer.addPass(new ShaderPass(GammaCorrectionShader));

  const finalPass = new ShaderPass({
    uniforms: {
      iTime: { value: 0 },
      tDiffuse: { value: null },
      torusTexture: { value: null },
      bloomTexture: { value: null },
      haloTexture: { value: null },
      uBg: { value: hexToVec3(CONFIG.bgColor) },
      uFlameA: { value: hexToVec3(CONFIG.flameColor) },
      uFlameB: { value: hexToVec3(CONFIG.flameColor2) },
      uFlameAmt: { value: CONFIG.flameAmt },
    },
    vertexShader: FINAL_VERTEX,
    fragmentShader: FINAL_FRAGMENT,
  });
  const finalComposer = new EffectComposer(renderer);
  finalComposer.addPass(renderScene);
  finalComposer.addPass(finalPass);
  finalPass.uniforms["bloomTexture"]!.value = bloomComposer.renderTarget1.texture;
  finalPass.uniforms["torusTexture"]!.value = torusComposer.renderTarget1.texture;

  const composers = [torusComposer, bloomComposer, finalComposer];
  const applySize = () => {
    ({ w, h } = size());
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    for (const c of composers) {
      c.setPixelRatio(pixelRatio());
      c.setSize(w, h);
    }
  };

  // --- pointer ("void") ---
  const pointer = {
    ndc: new THREE.Vector2(),
    world: new THREE.Vector3(),
    activity: 0,
    active: false,
    lastMove: 0,
  };
  const mouseSmooth = { x: 0, y: 0 };
  const onMove = (e: MouseEvent) => {
    const r = host.getBoundingClientRect();
    const inside =
      e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    pointer.active = inside;
    if (!inside) return;
    pointer.ndc.set(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      -(((e.clientY - r.top) / r.height) * 2 - 1),
    );
    pointer.lastMove = performance.now();
  };
  const onLeave = () => {
    pointer.active = false;
  };
  window.addEventListener("mousemove", onMove, { passive: true });
  document.addEventListener("mouseleave", onLeave);

  const target = new THREE.Vector3();
  const ray = new THREE.Vector3();
  const updatePointer = () => {
    if (pointer.active) {
      camera.updateMatrixWorld();
      ray.set(pointer.ndc.x, pointer.ndc.y, 0.5).unproject(camera);
      ray.sub(camera.position).normalize();
      const t = -camera.position.z / ray.z;
      if (Math.abs(ray.z) > 1e-4 && t > 0 && Number.isFinite(t))
        target.copy(camera.position).addScaledVector(ray, t);
      else target.set(0, 0, 0);
    } else target.set(0, 0, 0);
    pointer.world.lerp(target, 0.12);
    const idle = (performance.now() - pointer.lastMove) / 1000;
    const want = pointer.active && idle < 3 ? 1 : 0;
    pointer.activity += (want - pointer.activity) * 0.06;
  };

  // --- scroll (double damped) ---
  let scrollTarget = 0;
  let scrollSmooth = 0;
  let scrollCurrent = 0;
  const readScroll = () => {
    if (!scrollEl) return;
    const max = scrollEl.scrollHeight - scrollEl.clientHeight;
    scrollTarget = max > 0 ? clamp(scrollEl.scrollTop / max, 0, 1) : 0;
  };
  scrollEl?.addEventListener("scroll", readScroll, { passive: true });
  readScroll();

  const ro = new ResizeObserver(() => {
    applySize();
    readScroll();
  });
  ro.observe(host);

  // --- frame ---
  const appearStart = performance.now();
  let t0 = performance.now() / 1000;
  let raf = 0;
  let disposed = false;

  const frame = (settled: boolean) => {
    const now = performance.now();
    finalPass.uniforms["iTime"]!.value = now / 1000;

    scrollSmooth = lerp(scrollSmooth, scrollTarget, 0.1);
    scrollCurrent = lerp(scrollCurrent, scrollSmooth, 0.06);
    mouseSmooth.x = lerp(mouseSmooth.x, pointer.active ? pointer.ndc.x : 0, 0.06);
    mouseSmooth.y = lerp(mouseSmooth.y, pointer.active ? pointer.ndc.y : 0, 0.06);
    updatePointer();

    const scroll = scrollCurrent;
    const m = mouseSmooth;
    const t = now / 1000;
    const dt = Math.min(0.05, t - t0);
    t0 = t;
    const u = material.uniforms;
    u["uTime"]!.value = t;
    u["uDrift"]!.value += dt * (CONFIG.drift + scroll * CONFIG.scrollDrift);
    u["uCursor"]!.value.copy(pointer.world);
    u["uActivity"]!.value = pointer.activity;
    camera.position.set(
      m.x * CONFIG.parallax,
      m.y * CONFIG.parallax,
      5 - scroll * CONFIG.scrollPush,
    );
    camera.lookAt(m.x * CONFIG.parallax, m.y * CONFIG.parallax, -10);
    const fade = settled ? 1 : clamp((now - appearStart - 300) / 1400, 0, 1);
    u["uOpacity"]!.value = fade * CONFIG.opacity;
    group.rotation.z += dt * (CONFIG.spin + scroll * CONFIG.scrollSpin);

    camera.layers.set(LAYERS.TORUS_SCENE);
    torusComposer.render();
    camera.layers.set(LAYERS.BLOOM_SCENE);
    bloomComposer.render();
    camera.layers.set(LAYERS.ENTIRE_SCENE);
    finalComposer.render();
  };

  if (still) {
    // One settled frame: fully faded in, no motion afterwards.
    frame(true);
  } else {
    const loop = () => {
      if (disposed) return;
      raf = requestAnimationFrame(loop);
      frame(false);
    };
    raf = requestAnimationFrame(loop);
  }

  return () => {
    disposed = true;
    cancelAnimationFrame(raf);
    ro.disconnect();
    window.removeEventListener("mousemove", onMove);
    document.removeEventListener("mouseleave", onLeave);
    scrollEl?.removeEventListener("scroll", readScroll);
    geometry.dispose();
    material.dispose();
    for (const c of composers) {
      c.renderTarget1.dispose();
      c.renderTarget2.dispose();
    }
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
