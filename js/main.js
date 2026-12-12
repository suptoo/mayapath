// Game flow: title, story, chapters, HUD, shop, saving.
import * as THREE from 'three';
import { renderPortraits, makeCharacter, animate, makeBird } from './chars.js';
import { buildWorld, ENVS, HALF_Z } from './world.js';
import { Battle, HEROES } from './combat.js';
import { CHAPTERS, PROLOGUE, SPEAKERS } from './story.js';
import { input, initInput, pollInput, press, releaseAll } from './input.js';
import * as audio from './audio.js';

const $ = (id) => document.getElementById(id);
const bn = (n) => Math.round(n).toLocaleString('bn-BD');

// ------------------------------------------------------------------ save
const SAVE_KEY = 'lalnil.save.v1';
const fresh = () => ({ chapter: 1, unlocked: 1, coins: 0, hp: 0, power: 0, bless: 0, treasures: {}, music: 0.6, sfx: 0.8, muted: false, diff: 'normal', finished: false });
let save = fresh();
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch { /* private mode: play without saving */ }
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* ignore */ } };
const DIFF = { easy: [0.6, 'সহজ'], normal: [1, 'সাধারণ'], hard: [1.5, 'কঠিন'] };
const stats = () => ({ maxHp: 110 + save.hp * 25 + save.bless, power: 1 + save.power * 0.15 });
const treasureCount = () => Object.keys(save.treasures).length;

// ------------------------------------------------------------------ renderer
const canvas = $('game');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (err) {
  $('screen').innerHTML = '<div class="card pata"><h2>দুঃখিত</h2><p>এই ব্রাউজারে WebGL চালু নেই।</p></div>';
  throw err;
}
const coarse = matchMedia('(pointer: coarse)').matches;
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 160);
const hemi = new THREE.HemisphereLight(0xffffff, 0x333333, 1);
const sun = new THREE.DirectionalLight(0xffffff, 1.5);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(coarse ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 16, bottom: -16, near: 1, far: 50 });
sun.shadow.bias = -0.0008;
scene.add(hemi, sun, sun.target);

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  // keep enough of the path in view on tall screens
  camera.fov = camera.aspect < 1.2 ? Math.min(70, 42 * 1.2 / camera.aspect * 0.82) : 42;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ------------------------------------------------------------------ state
let mode = 'title';           // title | play | dialog | pause | menu | over
let world = null, chapter = null, run = null, actors = [];
let shake = 0, time = 0, focusX = 0;

