#!/bin/sh
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
# Installs/updates the agent in /opt/aryalleh-blu-agent as the system user `bluagent` (run as root, from this folder).
set -eu
D=/opt/aryalleh-blu-agent
id bluagent >/dev/null 2>&1 || useradd --system --home-dir "$D" --shell /usr/sbin/nologin bluagent
mkdir -p "$D/accounts" "$D/profiles"
cp blu_agent.py requirements.txt "$D/"
[ -d "$D/.venv" ] || python3 -m venv "$D/.venv"
"$D/.venv/bin/pip" -q install -r "$D/requirements.txt"
# Playwright has no build for every Ubuntu (26.04 isn't supported): use the 24.04 one and install Chromium's libraries here
export PLAYWRIGHT_BROWSERS_PATH="$D/.browsers"
. /etc/os-release
case "$VERSION_ID" in 20.04|22.04|24.04) ;; *) export PLAYWRIGHT_HOST_PLATFORM_OVERRIDE=ubuntu24.04-x64 ;; esac
DEBIAN_FRONTEND=noninteractive apt-get -qq install -y --no-install-recommends libnss3 libnspr4 libatk1.0-0t64 libatk-bridge2.0-0t64 \
  libcups2t64 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 libpango-1.0-0 libcairo2 libasound2t64 \
  libxshmfence1 libx11-xcb1 fonts-liberation fonts-vazirmatn >/dev/null
"$D/.venv/bin/python" -m playwright install chromium-headless-shell
chown -R bluagent:bluagent "$D"
chmod 700 "$D/accounts" "$D/profiles"
chmod 600 "$D"/accounts/*.env 2>/dev/null || true
cp aryalleh-blu-agent.service /etc/systemd/system/
sed -i "s#^\[Service\]#[Service]\nEnvironment=PLAYWRIGHT_BROWSERS_PATH=$D/.browsers\nEnvironment=PLAYWRIGHT_HOST_PLATFORM_OVERRIDE=${PLAYWRIGHT_HOST_PLATFORM_OVERRIDE:-}#" /etc/systemd/system/aryalleh-blu-agent.service
systemctl daemon-reload
echo "installed. Add accounts/<name>.env, then: systemctl enable --now aryalleh-blu-agent"
