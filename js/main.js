// Game flow: title, story, chapters, cinematics, HUD, menus, saving.
import * as THREE from 'three';
import { makeCharacter, animate } from './chars.js';
import { buildWorld, ENVS } from './world.js';
import { Battle, FOES } from './combat.js';
import { CHAPTERS, PROLOGUE, SPEAKERS, ENDING, EPILOGUE, DEFEAT_LINES } from './story.js';
import { sceneSVG } from './scenes.js';
import { createFinisher } from './finisher.js';
import { input, initInput, pollInput, press, releaseAll } from './input.js';
import { createFx } from './fx.js';
import * as audio from './audio.js';
import { speak, stop as hush } from './voice.js';

const $ = (id) => document.getElementById(id);
const bn = (n) => Math.round(n).toLocaleString('bn-BD');
const clamp = THREE.MathUtils.clamp;
const faceAt = (el, i) => { el.style.backgroundPosition = `${(i / 8) * 100}% 50%`; };

// ------------------------------------------------------------------ save
const SAVE_KEY = 'guptodhon.web.v1';
const fresh = () => ({ chapter: 1, unlocked: 1, coins: 0, hp: 0, power: 0, treasures: {}, stars: {}, music: 0.6, sfx: 0.8, muted: false, diff: 'normal', quality: 'high', finished: false, seen: false, intros: {}, gear: {} });
let save = fresh();
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch { /* private mode: play without saving */ }
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* ignore */ } };
const DIFF = { easy: [0.6, 'সহজ'], normal: [1, 'সাধারণ'], hard: [1.5, 'কঠিন'] };
// things the treasury puts on the shelf as the journey goes on
const GEAR = [
  { id: 'khorgo', chapter: 2, price: 220, name: 'অগ্নি খড়্গ', desc: 'জ্বলন্ত চওড়া তলোয়ার · আঘাত +২৫%, নাগাল বেশি', icon: 'sword' },
  { id: 'nupur', chapter: 2, price: 180, name: 'পক্ষীরাজ নূপুর', desc: 'দৌড়ের গতি +১৫%', icon: 'shield' },
  { id: 'chandrahas', chapter: 3, price: 450, name: 'চন্দ্রহাস', desc: 'চাঁদের আলোর মহা-তলোয়ার · আঘাত +৫০%, অনেক দূর নাগাল', icon: 'sword' },
  { id: 'moni', chapter: 3, price: 300, name: 'বজ্রমণি', desc: 'সোনার কাঠির বিদ্যুৎ অনেক তাড়াতাড়ি ফেরে', icon: 'shield' },
];
const owns = (id) => !!save.gear[id];
const stats = () => {
  const blade = owns('chandrahas') ? 2 : owns('khorgo') ? 1 : 0;       // the best sword owned is the one carried
  return {
    maxHp: 130 + save.hp * 30, power: (1 + save.power * 0.15) * [1, 1.25, 1.5][blade],
    blade, reach: [0, 0.35, 0.7][blade], swift: owns('nupur') ? 1.15 : 1, boltWait: owns('moni') ? 0.6 : 1,
  };
};
const treasureCount = () => Object.keys(save.treasures).length;

// ------------------------------------------------------------------ renderer
const canvas = $('game');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
} catch (err) {
  $('screen').className = 'dim';
  $('screen').innerHTML = '<div class="panel frame"><h2>দুঃখিত</h2><p>এই ব্রাউজারে WebGL চালু নেই।</p></div>';
  throw err;
}
const coarse = matchMedia('(pointer: coarse)').matches;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;              // redrawn every other frame: see render()

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 170);
const hemi = new THREE.HemisphereLight(0xffffff, 0x333333, 1);
const sun = new THREE.DirectionalLight(0xffffff, 1.5);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(1024);
Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 17, bottom: -17, near: 1, far: 55 });
sun.shadow.bias = -0.0008;
scene.add(hemi, sun, sun.target);
const fx = createFx(renderer, scene, camera);
fx.setQuality(save.quality);

// Keeps the game smooth on any machine: when frames run late the picture is drawn a little smaller,
// and it sharpens again once there is room. If even the smallest is late, the bloom pass is dropped.
let detail = 1, ceiling = 1, frames = 0, spent = 0, calm = 0, settling = 2, shadowTick = 0;
function pace(seconds) {
  if (document.hidden || seconds > 0.25) return;    // a stall or a hidden tab says nothing about speed
  spent += seconds;
  if (++frames < 40) return;
  const average = spent / frames;
  frames = 0; spent = 0;
  if (settling > 0) { settling--; return; }         // ignore the busy moments after loading
  if (average > 1 / 50) {
    calm = 0;
    if (detail > 0.56) { ceiling = detail * 0.93; detail = Math.max(0.55, detail * (average > 1 / 35 ? 0.75 : 0.87)); resize(); settling = 1; }
    else if (average > 1 / 40) fx.setQuality('low');
  } else if (average < 1 / 57 && detail < ceiling && ++calm >= 6) {
    calm = 0; detail = Math.min(ceiling, detail * 1.08); resize(); settling = 1;
  }
}

