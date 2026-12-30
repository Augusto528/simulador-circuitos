// Varredura: refaz a análise do circuito trocando um valor, ou sorteando todos dentro da tolerância.
import { Analise, cx, menos, modulo, soma, vezes, type Linha } from './analise.ts';
import { ErroCircuito } from './mna.ts';
import { nomeCurto, TIPOS, type Campo } from './pecas.ts';
import type { Projeto } from './projeto.ts';

export interface Medida { tipo: 'v' | 'i' | 'p'; nome: string }
export const UNID = { v: 'V', i: 'A', p: 'W' } as const, NOME = { v: 'Tensão', i: 'Corrente', p: 'Potência' } as const;

/** Em CC, o valor com sinal; em CA, o de pico. A potência é a média, positiva em quem consome. */
export function medida(linhas: Linha[], m: Medida, f: number): number | null {
  const l = linhas.find((k) => k.nome === m.nome);
  if (!l || (m.tipo !== 'v' && !l.i)) return null;
  if (m.tipo === 'p') return vezes(l.v, cx(l.i!.re, -l.i!.im)).re * (f ? 0.5 : 1);
  const z = m.tipo === 'v' ? l.v : l.i!;
  return f ? modulo(z) : z.re;
}

/** Valores que dá para varrer: todo campo numérico, menos o que não muda a conta. */
export function variaveis(p: Projeto): { peca: string; campo: Campo; nome: string; valor: number }[] {
  return p.pecas.flatMap((q) => (TIPOS[q.tipo].placa || TIPOS[q.tipo].modulo ? [] : TIPOS[q.tipo].campos.filter((c) => !c.opcoes && !c.texto && (!c.se || c.se(q.v))).map((campo) => ({ peca: q.id, campo, nome: `${nomeCurto(q)}: ${campo.rotulo}`, valor: Number(q.v[campo.id]) }))));
}

export function pontos(de: number, ate: number, log: boolean, n = 121): number[] {
  return Array.from({ length: n }, (_, i) => (log ? de * (ate / de) ** (i / (n - 1)) : de + ((ate - de) * i) / (n - 1)));
}

/** Uma linha por valor, com cada medida; null onde o circuito não tem solução. */
export function varrer(p: Projeto, peca: string, campo: string, xs: number[], f: number, ms: Medida[]): (number | null)[][] {
  const c = structuredClone(p), q = c.pecas.find((k) => k.id === peca)!;
  return xs.map((x) => { q.v[campo] = x; return calcular(c, f, ms); });
}
function calcular(p: Projeto, f: number, ms: Medida[]) {
  try { const l = linhasDe(p, f); return ms.map((m) => medida(l, m, f)); } catch (e) { if (!(e instanceof ErroCircuito)) throw e; return ms.map(() => null); }
}

/** As linhas da análise, mais a peça inteira quando ela é feita de partes: o LED é uma junção e um resistor. */
export function linhasDe(p: Projeto, f: number): Linha[] {
  const a = new Analise(p), s = a.fasores(f);
  return [...p.pecas.flatMap((q): Linha[] => {
    const deles = a.ramos.flatMap((e, j) => (e.peca === q.id ? [{ e, i: s.i[j] }] : []));
    if (deles.length < 2 || TIPOS[q.tipo].pinos.length !== 2 || TIPOS[q.tipo].placa) return [];
    const [x, y] = a.porta(q);
    return [{ nome: nomeCurto(q), v: menos(s.v[x], s.v[y]), i: deles.reduce((t, { e, i }) => soma(t, e.a === x ? i : e.b === x ? menos(cx(0), i) : cx(0)), cx(0)) }];
  }), ...a.linhas(f)];
}

export const COM_TOLERANCIA: Record<string, string> = { resistor: 'r', capacitor: 'c', indutor: 'l' };
export interface Sorteio { valor: number; valores: Record<string, number> }
/** `tol` em % por tipo de peça. Cada valor sai com a mesma chance em qualquer ponto da faixa, o caso pessimista de quem compra um lote só. */
export function sortear(p: Projeto, tol: Record<string, number>, n: number, f: number, m: Medida, rnd: () => number = Math.random): Sorteio[] {
  const c = structuredClone(p), mudam = c.pecas.flatMap((q) => (COM_TOLERANCIA[q.tipo] && tol[q.tipo] > 0 ? [{ q, k: COM_TOLERANCIA[q.tipo], nominal: Number(q.v[COM_TOLERANCIA[q.tipo]]), t: tol[q.tipo] / 100 }] : []));
  return Array.from({ length: n }, () => {
    for (const { q, k, nominal, t } of mudam) q.v[k] = nominal * (1 + t * (2 * rnd() - 1));
    const [valor] = calcular(c, f, [m]);
    return valor === null ? [] : [{ valor, valores: Object.fromEntries(mudam.map(({ q, k }) => [q.id, Number(q.v[k])])) }];
  }).flat();
}
