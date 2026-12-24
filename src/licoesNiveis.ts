// Exercícios por disciplina e nível. Exercício novo entra no fim da lista do nível: o progresso é guardado pela posição.
import { BASICO } from './licoesNiveisBasico.ts';
import { CIRCUITOS } from './licoesNiveisCircuitos.ts';
import { CIRCUITOS2 } from './licoesNiveisCircuitos2.ts';
import { ENERGIA } from './licoesNiveisEnergia.ts';
import { ENERGIA2 } from './licoesNiveisEnergia2.ts';
import { GERAIS } from './licoesNiveisGerais.ts';
import { SINAIS } from './licoesNiveisSinais.ts';
import { SINAIS2 } from './licoesNiveisSinais2.ts';
import { NIVEIS, type PorNivel } from './licoesTreino.ts';

const mais: Record<string, PorNivel> = { ...CIRCUITOS2, ...SINAIS2, ...ENERGIA2 };
export const TREINOS: Record<string, PorNivel> = Object.fromEntries(Object.entries({ ...CIRCUITOS, ...SINAIS, ...ENERGIA, ...BASICO, ...GERAIS }).map(([cod, t]) =>
  [cod, Object.fromEntries(NIVEIS.map(([nv]) => [nv, [...t[nv], ...(mais[cod]?.[nv] ?? [])]])) as PorNivel]));
