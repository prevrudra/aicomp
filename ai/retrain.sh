#!/usr/bin/env bash
# Rebuilds everything learned from the physics engine: run after changing the engine or the terrain. About 20 minutes.
set -euo pipefail
cd "$(dirname "$0")"
(cd ../backend && mvn -q -DskipTests compile dependency:build-classpath -Dmdep.outputFile=target/cp.txt)
engine() { java -cp "../backend/target/classes:$(cat ../backend/target/cp.txt)" com.monsoonshield.EngineCli "$@"; }
engine train ../data model/training.csv "${1:-400}"
uv run python -m app.train
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
engine map ../data "$tmp/jul2019.bin" 108.2 5 0.5 false
engine map ../data "$tmp/jul2024.bin" 119.6 10 0.5 true
uv run python pipeline/validate.py "$tmp/jul2019.bin" "$tmp/jul2024.bin"
