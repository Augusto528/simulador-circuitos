// Calculadoras de eletromagnetismo: campos, circuito magnético, ondas, linhas, guias e enlaces.
import { cx, grau, modulo, polar, sobre, soma, vezes, menos, type Cx } from './complexo.ts';
import type { Ferramenta } from './ferramentas.ts';
import { curva, dec, ErroFerramenta } from './ferramentasEnergia.ts';
import type { Campo } from './pecas.ts';
import { mostrarValor } from './valor.ts';

const PI = Math.PI, n = (x: number | string) => Number(x), C0 = 299792458, MU0 = 4e-7 * PI, EPS0 = 1 / (MU0 * C0 * C0), ETA0 = MU0 * C0;
const cond = (ok: boolean, m: string) => { if (!ok) throw new ErroFerramenta(m); }, val = (x: number, u: string) => mostrarValor(x, u, 4), raiz = (z: Cx) => polar(Math.sqrt(modulo(z)), (grau(z) * PI) / 360);
const real = (x: number) => cx(x, 0), db = (x: number) => 10 * Math.log10(x);
/** Número com expoente em português, para grandezas sem prefixo usual. */
export const cient = (x: number, d = 3) => { if (!x) return '0'; const e = Math.floor(Math.log10(Math.abs(x)) + 1e-12); return e >= -2 && e <= 4 ? dec(x, Math.max(0, d - e)) : `${dec(x / 10 ** e, d)}·10^${dec(e, 0)}`; };

