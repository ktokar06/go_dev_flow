#!/bin/sh
set -eu

SSH_DIR=/home/app/.ssh

mkdir -p "$SSH_DIR"
chmod 700 "$SSH_DIR"

if [ -f /run/secrets/gdf_vm_key ]; then
  install -m 600 /run/secrets/gdf_vm_key "$SSH_DIR/id_ed25519"
fi

if [ -f /run/secrets/gdf_known_hosts ]; then
  install -m 600 /run/secrets/gdf_known_hosts "$SSH_DIR/known_hosts"
fi

exec "$@"