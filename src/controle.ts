// Controle realimentado: malha fechada, Routh, lugar das raízes, Nyquist, margens, sintonia do PID, versão digital e realimentação de estados.
import { cx, menos, modulo, type Cx } from './analise.ts';
import { monta, type P } from './exemplos.ts';
import { escala125 } from './grafico.ts';
import { avaliar, derivar, ErroPolinomio, fatorar, horizonte, limpo, mais, mult, raizes, resposta, valer, type Pol, type Racional } from './polinomio.ts';
import type { Projeto } from './projeto.ts';

export class ErroControle extends ErroPolinomio {}
export interface Pid { kp: number; ki: number; kd: number; /** Filtro da derivada, em segundos. */ tf: number }

export const vz = (a: Racional, b: Racional): Racional => ({ num: mult(a.num, b.num), den: mult(a.den, b.den) });
export const pid = ({ kp, ki, kd, tf }: Pid): Racional => {
  let r: Racional = { num: [kp], den: [1] };
  if (ki) r = { num: [kp, ki], den: [1, 0] };
  if (kd) r = { num: mais(mult(r.num, [tf, 1]), mult([kd, 0], r.den)), den: mult(r.den, [tf, 1]) };
  return { num: limpo(r.num), den: limpo(r.den) };
};
const conferir = (h: Racional, nome: string) => { if (h.num.length > h.den.length) throw new ErroControle(`${nome} não pode ter mais zeros do que polos.`); };

/** As funções da malha: referência → saída, referência → esforço u, perturbação na entrada da planta → saída. */
export function fechar(C: Racional, G: Racional, H: Racional) {
  const L = vz(vz(C, G), H);
  conferir(L, 'C(s)·G(s)·H(s)');
  const den = mais(L.den, L.num);
  if (den.length < L.den.length) throw new ErroControle('A malha fechada perde um polo: o ganho em alta frequência é exatamente −1.');
  return { L, den, T: { num: mult(mult(C.num, G.num), H.den), den }, U: { num: mult(mult(C.num, G.den), H.den), den }, D: { num: mult(mult(C.den, G.num), H.den), den } };
}
export const estavel = (den: Pol) => raizes(den).every((p) => p.re < -1e-9 * Math.max(modulo(p), 1e-30));

// ---- Routh
export interface Routh { linhas: { grau: number; v: number[]; nota?: string }[]; trocas: number }
export function routh(den: Pol): Routh {
  const p = limpo(den), n = p.length - 1, larg = Math.floor(n / 2) + 1, l0 = Array.from({ length: larg }, (_, i) => p[2 * i] ?? 0), l1 = Array.from({ length: larg }, (_, i) => p[2 * i + 1] ?? 0);
  const linhas: Routh['linhas'] = [{ grau: n, v: l0 }], teto = Math.max(...p.map(Math.abs));
  let atual = l1;
  for (let g = n - 1; g >= 0; g--) {
    const acima = linhas.at(-1)!.v, nulo = (x: number) => Math.abs(x) <= 1e-10 * teto;
    let nota: string | undefined, v = atual.map((x) => (nulo(x) ? 0 : x));
    if (v.every((x) => !x)) { v = acima.map((x, i) => x * Math.max(0, g + 1 - 2 * i)); nota = 'linha nula: entra a derivada do polinômio da linha de cima'; }
    else if (!v[0]) { v[0] = 1e-6 * teto; nota = 'zero na 1ª coluna: entra um ε positivo e pequeno'; }
    linhas.push({ grau: g, v, ...(nota && { nota }) });
    atual = v.map((_, i) => (v[0] * (acima[i + 1] ?? 0) - acima[0] * (v[i + 1] ?? 0)) / v[0]);
  }
  const col = linhas.map((l) => Math.sign(l.v[0]));
  return { linhas, trocas: col.filter((s, i) => i && s !== col[i - 1]).length };
}

