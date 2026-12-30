// Análise por equações: ponto de operação em CC, fasores, resposta em frequência, Thévenin e
// sistemas de nós e malhas. Usa medidores ideais; não depende do motor no tempo, e por isso serve
// para conferir um pelo outro.
import { alimentar, avancar, ehAtivo, limitar, linear, regiao, trecho, type Ativo, type Estado, type Lin, type Modo } from './ativos.ts';
import { ABERTO, CURTO, ErroCircuito, FECHADO, type Elemento } from './mna.ts';
import { nomeCurto, pinoNoMundo, TIPOS, type Peca } from './pecas.ts';
import type { Projeto } from './projeto.ts';
import { ALIMENTA, numerarNos } from './simulacao.ts';
import { raizesDe, type Fatores } from './polinomio.ts';
import { mostrarValor } from './valor.ts';
import { cx, grau, menos, modulo, polar, sobre, soma, vezes, type Cx } from './complexo.ts';

export * from './complexo.ts';

const escala = (a: Cx, k: number) => cx(a.re * k, a.im * k);

const GMIN = 1e-12; // segura nós soltos

/** Eliminação de Gauss com números complexos. A e z são consumidos. */
export function resolverCx(A: Cx[][], z: Cx[]): Cx[] {
  const n = z.length;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let l = c + 1; l < n; l++) if (modulo(A[l][c]) > modulo(A[p][c])) p = l;
    if (!(modulo(A[p][c]) > 1e-15)) throw new ErroCircuito('Não há solução única: há uma malha só de fontes, curtos ou, em CC, indutores.');
    [A[c], A[p]] = [A[p], A[c]]; [z[c], z[p]] = [z[p], z[c]];
    for (let l = c + 1; l < n; l++) {
      if (!A[l][c].re && !A[l][c].im) continue;
      const f = sobre(A[l][c], A[c][c]);
      for (let k = c; k < n; k++) A[l][k] = menos(A[l][k], vezes(f, A[c][k]));
      z[l] = menos(z[l], vezes(f, z[c]));
    }
  }
  for (let l = n - 1; l >= 0; l--) {
    for (let k = l + 1; k < n; k++) z[l] = menos(z[l], vezes(A[l][k], z[k]));
    z[l] = sobre(z[l], A[l][l]);
  }
  return z;
}

/** Derivada do logaritmo de det(G + sC), nas primeiras n linhas e colunas: o traço de (G + sC)⁻¹C. Null se o determinante é zero. */
function dlogDet(G: Float64Array[], C: Float64Array[], n: number, s: Cx): Cx | null {
  const L = 4 * n, M = Array.from({ length: n }, (_, l) => { const r = new Float64Array(L); for (let c = 0; c < n; c++) { r[2 * c] = G[l][c] + s.re * C[l][c]; r[2 * c + 1] = s.im * C[l][c]; r[2 * (n + c)] = C[l][c]; } return r; });
  for (let c = 0; c < n; c++) {
    let p = c, m = 0;
    for (let l = c; l < n; l++) { const a = Math.hypot(M[l][2 * c], M[l][2 * c + 1]); if (a > m) { m = a; p = l; } }
    if (!m) return null;
    [M[c], M[p]] = [M[p], M[c]];
    const P = M[c], re = P[2 * c] / m / m, im = -P[2 * c + 1] / m / m;
    for (let k = 2 * c; k < L; k += 2) { const x = P[k], y = P[k + 1]; P[k] = x * re - y * im; P[k + 1] = x * im + y * re; }
    for (let l = 0; l < n; l++) {
      if (l === c) continue;
      const Q = M[l], a = Q[2 * c], b = Q[2 * c + 1];
      if (a || b) for (let k = 2 * c; k < L; k += 2) { Q[k] -= a * P[k] - b * P[k + 1]; Q[k + 1] -= a * P[k + 1] + b * P[k]; }
    }
  }
  return M.reduce((t, r, i) => cx(t.re + r[2 * (n + i)], t.im + r[2 * (n + i) + 1]), cx(0));
}

type Ramo = Elemento & { peca: string; nome: string };
const TIPOS_COM_ENTRADA = { Q: 'B–E', M: 'G–S', A: 'entrada' } as const;
interface Solucao { v: Cx[]; i: Cx[] }
export interface Linha { nome: string; v: Cx; i?: Cx }
interface Equacao { titulo: string; texto: string; numeros?: string }
export interface Sistema { equacoes: Equacao[]; incognitas: string[]; valores: Cx[]; unidades: string[]; A?: Cx[][]; z?: Cx[] }

export class Analise {
  ramos: Ramo[] = [];
  no: Map<string, number>;
  private nos: number;
  private p: Projeto;
  private op?: { sol: Solucao; din: Lin[]; est: Estado[] };

  /** `fora`: peça que sai do circuito, para ver o equivalente do que sobra. */
  constructor(p: Projeto, fora = '') {
    this.p = p;
    const { no, total } = numerarNos(p);
    this.no = no; this.nos = total;
    const ligado = (k: string) => p.fios.some((f) => `${f.a.peca}.${f.a.pino}` === k || `${f.b.peca}.${f.b.pino}` === k);
    for (const q of p.pecas) {
      if (q.id === fora) continue;
      const t = TIPOS[q.tipo], els = t.elementos(q.v, (k) => {
        const c = `${q.id}.${k}`;
        if (!no.has(c)) no.set(c, this.nos++);
        return no.get(c)!;
      });
      els.forEach((e, i) => {
        const bobinaV = q.tipo === 'voltimetro' || (q.tipo === 'wattimetro' && i === 1);
        if (bobinaV || (e.t === 'R' && e.r >= 1e9 && !e.bob) || (e.t === 'D' && e.porta) || e.t === 'X') return; // medidor ideal; chave aberta; tiristor sem disparo; máquina girante
        if (e.t !== 'P') this.ramos.push({ ...e, peca: q.id, nome: nomeCurto(q) + (t.partes?.[i] ? ` ${t.partes[i]}` : '') });
      });
      // Do Uno entram só as alimentações; os pinos digitais ficam como entradas.
      if (t.placa) for (const [k, v] of Object.entries(ALIMENTA)) {
        if (!ligado(`${q.id}.${k}`)) continue;
        const meio = this.nos++;
        this.ramos.push({ t: 'V', a: meio, b: 0, v: () => v, peca: q.id, nome: `Placa ${k}` }, { t: 'R', a: meio, b: no.get(`${q.id}.${k}`)!, r: 0.05, peca: q.id, nome: `Placa r${k}` });
      }
    }
  }

