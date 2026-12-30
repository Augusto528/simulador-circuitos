// Projetos na pasta privada do app: um arquivo por projeto. No navegador o plugin usa o IndexedDB.
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { escreverCopia, type Copia } from './copia.ts';
import { escreverProjeto, lerProjeto, type Projeto } from './projeto.ts';

const PASTA = 'projetos';
const em = { directory: Directory.Data, encoding: Encoding.UTF8 };
const caminho = (id: string) => `${PASTA}/${id}.json`;

export interface Item { id: string; nome: string; mexido: number; projeto: Projeto | null }

export async function listar(): Promise<Item[]> {
  const { files } = await Filesystem.readdir({ path: PASTA, directory: Directory.Data }).catch(() => ({ files: [] }));
  const itens = await Promise.all(files.filter((f) => f.name.endsWith('.json')).map(async (f) => {
    const id = f.name.slice(0, -5);
    // Arquivo ilegível continua na lista, para a pessoa saber que existe.
    const projeto = await carregar(id).catch(() => null);
    return { id, nome: projeto?.nome ?? `${id} (não consegui ler)`, mexido: f.mtime, projeto };
  }));
  return itens.sort((a, b) => b.mexido - a.mexido);
}

export async function carregar(id: string): Promise<Projeto> {
  return lerProjeto(String((await Filesystem.readFile({ path: caminho(id), ...em })).data));
}

let fila: Promise<unknown> = Promise.resolve();
/** Uma gravação por vez; grava ao lado e troca, para uma queda no meio não estragar o projeto. */
export function salvar(id: string, p: Projeto): Promise<void> {
  const data = escreverProjeto(p);
  const r = fila.catch(() => {}).then(async () => {
    const tmp = `${PASTA}/${id}.tmp`;
    await Filesystem.writeFile({ path: tmp, data, recursive: true, ...em });
    await Filesystem.rename({ from: tmp, to: caminho(id), directory: Directory.Data, toDirectory: Directory.Data });
  });
  fila = r;
  return r;
}

export async function apagar(id: string) {
  await fila.catch(() => {});
  await Filesystem.deleteFile({ path: caminho(id), directory: Directory.Data });
}

/** Todos os projetos e o que mais o app guarda, num arquivo só. Devolve os que não consegui ler, que vão como estão. */
export async function exportarTudo(): Promise<{ total: number; ruins: number }> {
  const itens = await listar(), ruins: string[] = [];
  for (const i of itens) if (!i.projeto) ruins.push(String((await Filesystem.readFile({ path: caminho(i.id), ...em })).data));
  const dia = new Date();
  await compartilhar(`simulador-copia-${dia.getFullYear()}-${String(dia.getMonth() + 1).padStart(2, '0')}-${String(dia.getDate()).padStart(2, '0')}`, escreverCopia(itens.flatMap((i) => (i.projeto ? [i.projeto] : [])), localStorage, ruins));
  return { total: itens.length, ruins: ruins.length };
}
/** Põe de volta o que a cópia traz e o aparelho não tem. Nada do que está aqui é trocado. */
export async function restaurar(c: Copia): Promise<{ novos: number; iguais: number }> {
  const daqui = new Set((await listar()).flatMap((i) => (i.projeto ? [escreverProjeto(i.projeto)] : [])));
  let novos = 0;
  // De trás para a frente: a lista é por data, e o mais recente da cópia fica em cima.
  for (const p of [...c.projetos].reverse()) {
    if (daqui.has(escreverProjeto(p))) continue;
    await salvar(`p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, p); novos++;
  }
  for (const [k, v] of Object.entries(c.guardado)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v);
  return { novos, iguais: c.projetos.length - novos };
}

export const exportar = (p: Projeto) => compartilhar(p.nome, escreverProjeto(p, 1));
export const limpar = (nome: string) => nome.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'projeto';
export const compartilhar = (titulo: string, dados: string, fim = 'json') => compartilharArquivos(titulo, [{ nome: `${limpar(titulo)}.${fim}`, dados }]);
export async function compartilharArquivos(titulo: string, arquivos: { nome: string; dados: string; /** `dados` em base64, para imagem. */ binario?: true }[]) {
  if (!Capacitor.isNativePlatform()) {
    for (const { nome, dados, binario } of arquivos) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([binario ? Uint8Array.from(atob(dados), (c) => c.charCodeAt(0)) : dados], { type: 'application/octet-stream' }));
      a.download = nome;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    return;
  }
  // O Android só compartilha arquivos do cache do app.
  const files = await Promise.all(arquivos.map(async ({ nome, dados, binario }) => (await Filesystem.writeFile({ path: nome, data: dados, directory: Directory.Cache, ...(!binario && { encoding: Encoding.UTF8 }) })).uri));
  await Share.share({ title: titulo, files }).catch((e) => { if (!/cancel/i.test(String(e?.message))) throw e; });
}
