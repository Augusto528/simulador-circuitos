import { test } from 'node:test';
import assert from 'node:assert/strict';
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
