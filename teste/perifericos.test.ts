import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { frasesGps, Neopixel, Passo28, PassoA4988 } from '../src/modulos.ts';
import { Simulacao } from '../src/simulacao.ts';
import { Uno } from '../src/uno.ts';
import { chipEsp32, hexDe, montar, perto } from './util.ts';

const ouvir = (s: Simulacao) => { const r = { t: '' }; (s.uno as Uno).aoEnviar = (b) => { r.t += String.fromCharCode(b); }; return r; };

test('NeoPixel com a biblioteca da Adafruit: cor certa em cada LED, sobra na segunda fita e consumo', async () => {
  const hex = await hexDe(`#include <Adafruit_NeoPixel.h>
Adafruit_NeoPixel fita(6, 6, NEO_GRB + NEO_KHZ800);
void setup() { fita.begin(); fita.setPixelColor(0, 255, 0, 0); fita.setPixelColor(1, fita.Color(1, 128, 254)); fita.setPixelColor(5, 0, 0, 77); fita.show(); }
void loop() {}`);
  const p = montar([['uno'], ['neopixel', { n: 4 }], ['neopixel', { n: 2 }]], ['uno1.6 neopixel1.DIN', 'uno1.5V neopixel1.VCC', 'uno1.GND neopixel1.GND', 'neopixel1.DOUT neopixel2.DIN', 'uno1.5V neopixel2.VCC', 'uno1.GND neopixel2.GND']);
  const s = new Simulacao(p, hex); s.rodar(0.02);
  const a = (s.modulo('neopixel1') as Neopixel).cores, b = (s.modulo('neopixel2') as Neopixel).cores;
  assert.deepEqual([...a], [0, 255, 0, 128, 1, 254, 0, 0, 0, 0, 0, 0]); // verde, vermelho, azul
  assert.deepEqual([...b], [0, 0, 0, 0, 0, 77]);
  perto(s.correnteAgora('neopixel1'), 4 * 0.6e-3 + (255 + 383) * 0.02 / 255, 1e-4);
});

test('28BYJ-48 com a Stepper: 2048 passos dão uma volta; rápido demais ele não sai do lugar', async () => {
  const fios = ['uno1.8 passo281.IN1', 'uno1.9 passo281.IN2', 'uno1.10 passo281.IN3', 'uno1.11 passo281.IN4', 'uno1.5V passo281.+', 'uno1.GND passo281.−'];
  const roda = async (rpm: number, passos: number, t: number, ordem = '8, 10, 9, 11') => {
    const s = new Simulacao(montar([['uno'], ['passo28']], fios), await hexDe(`#include <Stepper.h>
Stepper m(2048, ${ordem});
void setup() { m.setSpeed(${rpm}); m.step(${passos}); }
void loop() {}`));
    s.rodar(t); return { s, a: (s.modulo('passo281') as Passo28).angulo };
  };
  const { s, a } = await roda(12, 512, 1.4); perto(a, 90, 0.5); perto(s.correnteAgora('passo281'), 2 * 5 / 62, 2e-3);
  perto((await roda(12, -256, 0.8)).a, -45, 0.5);
  assert.ok(Math.abs((await roda(60, 512, 0.5)).a) < 5);
  assert.ok(Math.abs((await roda(12, 512, 1.4, '8, 9, 10, 11')).a) < 5); // fios fora da ordem da biblioteca: só vibra
});

