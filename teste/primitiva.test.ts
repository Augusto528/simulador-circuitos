import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escrever, funcaoDe, integrar, lerUm } from '../src/calculo.ts';
import { primitiva } from '../src/primitiva.ts';

const c = { funcao: () => undefined, valor: () => undefined, nomes: ['a', 'b'] }, e = { a: 1.7, b: 0.6 };
// Função e um intervalo em que ela existe: F(q) − F(p) tem de bater com a integral numérica.
const CASOS: [string, number, number][] = [
  ['x^3 - 2x + 5', 0, 2], ['1/x', 1, 3], ['1/(2x + 1)', 0, 2], ['(3x - 1)^7', 0, 1], ['raiz(x)', 1, 4], ['1/raiz(2x + 3)', 0, 3], ['x^(2/3)', 1, 2], ['x^a', 1, 2], ['a x^2 + b', 0, 2], ['1/(x - a)', 2, 3],
  ['sen(3x)', 0, 1], ['cos(2x + 1)', 0, 2], ['tan(x)', 0, 1], ['sec(x)', 0, 1], ['cossec(x)', 1, 2], ['cotg(x)', 1, 2], ['sec(x)^2', 0, 1], ['tan(x)^2', 0, 1], ['cotg(x)^2', 1, 2], ['sec(x)^3', 0, 1], ['tan(x) sec(x)^2', 0, 1],
  ['sen(x)^2', 0, 2], ['cos(3x)^2', 0, 2], ['sen(x)^3', 0, 2], ['cos(x)^4', 0, 2], ['sen(x)^2 cos(x)^3', 0, 2], ['sen(x)^2 cos(x)^2', 0, 2], ['sen(3x) cos(5x)', 0, 2], ['sen(a x) cos(b x)', 0, 2], ['sen(2x) sen(x)', 0, 2],
  ['e^x', 0, 1], ['2^x', 0, 1], ['e^(-a x)', 0, 1], ['x e^x', 0, 1], ['x^2 e^(-x)', 0, 2], ['x^2 sen(x)', 0, 2], ['x cos(a x)', 0, 2], ['e^x sen(x)', 0, 2], ['e^(-a x) cos(b x)', 0, 2], ['(x + 1)^2 e^(2x)', 0, 1], ['x senh(x)', 0, 1],
  ['ln(x)', 1, 3], ['ln(x)^2', 1, 3], ['x ln(x)', 1, 3], ['ln(x)/x', 1, 3], ['1/(x ln(x))', 2, 3], ['ln(x)/x^2', 1, 3], ['log(x)', 1, 3], ['arctan(x)', 0, 2], ['x arctan(x)', 0, 2], ['arcsen(x)', 0, 0.9], ['ln(x^2 + 1)', 0, 2],
  ['x e^(x^2)', 0, 1], ['x/(x^2 + 1)', 0, 2], ['x raiz(x^2 + 1)', 0, 2], ['x^3 raiz(x^2 + 1)', 0, 2], ['x raiz(x + 1)', 0, 2], ['x^2/raiz(x + 1)', 0, 2], ['cos(x) e^(sen(x))', 0, 2], ['cos(x)/(1 + sen(x)^2)', 0, 2], ['e^x/(1 + e^x)', 0, 2], ['1/(1 + e^x)', 0, 2], ['e^(2x)/(1 + e^x)', 0, 2], ['cos(raiz(x))/raiz(x)', 1, 4], ['sen(ln(x))/x', 1, 3], ['x^2 (x^3 + 1)^5', 0, 1], ['(2x + 1)/(x^2 + x + 1)', 0, 2], ['arctan(x)/(1 + x^2)', 0, 2],
  ['1/(x^2 + 1)', 0, 2], ['1/(x^2 + 2x + 5)', 0, 2], ['1/(x^2 - 1)', 2, 3], ['1/(x^2 + a^2)', 0, 2], ['(3x + 5)/(x^2 + x - 2)', 2, 3], ['x^3/(x^2 + 4)', 0, 2], ['1/(x^3 + x)', 1, 2], ['1/(x^2 (x + 1))', 1, 2], ['x/(x - 1)^3', 2, 3], ['1/(x^4 - 1)', 2, 3], ['1/(x^3 + 1)', 0, 2], ['1/(x (x+1) (x+2))', 1, 2],
  ['raiz(4 - x^2)', 0, 1.5], ['1/raiz(4 - x^2)', 0, 1.5], ['raiz(x^2 + 9)', 0, 2], ['1/raiz(x^2 - 1)', 2, 3], ['1/raiz(x^2 + 2x + 2)', 0, 2], ['raiz(a^2 - x^2)', 0, 1.2], ['(x + 1)/raiz(1 - x^2)', 0, 0.9],
  ['(1 + sen(x))^2', 0, 2], ['(x + sen(x)) cos(x)', 0, 2], ['|x - 1|', 0, 3], ['soma(k; 1; 4; sen(k x)/k)', 0, 2], ['5/(1 + x^2) - 3x', 0, 2], ['x', 0, 1], ['7', 0, 2], ['x cos(x)^3', 0, 2], ['x^3 sen(x)^2', 0, 2], ['2^x cosh(2x)', 0, 1], ['x^2 senh(x)^2', 0, 1], ['e^x cos(x)^2', 0, 2],
  ['x |x|', -1, 2], ['x^2 |2x - 1|', -1, 2], ['raiz((x - 1)^2)', 0, 3], ['raiz(x^2)', -1, 2], ['2^x e^x', 0, 1], ['x 2^x e^(-x)', 0, 1], ['x arcsen(x)', 0, 0.9], ['x^2 arccos(x)', 0, 0.9], ['x^2 raiz(4 - x^2)', 0, 1.5], ['x^4/raiz(x^2 + 2x + 2)', 0, 2],
];

test('primitiva: bate com a integral numérica, e a fórmula escrita se lê de volta', () => {
  const falhas: string[] = [];
  for (const [t, p, q] of CASOS) {
    const n = lerUm(t, c), F = primitiva(n, 'x', e);
    if (!F) { falhas.push(`${t}: não achou`); continue; }
    const s = escrever(F), alvo = integrar(funcaoDe(n, 'x', e), p, q);
    for (const G of [F, lerUm(s, c)]) { const g = funcaoDe(G, 'x', e), v = g(q) - g(p); if (!(Math.abs(v - alvo) < 1e-7 * Math.max(1, Math.abs(alvo)))) falhas.push(`${t}: ${s} dá ${v} e não ${alvo}`); }
  }
  assert.deepEqual(falhas, []);
});
test('primitiva: forma simples no que é simples, e nada quando não há fórmula', () => {
  const p = (t: string) => { const F = primitiva(lerUm(t, c), 'x', e); return F && escrever(F); };
  assert.deepEqual(['x^2', '1/x', 'sen(x)', 'e^(2x)', '1/(x^2 + 1)', 'x cos(x)'].map(p), ['x³/3', 'ln(|x|)', '−cos(x)', 'e^(2x)/2', 'arctan(x)', 'x · sen(x) + cos(x)']);
  for (const t of ['e^(x^2)', 'sen(x)/x', '1/ln(x)', 'x^x', 'sen(x^2)', 'piso(x)', 'raiz(x^3 + 1)', 'x!']) { const t0 = performance.now(); assert.equal(p(t), null, t); assert.ok(performance.now() - t0 < 1500, t); }
});
