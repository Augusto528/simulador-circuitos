import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EEPROMMemoryBackend } from 'avr8js';
import { juntarAbas, lerMensagens } from '../src/compilador.ts';
import { Depuracao } from '../src/depurar.ts';
import { Encoder, Hd44780, Oled, Servo, type LcdI2C, type LcdParalelo } from '../src/modulos.ts';
import { Simulacao } from '../src/simulacao.ts';
import type { Uno } from '../src/uno.ts';
import { firmware, hexDe, montar, perto } from './util.ts';

type Pecas = Parameters<typeof montar>[0];
async function rodar(codigo: string, pecas: Pecas, fios: string[], ate: number) {
  const p = montar([['uno'], ...pecas], fios), s = new Simulacao(p, await hexDe(codigo));
  let serial = '';
  s.uno!.aoEnviar = (b) => { serial += String.fromCharCode(b); };
  s.rodar(ate);
  return { p, s, serial: () => serial, linhas: () => serial.trim().split(/\r?\n/) };
}
const tela = (l: Hd44780, C = 16, L = 2) => Array.from({ length: L }, (_, i) => Array.from({ length: C }, (_, c) => String.fromCharCode(l.ram[l.posicao(i, c, C)])).join('').trimEnd());

const LCD = ['uno1.5V lcd1.VDD', 'uno1.GND lcd1.VSS', 'uno1.GND lcd1.V0', 'uno1.GND lcd1.RW', 'uno1.12 lcd1.RS', 'uno1.11 lcd1.E', 'uno1.5 lcd1.D4', 'uno1.4 lcd1.D5', 'uno1.3 lcd1.D6', 'uno1.2 lcd1.D7', 'uno1.5V lcd1.A', 'uno1.GND lcd1.K'];
test('LCD paralelo com a LiquidCrystal original', async () => {
  const { s } = await rodar(`#include <LiquidCrystal.h>
LiquidCrystal lcd(12, 11, 5, 4, 3, 2);
byte grau[8] = {4, 10, 4, 0, 0, 0, 0, 31};
void setup() { lcd.createChar(1, grau); lcd.begin(16, 2); lcd.print("Eletronica"); lcd.setCursor(3, 1); lcd.print(-12.5, 1); lcd.write(byte(1)); lcd.cursor(); }
void loop() {}`, [['lcd']], LCD, 0.3);
  const m = s.modulo('lcd1') as LcdParalelo;
  assert.deepEqual(tela(m.lcd), ['Eletronica', '   -12.5\x01']);
  assert.deepEqual([...m.lcd.cg.slice(8, 16)], [4, 10, 4, 0, 0, 0, 0, 31]);
  assert.ok(m.aceso && m.contraste === 1 && m.lcd.cursor);
  assert.equal(m.lcd.cursorEm, 0x49);
});

test('HD44780: 8 bits, deslocar a janela, escrever da direita para a esquerda', () => {
  const l = new Hd44780(), c = (b: number, rs = false) => l.borda(rs, b >> 4, b & 15);
  for (const b of [0x38, 0x0c, 0x06, 0x01]) c(b);
  for (const k of 'ABC') c(k.charCodeAt(0), true);
  c(0x18); assert.equal(tela(l)[0], 'BC');
  c(0x1c); c(0x1c); assert.equal(tela(l)[0], ' ABC');
  c(0x02); c(0x80 + 5); c(0x04); for (const k of 'XY') c(k.charCodeAt(0), true);
  assert.equal(tela(l)[0], 'ABC YX');
  c(0x06); c(0x80 + 39); c(0x5a, true); c(0x57, true); assert.equal(l.ram[0x40], 0x57); // fim da linha 1 segue na 2
});