// ---- resposta em frequência da malha aberta
export interface Margens {
  /** Faixas do multiplicador K (K > 0) em que a malha fechada é estável. */
  faixas: [number, number][];
  /** Cruzamentos do eixo real negativo: K que leva a −1, e a frequência em rad/s. */
  giros: { k: number; w: number }[];
  ganho?: { k: number; w: number }; fase?: { graus: number; w: number; atraso: number };
}
/** Frequências que cobrem todas as quinas, com folga de três décadas. */
function varredura(L: Racional, por = 60): number[] {
  const q = [...raizes(L.num), ...raizes(L.den)].map(modulo).filter((m) => m > 0), a = Math.log10(Math.min(...q, 1e30)), b = Math.log10(Math.max(...q, 1e-30));
  const [de, ate] = q.length ? [a - 3, b + 3] : [-3, 3], n = Math.ceil((ate - de) * por);
  return [...Array.from({ length: n + 1 }, (_, i) => 10 ** (de + ((ate - de) * i) / n)), ...q.flatMap((m) => Array.from({ length: 41 }, (_, i) => m * (1 + (i - 20) / 400)))].sort((x, y) => x - y);
}
const achar = (f: (w: number) => number, a: number, b: number) => { const s = Math.sign(f(a)); for (let k = 0; k < 80; k++) { const m = Math.sqrt(a * b); if (Math.sign(f(m)) === s) a = m; else b = m; } return Math.sqrt(a * b); };

export function margens(L: Racional): Margens {
  const em = (w: number) => valer(L, cx(0, w)), ws = varredura(L), giros: Margens['giros'] = [], uns: number[] = [];
  let a = em(ws[0]);
  for (let i = 1; i < ws.length; i++) {
    const b = em(ws[i]);
    if (a.re < 0 && b.re < 0 && a.im * b.im <= 0 && a.im !== b.im) { const w = achar((x) => em(x).im, ws[i - 1], ws[i]), v = em(w); if (Math.abs(v.im) < 1e-6 * Math.abs(v.re)) giros.push({ k: -1 / v.re, w }); }
    if ((modulo(a) - 1) * (modulo(b) - 1) < 0) uns.push(achar((x) => modulo(em(x)) - 1, ws[i - 1], ws[i]));
    a = b;
  }
  const extremo = (v: number, w: number) => { if (Number.isFinite(v) && v < 0) giros.push({ k: -1 / v, w }); };
  if (L.den.at(-1)) extremo(L.num.at(-1)! / L.den.at(-1)!, 0);
  if (L.num.length === L.den.length) extremo(L.num[0] / L.den[0], Infinity);
  giros.sort((x, y) => x.k - y.k);
  const ks = [0, ...giros.map((g) => g.k).filter((k, i, v) => !i || k > v[i - 1] * (1 + 1e-9)), Infinity], faixas: Margens['faixas'] = [];
  for (let i = 1; i < ks.length; i++) {
    const [de, ate] = [ks[i - 1], ks[i]], k = ate === Infinity ? (de || 1) * 2 : de ? Math.sqrt(de * ate) : ate / 2;
    if (!estavel(mais(L.den, L.num.map((c) => c * k)))) continue;
    if (faixas.at(-1)?.[1] === de) faixas.at(-1)![1] = ate; else faixas.push([de, ate]);
  }
  const m: Margens = { faixas, giros }, minha = faixas.find(([x, y]) => x < 1 - 1e-9 && y > 1 + 1e-9);
  if (!minha) return m;
  const lim = giros.filter((g) => g.k === minha[1] || (g.k === minha[0] && minha[0])).sort((x, y) => Math.abs(Math.log(x.k)) - Math.abs(Math.log(y.k)))[0];
  if (lim) m.ganho = lim;
  const fases = uns.map((w) => { const v = em(w); let g = 180 + (Math.atan2(v.im, v.re) * 180) / Math.PI; if (g > 180) g -= 360; return { graus: g, w, atraso: (((g + 360) % 360) * Math.PI) / 180 / w }; }).sort((x, y) => Math.abs(x.graus) - Math.abs(y.graus));
  if (fases[0]) m.fase = { ...fases[0], atraso: Math.min(...fases.map((f) => f.atraso)) };
  return m;
}
/** Meia curva de Nyquist (ω > 0) e a contagem Z = N + P. */
export function nyquist(L: Racional) {
  const fora = (p: Pol) => raizes(p).filter((r) => r.re > 1e-9 * modulo(r)).length, P = fora(L.den), Z = fora(mais(L.den, L.num));
  return { pontos: varredura(L, 120).map((w) => ({ w, v: valer(L, cx(0, w)) })), P, Z, N: Z - P };
}

