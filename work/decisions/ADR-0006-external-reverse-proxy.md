---
id: ADR-0006   # a decision record; every field and how to fill it: skill workflow:decision
title: Caddy stays LinkSink's default front; a host's own reverse proxy can replace it
status: accepted
date: 2026-12-10
scope: product
decided_by: person
superseded_by: null
---

# ADR-0006: Caddy stays LinkSink's default front; a host's own reverse proxy can replace it

## Context

ADR-0004 ships LinkSink as Docker Compose with Caddy in front, and Caddy takes ports 80 and 443. The person's VPS
(laststep.cloud, 2026-12-10) already runs nginx on 80 and 443 for several apps, with one shared certificate, so
LinkSink's Caddy cannot start there. `compose.yaml` publishes `443:443` with no setting to change it, and
`deploy/update.sh` needs the Caddy container (it compares the Caddyfile inside it, reads its local authority, and
checks the site through it). The person asked (2026-12-10 07:54 UTC) whether LinkSink should keep Caddy or switch to
nginx, and chose this record's decision after seeing both setups side by side (07:59 to 08:05 UTC: "okay lets start
the whole process then").

## Options

- **A. Caddy stays the default; an "external" mode turns it off** (chosen). One setting in `.env`. Self-hosters on a
  fresh machine keep one-command HTTPS, and a home-network machine keeps Caddy's own certificate. A host that already
  has a reverse proxy (nginx, Traefik) uses it.
- **B. Replace Caddy with nginx in the repo.** LinkSink would then have to ship certificate handling (certbot) for
  every user. That is more parts for everyone, and the local `https://localhost` setup would be lost.
- **C. Caddy behind the host's nginx.** Two proxies, two certificate systems, and client addresses through two hops.
  It still needs the same repo change, because 443 is fixed.

## Decision

LinkSink keeps Caddy as its default front, exactly as ADR-0004 has it. A setting in `.env` selects an external mode.
In that mode Caddy does not start, the app is published on `127.0.0.1` only, at a port the setting names, and the
host's own reverse proxy terminates HTTPS and forwards to it. Everything else is the same in both modes: the image,
the compose project, the data volume, `deploy/update.sh` and the GitHub deploy job.

The person's VPS runs LinkSink in external mode behind its nginx, at `linksink.laststep.cloud`.

## Consequences

- An existing `.env` with no new setting keeps today's behaviour, with Caddy on 80 and 443. The person's local stack and
  CI's smoke test stay as they are.
- In external mode the host's proxy is responsible for HTTPS, the http redirect, HSTS and upload size. `SERVER.md`
  gives a ready nginx block. It must append the visitor's address as the last `X-Forwarded-For` entry, which nginx's
  `$proxy_add_x_forwarded_for` does, because the app's sign-in rate limit reads that entry (`XFF_DEPTH=1`).
- Do not remove Caddy from the repo, and do not make external mode the default: both would break one-command HTTPS
  for a fresh machine. Do not publish the app on any address other than `127.0.0.1` in external mode. The app trusts
  the last `X-Forwarded-For` entry, so a client that reached it directly could choose its own rate-limit key.
- Both modes need testing: CI gains a smoke test for external mode.
