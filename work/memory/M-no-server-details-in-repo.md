---
format: bonsai.memory/1   # fields: bonsai check --schema bonsai.memory; how to fill: skill base:memory
id: M-no-server-details-in-repo
title: Nothing about the person's servers goes in this public repository
kind: feedback
updated: 2026-12-10
source: "the person, 10 Dec 2026"
labels: {}
---

This repository is public (github.com/LastStep/LinkSink, AGPL-3.0). Nothing about the person's own servers goes in
it: no provider, address, user names, folders, config files, backups, SSH setup or other apps on the machine. The app's
public domain is fine.

**Why:** the person, on seeing a hand-over note describing the VPS staged for a push: "nothing like that should be
in a public open source repo". The note was deleted before it was pushed.

**How to apply:** STATE, run reports, notes, briefs and commit messages say "the person's VPS" and point to
deploy/SERVER.md for the generic setup. Before any push, scan what is staged for server details. A session that needs
them asks the person or reads the server, with the person's word, and writes them nowhere in the repository.
