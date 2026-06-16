"""
Ingest Sentinel-2 STAC items from Element84 into local PgSTAC.

Usage:
    python ingest_sentinel2.py --bbox 105.5 20.5 106.5 21.5 \
                                --datetime 2024-01-01/2024-12-31 \
                                --limit 50
"""

import argparse
import json
import os
import subprocess
import tempfile

import httpx

ELEMENT84 = "https://earth-search.aws.element84.com/v1"
PG_DSN = os.getenv("POSTGRES_DSN", "postgresql://postgres:password@pgstac:5432/stac")


def fetch_collection() -> dict:
    resp = httpx.get(f"{ELEMENT84}/collections/sentinel-2-l2a", timeout=30)
    resp.raise_for_status()
    return resp.json()


def fetch_items(bbox: list, datetime: str, limit: int) -> list:
    payload = {
        "collections": ["sentinel-2-l2a"],
        "bbox": bbox,
        "datetime": datetime,
        "filter-lang": "cql2-json",
        "filter": {
            "op": "lte",
            "args": [{"property": "eo:cloud_cover"}, 30],
        },
        "limit": limit,
    }
    resp = httpx.post(f"{ELEMENT84}/search", json=payload, timeout=30)
    if not resp.is_success:
        print(f"API error {resp.status_code}: {resp.text}")
        resp.raise_for_status()
    return resp.json().get("features", [])


def pypgstac_migrate(dsn: str):
    result = subprocess.run(
        ["pypgstac", "migrate", "--dsn", dsn],
        capture_output=True, text=True,
    )
    if result.returncode != 0:
        raise RuntimeError(f"pypgstac migrate failed:\n{result.stderr}")
    print(result.stdout or "Migration OK")


def pypgstac_load(file_path: str, table: str, dsn: str):
    result = subprocess.run(
        ["pypgstac", "load", table, file_path, "--dsn", dsn, "--method", "upsert"],
        capture_output=True, text=True,
    )
    if result.returncode != 0:
        raise RuntimeError(f"pypgstac load failed:\n{result.stderr}")
    print(result.stdout or f"Loaded {table} OK")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--bbox", nargs=4, type=float,
                        default=[105.5, 20.5, 106.5, 21.5],
                        metavar=("WEST", "SOUTH", "EAST", "NORTH"))
    parser.add_argument("--datetime", default="2024-01-01T00:00:00Z/2024-12-31T23:59:59Z")
    parser.add_argument("--limit", type=int, default=50)
    parser.add_argument("--dsn", default=PG_DSN)
    args = parser.parse_args()

    print("Running pypgstac migrate...")
    pypgstac_migrate(args.dsn)

    print("Fetching collection...")
    collection = fetch_collection()

    print(f"Searching items bbox={args.bbox} datetime={args.datetime}")
    items = fetch_items(args.bbox, args.datetime, args.limit)
    print(f"Found {len(items)} items")

    if not items:
        print("No items found.")
        return

    with tempfile.TemporaryDirectory() as tmpdir:
        # Write collection as ndjson (1 line)
        col_file = os.path.join(tmpdir, "collection.ndjson")
        with open(col_file, "w") as f:
            f.write(json.dumps(collection) + "\n")

        # Write items as ndjson (1 item per line)
        items_file = os.path.join(tmpdir, "items.ndjson")
        with open(items_file, "w") as f:
            for item in items:
                f.write(json.dumps(item) + "\n")

        print("Loading collection...")
        pypgstac_load(col_file, "collections", args.dsn)

        print(f"Loading {len(items)} items...")
        pypgstac_load(items_file, "items", args.dsn)

    print("Done.")


if __name__ == "__main__":
    main()
