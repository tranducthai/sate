#!/bin/bash
set -e
# Install pypgstac and run migrations after postgres starts
pip install pypgstac==0.8.1 psycopg[binary] 2>/dev/null || true
pypgstac migrate --dsn "postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@localhost:5432/${POSTGRES_DB}"
