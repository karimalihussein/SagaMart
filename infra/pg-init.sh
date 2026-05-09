#!/bin/sh
# Creates one database per microservice — Alpine Postgres image has sh, not bash.
set -e
for db in $(echo "${POSTGRES_MULTIPLE_DATABASES}" | tr ',' ' '); do
  echo "Creating database: $db"
  psql -v ON_ERROR_STOP=1 --username "${POSTGRES_USER}" <<-EOSQL
    CREATE DATABASE "$db";
EOSQL
done
