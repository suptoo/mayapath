// The killing blow on a chief enemy, staged like a film: the foe reels, the prince leaps, one golden
// cut lands, and the body goes down while the camera circles. main.js drives it and reads the camera.
import * as THREE from 'three';
import { animate } from './chars.js';
import * as audio from './audio.js';

const V = THREE.Vector3;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (v) => v * v * (3 - 2 * v);
const span = (t, a, b) => clamp01((t - a) / (b - a));
const idle = { speed: 0, attack: -1, roll: -1, hurt: 0, dead: -1, cast: -1 };
const HIT = 1.55, END = 5.2;

export function createFinisher({ scene, battle, hooks }) {
  let f = null;
  const glow = new THREE.PointLight(0xffc860, 0, 16, 1.6);
  const count = 260;
  const emberPos = new Float32Array(count * 3), emberVel = [];
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const embers = new THREE.Points(emberGeo, new THREE.PointsMaterial({ color: 0xffa040, size: 0.09, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  embers.frustumCulled = false;

  function start(boss) {
    const h = battle.hero, k = Math.max(1, boss.size || 1);
    const to = boss.pos.clone(); to.y = 0;
    const dir = h.pos.clone().sub(to); dir.y = 0;
    if (dir.lengthSq() < 0.01) dir.set(-1, 0, 0);
    dir.normalize();
    const strikeAt = to.clone().addScaledVector(dir, 1.15 * k);
    // the camera always stands on the open side of the road
    const side = new V(-dir.z, 0, dir.x);
    if (side.z < 0) side.negate();
    if (side.z < 0.45) { side.z = 0.45; side.normalize(); }
    const yaw = Math.atan2(to.x - strikeAt.x, to.z - strikeAt.z);
    f = { t: 0, boss, k, to, from: h.pos.clone(), strikeAt, side, dir, yaw, hit: false, leapt: false, thud: false, ember: 0 };
    boss.corpse = true; boss.rig.root.visible = true;
    h.attack = -1; h.cast = -1; h.roll = -1; h.queued = false; h.inv = 0;
    h.rig.root.visible = true;
    scene.add(glow, embers);
    emberPos.fill(-50);
    for (let i = 0; i < count; i++) emberVel[i] = { life: 0, v: new V() };
    audio.play('wisp');
  }

  function update(dt) {
    const h = battle.hero, b = f.boss;
    // time drags around the blow
    const rate = f.t > HIT && f.t < HIT + 0.5 ? 0.35 : 1;
    f.t += dt * rate;
    const t = f.t, sdt = dt * rate;

    // ---------------- the prince
    const u = ease(span(t, 0.7, HIT));
    h.pos.lerpVectors(f.from, f.strikeAt, u);
    h.pos.y = Math.sin(u * Math.PI) * 1.5 * f.k;
    h.yaw = f.yaw;
    h.rig.root.rotation.y = h.yaw;
    let attack = -1;
    if (t < HIT - 0.12) attack = 0.001;                       // blade raised high
    else if (t < HIT + 0.5) attack = span(t, HIT - 0.12, HIT + 0.2) * 0.75;
    animate(h.rig, sdt, { ...idle, speed: 0, attack, style: 2 });
    if (t > 0.7 && !f.leapt) { f.leapt = true; audio.play('heavy'); }

    // ---------------- the foe
    if (t < HIT) {
      animate(b.rig, sdt, { ...idle, hurt: 0.35 + Math.sin(t * 9) * 0.25 });
      b.rig.root.rotation.y = f.yaw + Math.PI;
    } else {
      b.dead = (t - HIT) * 0.5;
      animate(b.rig, sdt, { ...idle, dead: Math.min(b.dead, 1.2) });
      b.rig.root.position.copy(f.to).addScaledVector(f.dir, -0.9 * f.k * ease(span(t, HIT, HIT + 1.1)));
    }
    if (t > HIT + 1.25 && !f.thud) {
      f.thud = true;
      audio.play('slam'); hooks.shake(0.55);
      battle.burst(b.pos, 0x8a7460, 34, 5);
    }

    // ---------------- the blow
    if (t >= HIT && !f.hit) {
      f.hit = true;
      hooks.flash(); hooks.shake(0.9);
      audio.play('slam'); audio.play('roar');
      for (const style of [2, 1]) battle.swingFx(h.pos, h.yaw, 1.6 * f.k, style === 2 ? 0xfff0b0 : 0xffb030, style);
      for (const fx of battle.fx.slice(-2)) fx.life = 0.32;
      battle.burst(f.to, 0xffc860, 40, 9);
    }

    // embers pouring out of the wound
    f.ember += sdt * (t > HIT && t < END - 0.6 ? 110 : 0);
    for (let i = 0; i < count; i++) {
      const e = emberVel[i];
      if (e.life <= 0 && f.ember >= 1) {
        f.ember -= 1;
        e.life = 0.8 + Math.random() * 1.4;
        const along = Math.random() * 1.6 * f.k;
        emberPos.set([b.pos.x - f.dir.x * along + (Math.random() - 0.5) * 0.7, 0.2 + Math.random() * 0.8 * f.k, b.pos.z - f.dir.z * along + (Math.random() - 0.5) * 0.7], i * 3);
        e.v.set((Math.random() - 0.5) * 0.9, 0.7 + Math.random() * 1.6, (Math.random() - 0.5) * 0.9);
      }
      if (e.life > 0) {
        e.life -= sdt;
        emberPos[i * 3] += e.v.x * sdt; emberPos[i * 3 + 1] += e.v.y * sdt; emberPos[i * 3 + 2] += e.v.z * sdt;
        if (e.life <= 0) emberPos[i * 3 + 1] = -50;
      }
    }
    emberGeo.attributes.position.needsUpdate = true;
    glow.position.set(f.to.x, 1.6 * f.k, f.to.z + 0.8);
    glow.intensity = t < HIT ? span(t, 0, HIT) * 14 : 30 * (1 - span(t, HIT, HIT + 1.4)) + 10 * (1 - span(t, HIT + 1.4, END));

    for (const o of battle.enemies) if (o !== b && o.dead >= 0) { o.dead += sdt; animate(o.rig, sdt, { ...idle, dead: o.dead }); }
    battle.tickFx(sdt);
    return t >= END;
  }

  // where the lens should be this frame
  function shot(pos, look) {
    const { t, k, to, side, dir, strikeAt } = f;
    const mid = to.clone().add(strikeAt).multiplyScalar(0.5);
    const around = (center, angle, dist, height) => {
      const c = Math.cos(angle), s = Math.sin(angle);
      pos.set(center.x + (side.x * c + dir.x * s) * dist, height, center.z + (side.z * c + dir.z * s) * dist);
    };
    if (t < 0.7) {                       // low behind the prince's shoulder, the foe towering
      around(mid, 1.0 - t * 0.2, 4.6 * k + t * -0.4, 1.0);
      look.set(to.x, 1.5 * k, to.z);
    } else if (t < HIT + 0.55) {         // side on for the leap and the cut
      around(mid, 0.12, 5.2 * k - span(t, HIT, HIT + 0.55) * 1.1, 1.25);
      look.set(mid.x, 1.5 * k, mid.z);
    } else {                             // slow circle over the fallen
      const a = span(t, HIT + 0.55, END);
      around(to, -0.55 + a * 1.1, (3.8 + a * 2.6) * k, 1.1 + ease(a) * 3.2);
      look.set(to.x - dir.x * 0.7 * k, 0.7, to.z - dir.z * 0.7 * k);
    }
  }

  function end() {
    if (!f) return;
    const h = battle.hero;
    if (h) { h.pos.copy(f.strikeAt); h.pos.y = 0; h.inv = 0.8; }
    f.boss.dead = Math.max(f.boss.dead, 1.2);
    scene.remove(glow, embers);
    f = null;
  }

  return { start, update, shot, end, get active() { return !!f; } };
}
