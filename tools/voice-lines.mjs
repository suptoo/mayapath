// node tools/voice-lines.mjs  -> writes tools/voice-lines.json: every spoken line, who says it, which
// ElevenLabs voice reads it, and the file name the game expects in assets/voice/.
import { readFileSync, writeFileSync } from 'node:fs';

const story = await import('data:text/javascript;charset=utf-8,' + encodeURIComponent(readFileSync(new URL('../js/story.js', import.meta.url), 'utf8')));

export const VOICES = {
  narrator:      { id: 'vK5SRcN4hEqPNzagajAj', name: 'Habib (কথক)' },
  arindam:       { id: '442PQXkjezzt1oLLSQvp', name: 'Rakin' },
  mayabati:      { id: 'bAflOx3qWJ0dSskWpOUH', name: 'Israt' },
  demon:         { id: 'EkVSmDPJZfKHtNIhLIkI', name: 'Nayeem (gritty)' },
  witch:         { id: '17xaa7Tct3jRPmp2KQ4S', name: 'Shapla (dramatic)' },
  king:          { id: 'C92GsxyhucCHBTTFO3p6', name: 'Hamim (deep)' },
  kalodari:      { id: 'pQGRPxzOWSYYd5hldquE', name: 'Kupjoler Manush' },
  oporup:        { id: 'bfMUJiA14KTxVfym025s', name: 'Tanvir (storyteller)' },
  oldmaya:       { id: 'DCOSBwCoQcrLth8OVv5v', name: 'Jahanara (old)' },
};

// same hash as js/voice.js
const lineId = (who, text) => { let h = 5381; for (const c of text) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return `${who}-${h.toString(16)}`; };
const lines = new Map();
const add = (who, text) => {
  if (!VOICES[who]) throw new Error('no voice for ' + who);
  lines.set(lineId(who, text), { id: lineId(who, text), who, voice: VOICES[who].id, voiceName: VOICES[who].name, text });
};
const pages = (list = []) => list.forEach((p) => add('narrator', p.text));

pages(story.PROLOGUE);
for (const ch of story.CHAPTERS) {
  pages(ch.intro);
  for (const step of ch.steps) {
    step.lines?.forEach((l) => add(l.who, l.text));
    if (step.type === 'riddle') { add(step.who, step.question); [...step.good, ...step.bad].forEach((l) => add(l.who, l.text)); }
  }
  pages(ch.outro);
}
add('narrator', story.ENDING);
pages(story.EPILOGUE);
story.DEFEAT_LINES.forEach((t) => add('narrator', t));

const out = [...lines.values()];
writeFileSync(new URL('voice-lines.json', import.meta.url), JSON.stringify(out, null, 1));
const by = {};
for (const l of out) { by[l.who] ||= [0, 0]; by[l.who][0]++; by[l.who][1] += [...l.text].length; }
console.log(out.length, 'lines,', out.reduce((n, l) => n + [...l.text].length, 0), 'characters');
console.log(by);
