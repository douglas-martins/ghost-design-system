---
name: explore-issue
description: Explores a GitHub issue of the Ghost design system before implementation (scenarios, constraints, files to mirror, checks, open questions, and whether research is needed) and posts the result as a comment on the issue after the requester approves it. Works while the issue is still in Backlog.
argument-hint: <issue number>
disable-model-invocation: true
---

Explore the GitHub issue in the arguments (`$ARGUMENTS`) with the project subagents in `.claude/agents/`. You run in the main conversation and talk to the requester; subagents can't ask questions or call each other, so pass everything each one needs in its prompt, verbatim. Run every subagent in the foreground. Talk to the requester in their language.

This skill changes no file. Its only write is one comment on the issue, after a yes.

## 1. Prepare

- Take the issue number from the arguments. If there is none, ask for it.
- Check that `gh auth status` shows a logged-in account.
- Read the issue with its comments: `gh issue view <number> --json title,body,comments,labels,state`. If it is closed, say so and ask whether to go on.
- If a comment by the repository owner or the logged-in user already starts with `## Exploration`, show it and stop, unless the requester asks for a new one.

## 2. Plan (component issues only)

An issue is a component issue when it adds or changes a component, option, state, or the spec, token, recipe or behavior of one. Other issues (CI, tooling, docs, a token change that no component contract depends on) skip this step.

Delegate to `issue-planner` with the issue number and any decision the requester already gave. If it says the issue doesn't belong in Ghost, tell the requester and stop unless they decide otherwise. Keep its output: it is the contract proposal, and `resolve-issue` offers it after approval. Don't post it here.

## 3. Explore

Delegate to `issue-explorer` with the issue number, the decisions so far, and for a component issue the planner's output verbatim with the instruction not to repeat it.

## 4. Approve and post

Show the exploration. Ask its open questions with `AskUserQuestion`, the recommendation first and marked "(Recommended)", up to four per call, and apply the answers to the text.

Ask for approval of the final text. With a yes, post it from a quoted heredoc (backticks inside double quotes run commands), using a delimiter that doesn't appear in the text:

```sh
gh issue comment <number> --body-file - <<'GHOST_COMMENT'
<exploration>
GHOST_COMMENT
```

For a component issue the planner's contract stays out of this comment: say that `resolve-issue` will offer to post it after the requester approves it.

## 5. Next

- If the exploration says research is needed, offer `/research-issue <number>`.
- Offer to run `/resolve-issue <number>`, which uses this comment and skips the explore step.
- Don't change the board status here: the issue goes to **In progress** in `resolve-issue`, once the contract is approved.
