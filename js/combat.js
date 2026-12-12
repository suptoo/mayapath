// The two brothers, their enemies, bosses, projectiles, pickups and effects.
import * as THREE from 'three';
import { makeCharacter, animate, makeBhomra, toon } from './chars.js';
import { HALF_Z } from './world.js';
import * as audio from './audio.js';

const V = THREE.Vector3;
const clamp = THREE.MathUtils.clamp;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const turn = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * Math.min(1, k);

export const HEROES = {
  lal: { name: 'লালকমল', speed: 6.2, dmg: [16, 18, 34], reach: 2.3, rate: [0.32, 0.32, 0.5], special: 'ঘূর্ণি তলোয়ার' },
  nil: { name: 'নীলকমল', speed: 5.6, dmg: [21, 24, 46], reach: 2.2, rate: [0.42, 0.42, 0.66], special: 'রাক্ষস গর্জন' },
};

const FOES = {
  mamdo:    { name: 'মামদো ভূত', hp: 46, speed: 2.7, dmg: 9, reach: 1.5, wind: 0.62, cool: 1.5, coins: 2 },
  petni:    { name: 'শাঁকচুন্নি', hp: 40, speed: 2.4, dmg: 11, reach: 9, wind: 0.75, cool: 2.4, coins: 3, ranged: true },
  mecho:    { name: 'মেছো ভূত', hp: 52, speed: 3.6, dmg: 11, reach: 1.6, wind: 0.45, cool: 1.3, coins: 3 },
  khokkhos: { name: 'খোক্ষস', hp: 62, speed: 3.2, dmg: 13, reach: 4.6, wind: 0.6, cool: 2.0, coins: 4, leap: true },
  rakshas:  { name: 'রাক্ষস', hp: 150, speed: 2.0, dmg: 24, reach: 2.5, wind: 0.95, cool: 2.2, coins: 8, heavy: true },
  brahmo:      { name: 'ব্রহ্মদৈত্য', hp: 620, speed: 2.3, dmg: 18, reach: 3.2, wind: 0.95, cool: 1.7, coins: 40, boss: true, summon: 'mamdo' },
  khokkhosBoss:{ name: 'খোক্ষস সর্দার', hp: 780, speed: 2.9, dmg: 20, reach: 3.1, wind: 0.85, cool: 1.5, coins: 55, boss: true, summon: 'khokkhos' },
  queen:       { name: 'রাক্ষসী রানী', hp: 1, speed: 2.6, dmg: 20, reach: 3, wind: 0.9, cool: 1.6, coins: 90, boss: true, summon: 'mamdo', bhomra: 520 },
};

const ringGeo = new THREE.RingGeometry(0.82, 1, 36).rotateX(-Math.PI / 2);
const discGeo = new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2);
const arcGeo = new THREE.RingGeometry(0.55, 1, 24, 1, -Math.PI / 2 - 1.15, 2.3).rotateX(-Math.PI / 2);
const bitGeo = new THREE.TetrahedronGeometry(0.11);
const glowMat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

export class Battle {
  constructor(scene, hooks) {
    this.scene = scene;
    this.hooks = hooks;            // { toast, damageNumber, coins, shake, treasure }
    this.enemies = [];
    this.shots = [];
    this.fx = [];
    this.pickups = [];
    this.hazards = [];
    this.bounds = { min: -2, max: 20 };
    this.diff = 1;
    this.hitStop = 0;
    this.hero = null;
  }

  // ------------------------------------------------------------ hero
  createHero(stats, x) {
    const rigs = { lal: makeCharacter('lal'), nil: makeCharacter('nil') };
    const holder = new THREE.Group();
    for (const k in rigs) holder.add(rigs[k].root);
    const aura = new THREE.Mesh(ringGeo, glowMat(0xffd060, 0.8));
    aura.scale.setScalar(0.72);
    aura.position.y = 0.05;
    holder.add(aura);
    holder.position.set(x, 0, 0);
    this.scene.add(holder);
    const hp = stats.maxHp;
    this.hero = {
      holder, rigs, aura, pos: holder.position, yaw: Math.PI / 2, who: 'lal',
      hp: { lal: hp, nil: hp }, max: hp, power: stats.power, meter: 0,
      attack: -1, attackDur: 0, combo: 0, comboT: 0, queued: false, hitDone: true, style: 0,
      roll: -1, inv: 0, hurt: 0, cast: -1, swapCd: 0, speed: 0, dead: -1,
    };
    this.setWho('lal');
    return this.hero;
  }

