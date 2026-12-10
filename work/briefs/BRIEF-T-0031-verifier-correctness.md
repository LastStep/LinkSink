# Brief: verify T-0031, lens: tests and correctness

**Work to verify.** Task T-0031 (work/tasks/T-0031-external-proxy-mode.md), its approved plan P-T-0031 and
ADR-0006, all in the main checkout /home/rohan/Apps/LinkSink. The diff: branch `t0031-external-proxy` against its base
`d862a6a`, in the worktree /home/rohan/Apps/LinkSink-t0031 (read it there; `git diff d862a6a..t0031-external-proxy`).
Judge against T-0031's `done_when`. You get no builder report: read the files.

**What you do not have.**
- This brief was written from the person's own session, which has no Bonsai address: do not use `bonsai message`.
  Your final reply is your report: the verdict first (pass or fail), then each reason with its evidence (file and
  line, or a command you ran and its output); on a fail, exactly what would make it pass.
- Docker Desktop is off on this machine, and starting it also starts the person's own compose project `linksink`
  (restart: unless-stopped), which nobody may touch. So nothing here runs containers. The branch is pushed to GitHub
  (LastStep/LinkSink) so CI runs the image job, both smoke tests and the nginx address check on GitHub's runners:
  read that run with `gh run list --repo LastStep/LinkSink --branch t0031-external-proxy` and `gh run view <id> --log`.
  If no run exists or it is still going, say so; do not wait more than 15 minutes.
- The app code changed (src/hooks.server.ts, src/lib/server/auth-form.ts) after the person chose it mid-task
  (2026-12-10 08:31), outside the plan's Scope: it is part of the work to verify, not a scope breach.
- Playwright and ladder climbs run one at a time across agents: wrap any in `flock /tmp/claude-1000/playwright.lock`.

**Boundaries.** Change nothing. Scratch output goes under /tmp/t0031-verify-<lens>/, outside the project.

**Lens: tests and correctness** (workflow:lenses). In particular: the default mode is really unchanged (compare `docker compose config` at d862a6a and at the branch, with an .env shaped like deploy/env.example; the Windows `docker.exe compose config` works without an engine); update.sh's two branches; the deploy job copies everything external mode needs; the new tests fail without the fix they guard; the ladder is green at the branch's exact HEAD (`bonsai ladder --task T-0031 --json`, inside the flock).
