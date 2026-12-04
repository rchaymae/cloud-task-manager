# Explainer videos (HyperFrames)

Animated explainer videos made with code: flat, colourful 2D illustrations, a main
character, smooth motion, a calm narrator, background music and sound effects.
Each video is an HTML page that [HyperFrames](https://hyperframes.heygen.com) renders
frame by frame into an MP4.

## What is in this folder

| File / folder               | What it is                                                                        |
| --------------------------- | --------------------------------------------------------------------------------- |
| `index.html`                | The video's "timeline": which scene plays and where the voice, music and sounds go |
| `compositions/stars.html`   | The test scene: Pip (the main character) looks up at the stars                    |
| `assets/voice/`             | Narration (made locally with the free Kokoro voice, `bm_george`)                  |
| `assets/bgm/`               | Background music (made locally with MusicGen)                                      |
| `assets/sfx/`               | Sound effects (from HyperFrames' bundled library; see `assets/sfx/CREDITS.md`)    |
| `tools/make_music.py`       | Small script that generates a music track from a text description                 |
| `CLAUDE.md` / `AGENTS.md`   | Instructions HyperFrames wrote for AI assistants working in this folder           |

`test-video.mp4` is the 10-second test render (Pip, a speck of a star, our Sun and a red giant).

## Making a new video (the easy way)

Ask Claude in a session on this repository, for example:

> Using /hyperframes, make a 45-second explainer about why the sky is blue, with Pip
> as the main character, a calm narrator, music and sound effects.

Claude writes the scenes, makes the voice and music, checks the frames and renders the MP4.

Cloud sessions for this repository should use the **cloud-task-manager** environment
(pick it in the environment menu when you start a session). Its setup script installs
the narrator voice, the music generator and the HyperFrames skills, and its network
allows the music model to download from Hugging Face.

To make music for a new video:

```bash
python3 tools/make_music.py "calm ambient space music, soft synth pads, slow, 70 bpm" 30 assets/bgm/track.wav
```

The first run downloads the model (about 2 GB); later runs take about a minute on a normal computer.
On your own computer, install its Python libraries once first:

```bash
pip install torch transformers sentencepiece protobuf soundfile numpy
```

## Doing it yourself on your own computer

You need two free programs installed once:

1. **Node.js** (version 22 or newer): download it from <https://nodejs.org> and install it.
2. **FFmpeg**: on a Mac run `brew install ffmpeg`; on Windows run `winget install ffmpeg`.

Then, in a terminal, inside the `explainer-videos` folder:

```bash
npx hyperframes preview
```

This opens the preview in your browser. You can play the video, scrub through it and
change things.

```bash
npx hyperframes render
```

This creates the MP4 file (it prints where the file is saved).

Optional, for the free offline narrator voice (needs Python 3.10 or newer):

```bash
pip install kokoro-onnx soundfile
```

```bash
npx hyperframes tts "Your narration text here." --voice bm_george --output assets/voice/narration.wav
```

`npx hyperframes tts --list` shows all 54 voices. Calm options: `bm_george`, `bm_fable`, `am_michael`, `bf_emma`.

## Optional: better voices and a real music library (HeyGen sign-in)

The free local tools work, but signing in to HeyGen (HyperFrames' maker) gives you a
library of 10,000+ music tracks, more sound effects and more natural voices. The free
plan includes 3 minutes of their voice a month.

```bash
npx hyperframes auth login
```

Follow the link it shows, sign in, and you are done. You only need to do this once.
