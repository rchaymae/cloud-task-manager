// Builds the "Pip Says Goodnight" HyperFrames project from story.json and the voice files.
//
//   node tools/build.mjs
//
// 1. Measures every narration line (assets/voice/<scene>-<line>.mp3).
// 2. Lays the lines out on one timeline with calm pauses, so the film lasts ~targetSeconds.
// 3. Writes index.html (scenes + narration + music) and compositions/<scene>.html (the drawings
//    and animation of each scene, timed to its lines).
//
// Re-run it after changing the story text or regenerating voices.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";

const story = JSON.parse(readFileSync("story.json", "utf8"));
const W = 1920;
const H = 1080;
const r2 = (n) => Math.round(n * 1000) / 1000;

// ---------------------------------------------------------------- timing
const dur = (f) =>
  parseFloat(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString());

const LEAD = 1.6; // pause units before a scene's first line
const TAIL = 2.2; // pause units after a scene's last line
const FINAL_EXTRA = 16; // seconds of quiet at the very end

let speech = 0;
let extras = 0;
let units = 0;
for (const s of story.scenes) {
  s.lines = s.lines.map(([id, text, extra = 0]) => {
    const file = `assets/voice/${s.id}-${id}.mp3`;
    if (!existsSync(file)) throw new Error(`missing ${file}: run tools/make_voice.mjs first`);
    const d = dur(file);
    speech += d;
    extras += extra;
    return { id, text, extra, file, d };
  });
  units += LEAD + TAIL + (s.lines.length - 1);
}
let u = (story.targetSeconds - speech - extras - FINAL_EXTRA) / units;
u = Math.max(u, 1.2);

let t = 0;
for (const [i, s] of story.scenes.entries()) {
  s.start = r2(t);
  let lt = LEAD * u;
  s.cues = {};
  s.lines.forEach((l, j) => {
    l.local = r2(lt);
    s.cues[l.id] = { s: r2(lt), e: r2(lt + l.d) };
    lt += l.d + l.extra + (j < s.lines.length - 1 ? u : 0);
  });
  lt += TAIL * u + (i === story.scenes.length - 1 ? FINAL_EXTRA : 0);
  s.dur = r2(lt);
  t += lt;
}
const TOTAL = r2(t);
console.log(`speech ${speech.toFixed(1)}s, pause unit ${u.toFixed(2)}s, total ${TOTAL}s`);

// ---------------------------------------------------------------- shared drawings
const sky = (P, [top, mid, low]) => ({
  defs: `<linearGradient id="${P}-skyg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="0.55" stop-color="${mid}"/><stop offset="1" stop-color="${low}"/></linearGradient>`,
  body: `<rect width="${W}" height="${H}" fill="url(#${P}-skyg)"/>`,
});

const lumiDefs = (p) =>
  `<radialGradient id="${p}-glowg" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff1a8" stop-opacity="0.85"/><stop offset="0.35" stop-color="#ffd86b" stop-opacity="0.45"/><stop offset="1" stop-color="#ffd86b" stop-opacity="0"/></radialGradient>`;

// Lumi the firefly. Origin = centre of her body.
const lumi = (p, x, y, s = 1) => `
<g transform="translate(${x} ${y}) scale(${s})"><g id="${p}-pos"><g id="${p}-bob">
  <circle id="${p}-glow" cx="0" cy="10" r="90" fill="url(#${p}-glowg)"/>
  <g id="${p}-wings">
    <ellipse cx="-12" cy="-20" rx="15" ry="24" fill="#e6eeff" opacity="0.6" transform="rotate(-30 -12 -20)"/>
    <ellipse cx="12" cy="-20" rx="15" ry="24" fill="#e6eeff" opacity="0.6" transform="rotate(30 12 -20)"/>
  </g>
  <ellipse cx="0" cy="-2" rx="14" ry="13" fill="#4b3f7a"/>
  <circle id="${p}-tail" cx="0" cy="14" r="13" fill="#ffd86b"/>
  <circle cx="-4" cy="10" r="4" fill="#fff6c8" opacity="0.8"/>
  <path d="M-4 -28 Q -8 -40 -14 -44" stroke="#4b3f7a" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  <path d="M4 -28 Q 8 -40 14 -44" stroke="#4b3f7a" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  <circle cx="-14" cy="-44" r="3" fill="#ffd86b"/><circle cx="14" cy="-44" r="3" fill="#ffd86b"/>
  <circle cx="0" cy="-20" r="12" fill="#5d5196"/>
  <circle cx="-4.5" cy="-21" r="2.6" fill="#ffffff"/><circle cx="4.5" cy="-21" r="2.6" fill="#ffffff"/>
  <path d="M-4 -15 Q 0 -12 4 -15" stroke="#ffffff" stroke-width="1.8" fill="none" stroke-linecap="round"/>
</g></g></g>`;

// Pip. Origin = between the feet. opts.slippers draws soft blue slippers.
const pip = (p, x, y, s = 1, opts = {}) => `
<g transform="translate(${x} ${y}) scale(${s})"><g id="${p}-pos">
  ${opts.noShadow ? "" : `<ellipse id="${p}-shadow" cx="0" cy="2" rx="74" ry="13" fill="#000000" opacity="0.18"/>`}
  <g id="${p}-hop"><g id="${p}-squash">
    <rect x="-34" y="-40" width="18" height="40" rx="9" fill="#c9452e"/>
    <rect x="16" y="-40" width="18" height="40" rx="9" fill="#c9452e"/>
    ${opts.slippers ? `<ellipse cx="-27" cy="-6" rx="20" ry="10" fill="#8fb8ff"/><ellipse cx="27" cy="-6" rx="20" ry="10" fill="#8fb8ff"/><circle cx="-34" cy="-12" r="5" fill="#ffffff"/><circle cx="34" cy="-12" r="5" fill="#ffffff"/>` : ""}
    <g id="${p}-breath">
      <path id="${p}-armL" transform="rotate(0 -70 -112)" d="M-70 -112 Q -96 -92 -100 -62" stroke="#d9543a" stroke-width="16" stroke-linecap="round" fill="none"/>
      <ellipse cx="0" cy="-122" rx="82" ry="96" fill="#e35f45"/>
      <ellipse cx="-9" cy="-128" rx="72" ry="88" fill="#ff7a59"/>
      <ellipse cx="-4" cy="-92" rx="48" ry="50" fill="#ffae8c"/>
      <path id="${p}-armR" transform="rotate(0 70 -112)" d="M70 -112 Q 96 -92 100 -62" stroke="#d9543a" stroke-width="16" stroke-linecap="round" fill="none"/>
      <g id="${p}-sprout" transform="rotate(-4 0 -216)">
        <path d="M0 -216 Q -4 -238 8 -254" stroke="#2f9e5b" stroke-width="7" stroke-linecap="round" fill="none"/>
        <ellipse cx="22" cy="-262" rx="20" ry="10" transform="rotate(-25 22 -262)" fill="#4cc27a"/>
        <ellipse cx="-8" cy="-258" rx="14" ry="7" transform="rotate(30 -8 -258)" fill="#3bb06a"/>
      </g>
      <g id="${p}-facescale" transform="translate(0 -140) scale(1) translate(0 140)"><g id="${p}-face">
        <ellipse cx="-28" cy="-148" rx="21" ry="25" fill="#ffffff"/>
        <ellipse cx="28" cy="-148" rx="21" ry="25" fill="#ffffff"/>
        <g id="${p}-pupils">
          <circle cx="-26" cy="-145" r="11" fill="#1d1640"/><circle cx="30" cy="-145" r="11" fill="#1d1640"/>
          <circle cx="-22" cy="-150" r="3.5" fill="#ffffff"/><circle cx="34" cy="-150" r="3.5" fill="#ffffff"/>
        </g>
        <ellipse id="${p}-lidL" cx="-28" cy="-148" rx="23" ry="27" fill="#ff7a59"/>
        <ellipse id="${p}-lidR" cx="28" cy="-148" rx="23" ry="27" fill="#ff7a59"/>
        <path id="${p}-lashL" d="M-46 -146 Q -28 -132 -10 -146" stroke="#b8402c" stroke-width="4" fill="none" stroke-linecap="round" opacity="0"/>
        <path id="${p}-lashR" d="M10 -146 Q 28 -132 46 -146" stroke="#b8402c" stroke-width="4" fill="none" stroke-linecap="round" opacity="0"/>
        <ellipse cx="-50" cy="-112" rx="12" ry="7" fill="#ff5f73" opacity="0.35"/>
        <ellipse cx="50" cy="-112" rx="12" ry="7" fill="#ff5f73" opacity="0.35"/>
        <path id="${p}-smile" d="M-14 -108 Q 0 -96 14 -108" stroke="#1d1640" stroke-width="6" stroke-linecap="round" fill="none"/>
        <ellipse id="${p}-o" cx="0" cy="-104" rx="10" ry="13" fill="#1d1640" transform="translate(0 -104) scale(0) translate(0 104)"/>
      </g></g>
    </g>
  </g></g>
</g></g>`;

