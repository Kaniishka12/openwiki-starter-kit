#!/usr/bin/env bash
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "==> 1. Checking required starter kit files..."
for f in kit.yaml bootstrap.sh ONBOARDING.md README.md VERSION CHANGELOG.md LICENSE scripts/link-workspace.mjs scripts/openwiki-mcp-call.mjs templates/openwiki-rules.md; do
  if [[ ! -f "$HERE/$f" ]]; then
    echo "FAIL: Missing required file: $f" >&2
    exit 1
  fi
  echo "  ✓ $f exists"
done

echo "==> 2. Checking executable permissions..."
if [[ ! -x "$HERE/bootstrap.sh" ]]; then
  echo "FAIL: bootstrap.sh is not executable. Run chmod +x bootstrap.sh" >&2
  exit 1
fi
echo "  ✓ bootstrap.sh is executable"

echo "==> 3. Validating JavaScript files syntax..."
node --check "$HERE/scripts/link-workspace.mjs"
node --check "$HERE/scripts/openwiki-mcp-call.mjs"
echo "  ✓ JavaScript syntax is valid"

echo "==> 4. Validating kit.yaml against DAM starter kit schema..."
python3 -c "
import urllib.request, json, yaml, sys

try:
    import jsonschema
except ImportError:
    print('WARNING: jsonschema not installed, skipping strict schema validation')
    sys.exit(0)

schema_url = 'https://raw.githubusercontent.com/dam-agents/dam-starter-kits/main/kit.schema.json'
req = urllib.request.Request(schema_url, headers={'User-Agent': 'Mozilla/5.0'})
with urllib.request.urlopen(req) as resp:
    schema = json.loads(resp.read().decode())

with open('$HERE/kit.yaml') as f:
    kit = yaml.safe_load(f)

jsonschema.validate(instance=kit, schema=schema)
print('  ✓ kit.yaml is valid against kit.schema.json')
"

echo "==> 5. Checking VERSION and CHANGELOG.md..."
VER="$(tr -d '[:space:]' < "$HERE/VERSION")"
if ! grep -q "## $VER" "$HERE/CHANGELOG.md"; then
  echo "FAIL: CHANGELOG.md does not contain an entry for version $VER" >&2
  exit 1
fi
echo "  ✓ VERSION ($VER) matches CHANGELOG.md entry"

echo "==> ALL CHECKS PASSED SUCCESSFULLY!"
