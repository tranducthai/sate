FROM postgis/postgis:15-3.4

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 python3-pip python3-venv \
    && rm -rf /var/lib/apt/lists/*

RUN pip3 install --no-cache-dir \
    "pypgstac==0.8.1" "psycopg[binary]"

# Entrypoint script chạy pypgstac migrate sau khi postgres ready
COPY migrate.sh /docker-entrypoint-initdb.d/migrate.sh
RUN chmod +x /docker-entrypoint-initdb.d/migrate.sh
