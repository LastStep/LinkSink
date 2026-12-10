---
format: bonsai.task/1   # fields: bonsai check --schema bonsai.task; how to fill: skill base:task
id: T-0031
title: External reverse-proxy mode (ADR-0006) — Caddy off and the app on 127.0.0.1 behind the host's own proxy, with update.sh, CI and SERVER.md to match
status: approved
lane: full
done_when:
  - "With no new setting in .env, `docker compose config` for the default mode is the same as at the task's base commit, apart from additions that change nothing at run time: Caddy runs on 80/443 and the app is published nowhere. CI's existing image smoke test passes unchanged"
  - "With the external-mode setting, `docker compose up -d` starts the app only: no Caddy container, nothing bound on 80 or 443, and the app published on 127.0.0.1 at the port the settings name, never on another address (shown by `docker compose ps` and `ss -ltn` in a CI smoke test)"
  - "In external mode deploy/update.sh does not need or touch Caddy. It checks the app directly at http://127.0.0.1:<port>/login with the Host header set to LINKSINK_HOST and gets 200. Its existing guards still hold, console mail on a public name among them. In default mode its behaviour is unchanged"
  - "The deploy job (deploy.yml) works for both modes with no new required secret: it copies every file external mode needs and still checks https://<host>/login from GitHub"
  - "A request through a reverse proxy that appends to X-Forwarded-For (nginx's $proxy_add_x_forwarded_for) is keyed by the visitor's address, not the proxy's, and a client-sent X-Forwarded-For does not change the key (a unit or e2e test, or the smoke test with an nginx container)"
  - "deploy/SERVER.md gains case C, a machine that already runs a reverse proxy. It covers the settings, a ready nginx server block (HTTPS, http redirect, HSTS, client_max_body_size 20M, the four proxy headers) and the deploy secrets, and server.env.example documents the new settings. deploy/README.md and compose.yaml's comments say external mode exists"
  - "The ladder climbs green at the branch's HEAD"
depends_on: [T-0029]
blocked_by: null
created: 2026-12-10
started: 2026-12-10
finished: null
labels:
  bonsai.branch: t0031-external-proxy
  bonsai.ladder: []
  bonsai.allows: []
  bonsai.wants: []
  workflow.owner: builder
  workflow.model: opus
  workflow.feature: F-web-mvp
  workflow.milestone: "MVP"
  workflow.estimate_h: 3
---

# External reverse-proxy mode

## Context

The person, 2026-12-10: LinkSink goes on their VPS at `linksink.laststep.cloud`. That VPS already runs nginx on 80
and 443 for several apps, with one shared Let's Encrypt certificate. They chose (ADR-0006) to keep Caddy as LinkSink's
default and add a mode where the host's own proxy replaces it. T-0029's SSH deploy is used as it is. The VPS side
(DNS, certificate, nginx site, deploy user, `.env`) is done outside this repo, by the session that runs the server.

## Scope

- `compose.yaml` and any new file under `deploy/`: the mode switch, and the app's localhost port in external mode.
- `deploy/update.sh`: the external-mode branch.
- `.github/workflows/ci.yml`: an external-mode smoke test beside the existing one.
- `.github/workflows/deploy.yml`: only if external mode needs another file copied.
- `deploy/SERVER.md` (case C), `deploy/server.env.example`, `deploy/env.example`, `deploy/README.md`.

Not in scope: the app's code, unless the X-Forwarded-For check shows a real bug (then report it before fixing),
Caddy's own behaviour, backups (T-0020), and anything on the VPS.
