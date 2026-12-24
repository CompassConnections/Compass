# AGENTS.md

Compass ([compassmeet.com](https://compassmeet.com)) is a transparent platform for forming deep, authentic
1-on-1 connections: a Yarn-workspaces monorepo with a Next.js web app, an Express API, Capacitor shells for
Android and iOS, and shared TypeScript packages.

**The instructions for AI assistants are in the `CLAUDE.md` files, whatever the assistant.** This file used
to hold a second copy of them and drifted; it is now only a pointer.

1. Read the root [`CLAUDE.md`](CLAUDE.md): the workspaces, the commands, the conventions that hold across
   packages, and the index of every doc under `docs/`.
2. Read the `CLAUDE.md` of the package you are changing ([`web/`](web/CLAUDE.md),
   [`backend/api/`](backend/api/CLAUDE.md), [`common/`](common/CLAUDE.md) and the others listed in the root
   file).
3. Before designing a change, check it against the three docs that hold how Compass decides:
   - [`docs/product-principles.md`](docs/product-principles.md): what to build and what to refuse, the ideas
     already turned down, and what needs a members' vote;
   - [`docs/ui-guidelines.md`](docs/ui-guidelines.md): how the interface looks and reads;
   - [`docs/threat-model.md`](docs/threat-model.md): what is protected, from whom, where authorization
     happens, and what is public on purpose.

Three rules are worth repeating here because breaking them cannot be undone: never run anything against
production, never commit a security finding to this public repository, and never string-concatenate SQL.
