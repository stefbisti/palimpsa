---
name: do-task
description: Use when a founder asks for a task of a plan or a GitHub issue to be built, such as "do task 9" or "work on issue 42"
---

# Do one task

One task from start to pull request, in one conversation. The founder gives a number: `/do-task 9`. If it's not clear whether that's a task or an issue, or if nothing was given, ask.

What the founder says in the conversation comes before this skill. This skill comes before the superpowers skills where they differ.

## 1. Prepare

1. **Read** the GitHub issue with its "Watch out for" list, the task in the newest plan in `docs/superpowers/plans/`, the spec sections it names, and that plan's `-notes.md` file. If they disagree, the spec wins.
2. **Check that it can start.** If a task it depends on isn't merged into `dev`, or a step needs a founder, say so and stop there.
3. **Branch** in this checkout, no worktree, off the latest `origin/dev`. Name it as `CLAUDE.md` says. If there are uncommitted changes, ask first. If the task's branch already exists, read its commits and the notes, and continue there.
4. **Load** `superpowers:executing-plans` and `superpowers:test-driven-development`, and any project skill the task needs, such as `new-endpoint`.

Do only this task. Write anything else you find in the notes.

## 2. Build

- Write each test first, and watch it fail for the right reason.
- Try the result for real, not only with tests: run it the way it will run, and open it in a browser if there's something to see.
- Everything must work on a Mac and on Windows. Say what you couldn't try.
- Remove only containers, volumes, images and files that you created.
- Tick the task's boxes in the plan as you finish them.
- Add a section for the task to the plan's notes: each decision, why, and what it costs if it's wrong. Also what later tasks must know. The repository is public, so nothing private. That file is the ledger that the superpowers skills ask for; `.superpowers/` is only scratch space.

**Ask the founder** before you choose something that changes what users see, costs money or weakens security, if the issue, plan and spec don't answer it. Decide the rest yourself.

## 3. Review until a round is clean

This skill is the founder's request to use agents for these reviews.

1. Commit. Then start a **fresh** agent on the most capable model to review the whole change. Give it the commits, the issue, the plan, the spec and the notes. It must not edit this checkout or post anything, and must show evidence for each finding.
2. For each finding, check that it's real and decide if it's worth fixing. Fix it with a test that fails first, and make sure the fix breaks nothing else. Write what you don't fix in the notes, with the reason.
3. Start another **fresh** agent to review the fixes, and repeat from 2. Stop when a round finds no new important problem.

If the fifth round still finds important problems, stop and tell the founder. Don't open the pull request.

## 4. Hand over

1. Run `pnpm check` and the task's own tests again after the last change. All must pass.
2. Push the branch and open the pull request into `dev`, as `CLAUDE.md` says. If the branch touches `.github/workflows/`, follow "Changing a workflow" there.
3. **Never merge it.**
4. End with a short message: the link, what wasn't tested, what the founder must know or do, the decisions you made, and the small problems you left.

Keep every message short and in plain language, without technical words that a founder would have to look up.