function resize() {
  const sharpest = Math.min(devicePixelRatio || 1, save.quality === 'low' ? 1 : coarse ? 1.25 : 1.4);
  fx.setSize(innerWidth, innerHeight, sharpest * detail);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1.2 ? Math.min(70, 42 * 1.2 / camera.aspect * 0.82) : 42;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ------------------------------------------------------------------ state
let mode = 'title';           // title | story | play | cine | dialog | pause | menu | over
let world = null, chapter = null, run = null, actors = [];
let shake = 0, time = 0, focusX = 0;
let slow = 1, slowT = 0, combo = 0, comboT = 0, hurtFlash = 0, punch = 0;
let cine = null, shot = null;          // cinematic timer and camera override

const battle = new Battle(scene, {
  toast,
  shake: (v) => { shake = Math.max(shake, v); },
  coins: (n) => { if (run) run.coins += n; },
  treasure: (p) => {
    save.treasures[p.id] = 1;
    run.found++;
    run.coins += 30;
    persist();
    stamp('যকের ধন!');
  },
  combo: (n) => {
    combo += n; comboT = 2.2;
    if (run) run.best = Math.max(run.best, combo);
    const el = $('combo');
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  },
  finish(boss) {
    if (window.__game.fast || !run || !battle.hero) return;
    finisher.start(boss);
    mode = 'finish';
    releaseAll();
    slow = 1; slowT = 0;
    $('numbers').textContent = '';
    $('bars').classList.add('on');
  },
  flash() {
    const el = $('flash');
    el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
  },
  perfect: () => { slowT = 0.55; slow = 0.3; punch = 0.6; stamp('নিখুঁত!'); audio.play('swap'); },
  hurt: (n) => { hurtFlash = 1; combo = 0; if (run) run.taken += n; },
  number(pos, value, kind) {
    const v = new THREE.Vector3(pos.x, (pos.y || 0) + 2.1, pos.z).project(camera);
    if (v.z > 1) return;
    const el = document.createElement('span');
    el.className = kind;
    el.textContent = typeof value === 'number' ? bn(value) : value;
    el.style.left = ((v.x + 1) / 2) * innerWidth + (Math.random() - 0.5) * 30 + 'px';
    el.style.top = ((1 - v.y) / 2) * innerHeight + 'px';
    $('numbers').append(el);
    setTimeout(() => el.remove(), 800);
  },
});

let toastTimer = 0;
function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('on'), 1800);
}
function stamp(text) {
  const el = $('stamp');
  el.textContent = text;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function fade(on) { $('fade').classList.toggle('on', on); await wait(420); }

function clearActors() { actors.forEach((a) => scene.remove(a.obj)); actors = []; }
function setLand(ch) {
  battle.clear();
  clearActors();
  world?.dispose();
  chapter = ch;
  battle.chapter = ch;
  world = buildWorld(scene, ch);
  const e = ENVS[ch.env];
  hemi.color.setHex(e.hemi[0]); hemi.groundColor.setHex(e.hemi[1]); hemi.intensity = e.hemi[2];
  sun.color.setHex(e.sun[0]); sun.intensity = e.sun[1];
}
function addActor(look, x, z, yaw, temp = false) {
  const rig = makeCharacter(look);
  rig.root.position.set(x, 0, z);
  rig.root.rotation.y = yaw;
  scene.add(rig.root);
  const a = { obj: rig.root, rig, look, temp };
  actors.push(a);
  return a;
}

const finisher = createFinisher({ scene, battle, hooks: { shake: (v) => { shake = Math.max(shake, v); }, flash: () => battle.hooks.flash() } });

// ------------------------------------------------------------------ cinematics
// a timed shot: black bars, a title card and a moving camera; any button skips it
function cinematic({ seconds, card, from, to }) {
  return new Promise((resolve) => {
    cine = { t: 0, seconds, from, to, resolve };
    mode = 'cine';
    releaseAll();
    $('bars').classList.add('on');
    if (card) {
      const el = $('card');
      el.querySelector('small').textContent = card[0];
      el.querySelector('h2').textContent = card[1];
      el.querySelector('p').textContent = card[2] || '';
      el.classList.add('on');
    }
  });
}
function endCinematic() {
  const c = cine;
  cine = null; shot = null;
  mode = 'play';
  $('bars').classList.remove('on');
  $('card').classList.remove('on');
  input.pressed.clear();
  c.resolve();
}

// ------------------------------------------------------------------ dialogue
let dlg = null;
function say(lines) {
  return new Promise((resolve) => {
    dlg = { lines, i: 0, shown: 0, done: resolve };
    mode = 'dialog';
    releaseAll();
    $('dialog').hidden = false;
    $('bars').classList.add('on');
    $('d-skip').hidden = lines.length < 2;
    showLine();
  });
}
// frame the speaker like a film close-up above the dialogue box without backing into ahead torches/doors
function lookAtSpeaker(who) {
  shot = null;
  // while the narrator describes the shut mouth of Patalpuri, show it from the front
  if (who === 'narrator' && run && chapter?.gates?.door && world.gateShut('door')) {
    const d = chapter.gates.door;
    shot = { pos: new THREE.Vector3(d - 13, 3.8, 4.5), look: new THREE.Vector3(d, 1.4, 0) };     // aimed low: the prince stays above the text box
    return;
  }
  let pos = null, yaw = 0, size = 1;
  if (who === 'arindam' && battle.hero) { pos = battle.hero.pos; yaw = battle.hero.yaw; }
  else {
    const a = actors.find((x) => x.look === who);
    if (a) { pos = a.obj.position; yaw = a.obj.rotation.y; size = a.rig.spec.scale || 1; }
    const fallen = !a && battle.enemies.find((e) => e.corpse && (e.def.look || e.type) === who);
    if (fallen) {                       // the beaten chief speaks from the ground
      const p = fallen.pos;
      shot = { pos: new THREE.Vector3(p.x - 2.5, 2.8 * fallen.size, p.z + 3.6 * fallen.size), look: new THREE.Vector3(p.x, 0.4, p.z) };
      return;
    }
  }
  if (!pos) return;
  const side = yaw > 0 ? yaw - 0.55 : yaw + 0.55;
  const dist = 3.6 * size;
  shot = {
    pos: new THREE.Vector3(pos.x + Math.sin(side) * dist, 1.9 * size, pos.z + Math.cos(side) * dist),
    look: new THREE.Vector3(pos.x, 1.2 * size, pos.z),
  };
}
function showLine() {
  const line = dlg.lines[dlg.i], sp = SPEAKERS[line.who];
  dlg.shown = 0;
  $('d-name').textContent = line.who === 'narrator' ? '' : sp.name;
  $('dialog').classList.toggle('narrate', sp.face == null);
  $('d-face').hidden = sp.face == null;
  if (sp.face != null) faceAt($('d-face'), sp.face);
  $('d-text').textContent = '';
  $('d-choices').textContent = '';
  $('d-next').hidden = false;
  dlg.voice = speak(line.who, line.text);
  dlg.after = 0;
  lookAtSpeaker(line.who);
}
function closeDialog() {
  hush();
  dlg = null; shot = null;
  $('dialog').hidden = true;
  $('bars').classList.remove('on');
  mode = 'play';
  input.pressed.clear();
}
function endDialog() { const d = dlg; closeDialog(); d.done(); }
function advance() {
  if (!dlg || dlg.choosing) return;
  const text = dlg.lines[dlg.i].text;
  if (dlg.shown < text.length) { dlg.shown = text.length; return; }
  if (++dlg.i >= dlg.lines.length) endDialog(); else showLine();
}
function ask(who, question, answers) {
  return new Promise((resolve) => {
    say([{ who, text: question }]);
    dlg.choosing = true;
    $('d-next').hidden = true;
    for (const a of answers) {
      const b = document.createElement('button');
      b.textContent = a.text;
      b.onclick = (e) => { e.stopPropagation(); audio.play('select'); closeDialog(); resolve(a); };
      $('d-choices').append(b);
    }
    $('d-choices').firstChild.focus({ preventScroll: true });
  });
}
$('dialog').addEventListener('click', advance);
$('d-skip').addEventListener('click', (e) => { e.stopPropagation(); if (dlg && !dlg.choosing) endDialog(); });

// ------------------------------------------------------------------ storybook pages
// a run of illustrated pages; tap, Enter or the button turns the page
let book = null;
function storyPages(pages, label = '') {
  if (!pages?.length || window.__game.fast) return Promise.resolve();
  return new Promise((resolve) => {
    book = { pages, i: 0, label, done: resolve, scene: null };
    mode = 'story';
    closeScreen();
    releaseAll();
    $('hud').hidden = true;
    $('story').hidden = false;
    showPage();
    $('s-next').focus({ preventScroll: true });
  });
}
function showPage() {
  const pg = book.pages[book.i], el = $('story');
  if (pg.scene !== book.scene) {          // only repaint the picture when it changes
    book.scene = pg.scene;
    for (const art of el.querySelectorAll('.art, .plate')) {
      art.innerHTML = sceneSVG(pg.scene);
      art.classList.remove('turn'); void art.offsetWidth; art.classList.add('turn');
    }
  }
  el.querySelector('.chap').textContent = book.label;
  el.querySelector('h2').textContent = pg.title || '';
  const sp = pg.who && SPEAKERS[pg.who];
  const hasFace = !!(sp && sp.face != null);
  el.classList.toggle('has-who', hasFace);
  el.querySelector('.who').hidden = !hasFace;
  if (hasFace) { faceAt(el.querySelector('.who .face'), sp.face); el.querySelector('.who b').textContent = sp.name; }
  const p = el.querySelector('p');
  p.textContent = pg.text;
  p.scrollTop = 0;
  const v = speak('narrator', pg.text), at = book.i, mine = book;
  v?.addEventListener('ended', () => setTimeout(() => { if (book === mine && book.i === at) turnPage(); }, 900));
  for (const n of [p, el.querySelector('.page-head')]) { n.style.animation = 'none'; void n.offsetWidth; n.style.animation = 'rise .6s both'; }
  el.querySelector('.dots').innerHTML = book.pages.length > 1 ? book.pages.map((_, i) => `<i class="${i === book.i ? 'on' : i < book.i ? 'seen' : ''}"></i>`).join('') : '';
  $('s-next').textContent = book.i === book.pages.length - 1 ? 'এগিয়ে চলো ▸' : 'পাতা ওল্টাও ▸';
  $('s-skip').style.visibility = book.pages.length < 2 ? 'hidden' : '';
}
function endBook() { hush(); const b = book; book = null; $('story').hidden = true; mode = 'menu'; b.done(); }
function turnPage() {
  if (!book) return;
  audio.wake(); audio.play('select');
  if (++book.i >= book.pages.length) endBook(); else showPage();
}
$('s-next').onclick = (e) => { e.stopPropagation(); turnPage(); };
$('s-skip').onclick = (e) => { e.stopPropagation(); if (book) endBook(); };
$('story').addEventListener('click', (e) => { if (!e.target.closest('.book')) turnPage(); });
const prologue = () => storyPages(PROLOGUE, 'সূচনা').then(() => { save.seen = true; persist(); });

// ------------------------------------------------------------------ chapter runner
const TIPS = [
  'শত্রু অস্ত্র তুললেই সাবধান — কাছে থাকলে সোজা আঘাত লাগবে। ঠিক শেষ মুহূর্তে গড়ালে সময় ধীর হয়ে যায়।',
  'যকের ধনের হাঁড়ি রাস্তার ধারে লুকোনো — তলোয়ারে ভেঙে নাও।',
  'সোনার কাঠির বিদ্যুৎ একসঙ্গে তিন শত্রুকে ছুঁতে পারে।',
];
async function loadingScreen(ch) {
  if (window.__game.fast) return;
  const el = $('loading');
  el.querySelector('.art').innerHTML = sceneSVG(ch.scene);
  el.querySelector('small').textContent = 'অধ্যায় ' + bn(ch.id);
  el.querySelector('h2').textContent = ch.title;
  el.querySelector('p').textContent = ch.sub;
  el.querySelector('em').textContent = TIPS[ch.id - 1];
  el.hidden = false;
  await wait(2700);
}

let starting = false;
async function startChapter(n) {
  if (starting) return;
  starting = true;
  run = null; waiter = null; cine = null; shot = null; dlg = null;
  hush();
  finisher.end();
  mode = 'menu';
  audio.play('conch');
  await fade(true);
  closeScreen();
  $('dialog').hidden = true;
  $('hud').hidden = true;
  $('bars').classList.remove('on');
  const ch = CHAPTERS[n - 1];
  const loading = loadingScreen(ch);
  await fade(false);
  setLand(ch);
  // model this chapter's chiefs behind the loading screen, so none of them stalls the game later
  for (const step of ch.steps) for (const t of [step.boss, ...(step.waves || []).flat()]) if (t) makeCharacter(FOES[t].look || t);
  save.chapter = n;
  save.unlocked = Math.max(save.unlocked, n);
  persist();

  run = { coins: 0, found: 0, step: 0, taken: 0, best: 0, token: {}, time: 0 };
  battle.diff = DIFF[save.diff][0];
  battle.createHero(stats(), 1, !!ch.wand);
  battle.bounds = { min: -2, max: 8 };
  combo = 0;
  ch.actors.forEach((a) => addActor(a.look, a.x, a.z, a.yaw));
  ch.treasures.forEach(([x, z], i) => {
    const id = `${n}-${i}`;
    if (!save.treasures[id]) battle.addPot(x, z, id); else run.found++;
  });
  focusX = 1;
  hudCache = '';
  await loading;
  renderer.compile(scene, camera);                  // build the shaders behind the loading page, not mid-play
  settling = 2;
  await fade(true);
  $('loading').hidden = true;
  $('hud').hidden = false;
  mode = 'play';
  starting = false;
  await fade(false);
  const token = run.token;
  if (!window.__game.fast) {
    await cinematic({ seconds: ch.opening ? 6 : 4.2, card: ['অধ্যায় ' + bn(n), ch.title, ch.sub],
      from: ch.opening?.from || { pos: [13, 7, 13], look: [15, 1.5, -5] }, to: ch.opening?.to || { pos: [1, 3.2, 8], look: [3, 1.3, -1] } });
  }
  if (run && run.token === token) runSteps(token);
}

// steps are awaited one after another; a restart or quit swaps the token and abandons this loop
let waiter = null;
const until = (cond) => new Promise((resolve) => { waiter = { cond, resolve }; });

async function runSteps(token) {
  const live = () => run && run.token === token;
  const settle = async (ms) => { await wait(ms); while (live() && mode !== 'play') await wait(100); };
  for (let i = 0; i < chapter.steps.length; i++) {
    if (!live()) return;
    const step = chapter.steps[i];
    run.step = i;
    run.goal = null;
    if (step.type === 'say') {
      setQuest('');
      await settle(250);
      if (!live()) return;
      // bring the boss on stage for its own words
      if (step.boss && !actors.some((a) => a.temp)) {
        const look = FOES[step.boss].look || step.boss;
        const x = Math.min(battle.hero.pos.x + 7, battle.bounds.max + 3);
        addActor(look, x, 0, -Math.PI / 2, true);
        battle.hero.yaw = Math.PI / 2;
        audio.play('roar');
        shake = 0.5;
      }
      await say(step.lines);
      actors.filter((a) => a.temp).forEach((a) => scene.remove(a.obj));
      actors = actors.filter((a) => !a.temp);
    } else if (step.type === 'gate') {
      stamp(step.shout);
      audio.play('slam');
      world.openGate(step.id);
      shake = 0.7;
      if (step.id === 'door' && !window.__game.fast) {
        // face the mouth while the fallen rock sinks away
        const d = chapter.gates.door;
        await cinematic({ seconds: 3.6, from: { pos: [d - 13, 2.4, 3.2], look: [d, 3.2, 0] }, to: { pos: [d - 8.5, 2.6, 1.6], look: [d + 3, 2.6, 0] } });
        if (!live()) return;
      }
      await settle(1600);
      if (!live()) return;
      world.clearGate(step.id);
    } else if (step.type === 'walk') {
      setQuest(step.label);
      run.goal = step.x;
      battle.bounds.max = step.x + 3;
      battle.bounds.min = Math.max(-2, battle.hero.pos.x - 14);
      await until(() => battle.hero.pos.x >= step.x - 0.4);
    } else if (step.type === 'riddle') {
      setQuest('');
      for (;;) {
        const a = await ask(step.who, step.question, step.answers);
        if (!live()) return;
        await say(a.good ? step.good : step.bad);
        if (!live()) return;
        if (a.good || !step.retry) break;
      }
      if (step.heal) { battle.hero.hp = battle.hero.max; stamp('প্রাণ ফিরে পেলে'); audio.play('heal'); }
    } else if (step.type === 'wand') {
      setQuest(step.label);
      run.goal = step.x;
      battle.bounds.max = step.x + 3;
      battle.addWand(step.x, 0);
      await until(() => battle.hero.pos.x >= step.x - 0.8 && Math.abs(battle.hero.pos.z) < 2.5);
      const w = battle.pickups.find((p) => p.kind === 'wand');
      w.gone = true;
      scene.remove(w.mesh);
      battle.setWand(true);
      battle.burst(battle.hero.pos, 0xffd860, 60, 8);
      stamp('সোনার কাঠি!');
      audio.play('win');
      await settle(1300);
    } else if (step.type === 'fight' || step.type === 'boss') {
      setQuest(step.label);
      battle.bounds.min = Math.max(-2, step.x - 9);
      battle.bounds.max = step.x + 11;
      if (step.type === 'boss') {
        const def = FOES[step.boss];
        const boss = battle.spawn(step.boss, step.x + 6, 0);
        boss.spawn = 0.01;
        battle.updateEnemy(boss, 0.02);
        if (!window.__game.fast) {
          const p = boss.pos, k = boss.size;
          await cinematic({ seconds: 2.8, card: ['প্রধান শত্রু', def.name],
            from: { pos: [p.x - 5.5 * k, 0.8, p.z + 4 * k], look: [p.x, 1.7 * k, p.z] },
            to: { pos: [p.x - 3.4 * k, 2.1 * k, p.z + 2.6 * k], look: [p.x, 1.5 * k, p.z] } });
          if (!live()) return;
        }
        await until(() => battle.alive === 0);
      } else {
        for (let w = 0; w < step.waves.length; w++) {
          if (w) { await settle(600); if (!live()) return; toast('আরও আসছে!'); }
          step.waves[w].forEach((type, k) => {
            const side = k % 2 ? 1 : -1;
            const x = clamp(battle.hero.pos.x + side * (4.5 + (k % 3)), battle.bounds.min + 1, battle.bounds.max - 1);
            battle.spawn(type, x, ((k * 5) % 13) - 6, k * 0.35);
          });
          await until(() => battle.alive === 0);
          if (!live()) return;
        }
      }
      if (!live()) return;
      battle.bounds.max = chapter.length;
      stamp(step.type === 'boss' ? 'বিজয়!' : 'পথ পরিষ্কার');
      audio.play('win');
      if (step.type === 'boss') { slowT = 0.9; slow = 0.25; }
      const h = battle.hero;                       // a breather after every fight
      h.hp = Math.min(h.max, h.hp + h.max * 0.4);
      await settle(1000);
    }
  }
  if (live()) finishChapter();
}

// ------------------------------------------------------------------ screens
function screen(html, actions = {}, cls = 'dim') {
  const el = $('screen');
  $('stamp').classList.remove('on');
  $('toast').classList.remove('on');
  el.className = cls;
  el.innerHTML = html;
  for (const b of el.querySelectorAll('[data-go]')) b.onclick = () => { audio.wake(); audio.play('select'); actions[b.dataset.go]?.(b); };
  (el.querySelector('[data-focus]') || el.querySelector('button'))?.focus({ preventScroll: true });
}
function closeScreen() { $('screen').className = ''; $('screen').innerHTML = ''; }

// line icons for menus
const ico = (d) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const ICON = {
  play: ico('M7 4l13 8-13 8z'),
  book: ico('M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1zM12 6v14'),
  map: ico('M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14'),
  chest: ico('M3 10h18v9H3zM3 10a9 5 0 0 1 18 0M10 13h4v3h-4z'),
  gear: ico('M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2'),
  help: ico('M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01'),
  home: ico('M3 11l9-7 9 7M5 10v10h14V10'),
  retry: ico('M20 12a8 8 0 1 1-3-6.2M20 4v5h-5'),
  shield: ico('M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z'),
  sword: ico('M20 3l-1 5-10 10-3-3L16 5zM6 15l3 3M7 18l-3 3'),
  sound: ico('M4 9h4l5-4v14l-5-4H4zM17 8a5 5 0 0 1 0 8'),
  lock: ico('M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z'),
  crown: ico('M3 18h18l-2-11-5 4-2-6-2 6-5-4z'),
};

// Read design tokens from :root CSS custom properties so canvas & SVG stay synced with style.css
const cssToken = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
let THEME = null;
const getTheme = () => (THEME ||= {
  gold: cssToken('--gold'),
  goldHi: cssToken('--gold-hi'),
  goldLine: cssToken('--gold-line'),
  teal: cssToken('--teal'),
  jade: cssToken('--jade'),
  danger: cssToken('--danger'),
  textHi: cssToken('--text-hi'),
  road: cssToken('--bg-card'),
});

// fireflies over the painted title art
const titleMotes = () => {
  const t = getTheme();
  return `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${
    Array.from({ length: 34 }, (_, i) => `<circle class="mote" style="animation-delay:${(i * 0.37) % 6}s;animation-duration:${6 + (i % 5)}s" cx="${(i * 467) % 1600}" cy="${380 + ((i * 233) % 500)}" r="${2 + (i % 3)}" fill="${i % 4 ? t.goldHi : t.teal}"/>`).join('')}</svg>`;
};
// phones get the whole screen and a sideways lock once the player starts
function goFull() {
  if (!document.body.classList.contains('touch') || document.fullscreenElement) return;
  const el = document.documentElement;
  el.requestFullscreen?.({ navigationUI: 'hide' }).then(() => window.screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
}
// arrow keys and the pad move between menu buttons
function moveFocus(dir) {
  const items = [...$('screen').querySelectorAll('button:not(:disabled), input')];
  if (!items.length) return;
  const i = items.indexOf(document.activeElement);
  items[(i + dir + items.length) % items.length].focus();
  audio.play('blip');
}
addEventListener('keydown', (e) => {
  if (!$('screen').innerHTML || e.target.type === 'range') return;
  if (e.code === 'ArrowDown' || e.code === 'ArrowRight') { e.preventDefault(); moveFocus(1); }
  if (e.code === 'ArrowUp' || e.code === 'ArrowLeft') { e.preventDefault(); moveFocus(-1); }
});

function titleScreen() {
  hush();
  mode = 'title';
  run = null; waiter = null; dlg = null; cine = null; shot = null;
  $('hud').hidden = true;
  $('dialog').hidden = true;
  $('bars').classList.remove('on');
  $('card').classList.remove('on');
  if (!chapter || chapter.id !== 1) setLand(CHAPTERS[0]);
  battle.clear();
  audio.setMood('menu');
  const started = save.unlocked > 1 || save.coins > 0 || save.finished || save.seen;
  const totalStars = Object.values(save.stars).reduce((a, b) => a + b, 0);
  screen(`<div class="title-art"><img src="assets/menu_bg.png" alt="" width="1280" height="720">${titleMotes()}</div>
    <div class="title-wrap">
      <span class="kicker">বাংলার রূপকথা · ত্রিমাত্রিক অভিযান</span>
      <div class="title-brand">
        <h1 class="logo"><b>মায়াপথ</b><small><span>MAYAPOTH</span> — সোনার কাঠির সন্ধানে</small></h1>
      </div>
      <p class="tagline">অমাবস্যার রাতে পরীরা তুলে নিয়ে গেছে রাজকন্যা মায়াবতীকে। হাতে তলোয়ার আর বুকে ভাঙা চুড়ি নিয়ে বেরিয়ে পড়েছে রাজপুত্র অরিন্দম…</p>
      <nav class="menu" aria-label="মূল তালিকা">
        ${started ? `<button class="primary" data-go="continue" data-focus>${ICON.play}চালিয়ে যাও<small>অধ্যায় ${bn(save.chapter)}</small></button>` : ''}
        <button ${started ? '' : 'class="primary" data-focus'} data-go="new">${ICON.book}${started ? 'নতুন করে শুরু' : 'খেলা শুরু করো'}</button>
        <button data-go="story">${ICON.book}গল্প পড়ো</button>
        <button data-go="chapters">${ICON.map}অভিযানের মানচিত্র<small>${bn(save.unlocked)}/৩</small></button>
        <button data-go="shop">${ICON.chest}রাজভাণ্ডার<small>◉ ${bn(save.coins)}</small></button>
        <button data-go="settings">${ICON.gear}সেটিংস</button>
        <button data-go="help">${ICON.help}কীভাবে খেলব</button>
      </nav>
      <p class="foot-note"><span><i class="ico-pot"></i>যকের ধন ${bn(treasureCount())}/৯</span><span><span class="stars">★</span>তারা ${bn(totalStars)}/৯</span>${save.finished ? `<span>${ICON.crown}গল্প সমাপ্ত</span>` : ''}</p>
    </div>`, {
    continue: () => { goFull(); startChapter(save.chapter); },
    new: newStory,
    chapters: chapterScreen,
    // the whole tale up to the chapter reached, for whoever wants it
    story: async () => { await storyPages([...PROLOGUE, ...CHAPTERS.slice(0, save.unlocked).flatMap((c) => c.intro)], 'গল্পের পুঁথি'); save.seen = true; persist(); titleScreen(); },
    shop: () => shopScreen(titleScreen),
    settings: () => settingsScreen(titleScreen),
    help: () => helpScreen(titleScreen),
  }, 'title');
}

function newStory() {
  const begin = async () => {
    const { music, sfx, muted, diff, quality } = save;
    save = Object.assign(fresh(), { music, sfx, muted, diff, quality });
    persist();
    goFull();
    startChapter(1);
  };
  if (save.unlocked > 1 || save.coins > 0 || save.finished) confirmScreen('নতুন করে শুরু?', 'আগের সব অগ্রগতি, মোহর আর যকের ধন মুছে যাবে।', 'হ্যাঁ, নতুন করে', begin, titleScreen);
  else begin();
}

// a themed yes/no box (no browser confirm popups)
function confirmScreen(title, text, yes, onYes, onNo) {
  screen(`<div class="panel frame" style="width:min(26rem,100%)"><div class="panel-head"><h2>${title}</h2></div><p>${text}</p>
    <div class="row"><button class="btn" data-go="no" data-focus>না, থাক</button><button class="btn red" data-go="yes">${yes}</button></div></div>`, { yes: onYes, no: onNo });
}

const starRow = (n) => `<span class="stars">${[0, 1, 2].map((i) => (i < n ? '★' : '<i>★</i>')).join('')}</span>`;

// the journey drawn on the old map; chapter pins sit on the route
const PINS = [[16, 70], [49, 52], [83, 38]];
function chapterScreen() {
  screen(`<div class="mapbox frame"><div class="panel-head"><h2 class="panel-title">অভিযানের মানচিত্র</h2><span class="purse"><i class="ico-pot"></i>যকের ধন ${bn(treasureCount())}/৯</span></div>
    <div class="parchment-map">${sceneSVG('map')}
      ${CHAPTERS.map((c, k) => {
        const locked = c.id > save.unlocked;
        return `<button class="node ${save.stars[c.id] ? 'done' : c.id === save.chapter ? 'now' : ''}" style="left:${PINS[k][0]}%;top:${PINS[k][1]}%" data-go="c${c.id}" ${locked ? 'disabled' : ''} ${c.id === save.chapter ? 'data-focus' : ''}>
          <i>${locked ? ICON.lock : bn(c.id)}</i><b>${c.title}</b>${starRow(save.stars[c.id] || 0)}
          <small>যকের ধন ${bn(c.treasures.filter((_, i) => save.treasures[`${c.id}-${i}`]).length)}/৩</small></button>`;
      }).join('')}
    </div>
    <div class="row"><button class="btn" data-go="story">${'সূচনার পুঁথি পড়ো'}</button><button class="btn gold" data-go="back">মূল পাতায় ফিরো</button></div></div>`, {
    back: titleScreen,
    story: async () => { await prologue(); titleScreen(); },
    ...Object.fromEntries(CHAPTERS.map((c) => [`c${c.id}`, () => { goFull(); startChapter(c.id); }])),
  });
}

function shopScreen(back) {
  const cur = stats();
  const items = [
    ['hp', 'রাজকীয় বর্ম', `প্রাণ ${bn(cur.maxHp)}${save.hp < 5 ? ' → ' + bn(cur.maxHp + 30) : ''}`, 5],
    ['power', 'শান-দেওয়া তলোয়ার', `আঘাতের জোর ${bn(cur.power * 100)}%${save.power < 5 ? ' → ' + bn((cur.power + 0.15) * 100) + '%' : ''}`, 5],
  ];
  const price = (k) => 70 + save[k] * 70;
  const icons = { hp: ICON.shield, power: ICON.sword };
  const pips = (lvl, max) => `<span class="pips">${Array.from({ length: max }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</span>`;
  const draw = () => {
    const sNow = stats();
    const shelf = GEAR.map((g) => {
      const has = owns(g.id), locked = !has && save.unlocked < g.chapter;
      return `<button class="item" data-go="${g.id}" ${has || locked || save.coins < g.price ? 'disabled' : ''}>
        <span><span class="ico">${locked ? ICON.lock : icons[g.icon === 'sword' ? 'power' : 'hp']}</span><span><b>${g.name}</b><small>${locked ? `অধ্যায় ${bn(g.chapter)}-এ পৌঁছালে পাওয়া যাবে` : g.desc}</small></span></span><span class="price">${has ? 'নেওয়া আছে' : '◉ ' + bn(g.price)}</span></button>`;
    }).join('');
    items[0][2] = `প্রাণ ${bn(sNow.maxHp)}${save.hp < 5 ? ' → ' + bn(sNow.maxHp + 30) : ' (সর্বোচ্চ)'}`;
    items[1][2] = `তলোয়ার ও বিদ্যুতের জোর ${bn(sNow.power * 100)}%${save.power < 5 ? ' → ' + bn((sNow.power + 0.15) * 100) + '%' : ' (সর্বোচ্চ)'}`;
    screen(`<div class="panel frame"><div class="panel-head"><h2>রাজভাণ্ডার</h2><span class="purse"><i class="ico-coin"></i>${bn(save.coins)}</span></div>
      <p>পথে কুড়োনো মোহর দিয়ে রাজপুত্র অরিন্দমের বর্ম ও অস্ত্র আরও শক্তিশালী করো।</p>
      <div class="list">${items.map(([k, name, desc, max]) => `<button class="item" data-go="${k}" ${save[k] >= max || save.coins < price(k) ? 'disabled' : ''}>
        <span><span class="ico">${icons[k]}</span><span><b>${name}</b><small>${desc}</small>${pips(save[k], max)}</span></span><span class="price">${save[k] >= max ? 'পূর্ণ' : '◉ ' + bn(price(k))}</span></button>`).join('')}${shelf}</div>
      <div class="row"><button class="btn gold" data-go="back" data-focus>সম্পন্ন</button></div></div>`,
      { back, ...Object.fromEntries(items.map(([k]) => [k, () => { save.coins -= price(k); save[k]++; persist(); audio.play('coin'); draw(); }])),
        ...Object.fromEntries(GEAR.map((g) => [g.id, () => { save.coins -= g.price; save.gear = { ...save.gear, [g.id]: 1 }; persist(); audio.play('coin'); draw(); }])) });
  };
  draw();
}

function settingsScreen(back) {
  const draw = () => {
    const seg = (key, options) => `<div class="seg">${options.map(([v, label]) => `<button data-go="${key}-${v}" class="${String(save[key]) === v ? 'on' : ''}">${label}</button>`).join('')}</div>`;
    screen(`<div class="panel frame"><div class="panel-head"><h2>সেটিংস</h2></div><div class="list">
      <label class="item"><span><b>সুরের মাত্রা</b><small>${bn(save.music * 100)}%</small></span><input type="range" id="s-music" min="0" max="1" step="0.1" value="${save.music}"></label>
      <label class="item"><span><b>শব্দের মাত্রা</b><small>${bn(save.sfx * 100)}%</small></span><input type="range" id="s-sfx" min="0" max="1" step="0.1" value="${save.sfx}"></label>
      <div class="item"><b>সব শব্দ</b>${seg('muted', [['false', 'চালু'], ['true', 'বন্ধ']])}</div>
      <div class="item"><b>কঠিনতা</b>${seg('diff', Object.entries(DIFF).map(([k, [, l]]) => [k, l]))}</div>
      <div class="item"><b>দৃশ্যের মান</b>${seg('quality', [['high', 'সিনেমাটিক'], ['low', 'হালকা']])}</div>
      <div class="item"><b>পূর্ণ পর্দা</b><div class="seg"><button data-go="full">বদলাও</button></div></div>
      </div><div class="row"><button class="btn gold" data-go="back" data-focus>সম্পন্ন</button></div></div>`, {
      back,
      full: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {})),
      'muted-false': () => set({ muted: false }),
      'muted-true': () => set({ muted: true }),
      'quality-high': () => set({ quality: 'high' }),
      'quality-low': () => set({ quality: 'low' }),
      ...Object.fromEntries(Object.keys(DIFF).map((k) => [`diff-${k}`, () => set({ diff: k })])),
    });
    for (const k of ['music', 'sfx']) {
      $('s-' + k).oninput = (e) => {
        save[k] = +e.target.value;
        e.target.previousElementSibling.querySelector('small').textContent = bn(save[k] * 100) + '%';
        persist();
        audio.setVolumes(save);
      };
    }
  };
  const set = (patch) => {
    Object.assign(save, patch);
    persist();
    audio.setVolumes(save);
    battle.diff = DIFF[save.diff][0];
    fx.setQuality(save.quality);
    resize();
    draw();
  };
  draw();
}

