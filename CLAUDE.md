# Starter — agent notes

The stack, CI and deploy conventions are the handbook's (`~/repos/handbook`:
`stack.md`, `ci.md`, `deploy.md`). Read the relevant one before changing the
stack, a workflow or the deploy. This file records what is specific to this
code, and where it departs from the handbook.

<!-- starter:begin -->
## Starting a project from this

This repository is a template. A new project is a copy of it, made once; it
gets none of the starter's later changes. Work through these steps in order,
then replace this whole section (down to the `starter:end` marker) with the
project's own notes.

1. **Create and initialise.** Create the repository from the template in the
   organisation the user names, and ask whether it is private: a private repo
   pays for its CI minutes.

   ```sh
   gh repo create <owner>/<name> --template Dr-Wade/starter --private --clone
   cd <name> && pnpm init-project <name> "Display name"
   ```

   `init-project` renames the `@starter/*` packages, the queue prefix, the
   database, the titles and the Infisical folder, picks a port band from the
   name, removes README's template blurb, runs `pnpm install`, lists what
   still says "starter", prints the two values Infisical's `local` folder
   needs, and deletes itself. It writes the display name into both
   locales: translate `app.name` in `fr.json` if it should differ.
2. **The worker.** Keep it only for slow work (mail, imports, webhooks,
   batch jobs). To remove it:
   - delete `services/worker`, `packages/queues`,
     `services/api/src/queues.module.ts` and
     `services/api/src/todos/todo-reminders.service.ts`;
   - `services/api`: drop `@nestjs/bullmq`, `bullmq`, `ioredis` and the
     queues package from `package.json`; `RedisModule` from `app.module.ts`;
     the Redis probe from `health/health.module.ts`; `REDIS_URL` from
     `config/app-config.ts`; the reminder calls and the `QueuesModule` import
     in `todos/`; the reminder test in `todos.integration.spec.ts`;
   - `Dockerfile`: the worker and queues `COPY` lines, the worker
     `pnpm deploy`, the `worker` target, the queues import in the API's check;
   - `release.yml`: the `worker` filter (and `DOKPLOY_WORKER_APP_ID` in the
     notes below); `.github/env-required/worker.json`, and `REDIS_URL` in
     `api.json`; `docker-compose.yaml`: the `redis` service; Redis in
     `scripts/datastores.mjs`, `scripts/preview.mjs`, `e2e/sandbox/env.sh` and
     both `ports` lists of `atlas.json`; workflows:
     `REDIS_URL`; `package.json`: `dev:worker`; `vitest.config.ts`: `worker`
     in the include glob; `pnpm-workspace.yaml`: `msgpackr-extract`;
     Infisical: the `worker` folder, and `REDIS_URL` wherever it is set;
   - this file and README: every paragraph about the worker, queues or Redis.

   Then `git grep -inE "worker|queue|redis|bullmq|smtp"` must show only
   what you meant to keep.
3. **The todo example.** Keep it as the reference until the first real
   resource works, then remove it:
   - `packages/schemas/src/todos.ts` and `todos.spec.ts`, and their export in
     `packages/schemas/src/index.ts`;
   - the `Todo` model and the `todos` relation on `User` in `schema.prisma`,
     then a migration that drops the table (`pnpm db:migration drop-todos`);
     the `Todo` export in `packages/database/src/index.ts`;
   - `services/api/src/todos/` and `TodosModule` in `app.module.ts`;
   - the client's `TodosPage.vue`, `TodoItem.vue` and `TodoItem.spec.ts`, the
     `todos` route in `router.ts`, the `todos` keys in both locales;
   - `e2e/todos.spec.ts` (replace it: `git rm` of the last spec removes `e2e/`);
   - the gates' world: the todos `e2e/gates/setup.ts` seeds and the `todos` page in
     `e2e/gates/pages.ts` become the new resource's (`pnpm test:gates`);
   - `pnpm openapi` to regenerate the spec and the client;
   - **rewrite "Adding a resource" below** against the new resource, and every
     other mention of todos in this file.

   Then `git grep -il todo` must show only migration history (never edit an
   applied migration) and the generated client.
4. **`renovate.json`.** It keeps the starter current. In a project, each
   Renovate PR runs the PR check: keep it only if the user wants that.
