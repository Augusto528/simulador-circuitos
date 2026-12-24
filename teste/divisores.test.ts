import assert from 'node:assert/strict';
import { test } from 'node:test';

(globalThis as any).document = { querySelector: () => null, documentElement: {} };
const { lerTamanhos, limitar } = await import('../src/divisores.ts');

test('tamanhos das áreas: o guardado errado é descartado e nenhuma área some sem querer', () => {
  assert.deepEqual(lerTamanhos(null), {});
  assert.deepEqual(lerTamanhos('{'), {});
  assert.deepEqual(lerTamanhos('null'), {});
  assert.deepEqual(lerTamanhos('{"circuito-lado":0.4,"a":"x","b":7,"c":-1}'), { 'circuito-lado': 0.4 });
  assert.equal(limitar(0.02, false), 0.1);
  assert.equal(limitar(2, false), 0.85);
  assert.equal(limitar(0.05, true), 0);
  assert.equal(limitar(0.5, true), 0.5);
});
