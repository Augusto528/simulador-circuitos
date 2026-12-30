// O que passa por um fio. O fio é ideal (0 Ω): a corrente sai da soma das correntes dos pinos de um lado dele.
import { ehAtivo } from './ativos.ts';
import { fases } from './maquina.ts';
import type { Vivo } from './mna.ts';
import { TIPOS } from './pecas.ts';
import type { Projeto } from './projeto.ts';

export interface Grandeza { media: number; rms: number; min: number; max: number }
export interface LeituraFio { v: Grandeza; i: Grandeza | null; p: number; motivo: string }
const chave = (peca: string, pino: string) => `${peca}.${pino}`;

/** Lado do fio cujas correntes contam. `sinal`: +1 se o que entra nas peças desse lado vai de `a` para `b`. */
function ladoDoFio(p: Projeto, k: number): { pinos: string[]; outros: string[] | null; sinal: 1 | -1 } | null {
  // Terras desenhados e GNDs da placa são o mesmo ponto; os GNDs de uma peça também se ligam por dentro.
  const tipo = new Map(p.pecas.map((q) => [q.id, q.tipo]));
  const ponto = (e: { peca: string; pino: string }) => {
    const t = tipo.get(e.peca)!, gnd = e.pino.startsWith('GND');
    return t === 'terra' || (TIPOS[t].placa && gnd) ? 'terra' : gnd ? chave(e.peca, 'GND') : chave(e.peca, e.pino);
  };
  const viz = new Map<string, string[]>(), pinos = new Map<string, Set<string>>();
  p.fios.forEach((f, j) => {
    const [a, b] = [ponto(f.a), ponto(f.b)];
    for (const [x, e] of [[a, f.a], [b, f.b]] as const) { if (!pinos.has(x)) pinos.set(x, new Set()); pinos.get(x)!.add(chave(e.peca, e.pino)); if (!viz.has(x)) viz.set(x, []); }
    if (j !== k) { viz.get(a)!.push(b); viz.get(b)!.push(a); }
  });
  const lado = (de: string) => { const s = new Set([de]); for (const x of s) for (const y of viz.get(x)!) s.add(y); return s; };
  const a = lado(ponto(p.fios[k].a)), b = lado(ponto(p.fios[k].b));
  if (a.has(ponto(p.fios[k].b))) return null; // há outro caminho: a divisão entre fios ideais não tem resposta única
  const lista = (s: Set<string>) => [...s].flatMap((x) => [...pinos.get(x)!]);
  return a.has('terra') ? { pinos: lista(b), outros: null, sinal: 1 } : { pinos: lista(a), outros: b.has('terra') ? null : lista(b), sinal: -1 };
}

type Terminal = { el: number; sinal: 1 | -1; qual: 'i' | 'base' | 'V+' | 'V−' | number };
/** Terminais de cada pino. O retorno que o modelo manda direto ao terra sai pelo GND da peça, se ela tiver um. */
export function terminais(p: Projeto, faixa: (id: string) => number): Map<string, Terminal[]> {
  const m = new Map<string, Terminal[]>();
  for (const q of p.pecas) {
    const nomes = [''], ini = faixa(q.id), pinos = new Set(TIPOS[q.tipo].pinos.map((k) => k.n)), gnd = [...pinos].find((n) => n.startsWith('GND') && p.fios.some((f) => [f.a, f.b].some((e) => e.peca === q.id && e.pino === n)));
    const no = (n: string) => { const j = nomes.indexOf(n); return j > 0 ? j : nomes.push(n) - 1; };
    const por = (n: number, t: Terminal) => { const pino = n ? nomes[n] : gnd; if (pino && pinos.has(pino)) { const c = chave(q.id, pino); m.set(c, [...(m.get(c) ?? []), t]); } };
    TIPOS[q.tipo].elementos(q.v, no).forEach((e, j) => {
      const el = ini + j;
      if (e.t === 'X') return e.enrol.forEach(([a, b], f) => { por(a, { el, sinal: 1, qual: f }); por(b, { el, sinal: -1, qual: f }); });
      por(e.a, { el, sinal: 1, qual: 'i' }); por(e.b, { el, sinal: -1, qual: 'i' });
      if (e.t === 'A' && e.alim) { por(e.alim.p, { el, sinal: -1, qual: 'V+' }); por(e.alim.n, { el, sinal: -1, qual: 'V−' }); }
      if (ehAtivo(e) && e.t === 'Q') { por(e.c, { el, sinal: 1, qual: 'base' }); por(e.d, { el, sinal: -1, qual: 'base' }); }
    });
  }
  return m;
}

/** Corrente que entra na peça por estes terminais. */
function corrente(els: Vivo[], ts: Terminal[]) {
  let s = 0;
  for (const { el, sinal, qual } of ts) {
    const e = els[el];
    s += sinal * (qual === 'i' ? e.i0 : qual === 'base' ? e.ib ?? 0 : qual === 'V+' ? (e.modo === 1 ? e.i0 : 0) : qual === 'V−' ? (e.modo === -1 ? e.i0 : 0) : e.gira ? fases(e.gira.is, e.gira.i0)[qual] : 0);
  }
  return s;
}