  setWho(who) {
    const h = this.hero;
    h.who = who;
    h.rigs.lal.root.visible = who === 'lal';
    h.rigs.nil.root.visible = who === 'nil';
    h.aura.material.color.setHex(who === 'lal' ? 0xff7040 : 0x50b0ff);
  }

  swap(forced = false) {
    const h = this.hero;
    const other = h.who === 'lal' ? 'nil' : 'lal';
    if (h.hp[other] <= 0 || (!forced && (h.swapCd > 0 || h.dead >= 0))) return false;
    this.setWho(other);
    h.swapCd = 1.2;
    h.attack = -1; h.cast = -1; h.queued = false;
    h.inv = Math.max(h.inv, forced ? 1.5 : 0.35);
    this.burst(h.pos, other === 'lal' ? 0xff8040 : 0x60b0ff, 22, 4);
    audio.play('swap');
    return true;
  }

  updateHero(dt, input, locked) {
    const h = this.hero, def = HEROES[h.who];
    h.swapCd -= dt; h.inv -= dt; h.hurt = Math.max(0, h.hurt - dt * 4); h.comboT -= dt;
    const bench = h.who === 'lal' ? 'nil' : 'lal';
    if (h.hp[bench] > 0) h.hp[bench] = Math.min(h.max, h.hp[bench] + dt * 1.6);   // the resting brother recovers

    let mx = locked ? 0 : input.x, mz = locked ? 0 : input.z;
    const moving = Math.hypot(mx, mz) > 0.12;
    if (h.dead >= 0) { h.dead += dt; mx = mz = 0; }
    else if (!locked) {
      const p = input.pressed;
      if (p.has('swap')) this.swap();
      if (p.has('roll') && h.roll < 0 && h.cast < 0) {
        h.roll = 0; h.attack = -1; h.queued = false; h.inv = Math.max(h.inv, 0.42);
        if (moving) h.yaw = Math.atan2(mx, mz);
        audio.play('roll');
      }
      if (p.has('attack') && h.roll < 0 && h.cast < 0) {
        if (h.attack < 0) this.startAttack(moving); else if (h.attack > 0.35) h.queued = true;
      }
      if (p.has('special') && h.meter >= 100 && h.roll < 0 && h.cast < 0) this.special();
    }

    let speed = 0;
    if (h.roll >= 0) {
      h.roll += dt / 0.46;
      speed = 11;
      h.pos.x += Math.sin(h.yaw) * speed * dt;
      h.pos.z += Math.cos(h.yaw) * speed * dt;
      if (h.roll >= 1) h.roll = -1;
    } else if (h.dead < 0 && moving) {
      const slow = h.attack >= 0 ? 0.22 : h.cast >= 0 ? (h.who === 'lal' ? 0.6 : 0) : 1;
      speed = def.speed * Math.min(1, Math.hypot(mx, mz)) * slow;
      const l = Math.hypot(mx, mz);
      h.pos.x += (mx / l) * speed * dt;
      h.pos.z += (mz / l) * speed * dt;
      if (h.attack < 0 && h.cast < 0) h.yaw = turn(h.yaw, Math.atan2(mx, mz), dt * 16);
    }
    h.speed = speed;

    if (h.attack >= 0) {
      h.attack += dt / h.attackDur;
      if (!h.hitDone && h.attack > 0.36) {
        h.hitDone = true;
        const heavy = h.style === 2;
        this.swingFx(h.pos, h.yaw, def.reach + (heavy ? 0.5 : 0), h.who === 'lal' ? 0xffc070 : 0x80c8ff, h.style);
        this.strike(h.pos, h.yaw, def.reach + (heavy ? 0.5 : 0), heavy ? 2.2 : 1.45, def.dmg[h.style] * h.power, heavy ? 9 : 4, 7);
      }
      if (h.attack >= 1) { h.attack = -1; if (h.queued) { h.queued = false; this.startAttack(moving); } }
    }
    if (h.cast >= 0) {
      h.cast += dt / 0.85;
      if (h.who === 'lal') {                      // whirlwind: repeated hits all round
        const tick = Math.floor(h.cast * 4);
        if (tick > h.castTick && tick <= 4) {
          h.castTick = tick;
          this.strike(h.pos, h.yaw, 3.8, 7, 24 * h.power, 7, 0);
          this.ringFx(h.pos, 3.8, 0xffb040, 0.3);
          audio.play('swing');
        }
      }
      if (h.cast >= 1) h.cast = -1;
    }

    h.pos.x = clamp(h.pos.x, this.bounds.min, this.bounds.max);
    h.pos.z = clamp(h.pos.z, -HALF_Z, HALF_Z);
    h.holder.rotation.y = 0;
    const rig = h.rigs[h.who];
    rig.root.rotation.y = h.yaw;
    rig.root.visible = !(h.inv > 0 && h.roll < 0 && h.dead < 0 && Math.floor(h.inv * 14) % 2);
    animate(rig, dt, {
      speed: h.roll >= 0 ? 0 : h.speed, attack: h.attack, style: h.cast >= 0 && h.who === 'lal' ? 3 : h.style,
      roll: h.roll, hurt: h.hurt, dead: h.dead, cast: h.cast >= 0 && h.who === 'nil' ? h.cast : -1,
    });
    if (h.cast >= 0 && h.who === 'lal') animate(rig, 0, { speed: h.speed, attack: h.cast, style: 3, roll: -1, dead: -1, cast: -1 });
  }