// ---- cargas pontuais
export interface Carga { x: number; y: number; q: number }
const K = 1 / (4 * PI * EPS0);
/** Campo (V/m) e potencial (V) no plano das cargas. */
export function campoDe(cs: Carga[], x: number, y: number) { let ex = 0, ey = 0, v = 0; for (const c of cs) { const dx = x - c.x, dy = y - c.y, r = Math.hypot(dx, dy) || 1e-9; ex += (K * c.q * dx) / r ** 3; ey += (K * c.q * dy) / r ** 3; v += (K * c.q) / r; } return { ex, ey, v }; }
function desenhoCampo(cs: Carga[], px: number, py: number) {
  const W = 640, H = 420, raioX = Math.max(0.5, ...cs.map((c) => Math.abs(c.x)), Math.abs(px)) * 1.8, raioY = Math.max(0.35, ...cs.map((c) => Math.abs(c.y)), Math.abs(py)) * 1.8, f = Math.min(W / 2 / raioX, H / 2 / raioY), X = (x: number) => W / 2 + x * f, Y = (y: number) => H / 2 - y * f;
  const linhas: string[] = [], cor = (q: number) => (q > 0 ? '#ff6b5e' : '#4aa3ff'), qm = Math.max(...cs.map((c) => Math.abs(c.q))), positivas = cs.some((c) => c.q > 0), passo = 3 / f;
  for (const c of cs.filter((k) => (positivas ? k.q > 0 : k.q < 0))) {
    const N = Math.max(4, Math.round((16 * Math.abs(c.q)) / qm));
    for (let k = 0; k < N; k++) {
      let x = c.x + (9 / f) * Math.cos((2 * PI * (k + 0.5)) / N), y = c.y + (9 / f) * Math.sin((2 * PI * (k + 0.5)) / N), d = '', s = 0; const sentido = positivas ? 1 : -1, pts: [number, number][] = [];
      for (; s < 700; s++) { const e = campoDe(cs, x, y), m = Math.hypot(e.ex, e.ey) || 1; pts.push([X(x), Y(y)]); d += `${s ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`; x += (sentido * passo * e.ex) / m; y += (sentido * passo * e.ey) / m; if (Math.abs(X(x) - W / 2) > W / 2 || Math.abs(Y(y) - H / 2) > H / 2 || cs.some((o) => o !== c && Math.hypot(x - o.x, y - o.y) * f < 9)) break; }
      linhas.push(`<path d="${d}" class="linhaCampo"/>`); const i = Math.floor(pts.length * 0.45), a = pts[i], b = pts[i + 1];
      if (b) linhas.push(`<path d="M-5-4L4 0L-5 4Z" transform="translate(${a[0].toFixed(1)} ${a[1].toFixed(1)})rotate(${((Math.atan2(sentido * (b[1] - a[1]), sentido * (b[0] - a[0])) * 180) / PI).toFixed(0)})" class="seta"/>`);
    }
  }
  // Equipotenciais por quadrados marchantes, em níveis igualmente espaçados em torno do valor típico.
  const nx = 80, ny = 52, g = Array.from({ length: ny + 1 }, (_, j) => Array.from({ length: nx + 1 }, (_, i) => campoDe(cs, ((i / nx) * W - W / 2) / f, (H / 2 - (j / ny) * H) / f).v)), ord = g.flat().map(Math.abs).sort((a, b) => a - b), base = ord[Math.floor(ord.length * 0.5)] || 1;
  let eq = '';
  for (const nivel of [-4, -2, -1, -0.5, 0, 0.5, 1, 2, 4].map((k) => k * base)) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const q = [g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]].map((v) => v - nivel), p = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], cortes: string[] = [];
    for (let k = 0; k < 4; k++) { const a = q[k], b = q[(k + 1) % 4]; if (a * b < 0) { const t = a / (a - b), r = p[k], s = p[(k + 1) % 4]; cortes.push(`${(((r[0] + t * (s[0] - r[0])) * W) / nx).toFixed(1)} ${(((r[1] + t * (s[1] - r[1])) * H) / ny).toFixed(1)}`); } }
    for (let k = 0; k + 1 < cortes.length; k += 2) eq += `M${cortes[k]}L${cortes[k + 1]}`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" class="unifilar escuro"><path d="${eq}" class="equipotencial"/>${linhas.join('')}${cs.map((c) => `<circle cx="${X(c.x)}" cy="${Y(c.y)}" r="11" fill="${cor(c.q)}"/><text x="${X(c.x)}" y="${Y(c.y) + 5}" class="sinalCarga">${c.q > 0 ? '+' : '−'}</text>`).join('')}<path d="M${X(px) - 7} ${Y(py)}h14M${X(px)} ${Y(py) - 7}v14" class="ponto"/></svg>`;
}
const CARGAS: Campo[] = [{ id: 'q', rotulo: 'Carga', padrao: 1e-9, unid: 'C' }, { id: 'x', rotulo: 'x (m)', padrao: 0 }, { id: 'y', rotulo: 'y (m)', padrao: 0 }];
const campo: Ferramenta = {
  id: 'campo', nome: 'Campo e potencial de cargas', sobre: 'Desenha as linhas de campo e as equipotenciais de cargas pontuais e dá o campo num ponto.',
  campos: [{ id: 'x', rotulo: 'Ponto: x (m)', padrao: 0 }, { id: 'y', rotulo: 'Ponto: y (m)', padrao: 0.3 }, { id: 'er', rotulo: 'Permissividade relativa do meio', padrao: 1, min: 1 }],
  tabelas: [{ id: 'cargas', nome: 'Cargas', colunas: CARGAS, padrao: [{ q: 2e-9, x: -0.3, y: 0 }, { q: -2e-9, x: 0.3, y: 0 }] }],
  calcular: (v, t) => {
    const cs = t.cargas.map((c) => ({ q: n(c.q) / n(v.er), x: n(c.x), y: n(c.y) })).filter((c) => c.q); cond(cs.length > 0 && cs.length <= 12, 'Ponha de 1 a 12 cargas diferentes de zero.');
    cond(cs.every((c, i) => cs.every((d, j) => i === j || Math.hypot(c.x - d.x, c.y - d.y) > 1e-6)), 'Há duas cargas no mesmo lugar.'); cond(cs.every((c) => Math.hypot(c.x - n(v.x), c.y - n(v.y)) > 1e-6), 'O ponto está em cima de uma carga: ali o campo é infinito.');
    const e = campoDe(cs, n(v.x), n(v.y)), m = Math.hypot(e.ex, e.ey); let U = 0; cs.forEach((a, i) => cs.forEach((b, j) => { if (j > i) U += (K * a.q * b.q * n(v.er)) / Math.hypot(a.x - b.x, a.y - b.y); }));
    return { desenho: desenhoCampo(cs, n(v.x), n(v.y)), numeros: [['Campo no ponto', `${cient(m)} V/m`], ['Direção', m > 1e-9 ? `${dec((Math.atan2(e.ey, e.ex) * 180) / PI, 1)}°` : 'campo nulo'], ['Potencial no ponto', val(e.v, 'V')], ['Componentes', `${cient(e.ex)} e ${cient(e.ey)} V/m`], ['Energia do conjunto', val(U, 'J')]],
      tabelas: [{ titulo: 'Força em cada carga', cabeca: ['Carga', 'Força', 'Direção'], linhas: cs.map((c, i) => { const o = campoDe(cs.filter((_, j) => j !== i), c.x, c.y), Q = c.q * n(v.er); return [String(i + 1), val(Math.abs(Q) * Math.hypot(o.ex, o.ey), 'N'), cs.length > 1 ? `${dec((Math.atan2(Q * o.ey, Q * o.ex) * 180) / PI, 1)}°` : '–']; }) }],
      notas: ['Linhas claras: campo. Linhas tracejadas: equipotenciais. O campo é o de cargas no espaço, visto no plano que passa por elas. Escreva 2n para 2 nanocoulombs.'] };
  },
};

