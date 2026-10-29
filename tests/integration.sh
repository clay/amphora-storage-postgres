#!/bin/bash

TESTDIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
REPOROOT="$TESTDIR/../"

cd "$TESTDIR"
docker compose up -d --wait \
    && (cd "$REPOROOT" && npm run integration-ci)
status=$?

docker compose down
# the result of the tests, not of docker compose down
exit $status