  get temDiodo() { return this.ramos.some((e) => e.t === 'D'); }
  get ativos() { return this.ramos.filter((e) => ehAtivo(e)); }
  /** Em CC, a equação não é linear: só a solução é mostrada. */
  private naoLinear(f: number) { return f === 0 && this.ramos.some((e, j) => e.t === 'D' || e.t === 'Q' || e.t === 'M' || (e.t === 'A' && this.ponto().est[j].reg !== 0)); }

  /** Frequências das fontes; 0 é a parte contínua. */
  frequencias(): number[] {
    const fs = this.ramos.flatMap((e) => (e.t === 'V' && e.ac && e.ac.amp ? [e.ac.f] : []));
    const cc = !fs.length || this.ramos.some((e) => e.t === 'I' || (e.t === 'V' && (e.cc ?? e.v(0)) !== 0));
    return [...new Set([...(cc ? [0] : []), ...fs])].sort((a, b) => a - b);
  }

  private fonte(e: Ramo, f: number): Cx {
    if (e.t === 'I') return cx(f ? 0 : e.i);
    if (e.t !== 'V') return cx(0);
    if (f === 0) return cx(e.cc ?? e.v(0));
    return e.ac?.f === f ? polar(e.ac.amp, e.ac.fase) : cx(0);
  }

  /** Admitância do ramo, ou null se ele entra como fonte de tensão (V, e L em CC). */
  private y(j: number, w: number, din: Lin[]): Cx | null {
    const e = this.ramos[j];
    if (e.t === 'R') return cx(1 / e.r);
    if (e.t === 'C') return cx(0, w * e.c);
    if (e.t === 'D' || ehAtivo(e)) return cx(din[j].go);
    if (e.t === 'I') return cx(0);
    return e.t === 'L' && w ? cx(0, -1 / (w * e.l)) : null;
  }

  /** gm visto na frequência w: no amplificador, com o polo em gbw/ganho. */
  private gmEm(j: number, w: number, din: Lin[]): Cx {
    const e = this.ramos[j], gm = cx(din[j].gm);
    return e.t === 'A' && e.gbw < Infinity ? sobre(gm, cx(1, (w * e.ganho) / (2 * Math.PI * e.gbw))) : gm;
  }

  /** `corr`: o que sobra da corrente do componente não linear depois da parte proporcional. */
  private resolver(w: number, fontes: Cx[], din: Lin[], corrs: { i: number; j: number }[] = [], injeta?: [number, number]): Solucao {
    const corr = this.ramos.map((e, j) => (e.t === 'I' ? fontes[j].re : corrs[j]?.i ?? 0));
    let n = this.nos - 1;
    const k = this.ramos.map((_, j) => (this.y(j, w, din) ? -1 : n++));
    const A = Array.from({ length: n }, () => Array.from({ length: n }, () => cx(0))), z = Array.from({ length: n }, () => cx(0));
    const mais = (l: number, c: number, x: Cx) => { if (l >= 0 && c >= 0) A[l][c] = soma(A[l][c], x); };
    const entra = (no: number, i: number) => { if (no) z[no - 1] = soma(z[no - 1], cx(i)); };
    for (let i = 0; i < this.nos - 1; i++) A[i][i] = cx(GMIN);
    this.ramos.forEach((e, j) => {
      const a = e.a - 1, b = e.b - 1, y = this.y(j, w, din);
      if (y) {
        const m = escala(y, -1);
        mais(a, a, y); mais(b, b, y); mais(a, b, m); mais(b, a, m);
        if (corr[j]) { entra(e.a, -corr[j]); entra(e.b, corr[j]); }
        if (!ehAtivo(e)) return;
        const manda = (p: number, q: number, r: number, t: number, g: Cx) => { const n = escala(g, -1); mais(p - 1, r - 1, g); mais(q - 1, t - 1, g); mais(p - 1, t - 1, n); mais(q - 1, r - 1, n); };
        manda(e.a, e.b, e.c, e.d, this.gmEm(j, w, din));
        if (e.t !== 'Q') return;
        manda(e.c, e.d, e.c, e.d, cx(din[j].gi)); manda(e.c, e.d, e.a, e.b, cx(din[j].gr));
        const x = corrs[j]?.j ?? 0;
        entra(e.c, -x); entra(e.d, x);
      } else {
        mais(a, k[j], cx(1)); mais(b, k[j], cx(-1)); mais(k[j], a, cx(1)); mais(k[j], b, cx(-1));
        z[k[j]] = fontes[j];
      }
    });
    if (injeta) { entra(injeta[0], 1); entra(injeta[1], -1); }
    const x = resolverCx(A, z), v = [cx(0), ...x.slice(0, this.nos - 1)];
    return { v, i: this.ramos.map((e, j) => { const y = this.y(j, w, din); if (!y) return x[k[j]];
      const i = soma(vezes(y, menos(v[e.a], v[e.b])), cx(corr[j]));
      return ehAtivo(e) ? soma(i, vezes(this.gmEm(j, w, din), menos(v[e.c], v[e.d]))) : i;
    }) };
  }