// ---- Laplace por diferenças finitas
export function laplace(cima: number, baixo: number, esq: number, dir: number, N = 40) {
  const V = Array.from({ length: N + 1 }, (_, j) => Array.from({ length: N + 1 }, (_, i) => (j === 0 ? cima : j === N ? baixo : i === 0 ? esq : i === N ? dir : (cima + baixo + esq + dir) / 4))), w = 2 / (1 + Math.sin(PI / N)); let voltas = 0;
  for (; voltas < 2000; voltas++) { let m = 0; for (let j = 1; j < N; j++) for (let i = 1; i < N; i++) { const d = (V[j - 1][i] + V[j + 1][i] + V[j][i - 1] + V[j][i + 1]) / 4 - V[j][i]; V[j][i] += w * d; m = Math.max(m, Math.abs(d)); } if (m < 1e-9 * (Math.abs(cima) + Math.abs(baixo) + Math.abs(esq) + Math.abs(dir) + 1e-12)) break; }
  return { V, voltas: voltas + 1 };
}
const numerico: Ferramenta = {
  id: 'laplace', nome: 'Método numérico: potencial numa caixa', sobre: 'Resolve a equação de Laplace por diferenças finitas dentro de um quadrado com os quatro lados em potenciais dados.',
  campos: [['cima', 'Lado de cima', 100], ['baixo', 'Lado de baixo', 0], ['esq', 'Lado esquerdo', 0], ['dir', 'Lado direito', 0]].map(([id, rotulo, padrao]) => ({ id: id as string, rotulo: rotulo as string, padrao, unid: 'V' })).concat([{ id: 'x', rotulo: 'Ponto: x (0 a 1)', padrao: 0.5, min: 0, max: 1 } as never, { id: 'y', rotulo: 'Ponto: y (0 a 1)', padrao: 0.75, min: 0, max: 1 } as never]) as Campo[],
  calcular: (v) => {
    const N = 40, { V, voltas } = laplace(n(v.cima), n(v.baixo), n(v.esq), n(v.dir), N), l = [n(v.cima), n(v.baixo), n(v.esq), n(v.dir)], lo = Math.min(...l), hi = Math.max(...l), i = Math.round(n(v.x) * N), j = Math.round((1 - n(v.y)) * N), c = 10;
    const cor = (x: number) => { const k = hi > lo ? (x - lo) / (hi - lo) : 0.5; return `hsl(${(230 - 200 * k).toFixed(0)} 85% ${(24 + 40 * k).toFixed(0)}%)`; };
    return { desenho: `<svg viewBox="-120 0 640 ${N * c}" class="unifilar">${V.slice(0, N).map((r, y) => r.slice(0, N).map((_, x) => `<rect x="${x * c}" y="${y * c}" width="${c + 0.5}" height="${c + 0.5}" fill="${cor((V[y][x] + V[y][x + 1] + V[y + 1][x] + V[y + 1][x + 1]) / 4)}"/>`).join('')).join('')}<circle cx="${i * c}" cy="${j * c}" r="6" class="lampada"/></svg>`,
      numeros: [['Potencial no ponto', val(V[j][i], 'V')], ['Potencial no centro', val(V[N / 2][N / 2], 'V')], ['Média dos lados', val((l[0] + l[1] + l[2] + l[3]) / 4, 'V')], ['Voltas até convergir', String(voltas)]],
      graficos: [{ x: 'de y', y: 'V', series: [{ nome: 'No meio', pts: V.map((r, k): [number, number] => [1 - k / N, r[N / 2]]).reverse() }] }], notas: [`Malha de ${N} por ${N}. Cada ponto vale a média dos quatro vizinhos, repetida com sobre-relaxação até parar de mudar. O gráfico corta a caixa de baixo para cima, no meio.`] };
  },
};

