import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calcular } from '../src/ferramentas.ts';
import { CAPACIDADE, hastes, R20, SECOES, tempoRele } from '../src/ferramentasInstalacoes.ts';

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