const battle = new Battle(scene, {
  toast,
  shake: (v) => { shake = Math.max(shake, v); },
  coins: (n) => { if (run) run.coins += n; },
  treasure: (p) => {
    save.treasures[p.id] = 1;
    run.found++;
    run.coins += 25;
    persist();
    toast('যকের ধন! +২৫ মোহর');
  },
  damageNumber(pos, value, kind) {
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
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function fade(on) { $('fade').classList.toggle('on', on); await wait(460); }

function setLand(ch) {
  battle.clear();
  actors.forEach((a) => scene.remove(a.obj));
  actors = [];
  world?.dispose();
  chapter = ch;
  world = buildWorld(scene, ch);
  const e = ENVS[ch.env];
  hemi.color.setHex(e.hemi[0]); hemi.groundColor.setHex(e.hemi[1]); hemi.intensity = e.hemi[2];
  sun.color.setHex(e.sun[0]); sun.intensity = e.sun[1];
}

function addActor(look, x, z, yaw, extra = {}) {
  let obj, rig = null;
  if (look === 'bird') obj = makeBird(extra.color);
  else { rig = makeCharacter(look); obj = rig.root; }
  obj.position.set(x, extra.y || 0, z);
  obj.rotation.y = yaw;
  scene.add(obj);
  const a = { obj, rig, look, y: extra.y || 0, ...extra };
  actors.push(a);
  return a;
}

// ------------------------------------------------------------------ dialogue
let dlg = null;
function say(lines, { portraitsOnly = false } = {}) {
  return new Promise((resolve) => {
    dlg = { lines, i: 0, shown: 0, done: resolve, prev: mode === 'dialog' ? 'play' : mode, portraitsOnly };
    mode = 'dialog';
    releaseAll();
    $('dialog').hidden = false;
    $('d-skip').hidden = lines.length < 2;
    showLine();
  });
}
function showLine() {
  const line = dlg.lines[dlg.i], sp = SPEAKERS[line.who];
  dlg.shown = 0;
  $('d-name').textContent = sp.name;
  $('d-face').hidden = !sp.look;
  if (sp.look) $('d-face').src = portraits[sp.look];
  $('d-text').textContent = '';
  $('d-choices').textContent = '';
  $('d-next').hidden = false;
}
function endDialog() {
  const d = dlg;
  dlg = null;
  $('dialog').hidden = true;
  mode = d.prev;
  input.pressed.clear();
  d.done();
}
function advance() {
  if (!dlg || dlg.choosing) return;
  const text = dlg.lines[dlg.i].text;
  if (dlg.shown < text.length) { dlg.shown = text.length; return; }
  if (++dlg.i >= dlg.lines.length) endDialog(); else showLine();
}
function ask(who, question, answers) {
  return new Promise((resolve) => {
    dlg = { lines: [{ who, text: question }], i: 0, shown: 0, choosing: true, prev: 'play' };
    mode = 'dialog';
    releaseAll();
    $('dialog').hidden = false;
    $('d-skip').hidden = true;
    showLine();
    $('d-next').hidden = true;
    for (const a of answers) {
      const b = document.createElement('button');
      b.textContent = a.text;
      b.onclick = (e) => {
        e.stopPropagation();
        audio.play('select');
        dlg = null;
        $('dialog').hidden = true;
        mode = 'play';
        input.pressed.clear();
        resolve(a);
      };
      $('d-choices').append(b);
    }
    $('d-choices').firstChild.focus({ preventScroll: true });
  });
}
$('dialog').addEventListener('click', advance);
$('d-skip').addEventListener('click', (e) => { e.stopPropagation(); if (dlg && !dlg.choosing) endDialog(); });

// ------------------------------------------------------------------ chapter runner
async function startChapter(n) {
  audio.play('conch');
  await fade(true);
  closeScreen();
  const ch = CHAPTERS[n - 1];
  setLand(ch);
  save.chapter = n;
  save.unlocked = Math.max(save.unlocked, n);
  persist();

  run = { coins: 0, found: 0, step: 0, token: {}, started: performance.now() };
  battle.diff = DIFF[save.diff][0];
  battle.createHero(stats(), 1);
  battle.bounds = { min: -2, max: 14 };
  ch.treasures.forEach(([x, z], i) => {
    const id = `${n}-${i}`;
    if (!save.treasures[id]) battle.addPot(x, z, id); else run.found++;
  });
  if (ch.env === 'village') {
    addActor('bird', 85.2, -5.4, 0.4, { color: 0x2f7fb0, y: 2.6, hover: 1 });
    addActor('bird', 87, -5.8, -0.3, { color: 0xb04a86, y: 2.9, hover: 2 });
  }
  if (ch.env === 'palace') {
    const p = addActor('princess', 91.5, 0.6, 0, { y: 1.05, lying: true });
    p.obj.rotation.set(-Math.PI / 2, 0, 0);
    for (const [x, z] of [[14, -6], [14, 6], [42, -7], [78, 6]]) addActor('guard', x, z, Math.PI / 2 + (z > 0 ? 0.6 : -0.6), { asleep: true });
  }
  focusX = 1;
  mode = 'play';
  $('hud').hidden = false;
  hudCache = '';
  await fade(false);

  const banner = $('banner');
  banner.querySelector('small').textContent = 'অধ্যায় ' + bn(n);
  banner.querySelector('h2').textContent = ch.title;
  banner.querySelector('p').textContent = ch.sub;
  banner.classList.add('on');
  setTimeout(() => banner.classList.remove('on'), 3000);

  runSteps(run.token);
}

// steps are awaited one after another; a restart or quit swaps the token and abandons this loop
let waiter = null;
const until = (cond) => new Promise((resolve) => { waiter = { cond, resolve }; });

async function runSteps(token) {
  const live = () => run && run.token === token;
  let riddleWon = false;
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
      await say(step.lines);
      if (step.bless) {
        save.bless = Math.max(save.bless, step.bless);
        const h = battle.hero;
        h.max = stats().maxHp;
        h.hp.lal = h.hp.nil = h.max;
        toast('আশীর্বাদ পেলে! প্রাণ বাড়ল');
        audio.play('heal');
        persist();
      }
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
        riddleWon = a.good;
        await say(a.good ? step.good : step.bad);
        if (!live()) return;
        if (a.good || !step.retry) break;
      }
      if (riddleWon && !step.retry) { run.coins += 20; toast('ঠিক উত্তর! +২০ মোহর'); audio.play('coin'); }
    } else if (step.type === 'fight' || step.type === 'boss') {
      setQuest(step.label);
      arena(step.x);
      if (step.type === 'boss') {
        battle.spawn(step.boss, step.x + 6, 0, 0, step.boss === 'khokkhosBoss' && riddleWon ? 0.75 : 1);
        await until(() => battle.alive === 0);
      } else {
        let waves = step.waves;
        if (step.riddleWaves && riddleWon) waves = waves.slice(0, 1);   // frightened khokkhos stay away
        for (let w = 0; w < waves.length; w++) {
          if (w) { await settle(500); if (!live()) return; toast('আরও আসছে!'); }
          waves[w].forEach((type, k) => {
            const side = k % 2 ? 1 : -1;
            const x = THREE.MathUtils.clamp(battle.hero.pos.x + side * (4.5 + (k % 3)), battle.bounds.min + 1, battle.bounds.max - 1);
            battle.spawn(type, x, ((k * 5) % 13) - 6, k * 0.35);
          });
          await until(() => battle.alive === 0);
          if (!live()) return;
        }
      }
      if (!live()) return;
      battle.bounds.max = chapter.length;
      toast('পথ পরিষ্কার!');
      audio.play('win');
      const h = battle.hero;                       // a breather after every fight
      for (const k of ['lal', 'nil']) h.hp[k] = Math.min(h.max, Math.max(h.hp[k], 0) + h.max * 0.35);
      await settle(700);
    }
  }
  if (live()) finishChapter();
}