test('LCD por I2C, na linha certa do 20x4, e endereço errado não responde', async () => {
  const { s, linhas } = await rodar(`#include <Wire.h>
#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x3F, 20, 4);
void setup() {
  Serial.begin(9600); lcd.init(); lcd.backlight();
  for (int i = 0; i < 4; i++) { lcd.setCursor(i, i); lcd.print("linha "); lcd.print(i + 1); }
  for (byte e = 1; e < 127; e++) { Wire.beginTransmission(e); if (Wire.endTransmission() == 0) Serial.println(e, HEX); }
}
void loop() {}`, [['lcdi2c', { end: '63', tam: '20x4' }], ['oled']], ['uno1.5V lcdi2c1.VCC', 'uno1.GND lcdi2c1.GND', 'uno1.A4 lcdi2c1.SDA', 'uno1.A5 lcdi2c1.SCL', 'uno1.5V oled1.VCC', 'uno1.GND2 oled1.GND', 'uno1.A4 oled1.SDA', 'uno1.A5 oled1.SCL'], 0.5);
  const m = s.modulo('lcdi2c1') as LcdI2C;
  assert.deepEqual(tela(m.lcd, 20, 4), ['linha 1', ' linha 2', '  linha 3', '   linha 4']);
  assert.ok(m.aceso);
  assert.deepEqual(linhas(), ['3C', '3F']); // o varredor de endereços acha os dois
});

test('OLED com Adafruit_SSD1306: pontos no lugar', async () => {
  const { s } = await rodar(`#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
Adafruit_SSD1306 d(128, 64, &Wire, -1);
void setup() { d.begin(SSD1306_SWITCHCAPVCC, 0x3C); d.clearDisplay(); d.drawRect(0, 0, 128, 64, WHITE); d.drawPixel(10, 20, WHITE); d.fillRect(100, 50, 5, 3, WHITE); d.display(); }
void loop() {}`, [['oled']], ['uno1.5V oled1.VCC', 'uno1.GND oled1.GND', 'uno1.A4 oled1.SDA', 'uno1.A5 oled1.SCL'], 0.4);
  const m = s.modulo('oled1') as Oled;
  let n = 0, errado = 0;
  for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) {
    const deve = x === 0 || y === 0 || x === 127 || y === 63 || (x === 10 && y === 20) || (x >= 100 && x < 105 && y >= 50 && y < 53);
    if (m.ponto(x, y)) n++;
    if (m.ponto(x, y) !== deve) errado++;
  }
  assert.equal(errado, 0); assert.equal(n, 2 * 128 + 2 * 62 + 1 + 15);
});

test('Servo: write e writeMicroseconds levam ao ângulo, a 60° por 0,1 s', async () => {
  const cod = (x: string) => `#include <Servo.h>\nServo s;\nvoid setup() { s.attach(9); ${x} }\nvoid loop() {}`;
  const fios = ['uno1.5V servo1.+', 'uno1.GND servo1.−', 'uno1.9 servo1.sinal'];
  for (const [x, ang] of [['s.write(30);', 30], ['s.write(180);', 180], ['s.writeMicroseconds(1000);', ((1000 - 544) * 180) / 1856]] as const) {
    const { s } = await rodar(cod(x), [['servo']], fios, 0.6);
    perto((s.modulo('servo1') as Servo).angulo, ang, 1);
  }
  // Saindo de 90°, chega em 150° cerca de 0,1 s depois do primeiro pulso (que sai em até 20 ms).
  const p = montar([['uno'], ['servo']], fios), s = new Simulacao(p, await hexDe(cod('s.write(150);')));
  const m = s.modulo('servo1') as Servo;
  let t0 = 0; while (m.angulo < 90.01 && s.circ.t < 0.1) { s.rodar(s.circ.t + 1e-3); t0 = s.circ.t; }
  while (m.angulo < 149 && s.circ.t < 0.5) s.rodar(s.circ.t + 1e-3);
  perto(s.circ.t - t0, 0.1, 0.005);
});

test('HC-SR04: a conta do sketch dá a distância da ficha', async () => {
  for (const d of [2, 37, 250]) {
    const { linhas } = await rodar(`void setup() { Serial.begin(9600); pinMode(7, OUTPUT); pinMode(6, INPUT); }
void loop() { digitalWrite(7, LOW); delayMicroseconds(2); digitalWrite(7, HIGH); delayMicroseconds(10); digitalWrite(7, LOW);
  long us = pulseIn(6, HIGH); Serial.println(us * 0.0343 / 2); delay(60); }`, [['hcsr04', { dist: d }]], ['uno1.5V hcsr041.VCC', 'uno1.GND hcsr041.GND', 'uno1.7 hcsr041.TRIG', 'uno1.6 hcsr041.ECHO'], 0.3);
    for (const l of linhas().slice(0, 3)) perto(Number(l), d, Math.max(0.1, 0.007 * d)); // o pulseIn de verdade também perde o tempo da interrupção do millis
  }
});

