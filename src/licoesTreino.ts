// Tipos e atalhos dos exercícios por nível. Mesmas regras de escrita de licoes.ts; conferência em teste/licoes.test.ts.
import { LICOES, type Exercicio, type Pratica } from './licoes.ts';

export const NIVEIS = [['iniciante', 'Iniciante', 'Uma conta direta'], ['mediano', 'Mediano', 'Duas ou três etapas'], ['dificil', 'Difícil', 'Junta mais de um assunto'], ['desafio', 'Desafio', 'Pede um caminho menos óbvio']] as const;
export type Nivel = (typeof NIVEIS)[number][0];
/** A prática, quando existe, serve para conferir a conta. */
export type Treino = Exercicio & { pratica?: Pratica; /** Outro caminho para a mesma resposta. */ outra?: string };
export type PorNivel = Record<Nivel, Treino[]>;

const extras = (mais: (Pratica | string)[]) => ({ pratica: mais.find((x) => typeof x !== 'string'), outra: mais.find((x) => typeof x === 'string') });
/** Depois da resolução podem vir uma prática e um texto, que é o outro caminho para a mesma resposta. */
export const n = (pergunta: string, unidade: string, resposta: number, resolucao: string, ...mais: (Pratica | string)[]): Treino => ({ pergunta, unidade, resposta, resolucao, ...extras(mais) });
export const f = (pergunta: string, logica: string, resolucao: string, ...mais: (Pratica | string)[]): Treino => ({ pergunta, logica, resolucao, ...extras(mais) });
/** O circuito de uma lição com outros valores: { 'resistor1.r': 100 }. */
export const da = (cod: string, id: string, texto: string, v: Record<string, number | string> = {}, codigo?: string): Pratica => ({ texto, projeto: () => {
  const l = LICOES[cod].find((k) => k.id === id)!;
  if (!('projeto' in l.pratica)) throw new Error(`${cod}/${id} não tem circuito`);
  const p = l.pratica.projeto();
  for (const [k, x] of Object.entries(v)) { const [q, c] = k.split('.'); p.pecas.find((m) => m.id === q)!.v[c] = x; }
  if (codigo) p.codigo = codigo;
  return p;
} });
export const calc = (ferramenta: string, texto: string, v: Record<string, number | string>): Pratica => ({ ferramenta, texto, v });