function helpScreen(back) {
  const touch = document.body.classList.contains('touch');
  const rows = touch
    ? [['হাঁটা', 'বাঁ দিকের সোনালি চাকা'], ['তলোয়ার (পরপর ৩ আঘাত)', 'লাল “আঘাত” বোতাম'], ['গড়িয়ে বাঁচা', '“গড়াও” বোতাম'], ['সোনার কাঠির বিদ্যুৎ', '“বিদ্যুৎ” বোতাম'], ['ঘূর্ণি তলোয়ার', 'সোনালি দণ্ড ভরলে “ঘূর্ণি”'], ['বিরতি', 'ওপরে ডানে ❚❚']]
    : [['হাঁটা', 'WASD / তীর'], ['তলোয়ার (পরপর ৩ আঘাত)', 'J বা ক্লিক'], ['গড়িয়ে বাঁচা', 'Space / Shift'], ['সোনার কাঠির বিদ্যুৎ', 'Z / K / ডান ক্লিক'], ['ঘূর্ণি তলোয়ার (দণ্ড ভরলে)', 'E'], ['বিরতি', 'Esc / P']];
  screen(`<div class="panel frame"><div class="panel-head"><h2>কীভাবে খেলব</h2></div><div class="list cols">${rows.map(([a, b]) => `<div class="item"><span><b>${a}</b><small>${b}</small></span></div>`).join('')}</div>
    <p>শত্রু অস্ত্র তুললে বুঝবে আঘাত আসছে — কাছে থাকলে সোজা লাগবে, তাই সরে যাও বা ঠিক শেষ মুহূর্তে গড়াও, তাতে সময় ধীর হয়ে যায়। রাস্তার ধারে লুকোনো যকের ধনের হাঁড়ি ভাঙলে মোহর মেলে। গেমপ্যাডও চলে।</p>
    <div class="row"><button class="btn gold" data-go="back" data-focus>বুঝেছি</button></div></div>`, { back });
}