// ---- campo magnético de correntes
/** B no eixo de uma bobina de raio a e comprimento L, a z do centro. */
export const eixoBobina = (N: number, I: number, a: number, L: number, z: number) => (L > 0 ? ((MU0 * N * I) / (2 * L)) * ((z + L / 2) / Math.hypot(a, z + L / 2) - (z - L / 2) / Math.hypot(a, z - L / 2)) : (MU0 * N * I * a * a) / (2 * Math.hypot(a, z) ** 3));
const fonteB: Ferramenta = {
  id: 'bobina', nome: 'Campo magnético de correntes', sobre: 'Fio reto, espira, solenoide e bobinas de Helmholtz: campo num ponto e ao longo do eixo.',
  campos: [{ id: 'tipo', rotulo: 'Fonte', padrao: 'sol', opcoes: [['fio', 'Fio reto e longo'], ['espira', 'Espira ou bobina curta'], ['sol', 'Solenoide'], ['helm', 'Par de Helmholtz']] }, { id: 'i', rotulo: 'Corrente', padrao: 1, unid: 'A' }, { id: 'n', rotulo: 'Espiras (em cada bobina)', padrao: 500, min: 1, se: (v) => v.tipo !== 'fio' }, { id: 'a', rotulo: 'Raio', padrao: 0.02, unid: 'm', min: 1e-6, se: (v) => v.tipo !== 'fio' }, { id: 'l', rotulo: 'Comprimento', padrao: 0.2, unid: 'm', min: 1e-6, se: (v) => v.tipo === 'sol' }, { id: 'z', rotulo: 'Distância ao centro ou ao fio', padrao: 0.05, unid: 'm', min: 0 }],
  calcular: (v) => {
    const I = n(v.i), a = n(v.a), N = n(v.n), L = n(v.l), z = n(v.z), f = (x: number) => (v.tipo === 'fio' ? (MU0 * I) / (2 * PI * x) : v.tipo === 'helm' ? eixoBobina(N, I, a, 0, x - a / 2) + eixoBobina(N, I, a, 0, x + a / 2) : eixoBobina(N, I, a, v.tipo === 'sol' ? L : 0, x));
    cond(v.tipo !== 'fio' || z > 0, 'Dê uma distância maior que zero.'); const m = v.tipo === 'fio' ? 4 * z : v.tipo === 'sol' ? Math.max(L, 1.2 * z) : Math.max(3 * a, 1.2 * z), esc = Math.max(...curva((x) => Math.abs(f(x)), v.tipo === 'fio' ? z / 4 : -m, m).map((p) => p[1])), [k, u] = esc < 1e-4 ? [1e6, 'µT'] : [1e3, 'mT'];
    return { numeros: [['Campo no ponto', val(f(z), 'T')], ...(v.tipo !== 'fio' ? [['Campo no centro', val(f(0), 'T')] as [string, string]] : []), ...(v.tipo === 'sol' ? [['Solenoide infinito', val((MU0 * N * I) / L, 'T')], ['Indutância, se comprido', val((MU0 * N * N * PI * a * a) / L, 'H')]] as [string, string][] : [])],
      graficos: [{ x: 'm', y: u, series: [{ nome: 'B', pts: curva((x) => f(x) * k, v.tipo === 'fio' ? z / 4 : -m, m) }], marcas: [{ x: z, y: f(z) * k, texto: val(f(z), 'T') }] }], notas: ['No ar ou no vácuo. Nas bobinas o ponto fica no eixo. O campo da Terra vale de 25 a 65 µT, para comparar.'] };
  },
};
const nucleo: Ferramenta = {
  id: 'nucleo', nome: 'Circuito magnético com entreferro', sobre: 'Relutâncias, fluxo, campo, indutância, energia e força de um núcleo com bobina.',
  campos: [{ id: 'n', rotulo: 'Espiras', padrao: 500, min: 1 }, { id: 'i', rotulo: 'Corrente', padrao: 1, unid: 'A' }, { id: 'a', rotulo: 'Área do núcleo (cm²)', padrao: 4, min: 1e-6 }, { id: 'l', rotulo: 'Caminho no ferro (cm)', padrao: 30, min: 0 }, { id: 'mr', rotulo: 'Permeabilidade relativa', padrao: 2000, min: 1 }, { id: 'g', rotulo: 'Entreferro total (mm)', padrao: 1, min: 0 }],
  calcular: (v) => {
    const A = n(v.a) * 1e-4, Rf = (n(v.l) * 1e-2) / (n(v.mr) * MU0 * A), Rg = (n(v.g) * 1e-3) / (MU0 * A), F = n(v.n) * n(v.i); cond(Rf + Rg > 0, 'O caminho magnético tem comprimento zero.');
    const phi = F / (Rf + Rg), B = phi / A, L = n(v.n) ** 2 / (Rf + Rg);
    return { numeros: [['Fluxo', val(phi, 'Wb')], ['Campo B', `${val(B, 'T')}${Math.abs(B) > 1.6 ? ' (o ferro satura antes)' : ''}`], ['Indutância', val(L, 'H')], ['Energia', val((L * n(v.i) ** 2) / 2, 'J')], ['Força em cada face', val((B * B * A) / (2 * MU0), 'N')], ['Relutância do ferro', `${cient(Rf)} A/Wb`], ['Relutância do ar', `${cient(Rg)} A/Wb`], ['Parte do entreferro', `${dec((100 * Rg) / (Rf + Rg), 1)} %`]], notas: ['Sem espraiamento no entreferro, sem dispersão e com permeabilidade constante.'] };
  },
};

