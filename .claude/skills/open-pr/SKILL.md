---
name: open-pr
description: Commits the current work with Conventional Commits, creates a short-lived branch when needed, pushes it and opens a GitHub pull request with gh filled from .github/PULL_REQUEST_TEMPLATE.md, showing one full preview and waiting for an explicit yes before any commit, push or GitHub write.
argument-hint: "[issue-number...] [target-branch]"
disable-model-invocation: true
allowed-tools:
  - Bash(git branch --show-current)
  - Bash(git branch -r --contains *)
  - Bash(git fetch origin *)
  - Bash(git switch -c *)
  - Bash(gh auth status)
  - Bash(gh pr list *)
  - Bash(gh pr view *)
  - Bash(gh pr checks *)
  - Bash(gh issue view *)
  - Bash(gh project view *)
  - Bash(gh project field-list *)
  - Bash(gh project item-list *)
---

`AGENTS.md` is already in your context and is the source of truth for commits, branches and pull requests ("Git workflow"); read `CONTRIBUTING.md` before branching or opening a pull request.

Never use `--no-verify`, `--amend` after a failed hook, `--force` pushes, `git add -A`, `gh pr create --fill`, or `gh pr merge`, and never read the gh token.

## 1. Prepare

1. Run `gh auth status`. If it fails, ask the user to run `gh auth login` and stop.
2. Arguments (`$ARGUMENTS`): numbers (optionally prefixed with `#`) are the issues the work resolves; anything else is the target branch, which defaults to `main` (`beta` or `alpha` for pre-releases). Without arguments, take the issues from the commits and the conversation, and show them in the preview.
3. Run `git status --untracked-files=all`, `git branch --show-current`, `git fetch origin <target>` and `gh issue view <number>` for each issue. If `git fetch` fails with an authentication error, stop and ask the user to set up Git credentials for github.com (`gh auth setup-git`).
4. Branch: if the current branch is empty (detached `HEAD`), `main`, `beta` or `alpha`, plan `git switch -c <kebab-case-name>` from the current `HEAD`, named after the intention (`fix-button-focus-ring`). The commits in `git log origin/<target>..HEAD` go into the pull request: if some are already on another remote branch (`git branch -r --contains <sha>`), it is probably stacked on it; show them and, if that branch has an open pull request (`gh pr list --head <that-branch>`), suggest it as the target, with "Depends on #X".
5. `main` only accepts branches that are up to date. If `git log HEAD..origin/<target>` is not empty, say so and plan a rebase before the checks. If the branch was already pushed, a rebase needs a force push: stop and ask the user.
6. With an existing branch, run `gh pr list --head <branch>`; if it already has an open pull request, show it and only offer to commit and push to it.
7. Search for duplicates with `gh pr list --state all --search "<term>"` once per key term (one or two words, from the issues or the changes) and show the matches that matter.
8. Run the `verify` skill with `full <target>` once, right before the preview, and keep the results. If a step is ❌, report it and ask before going on.

9. Run the `code-reviewer` subagent on the changes, with the check results, unless it already reviewed them in this conversation or the user says to skip it (then say so under "Notes"). If it reports a blocking or important finding, report it and ask before going on.

## 2. Draft

- **Commits**: list the commits already in `origin/<target>..HEAD` (they're part of the pull request), then group the changed files into new commits with Conventional Commits messages in English, with a scope from `AGENTS.md`, and say which release each type triggers (`fix` patch, `feat` minor, `chore`, `docs`, `ci` and `test` none, and nothing with the `root` scope). Pull requests merge by rebase, so every commit lands on the target as it is: each one must make sense on its own. Group by file: when one file mixes unrelated changes, put it in the commit that fits best and mention the other change in the commit body (no interactive `git add -p`). Use `!` and `BREAKING CHANGE:` only when the user explicitly confirms it.
- **Title**: the message of the commit that best sums up the pull request.
- **Description**, in English, from `.github/PULL_REQUEST_TEMPLATE.md`:
  - "What and why": what the pull request does and why, with one `Closes #<number>` per resolved issue;
  - "Checklist": check only what you verified. Leave an item unchecked when its command failed or it doesn't apply, and say why under "Notes";
  - add a "Notes" section after the checklist when there is something a reviewer should know: check results, dependencies ("Depends on #X"), differences from the issue, anything not verified, and, when the target isn't `main`, that `Closes` only takes effect once the change reaches `main`;
  - remove the `<!-- -->` comments, and put any attribution footer last.

## 3. Preview

Show everything in one message: the branch, each commit with its files and message, the push command, the title and description, the exact `gh` command, and the board change (each resolved issue moves to **In review** on project 1, with its current status). Wait for an explicit "yes". If the user asks for changes, show a new full preview.

## 4. Execute

1. Create the branch, or rebase, if planned. For each commit, `git add <files>` and `git commit` with the message in a quoted heredoc. The pre-commit hook runs `vp check --fix` on staged files: if it changes files, show the diff before going on. If a hook fails, fix the cause and create a **new** commit.
2. `git push -u origin <branch>`. If the push is rejected, stop and report.
3. Create the pull request, always passing user text through quoted heredocs (backticks inside double quotes run commands):

   ```sh
   gh pr create --head <branch> --base <target> \
     --title "$(cat <<'EOF'
   <title>
   EOF
   )" \
     --body "$(cat <<'EOF'
   <description>
   EOF
   )"
   ```

   Add `--draft`, `--reviewer` or `--label` only when the user asks for them.

4. Move each issue the pull request resolves (the `Closes #<number>` ones) to **In review** on the project board (project 1, field `Status`), skipping one that is already In review or Done. This is a GitHub write, covered by the "yes" to the preview.

   ```sh
   issue=<number>; status="In review"
   owner=douglas-martins; repo=ghost-design-system
   project=$(gh project view 1 --owner $owner --format json --jq .id)
   field=$(gh project field-list 1 --owner $owner --format json --jq '.fields[] | select(.name == "Status") | .id')
   option=$(gh project field-list 1 --owner $owner --format json --jq ".fields[] | select(.name == \"Status\") | .options[] | select(.name == \"$status\") | .id")
   lookup=$(gh api graphql -f query='query($owner: String!, $repo: String!, $issue: Int!) { repository(owner: $owner, name: $repo) { issue(number: $issue) { projectItems(first: 20) { nodes { id project { number } fieldValueByName(name: "Status") { ... on ProjectV2ItemFieldSingleSelectValue { name } } } } } } }' -f owner=$owner -f repo=$repo -F issue=$issue --jq '.data.repository.issue.projectItems.nodes[] | select(.project.number == 1) | "\(.id) \(.fieldValueByName.name // "none")"')
   read -r item current <<< "$lookup"
   ```

   Run the commands one at a time. If any exits non-zero (for example the token lacks the `project` scope: `gh auth refresh -s project`), report it and stop the board step: a failed command says nothing about whether the issue is on the board. The lookup goes through the issue itself, so it matches this repository and needs no paging. After a successful lookup, an empty `item` means the issue isn't on the board: report it. Otherwise skip it when `current` is already `In review` or `Done`; else run:

   ```sh
   gh project item-edit --id "$item" --project-id "$project" --field-id "$field" --single-select-option-id "$option"
   ```

   The pull request is already open, so a board failure never undoes it.

5. Run `gh pr view <branch>` and return the URL. Offer to watch the checks (`gh pr checks <branch> --watch`): the "Check and test" job includes the SonarQube Cloud quality gate, and the pull request can't be merged until it passes. CodeRabbit also reviews it, and its threads must be resolved before merging: offer to read and handle them as in step 7 of the `resolve-issue` skill.
