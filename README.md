# Starter

<!-- starter:begin -->
A template for a new project on the [handbook](https://github.com/Dr-Wade/handbook)'s
stack, with a small to-do app that runs through every layer: Prisma model, NestJS
module, Zod contract, OpenAPI, generated client, TanStack Query, OpenVue page, a
BullMQ job, and tests at each level.

Start a project from it: `gh repo create <owner>/<name> --template Dr-Wade/starter`,
then `pnpm install && pnpm init-project <name>`. [`CLAUDE.md`](CLAUDE.md) has the
whole procedure, and an agent can follow it on its own.

The template's `.infisical.yaml` names no Infisical instance or project: to run
the template itself, log in to your instance and set `INFISICAL_PROJECT_ID` in
your shell.
<!-- starter:end -->

## Develop

Needs Node 26, pnpm (the version in `package.json`), Docker and the
[Infisical CLI](https://infisical.com/docs/cli/overview), logged in once
(`infisical login --domain <instance>`; `.infisical.yaml` names the project,
the environment and the folder).

```sh
pnpm install
pnpm env:pull            # the root .env from Infisical's local environment
pnpm db:up && pnpm db:migrate
pnpm dev                 # or, without a .env: infisical run -- pnpm dev
```

The configuration lives in Infisical, never in the repo: the services' Zod
schemas (`services/api/src/config/app-config.ts`, `services/worker/src/config.ts`)
list the variables. The app is on the `CLIENT_PORT` (4311 unless set), the
API's documentation on `/api/docs`. `pnpm check` runs lint, typecheck and tests.

| | |
| --- | --- |
| API | NestJS 12, Prisma 7, better-auth, BullMQ 6, Zod 4 |
| Client | Vue 3.5, OpenVue 1, Tailwind 4, TanStack Query, vue-i18n |
| Tests | Vitest 5, Playwright |
| Deploy | Docker images on GHCR, Dokploy |

See [`CLAUDE.md`](CLAUDE.md) for the conventions and how a resource is added.
