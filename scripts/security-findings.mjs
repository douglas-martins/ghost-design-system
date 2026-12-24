// Prints the repository's open security and quality findings as one JSON report. Read-only: fixed GET
// requests to this repository and project, no arguments and no files, so it can be allowed without a prompt.
//
//   node scripts/security-findings.mjs
//
// Every source has a status: "findings", "clean" (every page was read and nothing is open) or
// "notChecked" with the reason. The exit code is 0 even when a source could not be read.
// For secret alerts and Sonar's credential rules, neither the value nor the place is printed. Used by the `triage-findings` skill.
import { execFileSync } from "node:child_process";

// Not gh's {owner}/{repo}: GH_REPO or a fork's remotes would pair another repository with this Sonar project.
const REPO = "douglas-martins/ghost-design-system";
const SONAR = "https://sonarcloud.io";
const PROJECT = "douglas-martins_ghost-design-system";
const PAGE_SIZE = 500;
// GitHub returns these only when they are named, and answers a misspelled name with an empty list. From
// https://docs.github.com/en/code-security/reference/secret-security/supported-secret-scanning-patterns
const GENERIC_SECRETS = [
  "ec_private_key",
  "generic_private_key",
  "http_basic_authentication_header",
  "http_bearer_authentication_header",
  "mongodb_connection_string",
  "mysql_connection_url",
  "openssh_private_key",
  "password",
  "pgp_private_key",
  "postgres_connection_string",
  "rsa_private_key",
];
// Sonar rules about a credential in the code: every secrets: rule, and the hard-coded credential ones.
const CREDENTIAL_RULE = /^secrets:|:S(?:2068|6418|6437|7639)$/;

/** Reads every page of a GitHub path. `jq` prints one JSON value per line: a list's items, or the object. */
function github(path, jq) {
  const args = ["api", "--method", "GET", "--paginate", `repos/${REPO}${path}`, "--jq", jq];
  // stderr is piped so it only reaches the report through `reason`. A long alert list exceeds the default buffer.
  const options = { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 67_108_864 };
  // S4036: a developer tool run from a trusted shell, as in issue-status.mjs.
  const lines = execFileSync("gh", args, options).split("\n"); // NOSONAR
  return lines.filter(Boolean).map((line) => JSON.parse(line));
}

/** Reads one SonarQube Cloud path. The project is public, so no token is sent. */
async function sonar(path) {
  const response = await fetch(`${SONAR}/api/${path}`, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${await response.text()}`);
  return response.json();
}

/** Reads every page of a SonarQube Cloud search. */
async function sonarPages(path, key) {
  const items = [];
  let total;
  let page = 0;
  do {
    page += 1;
    const body = await sonar(`${path}&ps=${PAGE_SIZE}&p=${page}`);
    items.push(...body[key]);
    total = body.paging.total;
  } while (page * PAGE_SIZE < total);
  if (items.length < total) throw new Error(`only ${items.length} of ${total} were returned`);
  return items;
}

/** A source of GitHub alerts: the open ones, and how many were closed by hand or by a rule. */
const alerts = (paths, pick) => () => {
  const all = paths.flatMap((path) => github(path, ".[]"));
  const open = all.filter(({ state }) => state === "open");
  const fixed = all.filter(({ state }) => state === "fixed");
  return { closed: all.length - open.length - fixed.length, items: open.map(pick) };
};

/** A source of settings, as [name, value] pairs: a finding is one that isn't enabled. */
const settings = (path, pick) => () => {
  const values = pick(github(path, ".")[0]);
  if (values.length === 0) throw new Error("the settings were not returned: needs an admin login");
  const off = values.filter(([, value]) => value !== "enabled");
  return { items: off.map(([name, value]) => ({ id: `setting:${name}`, value })) };
};

/**
 * The last SonarQube Cloud analysis of main, and whether it is of main's last commit. It fails for an
 * unknown project, which the searches answer with an empty list.
 */
async function readAnalysis() {
  const { branches } = await sonar(`project_branches/list?project=${PROJECT}`);
  const { commit, analysisDate } = branches.find(({ isMain }) => isMain);
  const [head] = github("/commits/main", ".");
  return { commit: commit.sha, date: analysisDate, current: commit.sha === head.sha };
}

let analysis;
/** A source on SonarQube Cloud. Finding nothing in an old analysis doesn't mean clean. */
const analyzed = (load) => async () => {
  analysis ??= readAnalysis();
  const last = await analysis;
  const items = await load();
  if (items.length === 0 && !last.current)
    throw new Error(
      `the last analysis (${last.date}, ${last.commit}) is not of main's last commit`,
    );
  return { analysis: last, items };
};

