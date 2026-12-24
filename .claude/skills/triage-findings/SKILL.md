---
name: triage-findings
description: Turns the open security and quality findings of the Ghost repository (GitHub's Security tab, SonarQube Cloud) into GitHub issues with hypotheses to test, by running security-quality-triager and creating each issue only after the requester approves its draft. Never fixes anything.
disable-model-invocation: true
---

Triage the repository's open findings with the `security-quality-triager` subagent. You run in the main conversation and talk to the requester; the subagent can't ask questions, so pass everything it needs in its prompt. Run it in the foreground. Talk to the requester in their language; issues are in English.

This skill changes no file and no alert. Its only writes are the issues the requester approves, one by one, and their place on the project board. The repository is public: whatever goes in an issue can't be taken back.

## 1. Triage

- Check that `gh auth status` shows a logged-in account.
- Delegate to `security-quality-triager`, with any limit the requester gave (one source, one alert).

## 2. Show the sources

Show the table of sources first, with every "not checked" and its reason. Never describe such a source as clean or leave it out. If there is nothing to file, say which sources were clean and which weren't checked, and stop.

## 3. Never public

For a vulnerability in Ghost or an exposed secret, tell the requester here in the conversation and never draft an issue:

- Vulnerability: link the [private advisory form](https://github.com/douglas-martins/ghost-design-system/security/advisories/new).
- Secret: link the alert and say to revoke the secret first. Never show its value.

Then go on with the other findings.

## 4. Owner decides

Ask about each of these with `AskUserQuestion`, up to four per call, saying what it reaches and why it needs a decision: public issue, private advisory, or leave it. Only the first goes on to step 5.

For a closed issue whose finding is still open, ask whether to file a new one or leave it. Reopening is up to the requester.

## 5. Approve each draft

Show the full title and body of each draft, and ask: create, change or skip. One yes covers one draft. A choice in step 4 is not an approval of the text.

## 6. Create, one at a time

1. Repeat the duplicate check, once per triage id in the draft. If one matches now, stop and show it with its author:

   ```sh
   gh issue list --repo douglas-martins/ghost-design-system --state all --limit 1000 --json number,state,title,url,author,body --jq '.[] | select((.title + "\n" + .body) | contains("<id>")) | {number, state, title, url, author: .author.login}'
   ```

2. Create the issue. Titles and bodies always go through quoted heredocs (backticks inside double quotes run commands), using delimiters that don't appear in the text:

   ```sh
   gh issue create --repo douglas-martins/ghost-design-system --title "$(cat <<'GHOST_TITLE'
   <title>
   GHOST_TITLE
   )" --body-file - <<'GHOST_ISSUE'
   <body>
   GHOST_ISSUE
   ```

3. Note the URL it prints. Then put the issue on the board, each command on its own:

   ```sh
   gh project item-add 1 --owner douglas-martins --url <issue url>
   node scripts/issue-status.mjs <number> Backlog
   gh issue view <number> --repo douglas-martins/ghost-design-system --json projectItems,assignees
   ```

   The last one must show **Backlog** and no assignee.

When something fails:

- **Creating the issue gave an error or no URL:** repeat the duplicate check before trying again. It may exist.
- **A board step failed:** give the requester the issue's URL and repeat only that step. Never create the issue again.
- **The token lacks the `project` scope:** suggest `gh auth refresh -s project`.

## 7. Report

- The issues created, with their URLs, and the findings skipped or left, with the reason.
- The sources that weren't checked, again.
- Next: `/explore-issue <number>` for a created issue. `resolve-issue` or `dependency-updater` implements it and records which hypotheses held. Don't start either here.