// Leaf bed + pillow + Pip in bed + blanket. Pip's origin sits under the blanket.
const bedroom = (P, pipId, dark = 0) => ({
  defs: `<radialGradient id="${P}-winglow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#a9b8ff" stop-opacity="0.35"/><stop offset="1" stop-color="#a9b8ff" stop-opacity="0"/></radialGradient>`,
  body: `
  <rect width="${W}" height="${H}" fill="#2a1a3e"/>
  <ellipse cx="960" cy="560" rx="1100" ry="760" fill="#3b2655"/>
  <ellipse cx="900" cy="520" rx="900" ry="620" fill="#45305f"/>
  <!-- round window -->
  <circle cx="1450" cy="320" r="330" fill="url(#${P}-winglow)"/>
  <circle cx="1450" cy="320" r="160" fill="#6b4a32"/>
  <circle cx="1450" cy="320" r="140" fill="#141040"/>
  <g id="${P}-winstars" fill="#ffffff">
    <circle cx="1390" cy="260" r="3"/><circle cx="1500" cy="240" r="2.4"/><circle cx="1530" cy="350" r="3.2"/>
    <circle cx="1420" cy="380" r="2"/><circle cx="1360" cy="330" r="2.2"/><circle cx="1470" cy="300" r="1.8"/>
  </g>
  <path d="M1310 320 L1590 320 M1450 180 L1450 460" stroke="#6b4a32" stroke-width="10"/>
  <!-- moonlight on the floor -->
  <path id="${P}-beam" d="M1330 420 L1570 420 L1300 1080 L760 1080 Z" fill="#c9d4ff" opacity="0.05"/>
  <!-- floor -->
  <ellipse cx="960" cy="1150" rx="1300" ry="230" fill="#2e1c44"/>
  <!-- leaf bed -->
  <path d="M430 900 Q 900 700 1400 880 Q 1470 905 1420 930 Q 900 1060 470 960 Q 400 935 430 900 Z" fill="#2f8a55"/>
  <path d="M470 925 Q 900 860 1400 900" stroke="#4cb070" stroke-width="6" fill="none"/>
  <ellipse cx="610" cy="815" rx="120" ry="55" fill="#e9defa"/>
  ${pipId}
  <!-- blanket -->
  <g id="${P}-blanket">
    <path d="M520 860 Q 900 800 1330 850 L1360 960 Q 900 1010 500 970 Z" fill="#6f7fe0"/>
    <path d="M520 860 Q 900 800 1330 850 L1334 875 Q 900 826 518 886 Z" fill="#8d9bf0"/>
    <g fill="#ffffff" opacity="0.5"><circle cx="700" cy="910" r="7"/><circle cx="860" cy="890" r="7"/><circle cx="1020" cy="905" r="7"/><circle cx="1180" cy="890" r="7"/><circle cx="780" cy="950" r="7"/><circle cx="940" cy="945" r="7"/><circle cx="1100" cy="940" r="7"/><circle cx="1260" cy="925" r="7"/></g>
  </g>
  ${dark ? `<rect width="${W}" height="${H}" fill="#05030f" opacity="${dark}"/>` : ""}`,
});

// A small planet seen from far away, with Pip's seed-pod house on top.
const tinyPlanet = (P, cx, cy, r, ground = ["#1f8a7a", "#27a58f"]) => `
  <circle cx="${cx}" cy="${cy}" r="${r + 60}" fill="#7f9cff" opacity="0.08"/>
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="${ground[0]}"/>
  <circle cx="${cx - r * 0.06}" cy="${cy + r * 0.04}" r="${r * 0.96}" fill="${ground[1]}"/>
  <g fill="${ground[0]}"><ellipse cx="${cx - r * 0.4}" cy="${cy + r * 0.3}" rx="${r * 0.12}" ry="${r * 0.05}"/><ellipse cx="${cx + r * 0.35}" cy="${cy + r * 0.45}" rx="${r * 0.09}" ry="${r * 0.04}"/></g>
  <!-- tree on the left shoulder -->
  <g transform="translate(${cx - r * 0.55} ${cy - r * 0.82}) rotate(-34) scale(${r / 560})">
    <rect x="-10" y="-120" width="20" height="120" rx="8" fill="#6b4a3a"/>
    <circle cx="0" cy="-150" r="62" fill="#2f7d5b"/><circle cx="-40" cy="-120" r="40" fill="#3a9468"/><circle cx="38" cy="-125" r="44" fill="#2a6e50"/>
  </g>
  <!-- flowers on the right shoulder -->
  <g transform="translate(${cx + r * 0.42} ${cy - r * 0.9}) rotate(26) scale(${r / 560})">
    <path d="M-30 0 L-30 -60 M0 0 L0 -75 M30 0 L30 -55" stroke="#2f9e5b" stroke-width="6"/>
    <circle cx="-30" cy="-66" r="14" fill="#6fa8ff"/><circle cx="0" cy="-82" r="14" fill="#ff8fc7"/><circle cx="30" cy="-60" r="14" fill="#ffd85e"/>
  </g>
  <!-- house -->
  <g transform="translate(${cx} ${cy - r}) scale(${r / 560})">
    <path d="M-80 4 Q -95 -150 0 -230 Q 95 -150 80 4 Z" fill="#c77d4a"/>
    <path d="M-50 4 Q -60 -130 0 -200 Q 30 -160 40 -60 Q 40 -20 30 4 Z" fill="#d99460"/>
    <path d="M0 -230 Q 10 -260 30 -268" stroke="#2f9e5b" stroke-width="8" fill="none" stroke-linecap="round"/>
    <circle cx="0" cy="-120" r="34" fill="#5a3a26"/>
    <circle id="${P}-housewin" cx="0" cy="-120" r="26" fill="#ffd98a"/>
    <path d="M-26 4 L-26 -40 Q 0 -66 26 -40 L26 4 Z" fill="#7a4a2e"/>
  </g>`;

