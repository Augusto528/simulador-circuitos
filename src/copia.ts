// Cópia de segurança: todos os projetos e o que o app guarda no aparelho, num arquivo só.
import { escreverProjeto, lerProjeto, type Projeto } from './projeto.ts';

export interface Copia { projetos: Projeto[]; guardado: Record<string, string>; ruins: number }
const FORMATO = 'simulador-copia';
/** O que vale levar: componentes, temas, ajustes, gráficos e o progresso nos Estudos. Tamanho de janela fica. */
const LEVA = /^(ajustes|temas|componentes|exercicios|ultimaLicao|matematica(-3d)?(-guardados)?|recentes|ferramenta:[\w-]+)$/;

export function escreverCopia(projetos: Projeto[], local: Pick<Storage, 'length' | 'key' | 'getItem'>, ruins: string[] = []): string {
  const guardado = Object.fromEntries(Array.from({ length: local.length }, (_, i) => local.key(i)!).filter((k) => LEVA.test(k)).map((k) => [k, local.getItem(k)]));
  return JSON.stringify({ formato: FORMATO, versao: 1, projetos: projetos.map((p) => JSON.parse(escreverProjeto(p))), guardado, ...(ruins.length && { ruins }) });
}

/** Lê a cópia; null se o arquivo é outra coisa. Projeto estragado não impede os outros de voltar. */
export function lerCopia(texto: string): Copia | null {
  let d: any;
  try { d = JSON.parse(texto); } catch { return null; }
  if (d?.formato !== FORMATO) return null;
  if (d.versao !== 1) throw new Error('A cópia foi feita numa versão mais nova do app.');
  if (!Array.isArray(d.projetos)) throw new Error('A cópia de segurança está incompleta.');
  const projetos: Projeto[] = [];
  let ruins = 0;
  for (const p of d.projetos) try { projetos.push(lerProjeto(JSON.stringify(p))); } catch { ruins++; }
  const guardado = Object.fromEntries(Object.entries(Object(d.guardado)).filter((e): e is [string, string] => LEVA.test(e[0]) && typeof e[1] === 'string'));
  return { projetos, guardado, ruins };
}
