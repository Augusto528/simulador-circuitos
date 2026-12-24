import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cx, menos, modulo, sobre, soma } from '../src/complexo.ts';
import { bessel } from '../src/espectro.ts';
import { calcular, FERRAMENTAS } from '../src/ferramentas.ts';
import { CAPACIDADE, hastes, R20, SECOES, tempoRele } from '../src/ferramentasInstalacoes.ts';
import { degrauLinha, entradaLinha, fresnel, laplace, meio } from '../src/ferramentasOndas.ts';
import { codigoLinha, erlangB, erroBit, Q } from '../src/ferramentasSinal.ts';

const num = (id: string, rotulo: string, v = {}) => calcular(id, v).numeros!.find(([a]) => a.startsWith(rotulo))![1];

test('tabelas de condutores: todas as seções e métodos, crescentes, três condutores levam menos que dois', () => {
  for (const t of Object.values(CAPACIDADE)) {
    assert.equal(t.length, SECOES.length);
    t.forEach((l, i) => { assert.equal(l.length, 12); l.forEach((x, k) => { if (i) assert.ok(x > t[i - 1][k]); if (k % 2) assert.ok(x < l[k - 1]); }); });
  }
  R20.forEach((r, i) => assert.ok(Math.abs((r * SECOES[i]) / 18.1 - 1) < 0.07, `${SECOES[i]} mm²`)); // ρ do cobre com o encordoamento
});

test('condutor: cada critério decide quando deve, e o disjuntor fica entre a carga e o cabo', () => {
  assert.equal(num('condutor', 'Seção', { l: 5 }), '4 mm²'); // 2,5 leva 24 A e a carga pede 25
  assert.equal(num('condutor', 'Seção', { l: 5, p: 100, uso: 'luz' }), '1,5 mm²');
  assert.equal(num('condutor', 'Seção', { l: 5, p: 100 }), '2,5 mm²');
  assert.equal(num('condutor', 'Seção', { l: 100 }), '16 mm²'); // 2·25·0,1·r/220 ≤ 4 %: r ≤ 1,76 Ω/km a 70 °C
  assert.throws(() => calcular('condutor', { p: 1e6 }), /240 mm²/);
  for (let p = 500; p < 40000; p += 700) { const i = p / 220, dj = parseFloat(num('condutor', 'Disjuntor', { p })), iz = parseFloat(num('condutor', 'Capacidade', { p }).replace(',', '.')); assert.ok(dj >= i - 1e-9 && dj <= iz + 0.05, `${p} W: ${i} ≤ ${dj} ≤ ${iz}`); }
});

test('luminotécnica: exemplo publicado do escritório de 14 por 9 metros dá 20 luminárias em 5 por 4', () => assert.equal(num('luz', 'Luminárias'), '20 (5 × 4)'));

test('relé, hastes e viabilidade contra valores conhecidos', () => {
  assert.ok(Math.abs(tempoRele('ni', 1, 10) - 2.971) < 0.001); assert.ok(Math.abs(tempoRele('ei', 1, 10) - 0.8081) < 0.0001); assert.equal(tempoRele('mi', 1, 1), Infinity);
  const h = (e: number) => hastes(100, 2.4, 0.015, 2, e); assert.ok(h(3).total > h(3).propria / 2 && h(1e4).total / h(1e4).propria < 0.5005);
  const t = parseFloat(num('viavel', 'Taxa').replace(',', '.')); assert.ok(Math.abs(Number(num('viavel', 'Valor presente', { i: t }).replace('R$ ', '').replace('−', '-').replace(',', '.'))) < 5); // na TIR o VPL zera
  assert.equal(num('viavel', 'Taxa', { p1: 12000 }), 'não existe');
});

test('carta de Smith: toco e quarto de onda casam a carga', () => {
  const zl = cx(2, 1), l = calcular('smith').tabelas![0].linhas;
  for (const [d, t] of l) { const D = parseFloat(d.replace(',', '.')), T = parseFloat(t.replace(',', '.')), y = soma(sobre(cx(1), entradaLinha(zl, D)), cx(0, -1 / Math.tan(2 * Math.PI * T))); assert.ok(Math.abs(y.re - 1) < 2e-3 && Math.abs(y.im) < 2e-3, `${d} ${t}`); }
  assert.ok(modulo(menos(entradaLinha(cx(0, 0), 0.125), cx(0, 1))) < 1e-9); // curto a λ/8 vira j·Z0
});

test('ondas: valores de livro', () => {
  const mar = meio(80, 1, 4, 1e6); assert.ok(Math.abs(1 / mar.a - 0.2518) < 1e-3); assert.ok(Math.abs(modulo(meio(1, 1, 0, 1e9).eta) - 376.73) < 0.01);
  for (const a of [0, 20, 70]) { const r = fresnel(1, 4, a), t = (Math.asin(Math.sin((a * Math.PI) / 180) / 2) * 180) / Math.PI; for (const [ida, volta] of [[r.perp, fresnel(4, 1, t).perp], [r.par, fresnel(4, 1, t).par]]) assert.ok(modulo(soma(ida, volta)) < 1e-9); } // voltar pelo mesmo caminho troca o sinal
  assert.ok(Math.abs(laplace(100, 0, 0, 0).V[20][20] - 25) < 1e-6);
  const d = degrauLinha(5, 20, 50, 1e6, 60); assert.ok(Math.abs(d.fim.at(-1)![1] - 5) < 1e-3);
});

test('comunicações: Q, Bessel, erro de bit, Erlang e códigos de linha', () => {
  assert.ok(Math.abs(Q(1) - 0.15865525) < 1e-7 && Math.abs(Q(4.26489) - 1e-5) < 1e-9); assert.ok(Math.abs(bessel(0, 2.404825557)) < 1e-9 && Math.abs(bessel(3, 5) - 0.36483123) < 1e-8);
  assert.ok(Math.abs(10 * Math.log10([...Array(6000)].map((_, i) => i / 200).find((e) => erroBit('q16', e) < 1e-5)!) - 13.43) < 0.02);
  assert.ok(Math.abs(erlangB(10, 15) - 0.0365) < 1e-4);
  assert.deepEqual(codigoLinha('ami', [1, 0, 1, 1]), [1, 1, 0, 0, -1, -1, 1, 1]); assert.deepEqual(codigoLinha('man', [1, 0]), [1, -1, -1, 1]);
});

test('toda calculadora aceita os valores de fábrica e nenhuma mostra NaN', () => { for (const f of FERRAMENTAS) assert.doesNotMatch(JSON.stringify([f.id, calcular(f.id).numeros, calcular(f.id).tabelas, calcular(f.id).desenho]), /NaN|undefined|Infinity/); });
