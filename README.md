# Alumbrados por dentro

Twelve Colombian Christmas light displays, each one inside a snow globe in the city before it. You fly into a globe, cross the lit plaza, go in through an open door or window, and find the next globe among everyday things. The twelfth room holds the first city again.

Made with three.js. There is no build step and there are no 3D model files: every city, room and object is generated in code.

- **Page:** https://felipes.github.io/alumbrados-colombia/ (`index.html`)
- **Video:** `videos/alumbrados-por-dentro.mp4` (3:20, 1920×1080, 30 fps)
- **Music:** `music/noche-de-paz.wav`

## See the page

It needs a small web server, because browsers don't load JavaScript modules from a double-clicked file.

```
npm start            # then open http://localhost:8000
```

This needs only Node, with nothing to install. Keys: arrows left and right change city, up and down zoom, T plays the tour, H hides the controls.

The two typefaces, Shrikhand and Figtree, come from Google Fonts, so the page looks best online.

The public page is served by GitHub Pages from the root of the `main` branch, so every push to `main` updates it. The empty `.nojekyll` file tells GitHub to serve the files exactly as they are.

## The twelve cities

| | City | You go in through | The next globe is |
|---|---|---|---|
| 1 | Medellín | A window of a hillside house | On the dresser |
| 2 | Quimbaya | A balcony on the lantern street | On the table where lanterns are made |
| 3 | Cartagena | A balcony of the old town | On the windowsill |
| 4 | Bogotá | The white church on Monserrate | Beside the nativity |
| 5 | Armenia | A painted farmhouse | On the coffee bar |
| 6 | Cali | The door of La Ermita | On a side altar |
| 7 | Villa de Leyva | A white house on the plaza | At the end of the dinner table |
| 8 | Barranquilla | A pink house | Between the rocking chairs |
| 9 | Manizales | The top of the Torre de Chipre | On a café table |
| 10 | Pereira | A fifth-floor balcony | On a desk facing the viaduct |
| 11 | Tunja | A farmhouse on the hill | On the kitchen table |
| 12 | Bucaramanga | A house on the edge of the square | On the shoemaker's bench |

The rooms are invented, and the cities are miniatures, not maps. The sources for the facts are listed in the page, under About.

## What is where

| | |
|---|---|
| `js/main.js` | Camera, travel between globes, controls |
| `js/cities.js`, `js/city-*.js` | The twelve cities |
| `js/rooms-*.js` | The twelve rooms, their texts and camera routes (`way`) |
| `js/kit.js`, `js/room.js`, `js/props.js`, `js/host.js` | Building blocks: houses, lights, furniture, open buildings |
| `js/fine.js`, `js/fine-cities.js`, `js/fine-props.js`, `js/fine-room.js` | Detailed versions of the same things, used where the camera comes close |
| `js/forms.js`, `js/moldings.js` | Shapes and moulding profiles for the detailed versions |
| `js/materials.js`, `js/bake.js`, `js/globe.js`, `js/post.js` | Surfaces, shading, glass, lens effects |
| `js/three.module.min.js` | three.js r170 |
| `music/` | The arrangement, written in Python, and the finished file |
| `film/` | Scripts that make the video |
| `checks/` | Tests |

## Make the video again

```
npm install
npx playwright install chromium
npm run video        # writes build/video.mp4
```

It also needs ffmpeg. It draws 6,008 frames; on a 4-core machine without a graphics card that took about an hour and a half. You can stop it and run it again to continue. If you change the page, delete `build/frames` first, or the old frames are reused.

`film/film.js` sets the timing: 15.75 seconds per city, which is seven bars of the music.

To make the music again:

```
pip install numpy scipy mido
cd music && python3 noche-de-paz.py
```

It needs fluidsynth, ffmpeg and two free instrument sets. On Ubuntu they are the packages `musescore-general-soundfont` and `fluid-soundfont-gm`; elsewhere, change the two paths at the top of `music/synth.py`.

## Tests

```
npm test
```

It opens the real page and tries scrolling, dragging, the city bulbs, the keys and the tour, and checks that all twelve cities load without errors. `checks/ways.sh "0 1 2"` measures how close the camera comes to walls and furniture, and `checks/stills.cjs "3" ".5 .75"` takes pictures along the way.

## Large files

The video and the music are stored with [Git LFS](https://git-lfs.com). Install it and run `git lfs install` once before cloning. If you already cloned and the video won't open, run `git lfs install` and then `git lfs pull` inside the folder.

## Credits

- "Stille Nacht" (Noche de paz): Franz Xaver Gruber, 1818, public domain. The arrangement was made for this film.
- [three.js](https://threejs.org), MIT licence.
