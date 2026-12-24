import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Simulacao } from '../src/simulacao.ts';
import { projeto, respostaRLC, sobressinal } from '../src/vitrine.ts';

test('vitrine: o sobressinal do RLC bate com exp(−πζ/√(1−ζ²))', () => {
  for (const r of [60, 100, 140]) {
    const z = (r / 2) * Math.sqrt(1e-6 / 10e-3); // ζ = (R/2)·√(C/L)
    const conta = 100 * Math.exp((-Math.PI * z) / Math.sqrt(1 - z * z));
    assert.ok(Math.abs(sobressinal(respostaRLC(r)) - conta) < 0.5, `${r} Ω: ${sobressinal(respostaRLC(r))} e ${conta}`);
  }
  assert.ok(sobressinal(respostaRLC(300)) < 0.01);
});

test('vitrine: o circuito que abre dá a mesma onda da tela', () => {
  const r = 60, s = new Simulacao(projeto(r)), v = respostaRLC(r);
  let pico = 0;
  s.circ.aoPassar = () => { const c = s.circ.els.find((e) => e.t === 'C')!; if (s.circ.t > 0.01) pico = Math.max(pico, c.v0); };
  s.circ.avancar(0.02, 5e-6);
  assert.ok(Math.abs(pico - Math.max(...v)) < 0.05, `${pico} e ${Math.max(...v)}`);
});
