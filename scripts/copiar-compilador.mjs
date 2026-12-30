// Copia o compilador para public/avr, só com os cabeçalhos dos chips do app: ATmega328P, ATmega2560 e ATtiny85.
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
  const cpp = `${libs}/${f.replace('.h', '.cpp')}`, guarda = `CORPO_${f.replace(/\W/g, '_')}`;
  const corpo = fs.existsSync(cpp) ? `\n#ifndef ${guarda}\n#define ${guarda}\n${fs.readFileSync(cpp, 'utf8')}\n#endif\n` : '';
  fs.writeFileSync(`${para}/assets/fs/arduino/core/${f}`, fs.readFileSync(`${libs}/${f}`, 'utf8') + corpo);
  m.headerFiles.push(`/arduino/core/${f}`);
}
fs.appendFileSync(`${para}/assets/fs/sysroot/avr/include/avr/eeprom.h`, fs.readFileSync(`${libs}/avr_eeprom.cpp`));
// O pacote esqueceu este .cpp da Adafruit_BusIO, que a Adafruit_MPU6050 usa.
fs.appendFileSync(`${para}/assets/fs/libraries/Adafruit_BusIO/Adafruit_GenericDevice.h`, `\n#ifndef CORPO_GENERICO\n#define CORPO_GENERICO\n${fs.readFileSync(`${libs}/Adafruit_GenericDevice.cpp`, 'utf8')}\n#endif\n`);
// Mega e ATtiny85: objetos, bibliotecas e cabeçalhos feitos por scripts/compilar-placas.sh.
m.placas = {};
for (const placa of ['mega', 'tiny']) {
  const d = `${libs}/placas/${placa}`, ler = (sub) => fs.readdirSync(`${d}/${sub}`);
  for (const f of ler('avr')) { fs.copyFileSync(`${d}/avr/${f}`, `${para}/assets/fs/sysroot/avr/include/avr/${f}`); m.headerFiles.push(`/sysroot/avr/include/avr/${f}`); }
  for (const f of ler('variant')) m.headerFiles.push(`/${placa}/variant/${f}`);
  fs.cpSync(`${d}/variant`, `${para}/assets/fs/${placa}/variant`, { recursive: true });
  for (const sub of ['objects', 'libs', 'ldscripts']) fs.cpSync(`${d}/${sub}`, `${para}/assets/${placa}/${sub}`, { recursive: true });
  const objs = ler('objects').map((f) => `/${placa}/objects/${f}`), de = (re) => objs.filter((f) => re.test(f));
  m.placas[placa] = { libs: ler('libs').map((f) => `/${placa}/libs/${f}`), objectGroups: { oled: de(/lib_(GFX|SSD1306)/), tof: de(/lib_VL53L0X/), base: objs.filter((f) => !/core_abi|lib_(GFX|SSD1306|VL53L0X)/.test(f)) } };
}
fs.writeFileSync(`${para}/assets/manifest.json`, JSON.stringify(m));