  /** Ponto de operação: capacitor aberto, indutor em curto, Newton nos semicondutores, contato de relé conforme a bobina. */
  ponto() {
    if (this.op) return this.op;
    const contatos = this.ramos.flatMap((e, j) => (e.t === 'R' && e.bob ? [{ e, b: e.bob, bobina: j + e.bob.em }] : []));
    // O amplificador com pinos de alimentação começa desligado: a primeira conta acha a tensão dos pinos.
    const alims = this.ramos.flatMap((e, j) => (e.t === 'A' && e.alim ? [{ e, j, modo: 0 as Modo, y: 0 }] : []));
    for (const k of alims) k.modo = alimentar(k.e, 0, 0, 0, 0, 0, 0, 0).modo;
    for (let volta = 0; volta < (alims.length ? 300 : 20); volta++) {
      const op = this.newton();
      let mudou = false;
      for (const { e, b, bobina } of contatos) {
        const r = (Math.abs(op.sol.i[bobina].re) > b.liga) !== !!b.nf ? FECHADO : ABERTO;
        if (e.r !== r) { e.r = r; mudou = true; }
      }
      for (const k of alims) {
        const { e, j } = k, v = (n: number) => op.sol.v[n].re, i = op.sol.i[j].re, antes = [e.b, e.ro, e.min, e.max], [q, p, n] = this.ramos.slice(j + 1, j + 4), sat = op.est[j].reg;
        const r = alimentar(e, k.modo, sat, sat === 1 ? e.max : sat === -1 ? e.min : v(e.a), v(e.alim!.p), v(e.alim!.n), v(e.c) - v(e.d), i);
        k.modo = r.modo;
        if (q.t !== 'R' || p.t !== 'I' || n.t !== 'I') continue;
        const longe = (a: number, b: number) => Math.abs(a - b) > 1e-9 * Math.max(1, Math.abs(b));
        if ([e.b, e.ro, e.min, e.max].some((x, k) => longe(x, antes[k])) || longe(q.r, r.r) || Math.abs(p.i - r.ip) + Math.abs(n.i - r.in) > 1e-12) mudou = true;
        q.r = r.r; p.i = r.ip; n.i = r.in;
      }
      if (!mudou) return (this.op = op);
    }
    if (!contatos.length) throw new ErroCircuito('O ponto de operação não convergiu.');
    throw new ErroCircuito('Este relé não para em nenhuma posição: ele desliga a própria bobina. Rode o circuito para ver.');
  }

  private newton() {
    const vd = this.ramos.map(() => 0), fontes = this.ramos.map((e) => this.fonte(e, 0)), nulo: Lin = { i: 0, j: 0, go: 0, gm: 0, gi: 0, gr: 0 };
    const tr = this.ramos.map((e) => (ehAtivo(e) ? trecho(e) : null));
    let est = this.ramos.map((e): Estado => ({ vc: 0, vo: 0, reg: e.t === 'A' && e.max < Infinity ? 2 : 0 }));
    for (let volta = 0; volta < 300; volta++) {
      const corr: { i: number; j: number }[] = [], din = this.ramos.map((e, j): Lin => {
        if (ehAtivo(e)) {
          const s = est[j], l = linear(e, s, tr[j]!);
          corr[j] = { i: l.i - l.go * s.vo - l.gm * s.vc, j: l.j - l.gi * s.vc - l.gr * s.vo };
          return l;
        }
        if (e.t !== 'D') return nulo;
        const ex = Math.exp(vd[j] / e.nvt), go = (e.is / e.nvt) * ex + GMIN;
        corr[j] = { i: e.is * (ex - 1) + GMIN * vd[j] - go * vd[j], j: 0 };
        return { ...nulo, go };
      });
      let sol: Solucao;
      try { sol = this.resolver(0, fontes, din, corr); } catch (e) { throw e instanceof ErroCircuito && this.ramos.some((r, j) => (r.t === 'D' ? vd[j] : r.t === 'Q' ? Math.abs(est[j].vc) : 0) > 1) ? new ErroCircuito(CURTO) : e; } // junção direto na fonte: a corrente explode e a conta se perde
      const u = (a: number, b: number) => menos(sol.v[a], sol.v[b]).re;
      let ok = true;
      const usado = est;
      est = this.ramos.map((e, j) => {
        if (ehAtivo(e)) { const p = avancar(e, est[j], u(e.c, e.d), u(e.a, e.b), tr[j]!); if (!p.ok) ok = false; return p.s; }
        if (e.t === 'D') {
          const novo = u(e.a, e.b);
          if (Math.abs(novo - vd[j]) > 1e-9 + 1e-9 * Math.abs(novo)) ok = false;
          vd[j] = limitar(novo, vd[j], e.nvt, e.nvt * Math.log(e.nvt / (Math.SQRT2 * e.is)));
        }
        return est[j];
      });
      if (ok) return { sol, din, est: this.ramos.map((e, j) => (ehAtivo(e) ? est[j] : usado[j])) };
    }
    throw new ErroCircuito('O ponto de operação não convergiu.');
  }
  private din() { return this.temDiodo || this.ativos.length ? this.ponto().din : []; }

  /** Tensões dos nós e correntes dos ramos na frequência f, em valores de pico. */
  fasores(f: number): Solucao {
    return f === 0 ? this.ponto().sol : this.resolver(2 * Math.PI * f, this.ramos.map((e) => this.fonte(e, f)), this.din());
  }

