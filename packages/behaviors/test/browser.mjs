// Does the Button behavior model match a real browser? Real mouse and keyboard input (Playwright) drives a
// native <button>. A test-only harness turns DOM events into Ghost inputs for the generated runtime.
// After every step: machine interaction states vs :hover, :active, :focus-visible, and press emits vs click events.
// Random sequences with a fixed seed, plus scripted ones. Chrome path: CHROME_PATH, default /usr/sbin/google-chrome-stable.
import { chromium } from "playwright-core";
import { readFileSync, existsSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { readJson, specFor, defaultsOf, BEHAVIORS } from "../scripts/spec.mjs";

const src = readJson(`${BEHAVIORS}/button.behavior.json`);
const spec = specFor("button");
const compiled = {
  component: "button",
  defaults: defaultsOf(spec),
  regions: src.regions,
  emits: src.emits,
  exposes: src.exposes,
};
const runtime = stripTypeScriptTypes(
  readFileSync(new URL("../scripts/runtime.ts", import.meta.url), "utf8"),
).replace(/^export /gm, "");

const html = `<!doctype html><html><body style="margin:0;font:14px sans-serif">
<div style="padding:40px;display:flex;gap:40px;align-items:center">
  <button id="before">before</button>
  <button id="target" style="width:160px;height:48px">target</button>
  <button id="after">after</button>
</div>
<div id="empty" style="height:300px"></div>
<script>
${runtime}
const b = ${JSON.stringify(compiled)};
const btn = document.getElementById('target');
let state = initialState(b), options = {}, emits = 0, clicks = 0, modality = 'pointer';
const send = (input) => { const r = transition(b, state, input, options); state = r.state; emits += r.emits.filter((e) => e.name === 'press').length; };
const key = (k) => (k === ' ' ? 'Space' : ['Enter', 'Escape', 'Tab'].includes(k) ? k : 'Other');
document.addEventListener('keydown', () => (modality = 'keyboard'), true);
document.addEventListener('pointerdown', () => (modality = 'pointer'), true);
btn.addEventListener('pointerenter', (e) => e.pointerType !== 'touch' && send({ type: 'POINTER_ENTER', pointer: e.pointerType }));
btn.addEventListener('pointerleave', () => send({ type: 'POINTER_LEAVE' }));
btn.addEventListener('pointerdown', (e) => e.button === 0 && send({ type: 'PRESS_START', pointer: e.pointerType }));
document.addEventListener('pointerup', (e) => send({ type: 'PRESS_END', inside: btn.contains(e.target) }));
btn.addEventListener('pointercancel', () => send({ type: 'PRESS_CANCEL' }));
btn.addEventListener('keydown', (e) => send({ type: 'KEY_DOWN', key: key(e.key) }));
btn.addEventListener('keyup', (e) => send({ type: 'KEY_UP', key: key(e.key) }));
btn.addEventListener('focus', () => send({ type: 'FOCUS', modality }));
btn.addEventListener('blur', () => send({ type: 'BLUR' }));
btn.addEventListener('click', () => clicks++);
window.snapshot = () => ({
  machine: interactionStates(b, state).sort(),
  dom: [btn.matches(':hover') && 'hover', btn.matches(':active') && 'pressed', btn.matches(':focus-visible') && 'focus-visible'].filter(Boolean).sort(),
  emits, clicks, state,
});
window.setOptions = (o) => (options = o);
</script></body></html>`;

// ---------- actions ----------
const center = async (page, sel) => {
  const r = await page.locator(sel).boundingBox();
  return [r.x + r.width / 2, r.y + r.height / 2];
};
const ACTIONS = {
  moveIn: { ok: () => true, run: async (p) => p.mouse.move(...(await center(p, "#target"))) },
  moveOut: { ok: () => true, run: async (p) => p.mouse.move(...(await center(p, "#empty"))) },
  mouseDown: {
    ok: (s) => !s.mouse && !s.space,
    run: async (p, s) => ((s.mouse = true), p.mouse.down()),
  },
  mouseUp: { ok: (s) => s.mouse, run: async (p, s) => ((s.mouse = false), p.mouse.up()) },
  tab: { ok: (s) => !s.mouse && !s.space, run: async (p) => p.keyboard.press("Tab") },
  shiftTab: { ok: (s) => !s.mouse && !s.space, run: async (p) => p.keyboard.press("Shift+Tab") },
  enter: { ok: (s) => !s.mouse && !s.space, run: async (p) => p.keyboard.press("Enter") },
  spaceDown: {
    ok: (s) => !s.mouse && !s.space,
    run: async (p, s) => ((s.space = true), p.keyboard.down("Space")),
  },
  spaceUp: { ok: (s) => s.space, run: async (p, s) => ((s.space = false), p.keyboard.up("Space")) },
  otherKey: { ok: (s) => !s.mouse && !s.space, run: async (p) => p.keyboard.press("a") },
};
const SCRIPTED = {
  "mouse click": ["moveIn", "mouseDown", "mouseUp"],
  "mouse click then key": ["moveIn", "mouseDown", "mouseUp", "otherKey"],
  "press, drag out, release": ["moveIn", "mouseDown", "moveOut", "mouseUp"],
  "tab then enter": ["tab", "tab", "enter"],
  "tab then space": ["tab", "tab", "spaceDown", "spaceUp"],
  "keyboard focus then mouse click": ["tab", "tab", "moveIn", "mouseDown", "mouseUp"],
  "mouse focus then tab away and back": [
    "moveIn",
    "mouseDown",
    "mouseUp",
    "moveOut",
    "tab",
    "shiftTab",
  ],
};

let seed = 20261207;
const rand = (n) => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff), seed % n);
const randomSeq = (len) => {
  const s = { mouse: false, space: false },
    seq = [];
  while (seq.length < len) {
    const names = Object.keys(ACTIONS).filter((a) => ACTIONS[a].ok(s));
    const a = names[rand(names.length)];
    seq.push(a);
    if (a === "mouseDown") s.mouse = true;
    if (a === "mouseUp") s.mouse = false;
    if (a === "spaceDown") s.space = true;
    if (a === "spaceUp") s.space = false;
  }
  if (s.space) seq.push("spaceUp");
  if (s.mouse) seq.push("mouseUp");
  return seq;
};

