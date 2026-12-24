// Conferência das disciplinas básicas: o programa da prática, o circuito simulado, uma integração numérica,
// um sorteio ou uma busca por tentativa. Nunca a mesma fórmula da resolução, quando existe outra.
import assert from 'node:assert/strict';
import { LICOES } from '../src/licoes.ts';
import type { Nivel } from '../src/licoesTreino.ts';
import { Simulacao } from '../src/simulacao.ts';
import { Uno } from '../src/uno.ts';
import { firmware, montar } from './util.ts';

type Conta = () => number | Promise<number>;
const { PI, sqrt, abs, sin, cos, exp, log } = Math;

// ---- Ferramentas numéricas
export const conta = (n: number, f: (i: number) => number) => { let s = 0; for (let i = 0; i < n; i++) s += f(i); return s; };
export const integra = (f: (x: number) => number, a: number, b: number, n = 20000) => { const h = (b - a) / n; return h * conta(n, (i) => f(a + (i + 0.5) * h)); };
const deriva = (f: (x: number) => number, x: number, h = 1e-4) => (f(x + h) - f(x - h)) / (2 * h);
/** Zero de f entre a e b, por bisseção. */
export const zero = (f: (x: number) => number, a: number, b: number) => { const s = f(a) > 0; for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if (f(m) > 0 === s) a = m; else b = m; } return (a + b) / 2; };
/** Ponto da grade em que f é menor. */
export const menor = (f: (x: number) => number, a: number, b: number, n = 200000) => { let x = a, m = Infinity; for (let i = 0; i <= n; i++) { const t = a + ((b - a) * i) / n, y = f(t); if (y < m) { m = y; x = t; } } return { x, m }; };
/** Resolve y' = f(t, y) por Runge-Kutta e chama ver(t, y) a cada passo. */
export const edo = (f: (t: number, y: number[]) => number[], y: number[], fim: number, ver: (t: number, y: number[]) => boolean | void = () => {}, n = 20000) => {
  const h = fim / n, mais = (a: number[], b: number[], k: number) => a.map((v, i) => v + k * b[i]);
  for (let i = 0; i < n; i++) {
    const t = i * h, a = f(t, y), b = f(t + h / 2, mais(y, a, h / 2)), c = f(t + h / 2, mais(y, b, h / 2)), d = f(t + h, mais(y, c, h));
    y = y.map((v, j) => v + (h / 6) * (a[j] + 2 * b[j] + 2 * c[j] + d[j]));
    if (ver(t + h, y)) return { t: t + h, y };
  }
  return { t: fim, y };
};
/** Gerador congruente: o sorteio é sempre o mesmo, e o teste não oscila. */
export const sorteio = () => { let s = 12345; return () => (s = (s * 48271) % 2147483647) / 2147483647; };
const normal = (z: number) => integra((x) => exp(-x * x / 2) / sqrt(2 * PI), -z, z);
const det = (m: number[][]): number => (m.length === 1 ? m[0][0] : m[0].reduce((s, v, j) => s + (j % 2 ? -v : v) * det(m.slice(1).map((l) => l.filter((_, k) => k !== j))), 0));
const cramer = (a: number[][], b: number[], k: number) => det(a.map((l, i) => l.map((v, j) => (j === k ? b[i] : v)))) / det(a);
type C = [number, number];
const vez = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], div = (a: C, b: C): C => { const m = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / m, (a[1] * b[0] - a[0] * b[1]) / m]; }, mais = (a: C, b: C): C => [a[0] + b[0], a[1] + b[1]];
/** Resíduo em z0, integrando num círculo pequeno. */
const residuo = (f: (z: C) => C, z0: C, r = 0.3): C => { let s: C = [0, 0]; const n = 2000; for (let i = 0; i < n; i++) { const d: C = [r * cos(2 * PI * i / n), r * sin(2 * PI * i / n)]; s = mais(s, vez(f(mais(z0, d)), d)); } return [s[0] / n, s[1] / n]; };
export const vpl = (i: number, xs: number[]) => xs.reduceRight((v, x) => v / (1 + i) + x, 0);
const parcela = (v: number, i: number, n: number) => zero((p) => { let d = v; for (let k = 0; k < n; k++) d = d * (1 + i) - p; return d; }, 0, v * 2);
const ano = (i: number) => { let v = 100; for (let k = 0; k < 12; k++) v += v * i; return v - 100; };

// ---- O programa e o circuito das práticas
const projetoDe = (chave: string) => { const [cod, id] = chave.split('/'), q = LICOES[cod].find((l) => l.id === id)!.pratica; assert.ok('projeto' in q); return q.projeto(); };
const seriais = new Map<string, Promise<string>>();
/** Roda o programa da prática e lê "nome = valor" na serial. */
export const placa = (chave: string, nome: string, t = 1) => async () => {
  if (!seriais.has(chave)) seriais.set(chave, (async () => { const u = new Uno((await firmware(projetoDe(chave).codigo)).hex); let s = ''; u.aoEnviar = (b) => { s += String.fromCharCode(b); }; u.executarAte(t); return s; })());
  const m = new RegExp(`(?:^|\\n)${nome} = (-?[\\d.]+)`).exec(await seriais.get(chave)!);
  assert.ok(m, `a serial não traz ${nome}`); return Number(m[1]);
};
/** Fonte com dois resistores em série: tensão no segundo e corrente. */
export const serie = (v: number, r1: number, r2: number) => {
  const s = new Simulacao(montar([['fonte', { v }], ['resistor', { r: r1 }], ['resistor', { r: r2 }], ['amperimetro'], ['voltimetro']],
    ['fonte1.+ amperimetro1.+', 'amperimetro1.− resistor1.a', 'resistor1.b resistor2.a', 'resistor2.b fonte1.−', 'voltimetro1.+ resistor2.a', 'voltimetro1.− resistor2.b']));
  s.rodar(0.01); s.medir(); return { v: s.leitura('voltimetro1'), i: s.leitura('amperimetro1') };
};