  /** Tensão e corrente de cada elemento e do que os medidores veem. */
  linhas(f: number): Linha[] {
    const s = this.fasores(f), r: Linha[] = this.ramos.map((e, j) => ({ nome: e.nome, v: menos(s.v[e.a], s.v[e.b]), i: s.i[j] }));
    this.ativosLinhas(s, r);
    for (let i = r.length; i--;) if (r[i].nome.endsWith(' interno')) r.splice(i, 1); // o miolo dos blocos não existe na bancada
    for (const q of this.p.pecas) if (q.tipo === 'canal' || q.tipo === 'voltimetro') { const [a, b] = this.porta(q); r.push({ nome: nomeCurto(q), v: menos(s.v[a], s.v[b]) }); }
    return r;
  }

  /** A entrada de cada transistor e amplificador, logo abaixo da saída dele. */
  private ativosLinhas(s: Solucao, r: Linha[]) {
    for (const e of this.ativos) {
      if (!ehAtivo(e) || !TIPOS_COM_ENTRADA[e.t] || /saída|interno/.test(e.nome)) continue;
      const j = this.ramos.indexOf(e), v = menos(s.v[e.c], s.v[e.d]), nome = `${e.nome.split(' ')[0]} ${TIPOS_COM_ENTRADA[e.t]}`;
      r.splice(r.findIndex((l) => l.nome === e.nome) + 1, 0, { nome, v, ...(e.t === 'Q' && { i: this.base(j, s, s === this.op?.sol) }) });
    }
  }
  private base(j: number, s: Solucao, cc: boolean): Cx {
    const e = this.ramos[j] as Ramo & Ativo, l = this.ponto().din[j];
    return cc ? cx(l.j) : soma(escala(menos(s.v[e.c], s.v[e.d]), l.gi), escala(menos(s.v[e.a], s.v[e.b]), l.gr));
  }

  /** Região, ponto de operação e parâmetros de pequenos sinais, como na apostila de eletrônica. */
  pequenos(): { nome: string; regiao: string; ponto: string[]; sinais: string[] }[] {
    const { sol, din, est } = this.ponto();
    return this.ramos.flatMap((e, j) => {
      if (!ehAtivo(e) || /saída|interno/.test(e.nome)) return [];
      const l = din[j], s = est[j], nome = e.nome.split(' ')[0], A = (x: number) => mostrarValor(x, 'A', 4), V = (x: number) => mostrarValor(x, 'V', 4), O = (x: number) => mostrarValor(x, 'Ω', 4), S = (x: number) => mostrarValor(x, 'S', 4);
      if (e.t === 'A') return [{ nome, regiao: regiao(e, s), ponto: [`Saída = ${V(sol.v[e.a].re)}`, `V+ − V− = ${V(s.vc)}`, `Io = ${A(-sol.i[j].re)}`], sinais: [`A₀ = ${coef(e.ganho)}`, ...(e.gbw < Infinity ? [`ganho 1 em ${mostrarValor(e.gbw, 'Hz')}`] : [])] }];
      const ic = sol.i[j].re, corte = regiao(e, s) === 'corte';
      if (e.t === 'M') return [{ nome, regiao: regiao(e, s), ponto: [`ID = ${A(ic)}`, `VGS = ${V(s.vc)}`, `VDS = ${V(s.vo)}`], sinais: corte ? [] : [`gm = ${S(l.gm)}`, `ro = ${O(1 / l.go)}`] }];
      return [{ nome, regiao: regiao(e, s), ponto: [`IC = ${A(ic)}`, `IB = ${A(l.j)}`, `VBE = ${V(s.vc)}`, `VCE = ${V(s.vo)}`, ...(corte ? [] : [`IC/IB = ${coef(ic / l.j)}`])], sinais: corte ? [] : [`gm = ${S(l.gm)}`, `rπ = ${O(1 / l.gi)}`, `ro = ${O(1 / l.go)}`] }];
    });
  }

  /** Ganho do ramo-fonte `j` até a tensão entre a e b, com as outras fontes zeradas. */
  ganho(j: number, a: number, b: number): (f: number) => Cx {
    const din = this.din(), fontes = this.ramos.map((_, k) => cx(k === j ? 1 : 0));
    return (f) => { const { v } = this.resolver(2 * Math.PI * f, fontes, din); return menos(v[a], v[b]); };
  }