  startAttack(moving) {
    const h = this.hero, def = HEROES[h.who];
    h.style = h.comboT > 0 ? (h.combo + 1) % 3 : 0;
    h.combo = h.style;
    h.attack = 0;
    h.attackDur = def.rate[h.style];
    h.comboT = h.attackDur + 0.45;
    h.hitDone = false;
    // soft lock-on so attacks land where the player means them to
    const t = this.nearest(h.pos, moving ? 3.4 : 4.6);
    if (t) h.yaw = yawTo(h.pos, t.pos);
    h.pos.x += Math.sin(h.yaw) * 0.25;
    h.pos.z += Math.cos(h.yaw) * 0.25;
    audio.play(h.style === 2 ? 'heavy' : 'swing');
  }

  special() {
    const h = this.hero;
    h.meter = 0;
    h.cast = 0; h.castTick = 0; h.attack = -1;
    h.inv = Math.max(h.inv, 0.95);
    this.hooks.toast(HEROES[h.who].special + '!');
    if (h.who === 'nil') {
      audio.play('roar');
      for (const r of [3, 5.5, 8]) this.ringFx(h.pos, r, 0x50b0ff, 0.55);
      this.strike(h.pos, h.yaw, 8, 7, 45 * h.power, 10, 0, 2.6);
      this.shots = this.shots.filter((s) => { if (flat(s.pos, h.pos) < 8) { this.scene.remove(s.mesh); return false; } return true; });
      this.hooks.shake(0.5);
    }
  }

  hurtHero(dmg, from) {
    const h = this.hero;
    if (h.inv > 0 || h.dead >= 0) return false;
    const amount = Math.round(dmg * this.diff);
    h.hp[h.who] = Math.max(0, h.hp[h.who] - amount);
    h.inv = 0.8; h.hurt = 1; h.attack = -1; h.queued = false;
    const a = Math.atan2(h.pos.x - from.x, h.pos.z - from.z);
    h.pos.x += Math.sin(a) * 0.6;
    h.pos.z += Math.cos(a) * 0.6;
    this.hooks.damageNumber(h.pos, amount, 'hurt');
    this.hooks.shake(0.3);
    audio.play('hurt');
    this.burst(h.pos, 0xd01828, 8, 3);
    if (h.hp[h.who] <= 0 && !this.swap(true)) h.dead = 0;
    else if (h.hp[h.who] <= 0) this.hooks.toast('ভাই পাশে আছে! ' + HEROES[h.who].name + ' লড়বে');
    return true;
  }

