// The findings report, with a made-up `gh` and a made-up SonarQube Cloud that record what they were asked.
import { pathFrom, runScript } from "./support/script.mjs";

const mocks = vi.hoisted(() => ({ execFileSync: vi.fn() }));
vi.mock("node:child_process", () => ({ execFileSync: mocks.execFileSync }));

const ROOT = pathFrom(import.meta.url, "../");
const KEY = "douglas-martins_ghost-design-system";
const API = "https://sonarcloud.io/api/";

const DEPENDABOT = "/dependabot/alerts?per_page=100";
const SECRETS = "/secret-scanning/alerts?per_page=100&hide_secret=true";
const GENERIC = `${SECRETS}&secret_type=ec_private_key,generic_private_key,http_basic_authentication_header,http_bearer_authentication_header,mongodb_connection_string,mysql_connection_url,openssh_private_key,password,pgp_private_key,postgres_connection_string,rsa_private_key`;
const CODE = "/code-scanning/alerts?per_page=100";
const PRIVATE = "/private-vulnerability-reporting";
const HEAD = "/commits/main";
const BRANCHES = `project_branches/list?project=${KEY}`;
const ISSUES = `issues/search?componentKeys=${KEY}&resolved=false&ps=500&p=`;
const HOTSPOTS = `hotspots/search?projectKey=${KEY}&status=TO_REVIEW&ps=500&p=`;
const GATE = `qualitygates/project_status?projectKey=${KEY}`;

/** What each GitHub path returns (a list or an object) and each Sonar path. An Error is thrown. */
let github;
let sonar;
/** What was asked: the arguments of each `gh` run, and each URL. */
let commands;
let urls;

const answer = (value) => {
  if (value instanceof Error) throw value;
  return value;
};
/** How `gh` fails: the message on stderr, with advice on the lines after it. */
const ghError = (stderr) => Object.assign(new Error("Command failed: gh api"), { stderr });
const page = (key, items, total = items.length) => ({ [key]: items, paging: { total } });

beforeEach(() => {
  commands = [];
  urls = [];
  github = {
    [DEPENDABOT]: [],
    [SECRETS]: [],
    [GENERIC]: [],
    [CODE]: [],
    "": { security_and_analysis: { secret_scanning: { status: "enabled" } } },
    [PRIVATE]: { enabled: true },
    [HEAD]: { sha: "head-sha" },
  };
  sonar = {
    [BRANCHES]: {
      branches: [
        { isMain: false, commit: { sha: "other-sha" }, analysisDate: "other-date" },
        { isMain: true, commit: { sha: "head-sha" }, analysisDate: "main-date" },
      ],
    },
    [`${ISSUES}1`]: page("issues", []),
    [`${HOTSPOTS}1`]: page("hotspots", []),
    [GATE]: { projectStatus: { status: "OK", conditions: [] } },
  };
  mocks.execFileSync.mockImplementation((command, args, options) => {
    expect(command).toBe("gh");
    expect(options).toEqual({
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 67_108_864,
    });
    commands.push(args.join(" "));
    const value = answer(github[args[4].replace("repos/douglas-martins/ghost-design-system", "")]);
    // gh prints one line per item (--jq ".[]"), or the object (--jq "."), and a final newline.
    const lines = args.at(-1) === ".[]" ? value : [value];
    return lines.map((line) => `${JSON.stringify(line)}\n`).join("");
  });
  vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => `timeout ${ms}`);
  vi.stubGlobal("fetch", async (url, options) => {
    expect(options).toEqual({ signal: "timeout 30000" });
    urls.push(url);
    const body = answer(sonar[url.replace(API, "")]);
    if (body.httpError)
      return { ok: false, status: body.httpError, text: async () => "first line\nsecond line" };
    return { ok: true, status: 200, json: async () => body };
  });
});
// The shared setup restores spies and environment variables, not globals.
afterEach(() => {
  vi.unstubAllGlobals();
});

/** Runs the script and returns its report. Nothing but the report may be printed. */
async function read() {
  const { code, output } = await runScript(() => import("../scripts/security-findings.mjs"), {
    cwd: ROOT,
  });
  expect(code).toBe(0);
  return JSON.parse(output);
}

const CURRENT = { commit: "head-sha", date: "main-date", current: true };
const STALE = { commit: "head-sha", date: "main-date", current: false };
const statuses = (report) =>
  Object.fromEntries(Object.entries(report).map(([name, { status }]) => [name, status]));

