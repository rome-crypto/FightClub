#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
umask 077
set -C
db=$(openssl rand -hex 32)
jwt=$(openssl rand -hex 32)
admin=$(openssl rand -hex 16)
tools=$(openssl rand -hex 16)
printf 'POSTGRES_PASSWORD=%s\nJWT_SECRET_KEY=%s\nADMIN_PASSWORD=Aa1!%s\nPGADMIN_DEFAULT_PASSWORD=%s\n' "$db" "$jwt" "$admin" "$tools" > .env