  // hero hits everything inside an arc
  strike(pos, yaw, reach, halfAngle, dmg, knock, gain, stun = 0) {
    let landed = 0;
    for (const e of this.enemies) {
      if (e.dead >= 0 || e.spawn > 0) continue;
      // the queen cannot be hurt: only the bee that holds her life can
      if (e.bhomra && flat(pos, e.pos) < reach + e.radius && flat(pos, e.bhomra.pos) > reach + e.bhomra.radius) this.hooks.toast('রানীর গায়ে কিছু হয় না! ভোমরা ধরো!');
      const targets = e.bhomra ? [e.bhomra] : [e];
      for (const t of targets) {
        const d = flat(pos, t.pos);
        if (d > reach + t.radius) continue;
        const a = yawTo(pos, t.pos) - yaw;
        if (d > 0.8 && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > halfAngle) continue;
        this.damage(e, Math.round(dmg * (0.9 + Math.random() * 0.2)), pos, knock, stun);
        landed++;
      }
    }
    for (const p of this.pickups) if (p.kind === 'pot' && !p.gone && flat(pos, p.pos) < reach + 0.4) this.breakPot(p);
    if (landed) {
      this.hitStop = 0.055;
      this.hooks.shake(0.14);
      this.hero.meter = Math.min(100, this.hero.meter + gain * landed);
      audio.play('hit');
    }
  }

  damage(e, dmg, from, knock, stun) {
    const target = e.bhomra || e;
    e.hp -= dmg;
    e.flash = 0.14;
    this.hooks.damageNumber(target.pos, dmg, 'foe');
    this.burst(target.pos, e.bhomra ? 0xff40c0 : 0xffe0a0, 7, 4);
    if (e.bhomra) e.bhomra.flee = 0.9;
    else {
      const a = Math.atan2(e.pos.x - from.x, e.pos.z - from.z);
      const k = e.def.boss ? 0.6 : e.def.heavy ? 2 : knock;
      e.push.set(Math.sin(a) * k, 0, Math.cos(a) * k);
      if (stun) e.stun = Math.max(e.stun, e.def.boss ? stun * 0.4 : stun);
      else if (!e.def.boss && !e.def.heavy) { e.stun = 0.28; e.wind = -1; }
    }
    if (e.hp <= 0) this.kill(e);
  }

  kill(e) {
    e.dead = 0;
    e.hp = 0;
    this.clearWarn(e);
    audio.play(e.def.boss ? 'roar' : 'die');
    this.burst(e.pos, 0x90ffd0, e.def.boss ? 60 : 16, e.def.boss ? 9 : 5);
    if (e.bhomra) { this.burst(e.bhomra.pos, 0xff40c0, 40, 8); this.scene.remove(e.bhomra.mesh); e.bhomra = null; }
    this.hooks.coins(e.def.coins);
    this.hooks.damageNumber(e.pos, '+' + e.def.coins.toLocaleString('bn-BD') + ' মোহর', 'coin');
    if (!e.def.boss && Math.random() < 0.22) this.dropSweet(e.pos.x, e.pos.z);
    if (e.def.boss) for (const o of this.enemies) if (o !== e && o.dead < 0) this.kill(o);
  }

