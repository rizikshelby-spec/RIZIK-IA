#!/usr/bin/env bash
set -Eeuo pipefail

# Preserva o snapshot oficial Qwen e, opcionalmente, o GGUF implantado.
# Os binários grandes ficam fora do Git; todos os arquivos recebem SHA-256 local.
UPSTREAM_REPO="Qwen/Qwen3-0.6B"
UPSTREAM_REVISION="c1899de289a04d12100db370d81485cdf75e47ca"
MODEL_SHA256="f47f71177f32bcd101b7573ec9171e6a57f4f4d31148d38e382306f42996874b"
TOKENIZER_SHA256="aeb13307a71acd8fe81861d94ad54ab689df773318809eed3cbe794b4492dae4"

GGUF_REPO="lmstudio-community/Qwen3-0.6B-GGUF"
GGUF_REVISION="3334d820ab76652cf6e242d7c6302b10f0951f23"
GGUF_FILE="Qwen3-0.6B-Q4_K_M.gguf"
GGUF_SHA256="cd47557a67d7e8f2891d98b5e1dbf2988544569fdf4f1bdb30e92b71aa61b548"

DEST=""
if [[ "$#" -ge 1 ]]; then DEST="$1"; fi
if [[ -z "$DEST" ]]; then DEST="./qwen3-preserved"; fi
INCLUDE_GGUF=""
if [[ "$#" -ge 2 ]]; then INCLUDE_GGUF="$2"; fi
command -v curl >/dev/null 2>&1 || { echo "curl não encontrado." >&2; exit 1; }
command -v python3 >/dev/null 2>&1 || { echo "python3 não encontrado." >&2; exit 1; }
mkdir -p "$DEST"
DEST="$(python3 -c 'import os,sys; print(os.path.abspath(sys.argv[1]))' "$DEST")"
SUMS="$DEST/SHA256SUMS"
: > "$SUMS"

sha256_file() {
  python3 - "$1" <<'PY'
import hashlib, sys
h = hashlib.sha256()
with open(sys.argv[1], "rb") as f:
    for chunk in iter(lambda: f.read(8 * 1024 * 1024), b""):
        h.update(chunk)
print(h.hexdigest())
PY
}

download_pinned() {
  local repo="$1" revision="$2" file="$3" target="$4" expected="$5"
  mkdir -p "$(dirname "$target")"
  local url="https://huggingface.co/$repo/resolve/$revision/$file"
  local partial="$target.part"
  echo "Baixando $repo@$revision/$file"
  curl --fail --location --retry 5 --retry-all-errors --retry-delay 2 \
    --output "$partial" "$url"
  local actual
  actual="$(sha256_file "$partial")"
  if [[ -n "$expected" && "$actual" != "$expected" ]]; then
    echo "SHA-256 incorreto para $file: $actual" >&2
    rm -f "$partial"
    exit 2
  fi
  mv "$partial" "$target"
  local relative="${target#"$DEST"/}"
  printf "%s  %s\n" "$actual" "$relative" >> "$SUMS"
  echo "OK $file sha256=$actual"
}

for file in LICENSE README.md config.json generation_config.json merges.txt \
            model.safetensors tokenizer.json tokenizer_config.json vocab.json; do
  expected=""
  case "$file" in
    model.safetensors) expected="$MODEL_SHA256" ;;
    tokenizer.json) expected="$TOKENIZER_SHA256" ;;
  esac
  download_pinned "$UPSTREAM_REPO" "$UPSTREAM_REVISION" "$file" "$DEST/upstream/$file" "$expected"
done

if [[ "$INCLUDE_GGUF" == "--include-deployed-gguf" ]]; then
  download_pinned "$GGUF_REPO" "$GGUF_REVISION" "$GGUF_FILE" \
    "$DEST/deployed-gguf/$GGUF_FILE" "$GGUF_SHA256"
fi

python3 - "$DEST" <<'PY'
import hashlib, sys
from pathlib import Path
root = Path(sys.argv[1])
checksums = root / "SHA256SUMS"
for line in checksums.read_text(encoding="utf-8").splitlines():
    expected, relative = line.split("  ", 1)
    path = root / relative
    if not path.is_file():
        raise SystemExit("Arquivo ausente: " + relative)
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(8 * 1024 * 1024), b""):
            digest.update(chunk)
    actual = digest.hexdigest()
    if actual != expected:
        raise SystemExit("SHA-256 divergente: " + relative)
print("SHA256SUMS: todos os arquivos foram verificados.")
PY

python3 - "$DEST" <<'PY'
import json, sys
from pathlib import Path
root = Path(sys.argv[1])
manifest = {
  "schema_version": 1,
  "upstream": {
    "repository": "Qwen/Qwen3-0.6B",
    "revision": "c1899de289a04d12100db370d81485cdf75e47ca",
    "license": "Apache-2.0"
  },
  "deployed_gguf": {
    "repository": "lmstudio-community/Qwen3-0.6B-GGUF",
    "revision": "3334d820ab76652cf6e242d7c6302b10f0951f23",
    "file": "Qwen3-0.6B-Q4_K_M.gguf",
    "sha256": "cd47557a67d7e8f2891d98b5e1dbf2988544569fdf4f1bdb30e92b71aa61b548",
    "included": (root / "deployed-gguf" / "Qwen3-0.6B-Q4_K_M.gguf").is_file()
  },
  "checksums_file": "SHA256SUMS",
  "note": "Model binaries intentionally remain outside the Git repository."
}
files = {}
for line in (root / "SHA256SUMS").read_text(encoding="utf-8").splitlines():
    digest, relative = line.split("  ", 1)
    files[relative] = {"sha256": digest, "size_bytes": (root / relative).stat().st_size}
manifest["files"] = files
(root / "snapshot-manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
PY

echo
echo "Snapshot preservado em: $DEST"
echo "Somas de verificação: $DEST/SHA256SUMS"
