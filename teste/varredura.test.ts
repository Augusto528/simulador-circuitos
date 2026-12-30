import test from 'node:test';
import assert from 'node:assert/strict';
import { pontos, sortear, variaveis, varrer } from '../src/varredura.ts';
import { montar, perto } from './util.ts';

const divisor = (r1 = 1000, r2 = 1000) => montar([['fonte', { v: 10 }], ['resistor', { r: r1 }], ['resistor', { r: r2 }]], ['fonte1.+ resistor1.a', 'resistor1.b resistor2.a', 'resistor2.b fonte1.−']);

test('máxima potência: a carga que casa com a fonte', () => {
  const xs = pontos(100, 10000, true, 121), r = varrer(divisor(), 'resistor2', 'r', xs, 0, [{ tipo: 'p', nome: 'R2' }]).map(([p]) => p!);
  r.forEach((p, i) => perto(p, (100 * xs[i]) / (1000 + xs[i]) ** 2, 1e-9)); // V²R/(R1 + R)²
  const k = r.indexOf(Math.max(...r)); perto(xs[k], 1000, 1e-6); perto(r[k], 0.025, 1e-9);
});

test('curva do diodo pela varredura: 60 mV por década de corrente vezes n', () => {
  const p = montar([['fonte', { v: 5 }], ['resistor', { r: 1000 }], ['diodo']], ['fonte1.+ resistor1.a', 'resistor1.b diodo1.a', 'diodo1.b fonte1.−']);
  const r = varrer(p, 'fonte1', 'v', [2, 20], 0, [{ tipo: 'i', nome: 'D1' }, { tipo: 'v', nome: 'D1' }]) as number[][];
  for (const [k, e] of [[0, 2], [1, 20]]) perto(r[k][0], (e - r[k][1]) / 1000, 1e-9); // lei das tensões
  // A mesma lei I = Is·e^(V/nVt) nos dois pontos: três pontos dão a mesma inclinação.
  const [m] = varrer(p, 'fonte1', 'v', [8], 0, [{ tipo: 'i', nome: 'D1' }, { tipo: 'v', nome: 'D1' }]) as number[][], n = (a: number[], b: number[]) => (b[1] - a[1]) / Math.log(b[0] / a[0]);
  perto(n(r[0], m), n(m, r[1]), 1e-5);
});

test('ressonância em CA: varrer C dá o máximo em 1/(ω²L)', () => {
  const p = montar([['gerador', { onda: 'seno', amp: 1, dc: 0, f: 1000 }], ['resistor', { r: 10 }], ['indutor', { l: 1e-3 }], ['capacitor']], ['gerador1.+ resistor1.a', 'resistor1.b indutor1.a', 'indutor1.b capacitor1.a', 'capacitor1.b gerador1.−']);
  const certo = 1 / ((2 * Math.PI * 1000) ** 2 * 1e-3), xs = [certo / 2, certo, certo * 2], r = varrer(p, 'capacitor1', 'c', xs, 1000, [{ tipo: 'i', nome: 'R1' }]).map(([i]) => i!);
  perto(r[1], 0.1, 1e-6); assert.ok(r[0] < r[1] && r[2] < r[1]);
});

test('ponto sem solução vira buraco, não erro; o original não muda', () => {
  const p = montar([['fonte', { v: 5 }], ['fonte', { v: 3 }]], ['fonte1.+ fonte2.+', 'fonte1.− fonte2.−']);
  assert.deepEqual(varrer(p, 'fonte1', 'v', [1], 0, [{ tipo: 'v', nome: 'E1' }]), [[null]]);
  assert.equal(p.pecas[0].v.v, 5);
  assert.deepEqual(variaveis(p).map((v) => v.nome), ['E1: Tensão', 'E2: Tensão']);
});

test('tolerância: nenhum sorteio passa dos cantos do divisor, e a faixa é quase toda coberta', () => {
  let k = 0; const rnd = () => (k = (k * 16807 + 11) % 2147483647) / 2147483647, m = { tipo: 'v', nome: 'R2' } as const;
  const r = sortear(divisor(), { resistor: 5 }, 400, 0, m, rnd).map((x) => x.valor), lo = 10 * 0.95 / (0.95 + 1.05), hi = 10 * 1.05 / 2;
  assert.equal(r.length, 400); assert.ok(Math.min(...r) >= lo && Math.max(...r) <= hi); assert.ok(Math.min(...r) < lo + 0.05 && Math.max(...r) > hi - 0.05);
  perto(r.reduce((a, b) => a + b) / 400, 5, 0.03);
  // Só um resistor com erro nos cantos: ±t exatos.
  const u = sortear(divisor(), { resistor: 5 }, 1, 0, m, () => 1)[0]; perto(u.valor, 5, 1e-7); assert.equal(u.valores.resistor1, 1050);
});

test('LED inteiro: junção e resistor da peça somados', () => {
  const p = montar([['fonte', { v: 5 }], ['resistor', { r: 220 }], ['led']], ['fonte1.+ resistor1.a', 'resistor1.b led1.a', 'led1.b fonte1.−']);
  const [[i, v]] = varrer(p, 'fonte1', 'v', [5], 0, [{ tipo: 'i', nome: 'LED1' }, { tipo: 'v', nome: 'LED1' }]) as number[][];
  perto(i, (5 - v) / 220, 1e-9); assert.ok(v > 1.8 && v < 2);
});
