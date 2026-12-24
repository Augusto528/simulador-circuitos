// Calculadoras da área de Estudos: cada uma diz os campos, as tabelas e a conta; a tela é uma só (telaFerramenta.ts).
import type { Campo } from './pecas.ts';
import { ENERGIA } from './ferramentasEnergia.ts';
import { INSTALACOES } from './ferramentasInstalacoes.ts';
import { ONDAS } from './ferramentasOndas.ts';
import { SINAL } from './ferramentasSinal.ts';

export type Valores = Record<string, number | string>;
export interface Tabela { id: string; nome: string; colunas: Campo[]; padrao: Valores[] }
export interface Grafico { x: string; y: string; series: { nome: string; pts: [number, number][] }[]; marcas?: { x: number; y: number; texto: string }[] }
export interface Saida {
  numeros?: [string, string][];
  tabelas?: { titulo: string; cabeca: string[]; linhas: string[][] }[];
  graficos?: Grafico[];
  /** SVG com viewBox próprio, feito só com números e texto fixo. */ desenho?: string;
  notas?: string[];
}
export interface Ferramenta { id: string; nome: string; sobre: string; campos: Campo[]; tabelas?: Tabela[]; calcular: (v: Valores, t: Record<string, Valores[]>) => Saida }

export const padroes = (cs: Campo[]): Valores => Object.fromEntries(cs.map((c) => [c.id, c.padrao]));
export const FERRAMENTAS: Ferramenta[] = [...ENERGIA, ...INSTALACOES, ...ONDAS, ...SINAL];
/** Conta com os valores padrão, trocando só os que interessam. */
export function calcular(id: string, v: Valores = {}, t: Record<string, Valores[]> = {}): Saida {
  const f = FERRAMENTAS.find((k) => k.id === id)!;
  return f.calcular({ ...padroes(f.campos), ...v }, { ...Object.fromEntries((f.tabelas ?? []).map((k) => [k.id, k.padrao])), ...t });
}