const dependabotAlert = (number, state, patched) => ({
  number,
  state,
  html_url: `https://example.com/dependabot/${number}`,
  dependency: {
    package: { name: "left-pad", ecosystem: "npm" },
    manifest_path: "pnpm-lock.yaml",
    scope: "development",
    relationship: "transitive",
  },
  security_advisory: {
    ghsa_id: `GHSA-${number}`,
    severity: "high",
    summary: "A summary",
    description: "A long description",
  },
  security_vulnerability: { vulnerable_version_range: "< 2", first_patched_version: patched },
});
const codeAlert = (number, state, rule) => ({
  number,
  state,
  html_url: `https://example.com/code/${number}`,
  rule: { id: "js/rule", severity: "warning", ...rule },
  tool: { name: "CodeQL" },
  most_recent_instance: { location: { path: "scripts/a.mjs", start_line: 3 } },
});
const secretAlert = (number, state) => ({
  number,
  state,
  secret_type: "some_token",
  secret: "THE-SECRET-VALUE",
  html_url: "https://example.com/THE-SECRET-VALUE",
  first_location_detected: { path: "THE-SECRET-VALUE" },
});

test("nothing open anywhere is clean, with only GET requests to fixed addresses", async () => {
  expect(await read()).toEqual({
    dependabot: { status: "clean", closed: 0, items: [] },
    secretScanning: { status: "clean", closed: 0, items: [] },
    codeScanning: { status: "clean", closed: 0, items: [] },
    securitySettings: { status: "clean", items: [] },
    privateReporting: { status: "clean", items: [] },
    sonarIssues: { status: "clean", analysis: CURRENT, items: [] },
    sonarHotspots: { status: "clean", analysis: CURRENT, items: [] },
    sonarQualityGate: { status: "clean", analysis: CURRENT, items: [] },
  });
  const get = (path, jq) =>
    `api --method GET --paginate repos/douglas-martins/ghost-design-system${path} --jq ${jq}`;
  expect(commands).toEqual([
    get(DEPENDABOT, ".[]"),
    get(SECRETS, ".[]"),
    get(GENERIC, ".[]"),
    get(CODE, ".[]"),
    get("", "."),
    get(PRIVATE, "."),
    get(HEAD, "."),
  ]);
  // The analysis is read once for the three Sonar sources.
  expect(urls).toEqual([BRANCHES, `${ISSUES}1`, `${HOTSPOTS}1`, GATE].map((path) => API + path));
});

