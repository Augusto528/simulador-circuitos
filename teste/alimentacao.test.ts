import test from 'node:test';
import assert from 'node:assert/strict';
import { Analise } from '../src/analise.ts';
import { Simulacao } from '../src/simulacao.ts';
import type { Projeto } from '../src/projeto.ts';
import { montar, perto } from './util.ts';

/** Seguidor de tensão com fonte simples; carga na saída e, se pedido, resistor no caminho do V+. */
const seguidor = (vin: number, vcc = 5, carga = 1000, serie = 0, modelo = 'LM358') => montar([['fonte', { v: vcc }], ['fonte', { v: vin }], ['ampop5', { modelo }], ['resistor', { r: carga }], ['terra'], ...(serie ? [['resistor', { r: serie }] as [string, Record<string, number>]] : [])],
  ['fonte1.− terra1.terra', 'fonte2.− terra1.terra', 'fonte2.+ ampop51.+', 'ampop51.− ampop51.saída', 'ampop51.saída resistor1.a', 'resistor1.b terra1.terra', 'ampop51.V− terra1.terra', ...(serie ? ['fonte1.+ resistor2.a', 'resistor2.b ampop51.V+'] : ['fonte1.+ ampop51.V+'])]);
/** Tensão na saída e corrente que a fonte entrega, nos dois motores. */
function dois(p: Projeto) {
  const s = new Simulacao(p); s.rodar(0.01);
  const a = new Analise(p), l = a.linhas(0), sai = a.fasores(0).v[a.no.get('ampop51.saída')!].re;
  return [[s.tensao('ampop51', 'saída'), -s.correnteAgora('fonte1')], [sai, -l.find((k) => k.nome === 'E1')!.i!.re]];
}

test('fonte simples: linear, saturação em cima e embaixo, e consumo', () => {
  // Carga de 1 kΩ; a saída tem 75 Ω. LM358: até 1,5 V de V+, consumo de 0,35 mA.
  for (const [vo, i] of dois(seguidor(2))) { perto(vo, 2, 1e-3); perto(i, 2e-3 + 0.35e-3, 5e-6); }
  const topo = 3.5 * 1000 / 1075;
  for (const [vo, i] of dois(seguidor(4.5))) { perto(vo, topo, 1e-3); perto(i, topo / 1000 + 0.35e-3, 5e-6); }
  for (const [vo, i] of dois(seguidor(-1))) { perto(vo, 0, 1e-3); perto(i, 0.35e-3, 5e-6); }
  for (const [vo] of dois(seguidor(4.5, 5, 1e6, 0, 'MCP6002'))) perto(vo, 4.5, 1e-3); // de trilho a trilho
});

test('alimentação por resistor: a queda conta, sem oscilar entre passos', () => {
  // Saturado: V+ = 9 − 2k·(I + Iq) e I = (V+ − 1,5)/(75 + 1k).
  const iq = 0.35e-3, i = (9 - 2000 * iq - 1.5) / (2000 + 1075);
  for (const [vo, ie] of dois(seguidor(8, 9, 1000, 2000))) { perto(vo, 1000 * i, 0.01); perto(ie, i + iq, 1e-5); }
});

test('sem alimentação não há saída', () => {
  for (const [vo, i] of dois(seguidor(2, 0))) { perto(vo, 0, 1e-3); perto(i, 0, 1e-6); }
});

test('corrente que entra nos cinco pinos soma zero, linear e saturado', () => {
  for (const vin of [2, 4.5, -1]) {
    const p = seguidor(vin), s = new Simulacao(p); s.correntesFios(); s.rodar(0.005); s.correntesFios(); s.rodar(0.01);
    const c = s.correntesFios(), k = (f: string) => p.fios.findIndex((x) => `${x.a.peca}.${x.a.pino}` === f), menos = p.fios.findIndex((x) => x.a.pino === 'V−');
    perto(c[p.fios.findIndex((x) => x.b.pino === 'V+')]!.media - c[k('ampop51.saída')]!.media - c[menos]!.media, 0, 5e-6);
  }
});

test('comparador com histerese em fonte simples muda nos limiares da conta', () => {
  // Entrada em −, realimentação positiva com divisor 10k/10k ao terra: limiar alto = Vsat/2; embaixo, 0.
  const p = montar([['fonte', { v: 10 }], ['gerador', { onda: 'triangular', amp: 5, dc: 3, f: 50 }], ['ampop5', { modelo: 'LM358' }], ['resistor', { r: 10e3 }], ['resistor', { r: 10e3 }], ['terra']],
    ['fonte1.− terra1.terra', 'gerador1.− terra1.terra', 'fonte1.+ ampop51.V+', 'ampop51.V− terra1.terra', 'gerador1.+ ampop51.−', 'ampop51.saída resistor1.a', 'resistor1.b ampop51.+', 'ampop51.+ resistor2.a', 'resistor2.b terra1.terra']);
  const s = new Simulacao(p), vsat = 8.5 * 20e3 / 20075, desce: number[] = [];
  let antes = 0;
  for (let t = 0; t < 0.06; t += 1e-5) { s.rodar(t); const vo = s.tensao('ampop51', 'saída'); if (antes > vsat - 0.05 && vo <= vsat - 0.05) desce.push(s.tensao('gerador1', '+')); antes = vo; }
  assert.ok(desce.length >= 2); for (const v of desce.slice(1)) perto(v, vsat / 2, 0.06);
});
