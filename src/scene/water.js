// 水面：高画质用实时倒影（Reflector），轻量模式只映天色
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { U } from './materials.js';

export const WATER_U = {
  uDeep: { value: new THREE.Color(0x3d5f55) },
  uSky: { value: new THREE.Color(0xb8c8cc) },
  uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.3).normalize() },
  uSunCol: { value: new THREE.Color(1, 0.95, 0.85) },
  uRain: { value: 0 },
  uIce: { value: 0 },
};

const VERT = /* glsl */ `
  uniform mat4 textureMatrix;
  varying vec4 vUv;
  varying vec3 vWP;
  #include <common>
  #include <fog_pars_vertex>
  void main() {
    vUv = textureMatrix * vec4(position, 1.0);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWP = wp.xyz;
    vec4 mvPosition = viewMatrix * wp;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const FRAG = /* glsl */ `
  uniform vec3 color;
  uniform sampler2D tDiffuse;
  uniform float uTime, uReflect, uRain, uIce;
  uniform vec3 uDeep, uSky, uSunDir, uSunCol;
  varying vec4 vUv;
  varying vec3 vWP;
  #include <common>
  #include <fog_pars_fragment>
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float hgt(vec2 p) {
    float t = uTime;
    // 斜向连续波叠加，避免格点噪声的轴向导数在高光中显出方块。
    float h = sin(dot(p, vec2(0.72, 0.43)) + t * 0.7) * 0.18
            + sin(dot(p, vec2(-0.38, 1.12)) - t * 0.9) * 0.09
            + sin(dot(p, vec2(1.71, 0.91)) + t * 1.3) * 0.035;
    // 雨点涟漪
    vec2 cell = floor(p * 0.9), fp = fract(p * 0.9) - 0.5;
    float ph = h2(cell) * 6.28 + t * 2.2;
    float r = length(fp - (vec2(h2(cell + 3.1), h2(cell + 7.7)) - 0.5) * 0.5);
    h += uRain * sin(r * 40.0 - ph * 3.0) * exp(-r * 7.0) * (0.5 + 0.5 * sin(ph)) * 0.25;
    return h;
  }
  void main() {
    vec2 p = vWP.xz;
    // 像素足迹：远处/斜视时波纹细节小于像素，压低法线幅度、放宽高光，免得闪成噪点方块
    float fp = length(fwidth(p));
    float e = max(0.12, fp), h0 = hgt(p);
    float amp = mix(0.32, 0.05, uIce) / (1.0 + fp * 6.0);
    vec3 n = normalize(vec3(-(hgt(p + vec2(e, 0.0)) - h0) / e * amp, 1.0, -(hgt(p + vec2(0.0, e)) - h0) / e * amp));
    vec3 V = normalize(cameraPosition - vWP);
    float fres = 0.03 + 0.97 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
    vec3 refl = uSky;
    if (uReflect > 0.5) {
      vec4 uv = vUv;
      uv.xy += n.xz * 0.03 * uv.w;
      refl = texture2DProj(tDiffuse, uv).rgb;
    }
    vec3 deep = mix(uDeep, vec3(0.72, 0.8, 0.84), uIce);
    vec3 col = mix(deep, refl, clamp(0.16 + fres * 0.95, 0.0, 1.0) * (1.0 - uIce * 0.6));
    vec3 H = normalize(uSunDir + V);
    float shin = mix(240.0, 24.0, smoothstep(0.03, 0.5, fp));
    col += uSunCol * pow(max(dot(n, H), 0.0), shin) * (shin + 8.0) / 248.0 * (1.4 - uIce);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

const SHADER = {
  name: 'GardenWater',
  uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
    uTime: { value: 0 }, uReflect: { value: 0 },
    uDeep: { value: null }, uSky: { value: null }, uSunDir: { value: null }, uSunCol: { value: null }, uRain: { value: 0 }, uIce: { value: 0 },
  }]),
  vertexShader: VERT,
  fragmentShader: FRAG,
};

// 让材质与共享的 WATER_U / U.uTime 绑定
function bind(mat, reflect) {
  const u = mat.uniforms;
  for (const k of Object.keys(WATER_U)) u[k] = WATER_U[k];
  u.uTime = U.uTime;
  u.uReflect = { value: reflect ? 1 : 0 };
  if (!u.textureMatrix.value) u.textureMatrix.value = new THREE.Matrix4();
  mat.fog = true;
}

export function makeWater(reflect, renderer) {
  const W = 320, D = 380;
  const geo = new THREE.PlaneGeometry(W, D);
  let mesh;
  if (reflect) {
    const size = new THREE.Vector2();
    renderer.getDrawingBufferSize(size);
    mesh = new Reflector(geo, {
      shader: SHADER,
      textureWidth: Math.round(size.x * 0.5), textureHeight: Math.round(size.y * 0.5),
      clipBias: 0.002, multisample: 0,
    });
    bind(mesh.material, true);
  } else {
    const mat = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.clone(SHADER.uniforms), vertexShader: VERT, fragmentShader: FRAG });
    bind(mat, false);
    mesh = new THREE.Mesh(geo, mat);
  }
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, 0, 0);
  mesh.name = 'water';
  mesh.renderOrder = -1;
  return mesh;
}
