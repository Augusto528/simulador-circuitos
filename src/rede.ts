// Sistemas de potência em pu: matrizes nodais, fluxo de carga CA (Newton-Raphson) e CC, e faltas por componentes simétricas.
import { cx, menos, modulo, polar, sobre, soma, vezes, type Cx } from './complexo.ts';

export class ErroRede extends Error {}
/** Potências em pu. xg e xg0: reatâncias subtransitória e de sequência zero do gerador da barra; 0 = não há (ou neutro isolado, em xg0). */
export interface Barra { tipo: 'ref' | 'PV' | 'PQ'; v: number; pg: number; qg: number; pd: number; qd: number; b: number; xg: number; xg0: number }
/** `zero`: caminho da sequência zero. Num Δ–Y aterrado só há caminho para a terra, do lado Y. */
export interface Ramal { de: number; para: number; r: number; x: number; b: number; tap: number; x0: number; zero: 'serie' | 'aberta' | 'de' | 'para' }

const zeros = (n: number) => Array.from({ length: n }, () => Array.from({ length: n }, () => cx(0)));
const conj = (a: Cx) => cx(a.re, -a.im), esc = (a: Cx, k: number) => cx(a.re * k, a.im * k);

function conferir(bs: Barra[], rs: Ramal[]) {
  const n = bs.length;
  if (n < 2) throw new ErroRede('São precisas pelo menos duas barras.');
  if (n > 40) throw new ErroRede('O limite é de 40 barras.');
  rs.forEach((r, i) => {
    if (![r.de, r.para].every((k) => Number.isInteger(k) && k >= 0 && k < n) || r.de === r.para) throw new ErroRede(`Linha ${i + 1}: escolha duas barras diferentes, de 1 a ${n}.`);
    if (!r.x && !r.r) throw new ErroRede(`Linha ${i + 1}: a impedância não pode ser zero.`);
    if (!(r.tap > 0)) throw new ErroRede(`Linha ${i + 1}: o tap tem de ser maior que zero. Sem transformador, use 1.`);
  });
}
const uma = (bs: Barra[]) => { if (bs.filter((b) => b.tipo === 'ref').length !== 1) throw new ErroRede('A rede precisa de exatamente uma barra de referência.'); };
/** Barras que não alcançam a de referência. */
function soltas(bs: Barra[], rs: Ramal[]) {
  const vistas = new Set([bs.findIndex((b) => b.tipo === 'ref')]);
  for (let mudou = true; mudou;) { mudou = false; for (const r of rs) if (vistas.has(r.de) !== vistas.has(r.para)) { vistas.add(r.de).add(r.para); mudou = true; } }
  const fora = bs.flatMap((_, i) => (vistas.has(i) ? [] : [i + 1]));
  if (fora.length) throw new ErroRede(`Sem ligação com a referência: barra ${fora.join(', ')}.`);
}

/** Admitância nodal. O tap fica do lado `de`: de : para = tap : 1. */
export function ybarra(bs: Barra[], rs: Ramal[]): Cx[][] {
  conferir(bs, rs);
  const Y = zeros(bs.length), mais = (i: number, k: number, y: Cx) => { Y[i][k] = soma(Y[i][k], y); };
  bs.forEach((b, i) => mais(i, i, cx(0, b.b)));
  for (const r of rs) {
    const y = sobre(cx(1), cx(r.r, r.x)), m = cx(0, r.b / 2);
    mais(r.de, r.de, esc(soma(y, m), 1 / r.tap ** 2)); mais(r.para, r.para, soma(y, m));
    mais(r.de, r.para, esc(y, -1 / r.tap)); mais(r.para, r.de, esc(y, -1 / r.tap));
  }
  return Y;
}