function pauseScreen() {
  mode = 'pause';
  releaseAll();
  const it = (go, icon, label, focus = '') => `<button class="item" data-go="${go}" ${focus}><span><span class="ico">${icon}</span><b>${label}</b></span></button>`;
  screen(`<div class="panel frame" style="width:min(28rem,100%)"><div class="panel-head"><h2>বিরতি</h2><small>অধ্যায় ${bn(chapter.id)} · ${chapter.title}</small></div>
    <p><b style="color:var(--gold-hi)">${questText || 'গল্প চলছে'}</b></p>
    <div class="list">
      ${it('resume', ICON.play, 'খেলায় ফিরো', 'data-focus')}
      ${it('help', ICON.help, 'কীভাবে খেলব')}
      ${it('settings', ICON.gear, 'সেটিংস')}
      ${it('retry', ICON.retry, 'অধ্যায় নতুন করে')}
      ${it('home', ICON.home, 'মূল পাতা')}
    </div></div>`, {
    resume,
    help: () => helpScreen(pauseScreen),
    settings: () => settingsScreen(pauseScreen),
    retry: () => startChapter(chapter.id),
    home: titleScreen,
  });
}
function resume() { closeScreen(); mode = 'play'; input.pressed.clear(); }

function finishChapter() {
  const n = chapter.id;
  const { coins, found, taken, best, time: secs } = run;
  const stars = 1 + (found >= 3 ? 1 : 0) + (taken <= battle.hero.max * 1.5 ? 1 : 0);
  save.coins += coins;
  save.stars[n] = Math.max(save.stars[n] || 0, stars);
  run = null;
  if (n === CHAPTERS.length) save.finished = true;
  else save.unlocked = Math.max(save.unlocked, n + 1);
  save.chapter = Math.min(n + 1, CHAPTERS.length);
  persist();
  mode = 'menu';
  $('hud').hidden = true;
  audio.play('win');
  const last = n === CHAPTERS.length;
  if (last) audio.setMood('village');
  const ch = chapter;
  // the story carries on in pictures before the scores
  (async () => {
    await fade(true);
    await fade(false);
    await storyPages(last ? [...ch.outro, ...EPILOGUE] : ch.outro, last ? 'শেষ পাতা' : `অধ্যায় ${bn(n)} · সমাপ্ত`);
    resultScreen(n, last, { coins, found, taken, best, secs, stars });
  })();
}

