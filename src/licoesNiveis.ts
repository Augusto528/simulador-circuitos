// Exercícios por disciplina e nível. Exercício novo entra no fim da lista do nível: o progresso é guardado pela posição.
import { CIRCUITOS } from './licoesNiveisCircuitos.ts';
import { ENERGIA } from './licoesNiveisEnergia.ts';
import { SINAIS } from './licoesNiveisSinais.ts';
import type { PorNivel } from './licoesTreino.ts';

export const TREINOS: Record<string, PorNivel> = { ...CIRCUITOS, ...SINAIS, ...ENERGIA };
