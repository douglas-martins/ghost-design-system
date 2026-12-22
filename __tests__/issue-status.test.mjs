// The board status and assignee script, with a made-up `gh` that records what it was asked to do.
import { pathFrom, runScript } from "./support/script.mjs";

const mocks = vi.hoisted(() => ({ execFileSync: vi.fn() }));
vi.mock("node:child_process", () => ({ execFileSync: mocks.execFileSync }));

const ROOT = pathFrom(import.meta.url, "../");
const OPTIONS = ["Backlog", "Ready", "In progress", "In review", "Done"].map((name) => ({
  id: `option-${name}`,
  name,
}));

/** The `gh` commands the script ran, as "arg arg arg", and the commands that must fail. */
let commands;
let failing;
/** What the board says about the issue: the items on the issue, as GraphQL returns them. */
let items;
const argv = process.argv;
afterEach(() => {
  process.argv = argv;
});

const item = (number, status, id = `item-${number}`) => ({
  id,
  project: { number },
  fieldValueByName: status ? { name: status } : null,
});

/** Runs the script as `node scripts/issue-status.mjs ...args`. */
function move(...args) {
  process.argv = ["node", "issue-status.mjs", ...args];
  return runScript(() => import("../scripts/issue-status.mjs"), { cwd: ROOT });
}

beforeEach(() => {
  commands = [];
  failing = [];
  items = [item(1, "Ready", "item-1")];
  mocks.execFileSync.mockImplementation((command, args, options) => {
    expect(command).toBe("gh");
    expect(options).toEqual({ encoding: "utf8" });
    const line = args.join(" ");
    commands.push(line);
    const failed = failing.find((prefix) => line.startsWith(prefix));
    if (failed) throw new Error(`gh ${failed} failed`);
    if (line.startsWith("repo view")) return "owner-x/repo-y\n";
    if (line.startsWith("api graphql"))
      return JSON.stringify({
        data: { repository: { issue: { projectItems: { nodes: items } } } },
      });
    if (line.startsWith("project view")) return JSON.stringify({ id: "project-id" });
    if (line.startsWith("project field-list"))
      return JSON.stringify({
        fields: [
          { id: "other", name: "Title" },
          { id: "field-id", name: "Status", options: OPTIONS },
        ],
      });
    if (line.startsWith("api user")) return "me\n";
    return "";
  });
});

/** The commands that changed something. */
const writes = () => commands.filter((line) => /^(project item-edit|issue edit)/.test(line));

const EDIT = (status) =>
  `project item-edit --id item-1 --project-id project-id --field-id field-id --single-select-option-id option-${status}`;

test("In progress moves the item, with ids found by name, and assigns the logged-in user", async () => {
  expect(await move("1", "In progress")).toEqual({
    code: 0,
    output: "board: #1 Ready → In progress\nassignee: me added",
  });
  expect(writes()).toEqual([EDIT("In progress"), "issue edit 1 --add-assignee me"]);
  expect(commands).toContain("repo view --json nameWithOwner --jq .nameWithOwner");
  expect(commands).toContain("project view 1 --owner owner-x --format json");
  expect(commands).toContain("project field-list 1 --owner owner-x --format json");
  expect(commands).toContain("api user --jq .login");
  const lookup = commands.find((line) => line.startsWith("api graphql"));
  expect(lookup).toMatch(
    /^api graphql -f query=query\(\$owner: String!, \$repo: String!, \$issue: Int!\) \{[\s\S]*issue\(number: \$issue\)[\s\S]*fieldValueByName\(name: "Status"\)[\s\S]*\} -f owner=owner-x -f repo=repo-y -F issue=1$/,
  );
});

test("an item that is not on this project is ignored, and one without a status moves from none", async () => {
  items = [item(7, "Done", "elsewhere"), item(1, null)];
  expect(await move("1", "In review")).toEqual({
    code: 0,
    output: "board: #1 none → In review",
  });
  expect(writes()).toEqual([EDIT("In review")]);
});