function resultScreen(n, last, { coins, found, taken, best, secs, stars }) {
  const rows = [['সময়', `${bn(Math.floor(secs / 60))} মি. ${bn(secs % 60)} সে.`], ['মোহর', `◉ ${bn(coins)}`], ['যকের ধন', `${bn(found)}/৩`], ['সেরা কম্বো', bn(best)], ['আঘাত সয়েছ', bn(taken)]];
  screen(`<div class="result frame"><div class="result-top"><div class="medal"><div class="face" style="background-position:${((last ? 3 : 0) / 8) * 100}% 50%"></div></div><div><h2 class="grad">${last ? 'সমাপ্ত' : 'অভিযান সফল'}</h2>
    <div class="sub2">${last ? ENDING : `অধ্যায় ${bn(n)} · ${chapter.title}`}</div></div></div>
    <div class="stars">${[0, 1, 2].map((i) => `<span style="animation-delay:${0.4 + i * 0.22}s">${i < stars ? '★' : '<i>★</i>'}</span>`).join('')}</div>
    <div class="tally">${rows.map(([a, b], i) => `<div style="animation-delay:${0.9 + i * 0.1}s"><span>${a}</span><b>${b}</b></div>`).join('')}</div>
    <div class="row">${last ? '<button class="btn gold" data-go="home" data-focus>মূল পাতায়</button>'
      : '<button class="btn" data-go="shop">রাজভাণ্ডার</button><button class="btn gold" data-go="next" data-focus>পরের অধ্যায় ▸</button>'}</div></div>`,
    { home: titleScreen, shop: () => shopScreen(() => startChapter(n + 1)), next: () => startChapter(n + 1) });
}

