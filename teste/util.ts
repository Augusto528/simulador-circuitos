import assert from 'node:assert/strict';
import { novaPeca, novoProjeto, type Projeto } from '../src/projeto.ts';
// Compila no Node: o pacote busca os arquivos por fetch, aqui trocado por leitura de disco.
import { readFile } from 'node:fs/promises';
import { prepararSketch } from '../src/compilador.ts';
const P = new URL('../node_modules/@horang-corp/avr-gcc-wasm/', import.meta.url);
globalThis.fetch = (async (u: URL | string) => new Response(await readFile(new URL(u)), {
  headers: { 'content-type': String(u).endsWith('.wasm') ? 'application/wasm' : 'text/plain' } })) as typeof fetch;
export async function hexDe(codigo: string): Promise<string> {
  const { buildFirmware } = await import(new URL('firmware-builder.js', P).href);
  return (await buildFirmware({ source: prepararSketch(codigo) })).hex;
}

export const perto = (a: number, b: number, tol: number) => assert.ok(Math.abs(a - b) <= tol, `${a} deveria ser ${b} ± ${tol}`);
export function montar(pecas: [string, Record<string, number | string>?][], fios: string[]): Projeto {
  const p = novoProjeto('t');
  for (const [t, v] of pecas) { const q = novaPeca(t, 0, 0, p.pecas); Object.assign(q.v, v); p.pecas.push(q); }
  p.fios = fios.map((f) => { const [a, b] = f.split(' ').map((s) => { const i = s.indexOf('.'); return { peca: s.slice(0, i), pino: s.slice(i + 1) }; }); return { a, b, dobras: [] }; });
  return p;
}
