// Copia o compilador do Uno para public/avr, só com os cabeçalhos do ATmega328P.
import fs from 'node:fs';
const de = 'node_modules/@horang-corp/avr-gcc-wasm', para = 'public/avr';
fs.rmSync(para, { recursive: true, force: true });
fs.cpSync(de, para, { recursive: true });
const m = JSON.parse(fs.readFileSync(`${para}/assets/manifest.json`));
const fora = (f) => /\/avr\/include\/avr\/io[a-z0-9]+\.h$/.test(f) && !f.endsWith('/iom328p.h');
for (const f of m.headerFiles.filter(fora)) fs.rmSync(`${para}/assets/fs${f}`);
m.headerFiles = m.headerFiles.filter((f) => !fora(f));

// Bibliotecas que o pacote não traz. O sketch é um arquivo só para o compilador, então o .cpp vai junto do .h.
const libs = 'bibliotecas';
for (const f of fs.readdirSync(libs).filter((n) => n.endsWith('.h'))) {
  const cpp = `${libs}/${f.replace('.h', '.cpp')}`, guarda = `CORPO_${f.replace('.', '_')}`;
  const corpo = fs.existsSync(cpp) ? `\n#ifndef ${guarda}\n#define ${guarda}\n${fs.readFileSync(cpp, 'utf8')}\n#endif\n` : '';
  fs.writeFileSync(`${para}/assets/fs/arduino/core/${f}`, fs.readFileSync(`${libs}/${f}`, 'utf8') + corpo);
  m.headerFiles.push(`/arduino/core/${f}`);
}
fs.appendFileSync(`${para}/assets/fs/sysroot/avr/include/avr/eeprom.h`, fs.readFileSync(`${libs}/avr_eeprom.cpp`));
fs.writeFileSync(`${para}/assets/manifest.json`, JSON.stringify(m));

// Depuração: linhas e variáveis no .elf, que também sai no resultado.
const js = `${para}/firmware-builder.js`;
let s = fs.readFileSync(js, 'utf8');
for (const [a, b] of [['"-Os",', '"-Os", "-g",'], ['\n    hex,\n', '\n    hex,\n    elf,\n'],
  // Biblioteca não usada fica de fora, como no Arduino IDE: só as variáveis da Firmata tomam 200 dos 2048 bytes de RAM.
  ['...manifest.objectGroups.base,', "...manifest.objectGroups.base.filter((o) => !sensors.has(`sem ${/lib_([A-Za-z0-9]+)/.exec(o)?.[1]}`)),"]]) {
  if (s.split(a).length !== 2) throw new Error(`O pacote do compilador mudou: não achei ${a.trim()}`);
  s = s.replace(a, b);
}
fs.writeFileSync(js, s);