function overScreen() {
  mode = 'over';
  const n = chapter.id;
  save.coins += run.coins;
  run = null;
  persist();
  $('hud').hidden = true;
  const line = DEFEAT_LINES[Math.floor(Math.random() * DEFEAT_LINES.length)];
  speak('narrator', line);
  screen(`<div class="result frame"><div class="result-top"><div class="medal" style="filter:grayscale(.7)"><div class="face" style="background-position:0 50%"></div></div><div><h2 class="bad">পরাজয়</h2><div class="sub2">${line}</div></div></div>
    <div class="row"><button class="btn" data-go="home">${'মূল পাতা'}</button><button class="btn" data-go="shop">রাজভাণ্ডার</button><button class="btn gold" data-go="retry" data-focus>আবার চেষ্টা ▸</button></div></div>`,
    { home: titleScreen, shop: () => shopScreen(() => startChapter(n)), retry: () => startChapter(n) });
}

// ------------------------------------------------------------------ HUD
let hudCache = '', questText = '', lastHeroK = 1, lastBossK = 1, lastBossId = null;
function setQuest(t) { questText = t; hudCache = ''; }
const radar = $('radar').getContext('2d');
function drawRadar() {
  const h = battle.hero, R = 180, scale = 9, t = getTheme();
  radar.clearRect(0, 0, 360, 360);
  radar.save();
  radar.beginPath(); radar.arc(R, R, R, 0, Math.PI * 2); radar.clip();

  // Subtle brass astrolabe range rings
  radar.strokeStyle = t.goldLine;
  radar.lineWidth = 1.5;
  for (const ringR of [64, 124]) {
    radar.beginPath(); radar.arc(R, R, ringR, 0, Math.PI * 2); radar.stroke();
  }

  radar.translate(R - h.pos.x * scale, R);
  // walkable road
  radar.fillStyle = t.road;
  for (const [from, to, half] of chapter.decks || [[-2, chapter.length, 9]]) {
    radar.fillRect(from * scale, -half * scale, (to - from) * scale, half * 2 * scale);
  }
  radar.strokeStyle = t.goldLine;
  radar.lineWidth = 3;
  radar.strokeRect(battle.bounds.min * scale, -80, (battle.bounds.max - battle.bounds.min) * scale, 160);

  const dot = (x, z, r, color) => {
    radar.fillStyle = color;
    radar.beginPath(); radar.arc(x * scale, z * scale, r, 0, Math.PI * 2); radar.fill();
  };
  for (const p of battle.pickups) dot(p.pos.x, p.pos.z, p.kind === 'sweet' ? 6 : 8, p.kind === 'sweet' ? t.jade : t.gold);
  for (const a of actors) dot(a.obj.position.x, a.obj.position.z, 9, t.teal);
  for (const e of battle.enemies) if (e.dead < 0) dot(e.pos.x, e.pos.z, e.def.boss ? 14 : 8, t.danger);

  if (run.goal != null) {
    const gx = clamp(run.goal, h.pos.x - 17, h.pos.x + 17);
    radar.fillStyle = t.goldHi;
    radar.save();
    radar.translate(gx * scale, 0);
    radar.rotate(Math.PI / 4);
    radar.fillRect(-10, -10, 20, 20);
    radar.restore();
  }
  radar.translate(h.pos.x * scale, h.pos.z * scale);
  radar.rotate(Math.PI - h.yaw);
  radar.fillStyle = t.textHi;
  radar.beginPath();
  radar.moveTo(0, -16);
  radar.lineTo(11, 11);
  radar.lineTo(0, 5);
  radar.lineTo(-11, 11);
  radar.fill();
  radar.restore();
}