/**
 * What a Sonar finding says and where. Its id finds it again in later runs, so it has no line number.
 * For a credential, only the rule: the rest says where it is.
 */
const sonarFinding = (rule, { component, line, message }) =>
  CREDENTIAL_RULE.test(rule)
    ? { id: rule }
    : { id: `${rule} ${component.replace(`${PROJECT}:`, "")}`, line, message };

const SOURCES = {
  dependabot: alerts(["/dependabot/alerts?per_page=100"], (alert) => ({
    id: alert.security_advisory.ghsa_id,
    number: alert.number,
    url: alert.html_url,
    severity: alert.security_advisory.severity,
    summary: alert.security_advisory.summary,
    package: alert.dependency.package.name,
    ecosystem: alert.dependency.package.ecosystem,
    manifest: alert.dependency.manifest_path,
    scope: alert.dependency.scope,
    relationship: alert.dependency.relationship,
    vulnerable: alert.security_vulnerability.vulnerable_version_range,
    patched: alert.security_vulnerability.first_patched_version?.identifier ?? null,
  })),
  // Only these fields: the others can hold the secret or say where it is.
  secretScanning: alerts(
    ["", `&secret_type=${GENERIC_SECRETS}`].map(
      (types) => `/secret-scanning/alerts?per_page=100&hide_secret=true${types}`,
    ),
    ({ number, state, secret_type }) => ({
      number,
      url: `https://github.com/${REPO}/security/secret-scanning/${number}`,
      state,
      type: secret_type,
    }),
  ),
  codeScanning: alerts(["/code-scanning/alerts?per_page=100"], (alert) => ({
    id: `${alert.rule.id} ${alert.most_recent_instance.location.path}`,
    number: alert.number,
    url: alert.html_url,
    tool: alert.tool.name,
    severity: alert.rule.security_severity_level ?? alert.rule.severity,
    line: alert.most_recent_instance.location.start_line,
  })),
  securitySettings: settings("", ({ security_and_analysis }) =>
    Object.entries(security_and_analysis ?? {}).map(([name, { status }]) => [name, status]),
  ),
  privateReporting: settings("/private-vulnerability-reporting", ({ enabled }) => [
    ["private_vulnerability_reporting", enabled ? "enabled" : "disabled"],
  ]),
  sonarIssues: analyzed(async () => {
    const path = `issues/search?componentKeys=${PROJECT}&resolved=false`;
    return (await sonarPages(path, "issues")).map((issue) => ({
      ...sonarFinding(issue.rule, issue),
      url: `${SONAR}/project/issues?id=${PROJECT}&open=${issue.key}`,
      type: issue.type,
      severity: issue.severity,
      impacts: issue.impacts,
    }));
  }),
  sonarHotspots: analyzed(async () => {
    const path = `hotspots/search?projectKey=${PROJECT}&status=TO_REVIEW`;
    return (await sonarPages(path, "hotspots")).map((hotspot) => ({
      ...sonarFinding(hotspot.ruleKey, hotspot),
      url: `${SONAR}/project/security_hotspots?id=${PROJECT}&hotspots=${hotspot.key}`,
      severity: hotspot.vulnerabilityProbability,
    }));
  }),
  sonarQualityGate: analyzed(async () => {
    const { projectStatus } = await sonar(`qualitygates/project_status?projectKey=${PROJECT}`);
    const { status, conditions } = projectStatus;
    const failed = conditions.filter((condition) => condition.status === "ERROR");
    if (status !== (failed.length > 0 ? "ERROR" : "OK"))
      throw new Error(`the quality gate is ${status} with ${failed.length} failed conditions`);
    return failed.map(({ metricKey, actualValue, errorThreshold }) => ({
      id: `sonar-gate:${metricKey}`,
      actual: actualValue,
      threshold: errorThreshold,
    }));
  }),
};

// The sources are independent: one that can't be read must not stop the others, nor look clean.
const report = {};
for (const [name, read] of Object.entries(SOURCES)) {
  try {
    const result = await read();
    report[name] = { status: result.items.length > 0 ? "findings" : "clean", ...result };
  } catch (error) {
    // gh explains itself on stderr. Its later lines suggest token scopes that aren't the cause.
    const [reason] = (error.stderr || error.message).split("\n");
    report[name] = { status: "notChecked", reason };
  }
}
console.log(JSON.stringify(report, null, 2));
