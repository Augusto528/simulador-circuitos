// Projetos na pasta privada do app: um arquivo por projeto. No navegador o plugin usa o IndexedDB.
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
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

export const exportar = (p: Projeto) => compartilhar(p.nome, escreverProjeto(p, 1));
const limpar = (nome: string) => nome.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'projeto';
export const compartilhar = (titulo: string, dados: string, fim = 'json') => compartilharArquivos(titulo, [{ nome: `${limpar(titulo)}.${fim}`, dados }]);
export async function compartilharArquivos(titulo: string, arquivos: { nome: string; dados: string }[]) {
  if (!Capacitor.isNativePlatform()) {
    for (const { nome, dados } of arquivos) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([dados], { type: 'application/json' }));
      a.download = nome;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    return;
  }
  // O Android só compartilha arquivos do cache do app.
  const files = await Promise.all(arquivos.map(async ({ nome, dados }) => (await Filesystem.writeFile({ path: nome, data: dados, directory: Directory.Cache, encoding: Encoding.UTF8 })).uri));
  await Share.share({ title: titulo, files }).catch((e) => { if (!/cancel/i.test(String(e?.message))) throw e; });
}
