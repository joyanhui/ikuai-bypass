#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
profile="${1:-release}"
(cd frontends/app && bun install --registry https://registry.npmmirror.com && bun run build)
if [ "$profile" = "debug" ]; then
  CARGO_BUILD_JOBS=1 cargo build -p ikb-cli
  binary="target/debug/ikb-cli"
else
  CARGO_BUILD_JOBS=1 cargo build -p ikb-cli --release
  binary="target/release/ikb-cli"
fi
stage="packaging/FileUniPkg/dist/package"
rm -rf packaging/FileUniPkg/dist
mkdir -p "$stage/bin" "$stage/ui"
cp packaging/FileUniPkg/plugin.json "$stage/plugin.json"
cp "$binary" "$stage/bin/ikuai-bypass"
chmod 755 "$stage/bin/ikuai-bypass"
cp -R frontends/app/dist/. "$stage/ui/"
python3 - "$stage/ui" <<'PY'
import pathlib, sys
ui = pathlib.Path(sys.argv[1])
for path in ui.rglob("*"):
    if path.suffix not in {".html", ".js", ".css"}:
        continue
    text = path.read_text(errors="ignore")
    prefix = "../" * len(path.relative_to(ui).parts[:-1])
    updated = text.replace('"/_astro/', f'"{prefix}_astro/').replace("'/_astro/", f"'{prefix}_astro/")
    updated = updated.replace("`/_astro/", f"`{prefix}_astro/")
    updated = updated.replace('href="/favicon.png"', f'href="{prefix}favicon.png"')
    updated = updated.replace('href="/apple-touch-icon.png"', f'href="{prefix}apple-touch-icon.png"')
    if updated != text:
        path.write_text(updated)
PY
version="$(python3 -c 'import json; print(json.load(open("packaging/FileUniPkg/plugin.json"))["version"])')"
out="packaging/FileUniPkg/dist/ikuai-bypass-fileuni-${version}.zip.fupkg"
(cd "$stage" && zip -qr "../ikuai-bypass-fileuni-${version}.zip.fupkg" .)
echo "$out"
