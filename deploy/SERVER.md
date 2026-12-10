# Running LinkSink on another Docker machine

This is for running LinkSink somewhere other than the computer you develop on. That machine needs no source code
and builds nothing: it runs the image GitHub publishes, `ghcr.io/laststep/linksink`, from a few small files
(`compose.yaml`, `deploy/Caddyfile`, `deploy/compose.external.yaml`, `deploy/update.sh` and `.env`). For trying it on
this computer, see `deploy/README.md` instead.

There are three cases, and the steps say where they differ:

- **A. A server with a domain**, e.g. a VPS reached at `links.example.com`. Caddy gets a real certificate from
  Let's Encrypt, mail is sent through Resend, and LinkSink answers on every address of the server.
- **B. Another machine on your home network, with no domain**, e.g. a spare PC or a NAS at `192.168.1.20`. Caddy
  makes its own certificate, so each browser warns once (or never, once you trust it), and mail can stay in the log.
- **C. A server that already runs a reverse proxy** (nginx, Traefik) on ports 80 and 443 for other sites, e.g. a VPS
  serving several apps from one certificate. LinkSink runs in external mode (ADR-0006): its Caddy stays off, the app
  listens on `127.0.0.1` only, and the server's own proxy handles HTTPS and forwards visitors to it. Mail through
  Resend, as in case A.

## Once, on GitHub: make the image public

GitHub publishes the image each time `main` is pushed (the `ci` workflow, job `publish`). A new package on GitHub
starts private, even in a public repository, and a private image needs a login on every machine. Make it public
once, after the first publish:

1. Open https://github.com/LastStep?tab=packages and choose **linksink**.
2. **Package settings** (on the right), then at the bottom, **Change visibility**, **Public**, and type the name to
   confirm. This cannot be undone; the image holds nothing secret (no settings, no data).

To keep it private instead: make a GitHub token (classic) with only `read:packages`, and on each machine run
`docker login ghcr.io -u LastStep` once, giving the token as the password.

## What the machine needs

- **Linux on a 64-bit Intel or AMD processor** (amd64). The image is not built for ARM (a Raspberry Pi, an ARM VPS,
  an Apple Silicon Mac): there, copy the whole LinkSink folder instead and use `docker compose up -d --build`.
- **Docker Engine with the compose plugin**: `docker compose version` answers. On a fresh server:
  `curl -fsSL https://get.docker.com | sh`. Also `curl`, which most systems have.