test('A4988: passo inteiro, 1/16 e o motor solto com EN em 1', async () => {
  const codigo = (n: number) => `void setup() { pinMode(3, OUTPUT); pinMode(4, OUTPUT); digitalWrite(4, HIGH); for (int i = 0; i < ${n}; i++) { digitalWrite(3, HIGH); delayMicroseconds(5); digitalWrite(3, LOW); delayMicroseconds(${n > 60 ? 300 : 2000}); } } void loop() {}`;
  const monta = (mais: string[]) => montar([['uno'], ['passoA4988'], ['fonte', { v: 12 }]], ['uno1.3 passoA49881.STEP', 'uno1.4 passoA49881.DIR', 'uno1.5V passoA49881.VDD', 'uno1.GND passoA49881.GND', 'fonte1.+ passoA49881.VMOT', 'fonte1.− uno1.GND', ...mais]);
  const ang = async (n: number, mais: string[] = []) => { const s = new Simulacao(monta(mais), await hexDe(codigo(n))); s.rodar(0.15); return (s.modulo('passoA49881') as PassoA4988).angulo; };
  perto(await ang(50), 90, 0.01);
  perto(await ang(320, ['uno1.5V passoA49881.MS1', 'uno1.5V passoA49881.MS2', 'uno1.5V passoA49881.MS3']), 36, 0.01);
  perto(await ang(50, ["uno1.5V passoA49881.EN'"]), 0, 1e-9);
});

test('MPU6050 com a biblioteca da Adafruit e lendo os registradores', async () => {
  const p = (v = {}) => montar([['uno'], ['mpu6050', { rol: 30, arf: -45, gx: 100, temp: 31, ...v }]], ['uno1.A4 mpu60501.SDA', 'uno1.A5 mpu60501.SCL', 'uno1.5V mpu60501.VCC', 'uno1.GND mpu60501.GND']);
  const s = new Simulacao(p(), await hexDe(`#include <Adafruit_MPU6050.h>
Adafruit_MPU6050 mpu;
void setup() { Serial.begin(115200); if (!mpu.begin()) { Serial.print("nada"); return; } sensors_event_t a, g, t; mpu.getEvent(&a, &g, &t);
Serial.print(a.acceleration.x); Serial.print(' '); Serial.print(a.acceleration.y); Serial.print(' '); Serial.print(a.acceleration.z); Serial.print(' '); Serial.print(g.gyro.x); Serial.print(' '); Serial.print(t.temperature); }
void loop() {}`)), r = ouvir(s);
  s.rodar(0.6);
  // 9,807·(−sen(−45°), sen 30° cos 45°, cos 30° cos 45°); 100 °/s = 1,745 rad/s.
  [6.93, 3.47, 6.0, 1.75, 31].forEach((x, i) => perto(Number(r.t.split(' ')[i]), x, 0.02));
  const c = new Simulacao(p({ rol: 0, arf: 0 }), await hexDe(`#include <Wire.h>
int le(byte r) { Wire.beginTransmission(0x68); Wire.write(r); Wire.endTransmission(false); Wire.requestFrom(0x68, 2); int h = Wire.read(); return h << 8 | Wire.read(); }
void setup() { Serial.begin(115200); Wire.begin(); Serial.print(le(0x3F)); Serial.print(' '); Wire.beginTransmission(0x68); Wire.write(0x6B); Wire.write(0); Wire.endTransmission(); Serial.print(le(0x3F)); }
void loop() {}`)), q = ouvir(c);
  c.rodar(0.1); assert.equal(q.t, '0 16384'); // dormindo até alguém acordar
});

test('GPS: frases com soma de verificação, e Mega lendo na Serial1', async () => {
  const c = { lat: -20.5, lon: -40.25, alt: 12, vel: 18.52, rumo: 90 }, f = frasesGps(c, new Date(Date.UTC(2026, 11, 30, 12, 34, 56)));
  assert.match(f, /^\$GPRMC,123456\.00,A,2030\.00000,S,04015\.00000,W,10\.000,90\.00,301226,,,A\*/);
  for (const l of f.trim().split('\r\n')) { const [, corpo, soma] = /^\$(.*)\*(..)$/.exec(l)!; assert.equal([...corpo].reduce((x, k) => x ^ k.charCodeAt(0), 0), parseInt(soma, 16)); }
  const s = new Simulacao(montar([['mega'], ['gps', c]], ['mega1.19 gps1.TX', 'mega1.5V gps1.VCC', 'mega1.GND gps1.GND']), await hexDe(`#include <TinyGPSPlus.h>
TinyGPSPlus gps; bool foi;
void setup() { Serial.begin(115200); Serial1.begin(9600); }
void loop() { while (Serial1.available()) gps.encode(Serial1.read()); if (!foi && gps.location.isValid() && gps.altitude.isValid()) { foi = true; Serial.print(gps.location.lat(), 4); Serial.print(' '); Serial.print(gps.location.lng(), 4); Serial.print(' '); Serial.print(gps.speed.kmph()); Serial.print(' '); Serial.print(gps.failedChecksum()); } }`, 'mega')), r = ouvir(s);
  s.rodar(0.6); assert.equal(r.t, '-20.5000 -40.2500 18.52 0');
});

