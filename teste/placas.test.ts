import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHIPS } from '../src/chips.ts';
import { compilar } from '../src/compilador.ts';
import { Depuracao } from '../src/depurar.ts';
import type { LcdI2C } from '../src/modulos.ts';
import { TIPOS } from '../src/pecas.ts';
import { EXEMPLOS } from '../src/exemplos.ts';
import { Simulacao } from '../src/simulacao.ts';
import type { Uno } from '../src/uno.ts';
import { firmware, hexDe, montar, perto } from './util.ts';

type Pecas = Parameters<typeof montar>[0];
async function liga(placa: string, codigo: string, pecas: Pecas = [], fios: string[] = []) {
  const s = new Simulacao(montar([[placa], ...pecas], fios), await hexDe(codigo, placa)), o = { t: '' };
  s.uno!.aoEnviar = (b) => { o.t += String.fromCharCode(b); };
  return { s, u: s.uno as Uno, o, linhas: () => o.t.trim().split(/\r?\n/) };
}
/** Fração do tempo em que o pino passa de 2,5 V, e quantas subidas, entre t0 e t0 + dt. */
function medir(s: Simulacao, pino: [string, string], dt: number) {
  let alto = 0, subidas = 0, antes = s.tensao(...pino) > 2.5;
  const t0 = s.circ.t, original = s.circ.aoPassar!;
  s.circ.aoPassar = (h) => { original(h); const a = s.tensao(...pino) > 2.5; if (a) alto += h; if (a && !antes) subidas++; antes = a; };
  s.rodar(t0 + dt);
  s.circ.aoPassar = original;
  return { razao: alto / dt, f: subidas / dt };
}

test('mega: os pinos do desenho e do chip são os do pins_arduino.h', () => {
  const h = readFileSync('bibliotecas/placas/mega/variant/pins_arduino.h', 'utf8').split('digital_pin_to_port_PGM[]')[1];
  const tabela = [...h.split('};')[0].matchAll(/P([A-L]) (\d) \*\* (\d+) \*\*/g)].map((m) => [m[3], m[1] + m[2]]), { pinos } = CHIPS.mega;
  assert.equal(tabela.length, 70);
  for (const [n, p] of tabela) assert.equal(pinos[Number(n) < 54 ? n : `A${Number(n) - 54}`], p, `pino ${n}`);
  for (const t of ['uno', 'nano', 'mega', 'tiny']) for (const { n } of TIPOS[t].pinos) assert.ok(/^(GND\d?|5V|3V3|VCC)$/.test(n) || CHIPS[t].pinos[n] || n in CHIPS[t].analogicos, `${t} ${n}`);
  assert.equal(TIPOS.mega.pinos.length, new Set(TIPOS.mega.pinos.map((p) => `${p.x},${p.y}`)).size);
});

test('mega: tempo, analógico A0 e A15, EEPROM no fim e serial nos dois sentidos', async () => {
  const { s, u, linhas } = await liga('mega', `#include <EEPROM.h>
void setup() { Serial.begin(115200); Serial1.begin(9600); Serial1.println("x"); unsigned long t = micros(); delay(100); t = micros() - t; Serial.println(t);
  Serial.println(analogRead(A0)); Serial.println(analogRead(A15)); EEPROM.write(4095, 77); Serial.println(EEPROM.read(4095)); Serial.println(EEPROM.length()); }
void loop() { if (Serial.available()) Serial.println(Serial.readStringUntil('\\n')); }`, [['resistor', { r: 1000 }], ['resistor', { r: 3000 }]],
  ['mega1.5V resistor1.a', 'resistor1.b resistor2.a', 'resistor2.b mega1.GND4', 'resistor1.b mega1.A15', 'mega1.3V3 mega1.A0']);
  s.rodar(0.2);
  u.receber(new TextEncoder().encode('oi\n'));
  s.rodar(0.25);
  const [t, a0, a15, ee, n, eco] = linhas();
  perto(Number(t), 100000, 20); perto(Number(a0), 675, 2); perto(Number(a15), 767, 2);
  assert.deepEqual([ee, n, eco], ['77', '4096', 'oi']);
});

test('mega: PWM em todos os timers, com a razão e a frequência do Arduino', async () => {
  const pinos = [2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 44, 45, 46], { s } = await liga('mega', `void setup() { ${pinos.map((p) => `analogWrite(${p}, 64);`).join(' ')} } void loop() {}`, [['resistor']], pinos.map((p) => `mega1.${p} resistor1.a`).slice(0, 1).concat(pinos.slice(1).map((p) => `mega1.${p} mega1.${p}`)));
  s.rodar(0.01);
  for (const p of pinos) { const { razao, f } = medir(s, ['mega1', String(p)], 0.05); perto(razao, [4, 13].includes(p) ? 65 / 256 : 64 / 255, 0.006); perto(f, [4, 13].includes(p) ? 976.6 : 490.2, 25); }
});