/** Terminais dos dois lados do fio, com os que a placa aciona. */
function lados(p: Projeto, k: number, m: Map<string, Terminal[]>) {
  const l = ladoDoFio(p, k), de = (c: string[]) => c.flatMap((x) => m.get(x) ?? []);
  return l && { lado: de(l.pinos), outros: l.outros && de(l.outros), sinal: l.sinal };
}
function comPlaca(p: Projeto, faixa: (id: string) => number, daPlaca: Map<string, number>) {
  const m = terminais(p, faixa);
  for (const [c, el] of daPlaca) m.set(c, [...(m.get(c) ?? []), { el, sinal: 1, qual: 'i' }]);
  return m;
}
/** Sem terra no circuito os dois lados têm de concordar; se não, há corrente que o desenho não mostra. */
const discorda = (i: number, outro: number) => Math.abs(i + outro) > 1e-7 + 1e-3 * Math.abs(i);

/** Corrente de `a` para `b` em todos os fios de uma vez, para o desenho. */
export class CorrentesFios {
  private fios: ({ lado: Terminal[]; outros: Terminal[] | null; sinal: number; i: number; i2: number } | null)[]; private d = 0;
  private els: Vivo[];
  constructor(p: Projeto, els: Vivo[], faixa: (id: string) => number, daPlaca: Map<string, number>) {
    const m = comPlaca(p, faixa, daPlaca);
    this.els = els; this.fios = p.fios.map((_, k) => { const l = lados(p, k, m); return l && { ...l, i: 0, i2: 0 }; });
  }
  passo(h: number) {
    this.d += h;
    for (const f of this.fios) if (f) { const i = corrente(this.els, f.lado); f.i += i * h; f.i2 += i * i * h; }
  }
  /** Média e RMS desde a última leitura; null no fio em que a corrente não tem resposta única. Vazio se o tempo não andou. */
  ler(): ({ media: number; rms: number } | null)[] {
    const { d } = this;
    this.d = 0;
    return d > 0 ? this.fios.map((f) => {
      if (!f) return null;
      const r = { media: (f.sinal * f.i) / d, rms: Math.sqrt(f.i2 / d) };
      f.i = f.i2 = 0;
      return f.outros && discorda(corrente(this.els, f.lado), corrente(this.els, f.outros)) ? null : r;
    }) : [];
  }
}

export class MedidaFio {
  private lado: Terminal[] | null = null; private outros: Terminal[] | null = null; private sinal = 1;
  private soma = this.zero(); private desde = NaN; private duvida = false;
  lido: LeituraFio | null = null;
  private els: Vivo[]; private tensao: () => number;

  constructor(p: Projeto, k: number, els: Vivo[], tensao: () => number, faixa: (id: string) => number, daPlaca: Map<string, number>) {
    this.els = els; this.tensao = tensao;
    Object.assign(this, lados(p, k, comPlaca(p, faixa, daPlaca)));
  }
  private zero() { return { v: 0, v2: 0, i: 0, i2: 0, p: 0, vMin: Infinity, vMax: -Infinity, iMin: Infinity, iMax: -Infinity }; }

  /** Um passo do circuito, até o instante `t`; fecha a leitura a cada `janela` segundos. */
  passo(t: number, h: number, janela: number) {
    if (Number.isNaN(this.desde)) this.desde = t - h;
    const v = this.tensao(), i = this.lado ? this.sinal * corrente(this.els, this.lado) : 0, s = this.soma;
    if (this.outros && discorda(i, this.sinal * corrente(this.els, this.outros))) this.duvida = true;
    s.v += v * h; s.v2 += v * v * h; s.i += i * h; s.i2 += i * i * h; s.p += v * i * h;
    s.vMin = Math.min(s.vMin, v); s.vMax = Math.max(s.vMax, v); s.iMin = Math.min(s.iMin, i); s.iMax = Math.max(s.iMax, i);
    const d = t - this.desde;
    if (d < janela - 1e-9) return;
    this.lido = {
      v: { media: s.v / d, rms: Math.sqrt(s.v2 / d), min: s.vMin, max: s.vMax },
      i: this.lado && !this.duvida ? { media: s.i / d, rms: Math.sqrt(s.i2 / d), min: s.iMin, max: s.iMax } : null, p: s.p / d,
      motivo: !this.lado ? 'Não definida: há outro caminho de fios entre as duas pontas, e fios ideais dividem a corrente de infinitas formas.' : this.duvida ? 'Não definida: uma peça daqui tem alimentação própria, que o desenho não mostra.' : '',
    };
    this.soma = this.zero(); this.desde = t; this.duvida = false;
  }
}