function arena(x) {
  battle.bounds.min = Math.max(-2, x - 9);
  battle.bounds.max = x + 11;
}

function finishChapter() {
  const n = chapter.id;
  save.coins += run.coins;
  const secs = Math.round((performance.now() - run.started) / 1000);
  const gained = run.coins, found = run.found;
  run = null;
  if (n === CHAPTERS.length) save.finished = true;
  else save.unlocked = Math.max(save.unlocked, n + 1);
  save.chapter = Math.min(n + 1, CHAPTERS.length);
  persist();
  mode = 'menu';
  $('hud').hidden = true;
  if (n === CHAPTERS.length) return endingScreen();
  screen(`<div class="card pata"><h2>অধ্যায় ${bn(n)} সম্পূর্ণ!</h2>
    <p>মোহর পেলে <b>${bn(gained)}</b> · যকের ধন <b>${bn(found)}/৩</b> · সময় <b>${bn(Math.floor(secs / 60))} মিনিট ${bn(secs % 60)} সেকেন্ড</b></p>
    <div class="row"><button class="btn" data-go="shop">ঠাকুমার ঝুলি</button><button class="btn gold" data-go="next">পরের অধ্যায় ▸</button></div></div>`,
    { shop: () => shopScreen(() => startChapter(n + 1)), next: () => startChapter(n + 1) });
}

// ------------------------------------------------------------------ screens
function screen(html, actions = {}, cls = 'dim') {
  const el = $('screen');
  el.className = cls;
  el.innerHTML = html;
  for (const b of el.querySelectorAll('[data-go]')) b.onclick = () => { audio.unlock(); audio.play('select'); actions[b.dataset.go]?.(b); };
  el.querySelector('.gold, button')?.focus({ preventScroll: true });
}
function closeScreen() { $('screen').className = ''; $('screen').innerHTML = ''; }