// Depuração: linhas e variáveis no .elf, que também sai no resultado.
const js = `${para}/firmware-builder.js`;
let s = fs.readFileSync(js, 'utf8');
for (const [a, b] of [['"-Os",', '"-Os", "-g",'], ['\n    hex,\n', '\n    hex,\n    elf,\n'],
  // Biblioteca não usada fica de fora, como no Arduino IDE: só as variáveis da Firmata tomam 200 dos 2048 bytes de RAM.
  ['...manifest.objectGroups.base,', "...manifest.objectGroups.base.filter((o) => !sensors.has(`sem ${/lib_([A-Za-z0-9]+)/.exec(o)?.[1]}`)),"],
  // A placa escolhida troca chip, arquitetura, objetos e limites.
  ['const manifest = await getManifest();', `PLACA = PLACAS[opts.placa ?? 'uno'];
  const todas = await getManifest(), manifest = { ...todas, ...todas.placas[opts.placa] };`],
  ['"-imultilib", MULTILIB', '"-imultilib", PLACA.arq'],
  ['"-D__AVR_ATmega328P__",\n    "-D__AVR_DEVICE_NAME__=atmega328p",\n    "-DF_CPU=16000000L"', '`-D__AVR_${PLACA.chip}__`,\n    `-D__AVR_DEVICE_NAME__=${PLACA.mcu}`,\n    `-DF_CPU=${PLACA.clock}L`'],
  ['"-DARDUINO_AVR_UNO"', '`-D${PLACA.def}`'],
  ['"/arduino/variant"', 'PLACA.variante'],
  ['"-mn-flash=1"', '`-mn-flash=${PLACA.nflash}`'],
  ['"-mmcu=avr5"', '`-mmcu=${PLACA.arq}`'],
  ['"-mmcu=atmega328p"', '`-mmcu=${PLACA.mcu}`'],
  ['"/objects/core_abi.o"', '`${PLACA.raiz}/objects/core_abi.o`'],
  ['"-m", MULTILIB', '"-m", PLACA.arq'],
  ['"-Tdata=0x800100",\n', '...PLACA.ram,\n'],
  ['writeFile(fs, "/ldscripts/avr5.xn", await fetchBytes("/ldscripts/avr5.xn"));', 'writeFile(fs, `/ldscripts/${PLACA.arq}.xn`, await fetchBytes(`${PLACA.raiz}/ldscripts/${PLACA.arq}.xn`));'],
  ['"/libs/crtatmega328p.o"', '`${PLACA.raiz}/libs/crt${PLACA.mcu}.o`'],
  ['"-L/libs"', '`-L${PLACA.raiz}/libs`'],
  ['mcu: MCU,\n      board: "arduino:avr:uno",\n      appFlashBytes: UNO_APP_FLASH_BYTES', 'mcu: PLACA.mcu,\n      appFlashBytes: PLACA.flash'],
  ['flashBytes <= UNO_APP_FLASH_BYTES', 'flashBytes <= PLACA.flash'],
  ['const MCU = "atmega328p";\nconst MULTILIB = "avr5";\nconst UNO_APP_FLASH_BYTES = 32256;', `const PLACAS = {
  uno: { mcu: "atmega328p", chip: "ATmega328P", arq: "avr5", flash: 32256, ram: ["-Tdata=0x800100"], nflash: 1, clock: 16000000, def: "ARDUINO_AVR_UNO", raiz: "", variante: "/arduino/variant" },
  mega: { mcu: "atmega2560", chip: "ATmega2560", arq: "avr6", flash: 253952, ram: ["-Tdata=0x800200"], nflash: 4, clock: 16000000, def: "ARDUINO_AVR_MEGA2560", raiz: "/mega", variante: "/mega/variant" },
  tiny: { mcu: "attiny85", chip: "ATtiny85", arq: "avr25", flash: 8192, ram: ["--pmem-wrap-around=8k"], nflash: 1, clock: 8000000, def: "ARDUINO_AVR_ATTINYX5", raiz: "/tiny", variante: "/tiny/variant" },
};
let PLACA = PLACAS.uno;`]]) {
  if (s.split(a).length !== 2) throw new Error(`O pacote do compilador mudou: não achei ${a.trim()}`);
  s = s.replace(a, b);
}
fs.writeFileSync(js, s);
for (const [f, trocas] of [['index.js', [['source, sensors = [], assetsBase', 'source, sensors = [], placa, assetsBase'], ['source, sensors, assetsBase:', 'source, sensors, placa, assetsBase:']]], ['worker.js', [['id, sensors, source,', 'id, sensors, placa, source,'], ['{ sensors, source,', '{ sensors, placa, source,']]]]) {
  let t = fs.readFileSync(`${para}/${f}`, 'utf8');
  for (const [a, b] of trocas) { if (t.split(a).length !== 2) throw new Error(`O pacote do compilador mudou: ${f}`); t = t.replace(a, b); }
  fs.writeFileSync(`${para}/${f}`, t);
}
