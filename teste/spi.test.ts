import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { monta } from '../src/exemplos.ts';
import { converterWokwi } from '../src/wokwi.ts';
import type { Max7219 } from '../src/modulos.ts';
import { Simulacao } from '../src/simulacao.ts';
import { chipEsp32, hexDe } from './util.ts';

type Lista = Parameters<typeof monta>[1];
const saida = (s: Simulacao) => { const o = { t: '' }; s.uno!.aoEnviar = (b) => { if (b !== 13) o.t += String.fromCharCode(b); }; return o; };
const firmware = new Uint8Array(readFileSync('public/pico/micropython.bin'));
const SMILE = [0x3c, 0x42, 0xa5, 0x81, 0xa5, 0x99, 0x42, 0x3c];
const linhas = (s: Simulacao, id = 'matriz1') => [...(s.modulo(id) as Max7219).linhas];

// ---- Uno
const UNO_MATRIZ = (manda: string) => `#include <SPI.h>
const byte F[] = {${SMILE.join()}};
void par(byte r, byte a, byte b) { digitalWrite(10, LOW); ${manda.replaceAll('X', 'r').replace('Y', 'a').replace('Z', 'b')} digitalWrite(10, HIGH); }
void setup() {
  Serial.begin(9600); pinMode(10, OUTPUT); digitalWrite(10, HIGH); pinMode(11, OUTPUT); pinMode(13, OUTPUT); INICIO
  par(12, 1, 1); par(11, 7, 7); par(10, 15, 0);
  for (byte i = 0; i < 8; i++) par(i + 1, F[i], ~F[i]);
  Serial.print("fim");
}
void loop() {}`;
const FIOS_UNO = (id: string) => [`uno1.13 ${id}.CLK`, `uno1.10 ${id}.CS`, `uno1.5V ${id}.VCC`, `uno1.GND ${id}.GND`];
for (const [nome, inicio, manda] of [
  ['SPI do chip', 'SPI.begin();', 'SPI.transfer(X); SPI.transfer(Z); SPI.transfer(X); SPI.transfer(Y);'],
  ['shiftOut', '', 'shiftOut(11, 13, MSBFIRST, X); shiftOut(11, 13, MSBFIRST, Z); shiftOut(11, 13, MSBFIRST, X); shiftOut(11, 13, MSBFIRST, Y);'],
]) test(`Uno: duas matrizes em fila por ${nome}`, async () => {
  const p = monta('m', [['uno', 0, 0], ['matriz', 300, 0], ['matriz', 600, 0]] as Lista, [...FIOS_UNO('matriz1'), ...FIOS_UNO('matriz2'), 'uno1.11 matriz1.DIN', 'matriz1.DOUT matriz2.DIN']);
  const s = new Simulacao(p, await hexDe(UNO_MATRIZ(manda).replace('INICIO', inicio))), o = saida(s);
  s.rodar(0.1);
  assert.equal(o.t, 'fim');
  assert.deepEqual(linhas(s), SMILE);
  assert.deepEqual(linhas(s, 'matriz2'), SMILE.map((x) => 255 - x));
  const m = s.modulo('matriz1') as Max7219;
  assert.equal(m.brilho, 31 / 32);
  assert.equal((s.modulo('matriz2') as Max7219).brilho, 1 / 32);
  assert.deepEqual([m.aceso(0, 0), m.aceso(0, 2), m.aceso(1, 1), m.aceso(1, 2)], [false, true, true, false]);
});

const LE_ADC = `#include <SPI.h>
int le(byte c) { digitalWrite(10, LOW); SPI.transfer(1); byte a = SPI.transfer((c) << 4); byte b = SPI.transfer(0); digitalWrite(10, HIGH); return ((a & 3) << 8) | b; }
void setup() { Serial.begin(9600); pinMode(10, OUTPUT); digitalWrite(10, HIGH); SPI.begin(); Serial.print(le(8)); Serial.print(' '); Serial.print(le(9)); Serial.print(' '); Serial.print(le(0)); Serial.print(' '); Serial.print(le(1)); Serial.print(" fim"); }
void loop() {}`;
const divisor = (x: string, cima: string, baixo: string) => [`${cima} resistor1.a`, 'resistor1.b resistor2.a', `resistor2.b ${baixo}`, `resistor1.b ${x}`];
test('Uno: MCP3008 lê o divisor, sozinho e em diferença', async () => {
  const p = monta('a', [['uno', 0, 0], ['mcp3008', 300, 0], ['resistor', 0, 300, 0, { r: 1e3 }], ['resistor', 200, 300, 0, { r: 3e3 }]] as Lista,
    [...divisor('mcp30081.CH0', 'uno1.5V', 'uno1.GND'), 'uno1.GND mcp30081.CH1', 'uno1.5V mcp30081.VDD', 'uno1.5V mcp30081.VREF', 'uno1.GND mcp30081.AGND', 'uno1.13 mcp30081.CLK', 'uno1.12 mcp30081.DOUT', 'uno1.11 mcp30081.DIN', "uno1.10 mcp30081.CS'"]);
  const s = new Simulacao(p, await hexDe(LE_ADC)), o = saida(s);
  s.rodar(0.1);
  // 1024 · 3/4 = 768; um a menos por causa dos 50 mΩ do pino de 5 V.
  const [a, b, d, e] = o.t.split(' ');
  assert.ok(Math.abs(Number(a) - 768) <= 1, o.t); assert.equal(b, '0'); assert.equal(d, a); assert.equal(e, '0'); assert.match(o.t, /fim$/);
});