function titleScreen() {
  mode = 'title';
  run = null;
  $('hud').hidden = true;
  $('dialog').hidden = true;
  dlg = null;
  waiter = null;
  if (!chapter || chapter.id !== 1) setLand(CHAPTERS[0]);
  battle.clear();
  actors.forEach((a) => scene.remove(a.obj));
  actors = [];
  addActor('lal', 7.6, -0.4, -0.15);
  addActor('nil', 9.4, -0.9, -0.3);
  addActor('thakuma', 11.4, -2.6, -0.5);
  addActor('bird', 6.2, -2.4, 0.6, { color: 0x2f7fb0, y: 2.4, hover: 1 });
  focusX = 6;
  audio.setMood('menu');
  const started = save.unlocked > 1 || save.coins > 0;
  screen(`<div class="title-box">
      <div class="kicker">ঠাকুরমার ঝুলির দেশে ত্রিমাত্রিক অভিযান</div>
      <h1>লালকমল<br>নীলকমল</h1>
      <p>দুই ভাই, এক প্রাণ। খোক্ষস আর ভূতের রাত পেরিয়ে খুঁজে আনো রাক্ষসী রানীর প্রাণভোমরা।</p>
      ${started ? `<button class="btn gold" data-go="continue">চালিয়ে যাও — অধ্যায় ${bn(save.chapter)}</button>
      <button class="btn" data-go="new">নতুন গল্প</button>` : '<button class="btn gold" data-go="new">গল্প শুরু করো</button>'}
      <div class="row">
        <button class="btn plain" data-go="chapters">অধ্যায়</button>
        <button class="btn plain" data-go="shop">ঠাকুমার ঝুলি</button>
        <button class="btn plain" data-go="settings">সেটিংস</button>
        <button class="btn plain" data-go="help">কীভাবে খেলব</button>
      </div>
      <p>যকের ধন: ${bn(treasureCount())}/১২ ${save.finished ? '· গল্প শেষ করেছ 🏅' : ''}</p>
    </div>`, {
    continue: () => startChapter(save.chapter),
    new: newStory,
    chapters: chapterScreen,
    shop: () => shopScreen(titleScreen),
    settings: () => settingsScreen(titleScreen),
    help: () => helpScreen(titleScreen),
  }, 'title');
}

async function newStory() {
  if ((save.unlocked > 1 || save.coins > 0) && !confirm('আগের অগ্রগতি মুছে নতুন করে শুরু করবে?')) return;
  const { music, sfx, muted, diff } = save;
  save = Object.assign(fresh(), { music, sfx, muted, diff });
  persist();
  closeScreen();
  await fade(true);
  battle.clear();
  actors.forEach((a) => scene.remove(a.obj));
  actors = [];
  addActor('thakuma', 8.6, -1, 0.1);
  focusX = 5.6;
  mode = 'menu';
  await fade(false);
  await say(PROLOGUE);
  startChapter(1);
}

function chapterScreen() {
  screen(`<div class="card pata"><h2>অধ্যায়</h2><div class="list">${CHAPTERS.map((c) =>
    `<button class="item" data-go="c${c.id}" ${c.id > save.unlocked ? 'disabled' : ''}><span><b>${bn(c.id)}. ${c.title}</b><small>${c.id > save.unlocked ? 'আগের অধ্যায় শেষ করলে খুলবে' : c.sub}</small></span>
     <span>🏺 ${bn(c.treasures.filter((_, i) => save.treasures[`${c.id}-${i}`]).length)}/৩</span></button>`).join('')}</div>
    <div class="row"><button class="btn" data-go="back">ফিরে যাও</button></div></div>`,
    { back: titleScreen, ...Object.fromEntries(CHAPTERS.map((c) => [`c${c.id}`, () => startChapter(c.id)])) });
}