function drawHud() {
  const h = battle.hero, boss = battle.boss;
  if (!h || !run || $('hud').hidden) return;
  drawRadar();
  // waypoint over the goal
  const wp = $('waypoint');
  wp.hidden = true;
  if (mode === 'play' && run.goal != null && run.goal - h.pos.x > 3) {
    const v = new THREE.Vector3(Math.min(run.goal, camLook.x + 9), 2.6, 0).project(camera);
    wp.hidden = false;
    wp.style.left = clamp((v.x + 1) / 2, 0.08, 0.9) * innerWidth + 'px';
    wp.style.top = clamp((1 - v.y) / 2, 0.3, 0.72) * innerHeight + 'px';
    wp.lastElementChild.textContent = bn(run.goal - h.pos.x) + ' মিটার';
  }
  $('combo').hidden = combo < 3;
  if (combo >= 3) $('combo').firstElementChild.textContent = '×' + bn(combo);

  // GPU-composited scaleY cooldown fills
  const slot = (id, fillK, ready, locked) => {
    const el = $('sk-' + id);
    el.firstElementChild.style.transform = `scaleY(${clamp(fillK, 0, 1)})`;
    el.classList.toggle('ready', ready);
    el.classList.toggle('locked', locked);
  };
  const boltK = h.wand ? 1 - clamp(h.boltCd / (1.6 * h.boltWait), 0, 1) : 1;
  slot('bolt', 1 - boltK, h.wand && boltK >= 1, !h.wand);
  slot('spin', h.meter / 100, h.meter >= 100, false);

  const tb = document.querySelector('#pad .t-bolt'), ts = document.querySelector('#pad .t-special');
  tb.lastElementChild.style.transform = `scaleY(${h.wand ? 1 - boltK : 0})`;
  tb.classList.toggle('locked', !h.wand); tb.classList.toggle('ready', h.wand && boltK >= 1);
  ts.lastElementChild.style.transform = `scaleY(${1 - h.meter / 100})`;
  ts.classList.toggle('ready', h.meter >= 100);

  const left = battle.alive;
  const data = [Math.ceil(h.hp), h.max, Math.floor(h.meter), h.wand ? 1 : 0, run.coins, run.found, left, boss ? Math.ceil(boss.hp) : -1, questText].join();
  if (data === hudCache) return;
  hudCache = data;

  $('h-wand').hidden = !h.wand;
  const hpBar = document.querySelector('#plate .hp');
  const heroK = clamp(h.hp / h.max, 0, 1);
  hpBar.classList.toggle('low', heroK < 0.3);
  $('h-hp-fill').style.transform = `scaleX(${heroK})`;
  if (heroK > lastHeroK) $('h-hp-ghost').style.transition = 'none';
  else $('h-hp-ghost').style.transition = '';
  $('h-hp-ghost').style.transform = `scaleX(${heroK})`;
  lastHeroK = heroK;
  $('h-hp-num').textContent = `${bn(Math.ceil(h.hp))}/${bn(h.max)}`;

  $('h-mp-fill').style.transform = `scaleX(${clamp(h.meter / 100, 0, 1)})`;
  document.querySelector('#plate .meter').classList.toggle('full', h.meter >= 100);

  $('q-chapter').textContent = `অধ্যায় ${bn(chapter.id)} · ${chapter.title}`;
  if ($('q-text').textContent !== questText) {
    const q = $('objective');
    q.classList.remove('new'); void q.offsetWidth; q.classList.add('new');
  }
  $('objective').hidden = !questText;
  $('q-text').textContent = questText;
  $('q-count').textContent = left && !boss ? `· বাকি ${bn(left)}` : '';
  $('p-coins').textContent = bn(save.coins + run.coins);
  $('p-treasure').textContent = `${bn(run.found)}/৩`;

  $('bossbar').hidden = !boss;
  if (boss) {
    const bossKey = boss.def.look || boss.type;
    const sp = SPEAKERS[bossKey];
    $('b-medal').hidden = !(sp && sp.face != null);
    if (sp && sp.face != null) faceAt($('b-face'), sp.face);
    $('b-name').textContent = boss.def.name;
    $('b-hp-num').textContent = `${bn(Math.ceil(boss.hp))}/${bn(boss.max)}`;
    const bossK = clamp(boss.hp / boss.max, 0, 1);
    if (boss !== lastBossId || bossK > lastBossK) $('b-hp-ghost').style.transition = 'none';
    else $('b-hp-ghost').style.transition = '';
    $('b-hp-fill').style.transform = `scaleX(${bossK})`;
    $('b-hp-ghost').style.transform = `scaleX(${bossK})`;
    lastBossK = bossK;
    lastBossId = boss;
  } else {
    lastBossId = null;
  }
}

// ------------------------------------------------------------------ loop
const STEP = 1 / 60;
let acc = 0, last = performance.now(), secondAcc = 0, navHeld = false;
const camPos = new THREE.Vector3(1, 6, 11), camLook = new THREE.Vector3(3, 1, 0);
const idle = { speed: 0, attack: -1, roll: -1, dead: -1, cast: -1 };
const frozen = { x: 0, z: 0, pressed: new Set() };

function update(dt) {
  time += dt;
  const p = input.pressed;
  slowT -= dt;
  if (slowT <= 0) slow = 1;
  hurtFlash = Math.max(0, hurtFlash - dt * 2.4);
  punch = Math.max(0, punch - dt * 2);
  comboT -= dt;
  if (comboT <= 0) combo = 0;

  if (mode === 'play') {
    if (p.has('pause')) pauseScreen();
    else {
      secondAcc += dt;
      if (run && secondAcc >= 1) { secondAcc -= 1; run.time++; }
      const h = battle.hero;
      const dying = h && h.dead >= 0;
      battle.update(dt * (dying ? 0.4 : slow), input, false);
      if (waiter && waiter.cond()) { const w = waiter; waiter = null; w.resolve(); }
      if (battle.hero && battle.hero.dead > 1.4 && run) { waiter = null; run.token = null; overScreen(); }
    }
  } else if (mode === 'finish') {
    if (finisher.update(dt)) {
      finisher.end();
      mode = 'play';
      $('bars').classList.remove('on');
      input.pressed.clear();
    }
  } else if (mode === 'cine' && cine) {
    cine.t += dt;
    if (cine.t >= cine.seconds || (cine.t > 0.5 && (p.has('confirm') || p.has('attack') || p.has('pause')))) endCinematic();
    else if (battle.hero) battle.update(dt, frozen, true);
  } else if (mode === 'dialog' && dlg) {
    const text = dlg.lines[dlg.i].text, v = dlg.voice;
    if (dlg.shown < text.length) {
      const before = Math.floor(dlg.shown / 3);
      // the words keep pace with the voice; without one they type on their own
      if (v && v.duration > 0 && !v.error) dlg.shown = Math.max(dlg.shown, Math.min(text.length, text.length * (v.currentTime / v.duration) * 1.1));
      else dlg.shown = Math.min(text.length, dlg.shown + dt * 45);
      if (!v && Math.floor(dlg.shown / 3) !== before) audio.play('blip');
    }
    const t = text.slice(0, Math.floor(dlg.shown));
    if ($('d-text').textContent !== t) $('d-text').textContent = t;
    if (p.has('confirm') || p.has('attack')) advance();
    else if (v?.ended && !dlg.choosing) {               // a spoken line moves on by itself
      dlg.after += dt;
      if (dlg.after > 0.7) { dlg.shown = text.length; advance(); }
    }
    if (battle.hero) battle.update(dt, frozen, true);
  } else if (mode === 'pause' && p.has('pause')) resume();
  else if (mode === 'story' && (p.has('confirm') || p.has('attack'))) turnPage();

  // the pad drives the menus too
  if ($('screen').innerHTML) {
    const push = Math.abs(input.z) > 0.6;
    if (push && !navHeld && navigator.getGamepads?.()[0]) moveFocus(Math.sign(input.z));
    navHeld = push;
    if (p.has('confirm') && navigator.getGamepads?.()[0]) document.activeElement?.click?.();
  }

  if (mode !== 'pause') for (const a of actors) animate(a.rig, dt, idle);
  input.pressed.clear();
  shake = Math.max(0, shake - dt * 1.6);

  if (run && battle.hero) {
    const boss = battle.boss;
    audio.setMood(boss ? 'boss' : battle.alive ? 'battle' : chapter.music);
    const h = battle.hero.pos;
    focusX = boss ? h.x * 0.65 + boss.pos.x * 0.35 : h.x + 1.4;
  }
}