test("a forward move doesn't undo progress, but the assignee is still set", async () => {
  items = [item(1, "In review")];
  expect(await move("1", "In progress")).toEqual({
    code: 0,
    output: "board: #1 is already In review\nassignee: me added",
  });
  expect(writes()).toEqual(["issue edit 1 --add-assignee me"]);
  // No ids are looked up for a move that doesn't happen.
  expect(commands.some((line) => line.startsWith("project "))).toBe(false);
});

test("a forward move to the status the issue already has does nothing", async () => {
  items = [item(1, "In progress")];
  expect((await move("1", "In progress")).output).toBe(
    "board: #1 is already In progress\nassignee: me added",
  );
  items = [item(1, "Done")];
  expect((await move("1", "In review")).output).toBe("board: #1 is already Done");
  items = [item(1, "Done")];
  expect((await move("1", "Done")).output).toBe("board: #1 is already Done");
  expect(writes().filter((line) => line.startsWith("project"))).toEqual([]);
});

test("In review and Done move forward and leave the assignees alone", async () => {
  items = [item(1, "In progress")];
  expect((await move("1", "In review")).output).toBe("board: #1 In progress → In review");
  items = [item(1, "In review")];
  expect((await move("1", "Done")).output).toBe("board: #1 In review → Done");
  expect(
    commands.some((line) => line.startsWith("api user") || line.startsWith("issue edit")),
  ).toBe(false);
});

test("Ready and Backlog move back, whatever the current status, and remove only the logged-in user", async () => {
  items = [item(1, "In progress")];
  expect(await move("1", "Ready")).toEqual({
    code: 0,
    output: "board: #1 In progress → Ready\nassignee: me removed",
  });
  expect(writes()).toEqual([EDIT("Ready"), "issue edit 1 --remove-assignee me"]);

  commands = [];
  items = [item(1, "Done")];
  expect((await move("1", "Backlog")).output).toBe(
    "board: #1 Done → Backlog\nassignee: me removed",
  );
  expect(writes()).toEqual([EDIT("Backlog"), "issue edit 1 --remove-assignee me"]);
});

test("an issue that isn't on the board still gets its assignee, and the exit code says it failed", async () => {
  items = [item(9, "Ready")];
  expect(await move("1", "In progress")).toEqual({
    code: 1,
    output:
      "assignee: me added\nissue-status: #1 is not on project 1: add it with gh project item-add",
  });
});

test("a failing assignee change doesn't stop the board move", async () => {
  failing = ["issue edit"];
  const result = await move("1", "In progress");
  expect(result.code).toBe(1);
  expect(result.output).toBe("board: #1 Ready → In progress\nissue-status: gh issue edit failed");
  expect(writes()).toContain(EDIT("In progress"));
});

test("a failing board stops only the board step, for example a token without the project scope", async () => {
  failing = ["api graphql"];
  const result = await move("1", "Ready");
  expect(result.code).toBe(1);
  expect(result.output).toBe("assignee: me removed\nissue-status: gh api graphql failed");
});

test("both steps failing are both reported", async () => {
  failing = ["api graphql", "api user"];
  expect(await move("1", "In progress")).toEqual({
    code: 1,
    output: "issue-status: gh api graphql failed\nissue-status: gh api user failed",
  });
});

test("wrong arguments print the usage and exit 2 without running gh", async () => {
  const usage =
    "Usage: issue-status.mjs <issue number> <Backlog | Ready | In progress | In review | Done>";
  for (const args of [
    [],
    ["1"],
    ["x", "Ready"],
    ["0", "Ready"],
    ["1.5", "Ready"],
    ["1", "Started"],
  ])
    expect(await move(...args)).toEqual({ code: 2, output: usage });
  expect(mocks.execFileSync).not.toHaveBeenCalled();
});