function shopScreen(back) {
  const items = [
    ['hp', '🍚 পায়েস', 'দুই ভাইয়ের প্রাণ +২৫', 5],
    ['power', '🗡️ শান-দেওয়া অস্ত্র', 'আঘাতের জোর +১৫%', 5],
  ];
  const price = (k) => 60 + save[k] * 60;
  const draw = () => screen(`<div class="card pata"><h2>ঠাকুমার ঝুলি</h2><p>“যা লাগবে নে দাদুভাই, মোহর রেখে যা।” — হাতে আছে <b>🪙 ${bn(save.coins)}</b></p>
    <div class="list">${items.map(([k, name, desc, max]) => `<button class="item" data-go="${k}" ${save[k] >= max || save.coins < price(k) ? 'disabled' : ''}>
      <span><b>${name}</b><small>${desc} · স্তর ${bn(save[k])}/${bn(max)}</small></span><span>${save[k] >= max ? 'পূর্ণ' : '🪙 ' + bn(price(k))}</span></button>`).join('')}</div>
    <div class="row"><button class="btn gold" data-go="back">হয়ে গেল</button></div></div>`,
    { back, ...Object.fromEntries(items.map(([k]) => [k, () => { save.coins -= price(k); save[k]++; persist(); audio.play('coin'); draw(); }])) });
  draw();
}

function settingsScreen(back) {
  const draw = () => {
    screen(`<div class="card pata"><h2>সেটিংস</h2><div class="list">
      <label class="item"><b>সুর</b><input type="range" id="s-music" min="0" max="1" step="0.1" value="${save.music}"></label>
      <label class="item"><b>শব্দ</b><input type="range" id="s-sfx" min="0" max="1" step="0.1" value="${save.sfx}"></label>
      <div class="item"><b>সব শব্দ</b><div class="seg"><button data-go="on" class="${save.muted ? '' : 'on'}">চালু</button><button data-go="off" class="${save.muted ? 'on' : ''}">বন্ধ</button></div></div>
      <div class="item"><b>কঠিনতা</b><div class="seg">${Object.entries(DIFF).map(([k, [, label]]) => `<button data-go="${k}" class="${save.diff === k ? 'on' : ''}">${label}</button>`).join('')}</div></div>
      <div class="item"><b>পূর্ণ পর্দা</b><div class="seg"><button data-go="full">বদলাও</button></div></div>
      </div><div class="row"><button class="btn gold" data-go="back">হয়ে গেল</button></div></div>`, {
      back,
      on: () => set({ muted: false }),
      off: () => set({ muted: true }),
      full: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {})),
      ...Object.fromEntries(Object.keys(DIFF).map((k) => [k, () => { set({ diff: k }); battle.diff = DIFF[k][0]; }])),
    });
    for (const k of ['music', 'sfx']) $('s-' + k).oninput = (e) => { save[k] = +e.target.value; persist(); audio.setVolumes(save); };
  };
  const set = (patch) => { Object.assign(save, patch); persist(); audio.setVolumes(save); draw(); };
  draw();
}

function helpScreen(back) {
  screen(`<div class="card pata"><h2>কীভাবে খেলব</h2><div class="list">
    <div class="item"><b>হাঁটা</b><span>WASD / তীর চিহ্ন / বাঁ দিকের চাকা</span></div>
    <div class="item"><b>আঘাত (পরপর ৩টি)</b><span>J বা ক্লিক</span></div>
    <div class="item"><b>গড়িয়ে বাঁচা</b><span>Space</span></div>
    <div class="item"><b>বিশেষ শক্তি (হলুদ দণ্ড ভরলে)</b><span>K বা ডান ক্লিক</span></div>
    <div class="item"><b>ভাই বদল</b><span>Q</span></div>
    <div class="item"><b>বিরতি</b><span>Esc / P</span></div>
    </div><p>মাটিতে <b style="color:#c2182b">লাল বৃত্ত</b> মানে আঘাত আসছে — সরে যাও বা গড়াও। লালকমল দ্রুত, নীলকমল জোরালো। যে ভাই বিশ্রামে, সে সেরে ওঠে। হাঁড়ি ভেঙে যকের ধন খোঁজো।</p>
    <div class="row"><button class="btn gold" data-go="back">বুঝেছি</button></div></div>`, { back });
}

function pauseScreen() {
  mode = 'pause';
  releaseAll();
  screen(`<div class="card pata"><h2>বিরতি</h2><div class="row" style="flex-direction:column;align-items:stretch">
    <button class="btn gold" data-go="resume">খেলায় ফিরো</button><button class="btn plain" data-go="help">কীভাবে খেলব</button>
    <button class="btn plain" data-go="settings">সেটিংস</button><button class="btn" data-go="retry">অধ্যায় নতুন করে</button><button class="btn" data-go="home">মূল পাতা</button></div></div>`, {
    resume,
    help: () => helpScreen(pauseScreen),
    settings: () => settingsScreen(pauseScreen),
    retry: () => startChapter(chapter.id),
    home: titleScreen,
  });
}
function resume() { closeScreen(); mode = 'play'; input.pressed.clear(); }

