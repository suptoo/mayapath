# গুপ্তধন — লালকমল নীলকমল (web)

The main version of the game: a 3D Bengali rupkatha action-adventure that runs in the browser.

```
node serve.js      # then open http://localhost:5173
```

No build step. three.js (0.160.0) and the Bengali fonts load from a CDN, so the first load needs internet.
To publish, upload this folder to any static host.

## Play
| | Keyboard / mouse | Gamepad | Touch |
|---|---|---|---|
| Walk | WASD / arrows | left stick | stick |
| Attack (3-hit combo) | J / F / click | X | আঘাত |
| Dodge roll | Space / Shift | A | গড়াও |
| Special (meter full) | K / E / right click | B | শক্তি |
| Swap brother | Q / Tab | Y / RB | ভাই বদল |
| Pause | Esc / P | Start | ❚❚ |

Four chapters: অজয়নগরের রাত, শেওড়া বন, ঘুমন্তপুরী, রাক্ষসপুরী. 12 hidden যকের ধন pots, upgrades in ঠাকুমার ঝুলি.
Progress is saved in the browser.

## Code
| File | Holds |
|---|---|
| `js/story.js` | all Bengali text and the chapter step lists (edit story and encounters here) |
| `js/chars.js` | character looks, models, animation, portraits |
| `js/world.js` | the four lands |
| `js/combat.js` | brothers, enemies, bosses, pickups, effects |
| `js/main.js` | game flow, menus, HUD, saving |
| `js/audio.js`, `js/input.js` | synthesised sound, controls |
| `tools/playtest.js` | a bot that plays a chapter (`await playChapter(1)` in the console after loading the script) |
