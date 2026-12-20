#!/bin/sh
# Starts the server, waits until it answers, then refreshes all public pages from the
# database (the image was built without one). The server keeps running in the foreground.
set -e
node server.js &
PID=$!
trap 'kill -TERM $PID 2>/dev/null' TERM INT
i=0
until curl -fsS http://127.0.0.1:3000/api/health >/dev/null 2>&1; do
  i=$((i+1)); [ "$i" -gt 60 ] && echo "[entrypoint] app did not become healthy" && break
  sleep 1
done
if [ -n "$CRON_SECRET" ]; then
  curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" http://127.0.0.1:3000/api/internal/revalidate >/dev/null \
    && echo "[entrypoint] pages refreshed from the database" \
    || echo "[entrypoint] WARNING: page refresh failed"
else
  echo "[entrypoint] WARNING: CRON_SECRET is not set — pages may show initial content until edited in the admin"
fi
wait $PID