// ---- ondas planas
export function meio(er: number, mr: number, s: number, f: number) { const w = 2 * PI * f, g = raiz(vezes(cx(0, w * mr * MU0), cx(s, w * er * EPS0))), eta = sobre(cx(0, w * mr * MU0), g); return { a: g.re, b: g.im, eta, tan: s / (w * er * EPS0) }; }
const MEIOS: Record<string, [number, number]> = { ar: [1, 0], seco: [4, 1e-4], umido: [15, 0.01], doce: [80, 0.01], mar: [80, 4], cobre: [1, 5.8e7], fr4: [4.4, 0] };
const onda: Ferramenta = {
  id: 'onda', nome: 'Onda plana num meio', sobre: 'Atenuação, comprimento de onda, velocidade, impedância e profundidade de penetração.',
  campos: [{ id: 'meio', rotulo: 'Meio', padrao: 'mar', opcoes: [['ar', 'Ar'], ['seco', 'Solo seco'], ['umido', 'Solo úmido'], ['doce', 'Água doce'], ['mar', 'Água do mar'], ['cobre', 'Cobre'], ['fr4', 'Placa FR-4, sem perdas'], ['outro', 'Outro']] }, { id: 'er', rotulo: 'Permissividade relativa', padrao: 2.2, min: 1, se: (v) => v.meio === 'outro' }, { id: 'mr', rotulo: 'Permeabilidade relativa', padrao: 1, min: 0.1, se: (v) => v.meio === 'outro' }, { id: 's', rotulo: 'Condutividade (S/m)', padrao: 0, min: 0, se: (v) => v.meio === 'outro' }, { id: 'f', rotulo: 'Frequência', padrao: 1e6, unid: 'Hz', min: 1e-3 }],
  calcular: (v) => {
    const outro = v.meio === 'outro', [er, s] = outro ? [n(v.er), n(v.s)] : MEIOS[String(v.meio)], m = meio(er, outro ? n(v.mr) : 1, s, n(v.f)), w = 2 * PI * n(v.f), lam = (2 * PI) / m.b, d = 1 / m.a, fim = Number.isFinite(d) && d < 5 * lam ? 4 * d : 3 * lam;
    return { numeros: [['Comprimento de onda', val(lam, 'm')], ['Velocidade de fase', `${cient(w / m.b)} m/s`], ['Impedância do meio', `${dec(modulo(m.eta), modulo(m.eta) < 1 ? 5 : 2)} Ω ∠ ${dec(grau(m.eta), 1)}°`], ['Profundidade de penetração', s ? val(d, 'm') : 'sem perdas'], ['Atenuação', `${cient(8.685889638 * m.a)} dB/m`], ['Tangente de perdas', `${cient(m.tan)}${m.tan > 100 ? ', bom condutor' : m.tan < 0.01 ? ', bom dielétrico' : ''}`]],
      graficos: [{ x: 'm', y: '', series: [{ nome: 'E', pts: curva((x) => Math.exp(-m.a * x) * Math.cos(m.b * x), 0, fim, 400) }, { nome: 'Envoltória', pts: curva((x) => Math.exp(-m.a * x), 0, fim) }] }], notas: ['Permissividades e condutividades típicas de livro: variam com umidade, sal, temperatura e frequência.'] };
  },
};
/** Reflexão numa fronteira sem perdas; ângulos em graus. A paralela segue o campo elétrico no plano de incidência. */
export function fresnel(e1: number, e2: number, ang: number) {
  const n1 = Math.sqrt(e1), n2 = Math.sqrt(e2), c1 = Math.cos((ang * PI) / 180), st = (n1 / n2) * Math.sin((ang * PI) / 180), c2 = raiz(real(1 - st * st)), A = real(n1 * c1), B = vezes(real(n2), c2), C = real(n2 * c1), D = vezes(real(n1), c2);
  return { perp: sobre(menos(A, B), soma(A, B)), par: sobre(menos(D, C), soma(D, C)), trans: st <= 1 ? (Math.asin(st) * 180) / PI : null };
}
const fronteira: Ferramenta = {
  id: 'fronteira', nome: 'Reflexão e refração', sobre: 'Coeficientes de reflexão nas duas polarizações, ângulo de Brewster e ângulo crítico.',
  campos: [{ id: 'e1', rotulo: 'Permissividade do meio 1', padrao: 1, min: 1 }, { id: 'e2', rotulo: 'Permissividade do meio 2', padrao: 2.25, min: 1 }, { id: 'ang', rotulo: 'Ângulo de incidência (graus)', padrao: 45, min: 0, max: 89.99 }],
  calcular: (v) => {
    const e1 = n(v.e1), e2 = n(v.e2), r = fresnel(e1, e2, n(v.ang)), p = (z: Cx) => `${dec(modulo(z), 4)}, reflete ${dec(100 * modulo(z) ** 2, 2)} %`, f = (k: 'perp' | 'par') => curva((a) => modulo(fresnel(e1, e2, a)[k]), 0, 89.9);
    return { numeros: [['Ângulo transmitido', r.trans === null ? 'reflexão total' : `${dec(r.trans, 2)}°`], ['Ângulo de Brewster', `${dec((Math.atan(Math.sqrt(e2 / e1)) * 180) / PI, 2)}°`], ['Ângulo crítico', e1 > e2 ? `${dec((Math.asin(Math.sqrt(e2 / e1)) * 180) / PI, 2)}°` : 'não há'], ['|Γ| perpendicular', p(r.perp)], ['|Γ| paralela', p(r.par)], ['Incidência normal', p(fresnel(e1, e2, 0).perp)]],
      graficos: [{ x: '°', y: '', series: [{ nome: 'Perpendicular', pts: f('perp') }, { nome: 'Paralela', pts: f('par') }], marcas: [{ x: n(v.ang), y: modulo(r.perp), texto: dec(modulo(r.perp), 3) }] }], notas: ['Meios sem perdas e sem magnetismo. Perpendicular e paralela dizem a direção do campo elétrico em relação ao plano de incidência.'] };
  },
};

