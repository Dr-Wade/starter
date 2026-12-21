#!/bin/sh
# The sandbox's API (atlas.json#sandbox.start, under e2e/sandbox/env.sh): apply the
# migrations once Postgres answers, then become the API built in `prepare`.
#
# The migrations run here, not in `prepare`, because the datastores are a start process
# (scripts/datastores.mjs) and Atlas runs every prepare command before any of them.
# A failure exits this process, which fails the sandbox with this output.
set -eu

# Postgres restarts once after initdb, and Docker's port accepts connections before the
# server does: retry for up to a minute and a half, then show the last attempt's output.
n=1
until out=$(pnpm db:deploy 2>&1); do
    if [ "$n" -ge 90 ]; then
        printf '%s\n' "$out" >&2
        exit 1
    fi
    n=$((n + 1))
    sleep 1
done

exec node services/api/dist/main.js