/** Tipo do sistema e constantes de erro, com realimentação unitária. */
export function erros(L: Racional) {
  const nulos = (p: Pol) => { let n = 0; while (n < p.length - 1 && p[p.length - 1 - n] === 0) n++; return n; }, a = nulos(L.num), b = nulos(L.den), tipo = b - a, k = L.num[L.num.length - 1 - a] / L.den[L.den.length - 1 - b];
  const constante = (g: number) => (tipo > g ? Infinity : tipo === g ? k : 0), [Kp, Kv, Ka] = [0, 1, 2].map(constante);
  return { tipo, Kp, Kv, Ka, degrau: 1 / (1 + Kp), rampa: 1 / Kv, parabola: 1 / Ka };
}

export interface Desempenho { final: number; pico: number; sobressinal: number; tPico: number; subida: number; acomodacao: number }
/** Números do degrau de 1: subida de 10 a 90 %, acomodação em 2 %. */
export function desempenho(T: Racional): Desempenho {
  const f = fatorar(T), { v } = resposta(f, 'degrau'), final = T.num.at(-1)! / T.den.at(-1)!, tf = 1.5 * horizonte(f.polos), N = 20000, y = (i: number) => v((tf * i) / N) / final;
  let ip = 0, t1 = 0, t9 = 0, fora = 0, ym = 0;
  for (let i = 0; i <= N; i++) { const k = y(i); if (k > ym) { ym = k; ip = i; } if (!t1 && k >= 0.1) t1 = i; if (!t9 && k >= 0.9) t9 = i; if (Math.abs(k - 1) > 0.02) fora = i; }
  const seg = tf / N;
  return { final, pico: ym * final, sobressinal: ym > 1 + 1e-6 ? 100 * (ym - 1) : 0, tPico: ym > 1 + 1e-6 ? ip * seg : NaN, subida: (t9 - t1) * seg, acomodacao: fora < N ? (fora + 1) * seg : Infinity };
}

