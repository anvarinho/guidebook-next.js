#!/usr/bin/env bash
# Build Next.js's experimental Switchyard front server (Next 16.5) for the server.
#
# npm's `next` package does not ship the Switchyard binary, so this builds it from the
# Next.js source tag that matches the installed `next` version. Switchyard owns the public
# `next start` port, forwards requests to Node on a private loopback port, and sends
# route.go requests (src/app/rum/route.go) straight to the Go worker.
#
# Usage: scripts/build-switchyard.sh [output-dir]   (default: ./bin)
# Needs Go 1.24+ and git. Produces switchyard-linux-amd64 (the server) and -arm64.
# Install on the server as /usr/local/lib/guidebook-switchyard/switchyard-linux-amd64
# (see deploy/guidebook-frontend@.service).
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
out=$(mkdir -p "${1:-$root/bin}" && cd "${1:-$root/bin}" && pwd)
version=$(node -p "require('$root/node_modules/next/package.json').version")
src=$(mktemp -d)
trap 'rm -rf "$src"' EXIT

git -C "$src" init -q
git -C "$src" remote add origin https://github.com/vercel/next.js.git
git -C "$src" sparse-checkout set --no-cone packages/next/src/server/switchyard
git -C "$src" fetch -q --depth 1 --filter=blob:none origin tag "v$version"
git -C "$src" checkout -q "v$version"

cd "$src/packages/next/src/server/switchyard"
GOTOOLCHAIN=local go test ./...
for arch in amd64 arm64; do
  CGO_ENABLED=0 GOOS=linux GOARCH=$arch GOTOOLCHAIN=local \
    go build -trimpath -ldflags='-s -w' -o "$out/switchyard-linux-$arch" .
done
echo "Switchyard for next@$version:"
sha256sum "$out"/switchyard-linux-*