test('DHT22 e DHT11 com a biblioteca da Adafruit', async () => {
  for (const [modelo, temp, umid] of [['DHT22', -12.3, 45.6], ['DHT22', 31.7, 88.2], ['DHT11', 27, 63]] as const) {
    const { linhas } = await rodar(`#include <DHT.h>\nDHT dht(2, ${modelo});\nvoid setup() { Serial.begin(9600); dht.begin(); Serial.println(dht.readTemperature()); Serial.println(dht.readHumidity()); }\nvoid loop() {}`,
      [['dht', { modelo, temp, umid }]], ['uno1.5V dht1.VCC', 'uno1.GND dht1.GND', 'uno1.2 dht1.DADO'], 0.4);
    const [t, u] = linhas().map(Number);
    perto(t, temp, 0.051); perto(u, umid, 0.051);
  }
});

test('Encoder: horário soma, anti-horário subtrai, um por encaixe; botão', async () => {
  const p = montar([['uno'], ['encoder']], ['uno1.5V encoder1.+', 'uno1.GND encoder1.GND', 'uno1.2 encoder1.CLK', 'uno1.3 encoder1.DT', 'uno1.4 encoder1.SW']);
  const s = new Simulacao(p, await hexDe(`volatile int n = 0; int antes = 0; bool sw = true;
void gira() { if (digitalRead(2) != digitalRead(3)) n++; else n--; }
void setup() { Serial.begin(115200); pinMode(4, INPUT_PULLUP); attachInterrupt(0, gira, FALLING); }
void loop() { if (n != antes) { antes = n; Serial.println(n); } bool b = digitalRead(4); if (b != sw) { sw = b; Serial.println(b ? "solto" : "aperta"); } }`));
  let t = ''; s.uno!.aoEnviar = (b) => { t += String.fromCharCode(b); };
  const v = p.pecas[1].v, toca = (on: number, dur: number) => { v.on = on; s.atualizar('encoder1'); s.rodar(s.circ.t + dur); v.on = 0; s.atualizar('encoder1'); s.rodar(s.circ.t + 0.05); };
  s.rodar(0.05); toca(2, 0.05); toca(2, 0.05); toca(3, 0.3); toca(1, 0.05);
  assert.deepEqual(t.trim().split(/\r?\n/), ['1', '2', '1', '0', '-1', 'aperta', 'solto']);
  assert.equal((s.modulo('encoder1') as Encoder).pos, -4);
});

test('Teclado 4x4 com a Keypad: cada tecla é a sua, mesmo lida logo depois de acionar a coluna', async () => {
  const p = montar([['uno'], ['teclado']], [9, 8, 7, 6].map((k, i) => `uno1.${k} teclado1.L${i + 1}`).concat([5, 4, 3, 2].map((k, i) => `uno1.${k} teclado1.C${i + 1}`)));
  const s = new Simulacao(p, await hexDe(`#include <Keypad.h>
char t[4][4] = {{'1','2','3','A'},{'4','5','6','B'},{'7','8','9','C'},{'*','0','#','D'}};
byte l[4] = {9, 8, 7, 6}, c[4] = {5, 4, 3, 2};
Keypad k = Keypad(makeKeymap(t), l, c, 4, 4);
void setup() { Serial.begin(9600); }
void loop() { char x = k.getKey(); if (x) Serial.print(x); }`));
  let t = ''; s.uno!.aoEnviar = (b) => { t += String.fromCharCode(b); };
  for (let i = 1; i <= 16; i++) for (const on of [i, 0]) { p.pecas[1].v.on = on; s.atualizar('teclado1'); s.rodar(s.circ.t + 0.06); }
  assert.equal(t, '123A456B789C*0#D');
});

