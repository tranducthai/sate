#!/bin/bash
set -e
# Chạy trong docker-entrypoint-initdb.d — postgres đã ready ở bước này
pypgstac migrate --dsn "postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@localhost:5432/${POSTGRES_DB}"
echo "PgSTAC migration done"