function overScreen() {
  mode = 'over';
  const n = chapter.id;
  save.coins += run.coins;
  run = null;
  persist();
  screen(`<div class="card pata"><h2>দুই ভাই লুটিয়ে পড়ল...</h2><p>“ভয় কী দাদুভাই? গল্পে বীর আবার উঠে দাঁড়ায়।”</p>
    <div class="row"><button class="btn plain" data-go="home">মূল পাতা</button><button class="btn" data-go="shop">ঠাকুমার ঝুলি</button><button class="btn gold" data-go="retry">আবার চেষ্টা</button></div></div>`,
    { home: titleScreen, shop: () => shopScreen(() => startChapter(n)), retry: () => startChapter(n) });
}

function endingScreen() {
  audio.setMood('village');
  audio.play('win');
  screen(`<div class="card pata"><h2>আমার কথাটি ফুরোলো</h2><p>লালকমল আর নীলকমল রাক্ষসী রানীকে হারিয়ে রাজকন্যাকে নিয়ে ঘরে ফিরল।</p>
    <p>যকের ধন: <b>${bn(treasureCount())}/১২</b> · মোহর: <b>${bn(save.coins)}</b></p>
    <div class="row"><button class="btn gold" data-go="home">মূল পাতায়</button></div></div>`, { home: titleScreen });
}

// ------------------------------------------------------------------ HUD
let hudCache = '', questText = '';
function setQuest(t) { questText = t; hudCache = ''; }
function drawHud() {
  const h = battle.hero, boss = battle.boss;
  if (!h || !run) return;
  const left = battle.alive;
  const data = [h.who, Math.ceil(h.hp.lal), Math.ceil(h.hp.nil), h.max, Math.floor(h.meter), run.coins, run.found, left, boss ? Math.ceil(boss.hp) : -1, questText].join();
  $('arrow').hidden = !(mode === 'play' && run.goal != null && run.goal - h.pos.x > 7);
  if (data === hudCache) return;
  hudCache = data;
  for (const k of ['lal', 'nil']) {
    const el = $('h-' + k);
    el.classList.toggle('on', h.who === k);
    el.querySelector('.hp i').style.width = (100 * h.hp[k]) / h.max + '%';
  }
  $('meter').classList.toggle('full', h.meter >= 100);
  $('meter').firstElementChild.style.width = h.meter + '%';
  $('meter').querySelector('span').textContent = h.meter >= 100 ? HEROES[h.who].special + ' — প্রস্তুত!' : 'শক্তি';
  $('q-chapter').textContent = `অধ্যায় ${bn(chapter.id)} · ${chapter.title}`;
  $('q-text').textContent = questText;
  $('q-count').textContent = left && !boss ? `বাকি ${bn(left)}` : '';
  $('p-coins').textContent = bn(save.coins + run.coins);
  $('p-treasure').textContent = `${bn(run.found)}/৩`;
  $('bossbar').hidden = !boss;
  if (boss) {
    $('bossbar').querySelector('b').textContent = boss.bhomra ? boss.def.name + ' — প্রাণভোমরা' : boss.def.name;
    $('bossbar').querySelector('i').style.width = (100 * boss.hp) / boss.max + '%';
  }
}

// ------------------------------------------------------------------ loop
const STEP = 1 / 60;
let acc = 0, last = performance.now();
const camPos = new THREE.Vector3(6, 9, 15), camLook = new THREE.Vector3(6, 1, 0);