5. **Configuration in Infisical** (the handbook's `deploy.md` § Configuration).
   The repo stores no value and GitHub no secret, and the template names no
   Infisical instance or project: ask the user which project the new one
   belongs to (one per client; the user's own projects share one). Then:
   - **Agent:** set the Actions variables `INFISICAL_URL`,
     `INFISICAL_PROJECT_ID`, `INFISICAL_IDENTITY_ID` (the CI machine
     identity's id) and `DOKPLOY_VAULT_PROVIDER` (the Dokploy secrets
     provider for that project's `production`), copying them from another
     repo of the same project with `gh variable list`, and `DOKPLOY_URL` with
     one `DOKPLOY_<SERVICE>_APP_ID` per Dokploy application, once those exist.
     Never a `DOKPLOY_TOKEN` secret: the deploy reads it from Infisical's
     `ci:/`. Add `general.domain` (`INFISICAL_URL`) and
     `secrets-management.project-id` (`INFISICAL_PROJECT_ID`) to
     `.infisical.yaml`, as its comment shows.
   - **The user, in Infisical** (an agent never enters a value): add the repo
     and `main` to the CI identity's OIDC claims, or no workflow of the repo
     can log in; create the folders `/<name>` in `local` with the values
     `init-project` printed, and `/<name>/_shared`, `/<name>/api`,
     `/<name>/worker` in `production`, each app folder importing `_shared`.
     The names a deploy needs are in `.github/env-required/<service>.json`
     (`DATABASE_URL`, `REDIS_URL` and `APP_URL` in `_shared`,
     `BETTER_AUTH_SECRET` in `api`); the optional ones are in the schemas.
     Ask the user to do this; it blocks `pnpm env:pull` and the first deploy.
   - **Every developer machine**, once: the
     [Infisical CLI](https://infisical.com/docs/cli/overview) and
     `infisical login --domain <INFISICAL_URL>`. Then `pnpm env:pull` writes
     the root `.env` (mode 600, gitignored).
6. **Atlas.** `atlas.json` already says how to set the repo up, verify a
   change, run the sandbox and run a preview (§ Atlas below); Atlas only has
   to be told about the repo. Ask the user which Atlas instance serves the
   repo's owner (one control plane per client scope) and whether they want
   previews. Then, in that instance's console, an approver:
   - **Settings → Repositories**: adds the repo, unless an `owner/*` pattern
     there already covers its owner. The repo's page then shows whether
     `atlas.json` parses on the default branch.
   - **Settings → Previews**, if wanted: *Automatic previews* on brings one up
     for every open PR; *Only these repos*, when it is set, must list the repo.
     The preview host must also know the repo: a `[[repos]]` entry in its
     `preview` CLI config, with a clone there, which the user adds on that
     host. The recipe needs nothing else there but Docker: no secret.
   - **Settings → Journeys**, if wanted: the repo, for the nightly journeys
     against the sandbox. The UI check on Atlas's PRs needs no switch.

   And `ATLAS_BOT_LOGIN`, which the PR check reads to skip a head Atlas
   verified (the handbook's `ci.md` § Who verifies a PR): an organisation's
   repos see its organisation variable
   (`gh api repos/<owner>/<repo>/actions/organization-variables`), but a repo
   of a personal account needs it as a repository variable, the instance's bot
   login: `gh variable set ATLAS_BOT_LOGIN --body <login>`, copied from
   another repo of the same owner (`gh variable list`). Unset, every Atlas PR
   also runs the PR check on GitHub.
7. **Prove it.** `pnpm env:pull && pnpm db:up && pnpm db:deploy`, then
   `pnpm check`, `pnpm test:coverage` (the full suite's thresholds, which
   `check` does not run), `pnpm build && pnpm e2e`, `pnpm test:gates`, and
   `docker build --target api .` (and each other target).
8. **Release versions.** Every production release gets a `vX.Y.Z` tag and a
   GitHub Release from `release.yml`'s `release` job, its bump read from a
   label on the merged PR. Create the labels:

   ```sh
   gh label create release:major --color B60205 --description "Breaks or removes something people or systems rely on; needs coordinated action"
   gh label create release:minor --color FBCA04 --description "Something new users can see: a feature, page or field"
   gh label create release:patch --color 0E8A16 --description "Fixes, polish, internal work (the default; on a release PR it overrules the bump)"
   ```

   And tag the first commit that deploys to production (the first push to
   `main` once `DOKPLOY_URL` is set) before pushing it, so the job has a
   version to start from: `git tag v0.1.0 && git push origin v0.1.0`, or
   `v1.0.0` if it goes live straight away. Before `v1.0.0` a major bump counts
   as a minor; going to `v1.0.0` is a person writing it in the PR title.
9. **Replace this section** with the project's own notes: what it is for,
   its domain vocabulary, its environments, and anything here it does
   differently.
10. **Before the first push**, say what it will cost (see the handbook's
   `ci.md`): on a private repo every push to a PR or to `main` is a billed run.
<!-- starter:end -->

## Layout

| Path | What |
| --- | --- |
| `packages/schemas` | Zod schemas: the API contract, imported by the API (validation, OpenAPI) and the client (forms). |
| `packages/database` | Prisma schema, migrations, the generated client (`src/generated`, not committed). |
| `packages/queues` | Queue names, job payloads, `QUEUE_PREFIX`, the Redis client factory. |
| `packages/logger` | pino options shared by the API, the worker and scripts. |
| `services/api` | NestJS 12, `/api/*`. Swagger at `/api/docs`. |
| `services/worker` | NestJS application context running the BullMQ processors. No HTTP. |
| `services/client` | Vue 3 SPA: OpenVue 1 (the MIT fork of PrimeVue 4), Tailwind 4, TanStack Query, the generated SDK in `src/api`. |
| `e2e/` | Playwright journeys against the built client and the real API. |
| `e2e/gates/` | The UI gates' axe check, run by Atlas's `verify` (`pnpm test:gates`). |
| `scripts/services.mjs` | A private, migrated Postgres and Redis on free ports, for the gates and Atlas's `test`. |
| `scripts/datastores.mjs`, `scripts/preview.mjs`, `e2e/sandbox/` | Atlas's sandbox and preview (§ Atlas). |

## Commands

```sh
pnpm env:pull           # the root .env from Infisical (local); pull again after a change there
pnpm db:up              # Postgres + Redis in Docker, on the project's own ports
pnpm db:migrate         # prisma migrate dev: a migration from the schema, interactive
pnpm db:migration <name> # the same SQL without prompts, for agents; then pnpm db:deploy
pnpm dev                # builds the packages, then watches everything
pnpm check              # builds the packages, then lint + typecheck + tests: before every commit
pnpm openapi            # after changing an endpoint: re-export the spec, regenerate the client SDK
pnpm build && pnpm e2e  # Playwright, against vite preview and the built API
pnpm test:gates         # axe on a private copy of the app (Atlas verify)
```

The API and the client run on the project's ports (the schemas' and
`vite.config.ts`'s defaults, or `.env`); the dev server proxies `/api` to the
API, the way the reverse proxy does in production. One `.env` at the root
serves every service. It is written by `pnpm env:pull` from Infisical's
`local` environment (folder in `.infisical.yaml`) and never edited by hand: a
change goes in Infisical, then pull again. `infisical run -- pnpm dev` reads
the same folder without a file.

## UI gates

The handbook's `ci.md` § UI gates. The design-system lint is the `ui` block in
`eslint.config.js`, part of `pnpm lint`: a colour goes in `theme.ts` and the pages use
its tokens. Axe runs in Atlas's `verify` (`atlas.json`), not in CI:
`pnpm test:gates` (`e2e/gates/run.mjs`) starts a private copy of the app on free ports:
Postgres and Redis through `scripts/services.mjs` (its own Docker Compose project, or the
running services named by `SERVICES_DATABASE_URL` / `SERVICES_REDIS_URL`), the build, the
API and `vite preview`. `setup.ts` signs a user up and seeds what the pages show; then
`a11y.spec.ts` runs axe, WCAG 2.1 A + AA, on every page in `pages.ts`, desktop and phone.
A new page goes in `pages.ts` (and its data in `setup.ts`). Exit 1 is a failed gate, 3 an
environment that did not come up (no Docker, a failed build).

Atlas's `test` runs the same way: `node scripts/with-services.mjs pnpm test`.

## Atlas

`atlas.json` (Memento-IT/atlas `docs/atlas-json.md`) holds four recipes, read from the
base branch: `setup` installs and builds the packages, `verify` runs the lint, the
typecheck, the tests and the gates (above). The other two start the app; both run
Postgres and Redis through `scripts/datastores.mjs`, throwaway containers attached to the
process Atlas stops, on ports Atlas picks, so copies never collide.

- **`sandbox`**: the copy Atlas's UI check and journeys use, one per run on loopback. Its
  `start` is the datastores, `e2e/sandbox/api.sh` (migrations, then the built API) and
  `vite preview`, each under `e2e/sandbox/env.sh`, which builds the env from Atlas's
  ports and leaves every outbound service unset. The persona signs up a new account
  (`e2e/sandbox/persona.mjs`); the UI gates' Playwright config is its `scripted` check.
  When the app gains roles, seeded data or an outbound service, the personas, the seed
  and the `limits` follow: a stub on a sandbox port, never a real service.
- **`preview`**: a branch on the preview host's tailnet, for people to try.
  `scripts/preview.mjs` is its one `start`: the datastores, the migrations, the built API,
  then Vite's dev server once the API is ready; when one of them exits the preview stops.
  Each preview has its own empty database (`isolated`: several PRs can have one at once),
  and `stop` removes containers a SIGKILL left behind.

Try them from a checkout: `atlas sandbox up .`, and the line at the top of
`scripts/preview.mjs`.

## Adding a resource

Copy the shape of `todos`, one layer at a time:

1. **Contract.** Zod schemas in `packages/schemas`, each with
   `.meta({ id: "Name" })`: the id names it in the OpenAPI document and in the
   generated client.
2. **Table.** A model in `schema.prisma`, then a migration. A person runs
   `pnpm db:migrate --name <what>`; an agent runs `pnpm db:migration <what>`
   (writes the SQL from the schema, without prompts) and then `pnpm db:deploy`.
   `migrate dev` prompts whenever data would be lost, and Prisma refuses
   `migrate reset` from an agent without the user's consent: ask, never set
   the consent variable yourself. A migration must leave the previous release
   working (add, backfill, remove later).
3. **API.** A module with a thin controller and a service. Parameters take
   their schema (`@Body({ schema: X })`, `@Param("id", { schema: z.uuid() })`):
   Nest's built-in `StandardSchemaValidationPipe` validates them and Swagger
   documents them. Responses declare theirs with
   `@ApiOkResponse({ standardSchema: X })`. Map rows to the response type
   explicitly (`toTodo`): dates become ISO strings, internal columns stay out.
4. **Scope.** Every query names its owner in the `where` (`{ id, userId }`).
   Another user's row must answer exactly like a missing one: 404.
5. **Client.** `pnpm openapi`, then use the generated `xxxOptions()` /
   `xxxMutation()` with TanStack Query. Forms use `useForm` with the contract's
   schema and `FormField` for the label, hint and error wiring (an OpenVue
   `Select` takes `aria-labelledby` from its `labelId`).
6. **Tests.** Service logic against the real database through HTTP
   (`todos.integration.spec.ts`); components against props and events
   (`TodoItem.spec.ts`); Playwright only for a journey across pages. A new page
   goes in the UI gates (`e2e/gates/pages.ts`).

## Conventions that are not obvious from the code

- **Every constructor parameter has `@Inject(Token)`.** Vitest (oxc) emits no
  decorator metadata, so Nest could not resolve types without it.
- **The API runs its `tsc` output in development too.** Swagger reads route
  parameters from `design:paramtypes`, which only `tsc` emits; under tsx or
  esbuild, `/api/docs` and `openapi.json` would lose every body and path
  parameter.
- **Generated, never edited:** `services/client/src/api/` and
  `services/api/openapi.json`. Both are committed, so the client builds
  without a running API; CI fails when they are stale.
- **Configuration is read on first use** (`AppConfig`, `WorkerConfig`), and
  the Zod schema there is the list of variables: there is no `.env.example`.
  Optional integrations (Sentry, SMTP) do nothing when unset, so the app boots
  and tests run with an empty environment. A setting that differs between
  environments has no default in production (`REQUIRED_IN_PRODUCTION`:
  `APP_URL`, and `BETTER_AUTH_SECRET` for the API), so a deploy without it
  refuses to start. A variable a deploy must set also goes in
  `.github/env-required/<service>.json` (the config spec fails until the two
  agree), and its value in each Infisical environment: the schema is an
  agent's change, the value a person's.
- **One Redis client per process**, created by `createRedisClient` and closed
  on shutdown. BullMQ 6 in an ES module cannot build its own from options.
- **Every queue and worker uses `QUEUE_PREFIX`.** Through
  `BullModule.forRootAsync`, never a bare `new Queue()`. On a shared Redis, two
  projects without their own prefix take each other's jobs.
- **Jobs are wake-up calls; the database is the truth.** A processor re-reads
  the row and does nothing if it changed since the job was queued.
- **Same origin everywhere.** The client calls `/api/...`; no API URL is
  baked into a build. Runtime settings come from `GET /api/config`.
- **i18n:** every string goes through `t()`, in `en.json` and `fr.json`. Zod's
  messages follow the same locale.
- **Formatting is the linter's** (`@drwade/eslint-config`): `pnpm lint:fix`.

## Versions held back on purpose

| What | Held at | Why | Lift when |
| --- | --- | --- | --- |
| Root `typescript` | 6.0 | typescript-eslint runs from the root and supports < 6.1. The workspaces use 7. | typescript-eslint supports TypeScript 7 |
| `vue-tsc` via `scripts/vue-tsc.mjs` | — | vue-tsc patches the JavaScript compiler, which TypeScript 7 does not ship; the script hands it `@typescript/typescript6`. | vue-tsc runs on TypeScript 7: call it directly |
| `@hey-api/openapi-ts` | a `next` snapshot | 0.99.0 crashes on TypeScript 7 (`ts.SyntaxKind` is gone). | A stable release supports TypeScript 7 |

## CI and deploy

Shaped by the handbook's `ci.md` and `deploy.md`:

- `pr-check.yml`: one job, only what the PR touches, no coverage, no E2E.
- `suite.yml`: the full suite, with coverage thresholds and E2E. Runs on every
  push to `main` (through `release.yml`) and on a PR labelled `full-ci`.
- `release.yml`: beside the full suite, one image per changed service
  (`docker build --target api|worker|client`) to
  `ghcr.io/<owner>/<repo>/<service>` (lower-cased: registries refuse capitals),
  pushed as `ci-<sha>`; once the suite passed, the deploy job tags it `<sha>`
  and `latest` (a re-tag, not a rebuild) and redeploys it in Dokploy. It needs the
  variables `DOKPLOY_URL`, `DOKPLOY_API_APP_ID`, `DOKPLOY_WORKER_APP_ID`,
  `DOKPLOY_CLIENT_APP_ID`, `DOKPLOY_VAULT_PROVIDER`, `INFISICAL_URL`,
  `INFISICAL_PROJECT_ID` and `INFISICAL_IDENTITY_ID`, and no secret: the job logs in to Infisical with its
  GitHub OIDC token and reads `DOKPLOY_TOKEN` from `ci:/`. Without
  `DOKPLOY_URL` it stops after the suite. **Versions:** `version` works out
  the release's `vX.Y.Z` from the merged PR (a `release:*` label, else a
  version or `(major|minor|patch)` in its title, else a patch) and the deploy
  also tags the images it promotes with it, never holding a deploy back; once
  every deploy passed, `release` tags the commit and publishes the GitHub
  Release.

In Dokploy, one application per service, its source the image's `latest` tag.
The domain routes `/api` to the API on port 3000, everything else to the client
on port 80. **Dokploy's env is written by the deploy, never by hand**: before
each redeploy of the API or the worker, the deploy step writes its env as one
vault reference per secret in Infisical's `production` folder
`/starter/<service>` (which imports `/starter/_shared`), and fails first when
the folder lacks a name in `.github/env-required/<service>.json`. The client
reads no variable. The API and the worker take `DATABASE_URL`, `REDIS_URL` and
`APP_URL` (in `_shared`); the API also takes `BETTER_AUTH_SECRET` (and
optionally `SENTRY_DSN`, `SENTRY_CLIENT_DSN`), the worker the `SMTP_*`
variables. The API applies pending migrations when it starts.

Dokploy deploys start-first by default, and the images' `HEALTHCHECK` is what
makes that drop no requests: Swarm waits for the new API or client container to
be healthy before stopping the old one. Leave their *Update Config* at the
default or set it to start-first with rollback. Postgres and Redis are set to
**stop-first** explicitly (*Advanced → Swarm Settings → Update Config* and
*Rollback Config*) and keep their data on a named volume; Redis runs with the
command `docker-entrypoint.sh redis-server --appendonly yes`. Both Node services
exit cleanly on `SIGTERM` (see their `main.ts`). See the handbook's `deploy.md`,
*Redeploying without downtime*.