// ---- linha de transmissão
const gama = (z: Cx) => sobre(menos(z, real(1)), soma(z, real(1))), deGama = (g: Cx) => sobre(soma(real(1), g), menos(real(1), g));
/** Impedância vista a l comprimentos de onda da carga, em z normalizado. */
export const entradaLinha = (zl: Cx, l: number) => deGama(vezes(gama(zl), polar(1, -4 * PI * l)));
function smith(pontos: { g: Cx; nome: string }[], raio: number) {
  const R = 190, X = 320, Y = 200, P = (g: Cx) => [X + R * g.re, Y - R * g.im], circ = (r: number) => `<circle cx="${X + (R * r) / (1 + r)}" cy="${Y}" r="${R / (1 + r)}" class="malha"/>`;
  const arco = (x: number) => { const p = curva(() => 0, 0, 1, 40).map(([k]) => { const r = k >= 0.999 ? 1e6 : (k / (1 - k)) ** 1.5, [a, b] = P(gama(cx(r, x))); return `${a.toFixed(1)} ${b.toFixed(1)}`; }); return `<path d="M${p.join('L')}" class="malha"/>`; };
  return `<svg viewBox="0 0 640 400" class="unifilar escuro">${[0, 0.2, 0.5, 1, 2, 5].map(circ).join('')}${[0.2, 0.5, 1, 2, 5].map((x) => arco(x) + arco(-x)).join('')}<path d="M${X - R} ${Y}h${2 * R}" class="malha"/>${[0.2, 0.5, 1, 2, 5].map((r) => `<text x="${X + (R * (r - 1)) / (r + 1)}" y="${Y - 4}" class="nota">${dec(r, r % 1 ? 1 : 0)}</text>`).join('')}<circle cx="${X}" cy="${Y}" r="${R * raio}" class="swr"/>${pontos.map(({ g, nome }) => { const [a, b] = P(g); return `<circle cx="${a}" cy="${b}" r="6" class="lampada"/><text x="${a}" y="${b - 12}">${nome}</text>`; }).join('')}</svg>`;
}
const linhaTx: Ferramenta = {
  id: 'smith', nome: 'Linha de transmissão e carta de Smith', sobre: 'Reflexão, onda estacionária, impedância de entrada e casamento por quarto de onda ou por toco.',
  campos: [{ id: 'z0', rotulo: 'Impedância da linha', padrao: 50, unid: 'Ω', min: 0.01 }, { id: 'r', rotulo: 'Resistência da carga', padrao: 100, unid: 'Ω', min: 0 }, { id: 'x', rotulo: 'Reatância da carga (Ω)', padrao: 50 }, { id: 'f', rotulo: 'Frequência', padrao: 1e8, unid: 'Hz', min: 1 }, { id: 'vf', rotulo: 'Fator de velocidade', padrao: 0.66, min: 0.01, max: 1 }, { id: 'l', rotulo: 'Comprimento', padrao: 0.5, unid: 'm', min: 0 }],
  calcular: (v) => {
    const Z0 = n(v.z0), zl = cx(n(v.r) / Z0, n(v.x) / Z0), g = gama(zl), m = modulo(g), lam = (C0 * n(v.vf)) / n(v.f), l = n(v.l) / lam, zi = entradaLinha(zl, l), swr = m < 1 - 1e-9 ? (1 + m) / (1 - m) : Infinity, th = (grau(g) * PI) / 180;
    const ret = (z: Cx) => `${dec(z.re * Z0, 2)} ${z.im < 0 ? '−' : '+'} j${dec(Math.abs(z.im * Z0), 2)} Ω`, tocos: string[][] = [];
    // Toco em curto, em paralelo: a condutância normalizada vale 1 em dois pontos da linha a cada meia onda.
    if (m > 1e-6 && m < 1 - 1e-9) for (const s of [1, -1]) { const fi = s * Math.acos(-m), d = ((((th - fi) / (4 * PI)) % 0.5) + 0.5) % 0.5, y = sobre(real(1), entradaLinha(zl, d)), t = (((Math.atan(1 / y.im) / (2 * PI)) % 0.5) + 0.5) % 0.5; tocos.push([`${dec(d, 4)} λ (${val(d * lam, 'm')})`, `${dec(t, 4)} λ (${val(t * lam, 'm')})`]); }
    const lv = (((th / (4 * PI)) % 0.5) + 0.5) % 0.5;
    return { desenho: smith([{ g, nome: 'carga' }, { g: gama(zi), nome: 'entrada' }], m), numeros: [['Coeficiente de reflexão', `${dec(m, 4)} ∠ ${dec(m ? grau(g) : 0, 1)}°`], ['Onda estacionária (ROE)', Number.isFinite(swr) ? dec(swr, 3) : 'infinita'], ['Perda de retorno', m > 1e-9 ? `${dec(-20 * Math.log10(m), 2)} dB` : 'sem reflexão'], ['Potência entregue', `${dec(100 * (1 - m * m), 2)} %`], ['Comprimento de onda na linha', val(lam, 'm')], ['Comprimento elétrico', `${dec(l, 4)} λ`], ['Impedância na entrada', modulo(zi) < 1e6 ? ret(zi) : 'circuito aberto'], ...(m > 1e-6 && m < 1 - 1e-9 ? [['Quarto de onda para casar', `${dec(Z0 * Math.sqrt(swr), 2)} Ω, a ${val(lv * lam, 'm')} da carga`] as [string, string]] : [])],
      tabelas: tocos.length ? [{ titulo: 'Casamento com um toco em curto, em paralelo', cabeca: ['Da carga ao toco', 'Comprimento do toco'], linhas: tocos }] : [],
      graficos: [{ x: 'λ', y: '', series: [{ nome: 'Tensão', pts: curva((d) => modulo(soma(real(1), vezes(g, polar(1, -4 * PI * d)))), 0, 1) }, { nome: 'Corrente · Z0', pts: curva((d) => modulo(menos(real(1), vezes(g, polar(1, -4 * PI * d)))), 0, 1) }] }], notas: ['O gráfico mostra tensão e corrente ao longo da linha, da carga para a fonte, em relação à onda que vai.', 'Linha sem perdas.'] };
  },
};
/** Tensões no início e no fim de uma linha ideal depois de um degrau, pelas reflexões sucessivas; t em trânsitos. */
export function degrauLinha(E: number, Rs: number, Z0: number, RL: number, ate: number) {
  const gs = (Rs - Z0) / (Rs + Z0), gl = (RL - Z0) / (RL + Z0), ini: [number, number][] = [[0, 0]], fim: [number, number][] = [[0, 0]]; let onda = (E * Z0) / (Z0 + Rs), vi = onda, vf = 0; ini.push([0, vi]);
  for (let k = 1; k <= ate; k++) { if (k % 2) { fim.push([k, vf]); vf += onda * (1 + gl); onda *= gl; fim.push([k, vf]); } else { ini.push([k, vi]); vi += onda * (1 + gs); onda *= gs; ini.push([k, vi]); } }
  ini.push([ate + 1, vi]); fim.push([ate + 1, vf]); return { ini, fim, gs, gl };
}
const eco: Ferramenta = {
  id: 'eco', nome: 'Degrau numa linha: reflexões', sobre: 'Tensão nas duas pontas de um cabo longo quando a fonte liga, com as reflexões que vão e voltam.',
  campos: [{ id: 'e', rotulo: 'Degrau', padrao: 5, unid: 'V' }, { id: 'rs', rotulo: 'Resistência da fonte', padrao: 20, unid: 'Ω', min: 0 }, { id: 'z0', rotulo: 'Impedância da linha', padrao: 50, unid: 'Ω', min: 0.01 }, { id: 'rl', rotulo: 'Carga', padrao: 1e6, unid: 'Ω', min: 0 }, { id: 'l', rotulo: 'Comprimento', padrao: 10, unid: 'm', min: 1e-6 }, { id: 'vf', rotulo: 'Fator de velocidade', padrao: 0.66, min: 0.01, max: 1 }],
  calcular: (v) => {
    const td = n(v.l) / (C0 * n(v.vf)), d = degrauLinha(n(v.e), n(v.rs), n(v.z0), n(v.rl), 15), ns = (p: [number, number][]) => p.map(([t, y]): [number, number] => [t * td * 1e9, y]);
    return { numeros: [['Tempo de ida', val(td, 's')], ['Primeira onda', val((n(v.e) * n(v.z0)) / (n(v.z0) + n(v.rs)), 'V')], ['Reflexão na carga', dec(d.gl, 4)], ['Reflexão na fonte', dec(d.gs, 4)], ['Valor final', val((n(v.e) * n(v.rl)) / (n(v.rl) + n(v.rs)), 'V')], ['Pico na carga', val(Math.max(...d.fim.map((p) => p[1])), 'V')]],
      graficos: [{ x: 'ns', y: 'V', series: [{ nome: 'Início', pts: ns(d.ini) }, { nome: 'Fim', pts: ns(d.fim) }] }], notas: ['Linha sem perdas e cargas resistivas. Para acabar com as reflexões, iguale a carga ou a fonte à impedância da linha.'] };
  },
};

