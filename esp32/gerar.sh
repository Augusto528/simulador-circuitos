#!/usr/bin/env bash
# Gera public/esp32/esp32.wasm. Precisa do Rust com o alvo wasm32-unknown-unknown.
set -euo pipefail
cd "$(dirname "$0")"
if [ ! -d esp32sim ]; then
  git clone -q --filter=blob:none https://github.com/mikroverk/esp32sim
  git -C esp32sim checkout -q 7b6559d7c727f5fff016cb89bc402ec668623d4d
  git -C esp32sim apply ../correcoes.patch
fi
RUSTFLAGS="-Cllvm-args=-inline-threshold=2000" cargo build --release --locked --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/esp32_app.wasm ../public/esp32/esp32.wasm
ls -l ../public/esp32/esp32.wasm