function update(dt) {
  time += dt;
  const p = input.pressed;
  if (mode === 'play') {
    if (p.has('pause')) pauseScreen();
    else {
      battle.update(dt, input, false);
      if (waiter && waiter.cond()) { const w = waiter; waiter = null; w.resolve(); }
      const h = battle.hero;
      if (h && h.dead > 1.6 && run) { waiter = null; run.token = null; overScreen(); }
    }
  } else if (mode === 'dialog' && dlg) {
    const text = dlg.lines[dlg.i].text;
    if (dlg.shown < text.length) {
      const before = Math.floor(dlg.shown / 3);
      dlg.shown = Math.min(text.length, dlg.shown + dt * 45);
      if (Math.floor(dlg.shown / 3) !== before) audio.play('blip');
    }
    const t = text.slice(0, Math.floor(dlg.shown));
    if ($('d-text').textContent !== t) $('d-text').textContent = t;
    if (p.has('confirm') || p.has('attack')) advance();
    if (battle.hero) battle.update(dt, { x: 0, z: 0, pressed: new Set() }, true);
  } else if (mode === 'pause' && p.has('pause')) resume();

  if (mode !== 'pause') for (const a of actors) {
    if (a.hover) a.obj.position.y = a.y + Math.sin(time * 1.6 + a.hover * 2) * 0.09;
    else if (a.rig && !a.lying) animate(a.rig, a.asleep ? dt * 0.35 : dt, { speed: 0, attack: -1, roll: -1, dead: -1, cast: -1 });
    if (a.asleep) a.rig.neck.rotation.x = 0.55;
  }
  input.pressed.clear();
  shake = Math.max(0, shake - dt * 1.6);

  if (run && battle.hero) {
    const boss = battle.boss;
    const music = boss ? 'boss' : battle.alive ? 'battle' : chapter.music;
    audio.setMood(music);
    const h = battle.hero.pos;
    focusX = boss ? h.x * 0.65 + boss.pos.x * 0.35 : h.x + 1;
  }
}

function render(dt) {
  const k = 1 - Math.exp(-dt * 6);
  const boss = battle.boss;
  let want, look;
  if (mode === 'title') {
    want = new THREE.Vector3(focusX + Math.sin(time * 0.15) * 0.5, 3.0, 9.5);
    look = new THREE.Vector3(focusX + 0.4, 1.7, -2);
  } else if (!run) {
    want = new THREE.Vector3(focusX + 2, 2.6, 6);
    look = new THREE.Vector3(focusX + 2.2, 1.5, -1.5);
    if (camera.aspect < 1.2) { want.x = look.x = focusX + 3; }
  } else {
    const hz = battle.hero ? battle.hero.pos.z : 0;
    want = new THREE.Vector3(focusX, boss ? 11 : 8.6, hz * 0.45 + (boss ? 15.5 : 12.5));
    look = new THREE.Vector3(focusX, 0.9, hz * 0.45 - 0.6);
  }
  camPos.lerp(want, k);
  camLook.lerp(look, k);
  camera.position.copy(camPos);
  if (shake > 0 && mode === 'play') camera.position.add(new THREE.Vector3((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, 0));
  camera.lookAt(camLook);
  sun.position.set(camLook.x - 9, 17, 10);
  sun.target.position.set(camLook.x, 0, 0);
  world.update(time, camLook.x);
  drawHud();
  $('touch').hidden = !(document.body.classList.contains('touch') && mode === 'play');
  renderer.render(scene, camera);
}

function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  pollInput();
  acc += dt;
  while (acc >= STEP) { update(STEP); acc -= STEP; }
  render(dt);
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------------ boot
const portraits = renderPortraits([...new Set(Object.values(SPEAKERS).map((s) => s.look).filter(Boolean))]);
$('h-lal').querySelector('img').src = portraits.lal;
$('h-nil').querySelector('img').src = portraits.nil;
initInput(() => { audio.unlock(); });
audio.setVolumes(save);
$('b-pause').onclick = (e) => { e.currentTarget.blur(); press('pause'); };
document.addEventListener('visibilitychange', () => {
  audio.suspend(document.hidden);
  if (document.hidden && mode === 'play') pauseScreen();
});
titleScreen();
requestAnimationFrame(frame);

// testing hooks (used by tools/playtest.js and the browser console)
window.__game = {
  battle,
  get mode() { return mode; },
  get run() { return run; },
  get chapter() { return chapter; },
  start: startChapter,
  step(seconds) { for (let i = 0; i < seconds / STEP; i++) update(STEP); render(STEP); },
  press,
  input,
};