// ---- guia, fibra e enlace
const guia: Ferramenta = {
  id: 'guia', nome: 'Guia de onda retangular', sobre: 'Modos que passam, frequências de corte, comprimento de onda e impedância no guia.',
  campos: [{ id: 'a', rotulo: 'Lado maior (mm)', padrao: 22.86, min: 0.001 }, { id: 'b', rotulo: 'Lado menor (mm)', padrao: 10.16, min: 0.001 }, { id: 'er', rotulo: 'Permissividade relativa', padrao: 1, min: 1 }, { id: 'f', rotulo: 'Frequência', padrao: 1e10, unid: 'Hz', min: 1 }],
  calcular: (v) => {
    const c = C0 / Math.sqrt(n(v.er)), a = n(v.a) / 1e3, b = n(v.b) / 1e3, f = n(v.f), modos: [string, number][] = []; for (let m = 0; m <= 4; m++) for (let k = 0; k <= 4; k++) if (m + k) modos.push([`${m && k ? 'TE e TM' : 'TE'} ${m}${k}`, (c / 2) * Math.hypot(m / a, k / b)]);
    modos.sort((x, y) => x[1] - y[1]); const fc = modos[0][1], q = f > fc ? Math.sqrt(1 - (fc / f) ** 2) : 0;
    return { numeros: [['Primeiro modo', `${modos[0][0]}, corte em ${val(fc, 'Hz')}`], ['Só um modo até', val(modos.find((m) => m[1] > fc * 1.0001)![1], 'Hz')], ...(q ? [['Comprimento de onda no guia', val(c / f / q, 'm')], ['Velocidade de fase', `${cient(c / q)} m/s`], ['Velocidade de grupo', `${cient(c * q)} m/s`], ['Impedância TE', val(ETA0 / Math.sqrt(n(v.er)) / q, 'Ω')]] : [['Nessa frequência', 'nada passa: abaixo do corte']]) as [string, string][]],
      tabelas: [{ titulo: 'Modos', cabeca: ['Modo', 'Corte', 'Passa?'], linhas: modos.slice(0, 10).map(([m, x]) => [m, val(x, 'Hz'), f > x ? 'Sim' : 'Não']) }] };
  },
};
const fibra: Ferramenta = {
  id: 'fibra', nome: 'Enlace de fibra óptica', sobre: 'Abertura numérica, modos, orçamento de potência e limite de taxa pela dispersão.',
  campos: [{ id: 'n1', rotulo: 'Índice do núcleo', padrao: 1.468, min: 1 }, { id: 'n2', rotulo: 'Índice da casca', padrao: 1.463, min: 1 }, { id: 'a', rotulo: 'Raio do núcleo (µm)', padrao: 4.1, min: 0.01 }, { id: 'lam', rotulo: 'Comprimento de onda (nm)', padrao: 1550, min: 100 }, { id: 'l', rotulo: 'Distância (km)', padrao: 60, min: 0.001 }, { id: 'at', rotulo: 'Atenuação (dB/km)', padrao: 0.2, min: 0 }, { id: 'pt', rotulo: 'Potência do laser (dBm)', padrao: 0 }, { id: 'pr', rotulo: 'Sensibilidade do receptor (dBm)', padrao: -28 }, { id: 'con', rotulo: 'Conectores e emendas (dB)', padrao: 3, min: 0 }, { id: 'd', rotulo: 'Dispersão (ps/nm·km)', padrao: 17, min: 0 }, { id: 'dl', rotulo: 'Largura do laser (nm)', padrao: 0.1, min: 0 }],
  calcular: (v) => {
    cond(n(v.n1) > n(v.n2), 'O índice do núcleo tem de ser maior que o da casca.'); const na = Math.sqrt(n(v.n1) ** 2 - n(v.n2) ** 2), V = (2 * PI * n(v.a) * 1e3 * na) / n(v.lam), rx = n(v.pt) - n(v.at) * n(v.l) - n(v.con), folga = rx - n(v.pr), dt = n(v.d) * n(v.dl) * n(v.l);
    return { numeros: [['Abertura numérica', dec(na, 4)], ['Ângulo de aceitação', na < 1 ? `${dec((Math.asin(na) * 180) / PI, 2)}°` : '90°'], ['Número V', dec(V, 3)], ['Modos', V < 2.405 ? 'um: monomodo' : `perto de ${dec((V * V) / 2, 0)}`], ['Potência recebida', `${dec(rx, 2)} dBm`], ['Folga', `${dec(folga, 2)} dB${folga < 0 ? ': não chega' : ''}`], ['Alcance pela potência', n(v.at) ? `${dec((n(v.pt) - n(v.pr) - n(v.con)) / n(v.at), 1)} km` : 'sem limite'], ['Alargamento do pulso', `${dec(dt, 1)} ps`], ['Taxa pela dispersão', dt ? `${dec(250 / dt, 2)} Gbit/s` : 'sem limite']], notas: ['A taxa usa a regra de que o alargamento não passe de um quarto do bit. Fibra de índice degrau.'] };
  },
};
const enlace: Ferramenta = {
  id: 'enlace', nome: 'Enlace de rádio', sobre: 'Equação de Friis, zona de Fresnel, ruído, relação sinal-ruído e capacidade de Shannon.',
  campos: [{ id: 'pt', rotulo: 'Potência transmitida', padrao: 0.1, unid: 'W', min: 1e-12 }, { id: 'gt', rotulo: 'Ganho da antena transmissora (dBi)', padrao: 15 }, { id: 'gr', rotulo: 'Ganho da antena receptora (dBi)', padrao: 15 }, { id: 'f', rotulo: 'Frequência', padrao: 5.8e9, unid: 'Hz', min: 1 }, { id: 'd', rotulo: 'Distância (km)', padrao: 10, min: 1e-6 }, { id: 'per', rotulo: 'Outras perdas (dB)', padrao: 2 }, { id: 'b', rotulo: 'Banda', padrao: 2e7, unid: 'Hz', min: 1 }, { id: 'nf', rotulo: 'Figura de ruído (dB)', padrao: 5, min: 0 }, { id: 's', rotulo: 'Sensibilidade (dBm)', padrao: -75 }],
  calcular: (v) => {
    const lam = C0 / n(v.f), d = n(v.d) * 1e3, pt = db(n(v.pt) * 1e3), fs = 20 * Math.log10((4 * PI * d) / lam), pr = pt + n(v.gt) + n(v.gr) - fs - n(v.per), nn = db(1.380649e-23 * 290 * n(v.b) * 1e3) + n(v.nf), snr = pr - nn, eirp = n(v.pt) * 10 ** (n(v.gt) / 10);
    return { numeros: [['Perda no espaço livre', `${dec(fs, 2)} dB`], ['Potência recebida', `${dec(pr, 2)} dBm`], ['Folga', `${dec(pr - n(v.s), 2)} dB`], ['EIRP', `${dec(pt + n(v.gt), 2)} dBm`], ['Ruído no receptor', `${dec(nn, 2)} dBm`], ['Relação sinal-ruído', `${dec(snr, 2)} dB`], ['Capacidade de Shannon', `${dec((n(v.b) * Math.log2(1 + 10 ** (snr / 10))) / 1e6, 1)} Mbit/s`], ['Raio de Fresnel no meio', `${dec(Math.sqrt(lam * d) / 2, 2)} m`], ['Densidade a 1 metro', `${cient(eirp / (4 * PI))} W/m²`]],
      graficos: [{ x: 'km', y: 'dBm', series: [{ nome: 'Recebida', pts: curva((x) => pr - 20 * Math.log10((x * 1e3) / d), n(v.d) / 20, n(v.d) * 2) }], marcas: [{ x: n(v.d), y: pr, texto: `${dec(pr, 1)} dBm` }] }], notas: ['Espaço livre, sem chuva, reflexões nem obstáculos. Deixe livre pelo menos 60 % do raio de Fresnel. A densidade perto da antena só vale no campo distante.'] };
  },
};

export const ONDAS: Ferramenta[] = [campo, numerico, fonteB, nucleo, onda, fronteira, linhaTx, eco, guia, fibra, enlace];