// ---- lugar das raízes
export interface Lugar { ramos: Cx[][]; ks: number[]; assintotas: { centro: number; angulos: number[] }; rupturas: { s: number; k: number }[]; polos: Cx[]; zeros: Cx[]; kMax: number }
export const polosCom = (L: Racional, k: number) => raizes(mais(L.den, L.num.map((c) => c * k)));
export function lugar(L: Racional): Lugar {
  conferir(L, 'A malha aberta');
  const polos = raizes(L.den), zeros = raizes(L.num), n = polos.length, m = zeros.length;
  if (!n) throw new ErroControle('A malha aberta não tem polos: não há lugar das raízes.');
  const grau = n - m, soma = (v: Cx[]) => v.reduce((t, r) => t + r.re, 0), sinal = Math.sign(L.num[0] / L.den[0]);
  const assintotas = { centro: grau ? (soma(polos) - soma(zeros)) / grau : 0, angulos: Array.from({ length: grau }, (_, i) => (180 * (sinal > 0 ? 2 * i + 1 : 2 * i)) / grau) };
  const q = mais(mult(derivar(L.den), L.num), mult(L.den, derivar(L.num)), -1), rupturas = q.length < 2 ? [] : raizes(q).filter((r) => r.im === 0).map((r) => ({ s: r.re, k: -avaliar(L.den, r).re / avaliar(L.num, r).re })).filter((r) => r.k > 1e-12 && Number.isFinite(r.k)).filter((r, i, v) => !v.slice(0, i).some((o) => Math.abs(o.s - r.s) < 1e-6 * Math.abs(r.s)));
  const esc = Math.max(1e-9, ...polos.map(modulo), ...zeros.map(modulo)) || 1, s0 = cx(1.3 * esc, 0.9 * esc), k0 = modulo(avaliar(L.den, s0)) / modulo(avaliar(L.num, s0)), kMax = k0 * 1e3;
  const ks = [0, ...Array.from({ length: 360 }, (_, i) => k0 * 10 ** (-5 + (8 * i) / 359)), ...rupturas.map((r) => r.k)].sort((a, b) => a - b), ramos: Cx[][] = polos.map((p) => [p]), feitos = [0];
  for (const k of ks.slice(1)) {
    let livres: Cx[];
    try { livres = polosCom(L, k); } catch (e) { if (!(e instanceof ErroPolinomio)) throw e; continue; }
    if (livres.length !== n) continue;
    feitos.push(k);
    // Liga cada ramo à raiz mais próxima de onde ele aponta, começando pelos pares mais juntos.
    const alvo = ramos.map((r) => { const a = r.at(-1)!, b = r.at(-2); return b ? cx(a.re + 0.5 * (a.re - b.re), a.im + 0.5 * (a.im - b.im)) : a; });
    const pares = alvo.flatMap((a, i) => livres.map((b, j) => ({ i, j, d: modulo(menos(a, b)) }))).sort((x, y) => x.d - y.d), usado = new Set<number>(), feito = new Set<number>();
    for (const { i, j } of pares) if (!usado.has(j) && !feito.has(i)) { usado.add(j); feito.add(i); ramos[i].push(livres[j]); }
  }
  return { ramos, ks: feitos, assintotas, rupturas, polos, zeros, kMax };
}

// ---- sintonia
export type Regra = 'P' | 'PI' | 'PID';
const paralelo = (kp: number, ti: number, td: number): Pid => ({ kp, ki: ti < Infinity ? kp / ti : 0, kd: kp * td, tf: td / 10 });
/** Ziegler-Nichols pela oscilação: ganho que põe a malha no limite e o período dela. */
export function znOscilacao(G: Racional, r: Regra): { Ku: number; Tu: number; pid: Pid } {
  const m = margens(G), faixa = m.faixas.find((f) => f[0] === 0), g = m.giros.find((x) => x.k === faixa?.[1]);
  if (!faixa || !g || !(g.w > 0 && g.w < Infinity)) throw new ErroControle('Só com ganho proporcional esta planta não chega a oscilar. Use a curva de reação ou ajuste à mão.');
  const Ku = g.k, Tu = (2 * Math.PI) / g.w;
  return { Ku, Tu, pid: r === 'P' ? paralelo(0.5 * Ku, Infinity, 0) : r === 'PI' ? paralelo(0.45 * Ku, Tu / 1.2, 0) : paralelo(0.6 * Ku, Tu / 2, Tu / 8) };
}
/** Ziegler-Nichols pela curva de reação: tangente no ponto de maior inclinação do degrau. */
export function znReacao(G: Racional, r: Regra): { K: number; atraso: number; T: number; pid: Pid } {
  const nao = new ErroControle('A curva de reação pede uma planta estável, sem integrador, com resposta em S (dois polos ou mais).');
  if (!estavel(G.den) || G.den.length < 3) throw nao;
  const f = fatorar(G), { v } = resposta(f, 'degrau'), K = G.num.at(-1)! / G.den.at(-1)!, tf = horizonte(f.polos), N = 40000, h = tf / N;
  let m = 0, tm = 0;
  for (let i = 1; i < N; i++) { const d = (v((i + 1) * h) - v((i - 1) * h)) / 2 / h / K; if (d > m) { m = d; tm = i * h; } }
  const atraso = tm - v(tm) / K / m, T = 1 / m;
  if (!K || !(atraso > 1e-4 * T)) throw nao;
  const a = T / (K * atraso);
  return { K, atraso, T, pid: r === 'P' ? paralelo(a, Infinity, 0) : r === 'PI' ? paralelo(0.9 * a, atraso / 0.3, 0) : paralelo(1.2 * a, 2 * atraso, atraso / 2) };
}