test('mega: attachInterrupt nos seis pinos, tone, Servo e I2C em 20 e 21', async () => {
  const pinos = [2, 3, 18, 19, 20, 21];
  const { s, linhas } = await liga('mega', `volatile int n[6];
${pinos.map((_, i) => `void f${i}() { n[${i}]++; }`).join('\n')}
void setup() { Serial.begin(115200); pinMode(30, OUTPUT); ${pinos.map((p, i) => `attachInterrupt(digitalPinToInterrupt(${p}), f${i}, ${i % 2 ? 'RISING' : 'CHANGE'});`).join(' ')}
  for (int i = 0; i < 6; i++) { digitalWrite(30, !(i & 1)); delay(1); } for (int i = 0; i < 6; i++) { Serial.print(n[i]); Serial.print(' '); } Serial.println(); tone(40, 1000); }
void loop() {}`, [], pinos.map((p) => `mega1.30 mega1.${p}`).concat('mega1.40 mega1.41'));
  s.rodar(0.03);
  assert.equal(linhas()[0].trim(), '6 3 6 3 6 3');
  perto(medir(s, ['mega1', '40'], 0.05).f, 1000, 21);
  const b = await liga('mega', `#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <Servo.h>
LiquidCrystal_I2C lcd(0x27, 16, 2); Servo m;
void setup() { lcd.init(); lcd.backlight(); lcd.print("Mega"); m.attach(9); m.write(180); } void loop() {}`, [['lcdi2c', { end: '39', tam: '16x2' }]], ['mega1.5V lcdi2c1.VCC', 'mega1.GND lcdi2c1.GND', 'mega1.20 lcdi2c1.SDA', 'mega1.21 lcdi2c1.SCL', 'mega1.9 mega1.10']);
  b.s.rodar(0.2);
  assert.equal(String.fromCharCode(...(b.s.modulo('lcdi2c1') as LcdI2C).lcd.ram.slice(0, 4)), 'Mega');
  const { razao, f } = medir(b.s, ['mega1', '9'], 0.2);
  perto(razao * 0.02, 2.4e-3, 0.03e-3); perto(f, 50, 5.1);
});

test('mega: programa acima de 64 KB roda e lê dados do fim da flash', async () => {
  const { s, linhas } = await liga('mega', `const char a[30000] PROGMEM = {1}; const char b[30000] PROGMEM = {2}; const char c[30000] PROGMEM = {3}; const char z[9] __attribute__((section(".fini1"), used)) = "longe";
void setup() { Serial.begin(115200); int k = random(3); long s = pgm_read_byte(&a[k * 0]) + pgm_read_byte(&b[k * 0]) + pgm_read_byte(&c[k * 0]); Serial.println(s); for (int i = 0; i < 5; i++) Serial.print((char)pgm_read_byte_far(pgm_get_far_address(z) + i)); Serial.println(); }
void loop() {}`);
  s.rodar(0.05);
  assert.equal(linhas()[1], 'longe');
});

test('tiny: 8 MHz, PWM nos três pinos, analógico e interrupção', async () => {
  const { s } = await liga('tiny', `volatile byte n;
void f() { n++; }
void setup() { pinMode(3, INPUT); analogWrite(1, 64); analogWrite(4, 192); attachInterrupt(0, f, RISING); }
void loop() { analogWrite(0, analogRead(A3) / 4); if (n >= 10) analogWrite(4, 32); }`, [['pot', { pos: 50 }], ['gerador', { forma: 'quadrada', amp: 2.5, dc: 2.5, f: 100 }]],
  ['tiny1.VCC pot1.a', 'tiny1.GND pot1.b', 'pot1.cursor tiny1.PB3', 'gerador1.+ tiny1.PB2', 'gerador1.− tiny1.GND', 'tiny1.PB0 tiny1.PB0', 'tiny1.PB1 tiny1.PB1', 'tiny1.PB4 tiny1.PB4']);
  s.rodar(0.03);
  perto(medir(s, ['tiny1', 'PB4'], 0.02).razao, 193 / 256, 0.01);
  s.rodar(0.15);
  perto(medir(s, ['tiny1', 'PB0'], 0.05).razao, 0.5, 0.01);
  const b = medir(s, ['tiny1', 'PB1'], 0.05), c = medir(s, ['tiny1', 'PB4'], 0.05);
  perto(b.razao, 65 / 256, 0.01); perto(b.f, 8e6 / 64 / 256, 21);
  perto(c.razao, 33 / 256, 0.01); perto(c.f, 8e6 / 4 / 256, 60);
});

