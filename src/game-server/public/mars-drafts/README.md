# Mars art drafts

Pictures for [docs/design/mars-tasks.md](../../../../docs/design/mars-tasks.md), drawn by code like the stage drafts. Tal's design reference, and partly live: the game draws the Mars map with `art/map.js` (phone `play/view.js`, big screen `screen/lanes.js`) and the Mars task screens with `art/screens.js` (via `public/mars`). Keep these files.

Saved pictures: [docs/design/mars-drafts](../../../../docs/design/mars-drafts/). To redraw them, serve `public/` and open `/mars-drafts/?sheet=<name>&shot`.

| Sheet | Shows |
|--|--|
| `tasks-assembly` | Habitat, solar, greenhouse and antenna screens, two moments each |
| `tasks-more` | Garage and ice drill, the stuck and wrong moments, DONE, the new signs |
| `pieces` | Module states, drill, supply pad, items, cables, growth ring, loose bolts, signs |
| `phone` | The walking view with each button, and the sabotage flash |
| `big-screen` | Three team lanes, one for each landing site |

| File | Draws |
|--|--|
| `art/screens.js` | The task screens, on the ship tasks' frame (`tasks/art/screen.js`) |
| `art/pieces.js`, `art/signs.js` | New sprites and signs |
| `art/map.js` | The Mars map for phone and projector |
| `art/phone.js`, `art/projector.js` | Phone and big-screen pictures |
| `art/scenes.js` | Made-up team situations used in those pictures |
| `art/sheets.js` | The sheets |
