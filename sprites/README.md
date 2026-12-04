# LeadQuest pixel-art sprites (exported)

These PNGs are exports of the sprites the app draws in code (`src/web/js/pixel-*.js`, `views/sim.js`).
They are at native resolution (1 file pixel = 1 art pixel). Scale them up with nearest-neighbour
("pixelated") sampling only. The `sheets/` folder has enlarged overview sheets.

The app does not load these files; editing a PNG here will not change the app.
To change the art in the app, edit the drawing functions listed in the main README.

| Folder | Contents |
|---|---|
| `people/player/` | The player in every skin tone, hairstyle × hair colour, and with each clothing item, headwear, eyewear and accessory |
| `people/colleagues/<name>/` | Each colleague in all 7 expressions (default, happy, neutral, worried, sad, angry, surprised) |
| `people/sprout-mentor.png` | Sprout, the AI mentor |
| `furniture/<slot>/` | Every office catalogue item in every style (floors and walls as swatches) |
| `furniture/company/` | Company-area versions: server racks, presentation walls, branding walls |
| `rooms/shells/` | Empty rooms for every wall × floor combination |
| `rooms/pieces/` | Windows, door, whiteboard, calendar, trophies, kitchen, tables, chairs, reception desk… |
| `scenes/` | Complete office (starter / mid / top furniture) and the six company areas |
| `simulation/` | Simulation map background and its furniture, car, conveyor and robot |
| `ui/` | Pixel badges used over objects and people |
| `sheets/` | Enlarged overview sheets (×3 or ×4) |