// ---- espaço de estados
export type Mat = number[][];
const vezesM = (A: Mat, B: Mat): Mat => A.map((l) => B[0].map((_, j) => l.reduce((t, x, k) => t + x * B[k][j], 0)));
const somaM = (A: Mat, B: Mat, k = 1): Mat => A.map((l, i) => l.map((x, j) => x + k * B[i][j]));
const eu = (n: number): Mat => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
const transposta = (A: Mat): Mat => A[0].map((_, j) => A.map((l) => l[j]));
/** Forma canônica controlável. */
export function estados(G: Racional): { A: Mat; B: Mat; C: Mat; D: number } {
  conferir(G, 'G(s)');
  const n = G.den.length - 1, a = G.den.map((c) => c / G.den[0]), b = [...Array(n + 1 - G.num.length).fill(0), ...G.num].map((c) => c / G.den[0]);
  if (!n) throw new ErroControle('A planta é só um ganho: não tem estados.');
  return { A: Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i < n - 1 ? (j === i + 1 ? 1 : 0) : -a[n - j] || 0))), B: Array.from({ length: n }, (_, i) => [i === n - 1 ? 1 : 0]), C: [Array.from({ length: n }, (_, j) => b[n - j] - b[0] * a[n - j])], D: b[0] };
}
/** Resolve x·M = y (linha) por eliminação. */
function resolverLinha(M: Mat, y: number[]): number[] {
  const n = y.length, A = transposta(M).map((l, i) => [...l, y[i]]), teto = Math.max(...M.flat().map(Math.abs));
  for (let c = 0; c < n; c++) {
    let p = c; for (let l = c + 1; l < n; l++) if (Math.abs(A[l][c]) > Math.abs(A[p][c])) p = l;
    if (!(Math.abs(A[p][c]) > 1e-12 * teto)) throw new ErroControle('A planta tem polo cancelado por zero: não dá para mover todos os polos.');
    [A[c], A[p]] = [A[p], A[c]];
    for (let l = 0; l < n; l++) if (l !== c) { const f = A[l][c] / A[c][c]; for (let k = c; k <= n; k++) A[l][k] -= f * A[c][k]; }
  }
  return A.map((l, i) => l[n] / l[i]);
}
/** Ganho K que põe os polos de A − B·K nas raízes de `alvo` (fórmula de Ackermann). */
export function ackermann(A: Mat, B: Mat, alvo: Pol): number[] {
  const n = A.length, col: Mat[] = [B];
  while (col.length < n) col.push(vezesM(A, col.at(-1)!));
  const phi = alvo.reduce<Mat>((R, c) => somaM(vezesM(R, A), eu(n), c), eu(n).map((l) => l.map(() => 0)));
  return vezesM([resolverLinha(A.map((_, i) => col.map((c) => c[i][0])), A.map((_, i) => (i === n - 1 ? 1 : 0)))], phi)[0];
}
/** Realimentação de estados: K, o ganho N que acerta o valor final, e L do observador. */
export function porEstados(G: Racional, alvo: Pol, obs: Pol) {
  const e = estados(G), n = e.A.length;
  if (alvo.length !== n + 1 || obs.length !== n + 1) throw new ErroControle(`A planta tem ${n} ${n > 1 ? 'estados' : 'estado'}: escolha ${n} ${n > 1 ? 'polos' : 'polo'}.`);
  const K = ackermann(e.A, e.B, alvo), num = [e.D, ...Array(n).fill(0)].map((_, i) => (G.num[i - n - 1 + G.num.length] ?? 0) / G.den[0]);
  if (!num[n]) throw new ErroControle('A planta tem zero na origem: a saída não acompanha um degrau.');
  const N = alvo[n] / num[n];
  return { ...e, K, N, L: ackermann(transposta(e.A), transposta(e.C), obs), T: { num: limpo(num.map((c) => c * N)), den: alvo } };
}
/** Lê "-2±3j; -10" ou "−2+3j; −2−3j". */
export function lerPolos(texto: string): Cx[] {
  const t = texto.replace(/−/g, '-').replace(/\+\s*-|\+\/-/g, '±').replace(/,/g, '.').replace(/i/g, 'j'), r: Cx[] = [];
  for (const q of t.split(/;/).map((x) => x.replace(/\s+/g, '')).filter(Boolean)) {
    const m = /^([-+]?(?:\d+\.?\d*|\.\d+)(?![\dj]))?(?:([-+±])(?:j(\d*\.?\d*)|(\d*\.?\d*)j))?$/.exec(q);
    if (!m) throw new ErroControle(`Não entendi o polo "${q}". Escreva como −2±3j; −10.`);
    const re = Number(m[1] ?? 0), im = m[2] ? Number(m[3] || m[4] || 1) : 0;
    r.push(cx(re, m[2] === '-' ? -im : im)); if (m[2] === '±') r.push(cx(re, -im));
  }
  if (!r.length) throw new ErroControle('Escreva os polos, como −2±3j; −10.');
  for (const p of r) if (r.filter((q) => modulo(menos(q, p)) < 1e-9).length !== r.filter((q) => modulo(menos(q, cx(p.re, -p.im))) < 1e-9).length) throw new ErroControle('Polo complexo vem em par: escreva os dois, ou use ±.');
  return r;
}

