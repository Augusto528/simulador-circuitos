// Análise por equações: ponto de operação em CC, fasores, resposta em frequência, Thévenin e
// sistemas de nós e malhas. Usa medidores ideais; não depende do motor no tempo, e por isso serve
// para conferir um pelo outro.
import { ErroCircuito, limitar, type Elemento } from './mna.ts';
import { nomeCurto, pinoNoMundo, TIPOS, type Peca } from './pecas.ts';
import type { Projeto } from './projeto.ts';
import { numerarNos } from './simulacao.ts';
import { mostrarValor } from './valor.ts';

export interface Cx { re: number; im: number }
export const cx = (re: number, im = 0): Cx => ({ re, im });
export const soma = (a: Cx, b: Cx) => cx(a.re + b.re, a.im + b.im);
export const menos = (a: Cx, b: Cx) => cx(a.re - b.re, a.im - b.im);
export const vezes = (a: Cx, b: Cx) => cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
export const sobre = (a: Cx, b: Cx) => { const d = b.re * b.re + b.im * b.im; return cx((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d); };
export const modulo = (a: Cx) => Math.hypot(a.re, a.im);
export const grau = (a: Cx) => (Math.atan2(a.im, a.re) * 180) / Math.PI;
export const polar = (m: number, rad: number) => cx(m * Math.cos(rad), m * Math.sin(rad));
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

type Ramo = Elemento & { peca: string; nome: string };
export interface Solucao { v: Cx[]; i: Cx[] }
export interface Linha { nome: string; v: Cx; i?: Cx }
export interface Equacao { titulo: string; texto: string; numeros?: string }
export interface Sistema { equacoes: Equacao[]; incognitas: string[]; valores: Cx[]; unidades: string[]; A?: Cx[][]; z?: Cx[] }

export class Analise {
  ramos: Ramo[] = [];
  no: Map<string, number>;
  private nos: number;
  private p: Projeto;
  private op?: { sol: Solucao; gd: number[] };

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
        if (bobinaV || (e.t === 'R' && e.r >= 1e9)) return; // medidor ideal; chave aberta
        this.ramos.push({ ...e, peca: q.id, nome: nomeCurto(q) + (t.partes ? ` ${t.partes[i]}` : '') });
      });
      // Do Uno entram só as alimentações; os pinos digitais ficam como entradas.
      if (t.placa) for (const [k, v] of [['5V', 5], ['3V3', 3.3]] as const) {
        if (!ligado(`${q.id}.${k}`)) continue;
        const meio = this.nos++;
        this.ramos.push({ t: 'V', a: meio, b: 0, v: () => v, peca: q.id, nome: `Placa ${k}` }, { t: 'R', a: meio, b: no.get(`${q.id}.${k}`)!, r: 0.05, peca: q.id, nome: `Placa r${k}` });
      }
    }
  }

  get temDiodo() { return this.ramos.some((e) => e.t === 'D'); }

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
  private y(j: number, w: number, gd: number[]): Cx | null {
    const e = this.ramos[j];
    if (e.t === 'R') return cx(1 / e.r);
    if (e.t === 'C') return cx(0, w * e.c);
    if (e.t === 'D') return cx(gd[j]);
    if (e.t === 'I') return cx(0);
    return e.t === 'L' && w ? cx(0, -1 / (w * e.l)) : null;
  }

  private resolver(w: number, fontes: Cx[], gd: number[], diodos: number[] = [], injeta?: [number, number]): Solucao {
    const corr = this.ramos.map((e, j) => (e.t === 'I' ? fontes[j].re : diodos[j] ?? 0));
    let n = this.nos - 1;
    const k = this.ramos.map((_, j) => (this.y(j, w, gd) ? -1 : n++));
    const A = Array.from({ length: n }, () => Array.from({ length: n }, () => cx(0))), z = Array.from({ length: n }, () => cx(0));
    const mais = (l: number, c: number, x: Cx) => { if (l >= 0 && c >= 0) A[l][c] = soma(A[l][c], x); };
    const entra = (no: number, i: number) => { if (no) z[no - 1] = soma(z[no - 1], cx(i)); };
    for (let i = 0; i < this.nos - 1; i++) A[i][i] = cx(GMIN);
    this.ramos.forEach((e, j) => {
      const a = e.a - 1, b = e.b - 1, y = this.y(j, w, gd);
      if (y) {
        const m = escala(y, -1);
        mais(a, a, y); mais(b, b, y); mais(a, b, m); mais(b, a, m);
        if (corr[j]) { entra(e.a, -corr[j]); entra(e.b, corr[j]); }
      } else {
        mais(a, k[j], cx(1)); mais(b, k[j], cx(-1)); mais(k[j], a, cx(1)); mais(k[j], b, cx(-1));
        z[k[j]] = fontes[j];
      }
    });
    if (injeta) { entra(injeta[0], 1); entra(injeta[1], -1); }
    const x = resolverCx(A, z), v = [cx(0), ...x.slice(0, this.nos - 1)];
    return { v, i: this.ramos.map((e, j) => { const y = this.y(j, w, gd); return y ? soma(vezes(y, menos(v[e.a], v[e.b])), cx(corr[j])) : x[k[j]]; }) };
  }

  /** Ponto de operação: capacitor aberto, indutor em curto, Newton nos diodos. */
  ponto() {
    if (this.op) return this.op;
    const vd = this.ramos.map(() => 0), fontes = this.ramos.map((e) => this.fonte(e, 0));
    for (let volta = 0; volta < 300; volta++) {
      const gd: number[] = [], corr: number[] = [];
      this.ramos.forEach((e, j) => {
        if (e.t !== 'D') return;
        const ex = Math.exp(vd[j] / e.nvt);
        gd[j] = (e.is / e.nvt) * ex + GMIN;
        corr[j] = e.is * (ex - 1) + GMIN * vd[j] - gd[j] * vd[j];
      });
      const sol = this.resolver(0, fontes, gd, corr);
      let ok = true;
      this.ramos.forEach((e, j) => {
        if (e.t !== 'D') return;
        const novo = menos(sol.v[e.a], sol.v[e.b]).re;
        if (Math.abs(novo - vd[j]) > 1e-9 + 1e-9 * Math.abs(novo)) ok = false;
        vd[j] = limitar(novo, vd[j], e.nvt, e.nvt * Math.log(e.nvt / (Math.SQRT2 * e.is)));
      });
      if (ok) return (this.op = { sol, gd });
    }
    throw new ErroCircuito('O ponto de operação não convergiu.');
  }
  private gd() { return this.temDiodo ? this.ponto().gd : []; }

  /** Tensões dos nós e correntes dos ramos na frequência f, em valores de pico. */
  fasores(f: number): Solucao {
    return f === 0 ? this.ponto().sol : this.resolver(2 * Math.PI * f, this.ramos.map((e) => this.fonte(e, f)), this.gd());
  }

  /** Tensão e corrente de cada elemento e do que os medidores veem. */
  linhas(f: number): Linha[] {
    const s = this.fasores(f), r: Linha[] = this.ramos.map((e, j) => ({ nome: e.nome, v: menos(s.v[e.a], s.v[e.b]), i: s.i[j] }));
    for (const q of this.p.pecas) if (q.tipo === 'canal' || q.tipo === 'voltimetro') { const [a, b] = this.porta(q); r.push({ nome: nomeCurto(q), v: menos(s.v[a], s.v[b]) }); }
    return r;
  }

  /** Ganho do ramo-fonte `j` até a tensão entre a e b, com as outras fontes zeradas. */
  ganho(j: number, a: number, b: number): (f: number) => Cx {
    const gd = this.gd(), fontes = this.ramos.map((_, k) => cx(k === j ? 1 : 0));
    return (f) => { const { v } = this.resolver(2 * Math.PI * f, fontes, gd); return menos(v[a], v[b]); };
  }

  /** Os dois nós de uma peça. Canal com o − solto mede em relação ao terra. */
  porta(q: Peca): [number, number] {
    const [a, b] = TIPOS[q.tipo].pinos.map((k) => this.no.get(`${q.id}.${k.n}`)!);
    const solto = q.tipo === 'canal' && !this.p.fios.some((f) => [f.a, f.b].some((k) => k.peca === q.id && k.pino === '−'));
    return [a, solto ? 0 : b];
  }

  /** Tensão em aberto e impedância vistas entre a e b. Sem caminho entre eles, z é null. */
  thevenin(a: number, b: number, f: number): { v: Cx; z: Cx | null } {
    const s = this.fasores(f), t = this.resolver(2 * Math.PI * f, this.ramos.map(() => cx(0)), this.gd(), [], [a, b]);
    const z = menos(t.v[a], t.v[b]);
    return { v: menos(s.v[a], s.v[b]), z: modulo(z) > 1e10 ? null : z };
  }

  // ---- equações

  /** Nós que aparecem nas equações, com o número mostrado. O terra é 0. */
  numeros(f = 1): Map<number, number> {
    const m = new Map([[0, 0]]);
    this.ramos.forEach((e) => { if (e.a !== e.b && !(e.t === 'C' && f === 0)) for (const n of [e.a, e.b]) if (!m.has(n)) m.set(n, m.size); });
    return m;
  }

  /** Um pino de cada nó, para escrever o número no desenho. */
  marcas(f: number): { x: number; y: number; texto: string }[] {
    const num = this.numeros(f), feito = new Set<number>(), r: { x: number; y: number; texto: string }[] = [];
    for (const q of this.p.pecas) for (const k of TIPOS[q.tipo].pinos) {
      const n = this.no.get(`${q.id}.${k.n}`)!;
      if (feito.has(n) || !num.has(n) || TIPOS[q.tipo].placa) continue;
      feito.add(n);
      r.push({ ...pinoNoMundo(q, k), texto: String(num.get(n)) });
    }
    return r;
  }

  private simbolo(e: Ramo, f: number) { return e.t === 'R' ? e.nome : e.t === 'D' ? `rd(${e.nome})` : f ? `Z(${e.nome})` : e.nome; }

  /** O que cada símbolo vale. */
  legenda(f: number): string[] {
    const w = 2 * Math.PI * f, gd = f ? this.gd() : [];
    return this.ramos.flatMap((e, j) => {
      if (e.a === e.b) return [];
      if (e.t === 'R') return [`${e.nome} = ${mostrarValor(e.r, 'Ω', 4)}`];
      if (e.t === 'C') return [f ? `Z(${e.nome}) = 1/(jωC) = −j${mostrarValor(1 / (w * e.c), 'Ω', 4)}` : `${e.nome}: aberto em CC`];
      if (e.t === 'L') return [f ? `Z(${e.nome}) = jωL = j${mostrarValor(w * e.l, 'Ω', 4)}` : `${e.nome}: curto em CC`];
      if (e.t === 'I') return [`${e.nome} = ${f ? '0' : mostrarValor(e.i, 'A', 4)}`];
      if (e.t === 'D') return [f ? `rd(${e.nome}) = nVT/I = ${mostrarValor(1 / gd[j], 'Ω', 4)}` : `i(${e.nome}) = ${mostrarValor(e.is, 'A')}·(e^(v/${mostrarValor(e.nvt, 'V', 4)}) − 1)`];
      const v = this.fonte(e, f);
      return modulo(v) ? [`${e.nome} = ${mostrarCx(v, 'V', f)}`] : [];
    });
  }

  /** Lei dos nós: uma equação por nó e uma por fonte de tensão (ou indutor em CC). */
  nodais(f: number): Sistema {
    const w = 2 * Math.PI * f, num = this.numeros(f), gd = f ? this.gd() : [], s = this.fasores(f);
    const usados = this.ramos.map((e, j) => ({ e, j, y: this.y(j, w, gd) })).filter(({ e }) => e.a !== e.b && !(e.t === 'C' && f === 0));
    const alcance = new Set([0]);
    for (let antes = 0; antes < alcance.size;) { antes = alcance.size; for (const { e } of usados) if (alcance.has(e.a) || alcance.has(e.b)) alcance.add(e.a).add(e.b); }
    if ([...num.keys()].some((n) => !alcance.has(n))) throw new ErroCircuito('Há uma parte do circuito sem ligação com o terra. Ligue-a para montar as equações.');

    const nosEq = [...num.keys()].filter((n) => n), fontes = usados.filter((u) => !u.y);
    const total = nosEq.length + fontes.length, col = (n: number) => num.get(n)! - 1;
    const A = Array.from({ length: total }, () => Array.from({ length: total }, () => cx(0))), z = Array.from({ length: total }, () => cx(0));
    const V = (n: number) => `V${num.get(n)}`, dif = (a: number, b: number) => (b ? `${V(a)} − ${V(b)}` : V(a));
    const incognitas = [...nosEq.map(V), ...fontes.map(({ e }) => `I(${e.nome})`)];
    const naoLinear = f === 0 && this.temDiodo;
    const equacoes: Equacao[] = nosEq.map((n) => {
      let texto = '';
      for (const { e, y } of usados) {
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

  /** Lei das malhas, com as menores malhas independentes do desenho, no sentido horário. */
  malhas(f: number): Sistema {
    const w = 2 * Math.PI * f, gd = f ? this.gd() : [], s = this.fasores(f);
    const ar = this.ramos.map((e, j) => ({ e, j })).filter(({ e }) => e.a !== e.b && !(e.t === 'C' && f === 0));
    if (ar.some(({ e }) => e.t === 'I')) throw new ErroCircuito('Com fonte de corrente, a corrente de uma malha já é conhecida. Use a lei dos nós.');
    const ciclos = this.ciclos(ar.map(({ e }) => e));
    const A = ciclos.map(() => ciclos.map(() => cx(0))), z = ciclos.map(() => cx(0)), incognitas = ciclos.map((_, k) => `I${k + 1}`);
    const sinalEm = ciclos.map((c) => new Map(c.map(([k, sg]) => [k, sg])));
    const equacoes: Equacao[] = ciclos.map((c, l) => {
      let esq = '', dir = '';
      for (const [k, sg] of c) {
        const { e, j } = ar[k], y = this.y(j, w, gd), junta = (t: string, neg: boolean, x: string) => t + (neg ? (t ? ' − ' : '−') : t ? ' + ' : '') + x;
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
    const naoLinear = f === 0 && this.temDiodo;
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