const H = 6.62607e-34, LUZ = 299792458, E = 1.602177e-19, ME = 9.10938e-31, NA = 6.02214e23, KB = 1.380649e-23, R = NA * KB;
/** Gramas depositados: conta elétron por elétron. */
const eletrolise = (i: number, t: number, m: number, z: number) => (i * t / E / z / NA) * m;
/** Trilha dividida em 1000 pedaços em série. */
const trilha = (rho: number, l: number, w: number, e: number) => conta(1000, () => rho * (l / 1000) / (w * e));
/** Intensidade das duas fendas somando os caminhos: distância entre os dois primeiros claros. */
const franja = (lambda: number, d: number, L: number) => { const f = (y: number) => -abs(cos(PI * (Math.hypot(L, y + d / 2) - Math.hypot(L, y - d / 2)) / lambda)); const p = lambda * L / d; return menor(f, 0.6 * p, 1.4 * p).x; };
const rolando = () => edo((_, [, v]) => [v, 9.8 * 0.5 / 1.4], [0, 0], 10, (_, [x]) => x >= 2.8, 200000).y[1];

export const CONFERE_BASICO: Record<string, Conta> = {
  'INF15927/tipos/0': placa('INF15927/tipos', 'byte'), 'INF15927/tipos/1': () => (17 % 5) + ((7 / 2) | 0),
  'INF15927/repeticao/0': placa('INF15927/repeticao', 'soma'), 'INF15927/repeticao/1': () => { let n = 0; for (let i = 0; i < 20; i += 3) n++; return n; },
  'INF15927/vetores/0': () => { const v = [4, 3, 2, 1]; let t = 0; for (let k = 0; k < 4; k++) for (let i = 0; i < 3; i++) if (v[i] > v[i + 1]) { [v[i], v[i + 1]] = [v[i + 1], v[i]]; t++; } return t; }, 'INF15927/vetores/1': () => new Int16Array(50).byteLength,
  'INF15933/classes/0': () => { const a = { n: 0 }, b = { n: 0 }; for (let i = 0; i < 3; i++) a.n++; for (let i = 0; i < 5; i++) b.n++; return a.n; }, 'INF15933/classes/1': () => { let n = 0; for (const v of [3, 5]) for (let i = 0; i < v; i++) n++; return n; },
  'INF15933/heranca/0': placa('INF15933/heranca', 'total'), 'INF15933/heranca/1': () => rodaCpp('struct A { int f() { return 1; } }; struct B : A { int f() { return 2; } }; B b; A* p = &b;', 'p->f()'),
  'INF15933/modelos/0': placa('INF15933/modelos', 'real'), 'INF15933/modelos/1': () => { let p = 6; for (let i = 0; i < 4; i++) if (++p === 8) p = 0; return p; },
  'INF15939/raizes/0': placa('INF15939/raizes', 'newton1'), 'INF15939/raizes/1': () => { let l = 1, n = 0; while (l >= 0.001) { l /= 2; n++; } return n; },
  'INF15939/ajuste/0': () => zero((r) => (r - 12500) / (8100 - 12500) - (24 - 20) / (30 - 20), 8100, 12500), 'INF15939/ajuste/1': placa('INF15939/ajuste', 'a'),
  'INF15939/integracao/0': () => { const v = [0, 1, 2].map((x) => x * x); return (v[0] + v[1]) / 2 + (v[1] + v[2]) / 2; }, 'INF15939/integracao/1': placa('INF15939/integracao', 'euler'),
  'MAT15925/derivada/0': () => deriva((t) => 3 * t * t + 2 * t, 2), 'MAT15925/derivada/1': () => deriva((t) => (5 + 2 * t) ** 2, 0),
  'MAT15925/integral/0': () => integra((x) => 2 * x + 1, 0, 3), 'MAT15925/integral/1': placa('MAT15925/integral', 'medio'),
  'MAT15925/otimizacao/0': () => -menor((x) => -x * (40 - 2 * x), 0, 20).m, 'MAT15925/otimizacao/1': () => sin(3e-5) / 1e-5,
  'MAT15931/vetores/0': placa('MAT15931/vetores', 'angulo'), 'MAT15931/vetores/1': () => { let m = Infinity; for (let x = -3; x <= 3; x += 0.01) for (let y = -3; y <= 3; y += 0.01) m = Math.min(m, Math.hypot(x - 1, y - 2, (2 - x - 2 * y) / 2 - 3)); return m; },
  'MAT15931/conicas/0': placa('MAT15931/conicas', 'focos'), 'MAT15931/conicas/1': () => zero((f) => (f + 0.1) - Math.hypot(0.5, 0.1 - f), 0.1, 3), // borda à mesma distância do foco e da diretriz
  'MAT15931/curvas/0': placa('MAT15931/curvas', 'helice'), 'MAT15931/curvas/1': placa('MAT15931/curvas', 'cardioide'),
  'MAT15932/sistemas/0': () => { let x = 0, y = 0; for (let i = 0; i < 100; i++) { x = (9 - y) / 3; y = (8 - x) / 2; } return x; }, 'MAT15932/sistemas/1': () => det([[1, 2, 0], [0, 3, 1], [2, 0, 1]]),
  'MAT15932/bases/0': placa('MAT15932/bases', 'projecao'), 'MAT15932/bases/1': () => { const m = [[1, 2, 3], [2, 4, 6], [1, 0, 1]]; assert.equal(det(m), 0); return det([[1, 2], [1, 0]]) ? 2 : 1; },
  'MAT15932/autovalores/0': placa('MAT15932/autovalores', 'maior'), 'MAT15932/autovalores/1': () => { const a = edo((_, [x, v]) => [v, -6 * x - 5 * v], [1, 0], 12).y; return a[1] / a[0]; },
  'STA15932/bayes/0': () => { const r = sorteio(); return conta(1e6, () => +(r() < 0.9 && r() < 0.95)) / 1e6; }, 'STA15932/bayes/1': () => { const n = 1e6, ruim = n * 0.02, vp = ruim * 0.99, fp = (n - ruim) * 0.05; return vp / (vp + fp); },
  'STA15932/distribuicoes/0': placa('STA15932/distribuicoes', 'nenhum'), 'STA15932/distribuicoes/1': () => (1 - 2 / 1e6) ** 1e6,
  'STA15932/normal/0': () => { const z = zero((x) => normal(x) - 0.95, 1, 3), v = conta(25, () => (0.005 / 25) ** 2); return z * sqrt(v); }, 'STA15932/normal/1': () => 100 * normal(2),
  'MAT15936/gradiente/0': () => Math.hypot(deriva((x) => x * x * 2, 1), deriva((y) => y, 2)), 'MAT15936/gradiente/1': placa('MAT15936/gradiente', 'minimo'),
  'MAT15936/multiplas/0': () => integra((x) => integra((y) => x * y, 0, 3, 200), 0, 2, 200), 'MAT15936/multiplas/1': placa('MAT15936/multiplas', 'volume'),
  'MAT15936/campos/0': () => integra((t) => (-2 * sin(t)) * (-2 * sin(t)) + (2 * cos(t)) * (2 * cos(t)), 0, 2 * PI), 'MAT15936/campos/1': () => integra((t) => 2 * PI * sin(t), 0, PI), // fluxo pela casca: F · n = 1
  'MAT15937/primeira/0': () => edo((_, [T]) => [-(T - 25) / 20], [90], 20).y[0], 'MAT15937/primeira/1': () => edo((_, [y]) => [-3 * y], [6], 1, (_, [y]) => y <= 2).t,
  'MAT15937/segunda/0': () => { const z: number[] = []; let a = 1; edo((_, [x, v]) => [v, -6 * v - 25 * x], [1, 0], 5, (t, [x]) => { if (x * a < 0) { z.push(t); a = x; } }); return PI / (z[2] - z[1]); },
  'MAT15937/segunda/1': () => { const cruza = (b: number) => { let c = false; edo((_, [x, v]) => [v, -b * v - 16 * x], [1, 0], 20, (_, [x]) => (c = x < 0), 4000); return c ? 1 : -1; }; return zero(cruza, 4, 12); },
  'MAT15937/series/0': () => { let s = 0, t = 3; while (t > 1e-12) { s += t; t /= 5; } return s; }, 'MAT15937/series/1': placa('MAT15937/series', 'dois'),
  'MAT09590/complexos/0': () => div([3, 4], [1, -2])[0], 'MAT09590/complexos/1': () => { let z: C = [1, 0.5]; for (let i = 0; i < 40; i++) { const q = mais(z, div([0, 4], z)); z = [q[0] / 2, q[1] / 2]; } return z[0]; },
  'MAT09590/analiticas/0': () => { const h = 1e-5, a = vez([1 + h, 2], [1 + h, 2]), b = vez([1, 2], [1, 2]); return Math.hypot(a[0] - b[0], a[1] - b[1]) / h; }, 'MAT09590/analiticas/1': placa('MAT09590/analiticas', 'inversa'),
  'MAT09590/residuos/0': placa('MAT09590/residuos', 'residuo'), 'MAT09590/residuos/1': () => integra((x) => 1 / (1 + x * x), -1000, 1000, 1e6),

  'ELE15923/projeto/0': placa('ELE15923/projeto', 'A'), 'ELE15923/projeto/1': () => { const dur = { peca: 5, placa: 4, soft: 8, teste: 2 }, dep: Record<string, string[]> = { peca: [], placa: ['peca'], soft: [], teste: ['placa', 'soft'] }; const fim = (k: string): number => dur[k as 'peca'] + Math.max(0, ...dep[k].map(fim)); return fim('teste'); },
  'ELE15923/grandezas/0': () => conta(3600, () => 2.5), 'ELE15923/grandezas/1': () => Number('47' + '000') * 1e-12,
  'ELE15923/profissao/0': () => { let x = 0; while (x * 0.0833 < 0.5) x += 0.001; return x; }, 'ELE15923/profissao/1': () => conta(200, () => 8) / 100,
  'ELE15929/vistas/0': placa('ELE15929/vistas', 'papel'), 'ELE15929/vistas/1': placa('ELE15929/vistas', 'real'),
  'ELE15929/perspectivas/0': () => { const n = 1 / sqrt(3); return Math.hypot(100 - 100 * n * n, 100 * n * n, 100 * n * n); }, 'ELE15929/perspectivas/1': placa('ELE15929/perspectivas', 'conica'),
  'ELE15929/pcb/0': () => trilha(1.72e-8, 0.1, 1e-3, 35e-6), 'ELE15929/pcb/1': () => zero((a) => 0.048 * 10 ** 0.44 * a ** 0.725 - 1, 1, 100),
  'QUI15926/mol/0': () => 90 / (2 * 1.008 + 15.999), 'QUI15926/mol/1': placa('QUI15926/mol', 'agua'),
  'QUI15926/gases/0': () => NA * KB * 298.15 / 101325 * 1000, 'QUI15926/gases/1': placa('QUI15926/gases', 'combustao'),
  'QUI15926/equilibrio/0': () => edo((_, [c]) => [-0.02 * c], [1], 100, (_, [c]) => c <= 0.5).t, 'QUI15926/equilibrio/1': () => zero((ph) => 10 ** -ph - 0.001, 0, 14),
  'QUI15926/eletroquimica/0': () => 212.3e3 / (2 * 96485), /* energia livre da reação, em J/mol */ 'QUI15926/eletroquimica/1': () => eletrolise(2, 3600, 63.55, 2),
  'FIS13696/cinematica/0': placa('FIS13696/cinematica', 'alcance'), 'FIS13696/cinematica/1': () => edo((_, [, v]) => [v, 9.8], [0, 0], 3, (_, [x]) => x >= 5).t,
  'FIS13696/dinamica/0': () => zero((F) => (F - 0.3 * 10 * 9.8) / 10, 0, 100), 'FIS13696/dinamica/1': () => zero((v) => 2 * (6 - v) - 1 * v, 0, 6),
  'FIS13696/rotacao/0': () => integra((r) => 0.5 * (r * 100) ** 2 * (2 / (PI * 0.01)) * 2 * PI * r, 0, 0.1), 'FIS13696/rotacao/1': () => zero((d) => 40 * d - 60, 0, 5),
  'FIS13735/oscilacoes/0': () => 1 / (4 * edo((_, [x, v]) => [v, -400 * x], [1, 0], 1, (_, [x]) => x <= 0).t), 'FIS13735/oscilacoes/1': () => 4 * edo((_, [a, w]) => [w, -9.8 * sin(a)], [0.02, 0], 2, (_, [a]) => a <= 0).t,
  'FIS13735/ondas/0': () => 1 / (2 * 0.65 / 286), 'FIS13735/ondas/1': () => { let n = 0, a = 1; for (let i = 0; i < 1e5; i++) { const y = cos(PI * 4 * (i + 0.5) / 1e5); if (y * a < 0) { n++; a = y; } } return n; }, // cada zero da envoltória é um silêncio
  'FIS13735/fluidos/0': () => integra(() => 1000 * 9.8, 0, 10), 'FIS13735/fluidos/1': placa('FIS13735/fluidos', 'saida'),
  'FIS13735/termica/0': () => conta(80, () => 2 * 4186), 'FIS13735/termica/1': () => { const qh = R * 600 * log(2), qc = R * 300 * log(2); return 100 * (qh - qc) / qh; },
  'FIS13737/medidas/0': placa('FIS13737/medidas', 'desvio'), 'FIS13737/medidas/1': placa('FIS13737/medidas', 'erro'),
  'FIS13737/propagacao/0': () => 100 * espalha((g) => (1 + 0.02 * g()) / (1 + 0.01 * g())), 'FIS13737/propagacao/1': () => 100 * espalha((g) => (1 + 0.005 * g()) / (1 + 0.01 * g()) ** 2),
  'FIS13737/graficos/0': () => zero((g) => (2 * PI * sqrt(1 / g)) ** 2 - 4.05, 5, 20), 'FIS13737/graficos/1': () => Math.log10((10 ** 3) / 1),
  'FIS14461/luz/0': () => 300 * sqrt(8.8541878e-12 * 4e-7 * PI) * 1e6, 'FIS14461/luz/1': () => 100 * cos(PI / 3) ** 2,
  'FIS14461/optica/0': placa('FIS14461/optica', 'imagem'), 'FIS14461/optica/1': () => 1000 * franja(600e-9, 0.2e-3, 2),
  'FIS14461/quantica/0': () => H * LUZ / 500e-9 / E, 'FIS14461/quantica/1': () => { const v = edo(() => [E * 100 / ME], [0], 1).y[0]; return H / (ME * sqrt(2 * v)) * 1e9; }, // v aqui é v²/2 depois de 1 m com 100 V
  'EPR15953/mercado/0': placa('EPR15953/mercado', 'preco'), 'EPR15953/mercado/1': () => -deriva((x) => log(100 - 2 * exp(x)), log(20)),
  'EPR15953/custos/0': () => { let q = 0; while (50 * q < 10000 + 30 * q) q++; return q; }, 'EPR15953/custos/1': placa('EPR15953/custos', 'quantidade'),
  'EPR15953/macro/0': () => 100 * (108 / 105) - 100, 'EPR15953/macro/1': () => [600, 150, 200, 120, -100].reduce((a, b) => a + b),
  'EPR12990/juros/0': () => { let v = 1000; for (let i = 0; i < 12; i++) v += v / 100; return v; }, 'EPR12990/juros/1': placa('EPR12990/juros', 'parcela'),
  'EPR12990/vpl/0': () => vpl(0.1, [-1000, 500, 500, 500]), 'EPR12990/vpl/1': () => 100 * zero((i) => vpl(i, [-1000, 1200]), 0, 1),
  'EPR12990/substituicao/0': () => zero((d) => { let v = 50000; for (let i = 0; i < 10; i++) v -= d; return v - 10000; }, 0, 50000), 'EPR12990/substituicao/1': () => { const divida = 12000; return divida - (divida * 11) / 12 + divida * 0.01; },
  'ELE15924/seguranca/0': () => serie(127, 1e-3, 1500).i, 'ELE15924/seguranca/1': () => zero((v) => { const { i } = serie(v, 1e-3, 100); return v * i - 0.25; }, 1, 10),
  'ELE15924/sensores/0': () => zero((t) => t * 0.01 - 0.253, 0, 100), 'ELE15924/sensores/1': () => (5 / 0.01) / 1024,
  'ELE15935/hdl/0': () => { let n = 0; for (let i = 0; i <= 0b111111; i++) n++; return n; }, 'ELE15935/hdl/1': () => (50e6 - 1).toString(2).length,
  'ELE15940/sintese/0': () => zero((c) => { const s = 3, z = 1 + 1 / (1 / 2 + s * c); return z - (s + 3) / (s + 1); }, 0.01, 5), 'ELE15940/sintese/1': () => zero((c) => 3 + 1 / (3 * c) - (9 + 4) / 3, 0.01, 5),
  'ELE15942/kernel/0': () => 100 * menor((r) => (r - 1) + (2 / r - 1), 1, 2).m, 'ELE15942/kernel/1': () => { let usado = 0, a = 0, b = 0; for (let t = 0; t < 1000; t++) { if (t % 10 === 0) a += 2; if (t % 50 === 0) b += 15; if (a) { a--; usado++; } else if (b) { b--; usado++; } } return usado / 10; },
  'ELE15942/bootloader/0': () => 0x8000 - 0x200, 'ELE15942/bootloader/1': () => 30720 * (10 / 115200),
  'ELE15943/fonte-linear/0': () => 5.6 - 0.7, 'ELE15943/fonte-linear/1': () => { const i = 1e-3, gm = i / 0.026, ro = 100 / i; return gm / (2 / ro); },
};
/** Desvio padrão de f com erros normais sorteados. */
function espalha(f: (g: () => number) => number, n = 400000) {
  const r = sorteio(), g = () => conta(12, r) - 6; let s = 0, q = 0;
  for (let i = 0; i < n; i++) { const v = f(g); s += v; q += v * v; }
  return sqrt(q / n - (s / n) ** 2);
}
/** Compila um pedaço de C++ para o Uno e devolve o inteiro que ele imprime. */
async function rodaCpp(antes: string, conta: string) {
  const u = new Uno((await firmware(`${antes}\nvoid setup() { Serial.begin(9600); Serial.println(${conta}); }\nvoid loop() {}\n`)).hex);
  let s = ''; u.aoEnviar = (b) => { s += String.fromCharCode(b); }; u.executarAte(0.3); return Number(s || NaN);
}

