---
format: bonsai.run/1   # fields: bonsai check --schema bonsai.run; how to fill: skill base:run
id: R-2026-12-10-T-0031
task: T-0031
role: builder
model: opus
started: 2026-12-10 08:19
finished: 2026-12-10 08:40
outcome: needs-verifier
commits: ["bd64129", "257d632", "f8b8342", "a11a22f", "ece32c0", "9ee5a35", "9faffb9", "fbb71e6", "67b3534", "4da3466"]
labels: {}
---

# Run: External reverse-proxy mode (ADR-0006)

> Opened at the start of the session and added to as it goes. Not written at the end.

## Log

- 08:19 Read the brief (work/briefs/BRIEF-T-0031-builder.md, no message id: the person's session wrote it), STATE,
  T-0031, P-T-0031, ADR-0006. Worktree /home/rohan/Apps/LinkSink-t0031, branch t0031-external-proxy at d862a6a, clean.
- 08:20 Docker is not available here: `/usr/bin/docker` points at /mnt/wsl/docker-desktop, which is absent, and
  docker.exe says "failed to connect to the docker API at npipe:////./pipe/dockerDesktopLinuxEngine". Docker Desktop
  is stopped. Starting it would start the person's own `linksink` stack too (restart: unless-stopped), which the brief
  forbids touching, so it stays off. The Windows docker.exe's compose v5.6.1 still answers `compose config` (no
  engine needed), so the config proofs below are real; nothing could be started.
- 08:21 `docker.exe compose -p t0031-default config` at d862a6a with a .env shaped like deploy/env.example: saved
  (88 lines) as the base.
- 08:22 bd64129, 257d632: deploy/compose.external.yaml (app `ports: 127.0.0.1:${LINKSINK_APP_PORT:?}:3000`; Caddy
  under a profile nothing enables) and compose.yaml's header line. Default config diffed against the base: identical.
- 08:23 f8b8342: update.sh external branch, exercised against stand-in docker and curl (below).
- 08:24 a11a22f: deploy.yml copies the override.
- 08:24 Address check on the built app (below): the sign-in page is right, `/api/auth` directly is not.
- 08:25 ece32c0: CI external-mode smoke test and the nginx address check; its probe run locally against the stand-in
  proxy fails on exactly the `/api/auth` case.
