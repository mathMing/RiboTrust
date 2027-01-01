#!/usr/bin/env bash
# Run as root, passing the approved tarball and its SHA-256.
set -euo pipefail
archive=$(realpath "${1:?archive required}")
sha=${2:?SHA-256 required}
[[ $EUID == 0 && $sha =~ ^[0-9a-f]{64}$ ]]
echo "$sha  $archive" | sha256sum -c -
base=/opt/ribotrust
release="$base/releases/${sha:0:16}"
test -s /etc/ribotrust/site.env
test ! -e "$release"
install -d -m 755 "$base/releases"
if ! id ribotrust >/dev/null 2>&1; then
  useradd --system --user-group --home-dir /var/lib/ribotrust --no-create-home --shell /usr/sbin/nologin ribotrust
fi
test "$(id -u ribotrust)" != 0
install -d -o ribotrust -g ribotrust -m 700 /var/lib/ribotrust /var/cache/ribotrust
install -d -m 755 "$release"
tar --no-same-owner -xzf "$archive" -C "$release"
cd "$release"
test -x node && test -f server.js && test -f db/001_initial.sql && test ! -e data
ln -s /var/lib/ribotrust data
install -d -o ribotrust -g ribotrust -m 700 "/var/cache/ribotrust/${sha:0:16}"
if [[ -d .next/cache ]]; then mv .next/cache .next/cache.build; fi
ln -s "/var/cache/ribotrust/${sha:0:16}" .next/cache
old=$(readlink -f "$base/current" || true)
if [[ -L "$base/current" ]]; then
  [[ "$old" == "$base/releases/"* ]]
  if [[ -f /var/lib/ribotrust/ribotrust.sqlite ]]; then
    (cd "$old"; runuser -u ribotrust -- ./node scripts/database.mjs backup)
  fi
else
  test ! -e "$base/current"
  if ss -H -lnt 'sport = :3418' | grep -q .; then echo 'port 3418 occupied'; exit 1; fi
  old=''
fi
switch_release() {
  ln -s "$1" "$base/current.$$"
  mv -Tf "$base/current.$$" "$base/current"
}
switch_release "$release"
systemctl daemon-reload
systemctl restart ribotrust.service || true
for i in {1..35}; do
  if curl -fsS --max-time 4 http://127.0.0.1:3418/api/health 2>/dev/null | grep -q '"status":"ok"' &&
    curl -fsS --max-time 4 http://127.0.0.1:3418/research -o /dev/null; then
    systemctl enable ribotrust.service
    echo "Healthy release $release"
    exit 0
  fi
  sleep 1
done
systemctl stop ribotrust.service
if [[ -n "$old" ]]; then
  switch_release "$old"
  systemctl start ribotrust.service
fi
echo 'Unhealthy release. Inspect journalctl -u ribotrust.' >&2
exit 1
