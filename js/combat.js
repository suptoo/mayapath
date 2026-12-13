// Arindam, the enemies of the story, their projectiles, traps, pickups and effects.
import * as THREE from 'three';
import { forge } from './heroes.js';
import { makeCharacter, animate, toon } from './chars.js';
import { HALF_Z, halfWidth } from './world.js';
import * as audio from './audio.js';

const V = THREE.Vector3;
const clamp = THREE.MathUtils.clamp;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const turn = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * Math.min(1, k);

const HERO = { speed: 6.2, dmg: [30, 32, 60], reach: 2.4, rate: [0.3, 0.3, 0.48] };
const BOLT_COOLDOWN = 1.6;

// moves of a boss: swipe (ahead), leap (onto the hero), slam (all round), fan (shots), blink (vanish and reappear)
export const FOES = {
  bee:      { name: 'দৈত্যাকার মৌমাছি', hp: 30, speed: 4.2, dmg: 14, reach: 3.6, wind: 0.5, cool: 1.8, coins: 2, leap: true, flyer: true },
  warrior:  { name: 'পাতালের যোদ্ধা', hp: 76, speed: 3.0, dmg: 14, reach: 1.9, wind: 0.6, cool: 1.5, coins: 4 },
  khokkhos: { name: 'খোক্ষস', hp: 62, speed: 3.3, dmg: 14, reach: 4.6, wind: 0.6, cool: 2.0, coins: 4, leap: true },
  pirate:   { name: 'জলদস্যু', hp: 70, speed: 3.2, dmg: 13, reach: 1.8, wind: 0.55, cool: 1.4, coins: 5 },
  crocodile:{ name: 'ক্ষুধার্ত কুমির', hp: 90, speed: 2.6, dmg: 20, reach: 6, wind: 0.8, cool: 2.4, coins: 6, leap: true, heavy: true },
  archer:   { name: 'ঝন্টুয়ার তীরন্দাজ', hp: 56, speed: 2.6, dmg: 12, reach: 11, wind: 0.85, cool: 2.3, coins: 4, ranged: 'arrow' },
  fairy:    { name: 'মায়াপুরীর পরী', hp: 90, speed: 2.8, dmg: 12, reach: 9, wind: 0.8, cool: 2.6, coins: 6, ranged: 'magic', swordImmune: true },
  demon:    { name: 'ভয়ংকর রাক্ষস', hp: 560, speed: 2.3, dmg: 20, reach: 3.4, wind: 1.0, cool: 1.7, coins: 40, boss: true, moves: ['swipe', 'slam', 'leap'] },
  witch:    { name: 'জাদুকরী ডাইনি', hp: 540, speed: 2.6, dmg: 16, reach: 3, wind: 0.85, cool: 1.5, coins: 50, boss: true, moves: ['fan', 'fan', 'blink'], keepAway: true },
  king:     { name: 'রাজা রামমোহন', hp: 760, speed: 3.0, dmg: 22, reach: 3.0, wind: 0.8, cool: 1.4, coins: 70, boss: true, moves: ['swipe', 'slam', 'leap'], summon: 'warrior' },
  kalodari: { name: 'দস্যু সর্দার কালো দাড়ি', hp: 820, speed: 3.0, dmg: 22, reach: 3.0, wind: 0.8, cool: 1.4, coins: 70, boss: true, moves: ['swipe', 'fan', 'leap'], summon: 'pirate', shot: 'cannon' },
  kalodariFinal: { look: 'kalodari', name: 'কালো দাড়ি', hp: 1150, speed: 3.3, dmg: 24, reach: 3.2, wind: 0.75, cool: 1.2, coins: 120, boss: true, moves: ['swipe', 'fan', 'leap', 'slam'], summon: 'pirate', shot: 'cannon' },
};

const ringGeo = new THREE.RingGeometry(0.82, 1, 36).rotateX(-Math.PI / 2);
const discGeo = new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2);
const arcGeo = new THREE.RingGeometry(0.55, 1, 24, 1, -Math.PI / 2 - 1.15, 2.3).rotateX(-Math.PI / 2);
const bitGeo = new THREE.TetrahedronGeometry(0.11);
const boltGeo = new THREE.CylinderGeometry(1, 1, 1, 6).rotateX(Math.PI / 2);
const glowMat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

