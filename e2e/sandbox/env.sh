#!/bin/sh
# Runs "$@" with the env of Atlas's sandbox (atlas.json#sandbox), built from the free
# loopback ports Atlas picked for this run (ATLAS_PORT_<NAME>). Every sandbox command
# goes through it, so the API, the client, the personas and the scripted checks agree
# on one stack. Throwaway values only: the stack lives and dies with the sandbox.
set -eu

for name in WEB API DB REDIS; do
    eval "port=\${ATLAS_PORT_$name:-}"
    # shellcheck disable=SC2154 # assigned by the eval above
    case $port in
        '' | *[!0-9]*)
            echo "e2e/sandbox/env.sh: ATLAS_PORT_$name is not a port; run this under Atlas's sandbox (atlas sandbox up <checkout>)" >&2
            exit 2
            ;;
    esac
done

web="http://127.0.0.1:$ATLAS_PORT_WEB"

# development, not test: test silences the API's logs, which Atlas reads for server errors.
export NODE_ENV=development
export API_PORT="$ATLAS_PORT_API"
# scripts/datastores.mjs's containers.
export DATABASE_URL="postgresql://app:app@127.0.0.1:$ATLAS_PORT_DB/app"
export REDIS_URL="redis://127.0.0.1:$ATLAS_PORT_REDIS"
# Same origin: the browser reaches the API only through the client's /api proxy
# (vite.config.ts reads API_PORT), and better-auth trusts APP_URL alone.
export APP_URL="$web"
export BETTER_AUTH_SECRET=atlas-sandbox-only-0123456789abcdef0123456789
# The UI gates' Playwright config (sandbox.scripted) runs against this origin.
export GATES_ORIGIN="$web"

# Every outbound service unset, so the app skips it. A project adds its own here.
unset SENTRY_DSN SENTRY_CLIENT_DSN SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASS SMTP_FROM

exec "$@"
