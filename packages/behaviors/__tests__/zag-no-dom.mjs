// Does a Zag machine run with no DOM (as on React Native)? Node has no document or window.
// A probe records every read of a DOM global, even reads the library guards with typeof.
const DOM_GLOBALS = [
  "document",
  "window",
  "navigator",
  "HTMLElement",
  "Element",
  "Node",
  "getComputedStyle",
  "requestAnimationFrame",
  "MutationObserver",
  "ShadowRoot",
];
const touched = new Map();
let current = "";
for (const name of DOM_GLOBALS) {
  if (name in globalThis) continue; // Node 21+ has navigator; leave real globals alone
  Object.defineProperty(globalThis, name, {
    configurable: true,
    get() {
      const key = `${current} -> ${name}`;
      touched.set(key, (touched.get(key) ?? 0) + 1);
      return undefined;
    },
  });
}

const { VanillaMachine } = await import("@zag-js/vanilla");
const normalizeProps = (p) => p; // no framework: props stay as plain objects

const cases = {
  toggle: {
    mod: "@zag-js/toggle",
    props: { id: "t1" },
    steps: (api) => [
      ["setPressed(true)", () => api().setPressed(true)],
      ["read pressed", () => api().pressed],
    ],
  },
  checkbox: {
    mod: "@zag-js/checkbox",
    props: { id: "c1" },
    steps: (api) => [
      ["setChecked(true)", () => api().setChecked(true)],
      ["read checked", () => api().checked],
      ["toggleChecked()", () => api().toggleChecked()],
      ["read checked", () => api().checked],
    ],
  },
  dialog: {
    mod: "@zag-js/dialog",
    props: { id: "d1" },
    steps: (api, svc) => [
      ["setOpen(true)", () => api().setOpen(true)],
      ["read open", () => api().open],
      ["ESC via dismissable", () => svc.send({ type: "CLOSE" })],
      ["read open", () => api().open],
    ],
  },
};

const results = {};
const asyncErrors = [];
process.on("uncaughtException", (e) =>
  asyncErrors.push(`${current}: ${e.constructor.name}: ${e.message.split("\n")[0]}`),
);
const settle = () => new Promise((r) => setTimeout(r, 20));
for (const [name, c] of Object.entries(cases)) {
  const log = [];
  const run = async (label, fn) => {
    current = `${name}: ${label}`;
    const before = asyncErrors.length;
    try {
      const v = fn();
      await settle();
      const late = asyncErrors.slice(before);
      log.push(
        late.length
          ? `FAIL  ${label} (later, async): ${late.map((x) => x.split(": ").slice(1).join(": ")).join("; ")}`
          : `ok    ${label}${v !== undefined ? ` = ${JSON.stringify(v)}` : ""}`,
      );
      return !late.length;
    } catch (e) {
      log.push(`FAIL  ${label}: ${e.constructor.name}: ${e.message.split("\n")[0]}`);
      return false;
    }
  };
  let svc, api;
  await run("import", () => void 0);
  const zag = await import(c.mod);
  if (
    await run("new VanillaMachine", () => void (svc = new VanillaMachine(zag.machine, c.props)))
  ) {
    await run("start()", () => svc.start());
    api = () => zag.connect(svc.service, normalizeProps);
    await run("connect()", () => Object.keys(api()).length + " api keys");
    for (const [label, fn] of c.steps(api, svc.service)) await run(label, fn);
    await run("stop()", () => svc.stop());
  }
  results[name] = log;
}

for (const [name, log] of Object.entries(results)) console.log(`\n${name}\n  ${log.join("\n  ")}`);
console.log("\nDOM globals read (guarded or not):");
for (const [k, n] of touched) console.log(`  ${k} x${n}`);
