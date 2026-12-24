import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXEMPLOS, monta } from '../src/exemplos.ts';
import type { Esp32 } from '../src/esp32.ts';
import type { Oled } from '../src/modulos.ts';
import type { Projeto } from '../src/projeto.ts';
import { Simulacao } from '../src/simulacao.ts';
import { chipEsp32 } from './util.ts';

const liga = async (p: Projeto) => {
  const s = new Simulacao(p, { esp32: await chipEsp32(p.pecas.find((q) => q.tipo.startsWith('esp32'))!.tipo), codigo: p.codigo, abas: p.abas }), o = { t: '' }, dec = new TextDecoder();
  s.uno!.aoEnviar = (b) => { o.t += dec.decode(new Uint8Array([b]), { stream: true }); };
  return { s, u: s.uno as Esp32, o };
};
/** Instantes em que a tensão de um pino cruza 1,65 V. */
const bordasDe = (s: Simulacao, pino: string, placa = 'esp321') => {
  const b: { t: number; alto: boolean }[] = [], antes = s.circ.aoPassar!;
  let v = s.tensao(placa, pino) > 1.65;
  s.circ.aoPassar = (h) => { antes(h); const x = s.tensao(placa, pino) > 1.65; if (x !== v) b.push({ t: s.circ.t, alto: v = x }); };
  return b;
};

test('esp32: pisca no tempo certo, com 3,3 V e a corrente do LED', async () => {
  const { s, u, o } = await liga(monta('t', [['esp32', 0, 0], ['resistor', 180, 160, 1, { r: 220 }], ['led', 180, 260, 1]], ['esp321.IO23 resistor1.a', 'resistor1.b led1.a', 'led1.b esp321.GND3'], { codigo: `from machine import Pin
import time
led = Pin(23, Pin.OUT)
for i in range(6):
    led.value(1 - i % 2)
    print("olá", led.value())
    time.sleep_ms(100)
led.on()
while True: pass
` }));
  const b = bordasDe(s, 'IO23');
  s.rodar(0.8);
  assert.equal(u.erro, undefined);
  assert.match(o.t, /^olá 1\r?\nolá 0\r?\nolá 1/);
  assert.equal(b.length, 7);
  for (let i = 1; i < 6; i++) assert.ok(Math.abs(b[i].t - b[i - 1].t - 0.1) < 0.002, `${b[i].t - b[i - 1].t}`);
  const r = (s.tensao('resistor1', 'a') - s.tensao('resistor1', 'b')) / 220, v = s.tensao('esp321', 'IO23');
  assert.ok(Math.abs(v - (3.3 - 35 * r)) < 1e-3 && r > 0.003 && r < 0.008, `${v} V, ${r} A`);
});

test('esp32: resistores internos, botão, interrupção e resposta na mesma instrução', async () => {
  const p = monta('t', [['esp32', 0, 0], ['botao', 0, 200]], ['esp321.IO4 botao1.a', 'botao1.b esp321.GND2', 'esp321.IO18 esp321.IO19'], { codigo: `from machine import Pin
import time
b = Pin(4, Pin.IN, Pin.PULL_UP)
print("solto", b.value())
sai, entra = Pin(18, Pin.OUT), Pin(19, Pin.IN)
r = []
for k in (1, 0, 1, 1, 0):
    sai.value(k); r.append(entra.value())
print(r)
Pin(19, Pin.IN, None)
n = 0
def f(p):
    global n
    n += 1
b.irq(f, Pin.IRQ_FALLING)
time.sleep_ms(300)
print("vezes", n)
Pin(4, Pin.IN, Pin.PULL_DOWN); print("baixo", b.value())
` });
  const { s, u, o } = await liga(p), bt = p.pecas.find((q) => q.tipo === 'botao')!;
  const aperta = (x: boolean) => { bt.v.on = Number(x); s.atualizar(bt.id); };
  s.rodar(0.1); assert.ok(Math.abs(s.tensao('esp321', 'IO4') - 3.3) < 0.01, `${s.tensao('esp321', 'IO4')}`);
  aperta(true); s.rodar(0.15); assert.ok(s.tensao('esp321', 'IO4') < 0.01); aperta(false); s.rodar(0.4);
  assert.equal(u.erro, undefined);
  assert.match(o.t, /solto 1\r?\n\[1, 0, 1, 1, 0\]\r?\nvezes 1\r?\nbaixo 0/);
});