  /**
   * Função de transferência do ramo-fonte `j` até a tensão entre a e b, em polos, zeros e ganho.
   * Monta (G + sC)x = b; os polos são as raízes do determinante, e os zeros, as do sistema aumentado com a saída.
   */
  laplace(j: number, a: number, b: number): Fatores {
    const din = this.din();
    let n = this.nos - 1;
    const k = this.ramos.map((e) => (e.t === 'V' || e.t === 'L' ? n++ : -1)), x = this.ramos.map((e) => (e.t === 'A' && e.gbw < Infinity ? n++ : -1));
    const zerada = () => Array.from({ length: n + 1 }, () => new Float64Array(n + 1)), G = zerada(), C = zerada();
    const pos = (M: Float64Array[], l: number, c: number, v: number) => { if (l >= 0 && c >= 0) M[l][c] += v; };
    const par = (M: Float64Array[], p: number, q: number, r: number, t: number, g: number) => { pos(M, p - 1, r - 1, g); pos(M, q - 1, t - 1, g); pos(M, p - 1, t - 1, -g); pos(M, q - 1, r - 1, -g); };
    for (let i = 0; i < this.nos - 1; i++) G[i][i] = GMIN;
    this.ramos.forEach((e, i) => {
      if (k[i] >= 0) {
        pos(G, e.a - 1, k[i], 1); pos(G, e.b - 1, k[i], -1); pos(G, k[i], e.a - 1, 1); pos(G, k[i], e.b - 1, -1);
        if (e.t === 'L') C[k[i]][k[i]] = -e.l; else if (i === j) G[k[i]][n] = 1;
        return;
      }
      if (e.t === 'C') par(C, e.a, e.b, e.a, e.b, e.c);
      else if (e.t === 'I') { if (i === j) { pos(G, e.a - 1, n, -1); pos(G, e.b - 1, n, 1); } }
      else par(G, e.a, e.b, e.a, e.b, e.t === 'R' ? 1 / e.r : din[i].go);
      if (!ehAtivo(e)) return;
      if (x[i] >= 0 && e.t === 'A') {
        // A entrada passa por um polo próprio: (1 + sT)·x = vc − vd.
        pos(G, e.a - 1, x[i], din[i].gm); pos(G, e.b - 1, x[i], -din[i].gm); G[x[i]][x[i]] = 1; C[x[i]][x[i]] = e.ganho / (2 * Math.PI * e.gbw);
        pos(G, x[i], e.c - 1, -1); pos(G, x[i], e.d - 1, 1);
      } else par(G, e.a, e.b, e.c, e.d, din[i].gm);
      if (e.t === 'Q') { par(G, e.c, e.d, e.c, e.d, din[i].gi); par(G, e.c, e.d, e.a, e.b, din[i].gr); }
    });
    pos(G, n, a - 1, 1); pos(G, n, b - 1, -1);
    const polos = raizesDe((s) => dlogDet(G, C, n, s)), H = (s: Cx) => { const { v } = this.emS(G, C, n, s); return v; };
    // Um ponto fora do eixo real e longe dos polos dá o ganho; se H é nula ali, é nula sempre.
    const w = Math.max(1, ...polos.map(modulo)), s0 = cx(1.7 * w, 0.6 * w), h0 = H(s0);
    if (modulo(h0) < 1e-13) return { ganho: 0, zeros: [], polos: [] };
    let zeros = raizesDe((s) => dlogDet(G, C, n + 1, s));
    const ps = [...polos];
    zeros = zeros.filter((z) => { const i = ps.findIndex((p) => modulo(menos(p, z)) <= 1e-6 * modulo(z)); if (i >= 0) ps.splice(i, 1); return i < 0; });
    const f = zeros.reduce((q, z) => vezes(q, menos(s0, z)), cx(1)), g = ps.reduce((q, p) => vezes(q, menos(s0, p)), cx(1));
    return { ganho: sobre(vezes(h0, g), f).re, zeros, polos: ps };
  }
  /** Saída com entrada 1 na frequência complexa s. */
  private emS(G: Float64Array[], C: Float64Array[], n: number, s: Cx) {
    const A = Array.from({ length: n }, (_, l) => Array.from({ length: n }, (_, c) => cx(G[l][c] + s.re * C[l][c], s.im * C[l][c]))), z = Array.from({ length: n }, (_, l) => cx(G[l][n]));
    return { v: resolverCx(A, z).reduce((t, x, i) => soma(t, escala(x, G[n][i])), cx(0)) };
  }

  /** Os dois nós de uma peça. Canal com o − solto mede em relação ao terra. */
  porta(q: Peca): [number, number] {
    const [a, b] = TIPOS[q.tipo].pinos.map((k) => this.no.get(`${q.id}.${k.n}`)!);
    const solto = q.tipo === 'canal' && !this.p.fios.some((f) => [f.a, f.b].some((k) => k.peca === q.id && k.pino === '−'));
    return [a, solto ? 0 : b];
  }

  /** Tensão em aberto e impedância vistas entre a e b. Sem caminho entre eles, z é null. */
  thevenin(a: number, b: number, f: number): { v: Cx; z: Cx | null } {
    const s = this.fasores(f), t = this.resolver(2 * Math.PI * f, this.ramos.map(() => cx(0)), this.din(), [], [a, b]);
    const z = menos(t.v[a], t.v[b]);
    return { v: menos(s.v[a], s.v[b]), z: modulo(z) > 1e10 ? null : z };
  }

  // ---- equações

  /** Nós que aparecem nas equações, com o número mostrado. O terra é 0. */
  numeros(f = 1): Map<number, number> {
    const m = new Map([[0, 0]]);
    this.ramos.forEach((e) => { if ((ehAtivo(e) || e.a !== e.b) && !(e.t === 'C' && f === 0)) for (const n of ehAtivo(e) ? [e.a, e.b, e.c, e.d] : [e.a, e.b]) if (!m.has(n)) m.set(n, m.size); });
    return m;
  }

  /** Um pino de cada nó, para escrever o número no desenho. */
  marcas(f: number): { x: number; y: number; texto: string }[] {
    const num = this.numeros(f), feito = new Set<number>(), r: { x: number; y: number; texto: string }[] = [];
    for (const q of this.p.pecas) if (q.tipo !== 'protoboard') for (const k of TIPOS[q.tipo].pinos) {
      const n = this.no.get(`${q.id}.${k.n}`)!;
      if (feito.has(n) || !num.has(n) || TIPOS[q.tipo].placa) continue;
      feito.add(n);
      r.push({ ...pinoNoMundo(q, k), texto: String(num.get(n)) });
    }
    return r;
  }

  private simbolo(e: Ramo, f: number) { return e.t === 'R' ? e.nome : e.t === 'A' ? `Ro(${e.nome})` : e.t === 'Q' || e.t === 'M' ? `ro(${e.nome.split(' ')[0]})` : e.t === 'D' ? `rd(${e.nome})` : f ? `Z(${e.nome})` : e.nome; }

