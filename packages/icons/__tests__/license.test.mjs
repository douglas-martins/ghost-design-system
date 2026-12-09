import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathFrom, runScript, writeJson } from "../../../__tests__/support/script.mjs";
import { loadLucide, readNotices } from "../scripts/sources.mjs";

const PACKAGE = pathFrom(import.meta.url, "../");
const { isc, mit } = readNotices(loadLucide());

const check = (sources, license) => {
  const icons = Object.fromEntries(
    sources.map((source, i) => [`icon-${i}`, { source, keywords: ["a"] }]),
  );
  writeJson(join(PACKAGE, "icons.json"), { icons });
  writeFileSync(join(PACKAGE, "LICENSE"), license);
  return runScript(() => import("../scripts/license.mjs"), { cwd: PACKAGE });
};
const LIST = "Feather-derived icons shipped: ";

test("the real LICENSE is in step with the manifest", async () => {
  const { code, output } = await runScript(() => import("../scripts/license.mjs"), {
    cwd: PACKAGE,
  });
  expect(output).toMatch(/^LICENSE has the notices for \d+ Feather-derived icon\(s\)$/);
  expect(code).toBe(0);
});

test("icons with no Feather ancestry need the ISC notice and the line, not the MIT notice", async () => {
  const { code, output } = await check(["lucide:house", "custom:mine"], `${isc}\n\n${LIST}none\n`);
  expect(output).toBe("LICENSE has the notices for 0 Feather-derived icon(s)");
  expect(code).toBe(0);
});

test("a Feather-derived icon needs the MIT notice and its place in the list, sorted", async () => {
  const { code, output } = await check(
    ["lucide:plus", "lucide:check", "lucide:house"],
    `${isc}\n\n${LIST}check, plus\n\n${mit}\n`,
  );
  expect(output).toBe("LICENSE has the notices for 2 Feather-derived icon(s)");
  expect(code).toBe(0);
});

test("an icon renamed since Feather listed it counts", async () => {
  const { code, output } = await check(
    ["lucide:circle-x"],
    `${isc}\n\n${LIST}circle-x\n\n${mit}\n`,
  );
  expect(output).toContain("1 Feather-derived");
  expect(code).toBe(0);
});

test("the ISC notice is required", async () => {
  const { code, output } = await check(["lucide:house"], `${LIST}none\n`);
  expect(code).toBe(1);
  expect(output).toBe("LICENSE lacks the Lucide ISC notice: copy it from lucide-static/LICENSE");
});

test("the Feather notice is required once an icon derives from it", async () => {
  const { code, output } = await check(["lucide:check"], `${isc}\n\n${LIST}check\n`);
  expect(code).toBe(1);
  expect(output).toBe(
    "LICENSE lacks the Feather MIT notice, and shipped icons derive from Feather",
  );
});

test("the list must be exact, and the message gives the line", async () => {
  const { code, output } = await check(
    ["lucide:check", "lucide:plus"],
    `${isc}\n\n${LIST}check\n\n${mit}\n`,
  );
  expect(code).toBe(1);
  expect(output).toBe(`LICENSE must have this line: ${LIST}check, plus`);
  const none = await check(["lucide:house"], `${isc}\n`);
  expect(none.output).toBe(`LICENSE must have this line: ${LIST}none`);
});

test("every problem is reported at once", async () => {
  const { output } = await check(["lucide:check"], "nothing");
  expect(output.split("\n")).toHaveLength(3);
});
