# Brief: build T-0031, external reverse-proxy mode

**Objective.** Build T-0031 to its `done_when`, following plan P-T-0031 (approved 2026-12-10), on branch
`t0031-external-proxy` in the worktree `/home/rohan/Apps/LinkSink-t0031` (already created from main at d862a6a).
Report `done` with the branch HEAD, or `blocked` / `needs-input`.

**What you do not have.**
- The person chose ADR-0006 (accepted 2026-12-10): Caddy stays the default; an external mode lets the host's own
  reverse proxy replace it. Read the ADR's Consequences: never make external the default, never publish the app on
  anything but 127.0.0.1.
- Why: LinkSink is about to run on the person's VPS (linksink.laststep.cloud) behind its existing nginx, which already
  owns 80/443 with one shared certificate. The VPS side (DNS, certificate, nginx site, deploy user, `.env`) is done by
  the orchestrator outside this repo. Do not touch any server.
- Mail on the VPS will be Resend. update.sh's guard against console mail on a public name stays.
- The person's own Docker stack is compose project `linksink` on this machine (127.0.0.1:443 and :8080). Never stop,
  restart or reuse it: every compose call of yours passes its own `-p` (M-compose-project-is-the-persons). Ports 80
  and 443 on this machine are taken by it, so the default-mode check here is `docker compose config` plus CI; run real
  stacks only in external mode, or on other ports.
- Playwright and ladder climbs run one at a time across agents: wrap them in the shared flock
  (M-playwright-one-at-a-time).

**Output.** Small commits on the branch (`area: what`); the run report in work/runs (on the branch), each `done_when`
with its evidence and the ladder result. This brief was written from the person's own session, which has no Bonsai
address, so there is no message thread: do not use `bonsai message`. Your final reply is your report (status `done`,
`blocked` or `needs-input`, the branch HEAD, the run report's path); the person relays it.

**Boundaries.** The files P-T-0031's Scope lists. Not app code unless the X-Forwarded-For check finds a real bug:
then report `needs-input` before changing it. Not bonsai.yaml, .claude/, the ladder or any check. Do not push:
the orchestrator lands it.
