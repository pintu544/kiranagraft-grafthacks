#!/usr/bin/env sh
set -eu
# Run from the project root after installing the Graftcode CLI (`gg`).
# These commands host the plain receiver modules. Registry/project commands may vary by account.
gg --runtime python receivers/python/forecaster.py &
PY_PID=$!
gg --runtime nodejs receivers/node/order-service/index.js &
NODE_PID=$!
trap 'kill "$PY_PID" "$NODE_PID" 2>/dev/null || true' INT TERM EXIT
wait
