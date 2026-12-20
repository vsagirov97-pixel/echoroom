#!/bin/sh
# Starts the server, waits until it answers, then refreshes all public pages from the database.
# Why on EVERY start: prerendered pages are kept on disk, but "this data changed" marks live in
# the server's memory — after a restart a page could otherwise stay outdated. In Docker the image
# is also built without a database, so this replaces the initial content with the real one.
#   START_CMD — server command (default: the standalone server), PORT — its port (default 3000)
set -e
PORT="${PORT:-3000}"
${START_CMD:-node server.js} &
PID=$!
trap 'kill -TERM $PID 2>/dev/null' TERM INT
i=0
until curl -fsS "http://127.0.0.1:$PORT/api/health" >/dev/null 2>&1; do
  i=$((i+1)); [ "$i" -gt 90 ] && echo "[entrypoint] app did not become healthy" && break
  sleep 1
done
if [ -n "$CRON_SECRET" ]; then
  curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" "http://127.0.0.1:$PORT/api/internal/revalidate" >/dev/null \
    && echo "[entrypoint] pages refreshed from the database" \
    || echo "[entrypoint] WARNING: page refresh failed"
else
  echo "[entrypoint] WARNING: CRON_SECRET is not set — pages may be outdated after a restart"
fi
wait $PID
