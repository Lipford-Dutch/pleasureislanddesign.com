#!/bin/sh
# Runs once on first DB init. App connects as least-privilege `pid_app` (DML only, no DDL).
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -v app_pw="$APP_DB_PASSWORD" <<'SQL'
CREATE ROLE pid_app LOGIN PASSWORD :'app_pw' NOSUPERUSER NOCREATEDB NOCREATEROLE;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO pid_app;
ALTER DEFAULT PRIVILEGES FOR ROLE pid_owner IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO pid_app;
ALTER DEFAULT PRIVILEGES FOR ROLE pid_owner IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO pid_app;
SQL
