// Moves an issue on the project board and keeps its assignee in step with the status.
//
//   node scripts/issue-status.mjs <issue number> <status>
//
// Status is one of STATUSES. Moving to "In progress" assigns the logged-in GitHub user; moving back
// to "Ready" or "Backlog" removes only that user; "In review" and "Done" keep the assignees.
// A forward move never goes backwards: "In progress" leaves the board status of an issue already in review as it is, but still assigns the user.
// Moves made by hand in the board UI are not seen here. The skills `resolve-issue` and `open-pr`
// call this script instead of carrying their own `gh` commands.
import { execFileSync } from "node:child_process";

const STATUSES = ["Backlog", "Ready", "In progress", "In review", "Done"];
const PROJECT = "1";

const [issueArg, status] = process.argv.slice(2);
const issue = Number(issueArg);

/** Runs `gh` and returns what it printed, without the final newline. */
// NOSONAR (S4036): a developer tool run from a trusted shell; gh lives in a different place on each
// machine and in the devcontainer, so a fixed path would break it. Same as scripts/consumer-test.mjs.
const gh = (...args) => execFileSync("gh", args, { encoding: "utf8" }).trim(); // NOSONAR
const ghJson = (...args) => JSON.parse(gh(...args));

const LOOKUP = `query($owner: String!, $repo: String!, $issue: Int!) {
  repository(owner: $owner, name: $repo) {
    issue(number: $issue) {
      projectItems(first: 20) {
        nodes { id project { number } fieldValueByName(name: "Status") { ... on ProjectV2ItemFieldSingleSelectValue { name } } }
      }
    }
  }
}`;

/** Moves the issue's board item to `status`, unless it is already as far along. Returns what happened. */
function moveOnBoard() {
  const [owner, repo] = gh(
    "repo",
    "view",
    "--json",
    "nameWithOwner",
    "--jq",
    ".nameWithOwner",
  ).split("/");
  const nodes = ghJson(
    "api",
    "graphql",
    "-f",
    `query=${LOOKUP}`,
    "-f",
    `owner=${owner}`,
    "-f",
    `repo=${repo}`,
    "-F",
    `issue=${issue}`,
  ).data.repository.issue.projectItems.nodes;
  const item = nodes.find((node) => String(node.project.number) === PROJECT);
  if (!item)
    throw new Error(`#${issue} is not on project ${PROJECT}: add it with gh project item-add`);

  const current = item.fieldValueByName?.name ?? "none";
  // Demoting to Ready or Backlog is always an explicit request; a forward move never undoes progress.
  const forward = STATUSES.indexOf(status) >= STATUSES.indexOf("In progress");
  if (forward && STATUSES.indexOf(current) >= STATUSES.indexOf(status))
    return `board: #${issue} is already ${current}`;

  const project = ghJson("project", "view", PROJECT, "--owner", owner, "--format", "json").id;
  const field = ghJson(
    "project",
    "field-list",
    PROJECT,
    "--owner",
    owner,
    "--format",
    "json",
  ).fields.find((candidate) => candidate.name === "Status");
  const option = field.options.find((candidate) => candidate.name === status);
  gh(
    "project",
    "item-edit",
    "--id",
    item.id,
    "--project-id",
    project,
    "--field-id",
    field.id,
    "--single-select-option-id",
    option.id,
  );
  return `board: #${issue} ${current} → ${status}`;
}

/** Sets the assignee that goes with `status`. Returns what happened, or nothing to report. */
function setAssignee() {
  const assigns = status === "In progress";
  if (!assigns && status !== "Ready" && status !== "Backlog") return undefined;
  // The login comes from the API; the token is never read.
  const login = gh("api", "user", "--jq", ".login");
  gh("issue", "edit", String(issue), assigns ? "--add-assignee" : "--remove-assignee", login);
  return assigns ? `assignee: ${login} added` : `assignee: ${login} removed`;
}

if (!Number.isInteger(issue) || issue < 1 || !STATUSES.includes(status)) {
  console.error(`Usage: issue-status.mjs <issue number> <${STATUSES.join(" | ")}>`);
  process.exit(2);
}

// The two steps are independent: a board that can't be reached must not stop the assignee change.
const report = [];
const failures = [];
for (const step of [moveOnBoard, setAssignee]) {
  try {
    report.push(step());
  } catch (error) {
    // For example the token lacks the `project` scope: gh auth refresh -s project
    failures.push(`issue-status: ${error.message}`);
  }
}
const lines = report.filter(Boolean);
if (lines.length > 0) console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}