test('tiny: delay, tone, EEPROM, referência interna e depuração', async () => {
  const codigo = `#include <EEPROM.h>
int lido, volta; long antes;
void setup() { pinMode(1, OUTPUT); EEPROM.write(500, 42); lido = EEPROM.read(500); analogReference(INTERNAL2V56); volta = analogRead(A3); tone(0, 440, 100); }
void loop() { digitalWrite(1, !digitalRead(1)); delay(5); }`;
  const { hex, elf } = await firmware(codigo, [], 'tiny'), s = new Simulacao(montar([['tiny'], ['fonte', { v: 1 }]], ['fonte1.+ tiny1.PB3', 'fonte1.− tiny1.GND', 'tiny1.PB0 tiny1.PB0', 'tiny1.PB1 tiny1.PB1']), hex), u = s.uno as Uno;
  u.depuracao = new Depuracao(elf);
  s.rodar(0.02);
  perto(medir(s, ['tiny1', 'PB0'], 0.05).f, 440, 21);
  s.rodar(0.15);
  assert.equal(medir(s, ['tiny1', 'PB0'], 0.05).f, 0);
  perto(medir(s, ['tiny1', 'PB1'], 0.2).f, 100, 5);
  const v = u.depuracao.mostrar((e, n) => new DataView(u.cpu.data.buffer, e, n), u.cpu.data.length).map((l) => l.replace(/\s+/, ' '));
  assert.ok(v.includes('lido 42') && v.includes('volta 400'), v.join('|'));
});

test('tiny: LCD por I2C, pino a pino, e código maior que 4 KB', async () => {
  const { s, u } = await liga('tiny', `#include <Wire.h>
#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 16, 2); const char enche[3000] PROGMEM = {7};
void setup() { lcd.init(); lcd.backlight(); lcd.print(sqrt(2.0), 4 + (pgm_read_byte(&enche[millis() > 1000]) - 7) * 0); lcd.setCursor(0, 1); lcd.print(sin(1.0) * 1000, 1); Wire.beginTransmission(0x50); lcd.print(Wire.endTransmission()); }
void loop() {}`, [['lcdi2c', { end: '39', tam: '16x2' }]], ['tiny1.VCC lcdi2c1.VCC', 'tiny1.GND lcdi2c1.GND', 'tiny1.PB0 lcdi2c1.SDA', 'tiny1.PB2 lcdi2c1.SCL']);
  s.rodar(0.3);
  const { lcd } = s.modulo('lcdi2c1') as LcdI2C, t = (i: number, n: number) => String.fromCharCode(...lcd.ram.slice(lcd.posicao(i, 0, 16), lcd.posicao(i, 0, 16) + n));
  assert.deepEqual([t(0, 6), t(1, 6)], ['1.4142', '841.52']);
  assert.ok(u.cpu.progBytes.findLastIndex((b) => b !== 255) > 4096);
});

test('tiny: o que não existe nele é explicado antes de compilar', async () => {
  const r = await compilar('#include <Servo.h>\n// Serial.x\nvoid setup() { Serial.begin(9600); }\nvoid loop() {}', [], 'tiny');
  assert.deepEqual(!r.ok && r.erros.map((e) => e.linha), [1, 3]);
});

test('saídas do programa: avisa quando o pino acionado está sem fio e o que tem fio ficou parado', async () => {
  const pisca = (p: number) => `void setup(){pinMode(${p},OUTPUT);} void loop(){digitalWrite(${p},HIGH);delay(5);digitalWrite(${p},LOW);delay(5);}`;
  const resumo = async (codigo: string, pino: string) => {
    const { s } = await liga('uno', codigo, [['resistor']], [`uno1.${pino} resistor1.a`, 'resistor1.b uno1.GND']);
    s.rodar(0.02); s.medir();
    return s.resumoSaidas();
  };
  assert.deepEqual(await resumo(pisca(12), '13'), { alerta: true, curto: 'Pino 12 sem fio', texto: 'O programa aciona o pino 12, que está sem fio. Há fio no pino 13, que o programa não aciona.' });
  assert.deepEqual(await resumo(pisca(12), '12'), { alerta: false, curto: 'Rodando, pino 12', texto: 'Pinos que o programa aciona: 12.' });
  assert.deepEqual(await resumo('void setup(){Serial.begin(9600);} void loop(){Serial.println(analogRead(A0));delay(5);}', 'A0'), { alerta: false, curto: 'Rodando', texto: '' }); // o TX da Serial não conta como pino acionado
  assert.deepEqual(await resumo(pisca(13), '12'), { alerta: false, curto: 'Rodando, pino 13', texto: 'Pinos que o programa aciona: 13 (LED da placa).' });
});

test('termômetro do ATtiny85: o LCD acompanha o LM35 de 0 a 150 °C', async () => {
  const p = EXEMPLOS.map((e) => e.projeto()).find((q) => q.nome === 'Termômetro com ATtiny85')!, s = new Simulacao(p, await hexDe(p.codigo, 'tiny'));
  let ate = 1.5;
  for (const temp of [25, 0, 110, 150]) {
    p.pecas.find((q) => q.tipo === 'lm35')!.v.temp = temp; s.atualizar('lm351'); s.rodar(ate += 0.6);
    const { lcd } = s.modulo('lcdi2c1') as LcdI2C, k = lcd.posicao(1, 0, 16);
    perto(parseFloat(String.fromCharCode(...lcd.ram.slice(k, k + 6))), temp, 0.35); // um degrau (0,25) e o arredondamento da tela (0,05)
  }
});
