#!/bin/sh
# Runs the idempotent database setup (create/update tables, seed the catalog,
# ensure the admin user) before starting the server.
# Set RUN_DB_SETUP=false to skip it.
set -e

if [ "${RUN_DB_SETUP:-true}" != "false" ] && { [ -n "$DATABASE_URL" ] || [ -n "$MYSQL_HOST" ]; }; then
  echo "[entrypoint] Running database setup…"
  # Never block the website from starting if the database is not reachable yet:
  # the site falls back to the bundled catalog and the setup runs again on the next start.
  node scripts/db-setup.mjs || echo "[entrypoint] WARNING: database setup failed — the site will start anyway."
else
  echo "[entrypoint] Skipping database setup (no DATABASE_URL / MYSQL_HOST or RUN_DB_SETUP=false)."
fi

exec "$@"
