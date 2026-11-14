#!/usr/bin/env bash
# Creates a new version of the Foundry prompt agent from agent-definition.json.
set -euo pipefail
EP=${FOUNDRY_PROJECT_ENDPOINT:?set FOUNDRY_PROJECT_ENDPOINT}
TOKEN=$(az account get-access-token --scope https://ai.azure.com/.default --query accessToken -o tsv)
cd "$(dirname "$0")"
python3 - <<'PY' > /tmp/agent-body.json
import json
d = json.load(open('agent-definition.json'))
d['definition']['instructions'] = open('agent-instructions.md').read()
print(json.dumps(d))
PY
curl -sf -X POST "$EP/agents/autispeak-message-engine/versions?api-version=v1" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" --data @/tmp/agent-body.json \
  | python3 -c 'import sys,json; print("created", json.load(sys.stdin)["id"])'