// a soft key light on whoever is speaking, so faces are never lost against the rock
const fightLight = new THREE.PointLight(0xffe4c4, 0, 13, 1.3);
scene.add(fightLight);
const speakLight = new THREE.PointLight(0xffdcb4, 0, 14, 1.4);
scene.add(speakLight);
const want = new THREE.Vector3(), look = new THREE.Vector3(), vA = new THREE.Vector3(), vB = new THREE.Vector3();
const bossCam = { x: 0 };   // the boss-fight camera slides along x only
function render(dt) {
  let k = 1 - Math.exp(-dt * 5.5);
  if (finisher.active) {
    finisher.shot(want, look);
    k = 1 - Math.exp(-dt * 7);
  } else if (cine) {
    const t = Math.min(1, cine.t / cine.seconds), e = t * t * (3 - 2 * t);
    want.fromArray(cine.from.pos).lerp(vA.fromArray(cine.to.pos), e);
    look.fromArray(cine.from.look).lerp(vB.fromArray(cine.to.look), e);
    k = 1;
  } else if (shot) {
    want.copy(shot.pos); look.copy(shot.look);
    k = 1 - Math.exp(-dt * 4);
  } else if (!run) {
    want.set(4 + Math.sin(time * 0.15), 3, 10); look.set(6, 1.8, -3);
  } else {
    const h = battle.hero, boss = battle.boss && battle.boss.dead < 0 ? battle.boss : null;
    const hz = h ? h.pos.z : 0;
    if (boss && h) {
      // a fixed-angle arena shot: the camera only slides sideways between hero and boss, it never
      // turns, tilts or zooms, so dodging around the boss can't swing the view
      const b = boss.pos;
      const cx = (h.pos.x + b.x) / 2;
      const dist = 15 + (boss.size || 1) * 1.5;
      bossCam.x += (cx - bossCam.x) * (1 - Math.exp(-dt * 2.4));
      want.set(bossCam.x - 1.2, 4 + dist * 0.42, 3 + dist);
      look.set(bossCam.x, 1.4, 2.2);   // aimed a little toward the camera side so the near edge stays clear of the HUD
      k = 1 - Math.exp(-dt * 4);
    } else {
      if (h) bossCam.x = focusX;
      want.set(focusX - 1.2, 6.2, hz * 0.5 + 11);
      look.set(focusX + 0.4, 1.2, hz * 0.5 - 0.9);
    }
  }
  speakLight.intensity = shot && !cine ? 26 : 0;
  if (shot) speakLight.position.set(shot.pos.x * 0.7 + shot.look.x * 0.3 - 0.8, shot.pos.y + 0.9, shot.pos.z * 0.7 + shot.look.z * 0.3);
  // the fighters carry their own soft light so they read clearly against dark rock
  const who = battle.hero, chief = battle.boss;
  fightLight.intensity = run && who && chapter.env === 'patal' && !shot ? (chief ? 34 : 16) : 0;
  if (who) fightLight.position.set(chief ? (who.pos.x + chief.pos.x) / 2 : who.pos.x + 0.5, chief ? 5 : 3.4, (chief ? (who.pos.z + chief.pos.z) / 2 : who.pos.z) + 3.2);
  camPos.lerp(want, k);
  camLook.lerp(look, k);
  camera.position.copy(camPos);
  if (shake > 0 && mode !== 'pause') camera.position.add(vA.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, 0));
  camera.lookAt(camLook);
  sun.position.set(camLook.x - 9, 17, 10);
  sun.target.position.set(camLook.x, 0, 0);
  world.update(time, camLook.x, mode === 'pause' ? 0 : dt, camera.position.z);

  const h = battle.hero;
  fx.uniforms.damage.value = hurtFlash * 0.75 + (h && h.hp < h.max * 0.25 && run ? 0.22 + Math.sin(time * 5) * 0.1 : 0);
  fx.uniforms.grey.value = h && h.dead >= 0 ? Math.min(1, h.dead * 1.5) : slow < 1 ? 0.35 : 0;
  fx.uniforms.punch.value = punch;
  drawHud();
  $('hud').classList.toggle('quiet', mode === 'dialog' || mode === 'cine' || mode === 'finish');
  $('touch').hidden = !(document.body.classList.contains('touch') && mode === 'play');
  renderer.shadowMap.needsUpdate = (shadowTick++ & 1) === 0;
  fx.render(dt);
}

function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  pace((now - last) / 1000);
  last = now;
  pollInput();
  acc += dt;
  while (acc >= STEP) { update(STEP); acc -= STEP; }
  render(dt);
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------------ boot
// testing hooks (used by tools/playtest.js and the browser console); `fast` skips loading screens and cinematics
window.__game = {
  battle,
  fast: false,
  get mode() { return mode; },
  get run() { return run; },
  get chapter() { return chapter; },
  camera,
  start: startChapter,
  step(seconds) { for (let i = 0; i < seconds / STEP; i++) update(STEP); render(STEP); },
  press,
  input,
};

// model the prince and the rakkhos while the title is on screen, so no fight ever stalls
setTimeout(() => { makeCharacter('arindam'); setTimeout(() => makeCharacter('demon'), 400); }, 900);
faceAt($('h-face'), 0);
initInput(() => { audio.wake(); });

// phones held upright get a gentle "turn sideways" card (it can be dismissed)
let rotateOk = false;
const portrait = matchMedia('(orientation: portrait)');
function checkRotate() {
  const show = !rotateOk && document.body.classList.contains('touch') && portrait.matches;
  $('rotate').hidden = !show;
  if (show && mode === 'play') pauseScreen();
}
portrait.addEventListener?.('change', checkRotate);
addEventListener('resize', checkRotate);
$('r-ok').onclick = () => { rotateOk = true; checkRotate(); };
checkRotate();
audio.setVolumes(save);
$('b-pause').onclick = (e) => { e.currentTarget.blur(); press('pause'); };
document.addEventListener('visibilitychange', () => {
  audio.suspend(document.hidden);
  if (document.hidden && mode === 'play') pauseScreen();
});
titleScreen();
const qp = new URLSearchParams(location.search);
if (qp.get('fast') === '1') window.__game.fast = true;
const qCh = +qp.get('ch');
if (qCh >= 1 && qCh <= CHAPTERS.length) {
  startChapter(qCh).then(() => {
    const qX = parseFloat(qp.get('x'));
    if (!Number.isNaN(qX) && battle.hero) {
      battle.bounds.max = Math.max(battle.bounds.max, qX + 10);
      battle.bounds.min = Math.min(battle.bounds.min, qX - 10);
      battle.hero.pos.x = qX;
      focusX = qX + 1.4;
      camPos.set(focusX - 1.2, 6.2, 11);
      camLook.set(focusX + 0.4, 1.2, -0.9);
      const nearNpc = actors.find((a) => Math.abs(a.obj.position.x - qX) < 6);
      if (nearNpc) lookAtSpeaker(nearNpc.look);
    }
  });
}
requestAnimationFrame(frame);
