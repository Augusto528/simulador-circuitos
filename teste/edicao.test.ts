import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escreverCopia, lerCopia } from '../src/copia.ts';
import { grupos, procurar } from '../src/paleta.ts';
import { TIPOS } from '../src/pecas.ts';
import { areaDa, duplicar, escreverProjeto, exemploBlink, novoProjeto } from '../src/projeto.ts';
import { emCsv, Registro } from '../src/registro.ts';
import { Simulacao } from '../src/simulacao.ts';
import { montar } from './util.ts';

test('duplicar: o LED com o resistor vira outro par igual, sem cobrir ninguém', () => {
  const p = exemploBlink();
  p.pecas.find((q) => q.id === 'resistor1')!.rot = 2;
  const antes = structuredClone(p), r = duplicar(p, ['resistor1', 'led1']);
  assert.deepEqual(r, { novas: ['resistor2', 'led2'], aviso: '' });
  assert.equal(p.fios.length, antes.fios.length + 1); // só o fio entre os dois; os que vão à placa ficam
  assert.deepEqual([p.fios.at(-1)!.a, p.fios.at(-1)!.b], [{ peca: 'resistor2', pino: 'b' }, { peca: 'led2', pino: 'a' }]);
  const nova = p.pecas.find((q) => q.id === 'resistor2')!;
  assert.equal(nova.v.r, 220); assert.equal(nova.rot, 2);
  nova.v.r = 330; assert.equal(p.pecas.find((q) => q.id === 'resistor1')!.v.r, 220); // os valores não são compartilhados
  assert.deepEqual(p.pecas.slice(0, 3), antes.pecas);
  for (const a of p.pecas) for (const b of p.pecas) if (a.id < b.id && !(antes.pecas.some((q) => q.id === a.id) && antes.pecas.some((q) => q.id === b.id)) && !(r.novas.includes(a.id) && r.novas.includes(b.id))) {
    const [x, y] = [areaDa(a), areaDa(b)];
    assert.ok(x[2] <= y[0] || y[2] <= x[0] || x[3] <= y[1] || y[3] <= x[1], `${a.id} sobre ${b.id}`);
  }
});

test('duplicar: placa e canal além do limite ficam de fora, com aviso', () => {
  const p = montar([['uno'], ['resistor'], ['canal'], ['canal'], ['canal']], []);
  const r = duplicar(p, p.pecas.map((q) => q.id));
  assert.deepEqual(r.novas, ['resistor2', 'canal4']);
  assert.match(r.aviso, /placa/); assert.match(r.aviso, /limite é 4/);
  assert.deepEqual(duplicar(p, ['uno1']).novas, []);
});

test('busca de componentes: sem acento, por apelido e pela sigla', () => {
  const ks = grupos().flatMap(([, l]) => l), acha = (t: string) => procurar(t, ks);
  assert.equal(ks.length, Object.keys(TIPOS).length);
  assert.equal(acha('capacitor')[0], 'capacitor'); assert.equal(acha('BOTAO')[0], 'botao'); assert.equal(acha('potenciometro')[0], 'pot');
  assert.equal(acha('gnd')[0], 'terra'); assert.equal(acha('nand')[0], 'ne'); assert.ok(acha('lm358').includes('ampop')); assert.equal(acha('led')[0], 'led');
  assert.deepEqual(acha('xyz'), []); assert.deepEqual(acha('canal osciloscopio'), ['canal']);
  assert.equal(grupos()[0][0], 'Básicos'); assert.equal(grupos().at(-1)![0], 'Placas');
});

test('cópia de segurança: volta igual, e um projeto estragado não impede os outros', () => {
  const a = exemploBlink(), b = novoProjeto('Vazio'), local = new Map([['ajustes', '{"tema":"escuro"}'], ['telas', 'x'], ['exercicios', '["a/b/0"]'], ['matematica-lado', '0.4'], ['matematica-3d-guardados', '[]']]);
  const texto = escreverCopia([a, b], { length: local.size, key: (i) => [...local.keys()][i], getItem: (k) => local.get(k) ?? null }, ['lixo']);
  const c = lerCopia(texto)!;
  assert.deepEqual(c.projetos.map((p) => escreverProjeto(p)), [a, b].map((p) => escreverProjeto(p)));
  assert.deepEqual(Object.keys(c.guardado), ['ajustes', 'exercicios', 'matematica-3d-guardados']);
  const d = JSON.parse(texto); d.projetos[0].pecas[0].tipo = 'nada'; d.guardado.outra = 'x';
  const e = lerCopia(JSON.stringify(d))!;
  assert.deepEqual([e.projetos.length, e.ruins, e.guardado.outra], [1, 1, undefined]);
  assert.equal(lerCopia(escreverProjeto(a)), null); assert.equal(lerCopia('void setup() {}'), null);
});

test('CSV do osciloscópio: RC de 1 kΩ e 1 µF com 5 V bate com a exponencial', () => {
  const p = montar([['fonte', { v: 5 }], ['resistor', { r: 1000 }], ['capacitor', { c: 1e-6 }], ['canal'], ['terra']], ['fonte1.+ resistor1.a', 'resistor1.b capacitor1.a', 'capacitor1.b fonte1.−', 'fonte1.− terra1.terra', 'canal1.+ resistor1.b']);
  p.osc = { base: 1e-3, vdiv: 0, doInicio: true, gatilho: 0, borda: 1 };
  const s = new Simulacao(p); s.rodar(0.012);
  const ls = emCsv(s.registro!, ['CH1'], 0, 0.01).trim().split('\r\n');
  assert.equal(ls[0], 'Tempo (s);CH1 (V)'); assert.ok(ls.length > 150);
  for (const l of ls.slice(5)) { const [t, v] = l.split(';').map((x) => Number(x.replace(',', '.'))); assert.ok(Math.abs(v - 5 * (1 - Math.exp(-t / 1e-3))) < 0.02, l); }
});

test('tensão fora de 0 a 5 V num pino do Uno avisa; 5 V e o pino do LED não', () => {
  const avisos = (v: number, r = 10) => {
    const p = montar([['uno'], ['fonte', { v }], ['resistor', { r }]], ['fonte1.+ resistor1.a', 'resistor1.b uno1.A0', 'fonte1.− uno1.GND']);
    const s = new Simulacao(p, ':00000001FF\n'); s.rodar(0.01); s.medir();
    return [...s.avisos].join(' ');
  };
  assert.match(avisos(9), /Pino A0 .* mais de 5,5 V/); assert.match(avisos(-2), /tensão negativa/);
  assert.equal(avisos(5), ''); assert.equal(avisos(5.4), ''); assert.equal(avisos(-0.3), '');
});