test('EEPROM guarda entre uma execução e outra; SPI não trava', async () => {
  const mem = new EEPROMMemoryBackend(1024), p = montar([['uno']], []), hex = await hexDe(`#include <EEPROM.h>
#include <SPI.h>
#include <avr/eeprom.h>
void setup() { Serial.begin(9600); SPI.begin(); SPI.transfer(0x55); float f = 0; EEPROM.get(10, f); if (isnan(f)) f = 1.5; else f += 1; EEPROM.put(10, f); eeprom_write_word((uint16_t *)20, 0xBEEF); Serial.print(f); Serial.print(eeprom_read_word((uint16_t *)20), HEX); }
void loop() {}`);
  for (const deve of ['1.50BEEF', '2.50BEEF']) { const s = new Simulacao(p, hex, mem); let t = ''; s.uno!.aoEnviar = (b) => { t += String.fromCharCode(b); }; s.rodar(0.1); assert.equal(t, deve); }
});

const ABAS = [{ nome: 'motor.h', codigo: '#pragma once\nstruct Motor {\n  int pino;\n  void liga();\n};\nextern int ligados;' }, { nome: 'motor.cpp', codigo: '#include <Arduino.h>\n#include "motor.h"\nint ligados = 0;\nvoid Motor::liga() {\n  ligados++;\n  digitalWrite(pino, HIGH);\n}' }];
const PRINCIPAL = '#include "motor.h"\n// #include "nada.h"\nMotor m = {8};\nfloat x = 0.5;\nvoid setup() {\n  Serial.begin(9600);\n  dobra();\n  m.liga();\n  Serial.println(ligados);\n}\nvoid dobra() {\n  x *= 2;\n}\nvoid loop() {\n  x += 1;\n  delay(10);\n}';
test('abas: .h e .cpp compilam juntos e o erro aponta a aba e a linha', async () => {
  const s = new Simulacao(montar([['uno']], []), (await firmware(PRINCIPAL, ABAS)).hex);
  let t = ''; s.uno!.aoEnviar = (b) => { t += String.fromCharCode(b); };
  s.rodar(0.05); assert.equal(t.trim(), '1');
  const erro = async (sketch: string, abas = ABAS) => { try { return lerMensagens((await firmware(sketch, abas)).stderr.join('\n'), 'error'); } catch (e) { return lerMensagens(String((e as Error).message), 'error'); } };
  assert.deepEqual((await erro(PRINCIPAL, [ABAS[0], { ...ABAS[1], codigo: ABAS[1].codigo.replace('ligados++', 'ligado++') }])).map((e) => [e.aba, e.linha]), [['motor.cpp', 5]]);
  assert.deepEqual((await erro(PRINCIPAL.replace('m.liga()', 'm.lig()'))).map((e) => [e.aba, e.linha]), [[undefined, 8]]);
  assert.ok(!juntarAbas('void setup(){}\nvoid loop(){}', []).includes('motor'));
});

test('depuração: parada, passo por linha, por cima e variáveis', async () => {
  const f = await firmware(PRINCIPAL, ABAS), s = new Simulacao(montar([['uno']], []), f.hex), u = s.uno as Uno;
  u.depuracao = new Depuracao(f.elf);
  const vars = () => u.depuracao!.mostrar((e, n) => new DataView(u.cpu.data.buffer, e, n), u.cpu.data.length).map((l) => l.replace(/\s+/, ' '));
  const vai = () => { s.rodar(s.circ.t + 0.2); assert.ok(u.pausada, 'não parou'); return `${u.linha!.aba}:${u.linha!.linha}`; };
  u.parar([{ aba: 'sketch', linha: 14 }]); // a chave do loop não gera código: vale a linha 15
  assert.equal(vai(), 'sketch:15');
  assert.ok(vars().includes('x 1') && vars().includes('ligados 1') && vars().includes('m (objeto)') === false, vars().join('|'));
  u.parar([]);
  const t = s.circ.t; u.proximaLinha(true); vai(); u.proximaLinha(true); vai();
  perto(s.circ.t - t, 0.01, 1e-3); // passou por cima do delay(10)
  u.parar([{ aba: 'motor.cpp', linha: 5 }]); u.continuar(); s.rodar(s.circ.t + 0.1); assert.equal(u.pausada, false); // só no setup
  const s2 = new Simulacao(montar([['uno']], []), f.hex), u2 = s2.uno as Uno;
  u2.depuracao = u.depuracao; u2.parar([{ aba: 'motor.cpp', linha: 5 }]); s2.rodar(0.1);
  assert.deepEqual(u2.linha, { aba: 'motor.cpp', linha: 5 });
});