export class Battle {
  constructor(scene, hooks) {
    this.scene = scene;
    this.hooks = hooks;   // { toast, number, coins, shake, treasure, combo, perfect, hurt }
    this.enemies = []; this.shots = []; this.fx = []; this.pickups = []; this.rocks = [];
    this.bounds = { min: -2, max: 20 };
    this.chapter = null;
    this.diff = 1;
    this.hitStop = 0;
    this.hero = null;
    this.trapT = 0;
  }

  // how far to each side anything may stand at x (gangplanks are narrow)
  halfZ(x) { return this.chapter ? halfWidth(this.chapter, x) : HALF_Z; }

  // ------------------------------------------------------------ Arindam
  createHero(stats, x, wand) {
    const rig = makeCharacter('arindam');
    const holder = new THREE.Group();
    holder.add(rig.root);
    const aura = new THREE.Mesh(ringGeo, glowMat(0x60c8ff, 0.75));
    aura.scale.setScalar(0.72);
    aura.position.y = 0.05;
    // the golden wand, carried in the left hand once it is won
    const stick = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.035, 0.62, 8).rotateX(Math.PI / 2), toon(0xffc62e, { emissive: 0x704800 }));
    rod.position.z = 0.22;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: 0xbff0ff }));
    tip.position.z = 0.56;
    stick.add(rod, tip);
    rig.arms[1].hand.add(stick);
    holder.add(aura);
    holder.position.set(x, 0, 0);
    this.scene.add(holder);
    this.hero = {
      holder, rig, aura, stick, tip, pos: holder.position, yaw: Math.PI / 2,
      hp: stats.maxHp, max: stats.maxHp, power: stats.power, reach: stats.reach || 0, swift: stats.swift || 1, boltWait: stats.boltWait || 1, meter: 0, wand: false, boltCd: 0,
      attack: -1, attackDur: 0, combo: 0, comboT: 0, queued: false, hitDone: true, style: 0,
      roll: -1, inv: 0, hurt: 0, cast: -1, speed: 0, dead: -1,
    };
    this.setWand(wand);
    forge(rig.arms[0].hand, stats.blade || 0);
    return this.hero;
  }
  setWand(on) {
    const h = this.hero;
    h.wand = on;
    h.stick.visible = on;
    h.aura.material.color.setHex(on ? 0x60c8ff : 0xffc050);
  }

  updateHero(dt, input, locked) {
    const h = this.hero;
    h.inv -= dt; h.hurt = Math.max(0, h.hurt - dt * 4); h.comboT -= dt; h.boltCd -= dt;
    let mx = locked ? 0 : input.x, mz = locked ? 0 : input.z;
    const moving = Math.hypot(mx, mz) > 0.12;
    if (h.dead >= 0) { h.dead += dt; mx = mz = 0; }
    else if (!locked) {
      const p = input.pressed;
      if (p.has('roll') && h.roll < 0 && h.cast < 0) {
        h.roll = 0; h.perfected = false; h.attack = -1; h.queued = false; h.inv = Math.max(h.inv, 0.42);
        if (moving) h.yaw = Math.atan2(mx, mz);
        audio.play('roll');
      }
      if (p.has('attack') && h.roll < 0 && h.cast < 0) {
        if (h.attack < 0) this.startAttack(moving); else if (h.attack > 0.3) h.queued = true;
      }
      if (p.has('bolt')) this.bolt();
      if (p.has('special') && h.meter >= 100 && h.roll < 0 && h.cast < 0) this.whirl();
    }

    let speed = 0;
    if (h.roll >= 0) {
      h.roll += dt / 0.46;
      speed = 11;
      h.pos.x += Math.sin(h.yaw) * speed * dt;
      h.pos.z += Math.cos(h.yaw) * speed * dt;
      if (h.roll >= 1) h.roll = -1;
    } else if (h.dead < 0 && moving) {
      const slow = h.attack >= 0 ? 0.22 : h.cast >= 0 ? 0.6 : 1;
      const l = Math.hypot(mx, mz);
      speed = HERO.speed * h.swift * Math.min(1, l) * slow;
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
        const reach = HERO.reach + h.reach + (heavy ? 0.5 : 0);
        this.swingFx(h.pos, h.yaw, reach, 0xffc070, h.style);
        this.strike(h.pos, h.yaw, reach, heavy ? 2.2 : 1.45, HERO.dmg[h.style] * h.power, heavy ? 9 : 4, 7);
      }
      if (h.attack >= 1) { h.attack = -1; if (h.queued) { h.queued = false; this.startAttack(moving); } }
    }
    if (h.cast >= 0) {                              // ঘূর্ণি তলোয়ার: repeated hits all round
      h.cast += dt / 0.85;
      const tick = Math.floor(h.cast * 4);
      if (tick > h.castTick && tick <= 4) {
        h.castTick = tick;
        this.strike(h.pos, h.yaw, 3.8, 7, 24 * h.power, 7, 0);
        this.ringFx(h.pos, 3.8, 0xffb040, 0.3);
        audio.play('swing');
      }
      if (h.cast >= 1) h.cast = -1;
    }

    h.pos.x = clamp(h.pos.x, this.bounds.min, this.bounds.max);
    const hz = this.halfZ(h.pos.x);
    h.pos.z = clamp(h.pos.z, -hz, hz);
    const rig = h.rig;
    rig.root.rotation.y = h.yaw;
    rig.root.visible = !(h.inv > 0 && h.roll < 0 && h.dead < 0 && Math.floor(h.inv * 14) % 2);
    animate(rig, dt, { speed: h.roll >= 0 ? 0 : h.speed, attack: h.cast >= 0 ? h.cast : h.attack, style: h.cast >= 0 ? 3 : h.style, roll: h.roll, hurt: h.hurt, dead: h.dead, cast: -1 });
    if (h.boltCd > BOLT_COOLDOWN * h.boltWait - 0.25) { rig.arms[1].shoulder.rotation.set(-1.55, 0, 0.1); rig.arms[1].elbow.rotation.x = 0; }
  }

  startAttack(moving) {
    const h = this.hero;
    h.style = h.comboT > 0 ? (h.combo + 1) % 3 : 0;
    h.combo = h.style;
    h.attack = 0;
    h.attackDur = HERO.rate[h.style];
    h.comboT = h.attackDur + 0.45;
    h.hitDone = false;
    // soft lock-on so attacks land where the player means them to
    const t = this.nearest(h.pos, moving ? 3.4 : 4.6);
    if (t) h.yaw = yawTo(h.pos, t.pos);
    h.pos.x += Math.sin(h.yaw) * 0.25;
    h.pos.z += Math.cos(h.yaw) * 0.25;
    audio.play(h.style === 2 ? 'heavy' : 'swing');
  }

  whirl() {
    const h = this.hero;
    h.meter = 0;
    h.cast = 0; h.castTick = 0; h.attack = -1;
    h.inv = Math.max(h.inv, 0.95);
    this.hooks.toast('ঘূর্ণি তলোয়ার!');
  }

  // সোনার কাঠির বিদ্যুৎ: strikes the nearest foe and jumps on to two more
  bolt() {
    const h = this.hero;
    if (!h.wand || h.boltCd > 0 || h.roll >= 0 || h.dead >= 0) return;
    const hit = new Set();
    let from = new V(h.pos.x, 1.3, h.pos.z), range = 14, dmg = 62 * h.power;
    for (let jump = 0; jump < 3; jump++) {
      let best = null, bd = range;
      for (const e of this.enemies) {
        if (e.dead >= 0 || e.spawn > 0 || hit.has(e)) continue;
        const d = flat(from, e.pos);
        if (d < bd) { bd = d; best = e; }
      }
      if (!best) break;
      if (!jump) h.yaw = yawTo(h.pos, best.pos);
      const to = new V(best.pos.x, 1.1 + (best.def.boss ? 0.8 : 0), best.pos.z);
      this.lightningFx(from, to);
      hit.add(best);
      this.damage(best, Math.round(dmg), h.pos, 3, 0.5);
      from = to; range = 6; dmg *= 0.7;
    }
    if (!hit.size) this.lightningFx(from, new V(from.x + Math.sin(h.yaw) * 9, 1, from.z + Math.cos(h.yaw) * 9));
    else { this.hitStop = 0.05; this.hooks.combo(hit.size); }
    h.boltCd = BOLT_COOLDOWN * h.boltWait;
    this.hooks.shake(0.25);
    audio.play('bolt');
  }

  hurtHero(dmg, from) {
    const h = this.hero;
    // slipping a blow at the last instant: slow motion and a burst of power
    if (h.roll >= 0 && h.roll < 0.65 && !h.perfected && h.dead < 0) {
      h.perfected = true;
      h.meter = Math.min(100, h.meter + 30);
      this.hooks.perfect();
    }
    if (h.inv > 0 || h.dead >= 0) return false;
    const amount = Math.round(dmg * this.diff);
    h.hp = Math.max(0, h.hp - amount);
    h.inv = 0.8; h.hurt = 1; h.attack = -1; h.queued = false;
    const a = Math.atan2(h.pos.x - from.x, h.pos.z - from.z);
    h.pos.x += Math.sin(a) * 0.6;
    h.pos.z += Math.cos(a) * 0.6;
    this.hooks.hurt(amount);
    this.hooks.number(h.pos, amount, 'hurt');
    this.hooks.shake(0.3);
    audio.play('hurt');
    this.burst(h.pos, 0xd01828, 8, 3);
    if (h.hp <= 0) h.dead = 0;
    return true;
  }

  // the sword hits everything inside an arc
  strike(pos, yaw, reach, halfAngle, dmg, knock, gain) {
    let landed = 0;
    for (const e of this.enemies) {
      if (e.dead >= 0 || e.spawn > 0) continue;
      const d = flat(pos, e.pos);
      if (d > reach + e.radius) continue;
      const a = yawTo(pos, e.pos) - yaw;
      if (d > 0.8 && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > halfAngle) continue;
      if (e.def.swordImmune) {
        this.hooks.toast('তলোয়ারে কাজ হচ্ছে না! সোনার কাঠির বিদ্যুৎ ছোড়ো (Z)');
        this.burst(e.pos, 0xb0e8ff, 6, 3);
        continue;
      }
      this.damage(e, Math.round(dmg * (0.9 + Math.random() * 0.2)), pos, knock, 0);
      landed++;
    }
    for (const p of this.pickups) if (p.kind === 'pot' && !p.gone && flat(pos, p.pos) < reach + 0.4) this.breakPot(p);
    if (landed) {
      this.hitStop = 0.055;
      this.hooks.combo(landed);
      this.hooks.shake(0.14);
      this.hero.meter = Math.min(100, this.hero.meter + gain * landed);
      audio.play('hit');
    }
  }

  damage(e, dmg, from, knock, stun) {
    e.hp -= dmg;
    e.flash = 0.14;
    this.hooks.number(e.pos, dmg, 'foe');
    this.burst(e.pos, 0xffe0a0, 7, 4);
    const a = Math.atan2(e.pos.x - from.x, e.pos.z - from.z);
    const k = e.def.boss ? 0.6 : e.def.heavy ? 2 : knock;
    e.push.set(Math.sin(a) * k, 0, Math.cos(a) * k);
    if (stun) e.stun = Math.max(e.stun, e.def.boss ? stun * 0.3 : stun);
    else if (!e.def.boss && !e.def.heavy) { e.stun = 0.28; e.wind = -1; }
    if (e.hp <= 0) this.kill(e);
  }

  kill(e) {
    e.dead = 0;
    e.hp = 0;
    e.leap = null;
    e.pos.y = 0;
    this.clearWarn(e);
    audio.play(e.def.boss ? 'roar' : 'die');
    this.burst(e.pos, e.def.swordImmune ? 0xffa0e8 : 0x90ffd0, e.def.boss ? 60 : 16, e.def.boss ? 9 : 5);
    this.hooks.coins(e.def.coins);
    this.hooks.number(e.pos, '+' + e.def.coins.toLocaleString('bn-BD') + ' মোহর', 'coin');
    if (!e.def.boss && Math.random() < 0.2) this.dropSweet(e.pos.x, e.pos.z);
    if (e.def.boss) for (const o of this.enemies) if (o !== e && o.dead < 0) this.kill(o);
    if (e.def.boss) this.hooks.finish?.(e);
  }

  nearest(pos, range) {
    let best = null, bd = range;
    for (const e of this.enemies) {
      if (e.dead >= 0 || e.spawn > 0) continue;
      const d = flat(pos, e.pos);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  get alive() { return this.enemies.filter((e) => e.dead < 0).length; }
  get boss() { return this.enemies.find((e) => e.def.boss && e.dead < 0) || null; }

  // ------------------------------------------------------------ enemies
  spawn(type, x, z, delay = 0) {
    const def = FOES[type];
    const rig = makeCharacter(def.look || type);
    const hz = this.halfZ(x);
    rig.root.position.set(x, 0, clamp(z, -hz, hz));
    rig.root.visible = false;
    this.scene.add(rig.root);
    const hp = Math.round(def.hp * (def.boss ? 1.5 : 1) * (0.8 + 0.2 * this.diff));
    const size = rig.spec.scale || 1;
    const e = {
      type, def, rig, pos: rig.root.position, hp, max: hp, radius: 0.45 * size, size,
      spawn: 0.9 + delay, wind: -1, atk: -1, cool: 0.8 + Math.random(), stun: 0, dead: -1, flash: 0, push: new V(),
      yaw: -Math.PI / 2, side: Math.random() < 0.5 ? 1 : -1, summonAt: 0.66, move: null, warn: null, leap: null,
    };
    // crocodiles rise out of the water beside the deck
    if (type === 'crocodile') { e.pos.z = (z < 0 ? -1 : 1) * (hz - 0.3); this.burst(e.pos, 0xbfe8ff, 26, 6); audio.play('splash'); }
    this.enemies.push(e);
    return e;
  }

  warn(e, x, z, radius) {
    this.clearWarn(e);
    e.warn = this.marker(x, z, radius);
  }
  marker(x, z, radius) {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(ringGeo, glowMat(0xff3020, 0.9));
    const fill = new THREE.Mesh(discGeo, glowMat(0xff3020, 0.3));
    g.add(ring, fill);
    g.position.set(x, 0.07, z);
    g.scale.setScalar(radius);
    g.visible = false;                 // the old red warning circles are gone: fights are direct
    this.scene.add(g);
    return { g, fill, x, z, radius };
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
      if (e.corpse) e.dead = Math.min(e.dead, 1.2);   // a fallen chief lies where they fell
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
      e.pos.y = Math.sin(k * Math.PI) * (def.flyer ? 0.4 : 2.2);
      if (k >= 1) {
        e.pos.y = 0;
        if (flat(e.pos, h.pos) < (def.boss ? 2.8 : 1.6)) this.hurtHero(def.dmg, e.pos);
        if (!def.flyer) this.burst(e.pos, 0xb09070, 16, 5);
        if (!def.flyer) { audio.play('slam'); this.hooks.shake(def.boss ? 0.4 : 0.18); }
        this.clearWarn(e);
        e.leap = null;
        e.cool = def.cool;
      }
    } else if (e.wind >= 0) {
      e.wind += dt / def.wind;
      if (e.warn) e.warn.fill.scale.setScalar(Math.min(1, e.wind));
      if (def.ranged) e.yaw = turn(e.yaw, yawTo(e.pos, h.pos), dt * 5);
      if (e.wind >= 1) this.release(e);
    } else {
      if (e.atk >= 0) { e.atk += dt / 0.3; if (e.atk >= 1) e.atk = -1; }
      e.yaw = turn(e.yaw, yawTo(e.pos, h.pos), dt * 6);
      let dir = 0;
      if (def.ranged || def.keepAway) dir = d < 5 ? -1 : d > 8.5 ? 1 : 0;
      else if (d > (def.leap ? def.reach * 0.7 : def.reach * 0.8)) dir = 1;
      if (def.leap && d < 2) dir = -1;
      if (dir && e.atk < 0) {
        speed = def.speed;
        e.pos.x += Math.sin(e.yaw) * dir * speed * dt;
        e.pos.z += Math.cos(e.yaw) * dir * speed * dt;
      } else if ((def.ranged || def.flyer) && h.dead < 0) {
        e.pos.x += Math.cos(e.yaw) * e.side * dt * 1.4;
        e.pos.z -= Math.sin(e.yaw) * e.side * dt * 1.4;
        speed = 1.4;
      }
      if (e.cool <= 0 && h.dead < 0 && d < (def.boss ? 11 : def.reach + 0.3)) this.windUp(e, d);
    }

    const hz = this.halfZ(e.pos.x);
    e.pos.x = clamp(e.pos.x + e.push.x * dt, this.bounds.min, this.bounds.max + 2);
    e.pos.z = clamp(e.pos.z + e.push.z * dt, -hz, hz);
    e.push.multiplyScalar(Math.max(0, 1 - dt * 8));
    for (const o of this.enemies) {                  // bodies push apart
      if (o === e || o.dead >= 0 || e.leap) continue;
      const dd = flat(e.pos, o.pos), min = e.radius + o.radius;
      if (dd > 0.01 && dd < min) { e.pos.x += ((e.pos.x - o.pos.x) / dd) * (min - dd) * 0.5; e.pos.z += ((e.pos.z - o.pos.z) / dd) * (min - dd) * 0.5; }
    }
    e.rig.root.rotation.y = e.yaw;
    animate(e.rig, dt, { speed, attack: e.atk, style: e.move === 'slam' ? 3 : 0, windup: e.wind, roll: -1, hurt: Math.max(0, e.flash * 6), dead: -1, cast: -1 });
    e.rig.root.scale.setScalar(e.size * (e.flash > 0 ? 1.08 : 1));
  }

  windUp(e, d) {
    const h = this.hero, def = e.def;
    e.wind = 0;
    e.move = null;
    if (def.boss) {
      let pick = def.moves[Math.floor(Math.random() * def.moves.length)];
      if (pick === 'swipe' && d > def.reach + 1) pick = def.moves.includes('leap') ? 'leap' : def.moves[0];
      e.move = pick;
      if (pick === 'swipe') this.warn(e, e.pos.x + Math.sin(e.yaw) * 2, e.pos.z + Math.cos(e.yaw) * 2, 2.7);
      if (pick === 'leap') this.warn(e, h.pos.x, h.pos.z, 2.6);
      if (pick === 'slam') this.warn(e, e.pos.x, e.pos.z, 4.8);
    } else if (def.leap) {
      this.warn(e, h.pos.x, h.pos.z, 1.4);
    } else if (def.ranged) {
      audio.play(def.ranged === 'arrow' ? 'swing' : 'wisp');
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
    const aim = yawTo(e.pos, h.pos);
    if (def.ranged) { e.atk = 0; this.shoot(e, aim, def.ranged === 'arrow' ? 12 : 8, def.dmg, def.ranged); return; }
    if (def.leap || e.move === 'leap') {
      e.leap = { t: 0, from: e.pos.clone(), to: new V(clamp(h.pos.x, this.bounds.min, this.bounds.max), 0, h.pos.z) };
      return;
    }
    e.atk = 0;
    if (e.move === 'fan') {
      audio.play(def.shot === 'cannon' ? 'slam' : 'wisp');
      const n = e.hp < e.max * 0.5 ? 3 : 2;
      for (let i = -n; i <= n; i++) this.shoot(e, aim + i * 0.25, 7.5, def.dmg * 0.7, def.shot || 'magic');
    } else if (e.move === 'blink') {
      this.burst(e.pos, 0xc060ff, 30, 6);
      const x = clamp(h.pos.x + (Math.random() < 0.5 ? -7 : 7), this.bounds.min + 1, this.bounds.max - 1);
      e.pos.set(x, 0, (Math.random() - 0.5) * 8);
      this.burst(e.pos, 0xc060ff, 30, 6);
      audio.play('wisp');
      e.cool = 0.3;
    } else {
      e.yaw = aim;
      const d = flat(h.pos, e.pos);
      const reach = (e.move === 'slam' ? 4.4 : def.boss ? 3.2 : def.reach + 0.5) * Math.max(1, e.size * 0.6);
      if (h.dead < 0 && d < reach) this.hurtHero(e.move === 'slam' ? def.dmg * 1.2 : def.dmg, e.pos);
      if (def.boss) {
        this.burst({ x: e.pos.x + Math.sin(aim) * 2, y: 0, z: e.pos.z + Math.cos(aim) * 2 }, 0xc8a070, 24, 6);
        this.hooks.shake(0.4);
        audio.play('slam');
      } else audio.play('swing');
    }
    this.clearWarn(e);
  }

  shoot(e, yaw, speed, dmg, kind) {
    const mesh = new THREE.Group();
    let color = 0xff60d8;
    if (kind === 'arrow') {
      color = 0xffd090;
      const shaft = new THREE.Mesh(boltGeo, toon(0xd8b070));
      shaft.scale.set(0.035, 0.035, 0.9);
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 6).rotateX(Math.PI / 2), toon(0xdfe8f0));
      head.position.z = 0.52;
      mesh.add(shaft, head);
    } else if (kind === 'cannon') {
      color = 0xff6a20;
      mesh.add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), toon(0x20242c, { emissive: 0x401000 })));
      mesh.add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), glowMat(color, 0.4)));
    } else {
      mesh.add(new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })));
      mesh.add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), glowMat(color, 0.55)));
    }
    mesh.position.set(e.pos.x + Math.sin(yaw) * 0.8, 1.15, e.pos.z + Math.cos(yaw) * 0.8);
    mesh.rotation.y = yaw;
    this.scene.add(mesh);
    this.shots.push({ mesh, pos: mesh.position, vx: Math.sin(yaw) * speed, vz: Math.cos(yaw) * speed, dmg, life: 3, color });
  }

  // ------------------------------------------------------------ traps: falling boulders in the palace
  updateTraps(dt) {
    const h = this.hero, zone = this.chapter?.traps;
    this.trapT -= dt;
    if (zone && h.dead < 0 && h.pos.x > zone[0] && h.pos.x < zone[1] && this.trapT <= 0) {
      this.trapT = 0.85;
      const x = h.pos.x + (Math.random() - 0.35) * 5, z = clamp(h.pos.z + (Math.random() - 0.5) * 4, -8, 8);
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75), toon(0x6a4a44));
      rock.position.set(x, 14, z);
      rock.castShadow = true;
      this.scene.add(rock);
      const mark = this.marker(x, z, 1.4);
      mark.g.visible = true;
      mark.g.children.forEach((m) => { m.material = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }); });
      this.rocks.push({ rock, t: 0, mark });
    }
    this.rocks = this.rocks.filter((r) => {
      r.t += dt / 1.05;
      r.mark.fill.scale.setScalar(Math.min(1, r.t));
      r.rock.position.y = 14 * (1 - r.t * r.t) + 0.5;
      r.rock.rotation.x += dt * 4;
      if (r.t < 1) return true;
      if (flat(h.pos, r.mark) < r.mark.radius) this.hurtHero(16, { x: r.mark.x - 0.1, z: r.mark.z });
      this.burst({ x: r.mark.x, y: -0.6, z: r.mark.z }, 0x9a7060, 18, 6);
      this.hooks.shake(0.18);
      audio.play('slam');
      this.scene.remove(r.rock, r.mark.g);
      return false;
    });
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
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.17, 0.16, 14), toon(0x9a4a28)));
    for (const [dx, dz] of [[-0.09, 0], [0.09, 0.04], [0, -0.09]]) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), toon(0xfff8ea, { emissive: 0x444030 }));
      s.position.set(dx, 0.1, dz);
      g.add(s);
    }
    g.position.set(x, 0.5, z);
    this.scene.add(g);
    this.pickups.push({ kind: 'sweet', mesh: g, pos: g.position });
  }
  // the golden wand, floating where the king fell
  addWand(x, z) {
    const g = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.4, 10), toon(0xffc62e, { emissive: 0x805200 }));
    const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), new THREE.MeshBasicMaterial({ color: 0xfff2b0 }));
    tip.position.y = 0.85;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 9, 20, 1, true), glowMat(0xffc040, 0.22));
    beam.position.y = 3.2;
    g.add(rod, tip, beam);
    g.position.set(x, 1.3, z);
    this.scene.add(g);
    this.pickups.push({ kind: 'wand', mesh: g, pos: g.position });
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
  lightningFx(a, b) {
    for (let layer = 0; layer < 2; layer++) {
      const mat = glowMat(layer ? 0xffffff : 0x40b0ff, layer ? 1 : 0.55);
      let prev = a.clone();
      for (let i = 1; i <= 7; i++) {
        const p = a.clone().lerp(b, i / 7);
        if (i < 7) p.add(new V((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8));
        const seg = new THREE.Mesh(boltGeo, mat);
        seg.position.copy(prev).add(p).multiplyScalar(0.5);
        seg.lookAt(p);
        const thick = layer ? 0.035 : 0.14;
        seg.scale.set(thick, thick, prev.distanceTo(p));
        this.scene.add(seg);
        this.fx.push({ m: seg, t: 0, life: 0.22, own: true });
        prev = p;
      }
    }
    this.burst({ x: b.x, y: 0, z: b.z }, 0x90e0ff, 10, 5);
  }

  // ------------------------------------------------------------ frame
  update(dt, input, locked) {
    if (this.hitStop > 0) { this.hitStop -= dt; dt *= 0.12; }
    this.updateHero(dt, input, locked);
    if (!locked) {
      for (const e of this.enemies) this.updateEnemy(e, dt);
      this.updateTraps(dt);
    }
    this.enemies = this.enemies.filter((e) => {
      if (e.corpse ? this.hero && flat(e.pos, this.hero.pos) > 18 : e.dead > 2) { this.scene.remove(e.rig.root); return false; }
      return true;
    });

    const h = this.hero;
    if (!locked) this.shots = this.shots.filter((s) => {
      s.pos.x += s.vx * dt; s.pos.z += s.vz * dt; s.life -= dt;
      let done = s.life <= 0 || Math.abs(s.pos.z) > HALF_Z + 3;
      if (!done && flat(s.pos, h.pos) < 0.65) done = this.hurtHero(s.dmg, s.pos);
      if (done) { this.burst({ x: s.pos.x, y: 0, z: s.pos.z }, s.color, 6, 3); this.scene.remove(s.mesh); }
      return !done;
    });

    this.pickups = this.pickups.filter((p) => {
      if (p.gone) return false;
      if (p.kind === 'wand') { p.mesh.rotation.y += dt * 1.6; p.pos.y = 1.3 + Math.sin(performance.now() * 0.003) * 0.2; }
      if (p.kind === 'sweet') {
        p.mesh.rotation.y += dt * 2;
        p.pos.y = 0.45 + Math.sin(performance.now() * 0.004) * 0.12;
        if (flat(p.pos, h.pos) < 1) {
          h.hp = Math.min(h.max, h.hp + 30);
          this.hooks.number(h.pos, 'রসগোল্লা +৩০', 'heal');
          audio.play('heal');
          this.scene.remove(p.mesh);
          return false;
        }
      }
      return true;
    });

    this.tickFx(dt);
  }

  tickFx(dt) {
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
    for (const e of this.enemies) { this.clearWarn(e); this.scene.remove(e.rig.root); }
    for (const o of [...this.shots, ...this.pickups]) this.scene.remove(o.mesh);
    for (const f of this.fx) this.scene.remove(f.m);
    for (const r of this.rocks) this.scene.remove(r.rock, r.mark.g);
    if (this.hero) this.scene.remove(this.hero.holder);
    this.enemies = []; this.shots = []; this.pickups = []; this.fx = []; this.rocks = []; this.hero = null;
  }
}