  /** O que cada símbolo vale. */
  legenda(f: number): string[] {
    const w = 2 * Math.PI * f, din = f ? this.din() : [];
    return this.ramos.flatMap((e, j) => {
      if (ehAtivo(e)) {
        const q = e.nome.split(' ')[0], l = this.ponto().din[j];
        if (e.t === 'A') {
          const reg = this.ponto().est[j].reg, g = sobre(cx(-e.ro), sobre(cx(1), this.gmEm(j, w, this.ponto().din)));
          return [reg ? `${q} saturado em ${mostrarValor(reg > 0 ? e.max : e.min, 'V')}` : `A(${q}) = ${f && e.gbw < Infinity ? mostrarCx(g, '', f) : coef(g.re)}`, `Ro(${q}) = ${mostrarValor(e.ro, 'Ω')}`];
        }
        if (!f) return [`${q}: correntes e região na aba Tensões, em Contínua`];
        return [`gm(${q}) = ${mostrarValor(l.gm, 'S', 4)}`, `ro(${q}) = ${mostrarValor(1 / l.go, 'Ω', 4)}`, ...(e.t === 'Q' ? [`rπ(${q}) = ${mostrarValor(1 / l.gi, 'Ω', 4)}`] : [])];
      }
      if (e.a === e.b) return [];
      if (e.t === 'R') return [`${e.nome} = ${mostrarValor(e.r, 'Ω', 4)}`];
      if (e.t === 'C') return [f ? `Z(${e.nome}) = 1/(jωC) = −j${mostrarValor(1 / (w * e.c), 'Ω', 4)}` : `${e.nome}: aberto em CC`];
      if (e.t === 'L') return [f ? `Z(${e.nome}) = jωL = j${mostrarValor(w * e.l, 'Ω', 4)}` : `${e.nome}: curto em CC`];
      if (e.t === 'I') return [`${e.nome} = ${f ? '0' : mostrarValor(e.i, 'A', 4)}`];
      if (e.t === 'D') return [f ? `rd(${e.nome}) = nVT/I = ${mostrarValor(1 / din[j].go, 'Ω', 4)}` : `i(${e.nome}) = ${mostrarValor(e.is, 'A')}·(e^(v/${mostrarValor(e.nvt, 'V', 4)}) − 1)`];
      const v = this.fonte(e, f);
      return modulo(v) ? [`${e.nome} = ${mostrarCx(v, 'V', f)}`] : [];
    });
  }

  /** Lei dos nós: uma equação por nó e uma por fonte de tensão (ou indutor em CC). */
  nodais(f: number): Sistema {
    const w = 2 * Math.PI * f, num = this.numeros(f), din = f ? this.din() : this.ponto().din, s = this.fasores(f);
    const usados = this.ramos.map((e, j) => ({ e, j, y: this.y(j, w, din) })).filter(({ e }) => (ehAtivo(e) || e.a !== e.b) && !(e.t === 'C' && f === 0));
    const alcance = new Set([0]);
    for (let antes = 0; antes < alcance.size;) { antes = alcance.size; for (const { e } of usados) { const ns = ehAtivo(e) ? [e.a, e.b, e.c, e.d] : [e.a, e.b]; if (ns.some((n) => alcance.has(n))) ns.forEach((n) => alcance.add(n)); } }
    if ([...num.keys()].some((n) => !alcance.has(n))) throw new ErroCircuito('Há uma parte do circuito sem ligação com o terra. Ligue-a para montar as equações.');

    const nosEq = [...num.keys()].filter((n) => n), fontes = usados.filter((u) => !u.y);
    const total = nosEq.length + fontes.length, col = (n: number) => num.get(n)! - 1;
    const A = Array.from({ length: total }, () => Array.from({ length: total }, () => cx(0))), z = Array.from({ length: total }, () => cx(0));
    const V = (n: number) => `V${num.get(n)}`, dif = (a: number, b: number) => (b ? `${V(a)} − ${V(b)}` : V(a));
    const incognitas = [...nosEq.map(V), ...fontes.map(({ e }) => `I(${e.nome})`)];
    const naoLinear = this.naoLinear(f);
    const equacoes: Equacao[] = nosEq.map((n) => {
      let texto = '';
      for (const { e, j, y } of usados) {
        if (ehAtivo(e)) { texto = this.ativoNoNo(texto, e, j, n, f, din, dif, (m, g) => { if (m) A[col(n)][col(m)] = soma(A[col(n)][col(m)], g); }); continue; }
        if (e.a !== n && e.b !== n) continue;
        const o = e.a === n ? e.b : e.a, sai = e.a === n;
        if (e.t === 'I') {
          texto += `${sai ? (texto ? ' + ' : '') : texto ? ' − ' : '−'}${e.nome}`;
          z[col(n)] = soma(z[col(n)], escala(this.fonte(e, f), sai ? -1 : 1));
          continue;
        }
        if (!y || (e.t === 'D' && f === 0)) texto += `${sai ? (texto ? ' + ' : '') : texto ? ' − ' : '−'}${y ? 'i' : 'I'}(${e.nome})`;
        else texto += `${texto ? ' + ' : ''}${o ? `(${dif(n, o)})` : V(n)}/${this.simbolo(e, f)}`;
        const l = col(n);
        if (!y) { const c = nosEq.length + fontes.findIndex((u) => u.e === e); A[l][c] = soma(A[l][c], cx(sai ? 1 : -1)); }
        else { A[l][l] = soma(A[l][l], y); if (o) A[l][col(o)] = menos(A[l][col(o)], y); }
      }
      return { titulo: `Nó ${num.get(n)}`, texto: `${texto} = 0` };
    });
    fontes.forEach(({ e }, k) => {
      const l = nosEq.length + k, v = this.fonte(e, f), zero = !modulo(v);
      if (e.a) A[l][col(e.a)] = cx(1);
      if (e.b) A[l][col(e.b)] = cx(-1);
      z[l] = v;
      equacoes.push({ titulo: e.nome, texto: `${e.a ? dif(e.a, e.b) : `−${V(e.b)}`} = ${zero ? '0' : e.nome}` });
    });
    if (!naoLinear) equacoes.forEach((q, l) => { q.numeros = linhaNumerica(A[l], incognitas, z[l], f); });
    return {
      equacoes, incognitas, unidades: [...nosEq.map(() => 'V'), ...fontes.map(() => 'A')],
      valores: [...nosEq.map((n) => s.v[n]), ...fontes.map(({ j }) => s.i[j])], ...(!naoLinear && { A, z }),
    };
  }