- 08:26 9ee5a35: SERVER.md case C, env examples, README.
- 08:29 Climb at 9faffb9: rung 0 red, approve-first (a person's moves). Reported needs-input; two asks filed
  (agent:h-b2e9fdec3524 approve T-0031, agent:h-01a590a66a7c the /api/auth fix).
- 08:31 The person, in this session: "go with option 1, fix it in hooks.server.ts".
- 08:33 67b3534: `keyByClientAddress` in src/lib/server/auth-form.ts sets a /api/auth request's X-Forwarded-For to
  `event.getClientAddress()`, called from src/hooks.server.ts before svelteKitHandler. New
  src/lib/server/auth-form.spec.ts (2 tests): passes; with the helper's line blanked, the second fails
  "expected 429 to be 401". Rebuilt app behind the stand-in proxy: the CI probe passes on both paths (exit 0);
  `/login` straight on the app with no header still 200. `npm run check`: 0 errors; `npm run lint`: exit 0.

## What is different now

LinkSink can now run behind a server's own web server. Two lines in its settings file switch Caddy off and make the
app listen only inside the machine, at a port the settings name; the update script, the GitHub deploy and the
server guide (new case C, with a ready nginx block) all know the mode. Without those two lines nothing changes. One
thing was wrong behind nginx and is fixed, by the person's choice: a visitor who forged one header when signing in
through the app's API landed in a shared bucket of sign-in tries. Now every sign-in, page or API, counts against the
visitor's own address.

## Deviations from the plan

- **Caddy is left out by a profile inside the override,** not `deploy.replicas: 0`. The plan allowed either; with a
  profile, `docker compose config --services` lists `app` alone, which update.sh reads as the mode, and `pull`, `up`
  and `ps` never see Caddy. The default never loads the override, so no `COMPOSE_PROFILES` is involved.
- **update.sh checks the port compose actually published** (`docker compose port app 3000`) instead of reading
  `LINKSINK_APP_PORT`, and fails unless it is on 127.0.0.1. One source of truth, as the plan asks for the mode.
- **Nothing was started in Docker** (Docker Desktop is off; see the log). The plan's local runs of update.sh on two
  compose projects, and the smoke test, are replaced by: config diffs with the real compose CLI, update.sh against
  stand-in docker/curl with a real HTTP server for the external check, and the address check on the built app run
  with node behind a stand-in for nginx. The CI smoke test itself has never run: it runs on the first push.
- **App code changed** (src/hooks.server.ts, src/lib/server/auth-form.ts), outside the plan's scope, after the
  address check found the bug, reported it, and the person chose option 1 (2026-12-10 08:31).

## The address check

Better Auth 1.7.12 (`@better-auth/core/dist/utils/ip.mjs`, `getIPFromHeader`) reads `X-Forwarded-For` itself, and with
no `trustedProxies` set it trusts the header only when it holds exactly one address; with two or more it returns
null, and the rate limiter falls back to one shared key, `no-trusted-ip|/sign-in/email` (it logs "Rate limiting could
not determine a client IP and is falling back to a single shared per-path bucket").

- The **sign-in page** goes through `authPost` (src/lib/server/auth-form.ts:23), which replaces the header with
  `event.getClientAddress()`: adapter-node's last entry (`XFF_DEPTH=1`), the visitor. Correct behind any proxy.
- **`/api/auth/sign-in/email` called directly** (svelteKitHandler, src/hooks.server.ts:21) passes the raw header.
  Behind Caddy it holds one address (Caddy replaces it), so it is correct today. Behind nginx's
  `$proxy_add_x_forwarded_for`, a client that sends any `X-Forwarded-For` gets "forged, visitor": two entries, the
  shared key. So a forged header changes the key, and every such request (an attacker's, or a real visitor behind a
  corporate or carrier proxy that adds the header) shares 3 tries per 10 s. It is not keyed on the proxy's address,
  and a forger cannot escape the limit; it can starve the shared bucket.

Run on the built app (`npm run build`, `node build` on 127.0.0.1:3201, NODE_ENV=production, ADDRESS_HEADER and
XFF_DEPTH as compose sets them) behind a node stand-in for nginx's header on 127.0.0.1:3202, visitors told apart by
`curl --interface 127.0.1.x`, wrong passwords:

```
FORM  A 127.0.1.2 forging 1.1.1.1..4:      401 401 401 429
FORM  B 127.0.1.3 forging 1.1.1.1 once:    401
API   C 127.0.1.4 no header x4:            401 401 401 429
API   D 127.0.1.5 forging 2.2.2.1..4:      401 401 401 429
API   E 127.0.1.6 forging 3.3.3.3 once:    429     <- another visitor, refused on its first try
API   F 127.0.1.5 (D) again, no header:    401
```

The CI step "Check the visitor's address through nginx" asserts both paths; before the fix its probe, run locally
against the same stand-in, ended `api: visitor 127.0.0.5, forged 198.51.100.1, its 1st try: 429 (want 401)`, exit 1.

**The fix (67b3534, the person's option 1).** Every /api/auth request's X-Forwarded-For is set to SvelteKit's client
address before Better Auth sees it, as `authPost` already does for the forms. After it, on the rebuilt app:

```
api: visitor 127.0.0.4, forged 198.51.100.4, its 4th try: 429 (want 429)
api: visitor 127.0.0.5, forged 198.51.100.1, its 1st try: 401 (want 401)
probe-exit=0
```

Behind Caddy nothing changes: the header already held the one address the app resolves.

## Ladder

The person approved T-0031 in its history (3fbc620 back to plan, d0738ff approved, 54befa0 running: their commits).
`flock /tmp/claude-1000/playwright.lock bonsai ladder --task T-0031 --json` at 54befa0: **green true**.

| Rung | Check | Result | Evidence |
|---|---|---|---|
| 0 | guard | green | 194 ms |
| 1 | types | green | 9.7 s |
| 2 | lint | green | 15.4 s |
| 3 | unit | green | 647 tests seen, none skipped (645 before: the 2 new in auth-form.spec.ts), 28.1 s |
| 4 | e2e | green | 80 tests seen, none skipped, 198.1 s |
| 5 | budget | green | `npm run build && npm run size`, 8.4 s |

Earlier climbs, at 9faffb9 and 4da3466: rung 0 red, approve-first (the task had been committed straight as running).
This report's own commit follows the climb; the climb is repeated at the final HEAD (the report to the caller names
it).

## What did not work

- Docker: not available (log, 08:20). Everything that needed a running container is unproven here.
- The first address probe got 403 ("Cross-site POST form submissions are forbidden") and 303s: SvelteKit 3 takes the
  origin from the Host header, not ORIGIN, so the probe had to send `Host: localhost`. Fixed in the probe and the CI
  step; not a product problem (nginx's `Host $host` does the same).
- `rm` with a variable path was refused by the guard (delete-unnamed); the stand-in test was rewritten without it.

## Evidence for a human

- Default unchanged: `docker.exe compose -p t0031-default config` at d862a6a and at 9ee5a35, same .env: `diff` empty.
- External: with `COMPOSE_FILE=compose.yaml:deploy/compose.external.yaml` and `LINKSINK_APP_PORT` in .env,
  `config --services` prints `app` only; the port is `host_ip: 127.0.0.1, target: 3000, published: "3200"`; the word
  caddy appears nowhere in the config. With no `LINKSINK_APP_PORT`: "required variable LINKSINK_APP_PORT is missing a
  value". deploy/server.env.example with its two lines uncommented: `app` only, published on 127.0.0.1:3100.
- update.sh, against stand-in docker and curl (scratchpad t0031/bin), each case in a fresh folder:
  - external, public name, Resend, named image: calls `compose version`, `config --services`, `pull`,
    `image inspect`, `up -d ... --wait`, `compose port app 3000`, then real curl
    `-H Host: linksink.laststep.cloud http://127.0.0.1:3200/login` (the test server logged that Host, 200); no Caddy
    call at all; `.env` gains `LINKSINK_IMAGE=ghcr.io/laststep/linksink:sha-1234567`; exit 0;
  - external with console mail on a public name: refused before pulling, exit 1;
  - external with the app on 0.0.0.0:3200: "the app is published on 0.0.0.0:3200, not on 127.0.0.1 only", exit 1;
  - external with no published port: refused, exit 1;
  - external with no deploy/Caddyfile in the folder: exit 0, no caddy call;
  - default: the same calls as before plus `config --services`, then `exec -T caddy cat /etc/caddy/Caddyfile` and
    curl `--resolve links.example.com:443:127.0.0.1 https://links.example.com/login`; exit 0;
  - default with no Caddyfile: refused, exit 1.
- `sh -n` and `shellcheck deploy/update.sh`: clean. ci.yml parses as YAML. Prettier: the deploy docs pass.
- nginx digest: `nginx:1.30.8-alpine@sha256:8eb04fe3…22c0d3`, the OCI index digest the registry returned for the tag.

## Files changed

- deploy/compose.external.yaml (new): the external mode.
- compose.yaml: one header comment line pair; the config is unchanged.
- deploy/update.sh: reads the mode from compose; external branch checks the app on 127.0.0.1; Caddyfile needed only
  in default mode. The default path is the same lines, unindented inside the new else.
- .github/workflows/deploy.yml: copies the override; comment.
- .github/workflows/ci.yml: external-mode start, app-only and 127.0.0.1-only checks, the nginx address check, logs
  and teardown; header comment.
- deploy/SERVER.md (case C, nginx block), deploy/server.env.example, deploy/env.example, deploy/README.md.

## Processes left running

None. The built app (node build, pid 223331) and the stand-in proxy (pid 223333) and the test HTTP server were
stopped with `kill` by their ids; `ps -eo pid,etime,cmd | grep -E "node build|xffproxy|server.py|vite|playwright"`
prints nothing at 08:29. No container was started (no Docker engine). The worktree's test .env was deleted.

## What it cost

Not known; the session's rows in `.bonsai/sessions.md`.

## Left for next time

- The CI smoke test and SERVER.md's case C on a real Docker engine: on the first push, and by the verifier.
- Proposed: `nginx -t` on the case C block in CI (the address check uses a smaller block).

## Verifier

> Added by the verifier, in a fresh context. Pass or fail, with reasons.

Two fresh verifiers at ee279bb, briefed by the orchestrator (no builder report given):

- **Tests and correctness: PASS** (M-2026-12-10-928fc7f9, thread M-2026-12-10-f5c27fff). "T-0031 passes ... at
  commit ee279bb." Default mode's `compose config` identical at d862a6a and ee279bb; both update.sh branches run
  against stand-ins; the second new test fails with the fix removed (429 expected 401), the first guards another
  mistake; its own climb green, rungs 0 to 5, 647 unit, 80 e2e. Risks, not blocking: update.sh's external branch has
  not run against a real container; the deploy job has not run; `:` in COMPOSE_FILE is Linux-only.
- **Security: PASS** (M-2026-12-10-12786929, thread M-2026-12-10-1400b74b). "No blocking findings." The app reachable
  only on 127.0.0.1; no client chooses or shares a rate-limit key on the form or /api/auth (CI through real nginx:
  401, 401, 401, 429, then 401 for the next visitor); the hook's path check matches Better Auth's own. Risks, not
  blocking: Docker before 28.0 exposes 127.0.0.1 ports to the local segment (moby #45610; the VPS runs 29.9);
  update.sh checks only the first binding; switching modes without `docker compose down` leaves Caddy running; a
  direct /api/auth request with no X-Forwarded-For answers 500 (only the machine itself can send one).
- **Facts lens:** not run; no blocking findings to count.
- **CI:** run 48508244801 at ee279bb, success: ladder, image (both smoke tests, the nginx address check), bonsai check.

Landed on main by the orchestrator, 2026-12-10, after its own read of the diff d862a6a..ee279bb and the green local
climb at ee279bb (`.bonsai/local/ladder/T-0031.json`, dirty false).
