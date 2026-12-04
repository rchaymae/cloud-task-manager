"""Generate a background-music bed locally with MusicGen (free, offline after first download).

Usage: python3 tools/make_music.py "<description>" <seconds> <out.wav> [seed]
"""
import sys
import numpy as np
import soundfile as sf
import torch
from transformers import AutoProcessor, MusicgenForConditionalGeneration

prompt, seconds, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
seed = int(sys.argv[4]) if len(sys.argv) > 4 else 7
torch.manual_seed(seed)  # same prompt + seed -> same music
model_id = "facebook/musicgen-small"
processor = AutoProcessor.from_pretrained(model_id)
model = MusicgenForConditionalGeneration.from_pretrained(model_id)
inputs = processor(text=[prompt], padding=True, return_tensors="pt")
tokens = int(min(seconds, 29) * 50)  # ~50 tokens per second of audio
with torch.no_grad():
    audio = model.generate(**inputs, max_new_tokens=tokens, do_sample=True, guidance_scale=3.0)
rate = model.config.audio_encoder.sampling_rate
wav = audio[0, 0].cpu().numpy().astype(np.float32)
wav = wav / max(1e-6, np.abs(wav).max()) * 0.89  # peak about -1 dB
sf.write(out, wav, rate)
print(f"wrote {out}: {len(wav)/rate:.1f}s @ {rate} Hz")