test("the report is indented JSON", async () => {
  const { output } = await runScript(() => import("../scripts/security-findings.mjs"));
  expect(output).toMatch(/^\{\n {2}"dependabot": \{\n {4}"status": "clean",/);
});

test("open alerts are findings, with the fields the triage needs", async () => {
  github[DEPENDABOT] = [
    dependabotAlert(1, "open", { identifier: "2.0.0" }),
    dependabotAlert(2, "open", null),
  ];
  github[CODE] = [
    codeAlert(1, "open", { security_severity_level: "critical" }),
    codeAlert(2, "open"),
  ];
  const report = await read();
  const alert = {
    id: "GHSA-1",
    number: 1,
    url: "https://example.com/dependabot/1",
    severity: "high",
    summary: "A summary",
    package: "left-pad",
    ecosystem: "npm",
    manifest: "pnpm-lock.yaml",
    scope: "development",
    relationship: "transitive",
    vulnerable: "< 2",
    patched: "2.0.0",
  };
  expect(report.dependabot).toEqual({
    status: "findings",
    closed: 0,
    items: [
      alert,
      {
        ...alert,
        id: "GHSA-2",
        number: 2,
        url: "https://example.com/dependabot/2",
        patched: null,
      },
    ],
  });
  const code = {
    id: "js/rule scripts/a.mjs",
    number: 1,
    url: "https://example.com/code/1",
    tool: "CodeQL",
    severity: "critical",
    line: 3,
  };
  expect(report.codeScanning).toEqual({
    status: "findings",
    closed: 0,
    items: [code, { ...code, number: 2, url: "https://example.com/code/2", severity: "warning" }],
  });
});

test("alerts that aren't open are only counted, and fixed ones not even that", async () => {
  github[DEPENDABOT] = ["dismissed", "auto_dismissed", "fixed"].map((state, index) =>
    dependabotAlert(index, state, null),
  );
  github[SECRETS] = [secretAlert(1, "resolved")];
  const report = await read();
  expect(report.dependabot).toEqual({ status: "clean", closed: 2, items: [] });
  expect(report.secretScanning).toEqual({ status: "clean", closed: 1, items: [] });
});

test("a secret alert never shows its value, nor where it is", async () => {
  github[SECRETS] = [secretAlert(1, "open")];
  const report = await read();
  expect(report.secretScanning).toEqual({
    status: "findings",
    closed: 0,
    items: [
      {
        number: 1,
        url: "https://github.com/douglas-martins/ghost-design-system/security/secret-scanning/1",
        state: "open",
        type: "some_token",
      },
    ],
  });
  expect(JSON.stringify(report)).not.toContain("THE-SECRET-VALUE");
});

test("generic secrets, which GitHub returns only by name, count as much as the others", async () => {
  github[GENERIC] = [secretAlert(2, "open"), secretAlert(3, "resolved")];
  const { secretScanning } = await read();
  expect(secretScanning).toMatchObject({ status: "findings", closed: 1, items: [{ number: 2 }] });
  github[GENERIC] = ghError("gh: Service unavailable (HTTP 503)");
  expect((await read()).secretScanning).toEqual({
    status: "notChecked",
    reason: "gh: Service unavailable (HTTP 503)",
  });
});

test("a credential that Sonar finds never shows where it is", async () => {
  const at = { component: `${KEY}:THE-PLACE`, line: 12345, message: "THE-PLACE", key: "k" };
  const rules = [
    "secrets:S6290",
    "javascript:S2068",
    "typescript:S6418",
    "java:S6437",
    "javascript:S7639",
    // Not about credentials: the number or the prefix only looks alike.
    "javascript:S20680",
    "my-secrets:S1",
  ];
  sonar[`${ISSUES}1`] = page(
    "issues",
    rules.map((rule) => ({ ...at, rule, type: "VULNERABILITY" })),
  );
  sonar[`${HOTSPOTS}1`] = page("hotspots", [{ ...at, ruleKey: "javascript:S2068" }]);
  const { sonarIssues, sonarHotspots } = await read();
  const url = `https://sonarcloud.io/project/issues?id=${KEY}&open=k`;
  expect(sonarIssues.items).toEqual([
    ...rules.slice(0, 5).map((id) => ({ id, url, type: "VULNERABILITY" })),
    ...rules.slice(5).map((rule) => ({
      id: `${rule} THE-PLACE`,
      line: 12345,
      message: "THE-PLACE",
      url,
      type: "VULNERABILITY",
    })),
  ]);
  expect(sonarHotspots.items).toEqual([
    {
      id: "javascript:S2068",
      url: `https://sonarcloud.io/project/security_hotspots?id=${KEY}&hotspots=k`,
    },
  ]);
});

test("a setting that isn't enabled is a finding", async () => {
  github[""].security_and_analysis.push_protection = { status: "disabled" };
  github[PRIVATE] = { enabled: false };
  const report = await read();
  expect(report.securitySettings).toEqual({
    status: "findings",
    items: [{ id: "setting:push_protection", value: "disabled" }],
  });
  expect(report.privateReporting).toEqual({
    status: "findings",
    items: [{ id: "setting:private_vulnerability_reporting", value: "disabled" }],
  });
});

test("settings this login can't see are not checked", async () => {
  github[""] = {};
  expect((await read()).securitySettings).toEqual({
    status: "notChecked",
    reason: "the settings were not returned: needs an admin login",
  });
});

test("a source gh can't read is not checked, with the first line of why, and the others still run", async () => {
  github[DEPENDABOT] = ghError("gh: Forbidden (HTTP 403)\nThis API operation needs a scope\n");
  github[CODE] = ghError("gh: no analysis found (HTTP 404)\nrun gh auth refresh\n");
  const report = await read();
  expect(report.dependabot).toEqual({ status: "notChecked", reason: "gh: Forbidden (HTTP 403)" });
  expect(report.codeScanning).toEqual({
    status: "notChecked",
    reason: "gh: no analysis found (HTTP 404)",
  });
  expect(report.secretScanning.status).toBe("clean");
  expect(report.sonarIssues.status).toBe("clean");
});

test("without gh nothing is clean: Sonar's analysis can't be compared with main either", async () => {
  for (const path of Object.keys(github)) github[path] = new Error("spawnSync gh ENOENT");
  const report = await read();
  for (const source of Object.values(report))
    expect(source).toEqual({ status: "notChecked", reason: "spawnSync gh ENOENT" });
});

test("without a network only the Sonar sources are not checked", async () => {
  sonar[BRANCHES] = new TypeError("fetch failed");
  const report = await read();
  expect(report.sonarIssues).toEqual({ status: "notChecked", reason: "fetch failed" });
  expect(statuses(report)).toEqual({
    dependabot: "clean",
    secretScanning: "clean",
    codeScanning: "clean",
    securitySettings: "clean",
    privateReporting: "clean",
    sonarIssues: "notChecked",
    sonarHotspots: "notChecked",
    sonarQualityGate: "notChecked",
  });
});

test("an unknown Sonar project is not checked: its searches would answer with an empty list", async () => {
  sonar[BRANCHES] = { httpError: 404 };
  const report = await read();
  const unknown = { status: "notChecked", reason: "HTTP 404: first line" };
  expect(report.sonarIssues).toEqual(unknown);
  expect(report.sonarHotspots).toEqual(unknown);
  expect(report.sonarQualityGate).toEqual(unknown);
  expect(urls).toEqual([API + BRANCHES]);
});

test("Sonar findings keep an id that doesn't change with the line", async () => {
  const impacts = [{ softwareQuality: "MAINTAINABILITY", severity: "LOW" }];
  sonar[`${ISSUES}1`] = page("issues", [
    {
      key: "issue-key",
      rule: "javascript:S1",
      component: `${KEY}:scripts/a.mjs`,
      type: "CODE_SMELL",
      severity: "MINOR",
      impacts,
      line: 7,
      message: "Do it otherwise",
      author: "someone@example.com",
    },
  ]);
  sonar[`${HOTSPOTS}1`] = page("hotspots", [
    {
      key: "hotspot-key",
      ruleKey: "javascript:S2",
      component: `${KEY}:scripts/b.mjs`,
      vulnerabilityProbability: "MEDIUM",
      line: 8,
      message: "Check this",
      author: "someone@example.com",
    },
  ]);
  sonar[GATE].projectStatus = {
    status: "ERROR",
    conditions: [
      { status: "OK", metricKey: "new_violations", actualValue: "0", errorThreshold: "0" },
      { status: "ERROR", metricKey: "new_coverage", actualValue: "70", errorThreshold: "80" },
    ],
  };
  const report = await read();
  expect(report.sonarIssues).toEqual({
    status: "findings",
    analysis: CURRENT,
    items: [
      {
        id: "javascript:S1 scripts/a.mjs",
        url: `https://sonarcloud.io/project/issues?id=${KEY}&open=issue-key`,
        type: "CODE_SMELL",
        severity: "MINOR",
        impacts,
        line: 7,
        message: "Do it otherwise",
      },
    ],
  });
  expect(report.sonarHotspots).toEqual({
    status: "findings",
    analysis: CURRENT,
    items: [
      {
        id: "javascript:S2 scripts/b.mjs",
        url: `https://sonarcloud.io/project/security_hotspots?id=${KEY}&hotspots=hotspot-key`,
        severity: "MEDIUM",
        line: 8,
        message: "Check this",
      },
    ],
  });
  expect(report.sonarQualityGate).toEqual({
    status: "findings",
    analysis: CURRENT,
    items: [{ id: "sonar-gate:new_coverage", actual: "70", threshold: "80" }],
  });
});

describe("pages of a Sonar search", () => {
  const issue = (name) => ({ rule: "r", component: `${KEY}:${name}` });
  const asked = () => urls.filter((url) => url.startsWith(API + ISSUES)).length;

  test("a full page is the last one when it holds everything", async () => {
    sonar[`${ISSUES}1`] = page("issues", Array(500).fill(issue("a")));
    expect((await read()).sonarIssues.items).toHaveLength(500);
    expect(asked()).toBe(1);
  });

  test("every page is read", async () => {
    sonar[`${ISSUES}1`] = page("issues", Array(500).fill(issue("a")), 501);
    sonar[`${ISSUES}2`] = page("issues", [issue("b")], 501);
    const { items } = (await read()).sonarIssues;
    expect(items).toHaveLength(501);
    expect(items.at(-1).id).toBe("r b");
    expect(asked()).toBe(2);
  });

  test("fewer results than Sonar counted are not checked", async () => {
    sonar[`${ISSUES}1`] = page("issues", [], 3);
    expect((await read()).sonarIssues).toEqual({
      status: "notChecked",
      reason: "only 0 of 3 were returned",
    });
  });

  test("a later page that fails leaves the source not checked, never a partial list", async () => {
    sonar[`${ISSUES}1`] = page("issues", [issue("a")], 501);
    sonar[`${ISSUES}2`] = { httpError: 500 };
    expect((await read()).sonarIssues).toEqual({
      status: "notChecked",
      reason: "HTTP 500: first line",
    });
  });
});

test("an analysis that isn't of main's last commit can't be clean, but its findings are kept", async () => {
  github[HEAD] = { sha: "newer-sha" };
  sonar[`${ISSUES}1`] = page("issues", [{ rule: "r", component: `${KEY}:a` }]);
  const report = await read();
  expect(report.sonarIssues).toEqual({
    status: "findings",
    analysis: STALE,
    items: [{ id: "r a", url: `https://sonarcloud.io/project/issues?id=${KEY}&open=undefined` }],
  });
  expect(report.sonarHotspots).toEqual({
    status: "notChecked",
    reason: "the last analysis (main-date, head-sha) is not of main's last commit",
  });
});

test("a quality gate that wasn't computed, or contradicts its conditions, is not checked", async () => {
  sonar[GATE].projectStatus.status = "NONE";
  expect((await read()).sonarQualityGate).toEqual({
    status: "notChecked",
    reason: "the quality gate is NONE with 0 failed conditions",
  });
  sonar[GATE].projectStatus.status = "ERROR";
  expect((await read()).sonarQualityGate.reason).toBe(
    "the quality gate is ERROR with 0 failed conditions",
  );
});
