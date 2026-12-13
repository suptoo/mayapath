// Spoken lines. Recordings live in assets/voice/<id>.mp3 and are listed in assets/voice/manifest.json
// (tools/voice-lines.mjs prints every line and its id). A line without a recording is simply silent.
import * as audio from './audio.js';

export function lineId(who, text) {
  let h = 5381;
  for (const c of text) h = ((h * 33) ^ c.codePointAt(0)) >>> 0;
  return `${who}-${h.toString(16)}`;
}

// recorded voice is switched off for this version: every line is text only. Set to true to bring it back.
export const VOICE = false;
let have = new Set(), current = null;
export const ready = !VOICE ? Promise.resolve() : fetch('assets/voice/manifest.json')
  .then((r) => (r.ok ? r.json() : []))
  .then((list) => { have = new Set(list); })
  .catch(() => {});

export function stop() {
  if (!current) return;
  current.onended = null;
  current.pause();
  current = null;
  audio.duck(false);
}

// returns the playing <audio>, or null when there is nothing to play
export function speak(who, text) {
  stop();
  const id = lineId(who, text);
  if (!have.has(id) || audio.muted()) return null;
  const a = new Audio(`assets/voice/${id}.mp3`);
  current = a;
  audio.duck(true);
  a.addEventListener('ended', () => { if (current === a) audio.duck(false); });
  a.play().catch(() => { if (current === a) stop(); });
  return a;
}
