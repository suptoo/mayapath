// Cinematic picture: filmic tone mapping, bloom, and a colour grade with vignette, grain and damage flash.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const Grade = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, damage: { value: 0 }, grey: { value: 0 }, punch: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time, damage, grey, punch; varying vec2 vUv;
    void main(){
      vec2 d = vUv - 0.5;
      float r = dot(d, d);
      vec2 shift = d * (0.0018 + punch * 0.02) * (0.3 + r * 3.0);
      vec3 c = vec3(texture2D(tDiffuse, vUv + shift).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - shift).b);
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(l), c, 1.16);
      c += mix(vec3(-0.012, 0.006, 0.03), vec3(0.03, 0.008, -0.022), smoothstep(0.15, 0.8, l));
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.18);
      c *= 1.0 - smoothstep(0.12, 0.62, r) * 0.55;
      c = mix(c, vec3(0.75, 0.02, 0.05), damage * smoothstep(0.05, 0.42, r));
      c = mix(c, vec3(dot(c, vec3(0.299, 0.587, 0.114))) * vec3(1.05, 0.95, 0.9), grey);
      c += (fract(sin(dot(vUv * 913.0 + fract(time), vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.026;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export function createFx(renderer, scene, camera) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 2 });
  const composer = new EffectComposer(renderer, target);
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.55, 0.82);
  const grade = new ShaderPass(Grade);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  composer.addPass(grade);
  let high = true;
  return {
    uniforms: grade.uniforms,
    setQuality(q) { high = q !== 'low'; },
    setSize(w, h, ratio) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      composer.setPixelRatio(ratio);
      composer.setSize(w, h);
    },
    render(dt) {
      grade.uniforms.time.value += dt;
      if (high) composer.render(dt);
      else renderer.render(scene, camera);
    },
  };
}
