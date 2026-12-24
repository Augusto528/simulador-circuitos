import { test } from 'node:test';
import assert from 'node:assert/strict';
import { controles, criticos, derivar, extremos, funcaoDaLinha, integralDupla, integrar, interpretar, lerUm, mostrar } from '../src/calculo.ts';
import { cruzamento, cruzamentoDeMalhas, implicita, superficie, tubo } from '../src/espaco.ts';
import { LICOES } from '../src/licoes.ts';
import { GRAFICO_DA_LICAO } from '../src/licoesGrafico.ts';
import { GRAFICOS3 } from '../src/telaMatematica.ts';

type V = [number, number, number];
const perto = (a: number, b: number, tol: number) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} e não ${b}`);
const meio = (): V => [0.5, 0.5, 0.5];
/** Área somada dos triângulos, e o quanto a normal guardada foge do raio da esfera. */
function medir(m: number[], dir?: (p: V) => V) {
  let area = 0, pior = 0;
  for (let i = 0; i < m.length; i += 27) {
    const p = [0, 9, 18].map((k) => m.slice(i + k, i + k + 3)), a = p[1].map((v, k) => v - p[0][k]), b = p[2].map((v, k) => v - p[0][k]);
    area += Math.hypot(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]) / 2;
    if (dir) for (const k of [0, 9, 18]) { const d = dir(m.slice(i + k, i + k + 3) as V), n = m.slice(i + k + 3, i + k + 6); pior = Math.max(pior, 1 - Math.abs(d[0] * n[0] + d[1] * n[1] + d[2] * n[2])); }
  }
  return { area, pior };
}

test('espaço: áreas das malhas contra as fórmulas', () => {
  const r = 0.7, raio = (p: V): V => p.map((v) => v / r) as V, esfera = implicita((x, y, z) => x * x + y * y + z * z - r * r, 44, meio), e = medir(esfera, raio);
  perto(e.area, 4 * Math.PI * r * r, 2e-3); assert.ok(e.pior < 1e-4);
  for (let i = 0; i < esfera.length; i += 9) perto(Math.hypot(esfera[i], esfera[i + 1], esfera[i + 2]), r, 1e-4);
  perto(medir(implicita((x, y) => x * x + y * y - r * r, 44, meio)).area, 2 * Math.PI * r * 2, 2e-3); // cilindro de altura 2
  perto(medir(implicita((x, y, z) => x + y + z, 20, meio)).area, 3 * Math.sqrt(3), 1e-9); // hexágono de lado √2
  assert.equal(implicita((x) => 1 / x, 21, meio).length, 0); // polo não é superfície
  // Meia esfera como z = f(x, y): a borda do domínio não fica em serra.
  const meia = superficie((x, y) => [x, y, Math.sqrt(r * r - x * x - y * y)], [-1, 1], [-1, 1], 90, 90, meio); perto(medir(meia).area, 2 * Math.PI * r * r, 0.02);
  assert.ok(meia.every(Number.isFinite));
  const toro = superficie((u, v) => [(0.6 + 0.2 * Math.cos(v)) * Math.cos(u), (0.6 + 0.2 * Math.cos(v)) * Math.sin(u), 0.2 * Math.sin(v)], [0, 2 * Math.PI], [0, 2 * Math.PI], 96, 72, meio); perto(medir(toro).area, 4 * Math.PI ** 2 * 0.6 * 0.2, 3e-3);
  perto(medir(tubo([[0, 0, 0], [0, 0, 1]], () => 0.1, 64)).area, 2 * Math.PI * 0.1, 1e-3);
});

test('espaço: pontos críticos e integral dupla', () => {
  const c = (t: string) => criticos(lerUm(t), [-5, 5, -5, 5], {}).map((k) => `${k.tipo} ${mostrar(k.x)} ${mostrar(k.y)} ${mostrar(k.z)}`);
  assert.deepEqual(c('x^3 - 3x + y^2'), ['ponto de sela −1 0 2', 'mínimo 1 0 −2']); assert.deepEqual(c('4 - (x-1)^2 - (y+2)^2'), ['máximo 1 −2 4']); assert.deepEqual(c('x + y'), []); assert.deepEqual(c('x y'), ['ponto de sela 0 0 0']);
  assert.deepEqual(c('x^4 + y^4').map((k) => k.slice(0, 11)), ['não decidid']);
  perto(integralDupla((x, y) => x * y, 0, 2, 0, 3), 9, 1e-12); perto(integralDupla((x, y) => Math.exp(-x * x - y * y), -6, 6, -6, 6), Math.PI, 1e-9); perto(integralDupla((x, y) => Math.sin(x) * Math.sin(y), 0, Math.PI, 0, Math.PI), 4, 1e-12);
  assert.throws(() => integralDupla((x, y) => 1 / (x * x + y * y), -1, 1, -1, 1)); assert.throws(() => integralDupla((x) => Math.sqrt(x), -1, 1, 0, 1));
});

test('espaço: exemplos prontos sem erro', () => {
  for (const g of GRAFICOS3) for (const [i, o] of interpretar(g.linhas).entries()) assert.notEqual(o.tipo, 'erro', `${g.nome}, ${g.linhas[i]}: ${JSON.stringify(o)}`);
});

test('gráficos das lições: lição existe, linhas sem erro e números citados conferem', () => {
  for (const [k, g] of Object.entries(GRAFICO_DA_LICAO)) {
    const [cod, id] = k.split('/'); assert.ok(LICOES[cod].some((l) => l.id === id), k);
    for (const [i, o] of interpretar(g.linhas).entries()) assert.notEqual(o.tipo, 'erro', `${k}, ${g.linhas[i]}: ${JSON.stringify(o)}`);
  }
  const f = (k: string, i: number, e = {}) => { const o = interpretar(GRAFICO_DA_LICAO[k].linhas)[i]; assert.ok(o.tipo === 'funcao'); return { f: funcaoDaLinha(o, { ...controles(interpretar(GRAFICO_DA_LICAO[k].linhas)), ...e }), d: funcaoDaLinha(o, controles(interpretar(GRAFICO_DA_LICAO[k].linhas)), derivar(o.n, 'x')) }; };
  perto(f('MAT15925/derivada', 0).d(2), 12, 1e-12);
  const s = f('MAT15925/integral', 0).f; perto(integrar(s, 0, Math.PI), 2, 1e-9); perto(integrar((x) => Math.abs(s(x)), 0, 2 * Math.PI), 4, 1e-6);
  const c = f('MAT15925/otimizacao', 0); assert.deepEqual(extremos(c.f, c.d, -8, 8), [{ x: 1, y: 16, tipo: 'máximo' }]);
  const g = interpretar(GRAFICO_DA_LICAO['MAT15936/gradiente'].linhas)[0]; assert.ok(g.tipo === 'superficie'); assert.deepEqual(criticos(g.n, [-5, 5, -5, 5], {}), [{ x: 2, y: 2, z: -12, tipo: 'mínimo' }]);
  perto(integrar((r) => (4 - r * r) * r * 2 * Math.PI, 0, 2), 8 * Math.PI, 1e-9);
  perto(f('MAT15937/primeira', 1).f(1), 3.16, 1e-3); perto(integrar(f('STA15932/normal', 2).f, -2, 2), 0.9545, 1e-4);
  for (const t of [0, 1, 2]) { const v = f('MAT15937/series', 2, { n: 12 }).f(t); perto(v, Math.sin(t), 1e-12); }
});

test('espaço: curva de encontro de duas superfícies', () => {
  const soma = (s: V[][]) => s.reduce((t, [a, b]) => t + Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), 0), E = (x: number, y: number, z: number) => x * x + y * y + z * z - 0.64;
  // Plano z = 0,3 corta a esfera de raio 0,8 num círculo de raio √0,55.
  const c = cruzamento(implicita(E, 44, meio), E, (_x, _y, z) => z - 0.3); perto(soma(c), 2 * Math.PI * Math.sqrt(0.55), 2e-3); for (const [p] of c) { perto(E(...p), 0, 1e-8); perto(p[2], 0.3, 1e-8); }
  // Dois planos: uma reta que atravessa a caixa.
  perto(soma(cruzamento(implicita((x, y) => x - y, 44, meio), (x, y) => x - y, (_x, _y, z) => z)), 2 * Math.SQRT2, 1e-3);
  assert.equal(cruzamento(implicita(E, 44, meio), E, (x) => x - 0.9).length, 0);
  assert.equal(cruzamento(implicita(E, 44, meio), E, (x) => 1 / (x - 0.101)).length, 0); // polo não é encontro
  const toro = superficie((u, v) => [(0.6 + 0.2 * Math.cos(v)) * Math.cos(u), (0.6 + 0.2 * Math.cos(v)) * Math.sin(u), 0.2 * Math.sin(v)], [0, 2 * Math.PI], [0, 2 * Math.PI], 96, 72, meio); perto(soma(cruzamento(toro, null, (_x, _y, z) => z - 0.1)), 2 * Math.PI * 1.2, 3e-3);
});

test('espaço: encontro de duas superfícies com u e v', () => {
  const bola = (c: number, r: number) => superficie((u, v) => [c + r * Math.sin(v) * Math.cos(u), r * Math.sin(v) * Math.sin(u), r * Math.cos(v)], [0, 2 * Math.PI], [0, Math.PI], 96, 72, () => [0.5, 0.5, 0.5]);
  const comprimento = (c: [number[], number[]][]) => c.reduce((s, [a, b]) => s + Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), 0);
  // Esferas de raio 0,6 com centros a 0,6 de distância: círculo de raio 0,6·√3/2 no plano x = 0.
  const c = cruzamentoDeMalhas(bola(-0.3, 0.6), bola(0.3, 0.6)), certo = 2 * Math.PI * 0.6 * Math.sqrt(3) / 2;
  assert.ok(Math.abs(comprimento(c) / certo - 1) < 3e-3, `${comprimento(c)} × ${certo}`);
  for (const [p] of c) assert.ok(Math.abs(p[0]) < 2e-3 && Math.abs(Math.hypot(p[1], p[2]) - 0.5196) < 3e-3);
  assert.equal(cruzamentoDeMalhas(bola(-0.5, 0.3), bola(0.5, 0.3)).length, 0);
});
