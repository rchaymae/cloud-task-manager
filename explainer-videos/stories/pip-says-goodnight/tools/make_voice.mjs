// Makes one narration file per story line with the free local Kokoro voice.
// Usage (from this folder): node tools/make_voice.mjs [hyperframes-cli-launcher]
// Output: assets/voice/<scene>-<line>.mp3 (silence at both ends trimmed)
import { readFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";

const story = JSON.parse(readFileSync("story.json", "utf8"));
const launcher = process.argv[2];
const cli = launcher ? ["node", launcher] : ["npx", "-y", "hyperframes@0.10.15"];
mkdirSync("assets/voice", { recursive: true });
mkdirSync(".tmp", { recursive: true });

for (const scene of story.scenes) {
  for (const [id, text] of scene.lines) {
    const out = `assets/voice/${scene.id}-${id}.mp3`;
    if (existsSync(out)) continue;
    const raw = `.tmp/${scene.id}-${id}.wav`;
    execFileSync(cli[0], [...cli.slice(1), "tts", text, "--voice", story.voice, "--speed", String(story.speed), "--output", raw], { stdio: "ignore" });
    // trim leading/trailing silence, keep a tiny natural tail, encode small mp3
    const trim = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05," +
      "areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.15,areverse";
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", raw, "-af", trim, "-ar", "44100", "-ac", "1", "-b:a", "96k", out]);
    console.log("voice", out);
  }
}
rmSync(".tmp", { recursive: true, force: true });
