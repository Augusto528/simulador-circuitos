// Copia o compilador do Uno para public/avr, só com os cabeçalhos do ATmega328P.
import fs from 'node:fs';
const de = 'node_modules/@horang-corp/avr-gcc-wasm', para = 'public/avr';
fs.rmSync(para, { recursive: true, force: true });
fs.cpSync(de, para, { recursive: true });
const m = JSON.parse(fs.readFileSync(`${para}/assets/manifest.json`));
const fora = (f) => /\/avr\/include\/avr\/io[a-z0-9]+\.h$/.test(f) && !f.endsWith('/iom328p.h');
for (const f of m.headerFiles.filter(fora)) fs.rmSync(`${para}/assets/fs${f}`);
m.headerFiles = m.headerFiles.filter((f) => !fora(f));
fs.writeFileSync(`${para}/assets/manifest.json`, JSON.stringify(m));