  /** Parcelas de um transistor ou amplificador na equação do nó n. */
  private ativoNoNo(texto: string, e: Ramo & Ativo, j: number, n: number, f: number, din: Lin[], dif: (a: number, b: number) => string, poe: (m: number, g: Cx) => void): string {
    const q = e.nome.split(' ')[0], l = din[j], vai = (sai: number, x: string) => { if (sai) texto += `${sai > 0 ? (texto ? ' + ' : '') : texto ? ' − ' : '−'}${x}`; };
    const D = (a: number, b: number) => (a ? dif(a, b) : `−${dif(b, 0)}`), sa = Number(e.a === n) - Number(e.b === n), sc = Number(e.c === n) - Number(e.d === n);
    const parte = (sai: number, a: number, b: number, g: Cx) => { poe(a, escala(g, sai)); poe(b, escala(g, -sai)); };
    const gm = this.gmEm(j, 2 * Math.PI * f, din);
    parte(sa, e.a, e.b, cx(l.go)); parte(sa, e.c, e.d, gm);
    const volta = Math.abs(l.gr) > 1e-6 * l.gi; // fora da saturação é desprezível e só polui a equação
    if (e.t === 'Q') { parte(sc, e.c, e.d, cx(l.gi)); if (volta) parte(sc, e.a, e.b, cx(l.gr)); }
    if (e.t === 'A') vai(sa, `(${D(e.a, e.b)} − ${this.ponto().est[j].reg ? `Vsat(${q})` : `A(${q})·(${D(e.c, e.d)})`})/Ro(${q})`);
    else if (!f) { vai(sa, `${e.t === 'Q' ? 'IC' : 'ID'}(${q})`); if (e.t === 'Q') vai(sc, `IB(${q})`); }
    else {
      vai(sa, `(${D(e.a, e.b)})/ro(${q})`); vai(sa, `gm(${q})·(${D(e.c, e.d)})`);
      if (e.t === 'Q') { vai(sc, `(${D(e.c, e.d)})/rπ(${q})`); if (volta) vai(sc, `gr(${q})·(${D(e.a, e.b)})`); }
    }
    return texto;
  }

  /** Lei das malhas, com as menores malhas independentes do desenho, no sentido horário. */
  malhas(f: number): Sistema {
    const w = 2 * Math.PI * f, din = f ? this.din() : this.ponto().din, s = this.fasores(f);
    const ar = this.ramos.map((e, j) => ({ e, j })).filter(({ e }) => e.a !== e.b && !(e.t === 'C' && f === 0));
    if (ar.some(({ e }) => e.t === 'I')) throw new ErroCircuito('Com fonte de corrente, a corrente de uma malha já é conhecida. Use a lei dos nós.');
    if (this.ativos.length) throw new ErroCircuito('Com transistor ou amp-op, use a lei dos nós: a corrente de saída deles depende de uma tensão.');
    const ciclos = this.ciclos(ar.map(({ e }) => e));
    const A = ciclos.map(() => ciclos.map(() => cx(0))), z = ciclos.map(() => cx(0)), incognitas = ciclos.map((_, k) => `I${k + 1}`);
    const sinalEm = ciclos.map((c) => new Map(c.map(([k, sg]) => [k, sg])));
    const equacoes: Equacao[] = ciclos.map((c, l) => {
      let esq = '', dir = '';
      for (const [k, sg] of c) {
        const { e, j } = ar[k], y = this.y(j, w, din), junta = (t: string, neg: boolean, x: string) => t + (neg ? (t ? ' − ' : '−') : t ? ' + ' : '') + x;
        if (!y || (e.t === 'D' && f === 0)) {
          const v = y ? menos(s.v[e.a], s.v[e.b]) : this.fonte(e, f);
          z[l] = menos(z[l], escala(v, sg));
          if (modulo(v) || y) dir = junta(dir, sg > 0, y ? `v(${e.nome})` : e.nome);
          continue;
        }
        const zr = sobre(cx(1), y);
        let par = '';
        // A corrente desta malha vem primeiro e positiva, como no papel.
        for (const m of [l, ...ciclos.keys()].filter((m, i) => i === 0 || m !== l)) {
          const sm = sinalEm[m].get(k);
          if (!sm) continue;
          A[l][m] = soma(A[l][m], escala(zr, sg * sm));
          par = junta(par, sg * sm < 0, incognitas[m]);
        }
        esq = junta(esq, false, `${this.simbolo(e, f)}·${par.includes(' ') ? `(${par})` : par}`);
      }
      return { titulo: `Malha ${l + 1}: ${c.map(([k]) => ar[k].e.nome).join(', ')}`, texto: `${esq || '0'} = ${dir || '0'}` };
    });
    const naoLinear = this.naoLinear(f);
    if (!naoLinear) equacoes.forEach((q, l) => { q.numeros = linhaNumerica(A[l], incognitas, z[l], f); });
    const valores = ciclos.length ? resolverCx(A.map((l) => [...l]), [...z]) : [];
    return { equacoes, incognitas, valores, unidades: ciclos.map(() => 'A'), ...(!naoLinear && { A, z }) };
  }