test('Uno: 74595 recebe pelo SPI do chip', async () => {
  const p = monta('r', [['uno', 0, 0], ['ci74595', 300, 0]] as Lista, ['uno1.11 ci745951.SER', 'uno1.13 ci745951.SRCLK', 'uno1.10 ci745951.RCLK']);
  const s = new Simulacao(p, await hexDe('#include <SPI.h>\nvoid setup() { pinMode(10, OUTPUT); SPI.begin(); digitalWrite(10, LOW); SPI.transfer(0xA6); digitalWrite(10, HIGH); }\nvoid loop() {}'));
  s.rodar(0.02);
  assert.equal([...'HGFEDCBA'].map((k) => Number(s.tensao('ci745951', `Q${k}`) > 2.5)).join(''), '10100110');
});

// ---- MicroPython
const PY = (spi: string, cs: number, cs2: number) => `from machine import Pin, SPI, SoftSPI
spi = ${spi}
cs, cs2 = Pin(${cs}, Pin.OUT, value=1), Pin(${cs2}, Pin.OUT, value=1)
def par(r, x):
    cs(0); spi.write(bytes([r, x])); cs(1)
for r, x in ((12, 1), (11, 7), (10, 7)): par(r, x)
for i, x in enumerate(${JSON.stringify(SMILE)}): par(i + 1, x)
b = bytearray(3)
cs2(0); spi.write_readinto(bytes([1, 0x80, 0]), b); cs2(1)
print((b[1] & 3) << 8 | b[2], 'fim')
`;
const montaPy = (tipo: string, v3: string, sck: string, mosi: string, miso: string, cs: string, cs2: string) => monta('p', [[tipo, 0, 0], ['matriz', 400, 0], ['mcp3008', 700, 0], ['resistor', 0, 300, 0, { r: 1e3 }], ['resistor', 200, 300, 0, { r: 1e3 }]] as Lista, [
  ...divisor('mcp30081.CH0', `${tipo}1.${v3}`, `${tipo}1.GND`), ...['VDD', 'VREF'].map((k) => `${tipo}1.${v3} mcp30081.${k}`), `${tipo}1.GND mcp30081.AGND`, `${tipo}1.GND matriz1.GND`, `${tipo}1.${tipo === 'pico' ? 'VBUS' : '5V'} matriz1.VCC`,
  ...['matriz1.CLK', 'mcp30081.CLK'].map((k) => `${tipo}1.${sck} ${k}`), ...['matriz1.DIN', 'mcp30081.DIN'].map((k) => `${tipo}1.${mosi} ${k}`), `${tipo}1.${miso} mcp30081.DOUT`, `${tipo}1.${cs} matriz1.CS`, `${tipo}1.${cs2} mcp30081.CS'`]);