// ---------------------------------------------------------------- shared animation helpers (scene JS)
const HELPERS = `
  var seed = SEED;
  function rand() {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  var NS = "http://www.w3.org/2000/svg";
  var tl = gsap.timeline({ paused: true });
  function c(id) { return CUES[id].s; }
  function e(id) { return CUES[id].e; }
  function cycles(span, period) { var n = Math.floor(span / period) - 1; if (n % 2 === 0) n -= 1; return Math.max(1, n); }
  function makeStars(layer, n, yMax, rMax) {
    var g = document.querySelector(layer), out = [];
    for (var i = 0; i < n; i++) {
      var s = document.createElementNS(NS, "circle");
      s.setAttribute("cx", (rand() * 1980 - 30).toFixed(1));
      s.setAttribute("cy", (rand() * yMax - 20).toFixed(1));
      s.setAttribute("r", (1 + rand() * (rMax || 2.6)).toFixed(2));
      s.setAttribute("fill", rand() > 0.85 ? "#ffe3a8" : "#ffffff");
      s.setAttribute("opacity", (0.4 + rand() * 0.6).toFixed(2));
      g.appendChild(s); out.push(s);
    }
    return out;
  }
  function twinkle(stars, from, to, dmin, dmax) {
    stars.forEach(function (s, i) {
      if (i % 3 !== 0) return;
      var d = dmin + rand() * (dmax - dmin), off = from + rand() * d;
      if (to - off < 2 * d) return;
      tl.fromTo(s, { opacity: 0.25 }, { opacity: 1, duration: d, ease: "sine.inOut", yoyo: true, repeat: cycles(to - off, d) }, off);
    });
  }
  function fades(P) {
    tl.fromTo("#" + P + "-fade", { opacity: 1 }, { opacity: 0, duration: 1.8, ease: "sine.out" }, 0);
    tl.to("#" + P + "-fade", { opacity: 1, duration: 1.8, ease: "sine.in" }, DUR - 1.9);
  }
  function setLids(p, t, v, d) {
    tl.to(["#" + p + "-lidL", "#" + p + "-lidR"], { scaleY: v, transformOrigin: "50% 0%", duration: d || 0.6, ease: "sine.inOut" }, t);
  }
  function initPip(p, lid) {
    tl.set(["#" + p + "-lidL", "#" + p + "-lidR"], { scaleY: lid || 0, transformOrigin: "50% 0%" }, 0);
  }
  function blink(p, t, base) {
    base = base || 0;
    tl.to(["#" + p + "-lidL", "#" + p + "-lidR"], { scaleY: 1, transformOrigin: "50% 0%", duration: 0.09, ease: "power2.in" }, t);
    tl.to(["#" + p + "-lidL", "#" + p + "-lidR"], { scaleY: base, duration: 0.14, ease: "power2.out" }, t + 0.12);
  }
  function breathe(p, from, to, period, amt) {
    period = period || 1.6; amt = amt || 0.025;
    tl.fromTo("#" + p + "-breath", { scaleY: 1, scaleX: 1, transformOrigin: "50% 100%" },
      { scaleY: 1 + amt, scaleX: 1 - amt / 3, duration: period, ease: "sine.inOut", yoyo: true, repeat: cycles(to - from, period) }, from);
  }
  function sway(p, from, to) {
    tl.fromTo("#" + p + "-sprout", { attr: { transform: "rotate(-4 0 -216)" } },
      { attr: { transform: "rotate(5 0 -216)" }, duration: 1.7, ease: "sine.inOut", yoyo: true, repeat: cycles(to - from, 1.7) }, from);
  }
  function look(p, t, x, y, d) { tl.to("#" + p + "-pupils", { x: x, y: y, duration: d || 0.6, ease: "sine.inOut" }, t); }
  function face(p, t, x, y, d) { tl.to("#" + p + "-face", { x: x, y: y, duration: d || 0.8, ease: "sine.inOut" }, t); }
  function arm(p, side, t, deg, d) {
    var o = side === "R" ? "70 -112" : "-70 -112";
    tl.to("#" + p + "-arm" + side, { attr: { transform: "rotate(" + deg + " " + o + ")" }, duration: d || 0.6, ease: "sine.inOut" }, t);
  }
  function mouthO(p, t, sc, d) {
    tl.to("#" + p + "-o", { attr: { transform: "translate(0 -104) scale(" + sc + ") translate(0 104)" }, duration: d || 0.4, ease: "sine.inOut" }, t);
    tl.to("#" + p + "-smile", { opacity: sc > 0.2 ? 0 : 1, duration: 0.2 }, t);
  }
  function walk(p, from, to, dx, dy, step) {
    step = step || 0.55;
    tl.to("#" + p + "-pos", { x: "+=" + dx, y: "+=" + (dy || 0), duration: to - from, ease: "sine.inOut" }, from);
    var n = cycles(to - from, step / 2);
    tl.fromTo("#" + p + "-hop", { y: 0 }, { y: -9, duration: step / 2, ease: "sine.out", yoyo: true, repeat: n }, from);
    tl.fromTo("#" + p + "-squash", { rotation: -3, transformOrigin: "50% 100%" }, { rotation: 3, duration: step, ease: "sine.inOut", yoyo: true, repeat: cycles(to - from, step) }, from);
    tl.to("#" + p + "-squash", { rotation: 0, duration: 0.4 }, to);
  }
  function lumiLife(p, from, to) {
    tl.fromTo("#" + p + "-bob", { y: -6 }, { y: 6, duration: 1.4, ease: "sine.inOut", yoyo: true, repeat: cycles(to - from, 1.4) }, from);
    tl.fromTo("#" + p + "-wings", { scaleY: 1, transformOrigin: "50% 100%" }, { scaleY: 0.55, duration: 0.09, ease: "none", yoyo: true, repeat: cycles(to - from, 0.09) }, from);
    tl.fromTo("#" + p + "-glow", { opacity: 0.75 }, { opacity: 1, duration: 1.9, ease: "sine.inOut", yoyo: true, repeat: cycles(to - from, 1.9) }, from);
  }
  function lumiTo(p, t, x, y, d) {
    tl.to("#" + p + "-pos", { x: x, duration: d, ease: "sine.inOut" }, t);
    tl.to("#" + p + "-pos", { y: y, duration: d, ease: "sine.inOut" }, t);
  }
  function cam(sel, t, cx, cy, s, d, ease) {
    var tx = 960 - s * cx, ty = 540 - s * cy;
    tl.to(sel, { attr: { transform: "translate(" + tx.toFixed(1) + " " + ty.toFixed(1) + ") scale(" + s + ")" }, duration: d, ease: ease || "sine.inOut" }, t);
  }
`;
const camAttr = (cx, cy, s) => `translate(${(960 - s * cx).toFixed(1)} ${(540 - s * cy).toFixed(1)}) scale(${s})`;

