import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerUm } from '../src/calculo.ts';
import { limite } from '../src/limite.ts';

const L = (t: string, a: number, lado: 1 | -1 = 1) => { const r = limite(lerUm(t), 'x', a, lado, {}); return typeof r === 'string' ? r : r.valor; };
test('limites conhecidos, dos dois lados e no infinito', () => {
  const oo = Infinity, erros: string[] = [];
  for (const [t, a, esq, dir] of [
    ['x^2 + 1', 2, 5, 5], ['sen(x)/x', 0, 1, 1], ['(1 - cos(x))/x^2', 0, 0.5, 0.5], ['(x - sen(x))/x^3', 0, 1 / 6, 1 / 6], ['(x^2 - 4)/(x - 2)', 2, 4, 4], ['(e^x - 1)/x', 0, 1, 1], ['1/x', 0, -oo, oo], ['1/x^2', 0, oo, oo], ['-1/x^2', 0, -oo, -oo], ['|x|/x', 0, -1, 1], ['piso(x)', 1, 0, 1], ['tan(x)', Math.PI / 2, oo, -oo],
    ['x ln(x)', 0, 'fora', 0], ['ln(x)', 0, 'fora', -oo], ['raiz(x)', 0, 'fora', 0], ['x^x', 0, 'fora', 1], ['sen(1/x)', 0, 'oscila', 'oscila'], ['sen(π/x)', 0, 'oscila', 'oscila'], ['x sen(1/x)', 0, 0, 0], ['(1 + x)^(1/x)', 0, Math.E, Math.E], ['1/x - 1/sen(x)', 0, 0, 0], ['e^(1/x)', 0, 0, oo], ['arctan(1/x)', 0, -Math.PI / 2, Math.PI / 2], ['(raiz(x + 1) - 1)/x', 0, 0.5, 0.5], ['sen(x)/(x - π)', Math.PI, -1, -1], ['se(x > 1; 3; x)', 1, 1, 3], ['tan(3x)/sen(2x)', 0, 1.5, 1.5],
  ] as [string, number, number | string, number | string][]) for (const [lado, alvo] of [[-1, esq], [1, dir]] as const) { const v = L(t, a, lado); if (typeof v === 'number' && typeof alvo === 'number' ? !(v === alvo || Math.abs(v - alvo) < 1e-5) : v !== alvo) erros.push(`${t} em ${a}, lado ${lado}: ${v} e não ${alvo}`); }
  for (const [t, a, alvo] of [['(3x^2 + 1)/(x^2 - x)', oo, 3], ['(1 + 1/x)^x', oo, Math.E], ['x^3/e^x', oo, 0], ['e^x', oo, oo], ['e^x', -oo, 0], ['ln(x)/x', oo, 0], ['ln(x)', oo, oo], ['raiz(x^2 + x) - x', oo, 0.5], ['sen(x)', oo, 'oscila'], ['x sen(x)', oo, 'oscila'], ['sen(x)/x', oo, 0], ['arctan(x)', -oo, -Math.PI / 2], ['x^3', -oo, -oo], ['5', oo, 5], ['(2x - 1)/|x|', -oo, -2], ['x - x^2', oo, -oo]] as [string, number, number | string][]) { const v = L(t, a); if (typeof v === 'number' && typeof alvo === 'number' ? !(v === alvo || Math.abs(v - alvo) < 1e-5) : v !== alvo) erros.push(`${t} em ${a}: ${v} e não ${alvo}`); }
  assert.deepEqual(erros, []);
});
