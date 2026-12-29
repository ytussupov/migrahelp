#!/bin/bash
# Publishes the Privacy Policy, Terms of Use and Support page to the public Supabase Storage bucket.
# Usage: scripts/publish-legal.sh   (reads docs/legal/public/operator.env)
set -euo pipefail
cd "$(dirname "$0")/.."
SUPABASE="${SUPABASE:-$HOME/.local/bin/supabase}"
set -a; source docs/legal/public/operator.env; set +a
OUT="$(mktemp -d)"
for name in privacy terms support; do
  python3 - "$name" "$OUT" <<'PY'
import os, re, sys
name, out = sys.argv[1], sys.argv[2]
text = open(f"docs/legal/public/{name}.txt", encoding="utf-8").read()
for key in ["LEGAL_ENTITY_NAME", "LEGAL_ENTITY_BIN", "LEGAL_ENTITY_ADDRESS", "SUPPORT_EMAIL", "EFFECTIVE_DATE"]:
    value = os.environ.get(key, "").strip()
    if not value or value.endswith("«...»"):
        sys.exit(f"Fill {key} in docs/legal/public/operator.env")
    text = text.replace("{{" + key + "}}", value)
if re.search(r"\{\{[A-Z_]+\}\}", text):
    sys.exit(f"Unfilled field left in {name}.txt")
# A UTF-8 byte order mark makes browsers render Cyrillic correctly for text/plain.
open(f"{out}/{name}.txt", "w", encoding="utf-8-sig").write(text)
PY
done
for name in privacy terms support; do
  "$SUPABASE" storage cp "$OUT/$name.txt" "ss:///public-site/$name.txt" --content-type "text/plain; charset=utf-8" --cache-control "max-age=300" --experimental --linked --yes >/dev/null
  echo "https://bkuoztsipjzicrwqszbl.supabase.co/storage/v1/object/public/public-site/$name.txt"
done