const confere = (s: Simulacao) => {
  const o = saida(s);
  s.rodar(1.5);
  assert.match(o.t, /^51[123] fim/m, o.t);
  assert.deepEqual(linhas(s), SMILE);
};
for (const [nome, tipo, spi, sck, mosi, miso, cs, cs2] of [
  ['SPI do chip', 'esp32', 'SPI(2, baudrate=1000000, sck=Pin(18), mosi=Pin(23), miso=Pin(19))', 18, 23, 19, 5, 4],
  ['SoftSPI', 'esp32', 'SoftSPI(baudrate=100000, sck=Pin(18), mosi=Pin(23), miso=Pin(19))', 18, 23, 19, 5, 4],
  ['SPI do chip', 'esp32s3', 'SPI(1, baudrate=1000000, sck=Pin(12), mosi=Pin(11), miso=Pin(13))', 12, 11, 13, 10, 9],
  ['SPI do chip', 'esp32c3', 'SPI(1, baudrate=1000000, sck=Pin(4), mosi=Pin(6), miso=Pin(5))', 4, 6, 5, 7, 10],
] as const) test(`${tipo}: matriz e MCP3008 no mesmo barramento por ${nome}`, async () => {
  const p = montaPy(tipo, '3V3', `IO${sck}`, `IO${mosi}`, `IO${miso}`, `IO${cs}`, `IO${cs2}`);
  confere(new Simulacao(p, { esp32: await chipEsp32(tipo), codigo: PY(spi, cs, cs2) }));
});
for (const [nome, spi] of [['SPI do chip', 'SPI(0, baudrate=1000000, sck=Pin(18), mosi=Pin(19), miso=Pin(16))'], ['SoftSPI', 'SoftSPI(baudrate=100000, sck=Pin(18), mosi=Pin(19), miso=Pin(16))']])
  test(`Pico: matriz e MCP3008 no mesmo barramento por ${nome}`, () => confere(new Simulacao(montaPy('pico', '3V3', 'GP18', 'GP19', 'GP16', 'GP17', 'GP20'), { firmware, codigo: PY(spi, 17, 20) })));

// ---- toque
for (const [tipo, io] of [['esp32', 4], ['esp32s3', 5]] as const) test(`${tipo}: o sensor de toque muda quando o dedo encosta`, async () => {
  const p = monta('t', [[tipo, 0, 0], ['toque', 0, 200]] as Lista, [`${tipo}1.IO${io} toque1.pad`]);
  const s = new Simulacao(p, { esp32: await chipEsp32(tipo), codigo: `from machine import TouchPad, Pin\nimport time\nt = TouchPad(Pin(${io}))\nwhile True:\n    print(t.read())\n    time.sleep_ms(20)\n` }), o = saida(s);
  const ultimo = () => { s.rodar(s.circ.t + 0.1); return Number(o.t.trim().split('\n').at(-1)); };
  s.rodar(1);
  const solto = ultimo();
  p.pecas[1].v.on = 1; s.atualizar('toque1');
  const tocado = ultimo();
  p.pecas[1].v.on = 0; s.atualizar('toque1');
  assert.deepEqual([solto, tocado, ultimo()], tipo === 'esp32' ? [1000, 300, 1000] : [30000, 90000, 30000]);
  assert.equal(s.avisos.size, 0);
});
test('toque: avisa quando o pino ou a placa não sentem', async () => {
  const s = new Simulacao(monta('t', [['esp32', 0, 0], ['toque', 0, 200]] as Lista, ['esp321.IO5 toque1.pad']), { esp32: await chipEsp32('esp32'), codigo: '' });
  assert.match([...s.avisos].join(), /IO5 não sente toque/);
  const u = new Simulacao(monta('t', [['uno', 0, 0], ['toque', 0, 200]] as Lista, ['uno1.2 toque1.pad']), await hexDe('void setup() {}\nvoid loop() {}'));
  assert.match([...u.avisos].join(), /não tem entrada de toque/);
});

test('Wokwi: matriz de duas unidades vira duas peças em fila', () => {
  const { pecas, fios } = converterWokwi({ parts: [{ type: 'wokwi-arduino-uno', id: 'uno', attrs: {} }, { type: 'wokwi-max7219-matrix', id: 'm', attrs: { chain: '2', color: 'green' } }], connections: [['uno:13', 'm:CLK', '', []], ['uno:11', 'm:DIN', '', []], ['uno:10', 'm:CS', '', []], ['uno:5V', 'm:VCC', '', []], ['uno:GND.1', 'm:GND', '', []]] });
  const s = new Simulacao({ ...monta('w', [], []), pecas, fios });
  const [a, b] = pecas.filter((q) => q.tipo === 'matriz');
  assert.equal(a.v.cor, 'verde');
  const placa = pecas.find((q) => q.tipo === 'uno')!, liga = (x: string, y: string) => fios.some((f) => [[f.a, f.b], [f.b, f.a]].some(([p, q]) => `${p.peca}.${p.pino}` === x && `${q.peca}.${q.pino}` === y));
  assert.ok(liga(`${a.id}.DOUT`, `${b.id}.DIN`)); assert.ok(liga(`${placa.id}.11`, `${a.id}.DIN`)); assert.ok(s.modulo(b.id));
});