test('esp32: ADC segue o divisor, e o DAC sai com o valor pedido', async () => {
  const { s, u, o } = await liga(monta('t', [['esp32', 0, 0], ['pot', 0, -200, 0, { pos: 25 }]], ['esp321.3V3 pot1.a', 'esp321.GND pot1.b', 'esp321.IO34 pot1.cursor', 'esp321.IO25 esp321.IO35'], { codigo: `from machine import Pin, ADC, DAC
import time
a, d = ADC(Pin(34), atten=ADC.ATTN_11DB), ADC(Pin(35), atten=ADC.ATTN_11DB)
DAC(Pin(25)).write(128)
time.sleep_ms(5)
print("mV", a.read_uv() // 1000, d.read_uv() // 1000)
` }));
  s.rodar(0.05);
  assert.equal(u.erro, undefined);
  const [, x, y] = /mV (\d+) (\d+)/.exec(o.t)!.map(Number), v = s.tensao('esp321', 'IO34'), w = s.tensao('esp321', 'IO25');
  assert.ok(Math.abs(w - (3.3 * 128) / 255) < 0.01, `${w}`);
  assert.ok(Math.abs(x - 1000 * v) < 30 && Math.abs(y - 1000 * w) < 30, `${x} ${1000 * v}; ${y} ${1000 * w}`);
});

test('esp32: PWM no pino tem a frequência e a razão pedidas', async () => {
  const { s, u } = await liga(monta('t', [['esp32', 0, 0], ['resistor', 180, 160, 1, { r: 1000 }]], ['esp321.IO18 resistor1.a', 'resistor1.b esp321.GND3'], { codigo: `from machine import Pin, PWM
import time
w = PWM(Pin(18), freq=1000, duty_u16=16384)
time.sleep_ms(50)
w.duty_u16(49152)
time.sleep_ms(50)
w.freq(50); w.duty_ns(1500000)
` }));
  const b = bordasDe(s, 'IO18');
  s.rodar(0.2);
  assert.equal(u.erro, undefined);
  const larguras = (de: number, ate: number) => b.flatMap((x, i) => (x.alto && b[i + 2] && x.t > de && b[i + 2].t < ate ? [[b[i + 1].t - x.t, b[i + 2].t - x.t]] : []));
  for (const [de, ate, larg, per] of [[0.005, 0.045, 0.25e-3, 1e-3], [0.06, 0.095, 0.75e-3, 1e-3], [0.12, 0.2, 1.5e-3, 20e-3]]) {
    const l = larguras(de, ate);
    assert.ok(l.length > 2, `${l.length} períodos`);
    for (const [a, t] of l) assert.ok(Math.abs(a - larg) < 2e-6 && Math.abs(t - per) < 2e-6, `${a} de ${t}`);
  }
});

const exemplo = (nome: string) => EXEMPLOS.map((e) => e.projeto()).find((p) => p.nome === nome)!;

test('esp32: exemplo do brilho liga o potenciômetro ao PWM', async () => {
  const p = exemplo('ESP32: brilho do LED');
  p.pecas.find((q) => q.tipo === 'pot')!.v.pos = 25;
  const { s, u, o } = await liga(p), b = bordasDe(s, 'IO23');
  s.rodar(0.1);
  assert.equal(u.erro, undefined);
  const lido = Number(/brilho (\d+)/.exec(o.t)![1]) / 100, k = b.findLastIndex((x, i) => x.alto && !!b[i + 2]);
  assert.ok(Math.abs(lido - s.tensao('esp321', 'IO34') / 3.3) < 0.02, `${lido}`);
  assert.ok(Math.abs((b[k + 1].t - b[k].t) * 1000 - lido) < 0.02, `${(b[k + 1].t - b[k].t) * 1000} e ${lido}`);
});

test('esp32: DHT22 e OLED pelo I2C de hardware', async () => {
  const p = exemplo('ESP32: temperatura no OLED');
  p.pecas.find((q) => q.tipo === 'dht')!.v.temp = 31.5;
  const { s, u, o } = await liga(p);
  s.rodar(2.4);
  assert.equal(u.erro, undefined);
  assert.match(o.t, /^31\.5 60/m);
  const { ram } = s.modulo('oled1') as unknown as Oled;
  assert.ok(ram.some((b) => b), 'nada na tela');
});

