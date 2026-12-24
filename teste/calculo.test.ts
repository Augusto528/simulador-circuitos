import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GRAFICOS, lerGuardado } from '../src/telaMatematica.ts';
import { ErroCalculo, compilar, contorno, controles, encontros, cruzamentos, derivar, escrever, exato, extremos, funcaoDe, integrar, interpretar, lerUm, letras, menos, mostrar, raizes, tracar, letra, type Objeto } from '../src/calculo.ts';

const vale = (t: string, e = {}) => compilar(lerUm(t))(e);
const perto = (a: number, b: number, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} e não ${b}`);
const f = (t: string) => funcaoDe(lerUm(t), 'x', {}), d = (t: string) => funcaoDe(derivar(lerUm(t), 'x'), 'x', {});

test('cálculo: leitura do que se escreve', () => {
  const x = 1.3, y = -0.7, casos: [string, number][] = [
    ['2x', 2 * x], ['-x^2', -x * x], ['2^-x', 2 ** -x], ['2^3^2', 512], ['1/2x', x / 2], ['xy', x * y], ['x(x+1)', x * (x + 1)], ['(x+1)(x-1)', x * x - 1], ['3sen(x)cos(x)', 3 * Math.sin(x) * Math.cos(x)],
    ['sen 2x', Math.sin(2 * x)], ['sen x cos x', Math.sin(x) * Math.cos(x)], ['sen x + 1', Math.sin(x) + 1], ['sen²(x)', Math.sin(x) ** 2], ['sen^2 x', Math.sin(x) ** 2], ['|x - 2|', 2 - x], ['2|y|x', 1.4 * x], ['||y| - 3|', 2.3], ['√x', Math.sqrt(x)], ['√(x+1)', Math.sqrt(x + 1)], ['x²', x * x],
    ['e^x', Math.exp(x)], ['2πx', 2 * Math.PI * x], ['2pi', 2 * Math.PI], ['0,5x', x / 2], ['max(1; 2)', 2], ['max(1,2)', 2], ['max(1, 2, x)', 2], ['log(100)', 2], ['log(2; 8)', 3], ['ln(e)', 1], ['raiz(3; 8)', 2], ['cbrt(-8)', -2], ['(-8)^(1/3)', -2], ['(-8)^(2/3)', 4], ['5!', 120], ['x^2!', x * x], ['soma(k; 1; 10; k^2)', 385], ['soma(k; 0; 20; x^k/k!)', Math.exp(x)],
    ['se(x > 1; 5; 6)', 5], ['1 - 2 - 3', -4], ['8/4/2', 1], ['0.5!', Math.sqrt(Math.PI) / 2], ['atan(1)', Math.PI / 4], ['-2^2', -4], ['2 * -3', -6], ['resto(-1; 3)', 2],
  ];
  for (const [t, v] of casos) perto(vale(t, { x, y }), v, 1e-12);
  for (const t of ['2+', '(x', 'sen()', 'abc', '2 $ 3', '|x', 'max(1)', 'x = 2', '('.repeat(100), '-'.repeat(200) + 'x', 'constructor', 'toString(x)', '']) assert.throws(() => lerUm(t), ErroCalculo, t);
});

test('cálculo: a derivada bate com a diferença central, e o texto dela se lê de volta', () => {
  for (const t of ['x^3 - 2x', 'sen(3x)', 'cos(x)^2', 'tan(x)', 'x e^(-x)', 'ln(x^2 + 1)', 'x^x', '2^x', 'raiz(x)', 'x^(2/3)', 'sen(x)/x', '(x+1)/(x^2+3)', 'arctan(2x)', 'arcsen(x/4)', 'arccos(x/4)', 'senh(x) cosh(x)', 'tanh(x)', 'log(x)', '|x - 3|', 'sec(x) + cotg(x) + cossec(x)', 'max(x; 1)', 'soma(k; 1; 5; sen(k x)/k)', 'se(x > 1; x^2; x)', '1/(1 + 1/x)', '-(x - 1)^2 - (2 - x)', '3/(2x)', 'x - (1 - x)', 'e^(x^2)', '(2x)^3', '-x^2']) for (const x of [0.7, 1.9]) {
    const g = f(t), h = 1e-5; perto(d(t)(x), (g(x + h) - g(x - h)) / (2 * h), 1e-7);
    const s = escrever(derivar(lerUm(t), 'x')); perto(f(s)(x), d(t)(x), 1e-8); perto(f(escrever(lerUm(t)))(x), g(x), 1e-9);
  }
  assert.equal(escrever(derivar(lerUm('x^3 - 2x + 1'), 'x')), '3x² − 2'); assert.equal(escrever(derivar(lerUm('sen(x)'), 'x')), 'cos(x)'); assert.equal(escrever(derivar(lerUm('cos(2x)'), 'x')), '−2sen(2x)'); assert.equal(escrever(derivar(lerUm('x^3/3 - 2x'), 'x')), 'x² − 2');
});

test('cálculo: raízes, extremos e integrais contra a conta', () => {
  const r = (t: string, a: number, b: number) => raizes(f(t), d(t), a, b);
  assert.deepEqual(r('x^2 - 4', -10, 10), [-2, 2]); assert.deepEqual(r('x^2', -10, 10), [0]); assert.deepEqual(r('(x-1)^2 (x+3)', -9.7, 10), [-3, 1]); assert.deepEqual(r('1/x', -9.9, 10), []); assert.deepEqual(r('tan(x)', -4, 4).map((x) => exato(x) || '0'), ['−π', '0', 'π']); assert.deepEqual(r('x^2 + 0.001', -10, 10), []); assert.deepEqual(r('|x| - 1', -10, 10), [-1, 1]); assert.deepEqual(r('piso(x) + 0.5', -5, 5), []); assert.deepEqual(r('raiz(x) - 1', -5, 5), [1]);
  r('x^2 - 2', -10, 10).forEach((x, i) => perto(x, i ? Math.SQRT2 : -Math.SQRT2, 1e-12));
  assert.deepEqual(extremos(f('x^3 - 3x'), d('x^3 - 3x'), -10, 10), [{ x: -1, y: 2, tipo: 'máximo' }, { x: 1, y: -2, tipo: 'mínimo' }]);
  assert.deepEqual(extremos(f('|x|'), d('|x|'), -9.9, 10).map((k) => [Math.round(k.x * 1e9) + 0, k.tipo]), [[0, 'mínimo']]); assert.deepEqual(extremos(f('x^3'), d('x^3'), -9.9, 10), []); assert.deepEqual(extremos(f('1/x^2'), d('1/x^2'), -9.9, 10), []);
  for (const [t, a, b, v] of [['x^2', 0, 3, 9], ['sen(x)', 0, Math.PI, 2], ['1/x', 1, Math.E, 1], ['raiz(x)', 0, 1, 2 / 3], ['e^(-x^2)', -10, 10, Math.sqrt(Math.PI)], ['sen(50x)^2', 0, 2 * Math.PI, Math.PI], ['|x|', -1, 2, 2.5], ['x', 3, 0, -4.5], ['sen(x)', 0, 2 * Math.PI, 0]] as [string, number, number, number][]) perto(integrar(f(t), a, b), v, 1e-8);
  assert.throws(() => integrar(f('1/x'), -1, 2)); assert.throws(() => integrar(f('ln(x)'), -1, 2)); assert.throws(() => integrar(f('1/x^2'), 0, 1));
});

test('cálculo: interseções de duas curvas', () => {
  const F = (a: string, b: string) => menos(lerUm(a), lerUm(b)), tela = [-10, 10, -7, 7] as [number, number, number, number];
  assert.deepEqual(cruzamentos(F('2x + y', '3'), F('x - y', '0'), tela, {}), [[1, 1]]);
  const c = cruzamentos(F('x^2 + y^2', '25'), F('y', 'x + 1'), tela, {}); assert.deepEqual(c, [[-4, -3], [3, 4]]);
  assert.deepEqual(cruzamentos(F('x + y', '1'), F('x + y', '2'), tela, {}), []);
  const [p] = cruzamentos(F('y', 'x^2'), menos(letra('y'), lerUm('a x', undefined, ['a'])), [-3.3, 3, -1, 5], { a: 2 }).filter((k) => k[0] > 1); perto(p[1], 4);
});

test('cálculo: traçado com saltos, domínio e contorno', () => {
  assert.equal(tracar(f('1/x'), -5, 5.01, 500, 10).length, 2); assert.equal(tracar(f('piso(x)'), 0.1, 3.9, 500, 1).length, 4); assert.equal(tracar(f('x^9'), -3, 3, 500, 10).length, 1);
  const [r] = tracar(f('raiz(x)'), -5, 5, 333, 10); perto(r[0][0], 0, 1e-6);
  const { segs, cheias } = contorno((x, y) => x * x + y * y - 9, [-5, 5, -5, 5], 90, 90);
  for (const [a, b, c, e] of segs) { perto(Math.hypot(a, b), 3); perto(Math.hypot(c, e), 3); }
  perto(segs.reduce((s, [a, b, c, e]) => s + Math.hypot(a - c, b - e), 0), 6 * Math.PI, 1e-3);
  perto(cheias.reduce((s, p) => s + Math.abs(p.reduce((q, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return q + x * b - a * y; }, 0)) / 2, 0), 9 * Math.PI, 2e-3);
});

test('cálculo: linhas do gráfico', () => {
  const t = (l: string) => interpretar([l])[0], tipo = (l: string) => t(l).tipo;
  for (const [l, k] of [['y = x^2', 'funcao'], ['x^2', 'funcao'], ['f(x) = x', 'funcao'], ['f(t) = 2t', 'funcao'], ['x = 3', 'deitada'], ['x = y^2', 'deitada'], ['x^2 + y^2 = 9', 'implicita'], ['y^2 = x', 'implicita'], ['y > x', 'implicita'], ['r = 1 + cos(θ)', 'curva'], ['r = t', 'curva'], ['(cos(t), sen(t))', 'curva'], ['(1, 2)', 'ponto'], ['(1,2)', 'ponto'], ['A = (1; 2)', 'ponto'], ['v = vetor(1; 2)', 'vetor'], ['a = 2', 'controle'], ['a = -0,5', 'controle'], ['2 + 3', 'conta'], ['', 'vazia'],
    ['z = x^2 + y^2', 'superficie'], ['f(x; y) = x y', 'superficie'], ['x^2 + y^2 + z^2 = 9', 'implicita'], ['(cos(t); sen(t); t)', 'curva'], ['(cos(u) sen(v); sen(u) sen(v); cos(v))', 'malha'], ['y = 3', 'funcao'], ['sen(x) = y', 'funcao'], ['b = a', 'erro'], ['y = ', 'erro'], ['3 = 3', 'erro'], ['sen(x) = 0,5 = y', 'erro'], ['e = 3', 'erro']] as [string, Objeto['tipo']][]) assert.equal(tipo(l), k, `${l}: ${JSON.stringify(t(l))}`);
  const os = interpretar(['g(x) = f(x) + f\'(x)', 'f(x) = a x^2', 'a = 3', 'c = 2a', 'g(c)', 'h(x) = h(x) + 1', 'a = 4', "y = f''(x)", '(a; f(a))']), e = controles(os), v = (i: number, x = 0) => compilar((os[i] as { n: Parameters<typeof compilar>[0] }).n)({ ...e, x });
  assert.deepEqual(e, { a: 3 }); perto(v(0, 2), 12 + 12); perto(v(3), 6); perto(v(4), 3 * 36 + 36); assert.match(JSON.stringify(os[5]), /depende/); assert.match(JSON.stringify(os[6]), /Já existe/); perto(v(7, 9), 6);
  const p = os[8] as Extract<Objeto, { xs: unknown }>; assert.deepEqual(p.xs.map((n) => compilar(n)(e)), [3, 27]);
  assert.equal((t('y = b x') as { falta?: string }).falta, 'b');
  const i = t('y = x^2 {0 < x <= 2pi}') as Extract<Objeto, { tipo: 'funcao' }>; assert.deepEqual(i.x!.map((n) => compilar(n)({})), [0, 2 * Math.PI]);
  assert.deepEqual((t('y = x {x > 1}') as typeof i).x!.map((n) => compilar(n)({})), [1, Infinity]); assert.deepEqual((t('y = x {x < 1}') as typeof i).x!.map((n) => compilar(n)({})), [-Infinity, 1]);
  assert.deepEqual([...letras(letra('π'))], []);
});

test('cálculo: números na tela', () => {
  assert.deepEqual([mostrar(1 / 3), mostrar(-2), mostrar(1e-17), mostrar(1.5e9), mostrar(2.5e-7), exato(Math.PI / 6), exato(-Math.sqrt(12)), exato(0.75), exato(2), exato(Math.SQRT1_2), exato(Math.E)], ['0,333333', '−2', '0', '1,5 · 10⁹', '2,5 · 10⁻⁷', 'π/6', '−2√3', '3/4', '', '√2/2', '']);
});

test('cálculo: encontros entre linhas de tipos diferentes', () => {
  const e = (a: string, b: string) => encontros(interpretar([a])[0], interpretar([b])[0], [-10, 10, -10, 10], {});
  assert.deepEqual(e('y = x^2', 'y = 2x - 1'), [[1, 1]]); // tangentes
  assert.deepEqual(e('y = x^2 {x > 0}', 'y = 4'), [[2, 4]]); assert.deepEqual(e('x^2 + y^2 = 25', 'y = x + 1'), [[-4, -3], [3, 4]]); assert.deepEqual(e('x = 2', 'y = x^3'), [[2, 8]]); assert.deepEqual(e('x^2 + y^2 = 25', 'y = x + 1 {x > 0}'), [[3, 4]]);
  const c = e('(3cos(t); 3sen(t))', 'y = x')!; assert.equal(c.length, 2); for (const [x, y] of c) { perto(x, y); perto(Math.abs(x), 3 / Math.SQRT2); }
  assert.equal(e('(cos(t); sen(t))', 'r = 1'), null);
});

test('matemática: exemplos prontos sem erro e linhas guardadas conferidas', () => {
  for (const g of GRAFICOS) for (const [i, o] of interpretar(g.linhas).entries()) assert.notEqual(o.tipo, 'erro', `${g.nome}, ${g.linhas[i]}: ${JSON.stringify(o)}`);
  assert.equal(lerGuardado(null), null); assert.equal(lerGuardado('{"a":1}'), null);
  assert.deepEqual(lerGuardado('[{"t":"a = 1","cor":"red;x","min":3,"max":1}]'), [{ t: 'a = 1', cor: '#ffd23f', oculta: false, min: -5, max: 5 }]);
});

test('matemática: menos na frente de fração', () => {
  const v = (t: string) => funcaoDe(lerUm(t), 'x', {})(8);
  assert.ok(Math.abs(v('x^(-(-1/3))') - 2) < 1e-12); assert.ok(Math.abs(v('(-x)^(-(-1/3))') + 2) < 1e-12);
  assert.deepEqual(['-1/x^2', '2 - (-1)/x', 'x (-1/x^2)', '(-1/x)^2'].map((t) => escrever(lerUm(t))), ['−1/x²', '2 − (−1/x)', 'x · (−1/x²)', '(−1/x)²']);
  for (const t of ['-1/x^2', '2 - (-1)/x', '(-1/x)^2', '3 (-2x/5)', '(-x)^2', '-(x^2)/3']) assert.ok(Math.abs(v(t) - v(escrever(lerUm(t)))) < 1e-12, t);
});
