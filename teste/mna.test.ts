import test from 'node:test';
import assert from 'node:assert/strict';
import { Circuito, ErroCircuito } from '../src/mna.ts';

const perto = (a: number, b: number, tol: number) => assert.ok(Math.abs(a - b) <= tol, `${a} deveria ser ${b} ± ${tol}`);

test('divisor de 10 V dá 5 V', () => {
  const c = new Circuito(3, [
    { t: 'V', a: 1, b: 0, v: () => 10 },
    { t: 'R', a: 1, b: 2, r: 1000 },
    { t: 'R', a: 2, b: 0, r: 1000 },
  ]);
  c.passo(1e-5);
  perto(c.tensao(2), 5, 1e-5);
  perto(c.els[0].i0, -5e-3, 1e-8);
});

test('RC de 1 kΩ e 1 µF: 3,161 V em 1 ms, com passo de 50 µs', () => {
  const c = new Circuito(3, [
    { t: 'V', a: 1, b: 0, v: () => 5 },
    { t: 'R', a: 1, b: 2, r: 1000 },
    { t: 'C', a: 2, b: 0, c: 1e-6 },
  ]);
  c.avancar(1e-3, 50e-6);
  perto(c.tensao(2), 5 * (1 - Math.exp(-1)), 0.005);
});

test('RLC série de 1 mH e 1 µF ressoa em 5,033 kHz', () => {
  const pico = (f: number) => {
    const c = new Circuito(4, [
      { t: 'V', a: 1, b: 0, v: (t) => Math.sin(2 * Math.PI * f * t) },
      { t: 'R', a: 1, b: 2, r: 10 },
      { t: 'L', a: 2, b: 3, l: 1e-3 },
      { t: 'C', a: 3, b: 0, c: 1e-6 },
    ]);
    c.avancar(3e-3, 1e-6);
    let m = 0;
    while (c.t < 4e-3) { c.passo(1e-6); m = Math.max(m, Math.abs(c.els[1].i0)); }
    return m;
  };
  const fs = [4800, 4900, 5000, 5033, 5070, 5170, 5270];
  const is = fs.map(pico);
  assert.equal(fs[is.indexOf(Math.max(...is))], 5033);
  perto(is[3], 0.1, 0.0005); // V/R
  // fora da ressonância: |I| = 1/|Z|
  const w = 2 * Math.PI * 4800;
  perto(is[0], 1 / Math.hypot(10, w * 1e-3 - 1 / (w * 1e-6)), 0.001);
});

test('diodo com resistor obedece à equação de Shockley', () => {
  const is = 1e-14, nvt = 0.02585;
  const c = new Circuito(3, [
    { t: 'V', a: 1, b: 0, v: () => 5 },
    { t: 'R', a: 1, b: 2, r: 1000 },
    { t: 'D', a: 2, b: 0, is, nvt },
  ]);
  c.passo(1e-5);
  const v = c.tensao(2);
  perto((5 - v) / 1000, is * (Math.exp(v / nvt) - 1), 1e-8);
  assert.ok(v > 0.6 && v < 0.75);
});

test('fonte em curto avisa em vez de dar número errado', () => {
  const c = new Circuito(2, [{ t: 'V', a: 1, b: 1, v: () => 5 }]);
  assert.throws(() => c.passo(1e-5), ErroCircuito);
});

test('circuito sem memória: repetir a solução dá a mesma carga, e um degrau refaz a conta', () => {
  const c = new Circuito(3, [{ t: 'P', a: 1, b: 0, v: 5, r: 25 }, { t: 'R', a: 1, b: 2, r: 220 }, { t: 'R', a: 2, b: 0, r: 255 }]);
  c.avancar(1e-3, 1e-6);
  perto(c.els[1].q, (5 / 500) * 1e-3, 1e-12);
  const p = c.els[0]; if (p.t === 'P') p.v = 2.5;
  c.degrau(); c.avancar(2e-3, 1e-6);
  perto(c.els[1].q, (7.5 / 500) * 1e-3, 1e-12);
  // Uma fonte que varia não pode ficar parada: ∫ de rampa 1000 V/s em 1 kΩ por 1 ms = 0,5 µC.
  const r = new Circuito(2, [{ t: 'V', a: 1, b: 0, v: (t) => 1000 * t }, { t: 'R', a: 1, b: 0, r: 1000 }]);
  r.avancar(1e-3, 1e-6);
  perto(r.tensao(1), 1, 1e-9); perto(r.els[1].q, 0.5e-6, 1e-9);
});