// ---- controle digital
function expm(M: Mat): Mat {
  const s = Math.max(0, Math.ceil(Math.log2(Math.max(1e-9, ...M.map((l) => l.reduce((t, x) => t + Math.abs(x), 0))))) + 2), A = M.map((l) => l.map((x) => x / 2 ** s));
  let R = eu(M.length), T = R;
  for (let k = 1; k < 16; k++) { T = vezesM(T, A).map((l) => l.map((x) => x / k)); R = somaM(R, T); }
  for (let k = 0; k < s; k++) R = vezesM(R, R);
  return R;
}
/** G(z) da planta com segurador de ordem zero, amostrada a cada Ts. */
export function discretizar(G: Racional, Ts: number): Racional {
  if (!(Ts > 0)) throw new ErroControle('O período de amostragem precisa ser positivo.');
  if (G.den.length === 1) return G;
  // Tempo contado em 1/W, para os coeficientes não se espalharem por muitas décadas.
  const W = Math.max(...G.den.map((c, i) => (i && c ? Math.abs(c / G.den[0]) ** (1 / i) : 0))) || 1, troca = (p: Pol) => p.map((c, i) => c * W ** (p.length - 1 - i));
  const { A, B, C, D } = estados({ num: troca(G.num), den: troca(G.den) }), n = A.length, E = expm([...A.map((l, i) => [...l, B[i][0]]), Array(n + 1).fill(0)].map((l) => l.map((x: number) => x * W * Ts)));
  const F = E.slice(0, n).map((l) => l.slice(0, n)), g = E.slice(0, n).map((l) => [l[n]]);
  // Faddeev-LeVerrier: det(zI − F) e C·adj(zI − F)·g.
  const den = [1], num = [0];
  let M = eu(n);
  for (let k = 1; k <= n; k++) { num.push(vezesM(vezesM(C, M), g)[0][0]); const FM = vezesM(F, M), c = -FM.reduce((t, l, i) => t + l[i], 0) / k; den.push(c); M = somaM(FM, eu(n), c); }
  return { num: limpo(num.map((c, i) => c + D * den[i])), den };
}
/** O mesmo PID do programa do Uno: integral e derivada por diferença para trás. */
export const pidZ = ({ kp, ki, kd, tf }: Pid, Ts: number): Racional => {
  let r: Racional = { num: [kp], den: [1] };
  if (ki) r = { num: [kp + ki * Ts, -kp], den: [1, -1] };
  if (kd) { const d = [tf + Ts, -tf]; r = { num: mais(mult(r.num, d), mult([kd, -kd], r.den)), den: mult(r.den, d) }; }
  return r;
};
/** Transformação bilinear, para um C(s) digitado. */
export function tustin(C: Racional, Ts: number): Racional {
  conferir(C, 'C(s)');
  const n = C.den.length - 1, pot = (p: Pol, k: number): Pol => (k ? mult(pot(p, k - 1), p) : [1]);
  const vira = (p: Pol) => p.reduce<Pol>((t, c, i) => { const g = p.length - 1 - i; return mais(t, mult(pot([1, -1], g), pot([1, 1], n - g)), c * (2 / Ts) ** g); }, [0]);
  return { num: vira(C.num), den: vira(C.den) };
}
/** Saída nas amostras para um degrau de 1. */
export function degrauZ(T: Racional, n: number): number[] {
  const a = T.den.map((c) => c / T.den[0]), b = [...Array(T.den.length - T.num.length).fill(0), ...T.num].map((c) => c / T.den[0]), y: number[] = [];
  for (let k = 0; k < n; k++) y.push(b.reduce((t, c, i) => t + (k >= i ? c : 0), 0) - a.reduce((t, c, i) => t + (i && k >= i ? c * y[k - i] : 0), 0));
  return y;
}
export const estavelZ = (den: Pol) => raizes(den).every((p) => modulo(p) < 1 - 1e-9);

