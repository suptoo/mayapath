// Paste into the browser console (or evaluate from a test tool): a bot plays one chapter through the real controls.
//   await playChapter(1)                   -> { result, seconds, deaths ... }
window.playChapter = async function playChapter(n, { god = true, maxSeconds = 600, riddle = 'good' } = {}) {
  const G = window.__game;
  const flush = () => new Promise((r) => setTimeout(r, 0));
  G.start(n);
  await new Promise((r) => setTimeout(r, 1200));
  let t = 0, lastProgress = '', stuckSince = 0, hits = 0;
  const seen = new Set();
  while (t < maxSeconds) {
    await new Promise((r) => setTimeout(r, 0));
    const B = G.battle, h = B.hero, I = G.input;
    if (!G.run) return { chapter: n, result: G.mode === 'over' ? 'DIED' : 'COMPLETE', seconds: t, riddles: [...seen] };
    I.x = 0; I.z = 0;
    if (G.mode === 'dialog') {
      const choices = [...document.querySelectorAll('#d-choices button')];
      if (choices.length) {
        seen.add(document.getElementById('d-text').textContent.slice(0, 20) || 'choice');
        const good = choices.find((b) => /^“লালকমলের আগে|^সোনার/.test(b.textContent));
        (riddle === 'good' ? good || choices[0] : choices[0]).click();
        if (riddle !== 'good') riddle = 'good';
      } else G.press('confirm');
    } else if (G.mode === 'play' && h) {
      if (god) { h.hp.lal = Math.max(h.hp.lal, h.max * 0.6); h.hp.nil = Math.max(h.hp.nil, h.max * 0.6); }
      const target = B.nearest(h.pos, 60);
      if (target) {
        const dx = target.pos.x - h.pos.x, dz = target.pos.z - h.pos.z, d = Math.hypot(dx, dz);
        if (d > 1.7) { I.x = dx / d; I.z = dz / d; } else G.press('attack');
        if (h.meter >= 100 && d < 3) G.press('special');
        const danger = B.enemies.some((e) => e.warn && e.wind > 0.6 && Math.hypot(e.warn.x - h.pos.x, e.warn.z - h.pos.z) < e.warn.radius);
        if (danger) G.press('roll');
      } else if (G.run.goal != null) {
        I.x = 1; I.z = -h.pos.z * 0.2;
      }
    }
    G.step(0.1);
    t = Math.round((t + 0.1) * 10) / 10;
    const progress = `${G.run?.step}|${B.alive}|${Math.round(h?.pos.x || 0)}|${Math.round(B.boss?.hp || 0)}|${G.mode}`;
    if (progress !== lastProgress) { lastProgress = progress; stuckSince = t; }
    if (t - stuckSince > 40) return { chapter: n, result: 'STUCK', seconds: t, progress, bounds: B.bounds, pos: h.pos.toArray(), foes: B.enemies.map((e) => [e.type, e.hp, e.pos.toArray().map(Math.round), e.bhomra && e.bhomra.pos.toArray().map(Math.round)]) };
    await flush();
  }
  return { chapter: n, result: 'TIMEOUT', seconds: t, step: G.run?.step };
};