test('GPS no Uno pela SoftwareSerial', async () => {
  const s = new Simulacao(montar([['uno'], ['gps', { lat: 1.25 }]], ['uno1.4 gps1.TX', 'uno1.5V gps1.VCC', 'uno1.GND gps1.GND']), await hexDe(`#include <SoftwareSerial.h>
SoftwareSerial g(4, 3);
void setup() { Serial.begin(115200); g.begin(9600); }
void loop() { while (g.available()) Serial.write(g.read()); }`)), r = ouvir(s);
  s.rodar(0.5); assert.match(r.t, /^\$GPRMC,\d{6}\.00,A,0115\.00000,N,/); assert.match(r.t, /\$GPGGA,.*\*[0-9A-F]{2}\r\n$/);
});

test('Mega: Serial1 e Serial2 ligadas entre si, e o byte no pino bit a bit', async () => {
  const p = montar([['mega'], ['canal']], ['mega1.18 mega1.17', 'mega1.16 mega1.19', 'canal1.+ mega1.18', 'canal1.− mega1.GND']);
  const s = new Simulacao(p, await hexDe(`void setup() { Serial.begin(115200); Serial1.begin(9600); Serial2.begin(9600, SERIAL_8N1); delay(10); Serial1.print("U!"); }
void loop() { while (Serial2.available()) Serial2.write(Serial2.read() + 1); while (Serial1.available()) Serial.write(Serial1.read()); }`, 'mega')), r = ouvir(s);
  s.rodar(0.01); const t0 = s.circ.t; let desceu = -1; const bits: number[] = [];
  while (desceu < 0 && s.circ.t < t0 + 0.01) { s.rodar(s.circ.t + 2e-6); if (s.tensao('mega1', '18') < 2) desceu = s.circ.t; }
  for (let i = 0; i < 10; i++) { s.rodar(desceu + (i + 0.5) / 9600); bits.push(Number(s.tensao('mega1', '18') > 2.5)); }
  assert.deepEqual(bits, [0, 1, 0, 1, 0, 1, 0, 1, 0, 1]); // 'U' = 0x55
  s.rodar(0.03); assert.equal(r.t, 'V"');
});

for (const placa of ['pico', 'esp32', 'esp32s3', 'esp32c3']) test(`NeoPixel em MicroPython: ${placa}`, async () => {
  const n = placa === 'esp32' ? 23 : 6, io = `${placa === 'pico' ? 'GP' : 'IO'}${n}`;
  const p = montar([[placa], ['neopixel', { n: 3 }], ['fonte', { v: 5 }]], [`${placa}1.${io} neopixel1.DIN`, 'fonte1.+ neopixel1.VCC', `fonte1.− ${placa}1.GND`, `neopixel1.GND ${placa}1.GND`]);
  const codigo = `import machine, neopixel
n = neopixel.NeoPixel(machine.Pin(${n}), 3)
n[0] = (255, 0, 0); n[1] = (1, 128, 254); n[2] = (0, 9, 0)
n.write()
print('ok')
`;
  const s = new Simulacao(p, placa === 'pico' ? { firmware: new Uint8Array(readFileSync('public/pico/micropython.bin')), codigo } : { esp32: await chipEsp32(placa), codigo });
  let t = ''; s.uno!.aoEnviar = (b) => { t += String.fromCharCode(b); };
  s.rodar(0.6);
  assert.match(t, /^ok/); assert.deepEqual([...(s.modulo('neopixel1') as Neopixel).cores], [0, 255, 0, 128, 1, 254, 9, 0, 0]);
});
