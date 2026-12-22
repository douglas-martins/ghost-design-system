---
name: research-issue
description: Researches the question an explored issue of the Ghost design system depends on and writes the next numbered docs/research file with its README row. Only for issues whose exploration comment says research is needed.
argument-hint: <issue number>
disable-model-invocation: true
---

Write the research file for the GitHub issue in the arguments (`$ARGUMENTS`) with the `issue-researcher` subagent. You run in the main conversation and talk to the requester; the subagent can't ask questions, so pass it everything in its prompt, verbatim. Run it in the foreground. Talk to the requester in their language.

Research changes only `docs/research/`. It sends outside the repository only library names, standard names and API questions, never secrets, personal data or source.

## 1. Prepare

- Take the issue number from the arguments. If there is none, ask for it.
- Read the issue and its comments (`gh issue view <number> --json title,body,comments`). Find the comment that starts with `## Exploration`.
  - None: say so and offer `/explore-issue <number>` first. Stop.
  - Its "Research" section says "not needed": say which files it names as examples and stop, unless the requester insists.
- Check `git status` is clean. On `main`, `beta` or `alpha`, create a short-lived branch named after the topic (`research-<topic>`) from it. Skip this when `resolve-issue` already made the branch.

## 2. Research

Delegate to `issue-researcher` with the issue number, the exploration comment verbatim and its research question.

If it reports that the topic fits an existing file, ask the requester with `AskUserQuestion`: extend that file (recommended when the topic clearly matches) or write a new numbered one. Then delegate again with the answer.

## 3. Review

Read the new file and its README row. Show the requester the recommendation, the sources, and anything the researcher couldn't verify. Run `vp check`. If the requester asks for changes, delegate again with their feedback.

## 4. Next

Don't commit or push. Offer `/open-pr <number>` (type `docs`, scope `root`), or to go on with `/resolve-issue <number>`. If the research answers open questions of the exploration comment, offer to add a short comment to the issue with the file's name and the answer. Only with a yes.
