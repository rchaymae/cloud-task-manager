# Pip Says Goodnight (8-minute bedtime story)

A calm bedtime film: Pip and Lumi the firefly walk around their tiny planet and say goodnight
to the flowers, the sea, the old tree, the clouds and the stars, until everyone is asleep.
The full script is in `SCENARIO.md`.

## How it is made

| Step | Command (run inside this folder) | Makes |
| --- | --- | --- |
| 1. Narration | `node tools/make_voice.mjs` | `assets/voice/*.mp3`, one clip per line (free local Kokoro voice `af_heart`) |
| 2. Music pieces | `python3 tools/make_music.py "gentle lullaby, soft music box melody, warm ambient pads, slow, calm, sleepy, dreamy, 60 bpm" 28 assets/bgm/pieces/part1.wav 1` (also seeds 2 and 3) | three 28-second lullaby pieces |
| 3. Timeline and scenes | `node tools/build.mjs` | `index.html`, `compositions/s1.html` … `s9.html`, `timing.json` |
| 4. Long music track | `bash tools/make_lullaby.sh 480 assets/bgm/pieces/part1.wav assets/bgm/pieces/part2.wav assets/bgm/pieces/part3.wav` | `assets/bgm/lullaby.mp3`, slowly getting quieter |
| 5. Render | `npx hyperframes render --output renders/pip-says-goodnight.mp4` | the MP4 |

## Changing things

- **The words:** edit `story.json`, delete the changed lines' files in `assets/voice/`, then run steps 1, 3, 4 and 5.
  The timing adjusts by itself, so the film stays 8 minutes long.
- **A different narrator:** change `"voice"` in `story.json` (list them with `npx hyperframes tts --list`),
  delete `assets/voice/*.mp3`, then run steps 1, 3, 4 and 5.
- **The drawings and animation:** they are in `tools/build.mjs` (one section per scene).
- **Preview before rendering:** `npx hyperframes preview` opens it in your browser.
