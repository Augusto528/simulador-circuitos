// Fluxo de carga e faltas contra casos de livro e contas à mão.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cx, grau, modulo } from '../src/complexo.ts';
import { falta, fluxoCA, fluxoCC, inversa, paraFases, paraSequencias, ybarra, type Barra, type Ramal } from '../src/rede.ts';
import { perto } from './util.ts';

const B = (m: Partial<Barra> = {}): Barra => ({ tipo: 'PQ', v: 1, pg: 0, qg: 0, pd: 0, qd: 0, b: 0, xg: 0, xg0: 0, ...m }), L = (de: number, para: number, x: number, m: Partial<Ramal> = {}): Ramal => ({ de: de - 1, para: para - 1, r: 0, x, b: 0, tap: 1, x0: 0, zero: 'aberta', ...m });
// Rede de quatro barras de Grainger e Stevenson, exemplo 9.2 (base de 100 MVA).
const quatro: [Barra[], Ramal[]] = [
  [B({ tipo: 'ref', pd: 0.5, qd: 0.3099 }), B({ pd: 1.7, qd: 1.0535 }), B({ pd: 2, qd: 1.2394 }), B({ tipo: 'PV', v: 1.02, pg: 3.18, pd: 0.8, qd: 0.4958 })],
  [L(1, 2, 0.0504, { r: 0.01008, b: 0.1025 }), L(1, 3, 0.0372, { r: 0.00744, b: 0.0775 }), L(2, 4, 0.0372, { r: 0.00744, b: 0.0775 }), L(3, 4, 0.0636, { r: 0.01272, b: 0.1275 })]];

test('fluxo de carga do caso de quatro barras', () => {
  const f = fluxoCA(...quatro), v = f.v.map((x) => [modulo(x), grau(x)]);
  for (const [i, m, a] of [[1, 0.982, -0.976], [2, 0.969, -1.872], [3, 1.02, 1.523]]) { perto(v[i][0], m, 0.0006); perto(v[i][1], a, 0.002); }
  perto(f.s[0].re + 0.5, 1.868, 0.001); perto(f.s[0].im + 0.3099, 1.145, 0.001); perto(f.s[3].im + 0.4958, 1.814, 0.001);
  assert.ok(f.erros.length <= 5); perto(f.perdas.re, f.s.reduce((a, s) => a + s.re, 0), 1e-9);
});

test('duas barras: solução fechada, tap e carga impossível', () => {
  // V2⁴ + (2QX − 1)V2² + X²(P² + Q²) = 0
  const X = 0.2, P = 1, Q = 0.4, m = Math.sqrt((1 - 2 * Q * X + Math.sqrt((1 - 2 * Q * X) ** 2 - 4 * X * X * (P * P + Q * Q))) / 2), f = fluxoCA([B({ tipo: 'ref' }), B({ pd: P, qd: Q })], [L(1, 2, X)]);
  perto(modulo(f.v[1]), m, 1e-8); perto(grau(f.v[1]), (-Math.asin((P * X) / m) * 180) / Math.PI, 1e-6);
  perto(modulo(fluxoCA([B({ tipo: 'ref' }), B()], [L(1, 2, 0.1, { tap: 0.95 })]).v[1]), 1 / 0.95, 1e-8);
  assert.throws(() => fluxoCA([B({ tipo: 'ref' }), B({ pd: 3 })], [L(1, 2, X)]), /não convergiu/);
  assert.throws(() => fluxoCA([B({ tipo: 'ref' }), B(), B()], [L(1, 2, X)]), /barra 3/);
});

test('fluxo CC: divide pela reatância', () => {
  const f = fluxoCC([B({ tipo: 'ref' }), B({ pd: 1 }), B()], [L(1, 2, 0.1), L(1, 3, 0.1), L(3, 2, 0.1)]);
  perto(f.ramais[0], 2 / 3, 1e-9); perto(f.ramais[1], 1 / 3, 1e-9); perto(f.ref, 1, 1e-9);
});

test('Zbarra é a inversa de Ybarra, e as sequências vão e voltam', () => {
  const Y = ybarra(...quatro), Z = inversa(Y);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { let re = 0; for (let j = 0; j < 4; j++) re += Y[i][j].re * Z[j][k].re - Y[i][j].im * Z[j][k].im; perto(re, i === k ? 1 : 0, 1e-8); }
  const f = [cx(1, 2), cx(-3, 0.5), cx(0.2, -1)], g = paraFases(paraSequencias(f)); f.forEach((x, i) => { perto(g[i].re, x.re, 1e-12); perto(g[i].im, x.im, 1e-12); });
});

test('faltas: correntes à mão, e as condições de contorno de cada tipo', () => {
  // Gerador X1 = 0,2 e X0 = 0,05 numa linha X1 = 0,1 e X0 = 0,3: na ponta, Z1 = 0,3 e Z0 = 0,35.
  const bs = [B({ tipo: 'ref', xg: 0.2, xg0: 0.05 }), B()], rs = [L(1, 2, 0.1, { x0: 0.3, zero: 'serie' })], um = [cx(1), cx(1)], F = (t: Parameters<typeof falta>[3], zf = cx(0)) => falta(bs, rs, 1, t, zf, um);
  perto(modulo(F('3F').i[0]), 1 / 0.3, 1e-6); perto(modulo(F('FT').i[0]), 3 / 0.95, 1e-4); perto(modulo(F('FF').i[1]), Math.sqrt(3) / 0.6, 1e-6);
  perto(modulo(F('3F').v[0][0]), 1 - 0.2 / 0.3, 1e-6);
  const ft = F('FT'); perto(modulo(ft.v[1][0]), 0, 1e-6); perto(modulo(ft.i[1]), 0, 1e-6);
  const ff = F('FF'); perto(modulo(ff.i[0]), 0, 1e-6); perto(ff.v[1][1].re, ff.v[1][2].re, 1e-6);
  const d = F('FFT'); perto(modulo(d.i[0]), 0, 1e-6); perto(modulo(d.v[1][1]), 0, 1e-6); perto(modulo(d.v[1][2]), 0, 1e-6);
  const z = F('FT', cx(0.1)); perto(z.v[1][0].re, 0.1 * z.i[0].re, 1e-6); // tensão na falta = Zf·I
  // Δ–Y aterrado: gerador isolado da sequência zero, mas o Y dá caminho.
  const t = falta([B({ tipo: 'ref', xg: 0.2 }), B()], [L(1, 2, 0.1, { x0: 0.1, zero: 'para' })], 1, 'FT', cx(0), um); perto(modulo(t.i[0]), 3 / 0.7, 1e-4); perto(modulo(t.z0!), 0.1, 1e-6);
  assert.equal(falta([B({ tipo: 'ref', xg: 0.2 }), B()], [L(1, 2, 0.1)], 1, 'FT', cx(0), um).z0, null);
});
