#!/bin/bash
# bootstrap.sh: machine setup for the OpenWiki kit. Deterministic and
# idempotent; the interactive part (repositories, wikis, linking) is in
# ONBOARDING.md. Never touches ~/work or any repository.
#
# Installs into $HOME only (no root):
#   $HOME/.local            openwiki CLI (npm prefix)
#   $HOME/.agents/skills    openwiki skill      (written by `openwiki integrations install bob`)
#   $HOME/.bob/settings     openwiki MCP entry  (same command)
#   $HOME/.bob/rules        wiki-first rules file
#   $HOME/.openwiki-kit     ONBOARDING.md and helper scripts
#
# Env overrides:
#   OPENWIKI_VERSION   npm version to install (default below)
set -euo pipefail

OPENWIKI_VERSION="${OPENWIKI_VERSION:-0.11.0}"
PREFIX="$HOME/.local"
KIT_HOME="$HOME/.openwiki-kit"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# OpenWiki requires Node >= 22.22.0 (its package.json "engines").
if ! command -v node >/dev/null 2>&1; then
  echo "error: node is not installed; OpenWiki needs Node >= 22.22.0" >&2
  exit 1
fi
node -e '
  const [a,b,c] = process.versions.node.split(".").map(Number);
  process.exit(a > 22 || (a === 22 && (b > 22 || (b === 22 && c >= 0))) ? 0 : 1);
' || { echo "error: Node $(node -v) is too old; OpenWiki needs >= 22.22.0" >&2; exit 1; }

# 1. CLI
if ! npm ls -g --prefix "$PREFIX" --depth=0 2>/dev/null | grep -q "openwiki@$OPENWIKI_VERSION"; then
  npm install -g --prefix "$PREFIX" "openwiki@$OPENWIKI_VERSION"
fi
export PATH="$PREFIX/bin:$PATH"

# 2. Skill + MCP entry for Bob (non-interactive, idempotent on re-run)
if [ ! -f "$HOME/.bob/settings/mcp.json" ] || ! grep -q '"openwiki"' "$HOME/.bob/settings/mcp.json"; then
  openwiki integrations install bob --force
fi

# 3. The MCP entry says `openwiki`; make it an absolute path so it works even
#    when $HOME/.local/bin is not on the agent's PATH.
MCP_JSON="$HOME/.bob/settings/mcp.json"
OPENWIKI_BIN="$PREFIX/bin/openwiki" MCP_JSON="$MCP_JSON" node -e '
  const fs = require("fs");
  const p = process.env.MCP_JSON;
  const j = JSON.parse(fs.readFileSync(p, "utf8"));
  j.mcpServers.openwiki.command = process.env.OPENWIKI_BIN;
  fs.writeFileSync(p, JSON.stringify(j, null, 2) + "\n");
'

# 4. Helper scripts and rules
mkdir -p "$KIT_HOME" "$HOME/.bob/rules"
cp "$HERE/scripts/link-workspace.mjs" "$KIT_HOME/link-workspace.mjs"
cp "$HERE/scripts/openwiki-mcp-call.mjs" "$KIT_HOME/openwiki-mcp-call.mjs"
cp "$HERE/ONBOARDING.md" "$KIT_HOME/ONBOARDING.md"
cp "$HERE/templates/openwiki-rules.md" "$HOME/.bob/rules/openwiki.md"
chmod 644 "$HOME/.bob/rules/openwiki.md"

echo "OpenWiki $OPENWIKI_VERSION installed. Start a new session so the MCP server and rules load."