test('esp32: SoftI2C, busca de endereços e erro com a linha', async () => {
  const p = exemplo('ESP32: temperatura no OLED');
  p.codigo = `from machine import I2C, SoftI2C, Pin
from ssd1306 import SSD1306_I2C
print(I2C(0, sda=Pin(21), scl=Pin(22)).scan())
b = SoftI2C(sda=Pin(21), scl=Pin(22))
print(b.scan())
t = SSD1306_I2C(128, 64, b)
t.fill(1); t.show()
print([1][2])
`;
  const { s, u, o } = await liga(p);
  s.rodar(1);
  assert.match(o.t, /^\[60\]\r?\n\[60\]/);
  assert.deepEqual(u.erro, { linha: 8, texto: 'IndexError: list index out of range' });
  assert.ok((s.modulo('oled1') as unknown as Oled).ram.every((b) => b === 255));
});

for (const [placa, sda, scl, adc] of [['esp32s3', 8, 9, 14], ['esp32c3', 8, 9, 3]] as const) test(`${placa}: resistor interno, resposta na mesma instrução, ADC, dreno aberto, PWM e OLED`, async () => {
  const e = `${placa}1`, p = monta('t', [[placa, 0, 0], ['resistor', 180, 160, 1, { r: 1000 }], ['pot', 0, -200, 0, { pos: 25 }], ['oled', 0, 300]], [`${e}.IO5 resistor1.a`, `resistor1.b ${e}.GND`, `${e}.IO6 ${e}.IO7`,
    `${e}.3V3 pot1.a`, `${e}.GND pot1.b`, `${e}.IO${adc} pot1.cursor`, `${e}.IO${sda} oled1.SDA`, `${e}.IO${scl} oled1.SCL`, `${e}.GND oled1.GND`, `${e}.3V3 oled1.VCC`], { abas: exemplo('ESP32: temperatura no OLED').abas, codigo: `from machine import Pin, ADC, PWM, I2C, SoftI2C
from ssd1306 import SSD1306_I2C
import time
w = PWM(Pin(5), freq=1000, duty_u16=16384)
sai, entra = Pin(6, Pin.OUT), Pin(7, Pin.IN)
r = []
for k in (1, 0, 1, 1, 0):
    sai.value(k); r.append(entra.value())
print(r)
sai.init(Pin.IN, Pin.PULL_UP); time.sleep_ms(1); print("cima", entra.value())
sai.init(Pin.IN, Pin.PULL_DOWN); time.sleep_ms(1); print("baixo", entra.value())
sai.init(Pin.OPEN_DRAIN, value=1); entra.init(Pin.OUT, value=0); print("dreno", sai.value())
print("mV", ADC(Pin(${adc}), atten=ADC.ATTN_11DB).read_uv() // 1000)
print(SoftI2C(sda=Pin(${sda}), scl=Pin(${scl})).scan())
t = SSD1306_I2C(128, 64, I2C(0, sda=Pin(${sda}), scl=Pin(${scl})))
t.fill(1); t.show()
print([1][2])
` });
  const { s, u, o } = await liga(p), b = bordasDe(s, 'IO5', e);
  s.rodar(1);
  assert.match(o.t, /^\[1, 0, 1, 1, 0\]\r?\ncima 1\r?\nbaixo 0\r?\ndreno 0\r?\nmV \d+\r?\n\[60\]/);
  assert.deepEqual(u.erro, { linha: 17, texto: 'IndexError: list index out of range' });
  assert.ok(Math.abs(Number(/mV (\d+)/.exec(o.t)![1]) - 1000 * s.tensao(e, `IO${adc}`)) < 30, `${o.t} ${s.tensao(e, `IO${adc}`)}`);
  const k = b.findIndex((x, i) => i > 8 && x.alto), [t0, t1, t2] = b.slice(k, k + 3).map((x) => x.t);
  assert.ok(Math.abs(t1 - t0 - 0.25e-3) < 2e-6 && Math.abs(t2 - t0 - 1e-3) < 2e-6, `${t1 - t0} de ${t2 - t0}`);
  assert.ok((s.modulo('oled1') as unknown as Oled).ram.every((x) => x === 255));
});
