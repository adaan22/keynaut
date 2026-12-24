#!/usr/bin/env sh
# Simulates t=+25m: in-flight changes arrive downstream, then the worker runs again.
set -eu
cd "$(dirname "$0")/.."
docker compose -f docker-compose.engine.yml run --rm seed python -m scripts.seed_demo_data catch-up
docker compose -f docker-compose.engine.yml run --rm --no-deps worker python -m worker.main run --advance 25m
