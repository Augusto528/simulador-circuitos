import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pelaGrade } from '../src/esquema.ts';
import { colorir, corDoWokwi } from '../src/fios.ts';
import { escreverProjeto, lerProjeto } from '../src/projeto.ts';
import { converterWokwi } from '../src/wokwi.ts';
import { montar } from './util.ts';

test('cores dos fios: terra preto, alimentação vermelha, uma cor por ligação', () => {
  const p = montar([['uno'], ['resistor'], ['resistor'], ['led']], ['uno1.13 resistor1.a', 'uno1.12 resistor2.a', 'resistor1.b led1.a', 'resistor2.b led1.a', 'led1.b uno1.GND2', 'uno1.5V resistor2.b']);
  colorir(p);
  const c = p.fios.map((f) => f.cor);
  assert.deepEqual([c[2], c[3], c[4], c[5]], ['vermelho', 'vermelho', 'preto', 'vermelho']); // o LED ficou na linha dos 5 V
  assert.notEqual(c[0], c[1]);
  // Vai e volta no arquivo; projeto antigo segue sem cor e cor estranha é descartada.
  assert.deepEqual(lerProjeto(escreverProjeto(p)).fios, p.fios);
  assert.deepEqual(lerProjeto(JSON.stringify({ ...p, fios: p.fios.map((f, i) => ({ ...f, cor: ['red;x', 'toString', 3][i % 3] })) })).fios.map((f) => f.cor), Array(6).fill(undefined));
});

test('cores do Wokwi: nome, hexadecimal e fio sem cor', () => {
  assert.deepEqual(['green', 'gold', '#8f4814', '#00f', 'limegreen', '', 'toString', undefined].map(corDoWokwi), ['verde', 'amarelo', 'marrom', 'azul', 'verde', undefined, undefined, undefined]);
  const c = converterWokwi({ parts: [{ type: 'wokwi-arduino-uno', id: 'u' }, { type: 'wokwi-resistor', id: 'r', left: 300 }, { type: 'wokwi-led', id: 'l', left: 500 }],
    connections: [['u:13', 'r:1', 'purple', []], ['r:2', 'l:A', '', []], ['l:C', 'u:GND.1', 'black', []]] });
  const cor = (pino: string) => c.fios.find((f) => [f.a, f.b].some((t) => `${t.peca}.${t.pino}` === pino))?.cor;
  assert.equal(cor('uno1.13'), 'roxo'); assert.equal(cor('led1.b'), 'preto');
  assert.ok(cor('led1.a') && cor('led1.a') !== 'roxo');
});

test('traço à mão no modo reto: segue o desenho pela grade', () => {
  const treme = (pts: [number, number][]): [number, number][] => pts.flatMap(([x, y], i) => { const [u, v] = pts[i + 1] ?? [x, y]; return Array.from({ length: i < pts.length - 1 ? 20 : 1 }, (_, k): [number, number] => [x + ((u - x) * k) / 20 + (k ? 5 * Math.sin(k * 2) : 0), y + ((v - y) * k) / 20 + (k ? 5 * Math.cos(k * 3) : 0)]); });
  const fio = (pts: [number, number][]) => pelaGrade(pts, 16, 20);
  assert.deepEqual(fio(treme([[0, 0], [200, 0]])), []); // reto, sem o tremor
  assert.deepEqual(fio(treme([[0, 0], [3, 100], [200, 104], [204, 7]])), [[0, 100], [204, 100]]); // volta por baixo
  // Diagonal e círculo viram escada: tudo ortogonal, na grade e perto do traço.
  for (const pts of [[[0, 0], [200, 200]], [[0, 0], [300, 90]], Array.from({ length: 41 }, (_, i) => [200 * Math.cos(i / 8) - 200, 200 * Math.sin(i / 8)])] as [number, number][][]) {
    const c = fio(pts), b = pts[pts.length - 1], todos = [pts[0], ...c, b];
    assert.ok(c.length >= 3);
    todos.slice(1).forEach((p, i) => assert.ok(p[0] === todos[i][0] || p[1] === todos[i][1], JSON.stringify(todos)));
    c.slice(0, -1).forEach((p) => assert.ok(p[0] % 20 === 0 && p[1] % 20 === 0));
    for (const p of c) assert.ok(Math.min(...treme(pts).map((q) => Math.hypot(q[0] - p[0], q[1] - p[1]))) < 45);
  }
});