const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    (existsSync("/usr/sbin/google-chrome-stable") ? "/usr/sbin/google-chrome-stable" : undefined),
});
const mismatches = [];
let steps = 0;

async function runSeq(name, seq, options = {}) {
  const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
  await page.setContent(html);
  await page.evaluate((o) => window.setOptions(o), options);
  await page.mouse.move(5, 480);
  const s = { mouse: false, space: false };
  for (let i = 0; i < seq.length; i++) {
    await ACTIONS[seq[i]].run(page, s);
    const snap = await page.evaluate(() => window.snapshot());
    steps++;
    const enabled = !options.isDisabled && !options.isPending;
    const pressOk = enabled ? snap.emits === snap.clicks : snap.emits === 0;
    if (JSON.stringify(snap.machine) !== JSON.stringify(snap.dom) || !pressOk) {
      mismatches.push(
        `${name} step ${i + 1} (${seq.slice(0, i + 1).join(" > ")}): machine ${JSON.stringify(snap.machine)} dom ${JSON.stringify(snap.dom)}, emits ${snap.emits} clicks ${snap.clicks}`,
      );
      break; // later steps of the same sequence would repeat the same cause
    }
  }
  await page.close();
}

for (const [name, seq] of Object.entries(SCRIPTED)) await runSeq(name, seq);
for (let i = 0; i < 40; i++) await runSeq(`random #${i + 1}`, randomSeq(20));
for (let i = 0; i < 10; i++)
  await runSeq(`random disabled #${i + 1}`, randomSeq(20), { isDisabled: true });
await browser.close();

const seqs = Object.keys(SCRIPTED).length + 50;
console.log(`Browser: ${seqs} sequences, ${steps} steps compared with Chrome`);
if (mismatches.length) {
  console.log(
    mismatches
      .slice(0, 20)
      .map((m) => "FAIL " + m)
      .join("\n"),
  );
  console.log(`${mismatches.length} sequence(s) differ`);
  process.exit(1);
}
console.log("Machine matches the browser on every step");
