#!/usr/bin/env bash
# Gera public/esp32/{esp32,esp32s3,esp32c3}.wasm. Precisa do Rust com o alvo wasm32-unknown-unknown.
set -euo pipefail
cd "$(dirname "$0")"
if [ ! -d esp32sim ]; then
  git clone -q --filter=blob:none https://github.com/mikroverk/esp32sim
  git -C esp32sim checkout -q 7b6559d7c727f5fff016cb89bc402ec668623d4d
  git -C esp32sim apply ../correcoes.patch
fi
for chip in ${*:-esp32 esp32s3 esp32c3}; do
  parte=${chip#esp32}
  RUSTFLAGS="-Cllvm-args=-inline-threshold=2000" cargo build --release --locked --target wasm32-unknown-unknown --features "${parte:-classico}"
  cp target/wasm32-unknown-unknown/release/esp32_app.wasm "../public/esp32/$chip.wasm"
done
ls -l ../public/esp32/*.wasm