export function inversa(A: Cx[][]): Cx[][] {
  const n = A.length, M = A.map((l, i) => [...l, ...l.map((_, k) => cx(i === k ? 1 : 0))]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let l = c + 1; l < n; l++) if (modulo(M[l][c]) > modulo(M[p][c])) p = l;
    if (modulo(M[p][c]) < 1e-9) throw new ErroRede('A matriz não tem inversa: falta um caminho para a terra. Dê reatância a pelo menos um gerador.');
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c]; M[c] = M[c].map((x) => sobre(x, d));
    for (let l = 0; l < n; l++) if (l !== c) { const f = M[l][c]; if (f.re || f.im) M[l] = M[l].map((x, k) => menos(x, vezes(f, M[c][k]))); }
  }
  return M.map((l) => l.slice(n));
}
function resolver(A: number[][], z: number[]): number[] {
  const n = z.length, M = A.map((l, i) => [...l, z[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let l = c + 1; l < n; l++) if (Math.abs(M[l][c]) > Math.abs(M[p][c])) p = l;
    if (Math.abs(M[p][c]) < 1e-12) throw new ErroRede('O fluxo de potência não tem solução: a matriz ficou singular.');
    [M[c], M[p]] = [M[p], M[c]];
    for (let l = 0; l < n; l++) if (l !== c) { const f = M[l][c] / M[c][c]; for (let k = c; k <= n; k++) M[l][k] -= f * M[c][k]; }
  }
  return M.map((l, i) => l[n] / l[i]);
}

export interface Fluxo { v: Cx[]; /** Potência injetada em cada barra. */ s: Cx[]; ramais: { ida: Cx; volta: Cx }[]; perdas: Cx; /** Maior erro de potência antes de cada iteração. */ erros: number[] }
export function fluxoCA(bs: Barra[], rs: Ramal[], tol = 1e-8): Fluxo {
  uma(bs); const Y = ybarra(bs, rs); soltas(bs, rs);
  const V = bs.map((b) => (b.tipo === 'PQ' ? 1 : b.v)), th = bs.map(() => 0), erros: number[] = [];
  const pv = bs.flatMap((b, i) => (b.tipo !== 'ref' ? [i] : [])), pq = bs.flatMap((b, i) => (b.tipo === 'PQ' ? [i] : []));
  const injetar = () => { const v = V.map((m, i) => polar(m, th[i])); return v.map((x, i) => vezes(x, conj(Y[i].reduce((a, y, k) => soma(a, vezes(y, v[k])), cx(0))))); };
  for (let volta = 0; ; volta++) {
    const S = injetar(), f = [...pv.map((i) => bs[i].pg - bs[i].pd - S[i].re), ...pq.map((i) => bs[i].qg - bs[i].qd - S[i].im)], e = Math.max(0, ...f.map(Math.abs));
    erros.push(e);
    if (e < tol) break;
    if (volta >= 30 || !Number.isFinite(e) || V.some((x) => x < 0.05)) throw new ErroRede('O fluxo de potência não convergiu. A carga pode ser maior do que a rede consegue levar.');
    // Jacobiano com ΔV/V: dP/dθ, dP/dV·V, dQ/dθ e dQ/dV·V.
    const der = (i: number, k: number) => {
      const y = Y[i][k];
      if (i === k) return { H: -S[i].im - y.im * V[i] ** 2, N: S[i].re + y.re * V[i] ** 2, M: S[i].re - y.re * V[i] ** 2, L: S[i].im - y.im * V[i] ** 2 };
      const t = th[i] - th[k], g = V[i] * V[k], H = g * (y.re * Math.sin(t) - y.im * Math.cos(t)), N = g * (y.re * Math.cos(t) + y.im * Math.sin(t));
      return { H, N, M: -N, L: H };
    };
    const J = [...pv.map((i) => [...pv.map((k) => der(i, k).H), ...pq.map((k) => der(i, k).N)]), ...pq.map((i) => [...pv.map((k) => der(i, k).M), ...pq.map((k) => der(i, k).L)])];
    const d = resolver(J, f);
    pv.forEach((i, k) => { th[i] += d[k]; }); pq.forEach((i, k) => { V[i] *= 1 + d[pv.length + k]; });
  }
  const v = V.map((m, i) => polar(m, th[i]));
  const ramais = rs.map((r) => {
    const y = sobre(cx(1), cx(r.r, r.x)), m = cx(0, r.b / 2), a = esc(v[r.de], 1 / r.tap), b = v[r.para];
    const i = soma(vezes(menos(a, b), y), vezes(a, m)), k = soma(vezes(menos(b, a), y), vezes(b, m));
    return { ida: vezes(a, conj(i)), volta: vezes(b, conj(k)) };
  });
  return { v, s: injetar(), ramais, perdas: ramais.reduce((a, r) => soma(a, soma(r.ida, r.volta)), cx(0)), erros };
}

/** Fluxo CC: tensões de 1 pu, sem perdas, ângulos pequenos. */
export function fluxoCC(bs: Barra[], rs: Ramal[]) {
  conferir(bs, rs); uma(bs); soltas(bs, rs);
  if (rs.some((r) => !r.x)) throw new ErroRede('No fluxo CC toda linha precisa de reatância.');
  const n = bs.length, B = Array.from({ length: n }, () => Array<number>(n).fill(0)), ref = bs.findIndex((b) => b.tipo === 'ref');
  for (const r of rs) { const b = 1 / (r.x * r.tap); B[r.de][r.de] += b; B[r.para][r.para] += b; B[r.de][r.para] -= b; B[r.para][r.de] -= b; }
  const idx = bs.flatMap((_, i) => (i === ref ? [] : [i])), x = resolver(idx.map((i) => idx.map((k) => B[i][k])), idx.map((i) => bs[i].pg - bs[i].pd));
  const th = bs.map((_, i) => (i === ref ? 0 : x[idx.indexOf(i)]));
  return { th, ramais: rs.map((r) => (th[r.de] - th[r.para]) / (r.x * r.tap)), ref: -idx.reduce((a, i) => a + bs[i].pg - bs[i].pd, 0) };
}

const A = polar(1, (2 * Math.PI) / 3), A2 = conj(A);
export const paraFases = ([z, p, n]: Cx[]): Cx[] => [soma(z, soma(p, n)), soma(z, soma(vezes(A2, p), vezes(A, n))), soma(z, soma(vezes(A, p), vezes(A2, n)))];
export const paraSequencias = ([a, b, c]: Cx[]): Cx[] => [soma(a, soma(b, c)), soma(a, soma(vezes(A, b), vezes(A2, c))), soma(a, soma(vezes(A2, b), vezes(A, c)))].map((x) => esc(x, 1 / 3));

export type TipoFalta = '3F' | 'FT' | 'FF' | 'FFT';
/** Falta na barra k por Zbarra. Despreza cargas, capacitância das linhas e taps; a sequência negativa é igual à positiva. */
export function falta(bs: Barra[], rs: Ramal[], k: number, tipo: TipoFalta, zf: Cx, antes: Cx[]) {
  conferir(bs, rs);
  if (!bs[k]) throw new ErroRede(`Não existe a barra ${k + 1}.`);
  if (!bs.some((b) => b.xg > 0)) throw new ErroRede('Dê a reatância de pelo menos um gerador: sem ela não há corrente de falta.');
  const n = bs.length, Y1 = zeros(n), Y0 = zeros(n), terra = (Y: Cx[][], i: number, y: Cx) => { Y[i][i] = soma(Y[i][i], y); };
  const liga = (Y: Cx[][], a: number, b: number, y: Cx) => { terra(Y, a, y); terra(Y, b, y); Y[a][b] = menos(Y[a][b], y); Y[b][a] = menos(Y[b][a], y); };
  for (const r of rs) {
    liga(Y1, r.de, r.para, sobre(cx(1), cx(r.r, r.x)));
    if (r.zero === 'aberta') continue;
    if (!(r.x0 > 0)) throw new ErroRede('Falta a reatância de sequência zero de alguma linha. Se não há caminho, escolha "aberta".');
    const y = cx(0, -1 / r.x0);
    if (r.zero === 'serie') liga(Y0, r.de, r.para, y); else terra(Y0, r.zero === 'de' ? r.de : r.para, y);
  }
  bs.forEach((b, i) => { if (b.xg > 0) terra(Y1, i, cx(0, -1 / b.xg)); if (b.xg0 > 0) terra(Y0, i, cx(0, -1 / b.xg0)); });
  // Um fio de 1e-7 pu para a terra deixa a sequência zero ter inversa onde não há caminho; a corrente que passa ali é desprezível.
  for (let i = 0; i < n; i++) terra(Y0, i, cx(0, -1e-7));
  const Z1 = inversa(Y1), Z0 = inversa(Y0), z1 = Z1[k][k], z0 = Z0[k][k], e = antes[k];
  let i: Cx[]; // sequências zero, positiva e negativa, saindo da rede para a falta
  if (tipo === '3F') i = [cx(0), sobre(e, soma(z1, zf)), cx(0)];
  else if (tipo === 'FT') { const x = sobre(e, soma(soma(z0, esc(z1, 2)), esc(zf, 3))); i = [x, x, x]; }
  else if (tipo === 'FF') { const x = sobre(e, soma(esc(z1, 2), zf)); i = [cx(0), x, esc(x, -1)]; }
  else { const zt = soma(z0, esc(zf, 3)), p = sobre(e, soma(z1, sobre(vezes(z1, zt), soma(z1, zt)))), s = soma(z1, zt); i = [esc(vezes(p, sobre(z1, s)), -1), p, esc(vezes(p, sobre(zt, s)), -1)]; }
  const seq = bs.map((_, m) => [esc(vezes(Z0[m][k], i[0]), -1), menos(antes[m], vezes(Z1[m][k], i[1])), esc(vezes(Z1[m][k], i[2]), -1)]);
  return { z1, z0: modulo(z0) > 1e4 ? null : z0, i: paraFases(i), seq: i, v: seq.map(paraFases) };
}
