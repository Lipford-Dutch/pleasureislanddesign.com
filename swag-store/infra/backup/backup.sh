#!/bin/sh
# Daily: pg_dump (custom format) | age (public-key) -> /backups. Never writes plaintext to disk.
# Restore (on a trusted machine holding the private key):
#   age -d -i key.txt pid-YYYYmmdd-HHMM.dump.age | pg_restore -d pid_shop --clean --if-exists
set -eu
: "${BACKUP_AGE_RECIPIENT:?}"
while :; do
  ts=$(date -u +%Y%m%d-%H%M)
  out="/backups/pid-${ts}.dump.age"
  if pg_dump --format=custom --no-owner | age -r "$BACKUP_AGE_RECIPIENT" -o "${out}.partial"; then
    mv "${out}.partial" "$out"
    echo "{\"level\":\"info\",\"msg\":\"backup ok\",\"file\":\"$(basename "$out")\"}"
  else
    rm -f "${out}.partial"
    echo "{\"level\":\"error\",\"msg\":\"backup failed\"}"
  fi
  find /backups -name 'pid-*.dump.age' -mtime +"${BACKUP_RETENTION_DAYS:-14}" -delete
  sleep 86400
done