// ---- programa e bancada
const c = (x: number) => { const t = Number(x.toPrecision(6)).toString(); return /[.e]/.test(t) ? t : `${t}.0`; };
export function sketchPid({ kp, ki, kd, tf }: Pid, Ts: number, meia: number): string {
  return `// Controlador ${ki ? (kd ? 'PID' : 'PI') : kd ? 'PD' : 'P'}: lê a planta em A0 e age pelo pino 9, em volts
// A referência também sai no pino 10, para ver no osciloscópio
const unsigned long PERIODO = ${Math.round(Ts * 1e6)};  // em microssegundos
const float Ts = PERIODO / 1e6;
const float Kp = ${c(kp)};
${ki ? `const float Ki = ${c(ki)};\n` : ''}${kd ? `const float Kd = ${c(kd)};\nconst float Tf = ${c(tf)};  // filtro da derivada\n` : ''}const unsigned long TROCA = ${Math.max(1, Math.round(meia * 1000))};  // a referência muda a cada tantos ms

unsigned long proxima;
${ki ? 'float integral = 0;\n' : ''}${kd ? 'float erroAntes = 0, derivada = 0;\n' : ''}
void setup() {
  TCCR1B = (TCCR1B & 0b11111000) | 1;  // PWM dos pinos 9 e 10 em 31 kHz
  proxima = micros();
}

void loop() {
  if ((long)(micros() - proxima) < 0) return;
  proxima += PERIODO;
  float referencia = (millis() / TROCA) % 2 ? 2.0 : 1.0;
  float erro = referencia - analogRead(A0) * 5.0 / 1023;
${kd ? '  derivada = (Tf * derivada + Kd * (erro - erroAntes)) / (Tf + Ts);\n  erroAntes = erro;\n' : ''}  float u = Kp * erro${ki ? ' + integral + Ki * Ts * erro' : ''}${kd ? ' + derivada' : ''};
${ki ? '  // No limite da saída a integral para, senão ela cresce à toa\n  if ((u < 5 || erro < 0) && (u > 0 || erro > 0)) integral += Ki * Ts * erro;\n' : ''}  u = constrain(u, 0, 5);
  analogWrite(9, u * 51 + 0.5);
  analogWrite(10, referencia * 51);
}
`;
}
/** Planta de polos reais como estágios RC separados por amplificadores, com o Uno no comando. */
export function projetoPid(G: Racional, p: Pid, Ts: number, meia: number): Projeto {
  const f = fatorar(G), n = f.polos.length, K = G.num.at(-1)! / G.den.at(-1)!;
  if (f.zeros.length || !n || n > 3 || f.polos.some((q) => q.im || q.re >= 0)) throw new ErroControle('O circuito pronto cobre plantas de 1 a 3 polos reais negativos, sem zeros. Para outras, monte a planta com blocos e copie o programa.');
  if (!(K >= 0.4 && K <= 20)) throw new ErroControle('O circuito pronto pede ganho da planta entre 0,4 e 20: com 5 V no Uno, a saída não chegaria à referência de 2 V, ou passaria demais.');
  const R = 1e4, pecas: P[] = [['uno', 0, 0]], fios: string[] = [], x0 = -260, y0 = -300;
  let sai = 'uno1.9', nr = 0;
  f.polos.forEach((q, i) => {
    const x = x0 + 320 * i, g = i ? 1 : Math.min(1, K), cN = `capacitor${i + 1}`, a = `ampop${i + 1}`;
    pecas.push(['resistor', x, y0, 0, { r: R / g }]); const r = `resistor${++nr}`;
    pecas.push(['capacitor', x + 60, y0 + 60, 1, { c: 1 / (R * -q.re) }], ['ampop', x + 200, y0 + 20, 0, { modelo: 'Ideal', vp: 5, vn: 0 }]);
    fios.push(`${sai} ${r}.a${i ? '' : ` -40,-140 ${x - 60},-140`}`, `${r}.b ${cN}.a`, `${cN}.a ${a}.+`, `${cN}.b terra1.terra`);
    if (g < 1) { pecas.push(['resistor', x + 20, y0 + 60, 1, { r: R / (1 - g) }]); const d = `resistor${++nr}`; fios.push(`${d}.a ${r}.b`, `${d}.b ${cN}.b`); }
    sai = `${a}.saída`;
    if (i === n - 1 && K > 1) {
      pecas.push(['resistor', x + 200, y0 - 80, 0, { r: R * (K - 1) }], ['resistor', x + 120, y0 - 80, 0, { r: R }]); const [rf, rg] = [`resistor${++nr}`, `resistor${++nr}`];
      fios.push(`${rf}.b ${sai}`, `${rf}.a ${a}.−`, `${rg}.b ${rf}.a`, `${rg}.a terra1.terra`);
    } else fios.push(`${a}.− ${sai} ${x + 140},${y0 - 40} ${x + 260},${y0 - 40}`);
  });
  const xf = x0 + 320 * n;
  pecas.push(['terra', x0 + 60, y0 + 140], ['resistor', -240, 160, 0, { r: 1000 }], ['capacitor', -340, 200, 1, { c: 1e-6 }], ['canal', xf + 40, 0, 1], ['canal', -460, 200, 1]);
  fios.push(`${sai} uno1.A0 ${xf},${y0 + 20} ${xf},160 40,160`, 'uno1.GND terra1.terra', `uno1.10 resistor${nr + 1}.b`, `resistor${nr + 1}.a capacitor${n + 1}.a`, `capacitor${n + 1}.b uno1.GND2`, `canal1.+ ${sai}`, 'canal1.− uno1.GND3', `canal2.+ capacitor${n + 1}.a`, `canal2.− capacitor${n + 1}.b`);
  return monta('PID no Uno', pecas, fios, { codigo: sketchPid(p, Ts, meia), osc: { base: escala125(meia / 4) } });
}