// ---------------------------------------------------------------- scenes
const SCENES = {
  // 1. The little planet
  s1(P) {
    const a = sky(P, ["#2a1b5e", "#6b3f8f", "#e58a7a"]);
    const b = sky(P + "b", ["#1c1452", "#352872", "#6a4592"]);
    return {
      defs: a.defs + b.defs + lumiDefs(P + "-x"),
      body: `${a.body}<g id="${P}-purple" opacity="0">${b.body}</g>
        <g id="${P}-starsWrap"><g id="${P}-stars"></g></g>
        <g id="${P}-cam" transform="${camAttr(960, -260, 1)}">
          ${tinyPlanet(P, 960, 1250, 560)}
          <g id="${P}-pipwrap" opacity="0">${pip(P + "-pip", 1095, 706, 0.42, {})}</g>
        </g>`,
      js: `
        var P = "${P}";
        var stars = makeStars("#" + P + "-stars", 170, 1080, 2.6);
        twinkle(stars, 0, DUR, 0.9, 2.2);
        fades(P);
        tl.fromTo("#" + P + "-starsWrap", { y: 260 }, { y: 0, duration: e("l1") + 1, ease: "sine.inOut" }, 0);
        cam("#" + P + "-cam", 0.2, 960, 560, 1, e("l1") + 0.6, "sine.inOut");
        cam("#" + P + "-cam", c("l3") - 0.4, 1040, 560, 2.1, e("l4") - c("l3") + 1.6, "sine.inOut");
        initPip(P + "-pip", 0);
        breathe(P + "-pip", 0, DUR);
        sway(P + "-pip", 0, DUR);
        tl.to("#" + P + "-pipwrap", { opacity: 1, duration: 1.2 }, c("l3") + 0.6);
        tl.fromTo("#" + P + "-pip-pos", { x: -60 }, { x: 0, duration: 1.6, ease: "sine.out" }, c("l3") + 0.6);
        blink(P + "-pip", c("l4") + 0.8); blink(P + "-pip", e("l4") + 0.2);
        tl.to("#" + P + "-pip-sprout", { attr: { transform: "rotate(14 0 -216)" }, duration: 0.5, ease: "back.out(3)" }, c("l4") + 2.2);
        tl.to("#" + P + "-purple", { opacity: 1, duration: e("l5") - c("l5") + 1.5, ease: "sine.inOut" }, c("l5"));
        look(P + "-pip", c("l5"), 4, -8, 1);
        // a big yawn: "It is time for bed."
        arm(P + "-pip", "R", c("l6"), -130, 0.9); arm(P + "-pip", "L", c("l6") + 0.1, 130, 0.9);
        mouthO(P + "-pip", c("l6"), 1.6, 0.6); setLids(P + "-pip", c("l6"), 0.6, 0.6);
        arm(P + "-pip", "R", c("l6") + 1.8, 0, 0.9); arm(P + "-pip", "L", c("l6") + 1.9, 0, 0.9);
        mouthO(P + "-pip", c("l6") + 1.8, 0, 0.5); setLids(P + "-pip", c("l6") + 1.9, 0.25, 0.6);
        look(P + "-pip", c("l6") + 2.2, -8, 0, 0.6);
        walk(P + "-pip", e("l6") + 0.8, e("l6") + 3.4, -150, 0, 0.6);
        tl.to("#" + P + "-pipwrap", { opacity: 0, duration: 0.8 }, e("l6") + 2.8);
      `,
    };
  },

  // 2. Pip can't sleep
  s2(P) {
    const room = bedroom(P, `<g id="${P}-pipwrap">${pip(P + "-pip", 760, 900, 1, { noShadow: true })}</g>`);
    return {
      defs: room.defs + lumiDefs(P + "-lumi"),
      body: `<g id="${P}-cam" transform="${camAttr(960, 540, 1)}">${room.body}${lumi(P + "-lumi", 1450, 320, 1.3)}</g>`,
      js: `
        var P = "${P}", p = P + "-pip", L = P + "-lumi";
        fades(P);
        initPip(p, 0); breathe(p, 0, DUR); sway(p, 0, DUR);
        tl.set("#" + L + "-pos", { opacity: 0, scale: 0.3, transformOrigin: "50% 50%" }, 0);
        // Pip hops into bed from the left
        tl.set("#" + p + "-pos", { x: -520, y: 120 }, 0);
        tl.set("#" + P + "-blanket", { y: 70 }, 0);
        walk(p, 0.6, c("l1") + 0.6, 300, 0, 0.6);
        tl.to("#" + p + "-pos", { x: 0, duration: 1.0, ease: "sine.inOut" }, c("l1") + 0.9);
        tl.to("#" + p + "-pos", { y: -60, duration: 0.5, ease: "power2.out" }, c("l1") + 0.9);
        tl.to("#" + p + "-pos", { y: 0, duration: 0.5, ease: "power2.in" }, c("l1") + 1.4);
        // pulls up the blanket, closes eyes
        tl.to("#" + P + "-blanket", { y: 0, duration: 1.4, ease: "sine.inOut" }, c("l2"));
        setLids(p, c("l2") + 1.8, 1, 1.0);
        // ...and opens them again
        setLids(p, c("l3") + 0.2, 0, 0.25);
        look(p, c("l3") + 0.6, -8, -4, 0.4); look(p, c("l3") + 1.3, 8, -4, 0.4);
        // "I'm not sleepy"
        tl.to("#" + p + "-face", { x: -6, duration: 0.25, ease: "sine.inOut", yoyo: true, repeat: 3 }, c("l4") + 0.4);
        look(p, c("l4") + 0.4, 0, 0, 0.3);
        // Lumi floats in through the window
        tl.to("#" + L + "-pos", { opacity: 1, scale: 1, duration: 1.4, ease: "sine.out" }, c("l5") + 0.5);
        lumiLife(L, c("l5"), DUR);
        lumiTo(L, c("l5") + 1.5, -330, 260, e("l5") - c("l5") + 1.0);
        look(p, c("l5") + 0.6, 10, -10, 0.6); face(p, c("l5") + 0.6, 4, -6, 1);
        look(p, e("l5"), 9, -6, 1);
        // warm glow
        tl.to("#" + L + "-glow", { attr: { r: 140 }, duration: 1.6, ease: "sine.inOut" }, c("l6"));
        tl.to("#" + P + "-beam", { opacity: 0.12, duration: 2, ease: "sine.inOut" }, c("l6"));
        // Lumi whispers; Pip listens and smiles, then sits up to go
        tl.to("#" + L + "-pos", { rotation: 8, transformOrigin: "50% 50%", duration: 0.6, ease: "sine.inOut", yoyo: true, repeat: 3 }, c("l7") + 0.3);
        blink(p, c("l7") + 1.5);
        tl.to("#" + p + "-facescale", { attr: { transform: "translate(0 -140) scale(1.05) translate(0 140)" }, duration: 0.5, ease: "back.out(2)" }, c("l8") + 0.6);
        tl.to("#" + P + "-blanket", { y: 70, duration: 1.2, ease: "sine.inOut" }, e("l8") + 0.6);
        lumiTo(L, e("l8") + 1.0, -1000, 380, 3.4);
        look(p, e("l8") + 1.0, -10, 0, 1.2);
      `,
    };
  },

  // 3. The flowers
  s3(P) {
    const a = sky(P, ["#1d1550", "#33287a", "#5a3f8e"]);
    const flower = (id, x, h, col, centre) => {
      const petals = [0, 60, 120, 180, 240, 300]
        .map((ang, i) => `<ellipse id="${P}-${id}-p${i}" cx="0" cy="-46" rx="30" ry="50" fill="${col}" transform="rotate(${ang})"/>`)
        .join("");
      return `<g transform="translate(${x} 900)"><g id="${P}-${id}" transform="rotate(0)">
        <path d="M0 0 Q 12 ${-h / 2} 0 ${-h}" stroke="#2f9e5b" stroke-width="10" fill="none"/>
        <ellipse cx="22" cy="${-h * 0.35}" rx="30" ry="12" fill="#3bb06a" transform="rotate(-30 22 ${-h * 0.35})"/>
        <g transform="translate(0 ${-h})"><g id="${P}-${id}-head">${petals}<circle id="${P}-${id}-c" cx="0" cy="0" r="26" fill="${centre}"/></g></g>
      </g></g>`;
    };
    return {
      defs: a.defs + lumiDefs(P + "-lumi"),
      body: `${a.body}<g id="${P}-stars"></g>
        <path d="M0 800 Q 300 720 640 780 T 1300 760 T 1920 780 L1920 1080 L0 1080 Z" fill="#33215f"/>
        <rect x="0" y="880" width="${W}" height="200" fill="#1f7a6c"/>
        <path d="M0 900 Q 480 860 960 890 T 1920 880 L1920 1080 L0 1080 Z" fill="#23927f"/>
        <g transform="translate(170 905) scale(1.1)">
          <path d="M-80 4 Q -95 -150 0 -230 Q 95 -150 80 4 Z" fill="#c77d4a"/>
          <path d="M-50 4 Q -60 -130 0 -200 Q 30 -160 40 -60 Q 40 -20 30 4 Z" fill="#d99460"/>
          <circle cx="0" cy="-120" r="34" fill="#5a3a26"/><circle cx="0" cy="-120" r="26" fill="#ffd98a"/>
          <path d="M-26 4 L-26 -40 Q 0 -66 26 -40 L26 4 Z" fill="#7a4a2e"/>
        </g>
        ${flower("blue", 1060, 300, "#6fa8ff", "#fff3c4")}
        ${flower("pink", 1320, 360, "#ff8fc7", "#fff3c4")}
        ${flower("yellow", 1580, 320, "#ffd85e", "#ff9f5a")}
        ${pip(P + "-pip", 250, 912, 0.95, { slippers: true })}
        ${lumi(P + "-lumi", 330, 560, 1.1)}
        <g fill="#2fae8f"><path d="M520 912 l8 -26 l8 26 z"/><path d="M880 905 l7 -22 l7 22 z"/><path d="M1760 905 l8 -28 l8 28 z"/></g>`,
      js: `
        var P = "${P}", p = P + "-pip", L = P + "-lumi";
        twinkle(makeStars("#" + P + "-stars", 130, 760, 2.4), 0, DUR, 1, 2.4);
        fades(P);
        initPip(p, 0.15); breathe(p, 0, DUR); sway(p, 0, DUR); lumiLife(L, 0, DUR);
        ["blue", "pink", "yellow"].forEach(function (f, i) {
          var until = c("l" + (6 + i));
          tl.fromTo("#" + P + "-" + f, { attr: { transform: "rotate(-3)" } }, { attr: { transform: "rotate(3)" }, duration: 2.2 + i * 0.3, ease: "sine.inOut", yoyo: true, repeat: cycles(until - 0.2 * i, 2.2 + i * 0.3) }, 0.2 * i);
          var t = until + 0.3;
          tl.to("#" + P + "-" + f, { attr: { transform: "rotate(0)" }, duration: 1.2, ease: "sine.inOut" }, t);
          for (var k = 0; k < 6; k++) {
            var a = k * 60 > 180 ? k * 60 - 360 : k * 60;
            tl.to("#" + P + "-" + f + "-p" + k, { attr: { transform: "rotate(" + (a * 0.12).toFixed(1) + ")" }, duration: 1.8, ease: "sine.inOut" }, t + Math.abs(a) / 900);
          }
          tl.to("#" + P + "-" + f + "-c", { attr: { r: 8 }, duration: 1.2, ease: "sine.inOut" }, t);
        });
        // step outside, walk to the garden
        walk(p, c("l1") + 0.8, e("l1") + 1.0, 300, 0, 0.6);
        lumiTo(L, c("l1") + 1.0, 330, 0, e("l1") - c("l1") + 1.0);
        // cool grass: a little happy wiggle
        tl.to("#" + p + "-squash", { scaleX: 1.04, scaleY: 0.96, transformOrigin: "50% 100%", duration: 0.3, ease: "sine.inOut", yoyo: true, repeat: 3 }, c("l2") + 0.4);
        mouthO(p, c("l2") + 2.0, 0.6, 0.5); mouthO(p, e("l2") + 0.4, 0, 0.4);
        walk(p, c("l3"), c("l3") + 4.0, 280, 0, 0.6);
        lumiTo(L, c("l3") + 0.3, 480, 20, 4.2);
        look(p, c("l3") + 4.2, 10, -6, 0.8); face(p, c("l3") + 4.2, 5, -4, 1);
        // "Goodnight, flowers": a slow wave
        arm(p, "R", c("l4"), -110, 0.8);
        tl.to("#" + p + "-armR", { attr: { transform: "rotate(-80 70 -112)" }, duration: 0.5, ease: "sine.inOut", yoyo: true, repeat: 3 }, c("l4") + 0.8);
        arm(p, "R", e("l4") + 1.2, 0, 0.8);
        look(p, c("l6"), 6, -6, 0.6); look(p, c("l7"), 9, -9, 0.6); look(p, c("l8"), 12, -7, 0.6);
        blink(p, c("l9") + 0.4, 0.15); setLids(p, e("l9") + 0.4, 0.4, 1.2);
      `,
    };
  },

  // 4. The sea
  s4(P) {
    const a = sky(P, ["#18134a", "#2b2470", "#4a3a86"]);
    const wave = (i, y, amp, op) => {
      let d = `M -200 ${y}`;
      for (let x = -200; x <= 2200; x += 120) d += ` q 30 ${-amp} 60 0 t 60 0`;
      return `<g id="${P}-w${i}"><path d="${d}" stroke="#a8c8ff" stroke-width="5" fill="none" stroke-linecap="round" opacity="${op}"/></g>`;
    };
    return {
      defs: a.defs + lumiDefs(P + "-lumi") + `<linearGradient id="${P}-seag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d5aa8"/><stop offset="1" stop-color="#1d2f6e"/></linearGradient><radialGradient id="${P}-breathg" cx="0.5" cy="0.5" r="0.5"><stop offset="0.6" stop-color="#bcd0ff" stop-opacity="0"/><stop offset="0.85" stop-color="#bcd0ff" stop-opacity="0.25"/><stop offset="1" stop-color="#bcd0ff" stop-opacity="0"/></radialGradient>`,
      body: `${a.body}<g id="${P}-stars"></g>
        <rect x="0" y="700" width="${W}" height="380" fill="url(#${P}-seag)"/>
        <g id="${P}-waves" transform="translate(0 700) scale(1 1) translate(0 -700)">
          ${wave(0, 740, 10, 0.35)}${wave(1, 800, 14, 0.45)}${wave(2, 880, 18, 0.55)}${wave(3, 970, 22, 0.6)}
        </g>
        <g id="${P}-shine" fill="#dbe6ff" opacity="0.25"><rect x="1200" y="760" width="160" height="6" rx="3"/><rect x="1150" y="820" width="240" height="6" rx="3"/><rect x="1230" y="900" width="120" height="6" rx="3"/></g>
        <path d="M0 330 Q 300 360 520 560 Q 700 740 940 860 Q 1100 930 1080 1080 L0 1080 Z" fill="#2a8f7c"/>
        <path d="M0 420 Q 260 450 470 620 Q 650 780 860 880 Q 980 940 960 1080 L0 1080 Z" fill="#23a08a"/>
        <path d="M860 880 Q 1000 900 1160 1080 L960 1080 Q 980 940 860 880 Z" fill="#b59a86"/>
        <circle id="${P}-breathring" cx="0" cy="0" r="260" fill="url(#${P}-breathg)" opacity="0"/>
        ${pip(P + "-pip", 190, 452, 0.85, { slippers: true })}
        ${lumi(P + "-lumi", 300, 250, 1.0)}`,
      js: `
        var P = "${P}", p = P + "-pip", L = P + "-lumi";
        twinkle(makeStars("#" + P + "-stars", 120, 640, 2.3), 0, DUR, 1.1, 2.6);
        fades(P);
        initPip(p, 0.2); breathe(p, 0, DUR); sway(p, 0, DUR); lumiLife(L, 0, DUR);
        var calm = c("l11") + 1.5;
        for (var i = 0; i < 4; i++) {
          var per = 2.4 + i * 0.5;
          tl.fromTo("#" + P + "-w" + i, { x: -30 - i * 10, y: -4 }, { x: 30 + i * 10, y: 4, duration: per, ease: "sine.inOut", yoyo: true, repeat: cycles(DUR, per) }, i * 0.4);
        }
        tl.to("#" + P + "-waves", { attr: { transform: "translate(0 700) scale(1 0.12) translate(0 -700)" }, opacity: 0.6, duration: e("l11") - calm + 4, ease: "sine.inOut" }, calm);
        tl.to("#" + P + "-shine", { opacity: 0.6, duration: 4, ease: "sine.inOut" }, e("l11"));
        // walk down the hill, step by step by step
        walk(p, c("l1") + 0.3, e("l1") + 1.2, 470, 340, 0.75);
        lumiTo(L, c("l1") + 0.6, 420, 230, e("l1") - c("l1") + 1.6);
        look(p, e("l1") + 1.4, 10, -2, 0.8);
        // breathe like the sea: a soft ring grows on "in", shrinks on "out"
        tl.set("#" + P + "-breathring", { attr: { cx: 590, cy: 640 } }, 0);
        function inhale(t) {
          tl.to("#" + P + "-breathring", { opacity: 1, attr: { r: 330 }, duration: 3, ease: "sine.inOut" }, t);
          tl.to("#" + p + "-squash", { scaleY: 1.07, scaleX: 1.03, transformOrigin: "50% 100%", duration: 3, ease: "sine.inOut" }, t);
        }
        function exhale(t) {
          tl.to("#" + P + "-breathring", { opacity: 0.35, attr: { r: 230 }, duration: 3, ease: "sine.inOut" }, t);
          tl.to("#" + p + "-squash", { scaleY: 1, scaleX: 1, duration: 3, ease: "sine.inOut" }, t);
        }
        inhale(c("l3")); exhale(c("l3") + 2.2); inhale(c("l4")); exhale(c("l4") + 2.2);
        setLids(p, c("l7"), 0.7, 1.5);
        inhale(c("l7")); exhale(c("l8")); inhale(c("l9")); exhale(c("l10"));
        tl.to("#" + P + "-breathring", { opacity: 0, duration: 2 }, e("l10") + 2);
        setLids(p, e("l10") + 1.5, 0.25, 1.2);
        arm(p, "R", c("l11"), -100, 0.8); arm(p, "R", c("l11") + 2.2, 0, 1);
        setLids(p, e("l12") + 0.5, 0.45, 1.5);
      `,
    };
  },

  // 5. The old tree
  s5(P) {
    const a = sky(P, ["#151146", "#262068", "#3f3378"]);
    const bird = (i, x, col) => `
      <g transform="translate(${x} 506)"><g id="${P}-b${i}">
        <ellipse cx="0" cy="-20" rx="30" ry="24" fill="${col}"/>
        <ellipse cx="-8" cy="-18" rx="16" ry="11" fill="#000000" opacity="0.12"/>
        <g id="${P}-b${i}-head" transform="translate(0 0) scale(1)"><g id="${P}-b${i}-chirp">
          <circle cx="14" cy="-44" r="16" fill="${col}"/>
          <path d="M28 -46 L40 -42 L28 -38 Z" fill="#ffb347"/>
          <circle id="${P}-b${i}-eye" cx="19" cy="-48" r="3.4" fill="#1d1640"/>
          <path id="${P}-b${i}-shut" d="M14 -47 Q 19 -43 24 -47" stroke="#1d1640" stroke-width="2.4" fill="none" opacity="0"/>
        </g></g>
      </g></g>`;
    return {
      defs: a.defs + lumiDefs(P + "-lumi"),
      body: `${a.body}<g id="${P}-stars"></g>
        <path d="M0 860 Q 500 760 960 790 T 1920 830 L1920 1080 L0 1080 Z" fill="#1d7a6a"/>
        <path d="M0 920 Q 600 860 1100 880 T 1920 900 L1920 1080 L0 1080 Z" fill="#228a78"/>
        <g transform="translate(1300 820)">
          <path d="M-50 0 Q -30 -200 -20 -380 L 20 -380 Q 30 -200 60 0 Z" fill="#6b4a3a"/>
          <path d="M-10 -300 Q -160 -320 -330 -300 L -330 -284 Q -160 -296 -6 -276 Z" fill="#6b4a3a"/>
          <g id="${P}-crownsway" transform="rotate(0 0 -380)"><g id="${P}-crown" transform="translate(0 -380) scale(1 1) translate(0 380)">
            <circle cx="0" cy="-470" r="180" fill="#2a6e50"/>
            <circle cx="-150" cy="-420" r="130" fill="#2f7d5b"/>
            <circle cx="150" cy="-410" r="140" fill="#2f7d5b"/>
            <circle cx="-40" cy="-540" r="130" fill="#3a9468"/>
            <circle cx="90" cy="-520" r="110" fill="#3a9468"/>
          </g></g>
        </g>
        ${bird(0, 1000, "#7fd3ff")}${bird(1, 1080, "#ffb36b")}${bird(2, 1160, "#c99bff")}
        ${pip(P + "-pip", 520, 900, 0.9, { slippers: true })}
        ${lumi(P + "-lumi", 660, 560, 1.0)}`,
      js: `
        var P = "${P}", p = P + "-pip", L = P + "-lumi";
        twinkle(makeStars("#" + P + "-stars", 120, 720, 2.2), 0, DUR, 1.2, 2.8);
        fades(P);
        initPip(p, 0.3); breathe(p, 0, DUR, 1.9); sway(p, 0, DUR); lumiLife(L, 0, DUR);
        tl.fromTo("#" + P + "-crownsway", { attr: { transform: "rotate(-1.2 0 -380)" } }, { attr: { transform: "rotate(1.2 0 -380)" }, duration: 2.6, ease: "sine.inOut", yoyo: true, repeat: cycles(c("l4") + 0.5, 2.6) }, 0);
        tl.to("#" + P + "-crownsway", { attr: { transform: "rotate(0 0 -380)" }, duration: 1.5, ease: "sine.inOut" }, c("l4") + 0.6);
        // tree yawns
        tl.to("#" + P + "-crown", { attr: { transform: "translate(0 -380) scale(1.04 1.07) translate(0 380)" }, duration: 2, ease: "sine.inOut" }, c("l4") + 0.8);
        tl.to("#" + P + "-crown", { attr: { transform: "translate(0 -380) scale(1 1) translate(0 380)" }, duration: 2.4, ease: "sine.inOut" }, c("l4") + 2.9);
        for (var i = 0; i < 3; i++) {
          var dl = 0.6 + i * 0.2, nC = Math.floor((c("l5") - 0.3 * i) / (0.18 + dl)); if (nC % 2 === 0) nC -= 1;
          tl.fromTo("#" + P + "-b" + i + "-chirp", { y: 0 }, { y: -5, duration: 0.18, ease: "sine.inOut", yoyo: true, repeat: Math.max(1, nC), repeatDelay: dl }, 0.3 * i);
          var tt = c("l" + (6 + i)) + 0.1;
          tl.to("#" + P + "-b" + i + "-head", { attr: { transform: "translate(-8 22) scale(0.8)" }, duration: 1, ease: "sine.inOut" }, tt);
          tl.to("#" + P + "-b" + i + "-eye", { opacity: 0, duration: 0.3 }, tt + 0.5);
          tl.to("#" + P + "-b" + i + "-shut", { opacity: 1, duration: 0.3 }, tt + 0.5);
        }
        walk(p, 0.5, c("l1") + 3, 120, 0, 0.7);
        look(p, c("l1") + 3, 8, -10, 1); face(p, c("l1") + 3, 4, -8, 1.2);
        arm(p, "R", c("l3"), -110, 0.8); arm(p, "R", e("l3") + 0.8, 0, 1);
        lumiTo(L, c("l2"), 200, -120, 3);
        lumiTo(L, c("l6"), 120, -80, 4);
        setLids(p, e("l9") + 0.4, 0.5, 1.5);
      `,
    };
  },

  // 6. The clouds
  s6(P) {
    const a = sky(P, ["#120f40", "#211c5e", "#352d6c"]);
    const cl = [
      [300, 220, 1.0],
      [800, 160, 0.8],
      [1250, 260, 1.1],
      [1650, 150, 0.75],
      [1000, 380, 0.9],
    ];
    const cloud = (i, x, y, s) => `
      <g transform="translate(${x} ${y}) scale(${s})"><g id="${P}-c${i}">
        <ellipse cx="0" cy="0" rx="150" ry="40" fill="#e9e4ff" opacity="0.92"/>
        <circle cx="-60" cy="-20" r="55" fill="#f2eeff"/><circle cx="10" cy="-45" r="70" fill="#f6f3ff"/><circle cx="80" cy="-15" r="50" fill="#efeaff"/>
        <ellipse cx="0" cy="12" rx="140" ry="22" fill="#d6cff5"/>
        <g id="${P}-c${i}-z" opacity="0"><path d="M-40 -10 Q -30 0 -20 -10" stroke="#8a80c0" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M20 -10 Q 30 0 40 -10" stroke="#8a80c0" stroke-width="5" fill="none" stroke-linecap="round"/></g>
        <text id="${P}-n${i}" x="0" y="-130" text-anchor="middle" font-family="Nunito, sans-serif" font-weight="800" font-size="64" fill="#fff6e0" opacity="0">${i + 1}</text>
      </g></g>`;
    return {
      defs: a.defs + lumiDefs(P + "-lumi"),
      body: `${a.body}<g id="${P}-stars"></g>
        ${cl.map(([x, y, s], i) => cloud(i, x, y, s)).join("")}
        <path d="M0 860 Q 260 780 560 830 T 1160 820 T 1920 840 L1920 1080 L0 1080 Z" fill="#1b6e60"/>
        <path d="M0 930 Q 500 880 980 905 T 1920 910 L1920 1080 L0 1080 Z" fill="#1f8070"/>
        <g id="${P}-front"></g>
        ${pip(P + "-pip", 330, 930, 0.85, { slippers: true })}
        ${lumi(P + "-lumi", 470, 640, 0.95)}`,
      js: `
        var P = "${P}", p = P + "-pip", L = P + "-lumi";
        twinkle(makeStars("#" + P + "-stars", 110, 760, 2.2), 0, DUR, 1.3, 3);
        fades(P);
        initPip(p, 0.35); breathe(p, 0, DUR, 2); sway(p, 0, DUR); lumiLife(L, 0, DUR);
        look(p, 0, 6, -12, 0.1); face(p, 0, 3, -8, 0.1);
        var settle = c("l8") + 2.4;
        var land = [[110, 610], [640, 600], [1050, 640], [1450, 610], [1780, 640]];
        var orig = [[300, 220, 1.0], [800, 160, 0.8], [1250, 260, 1.1], [1650, 150, 0.75], [1000, 380, 0.9]];
        for (var i = 0; i < 5; i++) {
          tl.fromTo("#" + P + "-c" + i, { x: -40 }, { x: 40, duration: settle - 1.6, ease: "none" }, 0);
          var t = c("l" + (3 + i));
          tl.to("#" + P + "-n" + i, { opacity: 0.9, duration: 0.6, ease: "sine.out" }, t);
          tl.fromTo("#" + P + "-c" + i, { scale: 1, transformOrigin: "50% 50%" }, { scale: 1.08, duration: 0.6, ease: "sine.inOut", yoyo: true, repeat: 1 }, t);
          tl.to("#" + P + "-n" + i, { opacity: 0, duration: 1.2 }, c("l8"));
          var s = orig[i][2];
          tl.to("#" + P + "-c" + i, { x: (land[i][0] - orig[i][0]) / s, y: (land[i][1] + 160 - orig[i][1]) / s, duration: 7 + i * 0.6, ease: "sine.inOut" }, settle - 1.5 + i * 0.4);
          tl.to("#" + P + "-c" + i + "-z", { opacity: 1, duration: 1.2 }, settle + 6 + i * 0.5);
        }
        look(p, c("l3"), -6, -12, 0.6); look(p, c("l4"), 0, -14, 0.6); look(p, c("l5"), 8, -12, 0.6); look(p, c("l6"), 12, -14, 0.6); look(p, c("l7"), 6, -9, 0.6);
        look(p, settle + 2, 4, -4, 2); face(p, settle + 2, 0, 0, 2);
        setLids(p, settle + 3, 0.6, 1.8);
        lumiTo(L, c("l2"), 40, -40, 3);
      `,
    };
  },

  // 7. The stars and the Moon
  s7(P) {
    const a = sky(P, ["#0f0c38", "#1b1852", "#2b2660"]);
    return {
      defs:
        a.defs +
        lumiDefs(P + "-lumi") +
        `<radialGradient id="${P}-moong" cx="0.5" cy="0.5" r="0.5"><stop offset="0.45" stop-color="#dfe6ff" stop-opacity="0.35"/><stop offset="1" stop-color="#dfe6ff" stop-opacity="0"/></radialGradient>`,
      body: `${a.body}<g id="${P}-stars"></g>
        <g transform="translate(1380 330)"><g id="${P}-moon">
          <circle id="${P}-moonglow" r="360" fill="url(#${P}-moong)"/>
          <circle r="175" fill="#dfe3f2"/><circle cx="-14" cy="-12" r="162" fill="#eef1fb"/>
          <circle cx="-70" cy="-90" r="26" fill="#d9ddef"/><circle cx="90" cy="70" r="34" fill="#d9ddef"/><circle cx="60" cy="-110" r="14" fill="#d9ddef"/>
          <path d="M-74 -10 Q -52 14 -30 -10" stroke="#4a4670" stroke-width="7" fill="none" stroke-linecap="round"/>
          <path d="M30 -10 Q 52 14 74 -10" stroke="#4a4670" stroke-width="7" fill="none" stroke-linecap="round"/>
          <ellipse cx="-90" cy="30" rx="22" ry="12" fill="#ffadc0" opacity="0.6"/><ellipse cx="90" cy="30" rx="22" ry="12" fill="#ffadc0" opacity="0.6"/>
          <path id="${P}-moonmouth" d="M-30 46 Q 0 72 30 46" stroke="#4a4670" stroke-width="7" fill="none" stroke-linecap="round"/>
        </g></g>
        <path d="M0 880 Q 400 800 900 840 T 1920 850 L1920 1080 L0 1080 Z" fill="#185f55"/>
        <path d="M0 940 Q 600 900 1100 915 T 1920 920 L1920 1080 L0 1080 Z" fill="#1b7064"/>
        ${pip(P + "-pip", 560, 935, 0.95, { slippers: true })}
        ${lumi(P + "-lumi", 720, 620, 0.95)}`,
      js: `
        var P = "${P}", p = P + "-pip", L = P + "-lumi";
        var stars = makeStars("#" + P + "-stars", 230, 840, 2.8);
        var slow = c("l7");
        twinkle(stars, 0, slow, 0.7, 1.6);
        twinkle(stars, slow + 1.8, DUR, 2.6, 4.2);
        tl.to("#" + P + "-stars", { opacity: 0.7, duration: 6, ease: "sine.inOut" }, slow);
        fades(P);
        initPip(p, 0.4); breathe(p, 0, DUR, 2.1); sway(p, 0, DUR); lumiLife(L, 0, DUR);
        // the Moon rises gently on line 2
        tl.set("#" + P + "-moon", { y: 520, opacity: 0 }, 0);
        tl.to("#" + P + "-moon", { y: 0, opacity: 1, duration: 4, ease: "sine.out" }, c("l2") - 0.6);
        look(p, c("l1") + 0.4, 6, -12, 0.8); face(p, c("l1") + 0.4, 3, -9, 1.2);
        look(p, c("l2") + 1, 12, -12, 1.2);
        // big yawn
        arm(p, "R", c("l3") + 0.6, -140, 0.9); arm(p, "L", c("l3") + 0.7, 140, 0.9);
        mouthO(p, c("l3") + 0.6, 1.7, 0.7); setLids(p, c("l3") + 0.6, 0.8, 0.6);
        arm(p, "R", c("l3") + 2.6, 0, 0.9); arm(p, "L", c("l3") + 2.7, 0, 0.9);
        mouthO(p, c("l3") + 2.6, 0, 0.6); setLids(p, c("l3") + 2.7, 0.45, 0.7);
        // the Moon speaks: a gentle bob and a brighter glow
        tl.to("#" + P + "-moon", { y: -10, duration: 1.2, ease: "sine.inOut", yoyo: true, repeat: cycles(e("l5") - c("l4"), 1.2) }, c("l4"));
        tl.to("#" + P + "-moonglow", { opacity: 0.6, duration: 1.5, ease: "sine.inOut", yoyo: true, repeat: cycles(e("l5") - c("l4"), 1.5) }, c("l4"));
        tl.to("#" + P + "-moonmouth", { attr: { d: "M-36 44 Q 0 86 36 44" }, duration: 1, ease: "sine.inOut" }, c("l5"));
        setLids(p, c("l5") + 1, 0.6, 1.2);
        arm(p, "R", c("l6"), -115, 0.8); arm(p, "R", e("l6") + 1, 0, 1);
        setLids(p, c("l7") + 1, 0.7, 2);
      `,
    };
  },

  // 8. The way home
  s8(P) {
    const a = sky(P, ["#0d0b30", "#171548", "#242056"]);
    // stations along a long strip (world x)
    const room = bedroom(P + "r", `${pip(P + "-bpip", 760, 900, 1, { noShadow: true })}`, 0.25);
    return {
      defs: a.defs + lumiDefs(P + "-lumi") + lumiDefs(P + "-blumi") + room.defs,
      body: `
        <g id="${P}-outside">
          ${a.body}<g id="${P}-stars"></g>
          <g id="${P}-world">
            <path d="M-200 860 Q 400 800 1000 840 T 2200 830 T 3400 850 T 4600 830 T 5800 850 T 7400 840 L7400 1080 L-200 1080 Z" fill="#164f48"/>
            <!-- sleeping clouds on the hills -->
            <g transform="translate(1500 800)">${[0, 260, 520].map((x) => `<g transform="translate(${x} ${x % 2 ? -10 : 0})"><ellipse rx="140" ry="40" fill="#cfc8ef"/><circle cx="-50" cy="-24" r="50" fill="#d9d3f5"/><circle cx="20" cy="-40" r="60" fill="#ddd8f7"/><path d="M-30 -10 Q -20 0 -10 -10 M20 -10 Q 30 0 40 -10" stroke="#7d74b0" stroke-width="5" fill="none" stroke-linecap="round"/></g>`).join("")}</g>
            <!-- sleeping tree and birds -->
            <g transform="translate(2900 840)">
              <path d="M-40 0 Q -24 -160 -16 -300 L 16 -300 Q 24 -160 48 0 Z" fill="#5a3e32"/>
              <circle cx="0" cy="-380" r="150" fill="#235a43"/><circle cx="-120" cy="-330" r="105" fill="#27664b"/><circle cx="120" cy="-330" r="115" fill="#27664b"/>
              <path d="M-10 -240 L -230 -240" stroke="#5a3e32" stroke-width="16"/>
              ${[-200, -150, -100].map((x, i) => `<g transform="translate(${x} -252)"><ellipse rx="22" ry="18" fill="${["#6fb8dd", "#dd9b5e", "#ad86dd"][i]}"/><circle cx="4" cy="-8" r="11" fill="${["#6fb8dd", "#dd9b5e", "#ad86dd"][i]}"/><path d="M2 -9 Q 6 -6 10 -9" stroke="#1d1640" stroke-width="2" fill="none"/></g>`).join("")}
            </g>
            <!-- the smooth sea -->
            <g transform="translate(3900 860)"><path d="M0 0 Q 500 -20 1000 0 L 1000 220 L0 220 Z" fill="#203a7a"/><rect x="380" y="30" width="200" height="6" rx="3" fill="#dbe6ff" opacity="0.5"/><rect x="330" y="70" width="300" height="6" rx="3" fill="#dbe6ff" opacity="0.4"/></g>
            <!-- closed flowers -->
            <g transform="translate(5500 850)">${[
              [0, 260, "#5f8fdb"],
              [120, 310, "#d97aa9"],
              [240, 280, "#d9b84f"],
            ]
              .map(([x, h, col]) => `<path d="M${x} 0 Q ${x + 10} ${-h / 2} ${x} ${-h}" stroke="#25804a" stroke-width="9" fill="none"/><ellipse cx="${x}" cy="${-h - 20}" rx="24" ry="44" fill="${col}"/><ellipse cx="${x - 10}" cy="${-h - 14}" rx="16" ry="36" fill="${col}" opacity="0.8"/>`)
              .join("")}</g>
            <!-- home -->
            <g transform="translate(6700 850) scale(1.2)">
              <path d="M-80 4 Q -95 -150 0 -230 Q 95 -150 80 4 Z" fill="#a8683e"/>
              <circle cx="0" cy="-120" r="34" fill="#4a2f20"/><circle cx="0" cy="-120" r="26" fill="#ffd98a" opacity="0.8"/>
              <path d="M-26 4 L-26 -40 Q 0 -66 26 -40 L26 4 Z" fill="#6a3e26"/>
            </g>
          </g>
          ${pip(P + "-pip", 760, 905, 0.85, { slippers: true })}
          ${lumi(P + "-lumi", 880, 600, 0.95)}
        </g>
        <g id="${P}-inside" opacity="0">${room.body}${lumi(P + "-blumi", 1240, 690, 1.0)}</g>`,
      js: `
        var P = "${P}", p = P + "-pip", bp = P + "-bpip", L = P + "-lumi", BL = P + "-blumi";
        twinkle(makeStars("#" + P + "-stars", 120, 760, 2.2), 0, DUR, 1.5, 3.2);
        fades(P);
        initPip(p, 0.55); breathe(p, 0, DUR, 2.2); sway(p, 0, DUR); lumiLife(L, 0, DUR);
        look(p, 0, 6, 2, 0.1);
        // walk home: the world slides past Pip
        var home = c("l7") - 0.8;
        walk(p, c("l2"), home, 0, 0, 0.9);
        var stops = [[c("l2"), 0], [c("l3") + 1, -860], [c("l4") + 1, -2000], [c("l5") + 1, -3500], [c("l6") + 1, -4720], [home, -5800]];
        for (var k = 1; k < stops.length; k++) {
          tl.fromTo("#" + P + "-world", { x: stops[k - 1][1] }, { x: stops[k][1], duration: stops[k][0] - stops[k - 1][0], ease: k === 1 ? "sine.in" : (k === stops.length - 1 ? "sine.out" : "none"), immediateRender: false }, stops[k - 1][0]);
        }
        setLids(p, c("l1") + 1, 0.65, 1.5);
        // inside: into bed
        tl.to("#" + P + "-inside", { opacity: 1, duration: 1.6, ease: "sine.inOut" }, home);
        initPip(bp, 0.6); breathe(bp, 0, DUR, 2.4); sway(bp, 0, DUR); lumiLife(BL, 0, DUR);
        tl.set("#" + P + "r-blanket", { y: 70 }, 0);
        tl.to("#" + P + "r-blanket", { y: 0, duration: 2.4, ease: "sine.inOut" }, c("l7") + 1);
        look(bp, 0, 9, -6, 0.1);
        setLids(bp, c("l8"), 0.7, 1);
        tl.to("#" + BL + "-pos", { rotation: 6, transformOrigin: "50% 50%", duration: 0.8, ease: "sine.inOut", yoyo: true, repeat: 1 }, c("l9") + 0.3);
        // Lumi dims like a tiny candle
        tl.to("#" + BL + "-glow", { opacity: 0.25, attr: { r: 60 }, duration: e("l10") - c("l10") + 2, ease: "sine.inOut" }, c("l10"));
        tl.to("#" + BL + "-tail", { attr: { fill: "#b8954a" }, duration: e("l10") - c("l10") + 2, ease: "sine.inOut" }, c("l10"));
        setLids(bp, c("l10") + 1, 0.85, 2);
      `,
    };
  },

  // 9. Sleep
  s9(P) {
    const room = bedroom(P, `${pip(P + "-pip", 760, 900, 1, { noShadow: true })}`, 0.4);
    const a = sky(P + "o", ["#07061e", "#0d0b2c", "#161340"]);
    return {
      defs: room.defs + lumiDefs(P + "-lumi") + a.defs + `<radialGradient id="${P}-mglow" cx="0.5" cy="0.5" r="0.5"><stop offset="0.3" stop-color="#dfe6ff" stop-opacity="0.3"/><stop offset="1" stop-color="#dfe6ff" stop-opacity="0"/></radialGradient>`,
      body: `
        <g id="${P}-in">${room.body}${lumi(P + "-lumi", 1240, 690, 1.0)}</g>
        <g id="${P}-out" opacity="0">${a.body}<g id="${P}-stars"></g>
          <g id="${P}-ocam" transform="${camAttr(960, 640, 1.6)}">${tinyPlanet(P + "o", 960, 1250, 560, ["#14574d", "#186a5d"])}</g>
          <circle cx="1560" cy="230" r="260" fill="url(#${P}-mglow)"/><circle cx="1560" cy="230" r="90" fill="#eef1fb"/>
        </g>
        <rect id="${P}-dark" width="${W}" height="${H}" fill="#000" opacity="0"/>`,
      js: `
        var P = "${P}", p = P + "-pip", L = P + "-lumi";
        twinkle(makeStars("#" + P + "-stars", 160, 1000, 2.2), 0, DUR, 2.5, 4.5);
        tl.fromTo("#" + P + "-fade", { opacity: 1 }, { opacity: 0, duration: 1.8, ease: "sine.out" }, 0);
        initPip(p, 0.8); sway(p, 0, DUR); lumiLife(L, 0, DUR);
        look(p, 0, 9, -6, 0.1);
        tl.set("#" + L + "-glow", { attr: { r: 60 } }, 0);
        tl.set("#" + L + "-tail", { attr: { fill: "#b8954a" } }, 0);
        // slow sleepy breathing: the blanket rises and falls
        tl.fromTo("#" + P + "-blanket", { y: 0 }, { y: -7, duration: 2.4, ease: "sine.inOut", yoyo: true, repeat: cycles(DUR, 2.4) }, 0);
        tl.fromTo("#" + p + "-breath", { scaleY: 1, transformOrigin: "50% 100%" }, { scaleY: 1.03, duration: 2.4, ease: "sine.inOut", yoyo: true, repeat: cycles(DUR, 2.4) }, 0);
        setLids(p, c("l2") + 0.4, 1, 2.5);
        tl.to("#" + p + "-lashL", { opacity: 1, duration: 1 }, c("l2") + 2.2);
        tl.to("#" + p + "-lashR", { opacity: 1, duration: 1 }, c("l2") + 2.2);
        tl.to("#" + L + "-glow", { opacity: 0.15, duration: 6 }, c("l3"));
        // out of the window: the whole little planet asleep
        var out = c("l6") - 0.5;
        tl.to("#" + P + "-out", { opacity: 1, duration: 2.5, ease: "sine.inOut" }, out);
        tl.to("#" + P + "-ocam", { attr: { transform: "${camAttr(960, 560, 1)}" }, duration: DUR - out - 2, ease: "sine.inOut" }, out);
        tl.to("#" + P + "o-housewin", { attr: { fill: "#5a3a26" }, duration: 3, ease: "sine.inOut" }, c("l8"));
        // a long, slow fade to black
        tl.to("#" + P + "-dark", { opacity: 1, duration: DUR - c("l9") - 1.5, ease: "sine.inOut" }, c("l9"));
      `,
    };
  },
};

// ---------------------------------------------------------------- write files
story.scenes.forEach((s, i) => {
  const P = s.id;
  const sc = SCENES[s.id](P);
  const html = `<template>
  <style>
    #root { position: absolute; inset: 0; overflow: hidden; background: #000; }
    #${P}-svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  </style>
  <div id="root" data-composition-id="${P}" data-start="0" data-duration="${s.dur}" data-width="${W}" data-height="${H}">
    <!-- Scene ${i + 1}: ${s.name}. Generated by tools/build.mjs from story.json. -->
    <svg id="${P}-svg" class="clip" data-start="0" data-duration="${s.dur}" data-layout-allow-overflow viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
      <defs>${sc.defs}</defs>
      ${sc.body}
      <rect id="${P}-fade" width="${W}" height="${H}" fill="#000"/>
    </svg>
  </div>
  <script>
    (function () {
      var CUES = ${JSON.stringify(s.cues)};
      var DUR = ${s.dur};
      var SEED = ${1000 + i * 77};
      ${HELPERS}
      ${sc.js}
      window.__timelines = window.__timelines || {};
      window.__timelines["${P}"] = tl;
    })();
  </script>
</template>
`;
  writeFileSync(`compositions/${P}.html`, html);
});

const hosts = story.scenes
  .map(
    (s, i) => `      <!-- ${i + 1}. ${s.name} -->
      <div id="${s.id}" data-composition-id="${s.id}" data-composition-src="compositions/${s.id}.html" data-start="${s.start}" data-duration="${s.dur}" data-track-index="0" data-track-kind="graphics" data-width="${W}" data-height="${H}"></div>`,
  )
  .join("\n");

const voices = story.scenes
  .flatMap((s) =>
    s.lines.map(
      (l) =>
        `      <audio id="v-${s.id}-${l.id}" class="clip" src="${l.file}" data-start="${r2(s.start + l.local)}" data-duration="${r2(l.d - 0.06)}" data-track-index="1" data-volume="1.3"></audio>`,
    ),
  )
  .join("\n");

const s4 = story.scenes.find((s) => s.id === "s4");
const wavesStart = r2(s4.start + 0.5);
const wavesDur = r2(Math.min(63, s4.cues.l12.e + 3));

const index = `<!doctype html>
<html lang="en" data-resolution="landscape">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${W}, height=${H}" />
    <title>${story.title}</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: #000; }
    </style>
  </head>
  <body>
    <!-- Generated by tools/build.mjs from story.json: edit those and re-run, or edit here directly. -->
    <div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="${W}" data-height="${H}">
${hosts}

      <!-- Narration (Kokoro voice ${story.voice}, one clip per line) -->
${voices}

      <!-- Lullaby (MusicGen, generated locally) -->
      <audio id="music" class="clip" src="assets/bgm/lullaby.mp3" data-start="0" data-duration="${TOTAL}" data-track-index="2" data-volume="0.55"></audio>

      <!-- Soft waves under the sea scene -->
      <audio id="sfx-waves" class="clip" src="assets/sfx/waves.mp3" data-start="${wavesStart}" data-duration="${wavesDur}" data-track-index="3" data-volume="0.5" data-fade-in="3" data-fade-out="6"></audio>
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`;
writeFileSync("index.html", index);
writeFileSync("timing.json", JSON.stringify({ total: TOTAL, pauseUnit: r2(u), scenes: story.scenes.map((s) => ({ id: s.id, name: s.name, start: s.start, dur: s.dur, cues: s.cues })) }, null, 2));
console.log(story.scenes.map((s) => `${s.id} ${s.start}s +${s.dur}s`).join("\n"));