  /** Base de ciclos com as menores áreas do desenho: as "janelas". Cada ciclo é [ramo, sentido][]. */
  private ciclos(els: Ramo[]): [number, 1 | -1][][] {
    const nos = [...new Set(els.flatMap((e) => [e.a, e.b]))];
    const pos = (e: Ramo, n: number) => {
      const q = this.p.pecas.find((k) => k.id === e.peca)!, pino = TIPOS[q.tipo].pinos.find((k) => this.no.get(`${q.id}.${k.n}`) === n);
      return pino ? pinoNoMundo(q, pino) : q;
    };
    const vistos = new Map<bigint, { c: [number, 1 | -1][]; area: number }>();
    let arvores = 0;
    const visitado = new Set<number>();
    for (const raiz of nos) {
      const pai = new Map<number, { n: number; k: number } | null>([[raiz, null]]), fila = [raiz];
      for (const n of fila) els.forEach((e, k) => { for (const [x, y] of [[e.a, e.b], [e.b, e.a]]) if (x === n && !pai.has(y)) { pai.set(y, { n, k }); fila.push(y); } });
      if (!visitado.has(raiz)) { arvores++; fila.forEach((n) => visitado.add(n)); }
      const caminho = (n: number) => { const r: number[] = []; for (let q = pai.get(n); q; q = pai.get(q.n)) r.push(q.k); return r; };
      els.forEach((e, k) => {
        if (!pai.has(e.a) || pai.get(e.a)?.k === k || pai.get(e.b)?.k === k) return;
        const ca = caminho(e.a), cb = caminho(e.b);
        if (ca.some((x) => cb.includes(x))) return; // o laço menor aparece a partir de outra raiz
        // Da raiz até `a`, passa pelo ramo k e volta de `b` à raiz.
        const ordem = [...ca.reverse(), k, ...cb], mask = ordem.reduce((m, x) => m | (1n << BigInt(x)), 0n);
        if (vistos.has(mask)) return;
        let onde = raiz, area = 0, ant: { x: number; y: number } | null = null, prim: { x: number; y: number } | null = null;
        const passo = (q: { x: number; y: number }) => { if (ant) area += ant.x * q.y - q.x * ant.y; else prim = q; ant = q; };
        const c = ordem.map((x): [number, 1 | -1] => {
          const r = els[x], sg = r.a === onde ? 1 : -1, para = sg > 0 ? r.b : r.a;
          passo(pos(r, onde)); passo(pos(r, para));
          onde = para;
          return [x, sg];
        });
        passo(prim!);
        // No desenho o y cresce para baixo: área positiva é sentido horário.
        vistos.set(mask, { c: area < 0 ? c.reverse().map(([x, sg]) => [x, -sg as 1 | -1]) : c, area: Math.abs(area) });
      });
    }
    const quer = els.length - nos.length + arvores, base: bigint[] = [], r: [number, 1 | -1][][] = [];
    for (const [m, { c }] of [...vistos].sort((a, b) => a[1].area - b[1].area || a[1].c.length - b[1].c.length)) {
      let x = m;
      for (const b of base) if ((x ^ b) < x) x ^= b;
      if (!x) continue;
      base.push(x); base.sort((a, b) => (a > b ? -1 : 1));
      r.push(c);
      if (r.length === quer) break;
    }
    return r;
  }
}

/** Fasor em módulo e ângulo; em CC, só o valor. */
export function mostrarCx(v: Cx, unid: string, f: number, digitos = 4): string {
  if (f === 0) return mostrarValor(v.re, unid, digitos);
  const m = modulo(v);
  if (m < 1e-12) return `0 ${unid}`;
  return `${mostrarValor(m, unid, digitos)} ∠ ${String(Number(grau(v).toFixed(1)) || 0).replace('.', ',').replace('-', '−')}°`;
}

/** a + jb, para impedâncias. */
export function mostrarRet(v: Cx, unid: string): string {
  const m = modulo(v), re = Math.abs(v.re) < 1e-9 * m ? 0 : v.re, im = Math.abs(v.im) < 1e-9 * m ? 0 : v.im;
  if (!im) return mostrarValor(re, unid, 4);
  const j = `j${mostrarValor(Math.abs(im), unid, 4)}`;
  return re ? `${mostrarValor(re, unid, 4)} ${im < 0 ? '−' : '+'} ${j}` : `${im < 0 ? '−' : ''}${j}`;
}

/** Coeficiente sem prefixo quando cabe; muito pequeno ou grande, com prefixo. */
const coef = (x: number) => { const a = Math.abs(x); return a >= 1e-3 && a < 1e4 ? String(Number(x.toPrecision(4))).replace('.', ',').replace('-', '−') : mostrarValor(x, '', 4); };

function linhaNumerica(l: Cx[], nomes: string[], z: Cx, f: number): string {
  const m = Math.max(...l.map(modulo));
  let t = '';
  l.forEach((c, k) => {
    if (modulo(c) <= 1e-12 * m) return;
    const real = Math.abs(c.im) < 1e-9 * modulo(c), neg = real && c.re < 0;
    const n = real ? coef(Math.abs(c.re)) : `(${Math.abs(c.re) < 1e-9 * modulo(c) ? (c.im < 0 ? '−' : '') : `${coef(c.re)} ${c.im < 0 ? '−' : '+'} `}j${coef(Math.abs(c.im))})`;
    t += `${neg ? (t ? ' − ' : '−') : t ? ' + ' : ''}${n === '1' ? '' : `${n}·`}${nomes[k]}`;
  });
  return `${t || '0'} = ${f ? mostrarCx(z, '', f).trim() : coef(z.re)}`;
}