  nearest(pos, range) {
    let best = null, bd = range;
    for (const e of this.enemies) {
      if (e.dead >= 0 || e.spawn > 0) continue;
      const t = e.bhomra || e;
      const d = flat(pos, t.pos);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }
  get alive() { return this.enemies.filter((e) => e.dead < 0).length; }
  get boss() { return this.enemies.find((e) => e.def.boss && e.dead < 0) || null; }

  // ------------------------------------------------------------ enemies
  spawn(type, x, z, delay = 0, hpScale = 1) {
    const def = FOES[type];
    const rig = makeCharacter(type);
    rig.root.position.set(x, 0, z);
    rig.root.visible = false;
    this.scene.add(rig.root);
    const hp = Math.round((def.bhomra || def.hp) * hpScale * (0.8 + 0.2 * this.diff));
    const e = {
      type, def, rig, pos: rig.root.position, hp, max: hp, radius: 0.45 * (rig.spec.scale || 1),
      spawn: 0.9 + delay, wind: -1, atk: -1, cool: 0.8 + Math.random(), stun: 0, dead: -1, flash: 0, push: new V(),
      yaw: -Math.PI / 2, side: Math.random() < 0.5 ? 1 : -1, summonAt: 0.66, move: 0, warn: null, leap: null,
    };
    if (def.bhomra) {
      const mesh = makeBhomra();
      mesh.position.set(x - 4, 1.6, 0);
      this.scene.add(mesh);
      e.bhomra = { mesh, pos: mesh.position, radius: 0.5, flee: 0, goal: new V(x - 4, 1.6, 0), t: 0 };
    }
    this.ringFx(rig.root.position, 1.2 * (rig.spec.scale || 1), 0xff6030, e.spawn);
    this.enemies.push(e);
    return e;
  }

  warn(e, x, z, radius) {
    this.clearWarn(e);
    const g = new THREE.Group();
    const ring = new THREE.Mesh(ringGeo, glowMat(0xff3020, 0.9));
    const fill = new THREE.Mesh(discGeo, glowMat(0xff3020, 0.3));
    g.add(ring, fill);
    g.position.set(x, 0.07, z);
    g.scale.setScalar(radius);
    this.scene.add(g);
    e.warn = { g, fill, x, z, radius };
  }
  clearWarn(e) {
    if (!e.warn) return;
    this.scene.remove(e.warn.g);
    e.warn = null;
  }

  updateEnemy(e, dt) {
    const h = this.hero, def = e.def;
    if (e.dead >= 0) {
      e.dead += dt;
      animate(e.rig, dt, { speed: 0, attack: -1, roll: -1, dead: e.dead, cast: -1 });
      return;
    }
    if (e.spawn > 0) {
      e.spawn -= dt;
      if (e.spawn <= 0) { e.rig.root.visible = true; this.burst(e.pos, 0xff8040, 14, 4); if (def.boss) audio.play('roar'); }
      return;
    }
    e.flash -= dt; e.cool -= dt;
    let speed = 0;
    const d = flat(e.pos, h.pos);

    if (e.bhomra) this.updateBhomra(e, dt);
    if (def.boss && def.summon && e.hp < e.max * e.summonAt) {
      e.summonAt -= 0.33;
      audio.play('roar');
      this.hooks.toast(def.name + ' দলবল ডাকছে!');
      for (const s of [-1, 1]) this.spawn(def.summon, clamp(e.pos.x + s * 2, this.bounds.min + 1, this.bounds.max - 1), s * 5, 0.2);
    }

    if (e.stun > 0) {
      e.stun -= dt;
      e.wind = -1;
      this.clearWarn(e);
    } else if (e.leap) {
      e.leap.t += dt / 0.5;
      const k = Math.min(1, e.leap.t);
      e.pos.lerpVectors(e.leap.from, e.leap.to, k);
      e.pos.y = Math.sin(k * Math.PI) * 2.2;
      if (k >= 1) {
        e.pos.y = 0;
        if (flat(e.pos, h.pos) < 1.7 * (e.rig.spec.scale || 1) + 0.3) this.hurtHero(def.dmg, e.pos);
        this.ringFx(e.pos, 2, 0xff8040, 0.3);
        audio.play('slam');
        this.hooks.shake(0.2);
        this.clearWarn(e);
        e.leap = null;
        e.cool = def.cool;
      }
    } else if (e.wind >= 0) {
      e.wind += dt / def.wind;
      if (e.warn) e.warn.fill.scale.setScalar(Math.min(1, e.wind));
      if (e.move === 0 && !def.ranged && !def.leap) e.yaw = turn(e.yaw, yawTo(e.pos, h.pos), dt * 2);
      if (e.wind >= 1) this.release(e);
    } else {
      if (e.atk >= 0) { e.atk += dt / 0.3; if (e.atk >= 1) e.atk = -1; }
      e.yaw = turn(e.yaw, yawTo(e.pos, h.pos), dt * 6);
      let dir = 0;
      if (def.ranged) dir = d < 5 ? -1 : d > 8 ? 1 : 0;
      else if (d > (def.leap ? 3.6 : def.reach * 0.8)) dir = 1;
      if (def.leap && d < 2.2) dir = -1;
      if (dir && e.atk < 0) {
        speed = def.speed;
        e.pos.x += Math.sin(e.yaw) * dir * speed * dt;
        e.pos.z += Math.cos(e.yaw) * dir * speed * dt;
      } else if (def.ranged && h.dead < 0) {
        e.pos.x += Math.cos(e.yaw) * e.side * dt * 1.2;
        e.pos.z -= Math.sin(e.yaw) * e.side * dt * 1.2;
        speed = 1.2;
      }
      if (e.cool <= 0 && h.dead < 0 && d < (def.boss ? 9 : def.reach + 0.3)) this.windUp(e, d);
    }

    e.pos.x = clamp(e.pos.x + e.push.x * dt, this.bounds.min, this.bounds.max + 2);
    e.pos.z = clamp(e.pos.z + e.push.z * dt, -HALF_Z, HALF_Z);
    e.push.multiplyScalar(Math.max(0, 1 - dt * 8));
    for (const o of this.enemies) {                  // bodies push apart
      if (o === e || o.dead >= 0 || e.leap) continue;
      const dd = flat(e.pos, o.pos), min = e.radius + o.radius;
      if (dd > 0.01 && dd < min) { e.pos.x += ((e.pos.x - o.pos.x) / dd) * (min - dd) * 0.5; e.pos.z += ((e.pos.z - o.pos.z) / dd) * (min - dd) * 0.5; }
    }
    e.rig.root.rotation.y = e.yaw;
    e.rig.root.position.x = e.pos.x;
    animate(e.rig, dt, { speed, attack: e.atk, style: e.move === 2 ? 3 : 0, windup: e.wind, roll: -1, hurt: Math.max(0, e.flash * 6), dead: -1, cast: -1 });
    const k = e.flash > 0 ? 1.08 : 1;
    e.rig.root.scale.setScalar((e.rig.spec.scale || 1) * k);
  }

  windUp(e, d) {
    const h = this.hero, def = e.def;
    e.wind = 0;
    e.move = 0;
    if (def.boss) {
      const roll = Math.random();
      e.move = d > def.reach + 1 ? (roll < 0.5 ? 1 : 3) : roll < 0.4 ? 0 : roll < 0.7 ? 2 : 3;
      if (e.move === 0) this.warn(e, e.pos.x + Math.sin(e.yaw) * 2, e.pos.z + Math.cos(e.yaw) * 2, 2.6);
      if (e.move === 1) this.warn(e, h.pos.x, h.pos.z, 2.6);          // leap onto the hero
      if (e.move === 2) this.warn(e, e.pos.x, e.pos.z, 4.6);          // ground slam all round
    } else if (def.leap) {
      this.warn(e, h.pos.x, h.pos.z, 1.5);
    } else if (def.ranged) {
      audio.play('wisp');
    } else {
      e.yaw = yawTo(e.pos, h.pos);
      this.warn(e, e.pos.x + Math.sin(e.yaw) * def.reach * 0.7, e.pos.z + Math.cos(e.yaw) * def.reach * 0.7, def.reach * 0.75);
    }
  }

  release(e) {
    const h = this.hero, def = e.def;
    e.wind = -1;
    e.cool = def.cool * (0.8 + Math.random() * 0.4);
    const w = e.warn;
    if (def.ranged) { e.atk = 0; this.shoot(e, yawTo(e.pos, h.pos), 8.5, def.dmg); return; }
    if (def.leap || e.move === 1) {
      e.leap = { t: 0, from: e.pos.clone(), to: new V(clamp(w.x, this.bounds.min, this.bounds.max), 0, clamp(w.z, -HALF_Z, HALF_Z)) };
      return;
    }
    e.atk = 0;
    if (e.move === 3) {                                  // fan of fire
      audio.play('wisp');
      const base = yawTo(e.pos, h.pos);
      const n = e.bhomra || e.hp < e.max * 0.5 ? 3 : 2;
      for (let i = -n; i <= n; i++) this.shoot(e, base + i * 0.24, 7.5, def.dmg * 0.7);
    } else if (w) {
      if (flat(h.pos, w) < w.radius) this.hurtHero(e.move === 2 ? def.dmg * 1.2 : def.dmg, e.pos);
      if (def.boss || def.heavy) {
        this.ringFx({ x: w.x, y: 0, z: w.z }, w.radius, 0xff7030, 0.4);
        this.burst({ x: w.x, y: 0, z: w.z }, 0xc8a070, 24, 6);
        this.hooks.shake(0.4);
        audio.play('slam');
      } else audio.play('swing');
    }
    this.clearWarn(e);
  }

  updateBhomra(e, dt) {
    const b = e.bhomra;
    b.t -= dt; b.flee -= dt;
    if (b.t <= 0 || b.pos.distanceTo(b.goal) < 0.4) {
      const h = this.hero.pos;
      b.goal.set(clamp(h.x + (Math.random() - 0.5) * 11, this.bounds.min + 1, this.bounds.max - 1), 1.1 + Math.random() * 0.8, (Math.random() - 0.5) * HALF_Z * 1.6);
      b.t = 1.2 + Math.random();
    }
    const to = b.goal.clone().sub(b.pos);
    b.pos.addScaledVector(to.normalize(), dt * (b.flee > 0 ? 7 : 2.6));
    b.mesh.rotation.y = Math.atan2(to.x, to.z);
    const flap = Math.sin(performance.now() * 0.06) * 0.6;
    b.mesh.userData.wingL.rotation.z = flap;
    b.mesh.userData.wingR.rotation.z = -flap;
  }

  shoot(e, yaw, speed, dmg) {
    const mesh = new THREE.Group();
    const color = e.def.boss ? 0xff5020 : 0x70ffd0;
    mesh.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })));
    mesh.add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), glowMat(color, 0.55)));
    mesh.position.set(e.pos.x + Math.sin(yaw) * 0.8, 1.1, e.pos.z + Math.cos(yaw) * 0.8);
    this.scene.add(mesh);
    this.shots.push({ mesh, pos: mesh.position, vx: Math.sin(yaw) * speed, vz: Math.cos(yaw) * speed, dmg, life: 3, color });
  }

  // ------------------------------------------------------------ pickups and effects
  addPot(x, z, id) {
    const g = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.LatheGeometry([[0.01, 0], [0.3, 0.06], [0.42, 0.36], [0.3, 0.62], [0.18, 0.7], [0.26, 0.82]].map(([r, y]) => new THREE.Vector2(r, y)), 16), toon(0xb4552e, { side: THREE.DoubleSide }));
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.035, 8, 24).rotateX(Math.PI / 2), toon(0xf6c945, { emissive: 0x553800 }));
    band.position.y = 0.36;
    pot.castShadow = true;
    const glint = new THREE.Mesh(ringGeo, glowMat(0xffd040, 0.7));
    glint.scale.setScalar(0.75);
    glint.position.y = 0.05;
    g.add(pot, band, glint);
    g.position.set(x, 0, z);
    this.scene.add(g);
    this.pickups.push({ kind: 'pot', mesh: g, pos: g.position, id });
  }
  breakPot(p) {
    p.gone = true;
    this.scene.remove(p.mesh);
    this.burst(p.pos, 0xffd040, 30, 6);
    audio.play('coin');
    this.hooks.treasure(p);
  }
  dropSweet(x, z) {            // রসগোল্লা
    const g = new THREE.Group();
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.17, 0.16, 14), toon(0x9a4a28));
    g.add(bowl);
    for (const [dx, dz] of [[-0.09, 0], [0.09, 0.04], [0, -0.09]]) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), toon(0xfff8ea, { emissive: 0x444030 }));
      s.position.set(dx, 0.1, dz);
      g.add(s);
    }
    g.position.set(x, 0.5, z);
    this.scene.add(g);
    this.pickups.push({ kind: 'sweet', mesh: g, pos: g.position });
  }

  burst(pos, color, n, speed) {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(bitGeo, mat);
      m.position.set(pos.x, (pos.y || 0) + 1, pos.z);
      const a = Math.random() * 6.28, s = speed * (0.3 + Math.random() * 0.7);
      this.scene.add(m);
      this.fx.push({ m, t: 0, life: 0.35 + Math.random() * 0.4, v: new V(Math.cos(a) * s, Math.random() * speed, Math.sin(a) * s) });
    }
  }
  ringFx(pos, radius, color, life) {
    const m = new THREE.Mesh(ringGeo, glowMat(color, 0.9));
    m.position.set(pos.x, 0.09, pos.z);
    this.scene.add(m);
    this.fx.push({ m, t: 0, life, grow: radius, own: true });
  }
  swingFx(pos, yaw, reach, color, style) {
    const m = new THREE.Mesh(arcGeo, glowMat(color, 0.85));
    m.position.set(pos.x, style === 2 ? 0.6 : 1.05, pos.z);
    m.rotation.y = yaw + Math.PI;
    m.rotation.z = style === 1 ? 0.25 : -0.08;
    m.scale.setScalar(reach);
    this.scene.add(m);
    this.fx.push({ m, t: 0, life: 0.18, spin: style === 1 ? 5 : -5, own: true });
  }

  // ------------------------------------------------------------ frame
  update(dt, input, locked) {
    if (this.hitStop > 0) { this.hitStop -= dt; dt *= 0.12; }
    this.updateHero(dt, input, locked);
    if (!locked) for (const e of this.enemies) this.updateEnemy(e, dt);
    this.enemies = this.enemies.filter((e) => {
      if (e.dead > 2) { this.scene.remove(e.rig.root); return false; }
      return true;
    });

    const h = this.hero;
    if (!locked) this.shots = this.shots.filter((s) => {
      s.pos.x += s.vx * dt; s.pos.z += s.vz * dt; s.life -= dt;
      s.mesh.scale.setScalar(1 + Math.sin(s.life * 30) * 0.12);
      let done = s.life <= 0 || Math.abs(s.pos.z) > HALF_Z + 3;
      if (!done && flat(s.pos, h.pos) < 0.65 && h.roll < 0) done = this.hurtHero(s.dmg, s.pos) || done;
      if (done) { this.burst({ x: s.pos.x, y: 0, z: s.pos.z }, s.color, 6, 3); this.scene.remove(s.mesh); }
      return !done;
    });

    this.pickups = this.pickups.filter((p) => {
      if (p.gone) return false;
      if (p.kind === 'sweet') {
        p.mesh.rotation.y += dt * 2;
        p.pos.y = 0.45 + Math.sin(performance.now() * 0.004) * 0.12;
        const d = flat(p.pos, h.pos);
        if (d < 1) {
          h.hp[h.who] = Math.min(h.max, h.hp[h.who] + 30);
          this.hooks.damageNumber(h.pos, 'রসগোল্লা +৩০', 'heal');
          audio.play('heal');
          this.scene.remove(p.mesh);
          return false;
        }
      }
      return true;
    });

    this.fx = this.fx.filter((f) => {
      f.t += dt;
      const k = f.t / f.life;
      if (k >= 1) { this.scene.remove(f.m); if (f.own) f.m.material.dispose(); return false; }
      if (f.v) { f.v.y -= 14 * dt; f.m.position.addScaledVector(f.v, dt); f.m.scale.setScalar(1 - k); f.m.rotation.x += dt * 9; }
      else {
        if (f.grow) f.m.scale.setScalar(f.grow * (0.35 + 0.65 * k));
        if (f.spin) f.m.rotation.y += f.spin * dt;
        f.m.material.opacity = 0.9 * (1 - k);
      }
      return true;
    });
  }

  clear() {
    for (const e of this.enemies) { this.clearWarn(e); this.scene.remove(e.rig.root); if (e.bhomra) this.scene.remove(e.bhomra.mesh); }
    for (const o of [...this.shots, ...this.pickups]) this.scene.remove(o.mesh);
    for (const f of this.fx) this.scene.remove(f.m);
    if (this.hero) this.scene.remove(this.hero.holder);
    this.enemies = []; this.shots = []; this.pickups = []; this.fx = []; this.hero = null;
  }
}
