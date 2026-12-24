import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EXEMPLOS, monta } from '../src/exemplos.ts';
import type { Oled } from '../src/modulos.ts';
import { Pico } from '../src/pico.ts';
import type { Projeto } from '../src/projeto.ts';
import { Simulacao } from '../src/simulacao.ts';

const firmware = new Uint8Array(readFileSync('public/pico/micropython.bin'));
const liga = (p: Projeto) => { const s = new Simulacao(p, { firmware, codigo: p.codigo, abas: p.abas }), o = { t: '' }; s.uno!.aoEnviar = (b) => { o.t += String.fromCharCode(b); }; return { s, u: s.uno as Pico, o }; };
const so = (codigo: string, abas?: Projeto['abas']) => liga(monta('t', [['pico', 0, 0]], [], { codigo, abas }));
const exemplo = (nome: string) => EXEMPLOS.map((e) => e.projeto()).find((p) => p.nome === nome)!;

test('pico: contas em ponto flutuante batem com a precisão simples', () => {
  const f = Math.fround, { s, o } = so(`import struct
def h(x): return struct.unpack('<I', struct.pack('<f', x))[0]
a, b = 3.7, -1.3
for x in (a+b, a-b, a*b, a/b, a**0.5, 1e30*1e10, float(7), a%2.0): print(h(x))
print(int(a), int(b), int(-0.5), round(a), a>b, a<b, a==a, int(3e9), float(-5), 7//2.0)
`);
  s.rodar(1);
  const l = o.t.split('\n'), h = (x: number) => { const v = new DataView(new ArrayBuffer(4)); v.setFloat32(0, x); return v.getUint32(0); }, a = f(3.7), b = f(-1.3);
  // O MicroPython guarda o float com os 2 últimos bits zerados.
  [a + b, a - b, a * b, a / b, Math.sqrt(a), Infinity, 7, a % 2].forEach((x, i) => assert.ok(Math.abs(Number(l[i]) - h(x)) <= 8, `${i}: ${l[i]} e ${h(x)}`));
  assert.equal(l[8].trim(), '3 -1 0 4 True False True 3000000000 -5.0 3.0');
});

test('pico: saída em 3,3 V, corrente do LED e tempo do sleep', () => {
  const { s, u, o } = liga(exemplo('Pico: pisca LED')), bordas: number[] = [], antes = u.aoMudar;
  let v = u.led13;
  u.aoMudar = () => { antes(); if (u.led13 !== v) { v = u.led13; bordas.push(u.tempo); } };
  s.rodar(3.2);
  assert.ok(bordas.length >= 6);
  assert.match(o.t, /^LED 1\r?\nLED 0\r?\nLED 1\r?\nLED 0/);
  for (let i = 1; i < bordas.length; i++) assert.ok(Math.abs(bordas[i] - bordas[i - 1] - 0.5) < 0.002, `${bordas[i] - bordas[i - 1]}`);
  const pino = s.tensao('pico1', 'GP15'), r = (s.tensao('resistor1', 'a') - s.tensao('resistor1', 'b')) / 220;
  if (u.led13) assert.ok(Math.abs(pino - (3.3 - 40 * r)) < 1e-3 && r > 0.003 && r < 0.008, `${pino} V, ${r} A`);
});

test('pico: ADC lê o divisor e o PWM sai com a razão pedida', () => {
  const p = exemplo('Pico: brilho do LED');
  p.pecas.find((q) => q.tipo === 'pot')!.v.pos = 25;
  const { s, o } = liga(p);
  s.rodar(0.3);
  let alto = 0, t0 = s.circ.t;
  const antes = s.circ.aoPassar!;
  s.circ.aoPassar = (h) => { antes(h); if (s.tensao('pico1', 'GP15') > 1.6) alto += h; };
  s.rodar(t0 + 0.02);
  const razao = alto / 0.02, lido = Number(/brilho (\d+)/.exec(o.t)![1]) / 100;
  assert.ok(Math.abs(razao - lido) < 0.02, `${razao} e ${lido}`);
  assert.ok(Math.abs(lido - 0.25) < 0.02 || Math.abs(lido - 0.75) < 0.02, `${lido}`);
});

test('pico: DHT22 e OLED por I2C, com o driver numa aba', () => {
  const p = exemplo('Pico: temperatura no OLED');
  p.pecas.find((q) => q.tipo === 'dht')!.v.temp = 31.5;
  const { s, u, o } = liga(p);
  s.rodar(3);
  assert.equal(u.erro, undefined);
  assert.match(o.t, /^31\.5 60/m);
  const tela = s.modulo('oled1') as unknown as Oled;
  assert.ok(tela.ligado && tela.ram.some((b) => b), 'OLED apagado');
  // A linha horizontal de y = 12 ocupa as 128 colunas: página 1, bit 4.
  assert.ok(tela.ram.subarray(128, 256).every((b) => b & 16));
});

test('pico: entrada com pull-up, I2C sem peça e erro com a linha', () => {
  const { s, u, o } = so(`from machine import Pin, I2C
print(Pin(3, Pin.IN, Pin.PULL_UP).value(), Pin(4, Pin.IN, Pin.PULL_DOWN).value())
print(I2C(0, sda=Pin(8), scl=Pin(9)).scan())
import m
print(m.dobro(21))
x = [1, 2]
print(x[5])
`, [{ nome: 'm.py', codigo: 'def dobro(x):\n    return 2 * x\n' }]);
  s.rodar(2);
  assert.match(o.t, /^1 0\r?\n\[\]\r?\n42/);
  assert.deepEqual(u.erro, { linha: 7, texto: 'IndexError: list index out of range' });
  assert.match(o.t, />>> $/);
  u.receber(new TextEncoder().encode('6*7\n'));
  s.rodar(2.5);
  assert.match(o.t, /6\*7\r?\n42\r?\n>>> $/);
});

test('pico: SoftI2C e a busca de endereços acham o OLED', () => {
  const p = exemplo('Pico: temperatura no OLED');
  p.codigo = `from machine import I2C, SoftI2C, Pin
from ssd1306 import SSD1306_I2C
print(I2C(0, sda=Pin(4), scl=Pin(5)).scan())
b = SoftI2C(sda=Pin(4), scl=Pin(5))
print(b.scan())
t = SSD1306_I2C(128, 64, b)
t.fill(1); t.show()
print("fim")
`;
  const { s, u, o } = liga(p);
  s.rodar(1.5);
  assert.equal(u.erro, undefined);
  assert.match(o.t, /^\[60\]\r?\n\[60\]\r?\nfim/);
  assert.ok((s.modulo('oled1') as unknown as Oled).ram.every((b) => b === 255));
});