const isometrica = (x: number, y: number, z: number) => [(x - y) * cos(PI / 6), z - (x + y) * 0.5];

export const NIVEL_BASICO: Record<string, Record<Nivel, [Conta, Conta]>> = {
  ELE15923: {
    iniciante: [() => 0.035 / 1e-3, () => conta(8, () => 150)],
    mediano: [() => { let h = 60, s = 0; while (h > 0) { h -= 20; s++; } return s; }, () => { const c = 12 + 12 + 12 + 8; return c + c / 10; }],
    dificil: [() => (4 + 6 + 6 + 6 + 6 + 14) / 6, () => 100 * exp(50 * log(0.999))],
    desafio: [() => zero((p) => 6 * p + 9 * (1 - p) - (8 * p + 6 * (1 - p)), 0, 1), () => 400e3 / 3 * 250 / 1e6],
  },
  ELE15929: {
    iniciante: [() => zero((x) => x * 20 - 1500, 0, 1000), () => new Set(Array.from({ length: 8 }, (_, i) => [i & 1, (i >> 1) & 1, i >> 2].join())).size],
    mediano: [() => zero((k) => 5 * k - 20, 0, 100), () => Math.sqrt(30 ** 2 / 2)],
    dificil: [() => trilha(1.72e-8, 0.05, 0.3e-3, 35e-6), () => -isometrica(50, 50, 0)[1]],
    desafio: [() => { // sorteia o quadro e conta o que cai na sombra do cubo
      const v = Array.from({ length: 8 }, (_, i) => isometrica(i & 1, (i >> 1) & 1, i >> 2).map((c) => c * sqrt(2 / 3))), a = Array.from({ length: 6 }, (_, k) => v.filter((p) => Math.hypot(...p) > 0.1).sort((p, q) => Math.atan2(p[1], p[0]) - Math.atan2(q[1], q[0]))[k]);
      return abs(conta(6, (k) => a[k][0] * a[(k + 1) % 6][1] - a[(k + 1) % 6][0] * a[k][1])) / 2;
    }, () => Math.atan(1e-4 / 5) / Math.atan(1e-4 / 20)],
  },
  INF15927: {
    iniciante: [() => rodaCpp('int a = 17;', 'a / 4'), () => rodaCpp('int a = 2;', 'a + 3 * 4')],
    mediano: [() => { let n = 0; for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) n++; return n; }, () => { let n = 0; for (let x = 100; x > 0; x = (x / 2) | 0) n++; return n; }],
    dificil: [() => { let pior = 0; for (let alvo = 0; alvo < 1000; alvo++) { let a = 0, b = 999, n = 0; while (a <= b) { const m = (a + b) >> 1; n++; if (m === alvo) break; if (m < alvo) a = m + 1; else b = m - 1; } pior = Math.max(pior, n); } return pior; }, () => rodaCpp('int f(int n) { return n == 0 ? 1 : n * f(n - 1); }', 'f(6)')],
    desafio: [() => conta(100, (i) => +((i + 1) % 3 === 0 || (i + 1) % 5 === 0)), () => { let n = 0; const F = (k: number): number => { n++; return k < 2 ? k : F(k - 1) + F(k - 2); }; F(5); return n; }],
  },
  INF15933: {
    iniciante: [() => { class K { static n = {}; pega() { return K.n; } } return new Set([new K(), new K(), new K(), new K()].map((k) => k.pega())).size; }, () => rodaCpp('struct P { float x, y; float soma() { return x + y; } }; P p;', 'sizeof(p)')],
    mediano: [() => rodaCpp('struct A { int a, b; }; struct B : A { int c; }; B b;', 'sizeof(b)'), () => rodaCpp('struct K { static int n; K() { n++; } ~K() { n--; } }; int K::n = 0; K a, b, c; int f() { { K d, e; } return K::n; }', 'f()')],
    dificil: [() => { const p = [1, 2, 3]; p.pop(); p.push(4); p.pop(); return p.pop()!; }, () => rodaCpp('struct F { virtual int area() { return 0; } }; struct Q : F { int area() { return 4; } }; struct R2 : F { int area() { return 3 * 4; } }; Q q; R2 r; F* v[] = {&q, &r};', 'v[0]->area() + v[1]->area()')],
    desafio: [() => { let cap = 1, n = 0, copias = 0; for (let i = 0; i < 16; i++) { if (n === cap) { copias += n; cap *= 2; } n++; } return copias; }, () => { const t: number[] = []; let p = 0; for (const k of [10, 17, 24]) { p = k % 7; while (t[p]) p = (p + 1) % 7; t[p] = k; } return p; }],
  },
  INF15939: {
    iniciante: [() => zero((y) => (y - 10) * (6 - 2) - (30 - 10) * (3 - 2), 0, 50), () => 100 * (1 - 2.45 / 2.5)],
    mediano: [() => integra((x) => x * x, 0, 2), () => { const f = (x: number) => x ** 3 - 10; return 2 - f(2) / deriva(f, 2); }],
    dificil: [() => { const erro = (n: number) => abs(edo((_, [y]) => [-y], [1], 1, () => {}, n).y[0] - exp(-1)); return 0.016 * erro(200) / erro(100); }, () => cramer([[1, 1, 1], [2, -1, 1], [1, 2, -1]], [6, 3, 2], 2)],
    desafio: [() => { const f = (x: number) => x * x - 3; let a = 1, b = 2; for (let i = 0; i < 2; i++) [a, b] = [b, b - f(b) * (b - a) / (f(b) - f(a))]; return b; }, () => { let s = PI * PI / 6, n = 0; while (s > 0.001) { n++; s -= 1 / n ** 2; } return n; }],
  },
  MAT15925: {
    iniciante: [() => deriva((x) => x ** 4, 2), () => integra((x) => 3 * x * x, 1, 2)],
    mediano: [() => deriva((x) => exp(2 * x), 0), () => integra((x) => x - x * x, 0, 1)],
    dificil: [() => integra((x) => x * exp(-x), 0, 60), () => -deriva((t) => sqrt(25 - (3 + t) ** 2), 0)],
    desafio: [() => { const { x } = menor((r) => 2 * PI * r * r + 2 / r, 0.1, 2); return 1 / (PI * x * x) / x; }, () => (1 + 2 / 1e6) ** 1e6],
  },
  MAT15931: {
    iniciante: [() => Math.hypot(2, 3, 6), () => { const a = [1, 2, 3], b = [4, -5, 2], m = (v: number[]) => conta(3, (i) => v[i] ** 2); return (m(a.map((x, i) => x + b[i])) - m(a.map((x, i) => x - b[i]))) / 4; }],
    mediano: [() => { const [a, b, c] = [4, sqrt(10), Math.hypot(3, 3)], p = (a + b + c) / 2; return sqrt(p * (p - a) * (p - b) * (p - c)); }, () => 2 + zero((y) => 3 * 3 + y * y - 6 * 3 + 4 * y - 12, -2, 20)],
    dificil: [() => menor((t) => Math.hypot(3, 4, t), -5, 5).m, () => { const p = (t: number) => [3 * cos(2 * t), 3 * sin(2 * t)], h = 1e-4, a = p(0.3 - h), b = p(0.3), c = p(0.3 + h); return Math.hypot(a[0] - 2 * b[0] + c[0], a[1] - 2 * b[1] + c[1]) / h ** 2; }],
    desafio: [() => { let m = Infinity; for (let t = -2; t <= 2; t += 0.02) for (let s = -2; s <= 2; s += 0.02) m = Math.min(m, Math.hypot(t, s, 3)); return m; }, () => { const h = 1e-3, y = h * h; return (h * h + y * y) / (2 * y); }], // círculo por três pontos perto do vértice
  },
  MAT15932: {
    iniciante: [() => { const [a, b] = [[3, 1], [2, 4]]; return Math.hypot(...a) * Math.hypot(...b) * sin(Math.atan2(b[1], b[0]) - Math.atan2(a[1], a[0])); }, () => Array.from({ length: 2 }, () => Array(5).fill(0)).flat().length],
    mediano: [() => zero((k) => det([[2, 3], [4, k]]), 0, 20), () => Math.hypot(3, 5) * cos(Math.atan2(5, 3) + PI / 2)],
    dificil: [() => { const a = [[2, 1], [0, 3]], m = (x: number[][], y: number[][]) => x.map((l) => y[0].map((_, j) => l.reduce((s, v, k) => s + v * y[k][j], 0))); return det(m(a, m(a, a))); }, () => { const b = [[1, -1, 0, 0], [0, 1, -1, 0], [0, 0, 1, -1]]; assert.ok(b.every((v) => v.reduce((x, y) => x + y) === 0) && det([...b, [1, 1, 1, 1]]) !== 0); return b.length; }],
    desafio: [() => { let x = 0.5; for (let i = 0; i < 200; i++) x = 0.9 * x + 0.2 * (1 - x); return x; }, () => -menor((t) => -(2 * cos(t) ** 2 + 2 * cos(t) * sin(t) + 2 * sin(t) ** 2), 0, PI).m],
  },
  STA15932: {
    iniciante: [() => { let n = 0; for (let a = 1; a < 7; a++) for (let b = 1; b < 7; b++) n += +(a + b === 7); return n / 36; }, () => { const r = sorteio(); return conta(1e6, () => { const u = r(); return u < 0.5 ? 0 : u < 0.8 ? 1 : 2; }) / 1e6; }],
    mediano: [() => { let p = 0; for (let k = 1; k <= 3; k++) p += [0, 3, 3, 1][k] * 0.9 ** k * 0.1 ** (3 - k); return p; }, () => 100 * (1 - integra((t) => exp(-t / 1000) / 1000, 0, 1000))],
    dificil: [() => 100 * (1 - normal(2.5)), () => { const z = 1.96; let n = 1; while (z * 8 / sqrt(n) > 1) n++; return n; }],
    desafio: [() => { let p = 1; for (let i = 0; i < 23; i++) p *= (365 - i) / 365; return 1 - p; }, () => espalha((g) => 200 + 2 * g() + 2 * g())],
  },
  MAT15936: {
    iniciante: [() => deriva((y) => 4 * y ** 3, 1), () => integra(() => integra(() => 5, 0, 1.5, 100), 0, 2, 100)],
    mediano: [() => { let m = 0; for (let a = 0; a < 2 * PI; a += 1e-3) m = Math.max(m, deriva((s) => (3 + s * cos(a)) ** 2 + (4 + s * sin(a)) ** 2, 0)); return m; }, () => deriva((x) => x * x, 1) + deriva((y) => 1 * y, 2) + deriva((z) => 3 * z, 0)],
    dificil: [() => -menor((y) => -(8 - 2 * y) * y, 0, 4).m, () => { let s = 0; const h = 0.004; for (let x = -2; x < 2; x += h) for (let y = -2; y < 2; y += h) { const r = Math.hypot(x, y); if (r < 2) s += r * h * h; } return s; }],
    desafio: [() => integra((x) => exp(-x * x), -10, 10), () => integra((t) => { const x = 2 * t * t, y = 3 * t; return 2 * x * y * 4 * t + x * x * 3; }, 0, 1)], // outro caminho, uma parábola
  },
  MAT15937: {
    iniciante: [() => edo((_, [y]) => [2 * y], [3], 1).y[0], () => { const a = edo((_, [y, v]) => [v, -6 * y - 5 * v], [1, 0], 12).y; return a[1] / a[0]; }],
    mediano: [() => { const k = zero((q) => edo((_, [y]) => [-q * y], [1], 8, () => {}, 200).y[0] - 0.5, 0.01, 1); return edo((_, [y]) => [-k * y], [100], 20).y[0]; }, () => edo((_, [y]) => [10 - 2 * y], [0], 0.5).y[0]],
    dificil: [() => { let m = 0; edo((_, [y, v]) => [v, -4 * y], [3, 8], 4, (_, [y]) => { m = Math.max(m, y); }); return m; }, () => edo((_, [s]) => [-5 * s / 100], [20], 20).y[0]],
    desafio: [() => conta(200, (n) => (n + 1) * 0.5 ** n), () => edo((t, [y, v]) => [v, 2 * cos(t) - y], [0, 0], PI / 2).y[0]],
  },
  MAT09590: {
    iniciante: [() => sqrt(vez([5, -12], [5, 12])[0]), () => { let z: C = [1, 0]; for (let i = 0; i < 10; i++) z = vez(z, [0, 1]); return z[0]; }],
    mediano: [() => sqrt(2) ** 4 * cos(4 * PI / 4), () => Math.atan2(sqrt(3), -1) * 180 / PI],
    dificil: [() => { const u = (x: number, y: number) => x ** 3 - 3 * x * y * y; return Math.hypot(deriva((x) => u(x, 1), 1), deriva((y) => u(1, y), 1)); }, () => residuo((z) => div([z[0] + 1, z[1]], vez([z[0] - 1, z[1]], [z[0] - 3, z[1]])), [3, 0])[0]],
    desafio: [() => integra((x) => 1 / ((x * x + 1) * (x * x + 4)), -200, 200, 200000), () => { let z: C = [1, 0]; const n = 1e6, p: C = [1 - PI / 2 / n, 0]; for (let i = 0; i < n; i++) z = vez(z, p); return z[0]; }], // e^(j · jπ/2) como limite de (1 + x/n)^n
  },
  QUI15926: {
    iniciante: [() => 2 * (12.011 + 2 * 15.999), () => zero((ph) => 10 ** -ph - 1e-5, 0, 14)],
    mediano: [() => zero((m) => m / 58.5 / 0.5 - 0.2, 0, 100), () => { const V = NA * KB * 300; return NA * KB * 450 / V; }],
    dificil: [() => 1.1 - (R * 298.15 / (2 * 96485)) * log(1 / 0.01), () => zero((h) => eletrolise(10, h * 3600, 63.55, 2) - 100, 0, 50)],
    desafio: [() => zero((e) => exp(-e * 1e3 / R / 310) / exp(-e * 1e3 / R / 300) - 2, 1, 200), () => -Math.log10(zero((x) => x * x / (0.1 - x) - 1.8e-5, 0, 0.05))],
  },
  FIS13696: {
    iniciante: [() => zero((a) => edo(() => [a], [0], 9, () => {}, 10).y[0] - 27, 0, 10), () => integra(() => 50, 0, 4)],
    mediano: [() => { const n = [-sin(PI / 6), cos(PI / 6)], g = [0, -9.8], p = g[0] * n[0] + g[1] * n[1]; return Math.hypot(g[0] - p * n[0], g[1] - p * n[1]); }, () => deriva((t) => 500 * 9.8 * 2 * t, 1)],
    dificil: [() => zero((a) => 3 * (9.8 - a) - 2 * (9.8 + a), 0, 9), () => { let m = 0; for (let w = 0; w < 10; w += 0.001) if (abs(1.6 * w - 4 * 2) < abs(1.6 * m - 8)) m = w; return m; }],
    desafio: [rolando, () => { for (let v2 = 6; v2 > 0; v2 -= 0.001) { const v1 = 6 - 2 * v2; if (v1 * v1 + 2 * v2 * v2 <= 36) return v2; } return NaN; }],
  },
  FIS13735: {
    iniciante: [() => 0.5 / (1 / 340), () => 27 + 273.15],
    mediano: [() => 334000 / 2, () => zero((v) => PI * 0.01 ** 2 * v - PI * 0.02 ** 2, 0, 100)],
    dificil: [() => 10 * Math.log10(conta(10, () => 1)), () => zero((t) => 2 * (80 - t) - 3 * (t - 20), 20, 80)],
    desafio: [() => integra((v) => R * 300 / v, 1, 2), () => { const chega = (t: number) => t + (1000 - 34 * t) / 340; return 1 / (chega(1 / 900) - chega(0)); }],
  },
  FIS13737: {
    iniciante: [() => 1 / 2, () => 100 * abs(9.6 / 9.8 - 1)],
    mediano: [() => espalha((g) => 3 * g() + 4 * g()), () => 100 * deriva((e) => (1 + 0.01 * e) ** 2, 0)],
    dificil: [() => { let n = 1; while (0.2 / (n * 2) > 0.005 + 1e-12) n++; return n; }, () => 100 * espalha((g) => 10 + 0.1 * g() - 9 - 0.1 * g())],
    desafio: [() => menor((x) => ((x - 10) / 0.1) ** 2 + ((x - 10.6) / 0.2) ** 2, 9, 12).x, () => 100 * espalha((g) => (1 + 0.002 * g()) / (1 + 0.3 / 201 * g()) ** 2)],
  },
  FIS14461: {
    iniciante: [() => 1.495979e11 * 4e-7 * sqrt(PI * 8.8541878e-12 / 4e-7) / 60, () => zero((x) => (x - 2) - 2, 0, 10)],
    mediano: [() => 100 * zero((f) => 1 / f - 2, 0.1, 5), () => { let a = 0; while (1.33 * sin(a) < 1) a += 1e-5; return a * 180 / PI; }],
    dificil: [() => { const d = 2e-6; return menor((a) => abs(d * sin(a) - 600e-9), 0.01, 1).x * 180 / PI; }, () => H * LUZ / 400e-9 / E - 2.3],
    desafio: [() => { const I = (e: number) => -((1 - cos(4 * PI * 1.33 * e / 532))); return menor(I, 1, 180).x; }, () => { // energia que faz a onda zerar na outra parede
      const fim = (ev: number) => edo((_, [p, d]) => [d, -2 * ME * ev * E / (H / 2 / PI) ** 2 * 1e-18 * p], [0, 1], 1, () => {}, 500).y[0]; return zero(fim, 0.1, 1); }],
  },
  EPR15953: {
    iniciante: [() => conta(200, () => 15) - 2400, () => zero((p) => 80 + 80 * p / 100 - 100, 0, 100)],
    mediano: [() => { const q = (p: number) => 1 - 0.5 * (p - 1); return 100 * (q(1.1) - 1); }, () => ano(0.01)],
    dificil: [() => { let falta = 0; for (let k = 0; k < 120; k++) { const quer = (120 - k) / 3 > 25, tem = (30 + k + 1) / 2 <= 25; falta += +quer - +tem; } return falta; }, () => menor((q) => 100 / q + 4 + q, 1, 50).x],
    desafio: [() => { let p = 20; for (let i = 0; i < 500; i++) p += 0.05 * (100 - 2 * p - (20 + 2 * (p - 4))); return p; }, () => { let g = 10, s = 0; while (g > 1e-9) { s += g; g *= 0.8; } return s; }],
  },
  EPR12990: {
    iniciante: [() => conta(6, () => 2000 / 50), () => { let v = -6000, n = 0; while (v < 0) { v += 1500; n++; } return n; }],
    mediano: [() => zero((v) => v * 1.1 * 1.1 - 1210, 0, 2000), () => ano(0.01)],
    dificil: [() => conta(1000, (k) => 1000 / 1.08 ** (k + 1)), () => { const r = sorteio(); return conta(3e6, () => (r() < 0.6 ? 500 : -400)) / 3e6; }],
    desafio: [() => parcela(24, 0.1, 3), () => { const v = conta(100, (k) => 100 / 1.01 ** (k + 1)); let d = v; for (let i = 0; i < 50; i++) d = d * 1.01 - 100; return d; }],
  },
};
