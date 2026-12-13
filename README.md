# মায়াপথ (Mayapath) — সোনার কাঠির সন্ধানে

https://mayapath.xyz

অরিন্দম আর মায়াবতীর গল্প, ব্রাউজারে ত্রিমাত্রিক অ্যাকশন-অ্যাডভেঞ্চার। The story and dialogue come from `Guptodhon/STORY_BN.md`.

```
node serve.js      # then open http://localhost:5173
```

No build step. three.js (0.160.0) and the Bengali fonts load from a CDN, so the first load needs internet.

| | Keyboard / mouse | Gamepad | Touch |
|---|---|---|---|
| Walk | WASD / arrows | left stick | stick |
| Sword (3-hit combo) | J / F / click | X | আঘাত |
| Dodge roll | Space / Shift | A | গড়াও |
| Golden Wand lightning | Z / K / right click | B / RB | বিদ্যুৎ |
| Whirlwind (meter full) | E | Y | ঘূর্ণি |
| Pause | Esc / P | Start | ❚❚ |

পর্ব: পাতালপুরী, সাত সমুদ্র, ঝন্টুয়া ও মায়াপুরী.

| File | Holds |
|---|---|
| `js/scenes.js` | the storybook illustrations, drawn as animated SVG |
| `js/story.js` | all Bengali text and the chapter step lists |
| `js/chars.js` | characters and creatures |
| `js/world.js` | the three lands |
| `js/combat.js` | Arindam, enemies, bosses, traps, effects |
| `js/main.js` | game flow, cinematics, menus, HUD, saving |
| `js/fx.js` | bloom and colour grading |
| `assets/` | the original title art, logo and portraits |
| `tools/playtest.js` | a bot that plays a chapter |


## web-v2

A storybook look: illustrated, animated story pages before and after every chapter, a parchment dialogue box, the journey drawn on an old map, gold-framed menus, and phone support (fullscreen, sideways lock, a turn-your-phone card and bigger touch buttons with cooldowns). Run it with `node serve.js` from this folder (or PORT=5180).