- About 1 GB of free memory and 2 GB of disk.
- **Case A:** the domain's DNS record (A, and AAAA if the server has IPv6) pointing at the server, and ports 80 and
  443 open to the internet in every firewall in front of it (the cloud provider's too). Let's Encrypt checks the
  name through port 80.
- **Case B:** a fixed address on the home network (a DHCP reservation in your router), and ports 80 and 443 free on
  that machine.
- **Case C:** the domain's DNS record pointing at the server, the proxy already answering on 80 and 443, a
  certificate that covers the domain (the server's own, e.g. from certbot), and one free port on `127.0.0.1` for
  LinkSink, e.g. `3100` (`ss -ltn | grep :3100` prints nothing).

## 1. Get the files

On the machine, in a folder of your choosing (here `~/linksink`):

```bash
mkdir -p ~/linksink/deploy && cd ~/linksink
base=https://raw.githubusercontent.com/LastStep/LinkSink/main
curl -fsSLo compose.yaml "$base/compose.yaml"
curl -fsSLo deploy/Caddyfile "$base/deploy/Caddyfile"
curl -fsSLo deploy/compose.external.yaml "$base/deploy/compose.external.yaml"
curl -fsSLo deploy/update.sh "$base/deploy/update.sh"
curl -fsSLo .env "$base/deploy/server.env.example"
chmod 600 .env
```

That is the whole install: `compose.yaml` names the image, `deploy/Caddyfile` is Caddy's setup,
`deploy/compose.external.yaml` turns Caddy off in case C (and changes nothing until `.env` names it),
`deploy/update.sh` updates it later, and `.env` holds the settings. Never use `deploy/env.example` on another machine: it is set up for
this computer only (console mail, port 8080, reachable from itself only).

## 2. Write the settings

Open `.env` (`nano .env`). Each setting has a comment above it.

| Setting                   | A. Server with a domain                               | B. Home network, no domain                                                                                                          |
| ------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `LINKSINK_HOST`           | the domain, e.g. `links.example.com`                  | the machine's address, e.g. `192.168.1.20`, or a local name such as `nas.local` (never a bare `nas`: Caddy would ask Let's Encrypt) |
| `LINKSINK_LISTEN`         | empty                                                 | empty                                                                                                                               |
| `LINKSINK_HTTP_PORT`      | `80`                                                  | `80`                                                                                                                                |
| `LINKSINK_AUTH_SECRET`    | `openssl rand -base64 32`, or the old machine's value | the same                                                                                                                            |
| `LINKSINK_MAIL_TRANSPORT` | empty (Resend)                                        | empty (Resend), or `console`                                                                                                        |
| `LINKSINK_RESEND_API_KEY` | your Resend API key                                   | the key, unless `console`                                                                                                           |
| `LINKSINK_MAIL_FROM`      | e.g. `LinkSink <mail@links.example.com>`              | the same, unless `console`                                                                                                          |

To fill in the secret in one go: `sed -i "s|^LINKSINK_AUTH_SECRET=.*|LINKSINK_AUTH_SECRET=$(openssl rand -base64 32)|" .env`.
If you will move your links from this computer (step 4), copy its `LINKSINK_AUTH_SECRET` instead.

**Mail.** Resend sends mail only from a domain you have verified in Resend (resend.com, Domains). `console` prints
each mail, sign-in and reset links included, to `docker compose logs app`, which anyone who can run Docker on that
machine can read. That is acceptable on a home machine only you use, and never on a server: `deploy/update.sh`
refuses to run with `console` on a public domain.

### Case C: the settings, and the server's proxy

In `.env`, set `LINKSINK_HOST` to the domain (`linksink.example.com`), the secret and Resend's three lines as in case
A, and uncomment the two external-mode lines at the end of the file:

```bash
COMPOSE_FILE=compose.yaml:deploy/compose.external.yaml
LINKSINK_APP_PORT=3100
```

`COMPOSE_FILE` makes every `docker compose` command in this folder (and `deploy/update.sh`) add
`deploy/compose.external.yaml`: Caddy never starts, and the app is published on `127.0.0.1:3100` only, never on
another address, so nothing outside the server reaches it except through the proxy. `LINKSINK_LISTEN` and
`LINKSINK_HTTP_PORT` then do nothing. On a machine where LinkSink already ran with its Caddy, run
`docker compose down` (the data stays) before adding the two lines, so that Caddy's container stops too. To go back,
delete the two lines and run `sh deploy/update.sh`.

The proxy then owns what Caddy did: HTTPS, the redirect from http, HSTS and the upload size. For nginx, one file,
e.g. `/etc/nginx/sites-available/linksink` (put your domain, certificate paths and port in):

```nginx
# LinkSink (deploy/SERVER.md, case C): HTTPS here, the app on 127.0.0.1:3100.
server {
    listen 80;
    listen [::]:80;
    server_name linksink.example.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    listen [::]:443 ssl;
    server_name linksink.example.com;

    ssl_certificate     /etc/letsencrypt/live/example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/example.com/privkey.pem;

    add_header Strict-Transport-Security "max-age=31536000" always;
    # An import uploads at most 20 MB.
    client_max_body_size 20M;

    location / {
        proxy_pass http://127.0.0.1:3100;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Then `ln -s /etc/nginx/sites-available/linksink /etc/nginx/sites-enabled/`, `nginx -t` and `systemctl reload nginx`.
Keep `Host $host` (the app builds its links from it) and keep the visitor's own address last in `X-Forwarded-For`:
LinkSink limits sign-in attempts per visitor and reads that last entry, which `$proxy_add_x_forwarded_for` writes.
Another proxy (Traefik, Apache, Caddy of your own) needs the same four headers and the same 20 MB limit.

## 3. Start it

```bash
sh deploy/update.sh
```

It pulls the image, starts LinkSink, waits until it is healthy and checks that `https://<LINKSINK_HOST>/login`
answers. In case C it checks the app itself instead, at `http://127.0.0.1:<LINKSINK_APP_PORT>/login` with your domain
as the Host, and never touches Caddy; check the proxy yourself with `curl -I https://<LINKSINK_HOST>/login` (200,
with a `strict-transport-security` line). The first time takes a minute or two (the image is about 500 MB). It ends with
`update: LinkSink runs ghcr.io/laststep/linksink:latest at https://<your host>`. The plain commands do the same
without the checks: `docker compose pull`, then `docker compose up -d`.

Then open `https://<LINKSINK_HOST>` and sign up (once: LinkSink has one account, and sign-up closes after). With
`console` mail, find the confirm link with `docker compose logs app | grep verify-email`.

**Case B, the certificate warning.** Each browser warns on the first visit ("Your connection is not private").
Choose Advanced, then Proceed. For a local name or an address LinkSink never sends the header (HSTS) that would make
a browser refuse this, so you always can.
To stop the warning for good, trust Caddy's own authority on each device. Copy it out with
`docker compose cp caddy:/data/caddy/pki/authorities/local/root.crt linksink-root.crt`, then on Windows run
`certutil -user -addstore Root linksink-root.crt`; on a Mac open it and set it to Always Trust in Keychain Access; on
a phone, install it as a CA certificate in the security settings (iPhone: then turn it on under General, About,
Certificate Trust Settings).

**If it does not start**, `docker compose logs app` and `docker compose logs caddy` (not in case C) say why; `deploy/README.md`
("If it does not start") lists the usual messages. For case A, Caddy's log shows the certificate request: a
`challenge failed` there means the domain does not point at this server yet, or port 80 is closed.

## 4. Move your links from this computer (optional)

Your account and links live in the Docker volume `linksink_data`. Copy it into a file, carry the file over, and
unpack it into the new machine's volume before LinkSink starts there for the first time.

On **this computer**, in the LinkSink folder:

```bash
docker compose stop app
docker run --rm -v linksink_data:/data:ro -v "$PWD":/backup alpine:3.22 tar -czf /backup/linksink-data.tar.gz -C /data .
docker compose start app
scp linksink-data.tar.gz <user>@<the other machine>:linksink/
```

On **the other machine**, in its LinkSink folder, after steps 1 and 2 (with this computer's `LINKSINK_AUTH_SECRET`)
and instead of step 3:

```bash
docker compose pull
docker compose create
docker run --rm -v linksink_data:/data -v "$PWD":/backup alpine:3.22 tar -xzf /backup/linksink-data.tar.gz -C /data
sh deploy/update.sh
```

`docker compose create` makes the empty volumes without starting anything; the next line fills `linksink_data`. Then
sign in with your usual email and password: every link, tag and project is there. Each device signs in again, since
the address changed. Delete `linksink-data.tar.gz` from both machines once it works: it holds your whole account.

If LinkSink already ran on the new machine, remove its data volume first, which deletes the account and links in it:
`docker compose down`, then `docker volume rm linksink_data`, then the four lines above. Not `docker compose down -v`:
that also deletes Caddy's volumes, its certificates among them, and on a home machine Caddy then makes a new local
authority that every device has to trust again.

## 5. Update it

```bash
cd ~/linksink && sh deploy/update.sh
```

With no image named, it runs the image `.env` names in `LINKSINK_IMAGE`, pulled again, and
`ghcr.io/laststep/linksink:latest` while that line is empty: a fresh machine follows `latest`.

Naming an image pins the machine to it: `sh deploy/update.sh ghcr.io/laststep/linksink:sha-1a2b3c4` (each commit on
`main` has one; a release tag `v1.2.0` publishes `:1.2.0`) runs that image and, once it answers, writes it into
`.env` as `LINKSINK_IMAGE`. From then on a plain `sh deploy/update.sh` stays on it. Every deploy from GitHub (step 6)
pins the machine the same way, to that commit's `sha-` image. To move a pinned machine to the newest image, name
`latest`, which also makes later plain runs follow `latest` again:

```bash
sh deploy/update.sh ghcr.io/laststep/linksink:latest
```

Older LinkSink images are removed once the new one answers. To update `compose.yaml` and the Caddyfile too, fetch
them again as in step 1 (not `.env`).

Your data stays in the volume through every update. `docker compose down -v` deletes it, with Caddy's certificates.

## 6. Deploy from GitHub on every push (cases A and C)

Once this is set up, each push to `main` that passes CI also updates the server: the `deploy` workflow signs in over
SSH, copies `compose.yaml`, the Caddyfile, `compose.external.yaml` and `update.sh` into the server's folder, runs
`deploy/update.sh` with that commit's image, and checks `https://<domain>/login` from GitHub. Case C needs nothing
more: the server's `.env` picks the mode, and the check from GitHub goes through the server's own proxy. Until the secrets below exist, it skips with a
notice ("Deploy skipped") and CI stays green. You can also run it by hand for any published tag: GitHub, Actions,
**deploy**, **Run workflow**, and type the tag (`latest`, `1.2.0` or `sha-1a2b3c4`).

1. **On your computer**: a key pair for GitHub, with no passphrase. The second line prints its public half, one line
   starting `ssh-ed25519`: copy it.

   ```bash
   ssh-keygen -t ed25519 -N '' -C linksink-deploy -f linksink-deploy
   cat linksink-deploy.pub
   ```

2. **On the server**, as root (`sudo -i`): a user for deploys, allowed to run Docker, with that key as its only way
   in (it has no password). Membership of the `docker` group is as good as root on that machine, so the key is for
   this alone. Put the line you copied in place of `ssh-ed25519 AAAA... linksink-deploy`:

   ```bash
   adduser --disabled-password --gecos '' deploy
   usermod -aG docker deploy
   install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
   echo 'ssh-ed25519 AAAA... linksink-deploy' > /home/deploy/.ssh/authorized_keys
   chown deploy:deploy /home/deploy/.ssh/authorized_keys
   chmod 600 /home/deploy/.ssh/authorized_keys
   ```

   Then do steps 1 to 3 as that user (`su - deploy`), so the folder is `/home/deploy/linksink`.

3. **On your computer** again: check the key works, and record the server's own key for GitHub.

   ```bash
   ssh -i linksink-deploy deploy@links.example.com docker ps
   ssh-keyscan -t ed25519 links.example.com > linksink-known-hosts
   ```

   The first line should list LinkSink's containers: two, or in case C one (the app).

4. **On GitHub**: the repository, **Settings**, **Secrets and variables**, **Actions**, **New repository secret**,
   once for each:

   | Name                 | Value                                                                           |
   | -------------------- | ------------------------------------------------------------------------------- |
   | `DEPLOY_HOST`        | the domain, the same as `LINKSINK_HOST`: `links.example.com`                    |
   | `DEPLOY_USER`        | `deploy`                                                                        |
   | `DEPLOY_SSH_KEY`     | the whole of the file `linksink-deploy` (the private key)                       |
   | `DEPLOY_PATH`        | the folder on the server: `/home/deploy/linksink`                               |
   | `DEPLOY_KNOWN_HOSTS` | the whole of the file `linksink-known-hosts`, so GitHub never trusts a stranger |
   | `DEPLOY_PORT`        | only if SSH is not on port 22                                                   |

   Then delete `linksink-deploy` from your computer, or keep it in your password manager.

To check it: GitHub, Actions, **deploy**, **Run workflow** with `latest`. The run's summary ends with
`Deployed latest to https://links.example.com`.

## 7. Check the address LinkSink sees (cases A and C)

LinkSink limits sign-in attempts per visitor address, so it must see each visitor's own address, not one address
for everyone. Sign in from your phone over mobile data (not your home Wi-Fi), then on the server:

```bash
docker compose exec app node -e "const D=require('better-sqlite3'); for (const s of new D('/data/linksink.db',{readonly:true}).prepare('select ip_address, user_agent from session order by created_at desc limit 3').all()) console.log(s.ip_address, s.user_agent)"
```

The newest line should show your phone's public address (search "what is my IP" on the phone). If it shows an
address like `172.18.0.1` instead, Docker is hiding visitors' addresses, typically for visitors over IPv6 when
Docker's IPv6 is off: write that down for T-0020, and LinkSink still works meanwhile. In case C an address like
`127.0.0.1` or the server's own means the proxy is not sending `X-Forwarded-For` as above.

## What is where

| Thing                       | Where                                                                                                    |
| --------------------------- | -------------------------------------------------------------------------------------------------------- |
| Settings                    | `.env` in the LinkSink folder (example: `deploy/server.env.example`)                                     |
| The image it runs           | `LINKSINK_IMAGE` in `.env`; `ghcr.io/laststep/linksink:latest` when empty                                |
| Account, links, page images | the volume `linksink_data`                                                                               |
| Certificates                | the volume `linksink_caddy_data`; in case C, wherever the server's proxy keeps its own                   |
| Logs                        | `docker compose logs app`, `docker compose logs caddy` (none in case C)                                  |
| Stop, start, remove         | `docker compose stop`, `start`, `down` (data stays); `down -v` deletes the data and Caddy's certificates |

Backups of the volume (Litestream and restic) are not set up yet: that is T-0020. Until then, the file from step 4
is a backup: make one now and then the same way.
